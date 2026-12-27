/* ==========================================================================
   VISTA — BIBLIOTECA
   Materiais da academia por categoria. Neste MVP não há upload: o estado
   de leitura é o que interessa acompanhar.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  let categoria = '';   // '' = todas

  function cartao(m) {
    return `<button class="doc" data-doc="${m.id}">
      <span class="ic">${u.icon('file')}</span>
      <span class="txt">
        <span class="t">${u.esc(m.titulo)}</span>
        <span class="meta">${u.esc(m.categoria)} · ${u.dataCurta(m.data)}</span>
        <span class="st">${ui.estadoTag(m.estado)}</span>
      </span>
    </button>`;
  }

  KA.views.biblioteca = {
    titulo: 'Biblioteca',
    sub: () => {
      const lidos = st.db.materiais.filter((m) => m.estado === 'Lido').length;
      return `${lidos} de ${st.db.materiais.length} materiais lidos`;
    },

    render() {
      const mats = st.db.materiais;
      const lista = categoria ? mats.filter((m) => m.categoria === categoria) : mats;
      const lidos = mats.filter((m) => m.estado === 'Lido').length;

      const chips = ['', ...KA.CATEGORIAS].map((c) => {
        const n = c ? mats.filter((m) => m.categoria === c).length : mats.length;
        return `<button class="chip ${c === categoria ? 'on' : ''}" data-cat="${u.esc(c)}">${
          c ? u.esc(c) : 'Tudo'} <span class="num">${n}</span></button>`;
      }).join('');

      return `
        ${KA.pensador ? KA.pensador.topo() : ''}
        ${KA.materialUi.biblioteca()}
        <div class="mt-4"></div>
        ${ui.panel({
          titulo: 'Progresso de leitura',
          meta: `${mats.length ? Math.round(lidos / mats.length * 100) : 0}%`,
          corpo: `<span class="bar"><i style="width:${mats.length ? lidos / mats.length * 100 : 0}%"></i></span>
                  <p class="small mt-3">Toca num material para mudar o estado. Ler tudo é uma das quatro metas do programa.</p>`
        })}
        <div class="filters mt-4">${chips}</div>
        ${lista.length
          ? `<div class="libgrid">${lista.map(cartao).join('')}</div>`
          : ui.vazio({ titulo: 'Sem materiais nesta categoria', texto: 'Escolhe outra categoria para ver o que já está disponível.' })}`;
    },

    montar(el) {
      el.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-cat]');
        if (chip) { categoria = chip.dataset.cat; KA.app.render(true); return; }
        const doc = e.target.closest('[data-doc]');
        if (doc) this.ficha(doc.dataset.doc);
      });
    },

    ficha(id) {
      const m = st.db.materiais.find((x) => x.id === id);
      if (!m) return;
      ui.modal({
        titulo: m.titulo,
        sub: `${m.categoria} · adicionado a ${u.dataCurta(m.data)}`,
        corpo: `
          <div class="fgroup">
            <span class="flabel">Estado da leitura</span>
            <div class="seg" id="estado">
              ${KA.ESTADOS.map((s) => `<button type="button" data-e="${u.esc(s)}"
                class="${s === m.estado ? 'on' : ''}">${u.esc(s)}</button>`).join('')}
            </div>
          </div>
          <p class="small">O upload de ficheiros entra numa versão seguinte. Por agora, marca o que já leste para a biblioteca refletir o teu percurso real.</p>`,
        rodape: `<button class="btn ghost" data-fechar>Fechar</button>`,
        aoMontar: (mo) => {
          mo.querySelector('#estado').addEventListener('click', (e) => {
            const b = e.target.closest('[data-e]');
            if (!b) return;
            m.estado = b.dataset.e;
            st.guardar();
            u.$$('#estado button', mo).forEach((x) => x.classList.toggle('on', x === b));
            u.toast(`"${m.titulo}" marcado como ${m.estado.toLowerCase()}.`);
            KA.app.render(true);
          });
        }
      });
    }
  };
})(window.KA = window.KA || {});
