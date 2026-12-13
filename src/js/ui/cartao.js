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

  /** Desenha o cartão. `k` vai de 0 a 1 e faz os números contar no vídeo. */
  function desenhar(c, x, k) {
    const g = c.getContext('2d'), F = 'Instrument Sans, system-ui, sans-serif';
    const fundo = '#0B0E14', tinta = '#F2F4F8', apagado = '#8A93A6', marca = cor('--brand-lt', '#3D9BFF');
    const tom = x.r > 0 ? cor('--win', '#1FCB8B') : x.r < 0 ? cor('--loss', '#F0466E') : tinta;
    const e = 1 - Math.pow(1 - Math.min(1, k), 3);

    g.fillStyle = fundo; g.fillRect(0, 0, L, A);
    const luz = g.createRadialGradient(L * .5, A * .38, 40, L * .5, A * .38, 760);
    luz.addColorStop(0, x.r >= 0 ? 'rgba(31,203,139,.16)' : 'rgba(240,70,110,.16)'); luz.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = luz; g.fillRect(0, 0, L, A);

    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = tinta; g.font = `600 40px ${F}`; g.fillText(KA.marca ? KA.marca.nome() : 'Kunanga Academy', 80, 130);
    g.fillStyle = marca; g.font = `600 26px ${F}`; g.fillText('KUNANGA TERMINAL', 80, 172);

    const nome = String((st.db.perfil || {}).nome || '').trim();
    g.fillStyle = apagado; g.font = `500 34px ${F}`;
    g.fillText(nome && !/^(Estudante|Trader)$/.test(nome) ? nome : 'O meu resultado', 80, 330);
    g.fillStyle = tinta; g.font = `600 52px ${F}`; g.fillText(x.rotulo, 80, 396);
    g.fillStyle = apagado; g.font = `400 30px ${F}`; g.fillText(x.quando, 80, 444);

    g.textAlign = 'center'; g.fillStyle = tom; g.font = `700 210px ${F}`;
    g.fillText(fmt(x.r * e, 2) + 'R', L / 2, 690);

    const col = [[`${Math.round(x.acerto * e)}%`, 'acerto'], [String(Math.round(x.n * e)), x.n === 1 ? 'operação' : 'operações'],
      [x.fator == null ? '—' : (x.fator * e).toFixed(2).replace('.', ','), 'fator de lucro']];
    col.forEach(([v, r], i) => {
      const cx = L / 6 + i * L / 3;
      g.fillStyle = tinta; g.font = `600 64px ${F}`; g.fillText(v, cx, 830);
      g.fillStyle = apagado; g.font = `400 28px ${F}`; g.fillText(r, cx, 874);
    });

    /* A curva desenha-se da esquerda para a direita à medida que k sobe. */
    const pts = x.curva, x0 = 80, x1 = L - 80, y0 = 960, y1 = 1170;
    const mn = Math.min(0, ...pts), mx = Math.max(0, ...pts), amp = (mx - mn) || 1;
    const px = (i) => x0 + (pts.length > 1 ? i / (pts.length - 1) : 0) * (x1 - x0), py = (v) => y1 - (v - mn) / amp * (y1 - y0);
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.setLineDash([6, 10]);
    g.beginPath(); g.moveTo(x0, py(0)); g.lineTo(x1, py(0)); g.stroke(); g.setLineDash([]);
    if (pts.length > 1) {
      const ate = Math.max(1, Math.round((pts.length - 1) * e));
      g.strokeStyle = tom; g.lineWidth = 6; g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath(); pts.slice(0, ate + 1).forEach((v, i) => (i ? g.lineTo(px(i), py(v)) : g.moveTo(px(i), py(v)))); g.stroke();
    }

    g.textAlign = 'center'; g.fillStyle = apagado; g.font = `400 26px ${F}`;
    g.fillText('Números das operações registadas no journal · terminal.kunangacourse.com', L / 2, 1270);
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
          (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => desenhar(c, x, 1));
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
