/* ==========================================================================
   BOLHA — a cor do hover entra pelo ponto onde o rato entra no botão, cresce
   em círculo até o encher e sai pelo ponto onde o rato sai.

   Aqui só se diz ao CSS onde fica o centro do círculo (--bx, --by) e que
   raio tem de ter para cobrir o botão todo (--bd); o crescer e o encolher
   são uma transição em bolha.css. Só com rato: no toque não há hover.
   ========================================================================== */
(function () {
  'use strict';

  const SEL = '.btn:not(.pri):not(:disabled), .chip, .x, #shell .nav, .rg-pils button';

  /** Põe o centro no ponto do rato e o raio que chega ao canto mais longe. */
  function apontar(b, e, manter) {
    const r = b.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let d = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)) + 2;
    if (manter) d = Math.max(d, parseFloat(b.style.getPropertyValue('--bd')) || 0);
    b.style.setProperty('--bx', x + 'px');
    b.style.setProperty('--by', y + 'px');
    b.style.setProperty('--bd', d + 'px');
  }

  /** Na primeira passagem: o ::after precisa de um botão posicionado e de saber a borda. */
  function preparar(b) {
    const cs = getComputedStyle(b);
    if (cs.position === 'static') b.style.position = 'relative';
    const borda = parseFloat(cs.borderTopWidth) || 0;
    if (borda) b.style.setProperty('--bolha-borda', borda + 'px');
  }

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = e.target.closest && e.target.closest(SEL);
    if (!b || (e.relatedTarget && b.contains(e.relatedTarget))) return;
    const novo = !b.classList.contains('bolha');
    if (novo) preparar(b);
    apontar(b, e, false);
    b.classList.add('bolha');
    /* Na primeira vez o círculo ainda não existia: sem isto, nasce já cheio. */
    if (novo) void b.offsetWidth;
    b.classList.add('cheia');
  }, { passive: true });

  document.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = e.target.closest && e.target.closest('.bolha');
    if (!b || (e.relatedTarget && b.contains(e.relatedTarget))) return;
    /* O círculo ainda cobre tudo quando muda de centro, por isso não salta. */
    apontar(b, e, true);
    b.classList.remove('cheia');
  }, { passive: true });
})();
