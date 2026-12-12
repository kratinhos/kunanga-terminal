/* ==========================================================================
   MOVIMENTO DA APRESENTAÇÃO

   Código próprio, servido pelo próprio site: não vem de nenhum serviço
   externo, por isso não depende do banner de cookies.

   Regras: a página lê-se toda sem este ficheiro; quem pede menos movimento
   ao sistema vê tudo parado; o que anda em ciclo para quando sai do ecrã.
   ========================================================================== */
(function () {
  'use strict';

  var calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SUAVE = 'cubic-bezier(.22, 1, .36, 1)';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var limitar = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var podeVer = 'IntersectionObserver' in window;

  /** Chama `fn(true|false)` quando o elemento entra e sai do ecrã. */
  function aVista(el, fn, opcoes) {
    if (!el) return;
    if (!podeVer) { fn(true); return; }
    new IntersectionObserver(function (es) { fn(es[es.length - 1].isIntersecting); }, opcoes || {}).observe(el);
  }
  /** Uma só vez, quando o elemento aparece. */
  function aoChegar(el, fn) {
    if (!podeVer) { fn(); return; }
    var o = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { o.disconnect(); fn(); }
    }, { rootMargin: '0px 0px -12% 0px' });
    o.observe(el);
  }

  var KTMov = window.KTMov = {
    calmo: calmo,
    entrar: function (el, atraso, px) {
      if (calmo || !el.animate) return;
      el.animate([{ opacity: 0, filter: 'blur(10px)', transform: 'translateY(' + (px || 24) + 'px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }],
        { duration: 800, delay: atraso || 0, easing: SUAVE, fill: 'backwards' });
    },
    aoChegar: aoChegar,
    /** Conta de zero a `alvo`; no fim fica o valor exato. */
    contar: function (el, alvo, escrever, atraso) {
      if (calmo) { el.textContent = escrever(alvo); return; }
      var t0 = performance.now() + (atraso || 0);
      (function passo(t) {
        var f = limitar((t - t0) / 1100, 0, 1);
        el.textContent = escrever(f === 1 ? alvo : Math.round(alvo * (1 - Math.pow(1 - f, 3)) / 100) * 100);
        if (f < 1) requestAnimationFrame(passo);
      })(performance.now());
    }
  };

  /* --- Títulos: cada palavra sai do desfoque -------------------------------- */
  function partir(el) {
    var n = 0;
    [].slice.call(el.childNodes).forEach(function (no) {
      if (no.nodeType === 3) {
        var f = document.createDocumentFragment();
        no.textContent.split(/(\s+)/).forEach(function (p) {
          if (!p) return;
          if (/^\s+$/.test(p)) { f.appendChild(document.createTextNode(' ')); return; }
          var s = document.createElement('span');
          s.className = 'pal'; s.textContent = p; s.style.setProperty('--n', n++);
          f.appendChild(s);
        });
        el.replaceChild(f, no);
      } else { no.classList.add('pal'); no.style.setProperty('--n', n++); }
    });
  }
  function titulos() {
    if (calmo) return;
    $$('h1, .cab h2, .destaque h2, .final h2').forEach(function (h) {
      if (h.id) return;                       // o título dos planos muda com os preços
      partir(h);
      var topo = h.getBoundingClientRect().top;
      h.classList.add('desfocado');
      if (topo < innerHeight) requestAnimationFrame(function () { requestAnimationFrame(function () { h.classList.add('nitido'); }); });
      else aoChegar(h, function () { h.classList.add('nitido'); });
    });
    $$('.surge').forEach(function (el) {
      if (el.matches('h2') || el.querySelector('.desfocado')) return;
      if (el.getBoundingClientRect().top < innerHeight) return;
      var ordem = [].indexOf.call(el.parentElement.children, el);
      el.classList.add('espera');
      aoChegar(el, function () { el.classList.remove('espera'); KTMov.entrar(el, (ordem % 3) * 90); });
    });
  }

  /* --- A frase na moldura, que vai mudando ---------------------------------- */
  function frases() {
    var em = $('[data-frases]');
    if (!em || calmo) return;
    var outras = em.dataset.frases.split('|'), todas = [em.textContent].concat(outras), i = 0;
    em.textContent = '';
    var vivas = todas.map(function (t, k) {
      var s = document.createElement('span');
      s.textContent = t; s.className = 'fr' + (k ? '' : ' on');
      if (k) s.setAttribute('aria-hidden', 'true');
      em.appendChild(s);
      return s;
    });
    em.classList.add('roda');
    var relogio = null;
    aVista(em, function (v) {
      clearInterval(relogio);
      if (v) relogio = setInterval(function () {
        vivas[i].className = 'fr sai';
        i = (i + 1) % vivas.length;
        vivas[i].className = 'fr on';
      }, 3400);
    });
  }

  /* --- As paisagens do topo -------------------------------------------------- */
  function paisagens() {
    var caixa = $('.paisagem'), fotos = $$('.paisagem picture'), botoes = $$('[data-paisagem]'), nome = $('[data-lugar]');
    if (!caixa || !botoes.length) return;
    var i = 0, relogio = null, sozinho = !calmo;
    function carregar(p) {
      $$('[data-srcset]', p).forEach(function (s) { s.srcset = s.dataset.srcset; s.removeAttribute('data-srcset'); });
      var m = $('img', p);
      if (m.dataset.src) { m.src = m.dataset.src; m.removeAttribute('data-src'); }
      return m.decode ? m.decode().catch(function () {}) : Promise.resolve();
    }
    function mostrar(n) {
      i = n;
      carregar(fotos[n]).then(function () {
        if (i !== n) return;
        fotos.forEach(function (f, k) { f.classList.toggle('on', k === n); });
        botoes.forEach(function (b, k) { b.setAttribute('aria-pressed', k === n); });
        nome.textContent = botoes[n].dataset.nome;
      });
    }
    botoes.forEach(function (b, k) { b.addEventListener('click', function () { sozinho = false; clearInterval(relogio); mostrar(k); }); });
    if (calmo) return;
    aVista(caixa, function (v) {
      clearInterval(relogio);
      if (v && sozinho) relogio = setInterval(function () { mostrar((i + 1) % fotos.length); }, 8000);
    });
    // A paisagem acompanha o rato uns píxeis: é isso que deixa ver o vidro a dobrar a imagem.
    if (matchMedia('(hover: hover)').matches) $('.hero').addEventListener('pointermove', function (e) {
      caixa.style.setProperty('--px', ((.5 - e.clientX / innerWidth) * 36).toFixed(1) + 'px');
      caixa.style.setProperty('--py', ((.5 - e.clientY / innerHeight) * 20).toFixed(1) + 'px');
    }, { passive: true });
  }

  /* --- O vidro: junto à borda, a luz dobra-se para dentro --------------------- */
  var vidros = 0;
  /** O mapa de deslocamento de um retângulo de cantos redondos, com a aresta curva. */
  function mapaDoVidro(w, h, raio, aresta) {
    var f = Math.min(1, 700 / w), W = Math.max(2, Math.round(w * f)), H = Math.max(2, Math.round(h * f));
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data;
    for (var j = 0, p = 0; j < H; j++) for (var i = 0; i < W; i++, p += 4) {
      var px = (i + .5) / f - w / 2, py = (j + .5) / f - h / 2;
      var qx = Math.abs(px) - (w / 2 - raio), qy = Math.abs(py) - (h / 2 - raio), nx = 0, ny = 0, dist;
      if (qx > 0 && qy > 0) { var l = Math.hypot(qx, qy) || 1; dist = raio - l; nx = qx / l; ny = qy / l; }
      else if (qx > qy) { dist = raio - qx; nx = 1; } else { dist = raio - qy; ny = 1; }
      var t = limitar(1 - dist / aresta, 0, 1), m = 1 - Math.sqrt(1 - t * t);
      d[p] = 128 - 127 * m * nx * Math.sign(px); d[p + 1] = 128 - 127 * m * ny * Math.sign(py); d[p + 2] = 128; d[p + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return c.toDataURL();
  }
  function vidro() {
    // Só o Chromium aplica um filtro SVG ao que está por trás. Os outros ficam com o desfoque do CSS.
    if (!/Chrome\//.test(navigator.userAgent) || matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
    // Nos telemóveis com pouca memória fica também só o desfoque, que é mais leve.
    if (!matchMedia('(hover: hover)').matches && (navigator.deviceMemory || 8) < 6) return;
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute'; document.body.appendChild(svg);
    $$('.vidro').forEach(function (el) {
      var id = 'vidro-' + (++vidros), antes = '', filtro = document.createElementNS(NS, 'filter');
      filtro.id = id; svg.appendChild(filtro);
      function fazer() {
        var w = el.offsetWidth, h = el.offsetHeight;
        if (!w || !h || antes === w + 'x' + h) return;
        antes = w + 'x' + h;
        var raio = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
        var aresta = Math.min(h / 2, Math.max(16, raio)), forca = Math.min(90, aresta * 2.6);
        [['filterUnits', 'userSpaceOnUse'], ['x', 0], ['y', 0], ['width', w], ['height', h], ['color-interpolation-filters', 'sRGB']]
          .forEach(function (a) { filtro.setAttribute(a[0], a[1]); });
        filtro.innerHTML = '<feGaussianBlur in="SourceGraphic" stdDeviation="' + (el.matches('.nav, .feed') ? 7 : 2) + '" result="b"/>' +
          '<feImage href="' + mapaDoVidro(w, h, raio, aresta) + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none" result="m"/>' +
          '<feDisplacementMap in="b" in2="m" scale="' + forca + '" xChannelSelector="R" yChannelSelector="G"/>';
        el.style.backdropFilter = 'url(#' + id + ') saturate(1.5) brightness(1.06)';
      }
      fazer();
      var espera = 0;
      if ('ResizeObserver' in window) new ResizeObserver(function () { clearTimeout(espera); espera = setTimeout(fazer, 120); }).observe(el);
    });
  }

  /* --- O pano: duas tiras com o padrão da casa, a ondular aos lados ---------- */
  var VERTICE = '#version 300 es\n' +
    'in vec2 a; uniform float t, lado, asp, estreito; out vec2 uv; out vec3 nor; out float fundo;' +
    'const float LARG = .40;' +
    'vec3 pano(vec2 p) {' +
    '  float v = p.y, s = lado * 1.7;' +
    '  float ang = lado * (.35 + .95 * sin(v * 3.3 + t * .34 + s)) + .3 * sin(v * 6.4 - t * .5 + s);' +
    '  float w = LARG * (.86 + .14 * sin(v * 4. + t * .3)) * mix(1., .62, estreito);' +
    '  float cx = lado * (asp * mix(.90, .99, estreito) + .12 * sin(v * 4.4 + t * .4 + s));' +
    '  float cz = .28 * sin(v * 3. + t * .3 + s);' +
    '  float dobra = .045 * sin(p.x * 6.5 + v * 5. + t * .8) + .02 * sin(p.x * 13. - v * 9. + t);' +
    '  vec3 dir = vec3(cos(ang), 0., sin(ang)), n = vec3(-sin(ang), 0., cos(ang));' +
    '  return vec3(cx, mix(1.5, -1.5, v), cz) + dir * p.x * w + n * dobra;' +
    '}' +
    'void main() {' +
    '  vec3 p = pano(a); float e = .01;' +
    '  nor = normalize(cross(pano(a + vec2(e, 0.)) - p, pano(a + vec2(0., e)) - p));' +
    '  uv = vec2(a.x * LARG, a.y * 3.); fundo = p.z;' +
    '  gl_Position = vec4(p.x / asp, p.y, -p.z * .5, 1. - p.z * .28);' +
    '}';
  var FRAGMENTO = '#version 300 es\n' +
    'precision highp float; in vec2 uv; in vec3 nor; in float fundo; uniform float brilho; out vec4 cor;' +
    'float risco(float d, float l, float w) { return 1. - smoothstep(l, l + w, abs(d)); }' +
    'void main() {' +
    '  vec3 n = normalize(nor); if (n.z < 0.) n = -n;' +
    '  vec3 luz = normalize(vec3(-.35, .55, .75));' +
    '  float dif = max(dot(n, luz), 0.), esp = pow(max(dot(reflect(-luz, n), vec3(0., 0., 1.)), 0.), 26.);' +
    '  float orla = pow(1. - abs(n.z), 2.2);' +
    '  vec2 g = uv * 7.5; float w = max(fwidth(g.x), fwidth(g.y)) * 1.5, fila = mod(floor(g.y), 4.); vec2 q = fract(vec2(g.x + .5, g.y)) - .5;' +
    '  float d = abs(q.x) + abs(q.y), m;' +
    '  if (fila == 3.) { float z = abs(fract(g.x * 3.) - .5) - .25; m = max(risco(q.y * 1.4 - z - .14, .035, w * 2.), risco(q.y * 1.4 - z + .14, .035, w * 2.)) * smoothstep(.5, .46, abs(q.y)); }' +
    '  else { m = max(risco(d - .43, .014, w), risco(d - .30, .014, w)); m = max(m, 1. - smoothstep(.13, .13 + w, d)); }' +
    '  vec3 base = mix(vec3(.012, .035, .10), vec3(.039, .30, .80), dif * .72);' +
    '  vec3 c = base + m * mix(vec3(.02, .28, .62), vec3(.004, .84, .97), dif) * .62 + esp * vec3(.35, .75, 1.) * .5 + orla * vec3(.0, .22, .42) * .45;' +
    '  cor = vec4(c * (.78 + fundo * .5) * brilho, 1.);' +
    '}';

  function pano() {
    var tela = $('#pano');
    if (!tela) return;
    var gl = tela.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return;
    var prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]].forEach(function (x) {
      var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(prog, s);
    });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;   // fica o losango desenhado em SVG
    gl.useProgram(prog);

    var NX = 28, NY = 150, pts = [], idx = [], x, y;
    for (y = 0; y <= NY; y++) for (x = 0; x <= NX; x++) pts.push(x / NX * 2 - 1, y / NY);
    for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) { var i = y * (NX + 1) + x; idx.push(i, i + 1, i + NX + 1, i + 1, i + NX + 2, i + NX + 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    var la = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['t', 'lado', 'asp', 'estreito', 'brilho'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    gl.enable(gl.DEPTH_TEST);

    function medir() {
      var dpr = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(tela.clientWidth * dpr), h = Math.round(tela.clientHeight * dpr);
      if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform1f(U.asp, w / h);
      gl.uniform1f(U.estreito, limitar((900 - tela.clientWidth) / 400, 0, 1));
    }
    var corre = false, inicio = performance.now();
    function desenhar(agora) {
      medir();
      var t = calmo ? 4 : 4 + (agora - inicio) / 1000;
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(U.t, t); gl.uniform1f(U.brilho, calmo ? 1 : limitar((t - 4) / 1.4, 0, 1));
      [-1, 1].forEach(function (l) { gl.uniform1f(U.lado, l); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0); });
      if (corre && !calmo) requestAnimationFrame(desenhar);
    }
    document.documentElement.classList.add('com-pano');
    if (calmo) { desenhar(0); addEventListener('resize', function () { desenhar(0); }); return; }
    var visivel = false;
    function decidir() {
      var deve = visivel && !document.hidden;
      if (deve && !corre) { corre = true; requestAnimationFrame(desenhar); }
      corre = deve;
    }
    aVista(tela, function (v) { visivel = v; decidir(); });
    document.addEventListener('visibilitychange', decidir);
  }

  /* --- As plataformas: a escolhida cresce e mostra o que faz ----------------- */
  function plataformas() {
    var itens = $$('.calha li');
    if (!itens.length) return;
    var i = 0, relogio = null, sozinho = !calmo, largo = matchMedia('(min-width: 861px)');
    function abrir(n) {
      i = n;
      itens.forEach(function (li, k) {
        li.classList.toggle('on', k === n);
        $('button', li).setAttribute('aria-expanded', k === n);
        $('.pl-txt', li).inert = k !== n;
      });
    }
    $('.calha').classList.add('viva');
    itens.forEach(function (li, k) {
      var mao = function () { sozinho = false; clearInterval(relogio); abrir(k); };
      $('button', li).addEventListener('click', mao);
      li.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && largo.matches) mao(); });
    });
    abrir(0);
    aVista($('.calha'), function (v) {
      clearInterval(relogio);
      if (v && sozinho && largo.matches) relogio = setInterval(function () { abrir((i + 1) % itens.length); }, 3000);
    }, { threshold: .5 });
  }

  /* --- A cena que se desenha ao rolar --------------------------------------- */
  var aoRolar = [];
  function cena() {
    var sec = $('.dor'), svg = $('.dor .curva');
    if (!sec || !svg || calmo) return;
    var linha = $('.c-real', svg), ponta = $('.c-ponta', svg), frases = $$('article', sec), marcas = $$('[data-x]', svg);
    var lembra = $('.c-lembra', svg), L = linha.getTotalLength(), M = lembra.getTotalLength();
    sec.classList.add('cena');
    linha.style.strokeDasharray = L + ' ' + L;
    aoRolar.push(function () {
      var r = sec.getBoundingClientRect(), curso = r.height - innerHeight;
      if (r.top > innerHeight || r.bottom < 0) return;
      var p = limitar(-r.top / curso * 1.1 + .04, 0, 1), pt = linha.getPointAtLength(L * p);
      linha.style.strokeDashoffset = L * (1 - p);
      lembra.style.clipPath = 'inset(-40px ' + (100 - limitar((pt.x - 90) / 330 * 100, 0, 100)) + '% -40px -10px)';
      ponta.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')');
      marcas.forEach(function (m) { m.classList.toggle('on', pt.x >= +m.dataset.x); });
      var fase = pt.x < 420 ? 0 : pt.x < 800 ? 1 : 2;
      frases.forEach(function (f, k) { f.classList.toggle('on', k === fase); f.classList.toggle('foi', k < fase); });
      // Num ecrã estreito a câmara segue a ponta da linha, para as legendas se lerem.
      var W = innerWidth < 760 ? 470 : 1200;
      svg.setAttribute('viewBox', limitar(pt.x - W * .7, 0, 1200 - W).toFixed(1) + ' 0 ' + W + ' 420');
    });
  }

  /* --- A janela do terminal e as seis partes --------------------------------- */
  function janela() {
    var raiz = $('[data-janela]');
    if (!raiz) return;
    var abas = $$('.j-aba', raiz), figs = $$('.j-palco figure', raiz), fios = $('.j-fios', raiz), palco = $('.j-palco', raiz);
    var i = 0, sozinho = !calmo, relogio = null;
    raiz.classList.add('viva');
    function mostrar(n, foco) {
      var mudou = n !== i; i = n;
      abas.forEach(function (a, k) {
        a.setAttribute('aria-selected', k === n); a.tabIndex = k === n ? 0 : -1;
        a.classList.toggle('conta', k === n && sozinho);
      });
      figs.forEach(function (f, k) { f.classList.toggle('on', k === n); f.inert = k !== n; });
      $$('path', fios).forEach(function (f, k) { f.classList.toggle('on', k === n); });
      if (mudou && innerWidth <= 980) { var c = $('.j-abas', raiz); c.scrollTo({ left: abas[n].offsetLeft - c.clientWidth / 2 + abas[n].offsetWidth / 2, behavior: calmo ? 'auto' : 'smooth' }); }
      if (foco) abas[n].focus();
    }
    function parar() { sozinho = false; clearInterval(relogio); }
    abas.forEach(function (a, k) {
      a.addEventListener('click', function () { parar(); mostrar(k); });
      a.addEventListener('keydown', function (e) {
        var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); parar(); mostrar((k + d + abas.length) % abas.length, true); }
      });
    });
    /** Os fios que ligam cada parte à janela. */
    function ligar() {
      var r = raiz.getBoundingClientRect(), j = palco.getBoundingClientRect();
      fios.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
      fios.innerHTML = innerWidth <= 980 ? '' : abas.map(function (a, k) {
        var b = a.getBoundingClientRect(), esq = b.left < j.left, y = b.top + b.height / 2 - r.top;
        var x1 = (esq ? b.right : b.left) - r.left, x2 = (esq ? j.left : j.right) - r.left;
        var alvo = j.top - r.top + j.height * (.3 + .2 * (k % 3)), m = (x1 + x2) / 2;
        return '<path pathLength="1" d="M' + x1 + ' ' + y + ' C' + m + ' ' + y + ' ' + m + ' ' + alvo + ' ' + x2 + ' ' + alvo + '"/>' +
          '<rect x="' + (x2 - 4) + '" y="' + (alvo - 4) + '" width="8" height="8" transform="rotate(45 ' + x2 + ' ' + alvo + ')"/>';
      }).join('');
      mostrar(i);
    }
    ligar();
    if ('ResizeObserver' in window) new ResizeObserver(ligar).observe(raiz);
    aVista(raiz, function (v) {
      clearInterval(relogio);
      if (v && sozinho) { mostrar(i); relogio = setInterval(function () { mostrar((i + 1) % abas.length); }, 6000); }
    }, { threshold: .4 });
  }

  /* --- O que acompanha o rolar ---------------------------------------------- */
  function rolar() {
    var ecra = $('.hero-img .ecra'), tel = $('.hero-img .tel'), orlas = $$('.orla'), marca = $('.gigante');
    if (!calmo) aoRolar.push(function () {
      var h = innerHeight, r = ecra && ecra.parentElement.getBoundingClientRect();
      if (r && r.top < h && r.bottom > 0) {
        var p = limitar((h - r.top) / (h * .8), 0, 1);
        ecra.style.transform = 'perspective(1600px) rotateX(' + (16 * (1 - p)).toFixed(2) + 'deg) scale(' + (.94 + .06 * p).toFixed(3) + ')';
        if (tel) tel.style.transform = 'translateY(' + ((1 - p) * 90).toFixed(1) + 'px) rotate(' + (6 * (1 - p)).toFixed(2) + 'deg)';
      }
      orlas.forEach(function (o) { var x = (scrollY * .08 % 24).toFixed(1) + 'px 0'; o.style.webkitMaskPosition = x; o.style.maskPosition = x; });
      if (marca) { var m = marca.getBoundingClientRect(); if (m.top < h) marca.style.setProperty('--sobe', (limitar((m.bottom - h) / m.height, 0, 1) * 34).toFixed(1) + '%'); }
    });
    var pedido = false;
    function tudo() { pedido = false; aoRolar.forEach(function (f) { f(); }); }
    function pedir() { if (!pedido) { pedido = true; requestAnimationFrame(tudo); } }
    addEventListener('scroll', pedir, { passive: true }); addEventListener('resize', pedir); addEventListener('load', pedir);
    tudo();
  }

  /** O traço do menu segue a secção que está no ecrã. */
  function menu() {
    var nav = $('.nav .links'), ligas = $$('.nav .links a[href^="#"]');
    if (!nav || !podeVer) return;
    var traco = document.createElement('i'); traco.className = 'traco'; nav.appendChild(traco);
    var ativo = null;
    function por(a) {
      ativo = a; ligas.forEach(function (l) { l.classList.toggle('on', l === a); });
      traco.style.opacity = a ? 1 : 0;
      if (a) { traco.style.width = a.offsetWidth + 'px'; traco.style.transform = 'translateX(' + a.offsetLeft + 'px)'; }
    }
    var vistos = {};
    var o = new IntersectionObserver(function (es) {
      es.forEach(function (e) { vistos[e.target.id] = e.isIntersecting; });
      por(ligas.filter(function (l) { return vistos[l.hash.slice(1)]; })[0] || null);
    }, { rootMargin: '-45% 0px -50% 0px' });
    ligas.forEach(function (l) { var s = document.getElementById(l.hash.slice(1)); if (s) o.observe(s); });
    addEventListener('resize', function () { por(ativo); });
  }

  [frases, titulos, paisagens, vidro, pano, plataformas, cena, janela, rolar, menu].forEach(function (f) {
    try { f(); } catch (e) { console.error(e); }       // uma peça que falhe não leva as outras
  });
})();
