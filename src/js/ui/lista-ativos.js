/* ==========================================================================
   LISTA DE ATIVOS — o menu do campo Ativo no registo.

   Substitui a lista de sugestões do navegador (que não se deixa arrumar):
   os ativos que a pessoa já usa vêm primeiro, depois um grupo por mercado.
   Escrever filtra pelo código e pelo nome, sem contar acentos. Setas, Enter
   e Esc funcionam como num menu; um código que não está na lista também serve.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const semAcento = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let seq = 0;

  /**
   * @param {HTMLInputElement} inp
   * @param {Array<[string, Array<[string, string, string?]>]>} grupos  [título, [[código, nome, mercado?]]]
   */
  function ligar(inp, grupos) {
    if (!inp || inp._lista) return;
    inp._lista = true;
    const id = 'la' + (++seq);
    const caixa = inp.closest('.fgroup') || inp.parentElement;
    caixa.classList.add('la-caixa');
    const painel = document.createElement('div');
    painel.className = 'la-painel'; painel.id = id; painel.setAttribute('role', 'listbox'); painel.hidden = true;
    caixa.appendChild(painel);
    inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-autocomplete', 'list');
    inp.setAttribute('aria-controls', id); inp.setAttribute('aria-expanded', 'false');
    inp.removeAttribute('list');

    let itens = [], ativo = -1;

    const desenhar = () => {
      const q = semAcento(inp.value.trim());
      const vistos = new Set();
      let html = '', n = 0;
      itens = [];
      grupos.forEach(([titulo, l]) => {
        const f = l.filter(([c, nome]) => !vistos.has(c) && (!q || semAcento(c).includes(q) || semAcento(nome).split(/[\s/()-]+/).some((w) => w.startsWith(q))))
          .sort((a, b) => (q ? (semAcento(b[0]).startsWith(q) - semAcento(a[0]).startsWith(q)) : 0));
        if (!f.length) return;
        html += `<div class="la-grupo" role="presentation">${u.esc(titulo)}<span>${f.length}</span></div>`;
        f.forEach(([c, nome, mercado]) => {
          vistos.add(c);
          html += `<div class="la-item" role="option" id="${id}-${n}" data-i="${n}"><b>${u.esc(c)}</b><span>${u.esc(nome)}</span>${
            mercado ? `<i>${u.esc(mercado)}</i>` : ''}</div>`;
          itens.push(c); n++;
        });
      });
      const escrito = inp.value.trim().toUpperCase();
      if (escrito && !vistos.has(escrito)) {
        html += `<div class="la-item la-outro" role="option" id="${id}-${n}" data-i="${n}"><b>${u.esc(escrito)}</b><span>Usar este código</span></div>`;
        itens.push(escrito);
      }
      painel.innerHTML = html || '<p class="la-vazio">Nenhum ativo com esse nome.</p>';
      ativo = q && itens.length ? 0 : -1;
      marcar();
    };
    const marcar = () => {
      painel.querySelectorAll('.la-item').forEach((x) => x.classList.toggle('on', +x.dataset.i === ativo));
      const x = painel.querySelector(`[data-i="${ativo}"]`);
      if (x) { inp.setAttribute('aria-activedescendant', x.id); x.scrollIntoView({ block: 'nearest' }); }
      else inp.removeAttribute('aria-activedescendant');
    };
    const abrir = () => { desenhar(); painel.hidden = false; inp.setAttribute('aria-expanded', 'true'); };
    const fechar = () => { painel.hidden = true; inp.setAttribute('aria-expanded', 'false'); ativo = -1; };
    const escolher = (c) => {
      inp.value = c;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      fechar();
    };

    inp.addEventListener('focus', abrir);
    inp.addEventListener('click', () => { if (painel.hidden) abrir(); });
    inp.addEventListener('input', (e) => { if (e.isTrusted) { if (painel.hidden) abrir(); else desenhar(); } });
    inp.addEventListener('blur', () => setTimeout(fechar, 120));
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (painel.hidden) return abrir();
        const d = e.key === 'ArrowDown' ? 1 : -1;
        ativo = itens.length ? (ativo + d + itens.length) % itens.length : -1;
        marcar();
      } else if (e.key === 'Enter' && !painel.hidden && ativo >= 0) {
        e.preventDefault(); escolher(itens[ativo]);
      } else if (e.key === 'Escape' && !painel.hidden) {
        e.preventDefault(); e.stopPropagation(); fechar();
      } else if (e.key === 'Tab') fechar();
      return undefined;
    });
    /* pointerdown, e não click: o campo ainda não perdeu o foco. */
    painel.addEventListener('pointerdown', (e) => {
      const x = e.target.closest('.la-item');
      e.preventDefault();
      if (x) escolher(itens[+x.dataset.i]);
    });
  }

  KA.listaAtivos = { ligar };
})(window.KA = window.KA || {});
