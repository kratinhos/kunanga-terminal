/* ==========================================================================
   CONTA — a conta MT5 ligada ao terminal.

   Duas formas de pôr as operações no journal, à escolha de cada aluno:

     automático  o EA envia cada posição que fecha e ela entra sozinha no
                 journal; o aluno só completa o modelo, o plano e a emoção.
     manual      o aluno regista as operações como sempre; a conta não
                 escreve nada, só confere (core/conciliar.js).

   Nos dois modos a conciliação corre: é ela que diz se o journal bate certo
   com o que a corretora executou.

   As posições vêm da tabela conta_operacoes, que só a Edge Function `conta`
   escreve — o aluno lê-as, não as consegue mudar. Guardam-se neste navegador
   à parte do journal (Store `conta:<aluno>`), justamente para não se
   misturarem com o que o aluno escreve.

   Na demonstração não há conta: as posições saem dos traders de exemplo
   (core/traders-demo.js), com as diferenças que cada perfil teria.
   ========================================================================== */
(function (KA) {
  'use strict';

  const st = KA.state;
  const MAX = 3000;              // posições guardadas neste navegador; as mais antigas pedem-se quando fazem falta
  const PAGINA = 1000;           // o Supabase devolve no máximo 1000 linhas por pedido
  const SOBREPOR_MS = 3 * 60000; // um envio que demorou a gravar ainda é apanhado no pedido seguinte
  const TUDO_MS = 6 * 3600e3;    // de seis em seis horas lê-se tudo outra vez, por segurança

  const n = (v) => (v == null ? null : +v);
  const deLinha = (l) => ({
    ticket: String(l.ticket), conta: String(l.conta), ativo: l.ativo, direcao: l.direcao, volume: +l.volume,
    abertura: l.abertura, fecho: l.fecho,
    precoEntrada: +l.preco_entrada, precoSaida: +l.preco_saida,
    slInicial: n(l.sl_inicial), slFinal: n(l.sl_final), tp: n(l.tp), lucro: +l.lucro,
    comissao: n(l.comissao), swap: n(l.swap),
    mfe: n(l.mfe), mae: n(l.mae), tipoConta: l.tipo_conta, recebida: l.recebida_em || null
  });

  /** Uma posição é a mesma se for da mesma conta e tiver o mesmo ticket. */
  const chave = (o) => `${o.conta}|${o.ticket}`;
  const ms = (iso) => { const v = Date.parse(iso); return isNaN(v) ? 0 : v; };

  const conta = {
    _ops: {},       // aluno → posições
    _estado: {},    // aluno → { conta, corretora, tipo, ultimo_contacto, contas?: [...] } | null
    _c: null,       // a última conciliação { chave, resultado }
    _aCorrer: {},   // aluno → pedido em curso (dois pedidos ao mesmo tempo não se pisam)
    _sync: {},      // aluno → { em, erro, novas, mudadas }
    _historico: {}, // pedidos de meses antigos já feitos
    MAX, chave,

    alunoId() { const a = st.alunoAtivo(); return a ? a.id : null; },

    /** O modo do aluno ativo: 'automatico' | 'manual'. */
    modo() { return (st.db.ligacao && st.db.ligacao.modo) || 'manual'; },
    definirModo(m) {
      st.db.ligacao = Object.assign({}, st.db.ligacao || {}, { modo: m === 'automatico' ? 'automatico' : 'manual' });
      st.guardar();
      this._c = null;
    },

    /** As posições do aluno (as guardadas, sem ir à rede). */
    ops(id) {
      id = id || this.alunoId();
      if (!id) return [];
      if (st.eDemo()) return this._demo(id);
      if (!this._ops[id]) this._ops[id] = KA.Store.get('conta:' + id) || [];
      return this._ops[id];
    },
    ligada(id) { return this.ops(id).length > 0 || !!this._estado[id || this.alunoId()]; },
    estado(id) { return this._estado[id || this.alunoId()] || null; },

    _demo(id) {
      if (this._ops[id]) return this._ops[id];
      const a = st.root.alunos.find((x) => x.id === id);
      this._ops[id] = a && KA.tradersDemo && KA.tradersDemo.conta ? KA.tradersDemo.conta(a) : [];
      if (a && this._ops[id].length) this._estado[id] = { conta: '5104 2287', corretora: 'Corretora de demonstração', tipo: 'demo', ultimo_contacto: new Date().toISOString() };
      return this._ops[id];
    },

    /* --- Nuvem -------------------------------------------------------------- */
    _podeNuvem() { return !st.eDemo() && KA.nuvem.ativa(); },

    /**
     * Junta posições recebidas às que já havia. A mesma posição fica uma só
     * vez; entre duas versões dela fica a que o servidor gravou mais tarde,
     * para um envio atrasado nunca apagar um mais recente.
     */
    juntar(antigas, novas, max = MAX) {
      const m = new Map((antigas || []).map((o) => [chave(o), o]));
      (novas || []).forEach((o) => {
        const a = m.get(chave(o));
        if (!a || ms(o.recebida) >= ms(a.recebida)) m.set(chave(o), o);
      });
      return [...m.values()].sort((a, b) => ms(b.fecho) - ms(a.fecho) || String(b.ticket).localeCompare(String(a.ticket))).slice(0, max);
    },

    /** Uma impressão das posições: muda quando entra, sai ou muda alguma. */
    _impressao(lista) { return lista.map((o) => `${chave(o)}:${o.lucro}:${o.fecho}:${o.recebida || ''}`).join(','); },

    /**
     * Lê uma consulta inteira, página a página. O servidor corta cada resposta
     * (1000 linhas no Supabase); um pedido só com limit=3000 ficava pelas 1000
     * mais recentes e o resto do histórico desaparecia sem aviso.
     */
    async _paginas(consulta, max) {
      const out = [];
      let tamanho = null;
      while (out.length < max) {
        const p = (await KA.nuvem.pedir(`${consulta}&limit=${Math.min(PAGINA, max - out.length)}&offset=${out.length}`)) || [];
        out.push(...p);
        if (!p.length || (tamanho != null && p.length < tamanho)) break;
        if (tamanho == null) tamanho = p.length;   // o primeiro pedido diz quantas linhas o servidor dá de cada vez
      }
      return out;
    },

    _base(id) { return `conta_operacoes?academia_id=eq.${KA.nuvem.academiaId()}&aluno_id=eq.${encodeURIComponent(id)}`; },

    /** Vai buscar as posições e o estado da ligação do aluno. Dois pedidos ao mesmo tempo dão um só. */
    atualizar(id) {
      id = id || this.alunoId();
      if (!id || !this._podeNuvem()) return Promise.resolve(this.ops(id));
      if (!this._aCorrer[id]) {
        this._aCorrer[id] = this._atualizar(id).finally(() => { delete this._aCorrer[id]; });
      }
      return this._aCorrer[id];
    },

    async _atualizar(id) {
      const acad = KA.nuvem.academiaId();
      const eMentor = KA.Auth.eMentor();
      const marca = KA.Store.get('conta-sync:' + id) || {};
      const antes = this.ops(id);
      /* Sem marca, com a pasta vazia ou de seis em seis horas lê-se tudo; no resto
         só o que o servidor gravou desde o último pedido, com uns minutos de folga. */
      const tudo = !marca.cursor || !antes.length || Date.now() - (marca.lidoTudo || 0) > TUDO_MS;
      const desde = new Date(ms(marca.cursor) - SOBREPOR_MS).toISOString();
      try {
        const [linhas, estado] = await Promise.all([
          tudo ? this._paginas(`${this._base(id)}&order=fecho.desc,ticket.desc`, MAX)
            : this._paginas(`${this._base(id)}&recebida_em=gte.${encodeURIComponent(desde)}&order=recebida_em.asc,ticket.asc`, 20 * PAGINA),
          KA.nuvem.pedir('rpc/kd_estado_conta', { method: 'POST', body: JSON.stringify(eMentor ? { p_academia: acad, p_aluno: id } : { p_academia: acad }) })
            .catch(() => undefined)   // sem resposta fica o estado que havia: uma falha não desliga a conta
        ]);
        const novas = (linhas || []).map(deLinha);
        const lista = tudo ? this.juntar([], novas) : this.juntar(antes, novas);
        const chavesAntes = new Set(antes.map(chave));
        const resumo = {
          em: Date.now(), erro: null,
          novas: lista.filter((o) => !chavesAntes.has(chave(o))).length,
          mudou: this._impressao(lista) !== this._impressao(antes)
        };
        this._ops[id] = lista;
        if (estado !== undefined) this._estado[id] = estado || null;
        const cursor = novas.reduce((m, o) => (ms(o.recebida) > ms(m) ? o.recebida : m), marca.cursor || null);
        KA.Store.set('conta:' + id, lista);
        KA.Store.set('conta-sync:' + id, {
          cursor, lidoTudo: tudo ? Date.now() : marca.lidoTudo,
          /* Leu-se tudo e coube: este navegador tem o histórico inteiro. */
          completo: tudo ? novas.length < MAX : !!marca.completo
        });
        this._sync[id] = resumo;
        if (resumo.mudou) this._c = null;
        return lista;
      } catch (e) {
        this._sync[id] = Object.assign({}, this._sync[id], { erro: e.message || String(e), falhou: Date.now() });
        throw e;
      }
    },

    /** Como correu a última ida ao servidor: { em, erro, falhou, novas, mudou } ou null. */
    sincronizacao(id) { return this._sync[id || this.alunoId()] || null; },

    /**
     * As posições que fecharam entre dois instantes (ISO), para meses antigos.
     * Se este navegador não guarda esse período, pede-o ao servidor uma vez.
     */
    async opsEntre(inicio, fim, id) {
      id = id || this.alunoId();
      const a = ms(inicio), b = ms(fim);
      const dentro = (o) => ms(o.fecho) >= a && ms(o.fecho) < b;
      const local = this.ops(id);
      const marca = KA.Store.get('conta-sync:' + id) || {};
      const maisAntiga = local.reduce((m, o) => Math.min(m, ms(o.fecho)), Infinity);
      if (!this._podeNuvem() || marca.completo || a >= maisAntiga) return local.filter(dentro);
      const k = `${id}|${inicio}|${fim}`;
      if (!this._historico[k]) {
        this._historico[k] = this._paginas(`${this._base(id)}&fecho=gte.${encodeURIComponent(new Date(a).toISOString())}`
          + `&fecho=lt.${encodeURIComponent(new Date(b).toISOString())}&order=fecho.desc,ticket.desc`, 50 * PAGINA)
          .then((l) => l.map(deLinha))
          .catch((e) => { delete this._historico[k]; throw e; });
      }
      return this.juntar(local.filter(dentro), await this._historico[k], Infinity);
    },

    /** O estado de cada conta que envia (o servidor novo manda a lista; o antigo só a última). */
    estados(id) {
      const e = this.estado(id);
      if (!e) return [];
      if (Array.isArray(e.contas) && e.contas.length) return e.contas;
      return e.conta ? [e] : [];
    },
    estadoDe(numero, id) {
      const n = String(numero || '').replace(/\s/g, '');
      return this.estados(id).find((e) => String(e.conta || '').replace(/\s/g, '') === n) || null;
    },

    /** O id de uma posição no journal: igual em todos os aparelhos, para a nuvem não a duplicar. */
    idDe(op) { return ('cx_' + `${op.conta}_${op.ticket}`.replace(/[^A-Za-z0-9_-]/g, '')).slice(0, 64); },

    /** Gera um código de ligação novo (o anterior deixa de funcionar). */
    async gerarCodigo() {
      if (!this._podeNuvem()) throw new Error('Entra com a tua conta da academia para ligar a tua conta de trading.');
      try {
        return await KA.nuvem.pedir('rpc/kd_ligar_conta', { method: 'POST', body: JSON.stringify({ p_academia: KA.nuvem.academiaId() }) });
      } catch (e) {
        if (/^404/.test(e.message)) throw new Error('A ligação de contas ainda não está ativa no servidor desta academia. Fala com o teu mentor.');
        if (/Só um aluno/.test(e.message)) throw new Error('Só um aluno ou trader da academia pode ligar uma conta de trading.');
        throw e;
      }
    },

    async desligar() {
      if (!this._podeNuvem()) return;
      await KA.nuvem.pedir('rpc/kd_desligar_conta', { method: 'POST', body: JSON.stringify({ p_academia: KA.nuvem.academiaId() }) });
      this._estado[this.alunoId()] = null;
    },

    /* --- Conciliação ---------------------------------------------------------- */
    /** Escreve na pasta do aluno? Só o próprio (ou a demonstração); o mentor a ver não escreve, nem a visita com dados de exemplo. */
    _podeEscrever() { return !st.exemplo && ( st.eDemo() || !KA.Auth.eMentor()); },

    /** Cada conta MT5 que mandou posições tem a sua conta no terminal (criada se faltar). */
    associarContas() {
      if (!this._podeEscrever()) return 0;
      const est = this.estado() || {};
      let n = 0;
      [...new Set(this.ops().map((o) => o.conta).filter(Boolean))].forEach((num) => {
        if (KA.contasTrading.porNumero(num)) return;
        const o = this.ops().find((x) => x.conta === num) || {};
        /* A corretora e a moeda só se copiam do estado dessa mesma conta: com
           várias contas, o estado antigo era o da última que enviou. */
        const e = this.estadoDe(num) || (String(est.conta) === String(num) ? est : {});
        KA.contasTrading.garantirMt5(num, { corretora: e.corretora || '', tipo: o.tipoConta || e.tipo, moeda: e.moeda || '' });
        n++;
      });
      if (n) st.guardar();
      return n;
    },

    /** O id da conta do terminal de uma posição MT5. */
    contaDe(op) { const c = KA.contasTrading.porNumero(op.conta); return c ? c.id : ''; },

    /**
     * As operações do journal que fazem sentido comparar com estas posições:
     * as sem conta e as das contas cujo número mandou posições. As de outras
     * contas (uma demo no cTrader, por exemplo) ficam fora da comparação.
     */
    _comparaveis(ops) {
      const numeros = new Set(ops.map((o) => String(o.conta)));
      const ligadas = new Set(KA.contasTrading.lista()
        .filter((c) => c.numero && numeros.has(String(c.numero).replace(/\s/g, ''))).map((c) => c.id));
      /* Enquanto nenhuma conta do terminal tiver o número da conta MT5, compara-se tudo. */
      if (!ligadas.size) return st.db.trades.slice();
      return st.db.trades.filter((t) => !t.contaId || ligadas.has(t.contaId));
    },

    /** A conciliação do aluno ativo, calculada uma vez por mudança. */
    conciliacao() {
      const ops = this.ops();
      if (!ops.length) return null;
      // A chave muda com qualquer correção a uma operação, não só com o número delas.
      const chave = `${this.alunoId()}|${ops.length}|${ops[0] && ops[0].ticket}|${this.modo()}|`
        + st.db.trades.map((t) => `${t.id}${t.aberta ? 'a' : ''}${t.r}${t.precoEntrada}${t.precoStop}${t.contratos}${t.hora}${t.conta ? 'c' : ''}${t.contaId || ''}`).join(',')
        + '|' + KA.contasTrading.lista().map((c) => c.id + c.numero).join(',');
      if (this._c && this._c.chave === chave) return this._c.resultado;
      const desde = this.modo() === 'automatico' ? '0000-00-00' : undefined;
      const resultado = KA.conciliar.conciliar(this._comparaveis(ops), ops, { desde });
      this._c = { chave, resultado };
      return resultado;
    },
    invalidar() { this._c = null; },

    /**
     * A mesma posição duas vezes no journal, sem nada escrito numa das cópias:
     * acontece quando dois aparelhos a acrescentaram ao mesmo tempo. Fica uma.
     * Uma cópia com trabalho do aluno nunca se apaga. Devolve quantas saíram.
     */
    limparRepetidas() {
      if (!this._podeEscrever()) return 0;
      const tirar = new Set(KA.conciliar.repetidas(st.db.trades));
      if (!tirar.size) return 0;
      st.db.trades = st.db.trades.filter((t) => !tirar.has(t));
      this._c = null;
      st.guardar();
      return tirar.size;
    },

    /**
     * Modo automático: as posições que ainda não estão no journal entram.
     * Só no espaço do próprio aluno — o mentor a ver não escreve no journal dele.
     * Devolve quantas entraram.
     */
    aplicarAutomatico() {
      if (this.modo() !== 'automatico' || !this._podeEscrever()) return 0;
      this.associarContas();
      this.ultimas = { fechadas: 0, juntadas: 0 };
      /* Primeiro desfazem-se os duplicados de antes: a posição que entrou sozinha
         junta-se à operação que o aluno já tinha registado, e sai. */
      KA.conciliar.duplicadas(st.db.trades, this.ops()).forEach(({ manual, auto, op }) => {
        KA.conciliar.corrigir(manual, op);
        if (!manual.contaId && auto.contaId) manual.contaId = auto.contaId;
        st.db.trades = st.db.trades.filter((t) => t !== auto);
        this.ultimas.juntadas++;
      });
      if (this.ultimas.juntadas) this._c = null;
      const c = this.conciliacao();
      if (!c) { if (this.ultimas.juntadas) st.guardar(); return 0; }
      // As registadas à mão que emparelharam pela hora ficam ligadas de vez;
      // as que ainda estavam abertas fecham com os números da conta.
      c.pares.forEach((p) => {
        if (p.trade.aberta) { KA.conciliar.corrigir(p.trade, p.op); p.trade.fechadaPelaConta = true; this.ultimas.fechadas++; }
        else if (!p.trade.conta) p.trade.conta = { ticket: String(p.op.ticket), conta: p.op.conta || '' };
      });
      const rMon = KA.conciliar.rMonetario(this.ops());
      const ids = new Set(st.db.trades.map((t) => t.id));
      const novas = c.soNaConta.filter((op) => !ids.has(this.idDe(op)))
        .map((op) => Object.assign(KA.conciliar.paraTrade(op, rMon), { id: this.idDe(op), contaId: this.contaDe(op) }));
      if (novas.length) st.importarTrades(novas);
      else if (c.pares.length || this.ultimas.juntadas) st.guardar();
      this._c = null;
      return novas.length;
    },

    /**
     * As operações de uma conta do terminal, para Contas (estado, regras da mesa, saques).
     * Com a conta ligada, contam os números da corretora e também as posições que
     * nunca foram registadas no journal; sem ligação, conta o que está no journal.
     * Devolve { trades, fonte: 'conta' | 'journal' }.
     */
    operacoesDaConta(contaT) {
      const doJournal = st.db.trades.filter((t) => t.contaId === contaT.id);
      const num = String(contaT.numero || '').replace(/\s/g, '');
      if (!num || !this.ops().some((o) => String(o.conta) === num)) return { trades: doJournal, fonte: 'journal' };
      const lista = this.paraAnalise() || [];
      const desta = (t) => t.contaId === contaT.id
        || (!t.contaId && String(t.contaNum || (t.conta && t.conta.conta) || '') === num);
      return { trades: lista.filter(desta), fonte: 'conta' };
    },

    /** As operações para a Análise: verificadas pela conta quando há conta. */
    paraAnalise() {
      const c = this.conciliacao();
      if (!c) return null;
      return KA.conciliar.verificadas(this._comparaveis(this.ops()), c, this.ops())
        .map((t) => (t.soNaConta && !t.contaId ? Object.assign(t, { contaId: this.contaDe({ conta: t.conta && t.conta.conta }) }) : t))
        .concat(st.db.trades.filter((t) => !this._comparaveis(this.ops()).includes(t)))
        .filter((t) => !t.aberta);
    }
  };

  KA.conta = conta;
})(window.KA = window.KA || {});
