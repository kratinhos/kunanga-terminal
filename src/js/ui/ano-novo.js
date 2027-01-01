/* ==========================================================================
   ANO NOVO: em dezembro e janeiro, quem entra é recebido com fogo de
   artifício e os votos de bom ano. Uma vez por dia e por conta, neste
   aparelho. Fecha sozinho, com o botão ou com a tecla Esc.

   As rajadas alternadas dos dois lados e os cinco segundos vêm do exemplo
   "fireworks" do Magic UI. O desenho é nosso, num canvas, sem bibliotecas.
   Quem pede menos movimento vê só a mensagem.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;
  const LANCAR = 5, FIM = 7.6;      // segundos: a última rajada, e o fecho
  const CORES = [
    ['#01D7F9', '#7DEBFF', '#FFFFFF'], ['#FFD36B', '#FFB020', '#FFF3C4'],
    ['#4C8DFF', '#9CC2FF', '#FFFFFF'], ['#FF7A6B', '#FFC2A8', '#FFF1E8']
  ];
  const entre = (a, b) => a + Math.random() * (b - a);

  /** Põe o fogo de artifício a correr no canvas. Devolve a função que o pára. */
  function fogo(tela, acabou) {
    const c = tela.getContext('2d'), pequeno = innerWidth < 700, dpr = Math.min(devicePixelRatio || 1, pequeno ? 1.5 : 2);
    let L = 0, A = 0, foguetes = [], faiscas = [], t = 0, antes = 0, proximo = .1, lado = 0, final = false, pedido = 0;
    const medir = () => {
      L = innerWidth; A = innerHeight;
      tela.width = L * dpr; tela.height = A * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.lineCap = 'round';
    };
    const lancar = (x, y) => {
      const dura = entre(.65, .95);
      foguetes.push({ x0: x + entre(-40, 40), x, y, t: 0, dura, rasto: [], cores: CORES[Math.floor(Math.random() * CORES.length)] });
    };
    /* De um lado e do outro, para o nome ao centro se ler sempre. */
    const rajada = () => { lado = 1 - lado; lancar(L * (lado ? entre(.64, .94) : entre(.06, .36)), A * (pequeno ? entre(.06, .25) : entre(.1, .42))); };
    const rebentar = (f) => {
      const anel = Math.random() < .25, n = pequeno ? 46 : 78, forca = Math.min(L, A) * entre(.34, .5);
      for (let i = 0; i < n; i++) {
        const ang = Math.PI * 2 * i / n + entre(-.05, .05), v = forca * (anel ? entre(.92, 1) : Math.sqrt(Math.random()));
        faiscas.push({ x: f.x, y: f.y, rasto: [], vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, t: 0, dura: entre(.9, 1.7), cor: f.cores[i % f.cores.length], g: entre(1, 2.2) });
      }
    };
    /* O rasto são os últimos sítios por onde a faísca passou: a cauda fraca, a cabeça viva.
       O céu limpa-se a cada quadro, para não ficarem riscos por apagar. */
    const traco = (rasto, x, y, cor, grosso, forca, dura) => {
      rasto.push([x, y, t]);
      while (rasto.length > 2 && t - rasto[0][2] > dura) rasto.shift();
      const meio = rasto.length >> 1;
      c.strokeStyle = cor; c.lineWidth = grosso;
      [[0, .28], [meio, 1]].forEach(([i, k]) => {
        c.globalAlpha = Math.min(1, forca * k);
        c.beginPath(); c.moveTo(rasto[i][0], rasto[i][1]);
        for (let j = i + 1; j < rasto.length; j++) c.lineTo(rasto[j][0], rasto[j][1]);
        c.stroke();
      });
    };

    const passo = (agora) => {
      const dt = Math.min((agora - (antes || agora)) / 1000, .05);
      antes = agora; t += dt;
      if (t >= FIM) { acabou(); return; }
      if (t < LANCAR && t >= proximo) { rajada(); if (proximo < .2) rajada(); proximo = t + entre(.28, .46); }
      if (t >= LANCAR && !final) { final = true; [.12, .3, .5, .7, .88].forEach((x) => lancar(L * x, A * entre(.1, .26))); }

      c.clearRect(0, 0, L, A);
      c.globalCompositeOperation = 'lighter';
      foguetes = foguetes.filter((f) => {
        f.t = Math.min(1, f.t + dt / f.dura);
        const s = 1 - Math.pow(1 - f.t, 2);
        traco(f.rasto, f.x0 + (f.x - f.x0) * s, A + (f.y - A) * s, f.cores[1], 2.2, .9, .16);
        if (f.t >= 1) rebentar(f);
        return f.t < 1;
      });
      faiscas = faiscas.filter((p) => {
        const trava = Math.pow(.16, dt);
        p.t += dt; p.vx *= trava; p.vy = p.vy * trava + 60 * p.g * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        const resta = 1 - p.t / p.dura;
        if (resta > 0) traco(p.rasto, p.x, p.y, p.cor, 2.1, resta < .35 ? resta * entre(1.2, 2.8) : 1, .15);
        return resta > 0;
      });
      pedido = requestAnimationFrame(passo);
    };

    medir();
    window.addEventListener('resize', medir);
    pedido = requestAnimationFrame(passo);
    return () => { cancelAnimationFrame(pedido); window.removeEventListener('resize', medir); };
  }

  const anoNovo = {
    /** O ano a festejar: em dezembro o que vem, em janeiro o que começou. Fora disso, null. */
    ano(hoje = u.hoje()) {
      const [a, m] = hoje.split('-').map(Number);
      return m === 12 ? a + 1 : m === 1 ? a : null;
    },

    chave() {
      const s = st.root.sessao || {}, eu = KA.sessao.utilizador();
      return 'ano-novo:' + ((eu && eu.id) || s.alunoId || s.papel);
    },

    /** O que a mensagem diz a quem entrou. */
    texto(hoje = u.hoje()) {
      const s = st.root.sessao || {}, ano = this.ano(hoje);
      const ficha = s.papel === 'mentor' ? st.root.mentor : (st.db || {}).perfil;
      const nome = String((ficha || {}).nome || '').trim().split(/\s+/)[0];
      const trata = nome && !['Estudante', 'Trader', 'Mentor'].includes(nome) ? `${nome}, a` : 'A';
      return { ano, votos: `${trata} ${KA.marca.nome()} deseja-te ${hoje.slice(5, 7) === '12'
        ? 'boas festas e um bom ano novo.' : 'um ano de disciplina e boas decisões.'}` };
    },

    /** Mostra os votos se for altura e ainda não foram vistos hoje. `depois` corre sempre, no fim. */
    talvez(depois) {
      const hoje = u.hoje();
      if (!this.ano(hoje) || KA.Store.get(this.chave()) === hoje) { depois(); return false; }
      KA.Store.set(this.chave(), hoje);
      this.mostrar(depois);
      return true;
    },

    mostrar(depois) {
      const { ano, votos } = this.texto(), calmo = KA.movimento.calmo(), casca = u.$('#shell');
      const el = document.createElement('div');
      el.id = 'anoNovo';
      el.tabIndex = -1;
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-labelledby', 'anTit');
      el.setAttribute('aria-describedby', 'anVotos');
      el.innerHTML = `<canvas aria-hidden="true"></canvas>
        <div class="an-in"><h2 id="anTit"><span>Feliz</span> <b>${ano}</b></h2>
          <p id="anVotos">${u.esc(votos)}</p>
          <button type="button" class="btn pri">Entrar no terminal</button></div>`;
      document.body.appendChild(el);
      casca.inert = true;

      let parar = () => {}, fechado = false;
      const fechar = () => {
        if (fechado) return;
        fechado = true;
        document.removeEventListener('keydown', tecla, true);
        casca.inert = false;
        el.inert = true;
        depois();
        /* O fogo continua a cair enquanto o ecrã se desfaz. */
        KA.boasVindas.sair(el, 600);
        setTimeout(parar, calmo ? 0 : 600);
      };
      /* As teclas ficam aqui: os números do teclado mudavam de secção por trás. */
      const tecla = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        e.stopPropagation();
        if (e.key === 'Escape' || (e.key === 'Enter' && e.target === el)) { e.preventDefault(); fechar(); }
        else if (e.key === 'Tab') { e.preventDefault(); u.$('.btn', el).focus(); }
      };
      document.addEventListener('keydown', tecla, true);
      u.$('.btn', el).addEventListener('click', fechar);
      el.focus({ preventScroll: true });
      if (calmo) setTimeout(fechar, FIM * 1000); else parar = fogo(u.$('canvas', el), fechar);
    }
  };

  KA.anoNovo = anoNovo;
})(window.KA = window.KA || {});
