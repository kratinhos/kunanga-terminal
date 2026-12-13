/* ==========================================================================
   O DIA: o plano antes do mercado, a checklist e a sessão.

   Vive na pasta do aluno (db.diario), um registo por dia:
     { id: '2026-12-12', vies, niveis, regra, checks[], inicio, fim,
       semOperar: { como, motivos[], emocao, nota, imagens[] } }
   O `id` é a data. Com ele, dois aparelhos juntam os dias um do outro sem
   perder nenhum (core/sync.js, juntarPorId).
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
      const d = this.de(data);
      Object.assign(d, campos);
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
