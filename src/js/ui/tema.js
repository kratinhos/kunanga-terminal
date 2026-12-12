/* ==========================================================================
   TEMA — escuro (predefinido) ou claro.

   O tema é só um atributo no <html>: `data-tema="claro"`. Todos os
   componentes leem variáveis CSS, por isso nenhum deles precisa de saber
   em que tema está. Os gráficos são a exceção: como são SVG gerado em
   JavaScript, lêem as variáveis no momento em que são desenhados — daí o
   redesenho da vista ao trocar.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const TEMAS = ['escuro', 'claro'];

  const tema = {
    atual: 'escuro',

    /** Lê a preferência guardada, ou a do sistema à primeira utilização. */
    iniciar() {
      const guardado = KA.Store.get('tema');
      if (TEMAS.includes(guardado)) this.atual = guardado;
      else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches)
        this.atual = 'claro';
      this.aplicar(this.atual, true);
    },

    aplicar(nome, silencioso) {
      this.atual = TEMAS.includes(nome) ? nome : 'escuro';
      if (this.atual === 'claro') document.documentElement.setAttribute('data-tema', 'claro');
      else document.documentElement.removeAttribute('data-tema');

      const meta = u.$('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', this.atual === 'claro' ? '#F2F5FA' : '#060A14');

      KA.Store.set('tema', this.atual);
      this.pintarBotoes();

      // Os gráficos SVG guardaram as cores antigas: têm de ser redesenhados.
      if (!silencioso && KA.app && KA.app.atual && KA.views[KA.app.atual]) KA.app.render(true);
    },

    alternar() {
      KA.Store.set('tema-escolhido', true);
      this.aplicar(this.atual === 'claro' ? 'escuro' : 'claro');
      u.toast(this.atual === 'claro' ? 'Tema claro.' : 'Tema escuro.');
    },

    /** Ícone e legenda de qualquer botão de tema presente no ecrã. */
    pintarBotoes() {
      u.$$('[data-tema-toggle]').forEach((b) => {
        const claro = this.atual === 'claro';
        b.innerHTML = u.icon(claro ? 'lua' : 'sol', 15);
        b.setAttribute('title', claro ? 'Mudar para tema escuro' : 'Mudar para tema claro');
        b.setAttribute('aria-label', b.getAttribute('title'));
      });
    }
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-tema-toggle]')) tema.alternar();
  });

  KA.tema = tema;
})(window.KA = window.KA || {});
