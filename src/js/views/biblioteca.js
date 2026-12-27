/* ==========================================================================
   VISTA — BIBLIOTECA
   Materiais da academia por categoria. O texto de cada um está em
   core/orientacoes.js e lê-se aqui, numa janela.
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
                  <p class="small mt-3">Toca num material para o leres. Ler tudo é uma das quatro metas do programa.</p>`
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

    /** Só quem estuda marca a leitura; o mentor lê e não mexe. */
    marcar(m, estado) {
      if (KA.Auth.eMentor() || m.estado === estado) return;
      m.estado = estado;
      m.estadoEm = new Date().toISOString();
      st.guardar();
      KA.app.render(true);
    },

    ficha(id) {
      const m = st.db.materiais.find((x) => x.id === id);
      if (!m) return;
      const o = KA.orientacao(m.titulo), lido = m.estado === 'Lido';
      /* A página ligada pode não estar no plano da pessoa. */
      const ir = o && o.ir && KA.app.menu().some((x) => x.id === o.ir[0]) ? o.ir : null;
      ui.modal({
        titulo: m.titulo,
        sub: o ? `${m.categoria} · ${o.minutos} min de leitura` : m.categoria,
        classe: 'orientacao',
        foco: '[data-fechar]',
        corpo: o ? `<div class="or-texto">${o.corpo}</div>` : '<p class="small">Este material ainda não tem texto. Fala com o teu mentor.</p>',
        rodape: `${KA.Auth.eMentor() ? '' : `<button class="btn ${lido ? '' : 'pri'}" data-or-lido>${lido ? 'Marcar como não lido' : `${u.icon('check', 14)}Marcar como lido`}</button>`}
          ${ir ? `<button class="btn ghost" data-or-ir>${u.esc(ir[1])}</button>` : ''}`,
        aoMontar: (mo) => {
          const bLido = mo.querySelector('[data-or-lido]'), bIr = mo.querySelector('[data-or-ir]');
          if (bLido) bLido.addEventListener('click', () => {
            this.marcar(m, lido ? 'Pendente' : 'Lido');
            ui.fechar();
            u.toast(lido ? 'Material marcado como não lido.' : 'Material marcado como lido.');
          });
          if (bIr) bIr.addEventListener('click', () => { ui.fechar(); KA.app.ir(ir[0]); });
        }
      });
      if (o && m.estado === 'Pendente') this.marcar(m, 'Em progresso');
    }
  };
})(window.KA = window.KA || {});
