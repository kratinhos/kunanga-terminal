/* ==========================================================================
   ANO NOVO: em dezembro e janeiro, quem entra é recebido com fogo de
   artifício e os votos de bom ano. Uma vez por dia e por conta, neste
   aparelho. Fecha sozinho, com o botão ou com a tecla Esc.

   O ano vira à frente da pessoa: o que acabou está escrito em luzes, as luzes
   saltam e voltam a juntar-se no ano novo, que fica em ouro. Nesse momento
   saem os confetes, e o fogo de artifício continua atrás.

   As rajadas alternadas e os confetes dos cantos vêm dos exemplos "fireworks"
   e "side cannons" do Magic UI. O desenho é nosso, num canvas, sem bibliotecas.
   Quem pede menos movimento vê só a mensagem.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;
  /* Segundos: as luzes saltam, o ano novo fica escrito, a última rajada, o fecho. */
  const SALTA = 1, VIRA = 2.15, LANCAR = 6.6, FIM = 9.2;
  const CORES = [
    ['#01D7F9', '#7DEBFF', '#FFFFFF'], ['#FFD36B', '#FFB020', '#FFF3C4'],
    ['#4C8DFF', '#9CC2FF', '#FFFFFF'], ['#FF7A6B', '#FFC2A8', '#FFF1E8']
  ];
  /* Os brilhos por cima dos algarismos: esquerda %, topo %, tamanho, atraso. */
  const BRILHOS = [[9, 44, 30, .5], [36, 90, 20, 1.5], [60, 40, 24, 2.2], [93, 42, 34, 1], [80, 84, 18, 2.8]];
  const PAPEL = ['#FFB020', '#FFE3A1', '#01D7F9', '#0A62E4', '#FF7A6B', '#FFFFFF'];
  const entre = (a, b) => a + Math.random() * (b - a);
  const suave = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  /** Os sítios do ecrã que um texto ocupa, com a letra e o lugar do elemento. */
  function luzes(texto, el, quantas) {
    const r = el.getBoundingClientRect(), e = getComputedStyle(el), corpo = parseFloat(e.fontSize), junto = parseFloat(e.letterSpacing) || 0;
    const tela = document.createElement('canvas'), c = tela.getContext('2d', { willReadFrequently: true });
    tela.width = Math.ceil(r.width); tela.height = Math.ceil(r.height);
    if (!tela.width || !tela.height) return [];
    c.font = `${e.fontWeight} ${corpo}px ${e.fontFamily}`;
    const larg = [...texto].map((l) => c.measureText(l).width + junto), m = c.measureText(texto);
    const base = (r.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
    let x = (r.width - larg.reduce((a, b) => a + b, 0)) / 2;
    [...texto].forEach((l, i) => { c.fillText(l, x, base); x += larg[i]; });
    const cheio = c.getImageData(0, 0, tela.width, tela.height).data, todos = [];
    for (let py = 1; py < tela.height; py += 3) for (let px = 1; px < tela.width; px += 3) if (cheio[(py * tela.width + px) * 4 + 3] > 130) todos.push([r.left + px, r.top + py]);
    for (let i = todos.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [todos[i], todos[j]] = [todos[j], todos[i]]; }
    return todos.length ? Array.from({ length: quantas }, (_, i) => todos[i % todos.length]) : [];
  }

  /** Uma luz redonda com halo, desenhada uma vez e carimbada muitas. */
  function halo(cor, lado = 32) {
    const t = document.createElement('canvas'), c = t.getContext('2d'), m = lado / 2, g = c.createRadialGradient(m, m, 0, m, m, m);
    t.width = t.height = lado;
    if (lado === 32) { g.addColorStop(0, '#fff'); g.addColorStop(.16, cor); g.addColorStop(.4, cor + '40'); } else { g.addColorStop(0, cor + 'B0'); g.addColorStop(.3, cor + '50'); g.addColorStop(.65, cor + '16'); }
    g.addColorStop(1, cor + '00');
    c.fillStyle = g; c.fillRect(0, 0, lado, lado);
    return t;
  }

  /** Põe o fogo de artifício a correr no canvas. Devolve a função que o pára. */
  function fogo(tela, { ano, numero, saltou, virou, acabou }) {
    const c = tela.getContext('2d');
    let pequeno = false, dpr = 1, L = 0, A = 0, foguetes = [], faiscas = [], t = 0, antes = 0, proximo = 1.75, lado = 0, final = false, pedido = 0;
    let estrelas = [], papeis = [], clarao = [], escrita = [], partiu = false, escrito = false, ritmo = .016;
    const ouro = halo('#FFC04A'), ciano = halo('#5FD8FF'), branco = halo('#DCE9FF'), ceuOuro = halo('#FFC04A', 256), ceuCiano = halo('#5FD8FF', 256);
    const medir = () => {
      L = innerWidth; A = innerHeight;
      pequeno = L < 700 || A < 500;   // também o telemóvel deitado
      /* Nítido, mas nunca mais de quatro milhões de pontos: um ecrã 4K ia abaixo. */
      dpr = Math.max(1, Math.min(devicePixelRatio || 1, pequeno ? 1.5 : 2, Math.sqrt(4e6 / (L * A))));
      tela.width = L * dpr; tela.height = A * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.lineCap = 'round';
      estrelas = Array.from({ length: pequeno ? 40 : 80 }, () => [Math.random() * L, Math.random() * A * .8, entre(.6, 1.5), entre(0, 6), entre(.8, 2.4)]);
      /* Rodar o telemóvel muda o ano de sítio: as luzes têm de ir ter com ele. */
      if (t < VIRA) escrever(); else escrita = [];
    };
    /* Cada luz tem um lugar no ano velho, outro no novo, e o caminho entre os dois. */
    const escrever = () => {
      const corpo = parseFloat(getComputedStyle(numero).fontSize), n = Math.round(u.clamp(corpo * 5, 480, 1300)), de = luzes(String(ano - 1), numero, n), ate = luzes(String(ano), numero, n);
      const r = numero.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      escrita = de.length && ate.length ? de.map(([x, y], i) => {
        const ang = Math.atan2(y - cy, x - cx) + entre(-.7, .7), longe = Math.min(L, A) * entre(.16, .62);
        return { x, y, fx: ate[i][0], fy: ate[i][1], mx: x + Math.cos(ang) * longe * 1.5, my: y + Math.sin(ang) * longe - 30,
          acende: entre(0, .5), parte: SALTA + entre(0, .16), chega: VIRA - entre(0, .22), fase: entre(0, 6), lado: u.clamp(corpo * .046, 7.5, 14), cai: entre(20, 90), luz: i % 5 ? i % 2 ? branco : ciano : ouro };
      }) : [];
    };
    const desenharAno = () => {
      const fica = 1 - (t - VIRA) / .9;
      if (fica <= 0) { escrita = []; return; }
      escrita.forEach((p) => {
        const k = u.clamp((t - p.parte) / (p.chega - p.parte), 0, 1), s = suave(k), q = 1 - s;
        /* Ida e volta pelo ponto mais longe; depois de o ano estar escrito, as luzes caem. */
        const x = q * q * p.x + 2 * q * s * p.mx + s * s * p.fx, y = q * q * p.y + 2 * q * s * p.my + s * s * p.fy + (t > VIRA ? Math.pow(t - VIRA, 2) * p.cai : 0);
        const tam = p.lado * (1 + Math.sin(k * Math.PI) * .9);
        c.globalAlpha = u.clamp((t - p.acende) * 5, 0, 1) * (t > VIRA ? fica : 1) * (.72 + .28 * Math.sin(t * 9 + p.fase));
        c.drawImage(k > .5 ? ouro : p.luz, x - tam / 2, y - tam / 2, tam, tam);
      });
    };
    const confetes = (n) => {
      for (let i = 0; i < n; i++) {
        const dir = i % 2 ? 1 : -1, ang = entre(.95, 1.4), v = A * entre(.75, 1.5);
        papeis.push({ x: dir > 0 ? -10 : L + 10, y: A * entre(.72, .9), vx: Math.cos(ang) * v * dir * (pequeno ? .8 : 1.5), vy: -Math.sin(ang) * v, roda: entre(0, 6), gira: entre(-7, 7), vira: entre(0, 6), pressa: entre(6, 13), larg: entre(5, 9), cor: PAPEL[(i >> 1) % PAPEL.length] });
      }
    };
    const lancar = (x, y) => {
      const dura = entre(.65, .95);
      foguetes.push({ x0: x + entre(-40, 40), x, y, t: 0, dura, rasto: [], cores: CORES[Math.floor(Math.random() * CORES.length)] });
    };
    /* De um lado e do outro, para o nome ao centro se ler sempre. */
    const rajada = () => { lado = 1 - lado; lancar(L * (lado ? entre(.64, .94) : entre(.06, .36)), A * (pequeno ? entre(.06, .25) : entre(.1, .42))); };
    const rebentar = (f) => {
      const anel = Math.random() < .25, n = Math.round((pequeno ? 46 : 78) * (ritmo > .03 ? .6 : 1)), forca = Math.min(L, A) * entre(.34, .5);
      clarao.push({ x: f.x, y: f.y, r: forca * 1.1, t: 0, luz: f.cores === CORES[1] || f.cores === CORES[3] ? ceuOuro : ceuCiano });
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
      const dt = Math.min((agora - (antes || agora)) / 1000, .1);
      antes = agora; t += dt; ritmo += (dt - ritmo) * .05;   // num aparelho lento, rajadas mais leves
      if (t >= FIM) { acabou(); return; }
      if (t < LANCAR && t >= proximo) { rajada(); if (proximo === 1.75) rajada(); proximo = t + entre(.28, .46); }
      if (t >= SALTA && !partiu) { partiu = true; saltou(); }
      if (t >= VIRA && !escrito) { escrito = true; virou(); confetes(pequeno ? 60 : 130); }
      if (t >= LANCAR && !final) { final = true; confetes(pequeno ? 50 : 110); [.12, .3, .5, .7, .88].forEach((x) => lancar(L * x, A * entre(.1, .26))); }

      c.clearRect(0, 0, L, A);
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = '#BFD4FF';
      estrelas.forEach(([x, y, r, fase, vel]) => { c.globalAlpha = .3 + .3 * Math.sin(t * vel + fase); c.fillRect(x, y, r, r); });
      clarao = clarao.filter((b) => {
        b.t += dt / .7;
        if (b.t < 1) { c.globalAlpha = .3 * (1 - b.t); c.drawImage(b.luz, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); }
        return b.t < 1;
      });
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
      desenharAno();
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      papeis = papeis.filter((p) => {
        const trava = Math.pow(.22, dt);
        p.vx *= trava; p.vy = p.vy * trava + A * .55 * dt;
        p.x += p.vx * dt + Math.sin(t * 2 + p.vira) * 24 * dt; p.y += p.vy * dt; p.roda += p.gira * dt;
        /* O papel a virar no ar: a altura encolhe até ficar de perfil. */
        const alto = p.larg * .62 * Math.cos(t * p.pressa + p.vira), s = Math.sin(p.roda), k = Math.cos(p.roda);
        c.setTransform(dpr * k, dpr * s, -dpr * s, dpr * k, p.x * dpr, p.y * dpr);
        c.fillStyle = p.cor; c.fillRect(-p.larg / 2, -alto / 2, p.larg, alto);
        return p.y < A + 20;
      });
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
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
      return 'votos-ano-novo:' + ((eu && eu.id) || s.alunoId || s.papel);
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
      el.setAttribute('aria-label', `Feliz ${ano}`);
      el.setAttribute('aria-describedby', 'anVotos');
      el.innerHTML = `<canvas aria-hidden="true"></canvas>
        <div class="an-in"><h2 aria-label="Feliz ${ano}"><span class="an-adeus" aria-hidden="true">Adeus</span>
            <span class="an-feliz" aria-hidden="true">${[...'Feliz'].map((l, i) => `<i style="--i:${i}">${l}</i>`).join('')}</span>
            <b aria-hidden="true">${ano}</b>${BRILHOS.map(([x, y, s, d]) => `<svg class="an-brilho" viewBox="0 0 24 24" aria-hidden="true" style="left:${x}%;top:${y}%;--s:${s}px;--d:${d}s"><path d="M12 0c.9 7.4 3.7 10.9 12 12-8.300 1.100-11.100 4.600-12 12-.9-7.400-3.700-10.900-12-12 8.300-1.100 11.100-4.600 12-12Z" fill="#fff"/></svg>`).join('')}</h2>
          <p id="anVotos">${u.esc(votos).replace('deseja-te', '<span style="white-space:nowrap">deseja-te</span>')}</p>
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
      if (calmo) { setTimeout(fechar, FIM * 1000); return; }
      el.classList.add('an-vivo');
      parar = fogo(u.$('canvas', el), { ano, numero: u.$('b', el), saltou: () => el.classList.add('an-saltou'), virou: () => el.classList.add('an-virou'), acabou: fechar });
    }
  };

  KA.anoNovo = anoNovo;
})(window.KA = window.KA || {});
