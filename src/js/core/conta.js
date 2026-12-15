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
  const MAX = 3000;

  const deLinha = (l) => ({
    ticket: String(l.ticket), conta: l.conta, ativo: l.ativo, direcao: l.direcao, volume: +l.volume,
    abertura: l.abertura, fecho: l.fecho,
    precoEntrada: +l.preco_entrada, precoSaida: +l.preco_saida,
    slInicial: l.sl_inicial == null ? null : +l.sl_inicial, slFinal: l.sl_final == null ? null : +l.sl_final,
    tp: l.tp == null ? null : +l.tp, lucro: +l.lucro,
    mfe: l.mfe == null ? null : +l.mfe, mae: l.mae == null ? null : +l.mae, tipoConta: l.tipo_conta
  });

  const conta = {
    _ops: {},       // aluno → posições
    _estado: {},    // aluno → { conta, corretora, tipo, ultimo_contacto, … } | null
    _c: null,       // a última conciliação { chave, resultado }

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

    /** Vai buscar as posições e o estado da ligação do aluno. */
    async atualizar(id) {
      id = id || this.alunoId();
      if (!id || !this._podeNuvem()) return this.ops(id);
      const acad = KA.nuvem.academiaId();
      const eMentor = KA.Auth.eMentor();
      const [linhas, estado] = await Promise.all([
        KA.nuvem.pedir(`conta_operacoes?academia_id=eq.${acad}&aluno_id=eq.${encodeURIComponent(id)}&order=fecho.desc&limit=${MAX}`),
        KA.nuvem.pedir('rpc/kd_estado_conta', { method: 'POST', body: JSON.stringify(eMentor ? { p_academia: acad, p_aluno: id } : { p_academia: acad }) })
          .catch(() => null)
      ]);
      this._ops[id] = (linhas || []).map(deLinha);
      this._estado[id] = estado || null;
      KA.Store.set('conta:' + id, this._ops[id]);
      this._c = null;
      return this._ops[id];
    },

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
        KA.contasTrading.garantirMt5(num, { corretora: est.conta === num ? est.corretora : '', tipo: o.tipoConta, moeda: est.moeda });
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
      const novas = c.soNaConta.map((op) => Object.assign(KA.conciliar.paraTrade(op, rMon), { contaId: this.contaDe(op) }));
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
