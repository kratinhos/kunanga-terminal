/* ==========================================================================
   CARTÃO DE RESULTADO: o resultado de um período numa imagem para partilhar.

   Desenha num canvas de 1080 × 1350 (o formato vertical das redes): a marca,
   o período, o resultado em R, a taxa de acerto, o fator de lucro e a curva.
   Os números saem das operações guardadas, por isso o cartão não se edita à
   mão. Dá para descarregar a imagem, partilhá-la (onde o aparelho deixa) e
   gravar um vídeo de 5 segundos com os números a contar.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;
  const L = 1080, A = 1350, SEG = 5;
  const PERIODOS = [['hoje', 'Hoje'], ['semana', 'Esta semana'], ['mes', 'Este mês'], ['tudo', 'Desde o início']];

  const cor = (v, alt) => (getComputedStyle(document.documentElement).getPropertyValue(v).trim() || alt);
  const fmt = (v, c) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(c).replace('.', ',');

  /** As operações fechadas do período e as contas que o cartão mostra. */
  function dados(periodo, lista) {
    const hoje = u.hoje(), d = new Date(), seg = u.diasAtras((d.getDay() + 6) % 7), mes = hoje.slice(0, 7) + '-01';
    const desde = { hoje, semana: seg, mes, tudo: '0000' }[periodo];
    const t = lista.filter((x) => x.data >= desde && typeof x.r === 'number').sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
    const g = t.filter((x) => x.r > 0), p = t.filter((x) => x.r < 0);
    const ganho = u.soma(g, (x) => x.r), perda = -u.soma(p, (x) => x.r);
    let acc = 0;
    return {
      n: t.length, r: ganho - perda, acerto: t.length ? g.length / t.length * 100 : 0,
      fator: perda ? ganho / perda : null, curva: [0].concat(t.map((x) => (acc += x.r))),
      rotulo: PERIODOS.find((x) => x[0] === periodo)[1],
      quando: periodo === 'hoje' ? u.dataLonga(hoje) : periodo === 'semana' ? `${u.dataCurta(seg)} a ${u.dataCurta(hoje)}`
        : periodo === 'mes' ? KA.mes.nome(hoje.slice(0, 7)) : t.length ? `${u.dataCurta(t[0].data)} a ${u.dataCurta(hoje)}` : ''
    };
  }

  /* O logotipo vai para o canvas: o da academia, ou o da Kunanga. Um logotipo
     de outro domínio sem CORS não carrega, e o cartão sai sem ele em vez de
     ficar um canvas que não se pode descarregar. */
  let logo = null;
  function carregarLogo() {
    const src = KA.marca ? KA.marca.logo() : '';
    if (!src) return Promise.resolve(null);
    if (logo && logo.dataset.src === src) return logo.complete ? Promise.resolve(logo) : new Promise((ok) => { logo.onload = () => ok(logo); logo.onerror = () => ok(null); });
    logo = new Image(); logo.dataset.src = src;
    if (!/^(data:|blob:)/.test(src) && new URL(src, location.href).origin !== location.origin) logo.crossOrigin = 'anonymous';
    return new Promise((ok) => { logo.onload = () => ok(logo); logo.onerror = () => { logo = null; ok(null); }; logo.src = src; });
  }

  /** As duas cores da marca (o cartão é sempre escuro, por isso não segue o tema). */
  function cores() {
    const s = getComputedStyle(document.documentElement);
    const hex = (v, alt) => (/^#[0-9a-f]{6}$/i.test(s.getPropertyValue(v).trim()) ? s.getPropertyValue(v).trim() : alt);
    return { a: hex('--marca-cor', '#0A62E4'), b: hex('--marca-cor2', '#01D7F9') };
  }

  const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
  function caixa(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  const espaco = (g, px) => { if ('letterSpacing' in g) g.letterSpacing = px + 'px'; };

  /** Desenha o cartão. `k` vai de 0 a 1 e faz os números contar no vídeo. */
  function desenhar(c, x, k) {
    const g = c.getContext('2d'), F = 'Instrument Sans, system-ui, sans-serif';
    const tinta = '#F2F5FA', apagado = '#8D97AD', linha = 'rgba(255,255,255,.09)';
    const { a: azul, b: ciano } = cores(), perda = cor('--loss', '#F0466E');
    const e = 1 - Math.pow(1 - Math.min(1, k), 3);
    espaco(g, 0);

    /* Fundo: azul-noite, a luz da marca em cima à direita e as riscas diagonais do logotipo. */
    g.fillStyle = '#050A17'; g.fillRect(0, 0, L, A);
    const luz = g.createRadialGradient(L * .92, 40, 20, L * .92, 40, 820);
    luz.addColorStop(0, rgba(ciano, .26)); luz.addColorStop(.45, rgba(azul, .12)); luz.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = luz; g.fillRect(0, 0, L, A);
    const baixo = g.createRadialGradient(0, A, 20, 0, A, 760);
    baixo.addColorStop(0, rgba(azul, .2)); baixo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = baixo; g.fillRect(0, 0, L, A);
    g.save(); g.translate(L * .78, A * .2); g.rotate(-Math.PI / 4);
    [[-260, 70], [-120, 110], [60, 70]].forEach(([o, w]) => {
      const f = g.createLinearGradient(0, -700, 0, 700);
      f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(.5, 'rgba(255,255,255,.045)'); f.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = f; g.fillRect(o, -700, w, 1400);
    });
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2; caixa(g, 1, 1, L - 2, A - 2, 44); g.stroke();

    /* Cabeça: logotipo, nome da academia e o período num comprimido. */
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const comLogo = logo && logo.complete && logo.naturalWidth;
    const tx = comLogo ? 80 + 76 + 22 : 80;
    if (comLogo) { const s = 76 / Math.max(logo.naturalWidth, logo.naturalHeight); g.drawImage(logo, 80, 84, logo.naturalWidth * s, logo.naturalHeight * s); }
    g.fillStyle = tinta; g.font = `600 36px ${F}`; g.fillText(KA.marca ? KA.marca.nome() : 'Kunanga Academy', tx, 122);
    g.fillStyle = ciano; g.font = `600 21px ${F}`; espaco(g, 6); g.fillText('TERMINAL', tx, 156); espaco(g, 0);

    g.font = `500 26px ${F}`;
    const pw = g.measureText(x.rotulo).width + 52;
    caixa(g, L - 80 - pw, 92, pw, 56, 28); g.fillStyle = 'rgba(255,255,255,.06)'; g.fill();
    g.strokeStyle = rgba(ciano, .35); g.lineWidth = 2; g.stroke();
    g.fillStyle = tinta; g.textAlign = 'center'; g.fillText(x.rotulo, L - 80 - pw / 2, 129);

    /* Quem e quando. */
    const nome = String((st.db.perfil || {}).nome || '').trim();
    g.textAlign = 'left';
    g.fillStyle = tinta; g.font = `600 50px ${F}`;
    g.fillText(nome && !/^(Estudante|Trader)$/.test(nome) ? nome : 'O meu resultado', 80, 318);
    g.fillStyle = apagado; g.font = `400 30px ${F}`; g.fillText(x.quando, 80, 364);

    /* O resultado: no positivo leva o degradê do logotipo; no negativo, o vermelho. */
    const texto = fmt(x.r * e, 2) + 'R';
    g.font = `700 224px ${F}`; espaco(g, -6);
    const w = g.measureText(texto).width;
    if (x.r > 0) {
      const d = g.createLinearGradient(80, 0, 80 + w, 0); d.addColorStop(0, azul === '#0A62E4' ? '#3D8BFF' : azul); d.addColorStop(1, ciano);
      g.fillStyle = d;
    } else g.fillStyle = x.r < 0 ? perda : tinta;
    g.shadowColor = x.r > 0 ? rgba(ciano, .35) : x.r < 0 ? 'rgba(240,70,110,.3)' : 'transparent'; g.shadowBlur = 60;
    g.fillText(texto, 72, 608);
    g.shadowBlur = 0; espaco(g, 0);
    g.fillStyle = apagado; g.font = `400 28px ${F}`;
    g.fillText('Resultado em R. 1R é o que arrisco em cada operação.', 82, 662);

    /* Três números em caixas de vidro. */
    const col = [[`${Math.round(x.acerto * e)}%`, 'acerto'], [String(Math.round(x.n * e)), x.n === 1 ? 'operação' : 'operações'],
      [x.fator == null ? '—' : (x.fator * e).toFixed(2).replace('.', ','), 'fator de lucro']];
    const gap = 20, cw = (L - 160 - gap * 2) / 3;
    col.forEach(([v, r], i) => {
      const cx = 80 + i * (cw + gap);
      caixa(g, cx, 712, cw, 150, 26); g.fillStyle = 'rgba(255,255,255,.045)'; g.fill();
      g.strokeStyle = linha; g.lineWidth = 2; g.stroke();
      g.textAlign = 'left'; g.fillStyle = tinta; g.font = `600 58px ${F}`; g.fillText(v, cx + 30, 790);
      g.fillStyle = apagado; g.font = `400 26px ${F}`; g.fillText(r, cx + 30, 832);
    });

    /* A curva, com área por baixo, desenhada da esquerda para a direita à medida que k sobe. */
    const pts = x.curva, x0 = 80, x1 = L - 80, y0 = 930, y1 = 1150;
    const mn = Math.min(0, ...pts), mx = Math.max(0, ...pts), amp = (mx - mn) || 1;
    const px = (i) => x0 + (pts.length > 1 ? i / (pts.length - 1) : 0) * (x1 - x0), py = (v) => y1 - (v - mn) / amp * (y1 - y0);
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.setLineDash([6, 10]);
    g.beginPath(); g.moveTo(x0, py(0)); g.lineTo(x1, py(0)); g.stroke(); g.setLineDash([]);
    if (pts.length > 1) {
      const ate = Math.max(1, Math.round((pts.length - 1) * e)), parte = pts.slice(0, ate + 1);
      const traco = x.r >= 0 ? (() => { const d = g.createLinearGradient(x0, 0, x1, 0); d.addColorStop(0, azul); d.addColorStop(1, ciano); return d; })() : perda;
      const area = g.createLinearGradient(0, y0, 0, y1 + 40);
      area.addColorStop(0, x.r >= 0 ? rgba(ciano, .28) : 'rgba(240,70,110,.24)'); area.addColorStop(1, 'rgba(5,10,23,0)');
      g.beginPath(); parte.forEach((v, i) => (i ? g.lineTo(px(i), py(v)) : g.moveTo(px(i), py(v))));
      g.lineTo(px(parte.length - 1), y1 + 40); g.lineTo(x0, y1 + 40); g.closePath(); g.fillStyle = area; g.fill();
      g.strokeStyle = traco; g.lineWidth = 6; g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath(); parte.forEach((v, i) => (i ? g.lineTo(px(i), py(v)) : g.moveTo(px(i), py(v)))); g.stroke();
      const fx = px(parte.length - 1), fy = py(parte[parte.length - 1]), ponta = x.r >= 0 ? ciano : perda;
      g.shadowColor = ponta; g.shadowBlur = 30; g.fillStyle = ponta;
      g.beginPath(); g.arc(fx, fy, 11, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
      g.fillStyle = '#050A17'; g.beginPath(); g.arc(fx, fy, 4.5, 0, Math.PI * 2); g.fill();
    }

    /* Rodapé. */
    g.fillStyle = linha; g.fillRect(80, 1214, L - 160, 2);
    g.font = `500 25px ${F}`; g.textAlign = 'left'; g.fillStyle = tinta; g.fillText('terminal.kunangacourse.com', 80, 1268);
    g.textAlign = 'right'; g.fillStyle = apagado; g.fillText('Números das operações do journal', L - 80, 1268);
  }

  function nomeFicheiro(x, ext) { return `resultado-${x.rotulo.toLowerCase().replace(/\s+/g, '-').normalize('NFD').replace(/[̀-ͯ]/g, '')}.${ext}`; }

  function baixar(blob, nome) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /** Grava SEG segundos do cartão a animar. Devolve um Blob (mp4 onde há, webm nos outros). */
  function gravar(x) {
    const c = document.createElement('canvas'); c.width = L; c.height = A;
    const tipo = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    if (!tipo || !c.captureStream) return Promise.reject(new Error('sem gravação'));
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: tipo, videoBitsPerSecond: 6e6 }), partes = [];
    rec.ondataavailable = (ev) => ev.data.size && partes.push(ev.data);
    return new Promise((ok) => {
      rec.onstop = () => ok(new Blob(partes, { type: tipo.split(';')[0] }));
      const t0 = performance.now();
      desenhar(c, x, 0); rec.start();
      (function passo() {
        const s = (performance.now() - t0) / 1000;
        desenhar(c, x, s / 2.2);
        if (s < SEG) requestAnimationFrame(passo); else rec.stop();
      })();
    });
  }

  /** Abre a janela do cartão. */
  function abrir(lista) {
    lista = lista || st.resultado().lista;
    let periodo = 'semana', x = null;
    ui.modal({
      titulo: 'Partilhar o resultado',
      sub: 'Uma imagem feita com as operações do journal. Escolhe o período.',
      corpo: `<div class="seg cartao-per" role="group" aria-label="Período">${PERIODOS.map(([id, r]) =>
          `<button type="button" data-per="${id}" class="${id === periodo ? 'on' : ''}">${r}</button>`).join('')}</div>
        <canvas class="cartao-tela" width="${L}" height="${A}" role="img" aria-label="Cartão do resultado"></canvas>
        <p class="small cartao-vazio" hidden>Não há operações fechadas neste período.</p>`,
      rodape: `<button class="btn pri" data-png>${u.icon('download')}Descarregar imagem</button>
        <button class="btn" data-partilhar hidden>Partilhar</button>
        <button class="btn ghost" data-video>Gravar vídeo</button>`,
      aoMontar: (m) => {
        const c = m.querySelector('canvas'), vazio = m.querySelector('.cartao-vazio');
        const pintar = () => {
          x = dados(periodo, lista);
          vazio.hidden = !!x.n; c.style.opacity = x.n ? 1 : .35;
          Promise.all([document.fonts ? document.fonts.ready : null, carregarLogo()]).then(() => desenhar(c, x, 1));
        };
        m.querySelector('.cartao-per').addEventListener('click', (ev) => {
          const b = ev.target.closest('[data-per]'); if (!b) return;
          periodo = b.dataset.per;
          u.$$('[data-per]', m).forEach((y) => y.classList.toggle('on', y === b));
          pintar();
        });
        const png = () => new Promise((ok) => c.toBlob(ok, 'image/png'));
        m.querySelector('[data-png]').addEventListener('click', () => png().then((b) => baixar(b, nomeFicheiro(x, 'png'))));
        const bp = m.querySelector('[data-partilhar]');
        if (navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })) {
          bp.hidden = false;
          bp.addEventListener('click', () => png().then((b) => navigator.share({ files: [new File([b], nomeFicheiro(x, 'png'), { type: 'image/png' })] }).catch(() => {})));
        }
        const bv = m.querySelector('[data-video]');
        bv.addEventListener('click', () => {
          bv.disabled = true; bv.textContent = 'A gravar…';
          gravar(x).then((b) => baixar(b, nomeFicheiro(x, b.type.includes('mp4') ? 'mp4' : 'webm')))
            .catch(() => u.toast('Este navegador não grava vídeo. Descarrega a imagem.'))
            .finally(() => { bv.disabled = false; bv.textContent = 'Gravar vídeo'; });
        });
        pintar();
      }
    });
  }

  KA.cartao = { abrir, dados, desenhar };
})(window.KA = window.KA || {});
