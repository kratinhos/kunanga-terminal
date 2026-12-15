/* ==========================================================================
   PENSADOR — o Samanhonga (escultura cokwe) em linhas de ecrã antigo.

   A imagem é uma fotografia CC0 de Kellisson Silva (Wikimedia Commons),
   recortada e reduzida a cinzentos. Aqui é desenhada em cinco tons, com uma
   linha transparente a cada duas, como a estátua da Study Room da
   LiquidJournal. Ao aparecer desce de cima para baixo; depois a luz passa
   devagar de um lado ao outro e a figura estreita, o que se lê como rodar.
   De tempos a tempos uma faixa de linhas salta para o lado.

   Uso: KA.pensador.html('grande' | 'pequeno') devolve o <canvas>; o desenho
   começa sozinho quando o canvas entra na página. Parado fora do ecrã e
   quando o aparelho pede menos movimento.
   ========================================================================== */
(function (KA) {
  'use strict';

  const ESCALA = 1.5;   // píxeis de ecrã por píxel desenhado
  const TONS = 5;
  const CORTE = .56;    // só a parte de cima: cabeça, mão no queixo e braço
  const calmo = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let fonte = null, aCarregar = null;

  /* Lê a imagem uma vez: luminância esticada a 0..1 e o contorno. */
  function carregar() {
    if (fonte) return Promise.resolve(fonte);
    if (aCarregar) return aCarregar;
    aCarregar = new Promise((ok, falha) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        const n = c.width * c.height, lum = new Float32Array(n), alfa = new Uint8Array(n), vistos = [];
        for (let i = 0; i < n; i++) {
          alfa[i] = d[i * 4 + 3];
          lum[i] = d[i * 4];
          if (alfa[i] > 128) vistos.push(lum[i]);
        }
        vistos.sort((a, b) => a - b);
        const lo = vistos[Math.floor(vistos.length * .04)] || 0, hi = vistos[Math.floor(vistos.length * .97)] || 255;
        for (let i = 0; i < n; i++) lum[i] = Math.min(1, Math.max(0, (lum[i] - lo) / Math.max(1, hi - lo)));
        fonte = { w: c.width, h: c.height, lum, alfa };
        ok(fonte);
      };
      img.onerror = falha;
      img.src = 'assets/pensador.png';
    });
    return aCarregar;
  }

  function cores() {
    const claro = document.documentElement.getAttribute('data-tema') === 'claro';
    return (claro
      ? ['#1E2126', '#3A3F46', '#5B6169', '#80868E', '#A9AEB5']
      : ['#2B2E33', '#4B5057', '#71767E', '#9CA1A8', '#CDD0D4']).map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  }

  function animar(cv) {
    if (cv._pensador) return;
    cv._pensador = true;
    carregar().then((f) => {
      /* Ainda escondido (sem largura): tenta de novo daqui a pouco. */
      if (!cv.clientWidth) { cv._pensador = false; if (cv.isConnected) setTimeout(() => animar(cv), 400); return; }
      const g = cv.getContext('2d');
      const W = Math.max(8, Math.round(cv.clientWidth / ESCALA)), H = Math.max(8, Math.round(cv.clientHeight / ESCALA));
      cv.width = W; cv.height = H;
      const img = g.createImageData(W, H), px = img.data;
      let paleta = cores(), inicio = performance.now(), ultimo = 0, visivel = true, salto = null, proxSalto = 2500;

      const desenhar = (agora) => {
        const t = (agora - inicio) / 1000;
        const entrada = calmo() ? 1 : Math.min(1, t / 1.1);
        const linhas = calmo() ? 1 : Math.min(1, Math.max(0, (t - .5) / .6));
        const volta = calmo() ? .35 : Math.sin(t * .38);
        const largura = 1 - .09 * volta * volta;
        const desvio = volta * W * .03;
        if (!calmo() && t * 1000 > proxSalto) {
          salto = { y: Math.floor(Math.random() * H), h: 2 + Math.floor(Math.random() * 6), dx: (Math.random() < .5 ? -1 : 1) * (2 + Math.random() * 4), ate: t + .12 };
          proxSalto = t * 1000 + 3000 + Math.random() * 3000;
        }
        if (salto && t > salto.ate) salto = null;

        for (let y = 0; y < H; y++) {
          const corte = y % 2 === 1;
          const abaixo = y / H > entrada;
          const dx = salto && y >= salto.y && y < salto.y + salto.h ? salto.dx : 0;
          for (let x = 0; x < W; x++) {
            const o = (y * W + x) * 4;
            /* Ponto na fotografia: a figura estreita a partir do centro. */
            const u = ((x - dx - desvio - W / 2) / largura + W / 2) / W;
            const sx = Math.floor(u * f.w), sy = Math.floor(y / H * f.h * CORTE);
            if (abaixo || sx < 0 || sx >= f.w) { px[o + 3] = 0; continue; }
            const i = sy * f.w + sx, a = f.alfa[i];
            if (a < 90) { px[o + 3] = 0; continue; }
            /* A luz vem do lado para onde a figura está virada. */
            const l = Math.min(.999, Math.max(0, f.lum[i] * .7 + .26 + volta * .3 * (u - .5)));
            const c = paleta[Math.floor(l * TONS)];
            px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2];
            px[o + 3] = corte ? Math.round(255 * (1 - linhas * .92)) : 255;
          }
        }
        g.putImageData(img, 0, 0);
      };

      const passo = (agora) => {
        if (!cv.isConnected) return;
        if (visivel && agora - ultimo > 40) { ultimo = agora; desenhar(agora); }
        if (!calmo()) requestAnimationFrame(passo);
      };
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((es) => { visivel = es[0].isIntersecting; }).observe(cv);
      }
      new MutationObserver(() => { paleta = cores(); if (calmo()) desenhar(performance.now()); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
      if (calmo()) desenhar(performance.now()); else requestAnimationFrame(passo);
    }).catch(() => {});
  }

  const pensador = {
    html: (tam) => `<canvas class="pensador pensador-${tam === 'pequeno' ? 'pequeno' : 'grande'}" data-pensador aria-hidden="true"></canvas>`,
    /** Topo das zonas de estudo: a frase à esquerda, o Pensador à direita. */
    topo: () => `<section class="pz-topo">
        <div class="pz-texto">
          <span class="eyebrow">Estudar</span>
          <p class="pz-frase">Aprender sem pensar é trabalho perdido; pensar sem aprender é perigoso.</p>
          <span class="pz-fonte">Confúcio · Analectos, II.15</span>
        </div>
        ${pensador.html('grande')}
        <span class="pz-credito">Samanhonga, escultura cokwe. Foto de Kellisson Silva (CC0).</span>
      </section>`,
    procurar(raiz) { (raiz || document).querySelectorAll('canvas[data-pensador]').forEach(animar); }
  };

  /* Qualquer canvas novo na página começa a desenhar-se sozinho. */
  new MutationObserver((ms) => {
    for (const m of ms) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.matches && n.matches('canvas[data-pensador]')) animar(n);
      else if (n.querySelector && n.querySelector('canvas[data-pensador]')) pensador.procurar(n);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });

  KA.pensador = pensador;
})(window.KA = window.KA || {});
