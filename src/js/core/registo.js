/* ==========================================================================
   REGISTO: o que a janela de registar operação sabe, sem nada de ecrã.

   A janela trabalha sobre um `estado` simples, em que cada campo é o que a
   pessoa escreveu. Uma operação nova, uma que se corrige e um rascunho são o
   mesmo estado, por isso abrem todos pelo mesmo caminho.

   Os rascunhos ficam neste aparelho e numa pasta por aluno. Não seguem para a
   nuvem: ainda não são registos.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;
  const PRECOS = ['entrada', 'stop', 'alvo', 'saida', 'usd', 'risco'];

  /** Número escrito à portuguesa, ou null. */
  const num = (v) => { const n = u.num(v == null ? '' : v); return isNaN(n) ? null : n; };
  const dec = (n) => (n == null || n === '' ? '' : String(n).replace('.', ','));
  const agora = () => { const d = new Date(); return [d.getHours(), d.getMinutes()].map((x) => String(x).padStart(2, '0')).join(':'); };
  const copia = (o) => JSON.parse(JSON.stringify(o));

  const registo = {
    num,

    /* --- Estados ----------------------------------------------------------- */
    novo(o) {
      const e = {
        aba: 'operacao', modo: 'basico', fechada: false,
        data: u.hoje(), hora: agora(), janela: '', janelaManual: false, conta: '',
        ativo: '', direcao: 'Compra', contratos: '1', modelo: '', condicao: '',
        entrada: '', stop: '', alvo: '', risco: '',
        checks: KA.acesso.checklist(st.db).map(() => true), confianca: '', emocao: '', motivo: '',
        saida: '', usd: '', res: 'ganho', r: '', plano: 'seguido', tempo: '', emocaoSaida: '', licao: '',
        fases: KA.fasesVazias(),
        dData: u.hoje(), dComo: '', dMotivos: [], dEmocao: '', dNota: '', dImagens: []
      };
      Object.assign(e, o);
      e.janela = e.janela || this.janelaDaHora(e.data, e.hora);
      return e;
    },

    /**
     * O estado de uma operação que já existe. A que está por fechar abre no
     * fecho, que é a única coisa que lhe falta.
     */
    deOperacao(t, o) {
      const r = t.r || 0;
      return this.novo(Object.assign({
        fechada: true, data: t.data || u.hoje(), hora: t.hora || '', janela: t.janela || '', janelaManual: true, conta: t.contaId || '',
        ativo: t.ativo || '', direcao: t.direcao || 'Compra', contratos: t.contratos == null ? '1' : String(t.contratos),
        modelo: t.modelo || '', condicao: t.condicao || '',
        entrada: dec(t.precoEntrada), stop: dec(t.precoStop), alvo: dec(t.precoAlvo), risco: dec(t.riscoPct),
        checks: (t.checklist || []).map(Boolean), confianca: t.confianca == null ? '' : String(t.confianca),
        emocao: t.emocao || '', motivo: t.motivo || '',
        saida: dec(t.precoSaida), usd: dec(t.usd),
        res: r < 0 ? 'perda' : r > 0 || t.aberta ? 'ganho' : 'nulo', r: t.aberta ? '' : dec(Number(Math.abs(r).toFixed(2))),
        plano: t.plano || (t.aberta ? 'seguido' : ''), tempo: t.tempo == null ? '' : String(t.tempo),
        emocaoSaida: t.emocaoSaida || '', licao: t.licao || '',
        fases: Object.assign(KA.fasesVazias(), copia(t.fases || {}))
      }, o));
    },

    deDia(d, o) {
      const s = d.semOperar || {};
      return this.novo(Object.assign({ aba: 'dia', dData: d.id, dComo: s.como || '', dMotivos: (s.motivos || []).slice(),
        dEmocao: s.emocao || '', dNota: s.nota || '', dImagens: (s.imagens || []).slice() }, o));
    },

    /* --- Contas ------------------------------------------------------------ */
    /**
     * A janela do mercado a que pertence uma hora deste aparelho. Os limites
     * contam-se em Nova Iorque, que é por onde as bolsas de futuros acertam o
     * dia, e assim a mudança de hora de lá não baralha quem opera de Luanda.
     */
    janelaDaHora(data, hora) {
      const d = new Date(`${data}T${hora || ''}`);
      if (!hora || isNaN(d)) return '';
      const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' }).format(d));
      return KA.JANELAS[h >= 18 || h < 2 ? 0 : h < 8 ? 1 : h < 12 ? 2 : 3];
    },

    /** Risco, R planeado e R do fecho. `erro` diz o que não bate certo. */
    calcular(e) {
      const en = num(e.entrada), s = num(e.stop), a = num(e.alvo), x = e.fechada ? num(e.saida) : null;
      const sinal = e.direcao === 'Compra' ? 1 : -1, nome = sinal > 0 ? 'compra' : 'venda';
      if (en == null || s == null) return { risco: null };
      const risco = (en - s) * sinal;
      if (risco <= 0) return { risco: null, erro: `O stop está do lado errado da entrada para uma ${nome}. Confirma os preços.` };
      const c = { risco, planeado: null, movimento: null, r: null };
      if (a != null) {
        const ganho = (a - en) * sinal;
        if (ganho <= 0) c.erro = `O alvo está do lado errado da entrada para uma ${nome}. Confirma os preços.`;
        else c.planeado = ganho / risco;
      }
      if (x != null) { c.movimento = (x - en) * sinal; c.r = c.movimento / risco; }
      return c;
    },

    /** O campo do R leva só o tamanho, porque num telemóvel falta a tecla de menos. */
    rAssinado(e) {
      if (e.res === 'nulo') return 0;
      const n = num(e.r);
      return n == null ? null : (e.res === 'perda' ? -1 : 1) * Math.abs(n);
    },

    /* --- Guardar ----------------------------------------------------------- */
    /** O primeiro problema que impede de guardar, ou null. */
    validar(e) {
      if (e.aba === 'dia') {
        if (!e.dData) return { campo: 'dData', texto: 'Escolhe o dia.' };
        const n = st.db.trades.filter((t) => t.data === e.dData).length;
        if (n) return { campo: 'dData', texto: `Nesse dia tens ${u.plural(n, 'operação registada', 'operações registadas')}. Escolhe outro dia.` };
        return e.dComo ? null : { campo: 'dComo', texto: 'Diz como foi o dia.' };
      }
      if (!e.ativo.trim()) return { campo: 'ativo', texto: 'Indica o ativo.' };
      if (!e.fechada && num(e.entrada) == null) return { campo: 'entrada', texto: 'Indica o preço de entrada. Sem ele a operação aberta não diz nada.' };
      if (e.fechada && this.rAssinado(e) == null) {
        return num(e.saida) != null && num(e.stop) == null
          ? { campo: 'r', texto: 'Sem stop não há como calcular o R. Preenche o stop ou escreve o tamanho em R.' }
          : { campo: 'r', texto: 'Falta o resultado. Escreve o preço de saída ou o tamanho em R, por exemplo 1,5.' };
      }
      return null;
    },

    /**
     * A operação pronta a guardar. `base` é a que se corrige: mantém o que a
     * janela não mostra, como a origem (importada, ligação MT5) e a posição
     * da conta a que está ligada.
     */
    operacao(e, base) {
      const p = PRECOS.reduce((o, c) => { o[c] = num(e[c]); return o; }, {}), f = e.fechada;
      return Object.assign({}, base || {}, {
        id: base ? base.id : null, contaId: e.conta, data: e.data || u.hoje(), hora: e.hora,
        ativo: e.ativo.trim().toUpperCase(), direcao: e.direcao, modelo: e.modelo, janela: e.janela, condicao: e.condicao,
        contratos: num(e.contratos) || 1, precoEntrada: p.entrada, precoStop: p.stop, precoAlvo: p.alvo, riscoPct: p.risco,
        checklist: e.checks.slice(), confianca: e.confianca === '' ? null : +e.confianca, emocao: e.emocao, motivo: e.motivo.trim(),
        aberta: !f, precoSaida: f ? p.saida : null, usd: f ? p.usd : null, r: f ? this.rAssinado(e) : null,
        tempo: f && e.tempo !== '' ? num(e.tempo) : null, plano: f ? e.plano : '', emocaoSaida: f ? e.emocaoSaida : '', licao: f ? e.licao.trim() : '',
        /* Registada de uma assentada, nasceu com o resultado à vista. Não se
           proíbe (há quem registe a semana ao sábado) mas fica marcado,
           porque nessas o estado à entrada vale menos. */
        emDiferido: base ? base.emDiferido : f,
        fases: e.fases
      });
    },

    semOperar: (e) => ({ como: e.dComo, motivos: e.dMotivos.slice(), emocao: e.dEmocao, nota: e.dNota.trim(), imagens: e.dImagens.slice() }),

    /* --- Rascunhos --------------------------------------------------------- */
    rascunhos: {
      _chave: () => 'rascunhos:' + (st.alunoAtivo() || {}).id,

      /** Do mais recente para o mais antigo. O de uma operação que já não existe não conta. */
      lista() {
        return (KA.Store.get(this._chave()) || [])
          .filter((x) => x.id === 'novo' || x.id.startsWith('dia:') || st.db.trades.some((t) => t.id === x.id))
          .sort((a, b) => b.alterado.localeCompare(a.alterado));
      },

      ler(id) { return this.lista().find((x) => x.id === id) || null; },

      guardar(id, estado) {
        const e = copia(estado), curtas = (l) => (l || []).filter((v) => !/^data:/.test(v));
        /* Uma imagem por extenso encheria o armazenamento dos registos. */
        Object.keys(e.fases).forEach((f) => { e.fases[f] = curtas(e.fases[f]); });
        e.dImagens = curtas(e.dImagens);
        const r = { id, alterado: new Date().toISOString(), estado: e };
        KA.Store.set(this._chave(), this.lista().filter((x) => x.id !== id).concat(r));
        return r;
      },

      apagar(id) {
        const l = this.lista().filter((x) => x.id !== id);
        if (l.length) KA.Store.set(this._chave(), l); else KA.Store.remove(this._chave());
      },

      titulo(x) {
        const e = x.estado;
        return e.aba === 'dia' ? `Dia sem operar · ${u.dataCurta(e.dData)}`
          : `${e.ativo.trim().toUpperCase() || 'Operação sem ativo'} · ${e.direcao} · ${u.dataCurta(e.data)}`;
      }
    }
  };

  KA.registo = registo;
})(window.KA = window.KA || {});
