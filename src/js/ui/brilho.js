/* ==========================================================================
   BRILHO — diz ao CSS onde está o rato (--px, --py, em píxeis do ecrã).
   O acabamento.css usa estes valores para acender o fio dos botões perto do
   rato. Um só valor no <html>, atualizado no máximo uma vez por imagem.
   ========================================================================== */
(function () {
  'use strict';
  const raiz = document.documentElement;
  let x = 0, y = 0, pedido = 0;
  const pintar = () => { pedido = 0; raiz.style.setProperty('--px', x + 'px'); raiz.style.setProperty('--py', y + 'px'); };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    if (!pedido) pedido = requestAnimationFrame(pintar);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { x = y = -999; if (!pedido) pedido = requestAnimationFrame(pintar); });
})();
