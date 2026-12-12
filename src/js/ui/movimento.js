/* ==========================================================================
   MOVIMENTO — o que acontece quando se entra numa secção.

   Os números contam até ao valor, as curvas desenham-se da esquerda para a
   direita e o marcador do menu desliza até à secção aberta. Corre só ao
   mudar de secção: escrever num filtro não volta a animar nada.

   O valor final é sempre o texto que a vista escreveu. A contagem mexe no
   que se vê a caminho e repõe o original no fim, por isso nunca fica um
   número arredondado no ecrã. Quem pede menos movimento não vê nada disto.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const SUAVE = 'cubic-bezier(.22, 1, .36, 1)';
  const UM_NUMERO = /^([^\d]*)(\d(?:[\d\s.]*\d)?)(?:,(\d+))?([^\d]*)$/;

  const movimento = {
    calmo: () => matchMedia('(prefers-reduced-motion: reduce)').matches,

    /**
     * Parte um texto com um só número em prefixo, valor, casas e sufixo.
     * Devolve null quando há dois números ("1,3 / 1,1") ou nenhum ("No pico").
     */
    ler(texto) {
      const m = UM_NUMERO.exec(String(texto || ''));
      if (!m) return null;
      const casas = (m[3] || '').length;
      const valor = Number(m[2].replace(/[^\d]/g, '') + (casas ? '.' + m[3] : ''));
      return valor ? { antes: m[1], valor, casas, depois: m[4] } : null;
    },

    /** Conta de zero até ao valor escrito no elemento. */
    contar(el, duracao) {
      const no = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
      if (!no) return;
      const original = no.textContent, p = this.ler(original.trim());
      if (!p) return;
      const inicio = performance.now(), dura = duracao || 900;
      const passo = (agora) => {
        if (!no.isConnected) return;
        const t = Math.min(1, Math.max(0, (agora - inicio) / dura));
        no.textContent = t === 1 ? original
          : p.antes + u.fmt(p.valor * (1 - Math.pow(1 - t, 4)), p.casas) + p.depois;
        if (t < 1) requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    },

    /** Desenha as linhas de um gráfico e acende a área por baixo. */
    desenhar(raiz) {
      u.$$('.chartwrap svg', raiz).forEach((svg) => {
        svg.querySelectorAll('path').forEach((p) => {
          if (!p.animate) return;
          if (p.getAttribute('fill') !== 'none') {
            p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 350, fill: 'backwards', easing: 'ease-out' });
            return;
          }
          const L = p.getTotalLength();
          p.animate([{ strokeDasharray: `0 ${L}` }, { strokeDasharray: `${L} ${L}` }], { duration: 1100, easing: SUAVE });
        });
        svg.querySelectorAll('path ~ circle').forEach((c) => {
          if (c.animate) c.animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], { duration: 1100 });
        });
      });
      u.$$('circle[stroke-dashoffset]', raiz).forEach((c) => {
        if (c.animate) c.animate([{ strokeDashoffset: c.getAttribute('stroke-dasharray') }, { strokeDashoffset: c.getAttribute('stroke-dashoffset') }],
          { duration: 1000, easing: SUAVE });
      });
    },

    /** Chamado pela app quando se abre uma secção. */
    entrar(vista) {
      this.marcarMenu();
      if (this.calmo()) return;
      u.$$('[data-conta]', vista).forEach((el) => this.contar(el, 1300));
      u.$$('.kpi .val, .hero-num .v', vista).forEach((el) => this.contar(el));
      this.desenhar(vista);
    },

    /** O fundo da secção aberta, que desliza no menu em vez de saltar. */
    marcarMenu() {
      const lista = u.$('#navlist');
      if (!lista) return;
      const ativo = lista.querySelector('.nav.on');
      let m = lista.querySelector('.nav-marca');
      if (!ativo || !ativo.offsetHeight) { if (m) m.style.opacity = 0; return; }
      const novo = !m;
      if (novo) {
        m = document.createElement('i');
        m.className = 'nav-marca';
        m.setAttribute('aria-hidden', 'true');
        m.style.transition = 'none';
        lista.prepend(m);
      }
      m.style.opacity = 1;
      m.style.height = ativo.offsetHeight + 'px';
      m.style.transform = `translateY(${ativo.offsetTop}px)`;
      if (novo) { void m.offsetWidth; m.style.transition = ''; }
    }
  };

  KA.movimento = movimento;
})(window.KA = window.KA || {});
