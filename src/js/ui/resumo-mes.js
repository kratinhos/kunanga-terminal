/* ==========================================================================
   RESUMO DO MÊS: o mês que acabou, em ecrãs que passam sozinhos.

   Abre-se pela faixa do painel, no mês a seguir, ou pelo calendário de
   prática, em qualquer mês que já tenha fechado. Cada ecrã tem uma barra que
   se enche; carregar e manter para o tempo. As setas do teclado andam, o
   espaço para e o Escape fecha. Quem pede menos movimento passa os ecrãs à mão.
   As contas estão em core/mes.js.

   Atributos que valem em qualquer página:
     data-resumo-mes="2026-11"   abre esse mês
     data-resumo-fechar="..."    tira a faixa do painel
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;
  const SUAVE = 'cubic-bezier(.22, 1, .36, 1)', TEMPO = 6200, SEGURAR = 260;
  const PAUSA = '<path d="M9 5v14M15 5v14"/>', SEGUIR = '<path d="M8 5l11 7-11 7z"/>';
  const svg = (d, px) => `<svg viewBox="0 0 24 24" width="${px}" height="${px}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

  const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const diaMes = (iso) => u.dataLonga(iso).replace(/ de \d{4}$/, '');
  const tom = (v) => (v > 0 ? 'win' : v < 0 ? 'loss' : '');
  const R = (v, extra) => `<b class="${tom(v)}" data-priv ${extra || ''}>${u.R(v)}</b>`;
  const ops = (n) => u.plural(n, 'operação', 'operações');
  const chave = () => 'resumo-mes:' + (st.alunoAtivo() || {}).id;
  /* É da pessoa: o mentor que abre a pasta dela vê os números nas outras páginas. */
  const meu = () => st.root.sessao.papel === 'aluno' && !KA.exemplo.ligado() && KA.app.menu().some((m) => m.id === 'journal');

  /* --- Os ecrãs -------------------------------------------------------------- */
  const ECRA = {
    capa(x) {
      const nome = String((st.db.perfil || {}).nome || '').trim().split(/\s+/)[0], tem = nome && nome !== 'Estudante' && nome !== 'Trader';
      return `<p class="rm-rot">${tem ? `${u.esc(nome)}, assim foi o teu mês de` : 'Assim foi o teu mês de'}</p>
        <h2 class="rm-mes">${maiuscula(KA.mes.nome(x.mes))}</h2>
        <p class="rm-frase">${ops(x.n)} em ${u.plural(x.dias.length, 'dia')} de mercado.</p>`;
    },

    resultado(x) {
      const a = x.antes, dif = a ? x.r - a.r : 0, mAntes = a && KA.mes.nome(KA.mes.anterior(x.mes));
      const curva = [{ rotulo: '', valor: 0 }].concat(x.curva.map((p) => ({ rotulo: u.dataCurta(p.data).replace(/ \d{2}$/, '').replace(' ', ' '), valor: p.valor })));
      return `<p class="rm-rot">Resultado do mês</p>
        <h2 class="rm-num ${tom(x.r)}" data-priv data-conta>${u.R(x.r)}</h2>
        <p class="rm-frase">${!a ? 'No mês anterior não houve operações fechadas.'
          : Math.abs(dif) < .01 ? `Igual a ${mAntes}.` : `${dif > 0 ? 'Melhor' : 'Pior'} do que ${mAntes}, que acabou em ${R(a.r)}.`}</p>
        <div class="rm-quadro">${KA.charts.area(curva, { altura: 210, largura: Math.min(640, innerWidth - 56), privado: true, legenda: 'R acumulado ao longo do mês',
          formato: (v) => u.fmt(v, 0) + 'R', cor: KA.charts.cor(x.r >= 0 ? '--brand-lt' : '--loss') })}</div>`;
    },

    acerto(x) {
      return `<p class="rm-rot">Taxa de acerto</p>
        <h2 class="rm-num" data-conta>${Math.round(x.acerto)}%</h2>
        <p class="rm-frase">${ops(x.ganhos)} com ganho e ${x.perdas} com perda.${x.ganhos && x.perdas ? ` Em média, ganhaste ${R(x.ganho)} e perdeste ${R(x.perda)}.` : ''}</p>
        ${x.n > 160 ? `<span class="bar win rm-larga"><i style="width:${x.acerto.toFixed(1)}%"></i></span>`
          : `<div class="rm-pontos" aria-hidden="true">${x.resultados.map((v, i) => `<i class="${tom(v)}" style="--d:${Math.round(i * Math.min(26, 1300 / x.n))}ms"></i>`).join('')}</div>
        <p class="rm-leg" aria-hidden="true"><i class="win"></i>ganho<i class="loss"></i>perda${x.ganhos + x.perdas < x.n ? '<i></i>sem ganho nem perda' : ''}</p>`}`;
    },

    dias(x) {
      const [ano, m] = x.mes.split('-').map(Number), por = new Map(x.dias.map((d) => [d.data, d]));
      const max = Math.max(...x.dias.map((d) => Math.abs(d.r)), .01);
      const casas = KA.diario.mes(ano, m - 1, new Map()).map((c, i) => {
        if (!c) return '<i></i>';
        const d = por.get(c.data), marca = [x.melhor, x.pior].some((k) => k && k.data === c.data);
        return `<span class="${d ? (tom(d.r) || 'zero') + (marca ? ' marca' : '') : ''}" style="--f:${d ? Math.round(18 + Math.abs(d.r) / max * 50) : 0}%;--d:${i * 18}ms">${c.n}</span>`;
      }).join('');
      const extremo = (t, d) => (d ? `<div><dt>${t}</dt><dd>${diaMes(d.data)}</dd><dd>${R(d.r)} em ${ops(d.n)}</dd></div>` : '');
      return `<p class="rm-rot">Dia a dia</p>
        <h2 class="rm-tit">${x.verdes} de ${x.dias.length} dias no positivo</h2>
        <div class="rm-dias"><div class="rm-casas" aria-hidden="true">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d) => `<u>${d}</u>`).join('')}${casas}</div>
          <dl>${extremo('O melhor dia', x.melhor)}${extremo('O pior dia', x.pior)}</dl></div>`;
    },

    grupo(x) {
      const { nome, linhas } = x.grupo, l = linhas.length > 4 ? linhas.slice(0, 3).concat(linhas[linhas.length - 1]) : linhas, max = Math.max(...l.map((g) => Math.abs(g.r)), .01);
      const fem = nome === 'janela';
      return `<p class="rm-rot">Por ${nome}</p>
        <h2 class="rm-tit">${l[0].r > 0 ? `${u.esc(l[0].rotulo)} foi ${fem ? 'a' : 'o'} que mais te deu` : `${fem ? 'Nenhuma' : 'Nenhum'} ${nome} fechou o mês no positivo`}</h2>
        <div class="rm-linhas">${l.map((g, i) => `<div style="--d:${i * 90}ms"><span>${u.esc(g.rotulo)} <small>${ops(g.n)}</small></span>${R(g.r)}
          <span class="bar ${tom(g.r)}" data-priv><i style="width:${(Math.abs(g.r) / max * 100).toFixed(1)}%"></i></span></div>`).join('')}</div>`;
    },

    plano(x) {
      const p = x.plano, pct = Math.round(p.dentro.n / p.total * 100), compara = Math.min(p.dentro.n, p.fora.n) >= KA.mes.MINIMO;
      const lado = (t, d) => `<div><span>${t}</span>${d.n ? R(d.media, 'data-conta') : '<b>0</b>'}<small>${d.n ? `por operação, em ${d.n}` : 'nenhuma operação'}</small></div>`;
      return `<p class="rm-rot">O plano</p>
        <h2 class="rm-tit">Seguiste o plano em ${pct}% das operações</h2>
        <span class="bar rm-larga"><i style="width:${pct}%"></i></span>
        <div class="rm-dois">${lado('Dentro do plano', p.dentro)}${lado('Fora do plano', p.fora)}</div>
        <p class="rm-frase">${!compara ? `Contam as ${p.total} em que respondeste se seguiste o plano.`
          : p.dentro.media > p.fora.media ? 'Neste mês, seguir o plano rendeu mais.' : 'Neste mês, as operações fora do plano renderam mais. Com poucas pode ser acaso: vê se a regra ainda faz sentido.'}</p>`;
    },

    licao(x) {
      const d = x.diario, t = d.licao.texto;
      return `<p class="rm-rot">Uma lição que escreveste</p>
        <blockquote class="rm-licao${t.length > 130 ? ' longa' : ''}">${u.esc(t.length > 320 ? t.slice(0, 317).trim() + '…' : t)}</blockquote>
        <p class="rm-frase">${diaMes(d.licao.data)}${d.escritos ? ` · ${u.plural(d.escritos, 'dia escrito', 'dias escritos')} no diário` : ''}</p>`;
    },

    fim(x) {
      const linha = (t, v) => `<div><span>${t}</span>${v}</div>`, outro = KA.mes.anterior(x.mes);
      return `<section class="rm-cartao"><i aria-hidden="true"></i>
          <header><b>${maiuscula(KA.mes.porExtenso(x.mes))}</b><span>Kunanga Terminal</span></header>
          ${linha('Resultado', R(x.r))}${linha('Operações', `<b>${x.n}</b>`)}${linha('Taxa de acerto', `<b>${Math.round(x.acerto)}%</b>`)}
          ${linha('Dias no positivo', `<b>${x.verdes} de ${x.dias.length}</b>`)}${x.plano ? linha('Dentro do plano', `<b>${Math.round(x.plano.dentro.n / x.plano.total * 100)}%</b>`) : ''}</section>
        <div class="rm-botoes"><button type="button" class="btn pri" data-rm="fechar">Voltar ao terminal</button><button type="button" class="btn" data-rm="repetir">Ver outra vez</button>
          ${KA.mes.tem(outro) ? `<button type="button" class="btn ghost" data-resumo-mes="${outro}">Ver ${KA.mes.nome(outro)}</button>` : ''}</div>
        <p class="rm-frase pequena">Encontras este resumo no calendário de prática do painel.</p>`;
    }
  };

  /* --- Quem os passa --------------------------------------------------------- */
  const resumo = {
    /** A faixa do painel: o mês que fechou, até ser visto ou dispensado. */
    faixa() {
      const m = meu() && KA.mes.pronto();
      if (!m || KA.Store.get(chave()) === m) return '';
      return `<section class="rm-faixa" aria-label="Resumo do mês"><i aria-hidden="true"></i>
        <span class="rm-ic">${u.icon('calendar', 19)}</span>
        <p><b>O teu resumo de ${KA.mes.nome(m)} está pronto</b><small>O resultado, os dias e o que mais rendeu, em menos de um minuto.</small></p>
        <button type="button" class="btn sm" data-resumo-mes="${m}">Ver o resumo</button>
        <button type="button" class="rm-x" data-resumo-fechar="${m}" aria-label="Dispensar">${u.icon('x', 15)}</button></section>`;
    },

    /** O botão do calendário de prática, num mês que já fechou. */
    botao: (m) => (meu() && KA.mes.tem(m) ? `<button type="button" class="btn sm" data-resumo-mes="${m}">Resumo de ${KA.mes.nome(m)}</button>` : ''),

    abrir(m) {
      const x = KA.mes.calcular(m);
      if (!x) return;
      const quem = this.el ? this._quem : document.activeElement;
      this.parar();
      if (KA.mes.pronto() === m) KA.Store.set(chave(), m);
      Object.assign(this, { x, lista: KA.mes.ecras(x), i: -1, parado: false, _quem: quem });
      const el = this.el = document.createElement('div');
      el.id = 'resumoMes';
      el.tabIndex = -1;
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', `Resumo de ${KA.mes.porExtenso(m)}`);
      el.innerHTML = `<i class="rm-pano" aria-hidden="true"></i><i class="rm-pano baixo" aria-hidden="true"></i>
        <div class="rm-topo"><div class="rm-barras" aria-hidden="true">${this.lista.map(() => '<i><u></u></i>').join('')}</div>
          <div class="rm-cab"><b>${maiuscula(KA.mes.porExtenso(m))}</b><span class="sr-only" data-onde></span>
            ${KA.movimento.calmo() ? '' : `<button type="button" data-rm="pausa" aria-label="Parar">${svg(PAUSA, 17)}</button>`}<button type="button" data-rm="fechar" aria-label="Fechar">${u.icon('x', 18)}</button></div></div>
        <button type="button" class="rm-seta" data-rm="antes" aria-label="Ecrã anterior">${u.icon('atras', 22)}</button>
        <div class="rm-palco" aria-live="polite"></div>
        <button type="button" class="rm-seta depois" data-rm="depois" aria-label="Ecrã seguinte">${u.icon('atras', 22)}</button>`;
      document.body.appendChild(el);
      u.$('#shell').inert = true;
      document.body.classList.add('rm-aberto');
      el.addEventListener('click', (e) => this.clique(e));
      el.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) { this._desde = performance.now(); this.correr(false); } });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => el.addEventListener(t, () => this.correr()));
      document.addEventListener('keydown', this._teclas, true);
      document.addEventListener('visibilitychange', this._ver);
      window.addEventListener('hashchange', this._saiu);
      el.focus({ preventScroll: true });
      if (!KA.movimento.calmo()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
      this.ir(0);
    },

    ir(n) {
      if (n < 0 || n >= this.lista.length) return;
      const palco = u.$('.rm-palco', this.el), frente = n > this.i, calmo = KA.movimento.calmo(), id = this.lista[n];
      const velho = palco.querySelector('.rm-ecra:not(.sai)');
      this.i = n;
      palco.querySelectorAll('.sai').forEach((x) => x.remove());
      if (velho) {
        velho.classList.add('sai');
        velho.setAttribute('aria-hidden', 'true');
        velho.inert = true;
        /* A capa levanta-se como um pano; os outros ecrãs apagam-se para o lado. */
        const capa = velho.dataset.ecra === 'capa';
        const fora = capa ? [{ clipPath: 'inset(0)' }, { clipPath: 'inset(0 0 100% 0)' }]
          : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${frente ? -26 : 26}px)` }];
        if (calmo) velho.remove();
        else velho.animate(fora, { duration: capa ? 640 : 190, easing: SUAVE, fill: 'forwards' }).finished.catch(() => {}).then(() => velho.remove());
      }
      const s = document.createElement('section');
      s.className = 'rm-ecra';
      s.dataset.ecra = id;
      s.innerHTML = `<div class="rm-dentro">${ECRA[id](this.x)}</div>`;
      palco.prepend(s);
      this.el.dataset.agora = id;
      this.el.style.setProperty('--n', n);
      u.$('[data-onde]', this.el).textContent = `Ecrã ${n + 1} de ${this.lista.length}`;
      /* Uma seta que se apaga com o foco nela deixava o teclado sem sítio. */
      const a = u.$('[data-rm="antes"]', this.el), d = u.$('[data-rm="depois"]', this.el), tinha = document.activeElement;
      a.disabled = !n;
      d.disabled = n === this.lista.length - 1;
      if ((tinha === a && a.disabled) || (tinha === d && d.disabled) || !this.el.contains(document.activeElement)) this.el.focus({ preventScroll: true });
      if (!calmo) {
        const espera = velho ? 130 : 260;
        [...s.firstElementChild.children].forEach((p, i) => p.animate([{ opacity: 0, transform: frente ? 'translateY(22px)' : 'translateX(-26px)' }, { opacity: 1, transform: 'none' }],
          { duration: 620, delay: espera + i * 90, easing: SUAVE, fill: 'backwards' }));
        u.$$('[data-conta]', s).forEach((b) => KA.movimento.contar(b, 1500));
        KA.movimento.desenhar(s);
      }
      this.barras();
    },

    largarTempo() {
      if (this.tempo) { this.tempo.onfinish = null; this.tempo.cancel(); this.tempo = null; }
    },

    /** As barras de cima: cheias até aqui, e a deste ecrã a encher. No último, acaba o tempo. */
    barras() {
      this.largarTempo();
      const l = u.$$('.rm-barras u', this.el), semTempo = this.i === this.lista.length - 1 || KA.movimento.calmo();
      l.forEach((b, k) => { b.style.transform = k < this.i || (k === this.i && semTempo) ? 'none' : 'scaleX(0)'; });
      if (semTempo) return;
      this.tempo = l[this.i].animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: this.lista[this.i] === 'capa' ? 4200 : TEMPO, fill: 'forwards' });
      this.tempo.onfinish = () => this.ir(this.i + 1);
      this.correr();
    },

    /** Anda ou para. Sem nada dito, volta ao que a pessoa escolheu no botão. */
    correr(sim) {
      if (!this.tempo || this.tempo.playState === 'finished') return;
      if (sim === false || this.parado || document.hidden) this.tempo.pause(); else this.tempo.play();
    },

    pausa() {
      const b = u.$('[data-rm="pausa"]', this.el);
      if (!b) return;
      this.parado = !this.parado;
      b.setAttribute('aria-label', this.parado ? 'Continuar' : 'Parar');
      b.innerHTML = svg(this.parado ? SEGUIR : PAUSA, 17);
      this.correr();
    },

    clique(e) {
      const b = e.target.closest('[data-rm]');
      if (b) { ({ fechar: () => this.fechar(), pausa: () => this.pausa(), antes: () => this.ir(this.i - 1), depois: () => this.ir(this.i + 1), repetir: () => this.ir(0) })[b.dataset.rm](); return; }
      /* Quem manteve o dedo estava a ler: largar não muda de ecrã. */
      if (e.target.closest('button') || performance.now() - (this._desde || 0) > SEGURAR) return;
      this.ir(this.i + (e.clientX < innerWidth * .33 ? -1 : 1));
    },

    /* Enquanto o resumo está aberto, as teclas são dele. */
    _teclas(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'Tab') e.stopPropagation();
      const noBotao = !!document.activeElement.closest('#resumoMes button');
      const faz = { Escape: () => resumo.fechar(), ArrowRight: () => resumo.ir(resumo.i + 1), ArrowLeft: () => resumo.ir(resumo.i - 1), ' ': noBotao ? null : () => resumo.pausa() }[e.key];
      if (faz) { e.preventDefault(); faz(); }
    },
    _ver() { resumo.correr(); },
    _saiu() { resumo.parar(); },

    /** Tira tudo do ecrã sem despedida: a sessão acabou ou mudou a página. */
    parar() {
      if (!this.el) return;
      this.el.remove();
      this.arrumar();
    },

    arrumar() {
      this.largarTempo();
      this.el = null;
      document.removeEventListener('keydown', this._teclas, true);
      document.removeEventListener('visibilitychange', this._ver);
      window.removeEventListener('hashchange', this._saiu);
      document.body.classList.remove('rm-aberto');
      u.$('#shell').inert = false;
    },

    fechar() {
      const el = this.el, quem = this._quem;
      if (!el) return;
      this.arrumar();
      this.tirarFaixa();
      /* A faixa vai recolher: quem veio dela volta ao cimo da página, e não a lado nenhum. */
      const volta = quem && quem.isConnected && !quem.closest('.rm-faixa') ? quem : u.$('#main');
      if (volta.id === 'main') volta.tabIndex = -1;
      volta.focus({ preventScroll: true });
      if (KA.movimento.calmo()) { el.remove(); return; }
      el.style.pointerEvents = 'none';
      el.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(12px)' }], { duration: 380, easing: SUAVE, fill: 'forwards' }).finished.catch(() => {}).then(() => el.remove());
    },

    /** A faixa já vista ou dispensada recolhe, e a página sobe com ela. */
    tirarFaixa() {
      const f = u.$('#view .rm-faixa');
      if (!f || KA.Store.get(chave()) !== u.$('[data-resumo-fechar]', f).dataset.resumoFechar) return;
      if (KA.movimento.calmo()) { f.remove(); return; }
      const c = getComputedStyle(f);
      f.inert = true;
      f.animate([{ height: f.offsetHeight + 'px', minHeight: 0, opacity: 1, marginBottom: c.marginBottom, paddingTop: c.paddingTop, paddingBottom: c.paddingBottom },
        { height: 0, minHeight: 0, opacity: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0 }], { duration: 260, easing: SUAVE, fill: 'forwards' }).finished.catch(() => {}).then(() => f.remove());
    }
  };

  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-resumo-mes]'), f = e.target.closest('[data-resumo-fechar]');
    if (a) resumo.abrir(a.dataset.resumoMes);
    if (f) { KA.Store.set(chave(), f.dataset.resumoFechar); resumo.tirarFaixa(); }
  });

  KA.resumoMes = resumo;
})(window.KA = window.KA || {});
