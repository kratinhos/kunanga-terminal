/* ==========================================================================
   ASSINATURA — a assinatura do mentor, para os certificados saírem assinados.

   O mentor desenha a assinatura com o rato ou o dedo, ou carrega uma
   fotografia dela em papel. Nos dois casos o resultado é o mesmo: uma imagem
   PNG com fundo transparente, a tinta azul-escura, recortada à volta do
   traço. Fica guardada na ficha do mentor e é copiada para cada certificado
   no momento em que ele é emitido — por isso o certificado chega ao aluno já
   assinado, e uma assinatura nova não altera os certificados antigos.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const TINTA = [11, 31, 92];          // #0B1F5C — azul de caneta
  const LARG = 900, ALT = 300;          // área de desenho, em píxeis do canvas

  /** Recorta o canvas à volta do traço e devolve um PNG, ou null se estiver vazio. */
  function recortar(cv) {
    const ctx = cv.getContext('2d');
    const { data, width, height } = ctx.getImageData(0, 0, cv.width, cv.height);
    let x0 = width, y0 = height, x1 = -1, y1 = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 12) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    const m = 8;
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m);
    x1 = Math.min(width - 1, x1 + m); y1 = Math.min(height - 1, y1 + m);
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    // Limita o tamanho: a assinatura viaja dentro de cada certificado.
    const esc = Math.min(1, 600 / w, 200 / h);
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(w * esc));
    out.height = Math.max(1, Math.round(h * esc));
    out.getContext('2d').drawImage(cv, x0, y0, w, h, 0, 0, out.width, out.height);
    /* WebP com transparência fica com um terço do tamanho do PNG, e a
       assinatura viaja dentro de cada certificado. Onde o navegador não
       sabe gravar WebP (Safari), devolve PNG e fica PNG. */
    const webp = out.toDataURL('image/webp', .92);
    return webp.indexOf('data:image/webp') === 0 ? webp : out.toDataURL('image/png');
  }

  /**
   * Uma fotografia de uma assinatura em papel passa a tinta sobre
   * transparente. Uma fotografia real nunca é só papel branco: a luz cai
   * desigual, há sombra da mão, às vezes entra a mesa ao lado, e o papel tem
   * pontos. Por isso:
   *
   *  1. o fundo mede-se por zonas (o papel claro de cada bloco), não pela foto
   *     inteira — assim uma sombra ou um canto escuro não passam a tinta;
   *  2. só é tinta o que é bem mais escuro do que o papel à volta — e só onde
   *     há papel: a mesa preta é escura, mas não tem papel claro por perto;
   *  3. os pontos soltos (pó, marcas) desaparecem: só ficam os traços com
   *     tamanho de letra.
   *
   * Recebe a imagem e devolve um canvas recortado à volta da assinatura, ou
   * null se não encontrar nada.
   */
  function limparFoto(img) {
    const max = 1800;
    const esc = Math.min(1, max / Math.max(img.width, img.height));
    const W = Math.round(img.width * esc), H = Math.round(img.height * esc);
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    const dados = ctx.getImageData(0, 0, W, H);
    const d = dados.data;

    const lum = new Float32Array(W * H);
    for (let i = 0, p = 0; p < lum.length; i += 4, p++) lum[p] = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114;

    // 1. Fundo por blocos: o 85.º percentil de cada bloco é o papel dele.
    const B = Math.max(24, Math.round(Math.max(W, H) / 40));
    const bw = Math.ceil(W / B), bh = Math.ceil(H / B);
    const fundo = new Float32Array(bw * bh);
    for (let by = 0; by < bh; by++) {
      for (let bx = 0; bx < bw; bx++) {
        const amostra = [];
        for (let y = by * B; y < Math.min(H, (by + 1) * B); y += 2)
          for (let x = bx * B; x < Math.min(W, (bx + 1) * B); x += 2) amostra.push(lum[y * W + x]);
        amostra.sort((a, b) => a - b);
        fundo[by * bw + bx] = amostra[Math.floor(amostra.length * .85)] || 0;
      }
    }
    // Um bloco cheio de tinta não tem papel à vista: herda o papel dos vizinhos.
    const fundoSuave = new Float32Array(fundo.length);
    for (let by = 0; by < bh; by++) {
      for (let bx = 0; bx < bw; bx++) {
        let m = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x = bx + dx, y = by + dy;
          if (x >= 0 && y >= 0 && x < bw && y < bh) m = Math.max(m, fundo[y * bw + x]);
        }
        fundoSuave[by * bw + bx] = m;
      }
    }
    const papelEm = (x, y) => {
      // Interpolação bilinear entre os centros dos blocos.
      const fx = u.clamp(x / B - .5, 0, bw - 1), fy = u.clamp(y / B - .5, 0, bh - 1);
      const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(bw - 1, x0 + 1), y1 = Math.min(bh - 1, y0 + 1);
      const tx = fx - x0, ty = fy - y0;
      const a = fundoSuave[y0 * bw + x0] * (1 - tx) + fundoSuave[y0 * bw + x1] * tx;
      const b = fundoSuave[y1 * bw + x0] * (1 - tx) + fundoSuave[y1 * bw + x1] * tx;
      return a * (1 - ty) + b * ty;
    };

    // 2. Tinta: bem mais escura do que o papel daquela zona, e só onde há papel.
    const alfa = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const p = y * W + x;
        const papel = papelEm(x, y);
        if (papel < 120) continue;                       // não é papel: mesa, sombra funda
        if (lum[p] < 32) continue;                       // preto puro é a mesa, não caneta
        const dif = papel - lum[p];
        alfa[p] = u.clamp((dif - papel * .14) / (papel * .22), 0, 1);
      }
    }

    // 3. Fora com os pontos soltos: componentes ligados com pouca área.
    const marca = new Int32Array(W * H);
    const pilha = [];
    let rot = 0, maior = 0;
    const areas = [0];
    /* Um traço que toca a borda da fotografia não é a assinatura: é a
       beira do papel contra a mesa, ou uma sombra a entrar no enquadramento.
       Sai antes de se medir o maior traço — senão era ele o "maior" e as
       letras verdadeiras passavam por pó. */
    const margem = Math.max(3, Math.round(Math.min(W, H) * .01));
    for (let p = 0; p < alfa.length; p++) {
      if (alfa[p] < .25 || marca[p]) continue;
      rot++; let area = 0, borda = false; pilha.push(p); marca[p] = rot;
      while (pilha.length) {
        const q = pilha.pop(); area++;
        const qx = q % W, qy = (q - qx) / W;
        if (qx < margem || qy < margem || qx >= W - margem || qy >= H - margem) borda = true;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = qx + dx, ny = qy + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const n = ny * W + nx;
          if (!marca[n] && alfa[n] >= .25) { marca[n] = rot; pilha.push(n); }
        }
      }
      if (borda) area = 0;
      areas.push(area); maior = Math.max(maior, area);
    }
    if (!maior) return null;
    const minimo = Math.max(25, maior * .01);

    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let p = 0, i = 0; p < alfa.length; p++, i += 4) {
      // O halo suave à volta do traço fica, se encostar a um traço que conta.
      const r = marca[p];
      const fica = r ? areas[r] >= minimo : alfa[p] > 0 && vizinhoBom(p);
      const a = fica ? alfa[p] : 0;
      d[i] = TINTA[0]; d[i + 1] = TINTA[1]; d[i + 2] = TINTA[2]; d[i + 3] = Math.round(a * 255);
      if (a > .05) {
        const x = p % W, y = (p - x) / W;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    function vizinhoBom(p) {
      const px = p % W, py = (p - px) / W;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const nx = px + dx, ny = py + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const r = marca[ny * W + nx];
        if (r && areas[r] >= minimo) return true;
      }
      return false;
    }
    if (x1 < 0) return null;
    ctx.putImageData(dados, 0, 0);

    const m = 6;
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W - 1, x1 + m); y1 = Math.min(H - 1, y1 + m);
    const out = document.createElement('canvas');
    out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }

  const assinatura = {
    /** A assinatura guardada do mentor (data URL) ou null. */
    atual() { return (KA.state.root.mentor || {}).assinatura || null; },

    guardar(png) {
      const m = KA.state.root.mentor = KA.state.root.mentor || {};
      m.assinatura = png || null;
      m.assinaturaEm = new Date().toISOString();
      /* Os certificados já emitidos sem assinatura passam a tê-la: foram
         emitidos por este mentor, e era isso que faltava ao papel. Os que já
         tinham uma ficam como estavam. */
      if (png) {
        (KA.state.root.alunos || []).forEach((a) => (a.certificados || []).forEach((c) => {
          if (!c.assinatura) { c.assinatura = png; c.emitidoPor = c.emitidoPor || m.nome; }
        }));
      }
      KA.state.guardarJa();

      /* Sobe já para a nuvem: no computador seguinte em que o mentor entrar,
         a assinatura está lá. Sem rede, sobe na sincronização seguinte. */
      if (KA.nuvem && KA.nuvem.ativa()) {
        KA.nuvem.guardarAssinatura().catch(() =>
          u.toast('A assinatura ficou guardada aqui. Sobe para a nuvem na próxima sincronização.'));
      }
    },

    /** Miniatura para mostrar nos formulários. */
    previa() {
      const a = this.atual();
      return a
        ? `<div class="ass-previa"><img src="${u.src(a)}" alt="Assinatura do mentor"></div>`
        : `<div class="ass-previa vazia"><span class="small">Ainda sem assinatura. Os certificados saem com a linha em branco.</span></div>`;
    },

    /**
     * Janela para desenhar ou carregar a assinatura.
     * @param {Function} [depois] — chamado depois de guardar.
     */
    editar(depois) {
      KA.ui.modal({
        titulo: 'Assinatura do mentor',
        sub: 'Vai impressa em todos os certificados que emitires.',
        corpo: `
          <div class="seg mb-3" role="tablist">
            <button type="button" class="on" data-modo="desenhar">Desenhar</button>
            <button type="button" data-modo="carregar">Carregar fotografia</button>
          </div>
          <div class="ass-pad">
            <canvas width="${LARG}" height="${ALT}" aria-label="Área para assinar"></canvas>
            <span class="ass-guia" aria-hidden="true"></span>
            <span class="ass-dica small">Assina aqui com o rato ou o dedo</span>
          </div>
          <div class="row mt-3">
            <button type="button" class="btn sm ghost" data-limpar>Limpar</button>
            <label class="btn sm ghost" data-ficheiro hidden>
              Escolher imagem<input type="file" accept="image/*" hidden>
            </label>
            <span class="small push" data-estado></span>
          </div>
          <p class="small mt-3" data-ajuda>Assina devagar, como no papel. O fundo fica transparente e a tinta azul-escura.</p>`,
        rodape: `<button class="btn pri" data-guardar>${u.icon('check')}Guardar assinatura</button>
                 ${this.atual() ? '<button class="btn ghost" data-remover>Remover</button>' : ''}
                 <button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => {
          const cv = m.querySelector('canvas');
          const ctx = cv.getContext('2d');
          const dica = m.querySelector('.ass-dica');
          const ajuda = m.querySelector('[data-ajuda]');
          let riscou = false;

          const estilo = () => {
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.strokeStyle = `rgb(${TINTA.join(',')})`;
          };
          const limpar = () => { ctx.clearRect(0, 0, cv.width, cv.height); riscou = false; dica.hidden = false; };
          estilo();

          /* Traço com espessura que varia com a velocidade — o que distingue
             uma assinatura de uma linha desenhada com uma ferramenta. */
          let ult = null, larg = 4;
          const ponto = (e) => {
            const r = cv.getBoundingClientRect();
            return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height, t: e.timeStamp };
          };
          cv.addEventListener('pointerdown', (e) => {
            cv.setPointerCapture(e.pointerId);
            ult = ponto(e); riscou = true; dica.hidden = true;
            ctx.beginPath(); ctx.arc(ult.x, ult.y, 2, 0, Math.PI * 2);
            ctx.fillStyle = ctx.strokeStyle; ctx.fill();
          });
          cv.addEventListener('pointermove', (e) => {
            if (!ult) return;
            const p = ponto(e);
            const dist = Math.hypot(p.x - ult.x, p.y - ult.y);
            const vel = dist / Math.max(1, p.t - ult.t);
            larg = larg * .7 + u.clamp(6.5 - vel * 2.2, 2, 6.5) * .3;
            ctx.lineWidth = larg;
            ctx.beginPath(); ctx.moveTo(ult.x, ult.y);
            const mx = (ult.x + p.x) / 2, my = (ult.y + p.y) / 2;
            ctx.quadraticCurveTo(ult.x, ult.y, mx, my); ctx.lineTo(p.x, p.y); ctx.stroke();
            ult = p;
          });
          const parar = () => { ult = null; };
          cv.addEventListener('pointerup', parar);
          cv.addEventListener('pointercancel', parar);

          m.querySelector('[data-limpar]').addEventListener('click', limpar);

          // Alternar entre desenhar e carregar.
          const ficheiro = m.querySelector('[data-ficheiro]');
          m.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => {
            m.querySelectorAll('[data-modo]').forEach((x) => x.classList.toggle('on', x === b));
            const carregar = b.dataset.modo === 'carregar';
            ficheiro.hidden = !carregar;
            ajuda.textContent = carregar
              ? 'Assina numa folha branca, fotografa de perto e com boa luz. O papel desaparece e fica só a tinta.'
              : 'Assina devagar, como no papel. O fundo fica transparente e a tinta azul-escura.';
            if (carregar) ficheiro.querySelector('input').click();
          }));

          ficheiro.querySelector('input').addEventListener('change', (e) => {
            const f = e.target.files && e.target.files[0];
            if (!f) return;
            const img = new Image();
            img.onload = () => {
              limpar();
              /* A limpeza corre na fotografia inteira, à resolução dela; só
                 a assinatura já recortada é encaixada na área de desenho. */
              const so = limparFoto(img);
              URL.revokeObjectURL(img.src);
              const estado = m.querySelector('[data-estado]');
              if (!so) { estado.textContent = 'Não encontrei a assinatura. Tenta com mais luz e mais perto.'; return; }
              const esc = Math.min((cv.width * .92) / so.width, (cv.height * .8) / so.height);
              const w = so.width * esc, h = so.height * esc;
              ctx.drawImage(so, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
              estilo();
              riscou = true; dica.hidden = true;
              estado.textContent = 'Fotografia limpa. Confirma e guarda.';
            };
            img.src = URL.createObjectURL(f);
          });

          m.querySelector('[data-guardar]').addEventListener('click', () => {
            const png = riscou ? recortar(cv) : null;
            if (!png) { m.querySelector('[data-estado]').textContent = 'Assina primeiro na área acima.'; return; }
            this.guardar(png);
            KA.ui.fechar();
            u.toast('Assinatura guardada. Os certificados passam a sair assinados.');
            if (depois) depois();
          });
          const rem = m.querySelector('[data-remover]');
          if (rem) rem.addEventListener('click', () => {
            this.guardar(null);
            KA.ui.fechar();
            u.toast('Assinatura removida.');
            if (depois) depois();
          });
        }
      });
    }
  };

  KA.assinatura = assinatura;
})(window.KA = window.KA || {});
