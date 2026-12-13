/* ==========================================================================
   CHARTS — gráficos em SVG puro, sem bibliotecas.
   Cada função devolve uma string de HTML pronta a injetar.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  /* Lê um token e devolve-o resolvido. Os tokens da marca são `color-mix()`
     sobre as cores da academia, e um atributo SVG não sabe o que fazer com
     isso: passa-se o valor por um elemento de prova, que o navegador converte
     em rgb(). As fontes e o resto passam como estão. */
  let prova = null;
  const css = (v) => {
    const bruto = getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    if (!/color-mix|var\(/.test(bruto)) return bruto;
    if (!prova) { prova = document.createElement('i'); prova.style.display = 'none'; document.body.appendChild(prova); }
    prova.style.color = '';
    prova.style.color = bruto;
    return getComputedStyle(prova).color || bruto;
  };

  const charts = {};
  charts.cor = css;

  /**
   * Evolução semanal: barras de horas de prática + linha de R acumulado.
   * @param {Array} semanas — [{ rotulo, horas, r, trades }]
   */
  charts.semanal = function (semanas) {
    if (!semanas.length) return '';
    const W = 640, H = 210, padL = 8, padR = 8, padB = 26, padT = 12;
    const n = semanas.length;
    const largura = (W - padL - padR) / n;
    const barW = Math.min(30, largura * 0.44);
    const maxH = Math.max(1, ...semanas.map((s) => s.horas));

    const acumulado = [];
    semanas.reduce((soma, s) => { const t = soma + s.r; acumulado.push(t); return t; }, 0);
    const maxR = Math.max(...acumulado, 1), minR = Math.min(...acumulado, 0);
    const yR = (v) => padT + (1 - (v - minR) / (maxR - minR || 1)) * (H - padT - padB);

    const barras = semanas.map((s, i) => {
      const h = s.horas / maxH * (H - padT - padB - 16);
      const x = padL + i * largura + (largura - barW) / 2;
      const y = H - padB - h;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${Math.max(2, h).toFixed(1)}"
                rx="3" fill="url(#gradBar)" opacity=".55"/>`;
    }).join('');

    const pontos = acumulado.map((v, i) => [padL + i * largura + largura / 2, yR(v)]);
    const linha = pontos.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const bolas = pontos.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3"
        fill="${css('--panel')}" stroke="${css('--brand-lt')}" stroke-width="1.8"/>`).join('');

    const rotulos = semanas.map((s, i) =>
      `<text x="${(padL + i * largura + largura / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle"
         fill="${css('--faint')}" font-size="10.5" font-family="${css('--mono')}">${u.esc(s.rotulo)}</text>`).join('');

    return `<div class="chartwrap"><svg viewBox="0 0 ${W} ${H}" role="img"
        aria-label="Horas de prática e R acumulado por semana">
      <defs>
        <linearGradient id="gradBar" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="${css('--brand-deep')}"/>
          <stop offset="100%" stop-color="${css('--brand-lt')}"/>
        </linearGradient>
      </defs>
      <line x1="${padL}" x2="${W - padR}" y1="${H - padB}" y2="${H - padB}" stroke="${css('--line')}"/>
      ${barras}
      <path d="${linha}" fill="none" stroke="${css('--brand-lt')}" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round"/>
      ${bolas}${rotulos}
    </svg></div>
    <div class="legend">
      <span><b style="background:linear-gradient(180deg,${css('--brand-lt')},${css('--brand-deep')})"></b>Horas de prática</span>
      <span><b style="background:${css('--brand-lt')}"></b>R acumulado</span>
    </div>`;
  };

  /**
   * Curva de área com degradê — para séries acumuladas, onde interessa a
   * forma do percurso e não o valor de cada ponto isolado.
   * @param {Array} pontos — [{ rotulo, valor }]
   */
  charts.area = function (pontos, opcoes) {
    if (pontos.length < 2) return '<p class="small">Faltam dados para desenhar a curva.</p>';
    const o = Object.assign({ altura: 200, cor: null, id: 'ar' + Math.random().toString(36).slice(2, 7) }, opcoes);
    const cor = o.cor || css('--brand-lt');
    /* Com `largura` o gráfico desenha-se à medida do sítio e as letras não encolhem. */
    const W = o.largura || 680, H = o.altura, padT = 16, padB = 28, padL = 44, padR = o.largura ? 22 : 10;

    const vals = pontos.map((p) => p.valor);
    let max = Math.max(...vals), min = Math.min(...vals, 0);
    if (max === min) max = min + 1;
    const x = (i) => padL + i * ((W - padL - padR) / (pontos.length - 1));
    const y = (v) => padT + (1 - (v - min) / (max - min)) * (H - padT - padB);

    /* Curva suave: a linha reta entre pontos parece um serrote; a curva
       Catmull-Rom convertida em Bézier lê-se como um percurso. */
    let d = `M ${x(0).toFixed(1)} ${y(vals[0]).toFixed(1)}`;
    for (let i = 0; i < vals.length - 1; i++) {
      const x0 = x(Math.max(0, i - 1)), y0 = y(vals[Math.max(0, i - 1)]);
      const x1 = x(i), y1 = y(vals[i]);
      const x2 = x(i + 1), y2 = y(vals[i + 1]);
      const x3 = x(Math.min(vals.length - 1, i + 2)), y3 = y(vals[Math.min(vals.length - 1, i + 2)]);
      d += ` C ${(x1 + (x2 - x0) / 6).toFixed(1)} ${(y1 + (y2 - y0) / 6).toFixed(1)},` +
           ` ${(x2 - (x3 - x1) / 6).toFixed(1)} ${(y2 - (y3 - y1) / 6).toFixed(1)},` +
           ` ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
    const area = `${d} L ${x(pontos.length - 1).toFixed(1)} ${(H - padB).toFixed(1)} L ${x(0).toFixed(1)} ${(H - padB).toFixed(1)} Z`;

    const grelha = [0, .5, 1].map((f) => {
      const v = min + (max - min) * f;
      const yy = y(v);
      return `<line x1="${padL}" x2="${W - padR}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}"
                stroke="${css('--line')}" stroke-dasharray="3 4"/>
              <text x="${padL - 8}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" ${o.privado ? 'data-priv ' : ''}fill="${css('--faint')}"
                font-size="10.5" font-family="${css('--mono')}">${o.formato ? o.formato(v) : u.fmt(v, 0)}</text>`;
    }).join('');

    const passo = Math.max(1, Math.ceil(pontos.length / Math.min(8, W / 62)));
    const fim = pontos.length - 1;
    const rotulos = pontos.map((p, i) => (i === fim || (i % passo === 0 && fim - i >= Math.max(passo * .8, o.largura ? 62 / ((W - padL) / fim) : 0)))
      ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="${css('--faint')}"
           font-size="10.5" font-family="${css('--mono')}">${u.esc(p.rotulo)}</text>` : '').join('');

    const ultimo = pontos.length - 1;

    return `<div class="chartwrap"><svg viewBox="0 0 ${W} ${H}" role="img"
        aria-label="${u.esc(o.legenda || 'Evolução')}">
      <defs><linearGradient id="${o.id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${cor}" stop-opacity=".32"/>
        <stop offset="100%" stop-color="${cor}" stop-opacity="0"/>
      </linearGradient></defs>
      ${grelha}
      <path d="${area}" fill="url(#${o.id})"/>
      <path d="${d}" fill="none" stroke="${cor}" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${x(ultimo).toFixed(1)}" cy="${y(vals[ultimo]).toFixed(1)}" r="3.5"
        fill="${cor}" stroke="${css('--panel')}" stroke-width="2"/>
      ${rotulos}
    </svg></div>`;
  };

  /**
   * Calendário do mês com a atividade de cada dia.
   * @param {Function} dadosDoDia — (iso) => { intensidade 0-3, texto, valor }
   */
  charts.calendario = function (ano, mes, dadosDoDia) {
    const primeiro = new Date(ano, mes, 1);
    const dias = new Date(ano, mes + 1, 0).getDate();
    const desloca = (primeiro.getDay() + 6) % 7;      // semana começa à segunda
    const cabecas = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
      .map((d) => `<span class="cal-h">${d}</span>`).join('');

    let celulas = '';
    for (let i = 0; i < desloca; i++) celulas += '<span class="cal-d vazio"></span>';
    for (let d = 1; d <= dias; d++) {
      const iso = u.iso(new Date(ano, mes, d));
      const info = dadosDoDia(iso) || { intensidade: 0, texto: '' };
      const hoje = iso === u.hoje() ? ' hoje' : '';
      celulas += `<span class="cal-d n${info.intensidade}${hoje}" data-dica="${u.esc(info.texto)}">
        <b>${d}</b>${info.valor ? `<i>${u.esc(info.valor)}</i>` : ''}</span>`;
    }
    return `<div class="calendario"><div class="cal-grelha">${cabecas}${celulas}</div></div>`;
  };

  /** Anel de percentagem, para a meta semanal. */
  charts.anel = function (pct, legenda) {
    const R = 52, C = 2 * Math.PI * R;
    const off = C * (1 - u.clamp(pct, 0, 100) / 100);
    return `<div style="display:grid;place-items:center;gap:10px">
      <svg viewBox="0 0 130 130" style="width:150px;height:150px" role="img" aria-label="${u.esc(legenda)}: ${pct}%">
        <defs><linearGradient id="gradRing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${css('--brand-deep')}"/>
          <stop offset="100%" stop-color="${css('--brand-lt')}"/>
        </linearGradient></defs>
        <circle cx="65" cy="65" r="${R}" fill="none" stroke="${css('--panel-3')}" stroke-width="10"/>
        <circle cx="65" cy="65" r="${R}" fill="none" stroke="url(#gradRing)" stroke-width="10"
          stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"
          transform="rotate(-90 65 65)"/>
        <text x="65" y="70" text-anchor="middle" fill="${css('--ink')}" font-size="30"
          font-family="${css('--mono')}" letter-spacing="-1.5">${Math.round(pct)}</text>
        <text x="65" y="88" text-anchor="middle" fill="${css('--faint')}" font-size="11">por cento</text>
      </svg>
      <span class="small">${u.esc(legenda)}</span>
    </div>`;
  };

  /**
   * Radar com o valor escrito em cada ponta. Serve para 3 a 6 partes de uma
   * só nota, todas de 0 a 100.
   * @param {Array} partes — [{ rotulo, valor, dica }]
   */
  charts.radar = function (partes, legenda) {
    const W = 280, H = 208, X = 140, Y = 102, R = 66, n = partes.length;
    const em = (i, f) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [X + Math.cos(a) * R * f, Y + Math.sin(a) * R * f]; };
    const forma = (f) => partes.map((p, i) => em(i, f(p)).map((v) => v.toFixed(1)).join(',')).join(' ');
    const ancora = (x) => (Math.abs(x - X) < 4 ? 'middle' : x > X ? 'start' : 'end');
    return `<div class="radar"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${u.esc(legenda)}: ${
        u.esc(partes.map((p) => `${p.rotulo} ${Math.round(p.valor)}`).join(', '))}">
      ${[.25, .5, .75, 1].map((f) => `<polygon class="r-grelha" points="${forma(() => f)}"/>`).join('')}
      ${partes.map((p, i) => { const [x, y] = em(i, 1); return `<line class="r-grelha" x1="${X}" y1="${Y}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }).join('')}
      <g class="r-area" style="transform-origin:${X}px ${Y}px"><polygon points="${forma((p) => Math.max(2, u.clamp(p.valor, 0, 100)) / 100)}"/>
        ${partes.map((p, i) => { const [x, y] = em(i, Math.max(2, u.clamp(p.valor, 0, 100)) / 100); return `<circle class="r-ponto" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>`; }).join('')}</g>
      ${partes.map((p, i) => {
        const [x, y] = em(i, 1.17), cima = y < Y - 20, baixo = y > Y + 20;
        const yy = cima ? y - 12 : baixo ? y + 10 : y - 2;
        return `<g data-dica="${u.esc(p.dica || '')}"><rect x="${(ancora(x) === 'middle' ? x - 40 : x > X ? x - 6 : x - 64).toFixed(1)}" y="${(yy - 14).toFixed(1)}" width="${ancora(x) === 'middle' ? 80 : 70}" height="34" fill="transparent"/>
          <text class="r-nome" x="${x.toFixed(1)}" y="${yy.toFixed(1)}" text-anchor="${ancora(x)}">${u.esc(p.rotulo)}</text>
          <text class="r-valor" x="${x.toFixed(1)}" y="${(yy + 15).toFixed(1)}" text-anchor="${ancora(x)}">${Math.round(p.valor)}</text></g>`;
      }).join('')}
    </svg></div>`;
  };

  /**
   * Colunas por dia a partir de uma linha de zero: ganho para cima, perda para
   * baixo. O valor só se escreve na melhor e na pior; as outras têm dica.
   * @param {Array} dias — [{ rotulo, valor, texto, hoje }]
   */
  charts.colunas = function (dias, legenda) {
    const W = 280, H = 132, topo = 18, fundo = 34, passo = W / dias.length, L = Math.min(22, passo * .56);
    const max = Math.max(0, ...dias.map((d) => d.valor)), min = Math.min(0, ...dias.map((d) => d.valor));
    const alto = H - topo - fundo - (min < 0 ? 12 : 0), escala = alto / ((max - min) || 1), zero = topo + max * escala + (max || min ? 0 : alto);
    const coluna = (x, v) => {
      const h = Math.max(3, Math.abs(v) * escala), r = Math.min(4, h), s = v >= 0 ? -1 : 1, y = zero + s * h;
      return `M${x} ${zero} V${(y - s * r).toFixed(1)} Q${x} ${y.toFixed(1)} ${(x + r).toFixed(1)} ${y.toFixed(1)} H${(x + L - r).toFixed(1)} Q${(x + L).toFixed(1)} ${y.toFixed(1)} ${(x + L).toFixed(1)} ${(y - s * r).toFixed(1)} V${zero} Z`;
    };
    return `<div class="colunas-g"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${u.esc(legenda)}">
      <line class="r-grelha" x1="0" x2="${W}" y1="${zero.toFixed(1)}" y2="${zero.toFixed(1)}"/>
      ${dias.map((d, i) => {
        const x = +(i * passo + (passo - L) / 2).toFixed(1), meio = (x + L / 2).toFixed(1);
        const escrever = d.valor && (d.valor === max || d.valor === min);
        return `<g data-dica="${u.esc(d.texto)}" data-dica-priv><rect x="${(i * passo).toFixed(1)}" y="0" width="${passo.toFixed(1)}" height="${H}" fill="transparent"/>
          ${d.valor ? `<path class="c-col ${d.valor > 0 ? 'win' : 'loss'}" style="transform-origin:0 ${zero.toFixed(1)}px" d="${coluna(x, d.valor)}"/>` : ''}
          ${escrever ? `<text class="c-val" data-priv x="${meio}" y="${(d.valor > 0 ? zero - d.valor * escala - 6 : zero - d.valor * escala + 14).toFixed(1)}" text-anchor="middle">${u.R(d.valor)}</text>` : ''}
          <text class="c-dia ${d.hoje ? 'hoje' : ''}" x="${meio}" y="${H - 4}" text-anchor="middle">${u.esc(d.rotulo)}</text></g>`;
      }).join('')}
    </svg></div>`;
  };

  /** Barras horizontais simples — usado nas estatísticas de backtesting. */
  charts.barrasH = function (linhas) {
    const max = Math.max(1, ...linhas.map((l) => Math.abs(l.valor)));
    return linhas.map((l) => `
      <div class="goal">
        <div class="top"><b>${u.esc(l.nome)}</b><span class="n">${u.esc(l.texto)}</span></div>
        <span class="bar ${l.valor < 0 ? 'loss' : ''}"><i style="width:${(Math.abs(l.valor) / max * 100).toFixed(1)}%"></i></span>
      </div>`).join('');
  };

  KA.charts = charts;
})(window.KA = window.KA || {});
