/* ==========================================================================
   O DIA: o plano antes do mercado, a checklist e a sessão.

   Vive na pasta do aluno (db.diario), um registo por dia:
     { id: '2026-12-12', vies, niveis, regra, checks[], inicio, fim }
   O `id` é a data. Com ele, dois aparelhos juntam os dias um do outro sem
   perder nenhum (core/sync.js, juntarPorId).
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;
  const VIES = ['Alta', 'Baixa', 'Neutro'];

  const dia = {
    VIES,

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
