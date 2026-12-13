/* ==========================================================================
   DICAS — a explicação de cada número, a um toque de distância.

   Um só elemento reaproveitado, posicionado junto ao ícone que o pediu.
   Funciona com o rato e com o teclado; em toque, o próprio clique mostra.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  let bolha = null;

  function garantir() {
    if (bolha) return bolha;
    bolha = document.createElement('div');
    bolha.className = 'dica';
    bolha.setAttribute('role', 'tooltip');
    document.body.appendChild(bolha);
    return bolha;
  }

  function mostrar(alvo) {
    const texto = alvo.dataset.dica;
    /* Com os valores escondidos, a dica também não os diz. */
    if (!texto || (alvo.hasAttribute('data-dica-priv') && document.body.classList.contains('oculto'))) return;
    const b = garantir();
    b.textContent = texto;
    b.classList.add('on');

    const r = alvo.getBoundingClientRect();
    const largura = Math.min(260, window.innerWidth - 24);
    b.style.maxWidth = largura + 'px';

    // Encosta à esquerda ou à direita conforme o espaço disponível.
    const x = Math.min(Math.max(12, r.left + r.width / 2 - largura / 2), window.innerWidth - largura - 12);
    const acima = r.top > 120;
    b.style.left = x + 'px';
    b.style.top = (acima ? r.top - b.offsetHeight - 8 : r.bottom + 8) + 'px';
  }

  function esconder() { if (bolha) bolha.classList.remove('on'); }

  document.addEventListener('mouseover', (e) => {
    const alvo = e.target.closest('[data-dica]');
    if (alvo) mostrar(alvo); else esconder();
  });
  document.addEventListener('focusin', (e) => {
    const alvo = e.target.closest('[data-dica]');
    if (alvo) mostrar(alvo);
  });
  document.addEventListener('focusout', esconder);
  document.addEventListener('click', (e) => {
    const alvo = e.target.closest('[data-dica]');
    if (alvo) { e.preventDefault(); mostrar(alvo); }
    else esconder();
  });
  document.addEventListener('scroll', esconder, true);
  window.addEventListener('resize', esconder);

  KA.dicas = { mostrar, esconder };
})(window.KA = window.KA || {});
