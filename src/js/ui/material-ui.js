/* ==========================================================================
   MATERIAL INICIAL no ecrã: a faixa no topo do Dashboard e a secção da
   Biblioteca. Os botões trazem data-livro, data-livro-lido ou
   data-material-fechar, e respondem em qualquer vista.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state, mt = KA.material;

  function cartao(a, l, i) {
    const pronto = mt.pronto(l), e = mt.estado(a, l.id), n = i + 1;
    const capa = pronto ? `<img src="/material/capa-${n}.webp" alt="" width="360" height="511" loading="lazy">` : `<span class="ml-vazia" aria-hidden="true">${n}</span>`;
    const meio = `<span class="ml-capa">${capa}</span>
      <span class="ml-n">Volume ${n}${pronto ? ` · ${l.paginas} páginas` : ''}</span>
      <b>${u.esc(l.titulo)}</b><span class="ml-sobre">${u.esc(l.sobre)}</span>`;
    if (!pronto) return `<article class="ml-livro ml-espera">${meio}<span class="tag">Em preparação</span></article>`;
    const pode = mt.podeMarcar();
    return `<article class="ml-livro"><button type="button" class="ml-abrir" data-livro="${l.id}" aria-label="Abrir o volume ${n}, ${u.esc(l.titulo)} (PDF)">${meio}</button>
      ${pode ? `<button type="button" class="btn sm ${e === 'Lido' ? 'ghost' : ''}" data-livro-lido="${l.id}" aria-pressed="${e === 'Lido'}">${e === 'Lido' ? u.icon('check', 13) + 'Lido' : 'Marcar como lido'}</button>`
        : `<span class="tag ${e === 'Lido' ? 'g' : ''}">${e || 'Por abrir'}</span>`}</article>`;
  }

  const estante = (a) => `<div class="ml-estante">${mt.LIVROS.map((l, i) => cartao(a, l, i)).join('')}</div>`;

  KA.materialUi = {
    /** No topo do Dashboard, a partir da primeira entrada. */
    painel() {
      const a = st.db;
      if (!mt.noPainel(a)) return '';
      const l = mt.seguinte(a), n = mt.LIVROS.indexOf(l) + 1, meio = mt.estado(a, l.id) === 'Aberto';
      return `<section class="panel mb-3" id="materialInicial">
        <div class="phead"><h3>Material de estudo inicial</h3>
          ${mt.podeMarcar() ? '<button type="button" class="btn sm ghost push" data-material-fechar>Esconder</button>' : ''}</div>
        <div class="pbody">
          <p class="ml-intro">${n === 1 && !meio ? 'Começa por estes ebooks, pela ordem dos volumes. Cada um usa o que aprendeste no anterior.'
            : `${meio ? 'Estás no' : 'A seguir tens o'} volume ${n}, ${u.esc(l.titulo)}.`}</p>
          ${estante(a)}</div></section>`;
    },

    /** Na Biblioteca fica sempre, mesmo depois de lido ou escondido. */
    biblioteca() {
      const a = st.db;
      if (!mt.para(a)) return '';
      const p = mt.progresso(a);
      return ui.panel({ titulo: 'Material de estudo inicial', meta: `${p.lidos} de ${p.total} lidos`, corpo: estante(a) });
    }
  };

  document.addEventListener('click', (e) => {
    const abrir = e.target.closest('[data-livro]'), lido = e.target.closest('[data-livro-lido]');
    if (abrir) { mt.abrir(abrir.dataset.livro).then((ok) => { if (ok) KA.app.render(true); }); return; }
    if (lido) {
      const id = lido.dataset.livroLido, era = mt.estado(st.alunoAtivo(), id) === 'Lido';
      mt.marcar(id, { aberto: u.hoje(), lido: era ? null : u.hoje() });
      KA.app.render(true);
      if (!era) u.toast(mt.seguinte(st.alunoAtivo()) ? 'Volume marcado como lido.' : 'Leste os volumes todos. Continuam na Biblioteca.');
      return;
    }
    if (e.target.closest('[data-material-fechar]')) {
      mt.esconder();
      KA.app.render(true);
      u.toast(KA.app.menu().some((m) => m.id === 'biblioteca') ? 'Os ebooks continuam na Biblioteca.' : 'Material escondido do Dashboard.');
    }
  });
})(window.KA = window.KA || {});
