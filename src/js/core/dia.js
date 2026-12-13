/* ==========================================================================
   O DIA: o plano antes do mercado, a checklist e a sessão.

   Vive na pasta do aluno (db.diario), um registo por dia:
     { id: '2026-12-12', vies, niveis, regra, checks[], inicio, fim,
       semOperar: { como, motivos[], emocao, nota, imagens[] },
       revisao: { plano, cabeca, fim, quebras[], bem, mudar, licao },
       semana: { nota, foco, repetir, parar, proximo }, em: {} }
   O `semana` só existe nas segundas-feiras: é o balanço dessa semana (core/semana.js).
   O `id` é a data. O plano escreve-se de manhã num aparelho e a revisão à
   noite noutro, por isso cada parte leva a hora em que mudou (`em`) e dois
   aparelhos juntam o mesmo dia parte a parte.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;
  const VIES = ['Alta', 'Baixa', 'Neutro'];

  /* Um dia sem operações pode ser disciplina, medo ou descanso. São três
     coisas diferentes e só quem lá esteve as distingue. */
  const COMO = [
    ['regras', 'Segui as regras', 'Não apareceu nada do meu plano e fiquei de fora.'],
    ['perdido', 'Deixei passar', 'A entrada apareceu e eu não a fiz.'],
    ['folga', 'Dia de folga', 'Não era dia de operar.']
  ];
  const MOTIVOS = ['Nenhuma entrada válida', 'Hesitei', 'Esperei e passou', 'Mercado lateral', 'Notícias',
                   'Já tinha a meta cumprida', 'Fora da minha janela', 'Assunto pessoal'];

  const PARTES = { plano: ['vies', 'niveis', 'regra'], checks: ['checks'], sessao: ['inicio', 'fim'], semOperar: ['semOperar'], revisao: ['revisao'], semana: ['semana'] };
  /* Um null é uma decisão (apagou-se); só o que nunca se escreveu está vazio. */
  const vazio = (v) => v === undefined || v === '' || (Array.isArray(v) && !v.length);

  const dia = {
    VIES, COMO, MOTIVOS,
    como: (v) => (COMO.find(([id]) => id === v) || ['', 'Dia sem operar'])[1],

    lista(db) {
      db = db || st.db;
      if (!db.diario) db.diario = [];
      return db.diario;
    },

    /** O registo de um dia, ou um vazio que ainda não foi guardado. */
    de(data, db) {
      const id = data || u.hoje();
      return this.lista(db).find((x) => x.id === id) || { id, vies: '', niveis: '', regra: '', checks: [], inicio: '', fim: '' };
    },

    guardar(campos, data) {
      const d = this.de(data), agora = new Date().toISOString();
      Object.assign(d, campos);
      d.em = Object.assign({}, d.em);
      Object.keys(PARTES).forEach((p) => { if (PARTES[p].some((c) => c in campos)) d.em[p] = agora; });
      if (!this.lista().includes(d)) this.lista().push(d);
      st.guardar();
      return d;
    },

    /** Os dias sem operar, do mais recente para trás. Se depois se registou uma operação nesse dia, deixa de contar. */
    semOperar() {
      const comTrades = new Set(st.db.trades.map((t) => t.data));
      return this.lista().filter((d) => d.semOperar && !comTrades.has(d.id)).sort((a, b) => b.id.localeCompare(a.id));
    },

    /* Fica a null em vez de sair do registo: sem marca nenhuma, o outro aparelho voltava a trazê-lo. */
    apagarSemOperar(data) {
      const d = this.de(data);
      if (!d.semOperar) return;
      st._libertarImagens({ fases: { dia: d.semOperar.imagens } });
      this.guardar({ semOperar: null }, data);
    },

    /** O mesmo dia em dois aparelhos: de cada parte fica a versão mais recente. Sem hora, a que tem conteúdo, e a deste aparelho em caso de empate. */
    juntarDia(meu, outro) {
      const r = Object.assign({}, outro, meu), em = Object.assign({}, outro.em, meu.em);
      Object.entries(PARTES).forEach(([p, campos]) => {
        const a = (meu.em || {})[p] || '', b = (outro.em || {})[p] || '';
        if (b > a || (a === b && campos.every((c) => vazio(meu[c])))) {
          campos.forEach((c) => { if (c in outro) r[c] = outro[c]; });
          if (b) em[p] = b;
        }
      });
      if (Object.keys(em).length) r.em = em;
      return r;
    },

    juntarListas(meus, outros) {
      const m = new Map();
      (outros || []).forEach((x) => { if (x && x.id) m.set(x.id, x); });
      (meus || []).forEach((x) => { if (x && x.id) m.set(x.id, m.has(x.id) ? this.juntarDia(x, m.get(x.id)) : x); });
      return [...m.values()];
    },

    temPlano: (d) => !!(d.vies || d.niveis || d.regra),

    /** Os pontos da checklist deste aluno, com o que já está marcado hoje. */
    checklist(data) {
      const d = this.de(data);
      return KA.acesso.checklist(st.alunoAtivo()).map((texto, i) => ({ texto, feito: !!(d.checks || [])[i] }));
    },

    marcar(i, feito, data) {
      const n = KA.acesso.checklist(st.alunoAtivo()).length;
      const antes = this.de(data).checks || [];
      const checks = Array.from({ length: n }, (_, k) => (k === i ? !!feito : !!antes[k]));
      return this.guardar({ checks }, data);
    },

    comecar() { return this.guardar({ inicio: new Date().toISOString(), fim: '' }); },
    terminar() { return this.guardar({ fim: new Date().toISOString() }); },

    /** Minutos de sessão: até ao fim, ou até agora se ainda decorre. */
    minutos(d, agora) {
      if (!d.inicio) return 0;
      return Math.max(0, Math.round((Date.parse(d.fim || (agora || new Date()).toISOString()) - Date.parse(d.inicio)) / 60000));
    },

    /** Das operações fechadas nesse dia, quantas seguiram o plano. */
    regras(data) {
      const t = st.fechadas().filter((x) => x.data === (data || u.hoje()) && x.plano);
      return { total: t.length, seguidas: t.filter((x) => x.plano === 'seguido').length };
    }
  };

  KA.dia = dia;
})(window.KA = window.KA || {});
