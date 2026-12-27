/* ==========================================================================
   UTILS — funções puras usadas em todo o terminal.
   Sem dependências. Tudo exposto em KA.u.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = {};

  /* Registo de vistas — criado aqui porque os módulos de vista carregam
     antes de app.js e precisam de um sítio onde se inscrever. */
  KA.views = KA.views || {};

  /* --- DOM --------------------------------------------------------------- */
  u.$  = (sel, root) => (root || document).querySelector(sel);
  u.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /** Escapa texto do utilizador antes de o injetar em HTML. */
  u.esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  /**
   * O endereço de uma imagem, pronto a ir para um atributo src. Só passam
   * imagens em data-URL, blob: e https:. O resto devolve '' e a imagem não
   * aparece. Os dados de um aluno chegam ao ecrã do mentor, por isso nada do
   * que vem dos documentos pode sair das aspas do atributo nem correr código.
   */
  u.src = (v) => {
    const s = typeof v === 'string' ? v.trim() : '';
    const ok = /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(s)
      || /^blob:https?:\/\//i.test(s) || /^https:\/\/[^\s"'<>]+$/i.test(s);
    return ok ? u.esc(s) : '';
  };

  /** Adia a execução enquanto o utilizador continuar a escrever. */
  u.adiar = (fn, ms) => {
    let t = null;
    return function () {
      const args = arguments, alvo = this;
      clearTimeout(t);
      t = setTimeout(() => fn.apply(alvo, args), ms == null ? 180 : ms);
    };
  };

  u.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /**
   * Conta e nome, com o plural certo: `u.plural(1, 'aluno')` → "1 aluno".
   * Uma academia que abre tem um aluno, uma aula individual tem um aluno, um
   * acesso que expira amanhã tem um dia — o singular não é um caso raro. Para
   * os plurais que não se fazem com um `s`, passa-se o segundo nome:
   * `u.plural(n, 'sessão', 'sessões')`.
   */
  u.plural = (n, singular, plural) =>
    `${n} ${Math.abs(n) === 1 ? singular : (plural || singular + 's')}`;

  /* --- Cripto -------------------------------------------------------------
     SHA-256 síncrono, em JavaScript puro. `crypto.subtle.digest` é a via
     nativa, mas é assíncrona e obrigaria a espalhar `async`/`await` pelo
     login, troca de senha e sincronização com a nuvem. Isto serve só para
     não guardar nem transmitir senhas em texto simples — não é, e não
     substitui, autenticação real do lado do servidor (ver core/auth.js). */
  u.sha256Hex = (texto) => {
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a,
        h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;

    const bytes = new TextEncoder().encode(String(texto));
    const bitLen = bytes.length * 8;
    const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(padded.length - 4, bitLen >>> 0);
    view.setUint32(padded.length - 8, Math.floor(bitLen / 4294967296));

    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    const w = new Uint32Array(64);

    for (let off = 0; off < padded.length; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }
    const hex = (n) => (n >>> 0).toString(16).padStart(8, '0');
    return [h0, h1, h2, h3, h4, h5, h6, h7].map(hex).join('');
  };

  /** Sal aleatório curto, para acompanhar o hash da senha. */
  u.gerarSal = (n = 8) => Array.from(crypto.getRandomValues(new Uint8Array(n)))
    .map((b) => b.toString(16).padStart(2, '0')).join('');

  /** N letras legíveis, sem caracteres ambíguos, para códigos de acesso e de
      certificado. Vêm do gerador do sistema, não de Math.random — que é
      previsível para quem vir alguns códigos seguidos. */
  u.letras = (n) => {
    const l = 'ACDEFGHJKLMNPQRTUVWXY349';
    return Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => l[x % l.length]).join('');
  };

  /* --- Números ----------------------------------------------------------- */
  u.fmt = (n, d = 2) => (isFinite(n) ? n : 0).toLocaleString('pt-PT', {
    minimumFractionDigits: d, maximumFractionDigits: d
  });
  u.R   = (n) => (n > 0 ? '+' : '') + u.fmt(n, 2) + 'R';
  /* O símbolo segue a moeda escolhida em Perfil › Aparência; sem ela, dólares. */
  u.usd = (n) => (KA.aparencia ? KA.aparencia.dinheiro(n, u.fmt) : (n < 0 ? '−' : '') + '$' + u.fmt(Math.abs(n || 0), 0));
  u.pct = (n, d = 0) => u.fmt(n, d) + '%';
  u.clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  /**
   * Le um numero escrito a mao. Aqui escreve-se 0,03 com virgula, e um
   * campo `type="number"` devolve string vazia para tudo o que nao seja um
   * numero em ingles - virgula, "e" da notacao cientifica, espacos. O campo
   * ficava com texto a vista e o formulario recusava-se a gravar a queixar-se
   * de que estava vazio. Estes campos passaram a ser de texto e a leitura e
   * feita aqui.
   * @returns {number} NaN se nao houver nada legivel.
   */
  u.num = (v) => {
    if (typeof v === 'number') return v;
    const ESPACOS = [' ', String.fromCharCode(160), String.fromCharCode(8239)];
    let t = String(v == null ? '' : v);
    ESPACOS.forEach((e) => { t = t.split(e).join(''); });
    t = t.split(',').join('.');
    if (t === '') return NaN;
    // Validado a mão: `Number` aceitaria '1e5', '0x10' e 'Infinity', que aqui
    // são sempre engano de escrita e não um resultado.
    for (const c of t) if ('0123456789.+-'.indexOf(c) === -1) return NaN;
    const n = Number(t);
    return Number.isFinite(n) ? n : NaN;
  };

  /* --- Datas ------------------------------------------------------------- */
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  u.iso = (d) => {
    const x = d instanceof Date ? d : new Date(d);
    return new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  };
  u.hoje = () => u.iso(new Date());
  /** Devolve a data ISO de há n dias. */
  u.diasAtras = (n) => u.iso(new Date(Date.now() - n * 864e5));
  /** Diferença em dias inteiros entre duas datas ISO. */
  u.diffDias = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  /** "12 mar" ou "12 mar 24" se for de outro ano. */
  u.dataCurta = (iso) => {
    const d = new Date(iso);
    const ano = d.getFullYear() !== new Date().getFullYear() ? ' ' + String(d.getFullYear()).slice(2) : '';
    return d.getDate() + ' ' + MESES[d.getMonth()] + ano;
  };
  u.dataLonga = (iso) => {
    const d = new Date(iso);
    return d.getDate() + ' de ' + ['janeiro','fevereiro','março','abril','maio','junho','julho',
      'agosto','setembro','outubro','novembro','dezembro'][d.getMonth()] + ' de ' + d.getFullYear();
  };

  /**
   * Conta dias consecutivos até hoje (ou até ontem, para não penalizar
   * quem ainda não registou o dia de hoje).
   * @param {string[]} datas — lista de datas ISO, com ou sem repetições.
   * @param {{fimDeSemanaLivre?: boolean}} [opc] — com `fimDeSemanaLivre`, um sábado
   *   ou domingo sem registo não quebra a sequência (o mercado de forex fecha), mas
   *   um fim de semana com registo conta (o cripto não fecha).
   */
  u.streak = (datas, opc = {}) => {
    const set = new Set(datas);
    if (!set.size) return 0;
    const livre = (iso) => {
      if (!opc.fimDeSemanaLivre) return false;
      const d = new Date(iso + 'T12:00:00').getDay();
      return d === 0 || d === 6;
    };
    let n = 0;
    let cursor = set.has(u.hoje()) ? 0 : 1;   // tolerância de um dia
    // Salta o fim de semana vazio entre hoje e o último dia com registo.
    while (!set.has(u.diasAtras(cursor)) && livre(u.diasAtras(cursor)) && cursor < 3) cursor++;
    if (!set.has(u.diasAtras(cursor))) return 0;
    for (let guarda = 0; guarda < 4000; guarda++) {
      const d = u.diasAtras(cursor);
      if (set.has(d)) n++;
      else if (!livre(d)) break;
      cursor++;
    }
    return n;
  };

  /* --- Coleções ---------------------------------------------------------- */
  u.soma = (arr, f) => arr.reduce((s, x) => s + (f ? f(x) : x), 0);
  u.media = (arr, f) => (arr.length ? u.soma(arr, f) / arr.length : 0);
  u.agrupar = (arr, f) => arr.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});
  /** Chave do grupo com melhor pontuação segundo `pontuar`. */
  u.melhorGrupo = (arr, chave, pontuar) => {
    const g = u.agrupar(arr, chave);
    let melhor = null, max = -Infinity;
    for (const k in g) { const p = pontuar(g[k]); if (p > max) { max = p; melhor = k; } }
    return melhor ? { chave: melhor, valor: max, itens: g[melhor] } : null;
  };

  /* --- Ícones (traço, 24×24, herdam currentColor) ------------------------- */
  const PATHS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    journal:   '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5z"/><path d="M4 17.5h16"/><path d="M9 7h7"/><path d="M9 11h5"/>',
    backtest:  '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/><circle cx="11" cy="10" r="1.4"/>',
    library:   '<path d="M4 3h5l2 3h9v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/>',
    user:      '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
    plus:      '<path d="M12 5v14M5 12h14"/>',
    x:         '<path d="M6 6l12 12M18 6L6 18"/>',
    flame:     '<path d="M12 2s5 5 5 9a5 5 0 0 1-10 0c0-1.6.8-3 1.6-4 .2 1.3 1 2 1.9 2 1.3 0 1.5-1.6 1.5-7z"/><path d="M12 22a6 6 0 0 0 6-6"/>',
    check:     '<path d="M4 12.5l5 5L20 6.5"/>',
    clock:     '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.5l3.5 2"/>',
    target:    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    calendar:  '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    file:      '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h5"/><path d="M9 13h6M9 17h4"/>',
    image:     '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
    trash:     '<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13"/>',
    edit:      '<path d="M4 20h4L20 8l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    download:  '<path d="M12 3v12M7 11l5 5 5-5"/><path d="M4 20h16"/>',
    menu:      '<path d="M4 7h16M4 12h16M4 17h16"/>',
    trend:     '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    mapa:      '<circle cx="6" cy="6" r="2.6"/><circle cx="18" cy="18" r="2.6"/><path d="M8.6 6H15a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h6.4"/>',
    turma:     '<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.3 2.9-5 6.5-5s6.5 1.7 6.5 5"/><path d="M17 4.6a3.4 3.4 0 0 1 0 6.8"/><path d="M18.5 14.6c2 .7 3 2.2 3 4.4"/>',
    nuvem:     '<path d="M7 18a4.5 4.5 0 0 1-.3-9A6 6 0 0 1 18 9.3 3.9 3.9 0 0 1 17.5 18z"/>',
    sol:       '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    lua:       '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    sair:      '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4"/><path d="M6 12h10"/>',
    insight:   '<path d="M9 18h6"/><path d="M10 21.5h4"/><path d="M12 2a6.5 6.5 0 0 1 4 11.6c-.6.5-1 1.2-1 2H9c0-.8-.4-1.5-1-2A6.5 6.5 0 0 1 12 2z"/>',
    empty:     '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M9 15h6"/>',
    carteira:  '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>',
    academia:  '<path d="M3 10l9-5 9 5-9 5-9-5z"/><path d="M7 12.5V17c0 1 2.2 2.5 5 2.5s5-1.5 5-2.5v-4.5"/>',
    cofre:     '<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="12" cy="12" r="3.2"/><path d="M12 8.8V7M12 17v-1.8M15.2 12H17M7 12h1.8M7 19.5v1.5M17 19.5v1.5"/>',
    selo:      '<path d="M12 2.8l2.4 1.8 3-.2.8 2.9 2.5 1.7-1.1 2.8 1.1 2.8-2.5 1.7-.8 2.9-3-.2L12 21.2l-2.4-1.8-3 .2-.8-2.9-2.5-1.7 1.1-2.8L3.3 9.4l2.5-1.7.8-2.9 3 .2z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/>',
    ligar:     '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    /* Daqui para baixo, desenhos do Lucide (licença ISC, https://lucide.dev/license).
       O pathLength deixa a linha desenhar-se por CSS, seja qual for o comprimento. */
    diurno:      '<circle pathLength="1" cx="12" cy="12" r="4"/><path pathLength="1" d="M12 2v2"/><path pathLength="1" d="M12 20v2"/><path pathLength="1" d="m4.93 4.93 1.41 1.41"/><path pathLength="1" d="m17.66 17.66 1.41 1.41"/><path pathLength="1" d="M2 12h2"/><path pathLength="1" d="M20 12h2"/><path pathLength="1" d="m6.34 17.66-1.41 1.41"/><path pathLength="1" d="m19.07 4.93-1.41 1.41"/>',
    raio:        '<path pathLength="1" d="M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z"/>',
    ondas:       '<path pathLength="1" d="M2 12q2.5 2 5 0t5 0 5 0 5 0"/><path pathLength="1" d="M2 19q2.5 2 5 0t5 0 5 0 5 0"/><path pathLength="1" d="M2 5q2.5 2 5 0t5 0 5 0 5 0"/>',
    montanha:    '<path pathLength="1" d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
    ajuda:       '<circle pathLength="1" cx="12" cy="12" r="10"/><path pathLength="1" d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path pathLength="1" d="M12 17h.01"/>',
    trocas:      '<path pathLength="1" d="M8 3 4 7l4 4"/><path pathLength="1" d="M4 7h16"/><path pathLength="1" d="m16 21 4-4-4-4"/><path pathLength="1" d="M20 17H4"/>',
    indice:      '<path pathLength="1" d="M3 3v16a2 2 0 0 0 2 2h16"/><path pathLength="1" d="M7 16c.5-2 1.5-7 4-7 2 0 2 3 4 3 2.5 0 4.5-5 5-7"/>',
    camadas:     '<path pathLength="1" d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path pathLength="1" d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path pathLength="1" d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
    moedas:      '<path pathLength="1" d="M13.744 17.736a6 6 0 1 1-7.48-7.48"/><path pathLength="1" d="M15 6h1v4"/><path pathLength="1" d="m6.134 14.768.866-.5 2 3.464"/><circle pathLength="1" cx="16" cy="8" r="6"/>',
    bitcoin:     '<path pathLength="1" d="M11.767 19.089c4.924.868 6.14-6.025 1.216-6.894m-1.216 6.894L5.86 18.047m5.908 1.042-.347 1.97m1.563-8.864c4.924.869 6.14-6.025 1.215-6.893m-1.215 6.893-3.94-.694m5.155-6.2L8.29 4.26m5.908 1.042.348-1.97M7.48 20.364l3.126-17.727"/>',
    colunas:     '<path pathLength="1" d="M3 3v16a2 2 0 0 0 2 2h16"/><path pathLength="1" d="M18 17V9"/><path pathLength="1" d="M13 17V5"/><path pathLength="1" d="M8 17v-3"/>',
    reticencias: '<circle pathLength="1" cx="12" cy="12" r="1"/><circle pathLength="1" cx="19" cy="12" r="1"/><circle pathLength="1" cx="5" cy="12" r="1"/>',
    bolsa:       '<path pathLength="1" d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path pathLength="1" d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    edificio:    '<path pathLength="1" d="M10 18v-7"/><path pathLength="1" d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"/><path pathLength="1" d="M14 18v-7"/><path pathLength="1" d="M18 18v-7"/><path pathLength="1" d="M3 22h18"/><path pathLength="1" d="M6 18v-7"/>',
    aprovado:    '<path pathLength="1" d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path pathLength="1" d="m9 12 2 2 4-4"/>',
    ensaio:      '<path pathLength="1" d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path pathLength="1" d="M6.453 15h11.094"/><path pathLength="1" d="M8.5 2h7"/>',
    ampulheta:   '<path pathLength="1" d="M5 22h14"/><path pathLength="1" d="M5 2h14"/><path pathLength="1" d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path pathLength="1" d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
    repetir:     '<path pathLength="1" d="m17 2 4 4-4 4"/><path pathLength="1" d="M3 11v-1a4 4 0 0 1 4-4h14"/><path pathLength="1" d="m7 22-4-4 4-4"/><path pathLength="1" d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    trofeu:      '<path pathLength="1" d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path pathLength="1" d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path pathLength="1" d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path pathLength="1" d="M4 22h16"/><path pathLength="1" d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path pathLength="1" d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
    lupa:        '<path pathLength="1" d="m21 21-4.34-4.34"/><circle pathLength="1" cx="11" cy="11" r="8"/>',
    calculadora: '<rect pathLength="1" width="16" height="20" x="4" y="2" rx="2"/><path pathLength="1" d="M8 6h8"/><path pathLength="1" d="M16 14v4"/><path d="M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/>',
    escudo:      '<path pathLength="1" d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path pathLength="1" d="m9 12 2 2 4-4"/>',
    velas:       '<path pathLength="1" d="M9 5v4"/><rect pathLength="1" width="4" height="6" x="7" y="9" rx="1"/><path pathLength="1" d="M9 15v2"/><path pathLength="1" d="M17 3v2"/><rect pathLength="1" width="4" height="8" x="15" y="5" rx="1"/><path pathLength="1" d="M17 13v3"/><path pathLength="1" d="M3 3v16a2 2 0 0 0 2 2h16"/>',
    caderno:     '<path pathLength="1" d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path pathLength="1" d="M2 6h4"/><path pathLength="1" d="M2 10h4"/><path pathLength="1" d="M2 14h4"/><path pathLength="1" d="M2 18h4"/><path pathLength="1" d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>',
    olho:        '<path pathLength="1" d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle pathLength="1" cx="12" cy="12" r="3"/>',
    olhofechado: '<path pathLength="1" d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path pathLength="1" d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path pathLength="1" d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path pathLength="1" d="m2 2 20 20"/>',
    atras:       '<path pathLength="1" d="m15 18-6-6 6-6"/>'
  };
  /**
   * Ícone em SVG.
   * O width/height vai como ATRIBUTO, não como style: assim há sempre um
   * tamanho de segurança (um SVG sem dimensões enche o contentor todo), mas
   * qualquer regra de CSS continua a poder mandar por cima.
   */
  u.icon = (name, size) => `<svg viewBox="0 0 24 24" width="${size || 16}" height="${size || 16}"
      fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"
      aria-hidden="true" focusable="false">${PATHS[name] || ''}</svg>`;

  /* --- Feedback ---------------------------------------------------------- */
  let toastTimer = null;
  u.toast = (msg) => {
    const t = u.$('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 2800);
  };

  /* --- Imagens ----------------------------------------------------------- */
  /**
   * Lê um ficheiro de imagem e devolve um data-URL comprimido,
   * para não encher o armazenamento local com capturas de ecrã grandes.
   */
  u.lerImagem = (file, maxW = 1000) => new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error('Escolhe um ficheiro de imagem.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o ficheiro.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagem inválida.'));
      img.onload = () => {
        const escala = Math.min(1, maxW / img.width);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * escala);
        c.height = Math.round(img.height * escala);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.72));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  KA.u = u;
})(window.KA = window.KA || {});
