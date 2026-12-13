/* ==========================================================================
   BOAS-VINDAS: o princípio e o fim da primeira entrada.

   1. Escolher o tema, com o terminal a montar-se à frente nos dois aspetos
      (ui/miniatura.js).
   2. A visita guiada, numa conta de exemplo (ui/guia.js).
   3. As boas-vindas com o nome, que se desfazem e deixam ver o painel.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;
  const SUAVE = 'cubic-bezier(.22, 1, .36, 1)';
  const TEMAS = [['escuro', 'Escuro', 'Cansa menos a vista à noite.'], ['claro', 'Claro', 'Lê-se melhor com muita luz.']];

  const boasVindas = {
    /** O ecrã por cima de tudo, onde vivem os dois momentos. */
    abrir(nome) {
      const el = document.createElement('div');
      el.id = 'boasVindas';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', nome);
      el.tabIndex = -1;
      document.body.appendChild(el);
      return el;
    },

    /* --- O tema ------------------------------------------------------------ */

    /** @param {Function} depois: o que abre a seguir (a visita). */
    mostrar(depois) {
      const el = this.abrir('Escolhe o teu tema'), vista = { atual: 'painel' };
      const janela = (id) => u.$(`.bv-janela[data-tema-op="${id}"]`, el);
      const outro = (id) => TEMAS.find(([t]) => t !== id)[0];
      el.innerHTML = `<span class="bv-marca" aria-hidden="true">Kunanga</span>
        <div class="bv-in">
          <h2>Escolhe o teu tema</h2>
          <p class="bv-lead">Podes mudar quando quiseres, no botão do sol e da lua.</p>
          <div class="seg bv-abas" role="group" aria-label="O que ver na imagem">
            <button type="button" class="on" aria-pressed="true" data-ver="painel">Painel</button><button type="button" aria-pressed="false" data-ver="diario">Diário</button></div>
          <div class="bv-palco">${TEMAS.map(([id]) => `<div class="bv-janela" data-tema-op="${id}"></div>`).join('')}</div>
          <div class="bv-ops" role="radiogroup" aria-label="Tema">${TEMAS.map(([id, nome, texto]) => `<label class="bv-op">
            <input type="radio" name="bvTema" value="${id}" ${KA.tema.atual === id ? 'checked' : ''}><i aria-hidden="true"></i><b>${nome}</b><small>${texto}</small></label>`).join('')}</div>
          <button type="button" class="btn pri" data-continuar></button>
          <p class="bv-nota">Os números da imagem são de exemplo.</p>
        </div>`;

      const pintar = (id) => {
        u.$$('.bv-janela', el).forEach((j) => j.classList.toggle('frente', j.dataset.temaOp === id));
        u.$('[data-continuar]', el).textContent = `Continuar com o tema ${id}`;
      };
      const escolher = (id) => {
        KA.Store.set('tema-escolhido', true);
        if (id === KA.tema.atual) return;
        KA.miniatura.parar(janela(outro(id)));
        KA.tema.aplicar(id, true);
        pintar(id);
        KA.miniatura.montar(janela(id), id, vista.atual);
      };

      pintar(KA.tema.atual);
      janela(outro(KA.tema.atual)).innerHTML = KA.miniatura.html(outro(KA.tema.atual), 'painel');
      KA.miniatura.montar(janela(KA.tema.atual), KA.tema.atual, 'painel');
      el.addEventListener('change', (e) => { if (e.target.name === 'bvTema') escolher(e.target.value); });
      el.addEventListener('click', (e) => {
        const j = e.target.closest('.bv-janela'), ver = e.target.closest('[data-ver]');
        if (j) { const r = u.$(`input[value="${j.dataset.temaOp}"]`, el); r.checked = true; escolher(r.value); }
        if (ver && ver.dataset.ver !== vista.atual) {
          vista.atual = ver.dataset.ver;
          u.$$('[data-ver]', el).forEach((b) => { b.classList.toggle('on', b === ver); b.setAttribute('aria-pressed', b === ver); });
          janela(outro(KA.tema.atual)).innerHTML = KA.miniatura.html(outro(KA.tema.atual), vista.atual);
          KA.miniatura.montar(janela(KA.tema.atual), KA.tema.atual, vista.atual);
        }
        if (e.target.closest('[data-continuar]')) {
          KA.Store.set('tema-escolhido', true);
          el.inert = true;
          depois();
          this.sair(el, 420);
        }
      });
      el.focus({ preventScroll: true });
    },

    /* --- O nome ------------------------------------------------------------ */

    /**
     * @param {Function} coberto: corre quando já não se vê o que está por trás.
     * @param {Function} aAbrir: corre quando o ecrã começa a desfazer-se.
     */
    saudar(coberto, aAbrir) {
      const calmo = KA.movimento.calmo();
      const nome = String((st.db.perfil || {}).nome || '').trim().split(/\s+/)[0];
      const temNome = nome && nome !== 'Estudante' && nome !== 'Trader';
      const frase = temNome ? 'Boas-vindas ao Kunanga,' : 'Boas-vindas ao', grande = temNome ? nome : 'Kunanga Terminal';
      const el = this.abrir(`${frase} ${grande}`);
      el.classList.add('bv-nome');
      el.innerHTML = `<i class="bv-pano" aria-hidden="true"></i><i class="bv-pano baixo" aria-hidden="true"></i>
        <div class="bv-ola"><p aria-hidden="true">${[...frase].map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</p>
          <h2>${u.esc(grande)}</h2></div>`;
      el.focus({ preventScroll: true });

      let fechado = false;
      const cobrir = (() => { let f = false; return () => { if (!f && el.isConnected) { f = true; coberto(); } }; })();
      const fechar = () => {
        if (fechado) return;
        fechado = true;
        document.removeEventListener('keydown', tecla);
        /* A sessão acabou entretanto: quem fechou a visita já arrumou tudo. */
        if (!el.isConnected) return;
        cobrir();
        aAbrir();
        this.sair(el, 700);
      };
      const tecla = (e) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); fechar(); } };
      setTimeout(cobrir, calmo ? 0 : 420);
      /* Quem tem pressa carrega em qualquer sítio. Só depois de o ecrã assentar:
         o clique que terminou a visita ainda pode vir a caminho. */
      setTimeout(() => { if (!fechado) { el.addEventListener('click', fechar); document.addEventListener('keydown', tecla); } }, 500);
      setTimeout(fechar, calmo ? 1600 : 3500);
    },

    sair(el, ms) {
      if (KA.movimento.calmo() || !el.animate) { el.remove(); return; }
      el.style.pointerEvents = 'none';
      el.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(14px)' }], { duration: ms, easing: SUAVE, fill: 'forwards' })
        .finished.catch(() => {}).then(() => el.remove());
    }
  };

  KA.boasVindas = boasVindas;
})(window.KA = window.KA || {});