/* ==========================================================================
   LEITOR: os ebooks lidos dentro do terminal, em computador e telemóvel.

   Muitos Android descarregam um PDF em vez de o mostrarem, por isso quem
   desenha as páginas é o PDF.js, da Mozilla (Apache 2.0, pasta leitor/). São
   1,8 MB, pedidos só quando alguém abre o primeiro livro.

   Só ficam desenhadas as páginas perto do ecrã: um livro tem 50 e um telemóvel
   não tem memória para todas. A última página lida fica neste aparelho.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, mt = KA.material;
  const VERSAO = '6.5.438';
  const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3], LARGURA = 860, MAX_PONTOS = 12e6;

  let lib = null, atual = null;

  function carregar() {
    if (!lib) {
      lib = import(`/leitor/pdf-${VERSAO}.js`).then((p) => {
        p.GlobalWorkerOptions.workerSrc = `/leitor/pdf.worker-${VERSAO}.js`;
        return p;
      });
      lib.catch(() => { lib = null; });   // sem rede: a próxima tentativa volta a pedir
    }
    return lib;
  }

  const chave = (id) => 'leitor:' + id;

  function corpo(l) {
    const nome = u.esc(l.nome || l.titulo);
    return `<header class="lt-topo">
        <button type="button" class="btn ghost" data-lt-fechar>${u.icon('atras', 15)}Voltar</button>
        <h2>${nome}</h2>
        <button type="button" class="btn" data-livro-baixar="${l.id}" aria-label="Descarregar: ${nome} (PDF)">${u.icon('download', 15)}<span>Descarregar</span></button>
      </header>
      <div class="lt-rolo" tabindex="0" aria-label="Páginas do livro"><div class="lt-aviso" role="status"><p>A abrir o livro…</p></div></div>
      <div class="lt-barra" role="group" aria-label="Página e tamanho" hidden>
        <button type="button" data-lt-pag="-1" aria-label="Página anterior">‹</button>
        <label><span class="sr-only">Página</span><input type="number" inputmode="numeric" min="1" value="1"></label><span class="lt-total"></span>
        <button type="button" data-lt-pag="1" aria-label="Página seguinte">›</button>
        <i aria-hidden="true"></i>
        <button type="button" data-lt-zoom="-1" aria-label="Diminuir">−</button>
        <button type="button" data-lt-zoom="1" aria-label="Aumentar">+</button>
      </div>`;
  }

  const vivo = (a) => atual === a;

  /* --- Desenhar as páginas -------------------------------------------------- */

  function largar(p) {
    p.vez++;
    if (p.tarefa) { p.tarefa.cancel(); p.tarefa = null; }
  }

  function apagar(p) {
    largar(p);
    const tela = p.caixa.querySelector('canvas');
    if (tela) tela.width = tela.height = 0;   // o Safari só devolve a memória assim
    p.caixa.textContent = '';
  }

  async function pintar(a, p) {
    largar(p);
    const vez = p.vez, serve = () => vivo(a) && p.perto && p.vez === vez;
    try {
      const pag = await a.doc.getPage(p.n);
      if (!serve()) return;
      const folha = pag.getViewport({ scale: 1 });
      p.caixa.style.aspectRatio = `${folha.width} / ${folha.height}`;
      const nitidez = Math.min(window.devicePixelRatio || 1, 2);
      const escala = Math.min(a.largura / folha.width * nitidez, Math.sqrt(MAX_PONTOS / (folha.width * folha.height)));
      const vp = pag.getViewport({ scale: escala }), tela = document.createElement('canvas');
      tela.width = Math.floor(vp.width); tela.height = Math.floor(vp.height);
      tela.setAttribute('aria-hidden', 'true');
      p.tarefa = pag.render({ canvas: tela, viewport: vp });
      await p.tarefa.promise;
      if (!serve()) return;
      p.tarefa = null;
      /* O texto, para quem usa um leitor de ecrã. */
      const t = await pag.getTextContent(), lido = document.createElement('p');
      if (!serve()) return;
      lido.className = 'sr-only';
      lido.textContent = t.items.map((i) => (i.str || '') + (i.hasEOL ? ' ' : '')).join('');
      p.caixa.replaceChildren(tela, lido);
    } catch (e) {
      if (serve()) console.warn(`Leitor: a página ${p.n} não abriu.`, e);
    }
  }

  /* --- Tamanho e posição ---------------------------------------------------- */

  /** Largura da folha para o ecrã e o zoom. Guarda o sítio onde a pessoa ia. */
  function medir(a) {
    const r = a.rolo, antes = r.scrollHeight ? (r.scrollTop + r.clientHeight / 2) / r.scrollHeight : 0;
    const meio = r.scrollWidth ? (r.scrollLeft + r.clientWidth / 2) / r.scrollWidth : .5;
    a.largura = Math.floor(Math.min(r.clientWidth - (r.clientWidth < 700 ? 16 : 48), LARGURA) * ZOOMS[a.zoom]);
    r.style.setProperty('--folha', a.largura + 'px');
    r.scrollTop = antes * r.scrollHeight - r.clientHeight / 2;
    r.scrollLeft = meio * r.scrollWidth - r.clientWidth / 2;
    a.paginas.forEach((p) => { if (p.perto) pintar(a, p); });
    a.el.querySelector('[data-lt-zoom="-1"]').disabled = a.zoom === 0;
    a.el.querySelector('[data-lt-zoom="1"]').disabled = a.zoom === ZOOMS.length - 1;
  }

  function onde(a) {
    const meio = a.rolo.scrollTop + a.rolo.clientHeight / 2;
    let n = 1;
    for (const p of a.paginas) { if (p.caixa.offsetTop <= meio) n = p.n; else break; }
    return n;
  }

  function contar(a) {
    const n = onde(a);
    if (n === a.pagina) return;
    a.pagina = n;
    const c = a.el.querySelector('.lt-barra input');
    if (document.activeElement !== c) c.value = n;
    a.el.querySelector('[data-lt-pag="-1"]').disabled = n === 1;
    a.el.querySelector('[data-lt-pag="1"]').disabled = n === a.paginas.length;
    KA.Store.set(chave(a.l.id), n);
  }

  function irPara(a, n) {
    const p = a.paginas[Math.min(Math.max(Math.round(n) || 1, 1), a.paginas.length) - 1];
    a.rolo.scrollTop = p.caixa.offsetTop - 12;
    contar(a);
  }

  function zoom(a, passo) {
    const z = Math.min(Math.max(a.zoom + passo, 0), ZOOMS.length - 1);
    if (z !== a.zoom) { a.zoom = z; medir(a); }
  }

  /* --- Montar --------------------------------------------------------------- */

  async function montar(a) {
    const n = a.doc.numPages, primeira = (await a.doc.getPage(1)).getViewport({ scale: 1 });
    if (!vivo(a)) return;
    const fim = mt.podeMarcar() && mt.estado(KA.state.alunoAtivo(), a.l.id) !== 'Lido'
      ? `<div class="lt-fim"><p>Chegaste ao fim.</p><button type="button" class="btn pri" data-livro-lido="${a.l.id}">${u.icon('check', 15)}Marcar como lido</button></div>` : '';
    a.rolo.innerHTML = `<div class="lt-folhas">${Array.from({ length: n }, (_, i) =>
      `<section class="lt-pagina" aria-label="Página ${i + 1} de ${n}" style="aspect-ratio:${primeira.width} / ${primeira.height}"></section>`).join('')}${fim}</div>`;
    a.paginas = u.$$('.lt-pagina', a.rolo).map((caixa, i) => ({ n: i + 1, caixa, perto: false, tarefa: null, vez: 0 }));
    a.el.querySelector('.lt-total').textContent = `de ${n}`;
    a.el.querySelector('.lt-barra input').max = n;
    a.el.querySelector('.lt-barra').hidden = false;
    medir(a);
    irPara(a, KA.Store.get(chave(a.l.id)) || 1);

    a.olho = new IntersectionObserver((vistas) => vistas.forEach((v) => {
      const p = a.paginas[a.paginas.findIndex((x) => x.caixa === v.target)];
      if (v.isIntersecting === p.perto) return;
      p.perto = v.isIntersecting;
      if (p.perto) pintar(a, p); else apagar(p);
    }), { root: a.rolo, rootMargin: '80% 0px' });
    a.paginas.forEach((p) => a.olho.observe(p.caixa));

    let marcado = false;
    a.rolo.addEventListener('scroll', () => {
      if (marcado) return;
      marcado = true;
      requestAnimationFrame(() => { marcado = false; if (vivo(a)) contar(a); });
    }, { passive: true });
    let espera = 0;
    a.mudou = new ResizeObserver(() => {
      clearTimeout(espera);
      espera = setTimeout(() => { if (vivo(a) && a.rolo.clientWidth !== a.medido) { a.medido = a.rolo.clientWidth; medir(a); } }, 120);
    });
    a.medido = a.rolo.clientWidth;
    a.mudou.observe(a.rolo);
  }

  function falhou(a, e) {
    const semRede = navigator.onLine === false;
    const diz = semRede ? 'Sem ligação à internet.' : /ainda não está disponível/.test(e.message) ? e.message : 'Este navegador não conseguiu mostrar o livro aqui.';
    a.rolo.innerHTML = `<div class="lt-aviso" role="alert"><p>${u.esc(diz)}</p>${semRede || diz === e.message ? ''
      : '<button type="button" class="btn pri" data-lt-fora>Abrir noutro separador</button>'}</div>`;
  }

  /* --- Abrir e fechar ------------------------------------------------------- */

  KA.leitor = {
    VERSAO,

    /** Mostra o livro. Responde true quando a primeira página já pode ser lida. */
    async abrir(l) {
      this.fechar();
      const el = document.createElement('div'), casca = u.$('#shell');
      el.id = 'leitor';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', l.nome || l.titulo);
      el.innerHTML = corpo(l);
      document.body.appendChild(el);
      const a = atual = { l, el, rolo: el.querySelector('.lt-rolo'), zoom: 0, paginas: [], pagina: 0, casca, inerte: casca.inert };
      casca.inert = true;
      document.body.classList.add('a-ler');
      /* O botão de voltar do telemóvel fecha o livro e deixa a pessoa onde estava. */
      history.pushState({ leitor: 1 }, '');
      a.rolo.focus({ preventScroll: true });

      el.addEventListener('click', (e) => {
        const pag = e.target.closest('[data-lt-pag]'), z = e.target.closest('[data-lt-zoom]');
        if (pag) irPara(a, a.pagina + +pag.dataset.ltPag);
        else if (z) zoom(a, +z.dataset.ltZoom);
        else if (e.target.closest('[data-lt-fora]')) mt.abrirFora(l.id);
        else if (e.target.closest('[data-lt-fechar], [data-livro-lido]')) this.fechar();
      });
      el.querySelector('.lt-barra input').addEventListener('change', (e) => { irPara(a, e.target.value); e.target.value = a.pagina; });

      try {
        const [pdfjs, url] = await Promise.all([carregar(), mt.endereco(l.id)]);
        if (!vivo(a)) return false;
        a.pedido = pdfjs.getDocument({ url, isEvalSupported: false });
        a.pedido.onProgress = ({ loaded, total }) => {
          const p = el.querySelector('.lt-aviso p');
          if (p && total) p.textContent = `A abrir o livro… ${Math.min(100, Math.round(loaded / total * 100))}%`;
        };
        a.doc = await a.pedido.promise;
        if (!vivo(a)) return false;
        await montar(a);
        return vivo(a);
      } catch (e) {
        if (vivo(a)) falhou(a, e);
        return false;
      }
    },

    /** @param {boolean} doHistorico: foi o botão de voltar, que já recuou. */
    fechar(doHistorico) {
      const a = atual;
      if (!a) return;
      atual = null;
      if (a.olho) a.olho.disconnect();
      if (a.mudou) a.mudou.disconnect();
      a.paginas.forEach(apagar);
      if (a.pedido) a.pedido.destroy();
      a.el.remove();
      a.casca.inert = a.inerte;
      document.body.classList.remove('a-ler');
      if (!doHistorico && history.state && history.state.leitor) history.back();
      const botao = u.$(`.ml-opcoes [data-livro="${a.l.id}"]`) || u.$(`[data-livro="${a.l.id}"]`);
      if (botao) botao.focus({ preventScroll: true });
    }
  };

  window.addEventListener('popstate', () => KA.leitor.fechar(true));
  window.addEventListener('hashchange', () => KA.leitor.fechar(true));
  document.addEventListener('keydown', (e) => {
    const a = atual;
    if (!a) return;
    if (e.key === 'Escape') { e.preventDefault(); KA.leitor.fechar(); return; }
    if (e.key === 'Tab') {
      const l = u.$$('button, input, [tabindex="0"]', a.el).filter((x) => !x.disabled && x.getClientRects().length);
      const fim = e.shiftKey ? l[0] : l[l.length - 1];
      if (document.activeElement === fim || !a.el.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? l[l.length - 1] : l[0]).focus(); }
      return;
    }
    if (!a.paginas.length || e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); irPara(a, a.pagina + (e.key === 'ArrowRight' ? 1 : -1)); }
    else if (e.key === '+' || e.key === '-') { e.preventDefault(); zoom(a, e.key === '+' ? 1 : -1); }
  });
})(window.KA = window.KA || {});
