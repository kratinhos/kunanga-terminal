/* ==========================================================================
   BOAS-VINDAS — a primeira vez que alguém entra.

   Primeiro escolhe o tema, com o terminal verdadeiro à frente nos dois
   aspetos. Depois o nome aparece no ecrã, com o losango da casa a
   desenhar-se, e a seguir abre o guia.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;

  const LOSANGO = `<svg class="bv-losango" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
        <path pathLength="1" d="M200 12 388 200 200 388 12 200Z"/><path pathLength="1" d="M200 58 342 200 200 342 58 200Z"/>
        <path pathLength="1" d="M200 96 304 200 200 304 96 200Z"/><path pathLength="1" d="M200 132 268 200 200 268 132 200Z"/>
      </g></svg>`;

  const boasVindas = {
    /** @param {Function} depois — o que abre a seguir (o guia). */
    mostrar(depois) {
      const el = document.createElement('div');
      el.id = 'boasVindas';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      document.body.appendChild(el);
      this.el = el;
      this.depois = depois;
      this.tema();
    },

    tema() {
      const op = (id, nome, texto) => `<button type="button" class="bv-tema" data-tema-op="${id}" aria-pressed="${KA.tema.atual === id}">
          <span class="bv-janela"><img src="/conhecer/img/painel${id === 'claro' ? '' : '-escuro'}.webp" alt="" width="2040" height="1290"></span>
          <span class="bv-nome">${u.icon(id === 'claro' ? 'sol' : 'lua', 16)}<b>${nome}</b><small>${texto}</small></span></button>`;
      this.el.setAttribute('aria-label', 'Escolhe o teu tema');
      this.el.innerHTML = `<div class="bv-in">
          <h2>Escolhe o teu tema</h2>
          <p class="bv-lead">Podes mudar quando quiseres, no botão do sol e da lua.</p>
          <div class="bv-temas">${op('escuro', 'Escuro', 'Cansa menos a vista à noite.')}${op('claro', 'Claro', 'Lê-se melhor com muita luz.')}</div>
          <button type="button" class="btn pri" data-continuar>Continuar</button>
        </div>`;
      u.$$('[data-tema-op]', this.el).forEach((b) => b.addEventListener('click', () => {
        KA.Store.set('tema-escolhido', true);
        KA.tema.aplicar(b.dataset.temaOp);
        u.$$('[data-tema-op]', this.el).forEach((x) => x.setAttribute('aria-pressed', x === b));
      }));
      u.$('[data-continuar]', this.el).addEventListener('click', () => this.saudar());
      /* Sem rede as capturas não chegam: ficam os nomes dos temas. */
      u.$$('img', this.el).forEach((i) => i.addEventListener('error', () => i.remove()));
      u.$('[data-tema-op][aria-pressed=true]', this.el).focus();
    },

    saudar() {
      const nome = String((st.db.perfil || {}).nome || '').trim().split(/\s+/)[0] || '';
      this.el.setAttribute('aria-label', 'Olá');
      this.el.innerHTML = `<div class="bv-ola">${LOSANGO}<p>Olá,</p><h2>${u.esc(nome)}</h2><p class="bv-sub">O teu terminal está pronto.</p></div>`;
      /* Na saudação e não no ecrã todo: o clique em "Continuar" ainda vai a subir e fechava-a logo. */
      u.$('.bv-ola', this.el).addEventListener('click', () => this.fechar());
      setTimeout(() => this.fechar(), KA.movimento.calmo() ? 1400 : 2600);
    },

    fechar() {
      const el = this.el;
      if (!el) return;
      this.el = null;
      const fim = () => { el.remove(); this.depois(); };
      if (KA.movimento.calmo() || !el.animate) { fim(); return; }
      el.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(12px)' }],
        { duration: 420, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}).then(fim);
    }
  };

  KA.boasVindas = boasVindas;
})(window.KA = window.KA || {});
