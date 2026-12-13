/* ==========================================================================
   CONTA DE EXEMPLO: o que a visita guiada mostra a quem ainda não registou nada.

   Vive só na memória. Enquanto está ligada, `KA.state.db` devolve uma cópia da
   pasta da pessoa com as operações de um trader (ou estudante) de demonstração.
   `alunoAtivo()` e `root` continuam a ser os verdadeiros, e é por eles que se
   guarda e se sincroniza: o exemplo nunca chega ao disco nem à nuvem.
   ========================================================================== */
(function (KA) {
  'use strict';

  const st = KA.state;
  const TRABALHO = ['trades', 'sessoes', 'dias', 'diario', 'ativos', 'modelos', 'metas', 'materiais', 'contasTrading'];

  KA.exemplo = {
    ligado: () => !!st.exemplo,

    /** @returns {boolean} se o exemplo ficou à vista (quem já tem operações vê as suas) */
    ligar() {
      const eu = st.alunoAtivo();
      if (!eu || (eu.trades || []).length) return false;
      const fonte = st.eTrader(eu) ? KA.tradersDemo()[0] : KA.seed().alunos[0];
      const copia = Object.assign({}, eu);
      TRABALHO.forEach((c) => { if (fonte[c]) copia[c] = fonte[c]; });
      st.exemplo = copia;
      return true;
    },

    desligar() { st.exemplo = null; }
  };
})(window.KA = window.KA || {});
