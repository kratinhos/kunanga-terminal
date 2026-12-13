/* ==========================================================================
   MOVIMENTO — o que acontece quando se muda de secção ou um valor muda.

   A secção antiga apaga-se depressa e a nova entra por peças: os blocos um a
   um, o título no fim. Os números contam até ao valor, as curvas desenham-se
   da esquerda para a direita e o marcador do menu desliza. Escrever num
   filtro não anima nada; um número que muda conta do valor antigo ao novo.

   O valor final é sempre o texto que a vista escreveu. A contagem mexe no
   que se vê a caminho e repõe o original no fim, por isso nunca fica um
   número arredondado no ecrã. Quem pede menos movimento não vê nada disto.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const SUAVE = 'cubic-bezier(.22, 1, .36, 1)';
  const SAIDA = 110, PASSO = 35, NITIDO = [{ opacity: 0, filter: 'blur(10px)', transform: 'translateY(6px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }];
  const NUMEROS = '[data-conta], .kpi .val, .hero-num .v, .stat .v';
  /* Caixas que só arrumam: quem entra são os blocos lá dentro. */
  const ARRUMA = '.grid, .kpis, .ab-tres, .ab-fila, .di-esq, .di-dir, .view > div:only-child';
  const LINHAS = 'tbody tr, .timeline > li, .distr-l, .tarefa, .av-l';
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

    /** O nó de texto com o número, sem apanhar a unidade que vem a seguir. */
    texto: (el) => [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()),

    /** O valor com sinal. Zero lê-se aqui; `ler` recusa-o porque não há o que contar. */
    valor(texto) {
      const p = this.ler(String(texto || '').trim());
      if (p) return /[-−]/.test(p.antes) ? -p.valor : p.valor;
      return /^[^\d]*0(?:,0+)?[^\d]*$/.test(String(texto || '')) ? 0 : null;
    },

    /** Conta até ao valor escrito no elemento, a partir de zero ou de `de`. */
    contar(el, duracao, de) {
      const no = this.texto(el);
      if (!no) return;
      const original = no.textContent, p = this.ler(original.trim());
      if (!p) return;
      const inicio = performance.now(), dura = duracao || 900, menos = /[-−]/.test(p.antes) ? -1 : 1;
      /* Só se conta a partir do outro lado do zero quando o número leva sinal. */
      const origem = (de || 0) * menos, sinal = /[+\-−]/.test(p.antes);
      const escrever = (v) => (v < 0 && sinal
        ? p.antes.replace(/[+\-−]/, menos > 0 ? '-' : '') : p.antes) + u.fmt(Math.abs(v), p.casas) + p.depois;
      const passo = (agora) => {
        if (!no.isConnected) return;
        const t = Math.min(1, Math.max(0, (agora - inicio) / dura));
        no.textContent = t === 1 ? original
          : escrever(origem + (p.valor - origem) * (1 - Math.pow(1 - t, 4)));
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
      u.$$('.radar .r-area', raiz).forEach((g) => g.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 900, delay: 220, easing: SUAVE, fill: 'backwards' }));
      u.$$('.c-col', raiz).forEach((c, i) => c.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }],
        { duration: 520, delay: 200 + i * 45, easing: SUAVE, fill: 'backwards' }));
      u.$$('circle[stroke-dashoffset]', raiz).forEach((c) => {
        if (c.animate) c.animate([{ strokeDashoffset: c.getAttribute('stroke-dasharray') }, { strokeDashoffset: c.getAttribute('stroke-dashoffset') }],
          { duration: 1000, easing: SUAVE });
      });
    },

    /** O que está no ecrã antes de redesenhar, para depois contar a diferença. */
    lembrar(vista) {
      if (this.calmo() || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName)) return null;
      return u.$$(NUMEROS, vista).map((el) => {
        const no = this.texto(el);
        return no ? { v: this.valor(no.textContent), cor: getComputedStyle(el).color } : null;
      });
    },

    /** Os números que mudaram contam do valor antigo ao novo, e a cor acompanha. */
    atualizar(vista, antes) {
      const agora = u.$$(NUMEROS, vista);
      if (!antes || antes.length !== agora.length) return;
      agora.forEach((el, i) => {
        const no = this.texto(el), a = antes[i];
        if (!no || !a || a.v == null) return;
        const v = this.valor(no.textContent);
        if (v == null || v === a.v) return;
        const cor = getComputedStyle(el).color;
        if (cor !== a.cor) el.animate([{ color: a.cor }, { color: cor }], { duration: 700, easing: 'ease-out' });
        this.contar(el, 900, a.v);
      });
    },

    /** A secção antiga apaga-se. Devolve a promessa do fim. */
    sair(vista, abas) {
      const p = [vista, ...u.$$('#topTitulo, #topSub, #topAcoes' + (abas ? ', #topAbas' : ''))].map((el) =>
        el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: SAIDA, easing: 'ease-in', fill: 'forwards' }));
      return Promise.all(p.map((a) => a.finished)).catch(() => {}).then(() => () => p.forEach((a) => a.cancel()));
    },

    /** Chamado pela app quando se abre uma secção. */
    entrar(vista) {
      this.marcarMenu();
      if (this.calmo()) return;
      this.pecas(vista);
      this.icone(u.$('#navlist .nav.on svg'));
      u.$$('[data-conta]', vista).forEach((el) => this.contar(el, 1300));
      u.$$('.kpi .val, .hero-num .v', vista).forEach((el) => this.contar(el));
      this.desenhar(vista);
    },

    /**
     * Os blocos entram um a um, pela ordem em que se leem, e o título fica
     * nítido no fim. Só se anima o que está no ecrã: o resto já lá está
     * quando se desce. Primeiro mede-se tudo e só depois se anima: medir a
     * meio obrigava o navegador a refazer uma tabela grande a cada linha.
     */
    pecas(vista) {
      const fundo = innerHeight, blocos = [];
      let pesada = false;
      /* `data-passo` num grupo: os cartões dele entram a esse ritmo, e cada um mais depressa. */
      const juntar = (pai) => [...pai.children].forEach((el) => {
        if (el.matches(ARRUMA) || el.dataset.passo) return juntar(el);
        const r = el.getBoundingClientRect();
        if (!r.height || r.top >= fundo) return;
        /* Uma tabela com centenas de linhas não se anima inteira: pesa num
           telemóvel e só se vê o topo. Animam-se o cabeçalho e as linhas. */
        if (r.height > fundo * 1.6) pesada = true;
        blocos.push({ passo: Number(pai.dataset.passo) || 0, linhas: this.visiveis(el), alvo: r.height > fundo * 1.6 ? el.firstElementChild || el : el });
      });
      juntar(vista);
      /* Com uma tabela dessas na página só se usa a opacidade: cada bloco que
         se desloca obriga a medir tudo de novo quando começa e quando acaba. */
      const entra = pesada ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }];
      let espera = 0;
      blocos.forEach(({ linhas, alvo, passo }, i) => {
        alvo.animate(entra, { duration: passo ? 200 : 320, delay: espera, easing: SUAVE, fill: 'backwards' });
        this.cascata(linhas, espera + 60);
        espera += passo || (i < 10 ? PASSO : 0);
      });
      const fim = Math.min(blocos.length, 5) * PASSO;
      u.$$('#topTitulo, #topSub').forEach((el, i) =>
        el.animate(NITIDO, { duration: 420, delay: fim + i * 50, easing: SUAVE, fill: 'backwards' }));
      u.$$('#topAcoes > *').forEach((el, i) =>
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: i * PASSO, fill: 'backwards' }));
    },

    /** As linhas de uma lista ou tabela, em cascata, só as que se veem. */
    visiveis(raiz) {
      const veem = [];
      u.$$(LINHAS, raiz).some((el) => {
        const r = el.getBoundingClientRect();
        if (r.height && r.top <= innerHeight) veem.push(el);
        return r.top > innerHeight || veem.length > 13;
      });
      return veem;
    },

    /* Só a opacidade: deslocar uma linha fazia o navegador refazer a tabela. */
    cascata(linhas, espera) {
      linhas.forEach((el, n) => el.animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: 260, delay: (espera || 0) + n * 24, easing: SUAVE, fill: 'backwards' }));
    },

    /**
     * O ícone da secção aberta desenha-se da esquerda para a direita. É um
     * recorte e não o traço: animar o traço media a página toda a cada quadro.
     */
    icone(svg) {
      if (!svg || this.calmo()) return;
      svg.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], { duration: 420, easing: SUAVE });
    },

    /** Um aviso que aparece empurra a página em vez de a fazer saltar. */
    abrirFaixa(el) {
      if (this.calmo()) return;
      const c = getComputedStyle(el), s = { overflow: 'hidden' };
      el.animate([
        { ...s, height: 0, minHeight: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0, opacity: 0 },
        { ...s, height: el.offsetHeight + 'px', marginTop: c.marginTop, paddingTop: c.paddingTop, paddingBottom: c.paddingBottom, opacity: 1 }
      ], { duration: 220, easing: SUAVE });
    },

    /**
     * O aviso que sai encolhe e a página sobe com ele, em vez de saltar.
     * `limpar` corre no fim, se entretanto ninguém voltou a pintar o aviso.
     */
    fecharFaixa(el, limpar) {
      if (this.calmo()) { limpar(); return; }
      const c = getComputedStyle(el), s = { overflow: 'hidden' }, marca = String(Math.random());
      el.dataset.aFechar = marca;
      el.inert = true;
      el.animate([
        { ...s, height: el.offsetHeight + 'px', marginTop: c.marginTop, marginBottom: c.marginBottom, paddingTop: c.paddingTop, paddingBottom: c.paddingBottom, opacity: 1 },
        { ...s, height: 0, minHeight: 0, marginTop: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0, opacity: 0 }
      ], { duration: 280, easing: SUAVE }).finished.catch(() => {}).then(() => {
        if (el.dataset.aFechar !== marca) return;
        delete el.dataset.aFechar;
        el.inert = false;
        limpar();
      });
    },

    /** Conteúdo trocado no mesmo sítio: funde em vez de piscar. */
    trocar(el) {
      if (this.calmo()) return;
      const linhas = this.visiveis(el);
      el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: SUAVE });
      this.cascata(linhas, 0);
    },

    /** Para a frente entra da direita, para trás da esquerda. Serve o mês e o dia seguinte. */
    mes(el, sentido) {
      if (this.calmo()) return;
      el.animate([{ opacity: 0, transform: `translateX(${sentido * 18}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: SUAVE });
    },

    /** Um passo do dia que acabou de se cumprir: o círculo salta e a linha até ele enche-se. */
    passoFeito(li, sim) {
      if (!li || !sim || this.calmo()) return;
      li.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 520, easing: SUAVE, pseudoElement: '::after' });
      li.querySelector('i').animate([{ transform: 'scale(.6)', opacity: .3 }, { transform: 'scale(1.14)', opacity: 1, offset: .6 }, { transform: 'none' }],
        { duration: 560, delay: 220, easing: 'ease-out', fill: 'backwards' });
    },

    /**
     * Separadores: a marca desliza do antigo para o novo. Muitas vistas
     * redesenham-se ao trocar, por isso guarda-se a posição antes do clique e
     * procura-se o mesmo grupo depois dele.
     */
    ligarSeparadores() {
      const GRUPOS = '.seg, .abas';
      document.addEventListener('click', (e) => {
        const b = e.target.closest('.seg button, .abas button');
        if (!b || this.calmo()) return;
        const grupo = b.closest(GRUPOS), raiz = grupo.closest('#view, #modal, #gate') || document.body;
        const ordem = u.$$(GRUPOS, raiz).indexOf(grupo), antigo = grupo.querySelector('.on');
        if (!antigo || antigo === b) return;
        const de = this.caixa(antigo);
        requestAnimationFrame(() => {
          const g = grupo.isConnected ? grupo : u.$$(GRUPOS, document.getElementById(raiz.id) || document.body)[ordem];
          const novo = g && g.querySelector('.on');
          if (novo && g.children.length === grupo.children.length) this.deslizar(g, novo, de);
        });
      }, true);
    },

    caixa: (b) => ({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }),

    deslizar(grupo, novo, de) {
      const para = this.caixa(novo);
      if (para.x === de.x && para.y === de.y) return;
      grupo.querySelectorAll('.desliza').forEach((x) => x.remove());
      const m = document.createElement('i');
      m.className = 'desliza';
      m.setAttribute('aria-hidden', 'true');
      Object.assign(m.style, { left: para.x + 'px', top: para.y + 'px', width: para.w + 'px', height: para.h + 'px' });
      grupo.prepend(m);
      grupo.classList.add('a-deslizar');
      m.animate([{ transform: `translate(${de.x - para.x}px, ${de.y - para.y}px)`, width: de.w + 'px' }, { transform: 'none', width: para.w + 'px' }],
        { duration: 240, easing: SUAVE }).finished.catch(() => {}).then(() => {
        m.remove();
        if (!grupo.querySelector('.desliza')) grupo.classList.remove('a-deslizar');
      });
    },

    /** Onde fica a pastilha de um item: no menu de cima anda para o lado, no da esquerda para baixo. */
    lugar(b) {
      const deitado = u.$('#shell').classList.contains('tres') && matchMedia('(min-width: 861px)').matches;
      return { height: b.offsetHeight + 'px', width: deitado ? b.offsetWidth + 'px' : '',
        transform: `translate(${deitado ? b.offsetLeft : 0}px, ${b.offsetTop}px)` };
    },

    /** A pastilha que segue o rato no menu. */
    ligarMenu() {
      const lista = u.$('#navlist');
      lista.addEventListener('pointerover', (e) => {
        const b = e.target.closest('.nav');
        if (!b || e.pointerType === 'touch') return;
        let m = lista.querySelector('.nav-rato');
        if (!m) {
          m = document.createElement('i');
          m.className = 'nav-rato';
          m.setAttribute('aria-hidden', 'true');
          lista.prepend(m);
        }
        /* Ao entrar no menu aparece já no sítio; de uma linha para a outra desliza. */
        if (!m.classList.contains('on')) { m.style.transition = 'opacity .16s'; } else { m.style.transition = ''; }
        Object.assign(m.style, this.lugar(b));
        void m.offsetWidth;
        m.classList.add('on');
      });
      lista.addEventListener('pointerleave', () => {
        const m = lista.querySelector('.nav-rato');
        if (m) m.classList.remove('on');
      });
    },

    /** Uma coluna que aparece pela primeira vez: os blocos entram e os números contam. */
    coluna(el) {
      if (this.calmo()) return;
      [...el.querySelectorAll('.col-corpo > *, .col-pe')].forEach((b, i) => b.animate(
        [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
        { duration: 320, delay: 120 + Math.min(i, 8) * 45, easing: SUAVE, fill: 'backwards' }));
      u.$$('[data-conta]', el).forEach((x) => this.contar(x, 1100));
    },

    /** Um menu cai do botão: abre do canto e as opções seguem-no. */
    cair(el, deBaixo) {
      if (this.calmo()) return;
      const s = deBaixo ? 1 : -1;
      el.animate([{ opacity: 0, transform: `translateY(${s * 8}px) scale(.97)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: SUAVE });
      [...el.children].forEach((x, i) => x.animate([{ opacity: 0, transform: `translateY(${s * 5}px)` }, { opacity: 1, transform: 'none' }],
        { duration: 220, delay: 30 + i * 22, easing: SUAVE, fill: 'backwards' }));
    },

    recolher(el) {
      if (this.calmo()) { el.remove(); return; }
      el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-4px) scale(.985)' }], { duration: 130, easing: 'ease-in', fill: 'forwards' })
        .finished.catch(() => {}).then(() => el.remove());
    },

    /** Os cartões de uma janela sobem um a um, atrás dela. */
    cartoes(folha) {
      if (this.calmo()) return;
      const l = u.$$('.rg-abas, .rg-cartao, .rg-retomado', folha).filter((el) => { const r = el.getBoundingClientRect(); return r.height && r.top < innerHeight; });
      l.slice(0, 8).forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
        { duration: 320, delay: 80 + i * 40, easing: SUAVE, fill: 'backwards' }));
    },

    /**
     * A janela que se fechou apaga-se. O conteúdo já saiu do `#modal`; aqui só
     * fica a imagem dele, sem identificadores e sem receber cliques.
     */
    fecharJanela(folha, topo) {
      if (!folha || this.calmo() || folha.querySelector('iframe, video')) return;
      const meio = folha.querySelector('.sbody'), desceu = meio ? meio.scrollTop : 0;
      const f = document.createElement('div');
      f.className = 'modal-sai';
      f.inert = true;
      f.setAttribute('aria-hidden', 'true');
      folha.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
      f.appendChild(folha);
      document.body.appendChild(f);
      f.scrollTop = topo;
      if (meio) meio.scrollTop = desceu;
      folha.style.animation = 'none';
      folha.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(44px)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
      f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 230, easing: 'ease-in', fill: 'forwards' })
        .finished.catch(() => {}).then(() => f.remove());
    },

    /** O fundo da secção aberta, que desliza no menu em vez de saltar. */
    marcarMenu() {
      const lista = u.$('#navlist');
      if (!lista) return;
      const ativo = u.$$('.nav.on', lista).find((b) => b.offsetHeight);
      let m = lista.querySelector('.nav-marca');
      if (!ativo) { if (m) m.style.opacity = 0; return; }
      const novo = !m;
      if (novo) {
        m = document.createElement('i');
        m.className = 'nav-marca';
        m.setAttribute('aria-hidden', 'true');
        m.style.transition = 'none';
        lista.prepend(m);
      }
      const la = this.lugar(ativo);
      if (m.style.opacity === '1' && Object.keys(la).every((k) => m.style[k] === la[k])) return;
      Object.assign(m.style, la, { opacity: 1 });
      if (novo) { void m.offsetWidth; m.style.transition = ''; }
    }
  };

  KA.movimento = movimento;
})(window.KA = window.KA || {});
