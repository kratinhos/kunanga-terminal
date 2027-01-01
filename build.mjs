#!/usr/bin/env node
/*
 * Gera o index.html publicado — um ficheiro único, com CSS, JS e imagens
 * embutidos — a partir das fontes em src/.
 *
 *     node build.mjs           → escreve index.html
 *     node build.mjs --check   → falha se index.html não corresponder às fontes
 *
 * Gera também o sw.js, com a versão carimbada.
 *
 * As fontes em src/ são a fonte de verdade: nunca editar index.html nem sw.js à mão.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(RAIZ, 'src');
const SAIDA = path.join(RAIZ, 'index.html');

const ler = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');

let html = ler('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,
    (m, f) => `<style>\n/* === ${f} === */\n${ler(f)}\n</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g,
    (m, f) => `<script>\n/* === ${f} === */\n${ler(f)}\n</script>`);

for (const img of fs.readdirSync(path.join(SRC, 'assets'))) {
  const uri = 'data:image/png;base64,' + fs.readFileSync(path.join(SRC, 'assets', img)).toString('base64');
  html = html.split(`assets/${img}`).join(uri);
}

/* O service worker leva a versão do index.html: cada publicação muda o
   ficheiro, e o navegador troca a cache velha pela nova sozinho. */
const versao = 'kunanga-' + crypto.createHash('sha256').update(html).digest('hex').slice(0, 12);
const sw = ler('sw.js').replace('__VERSAO__', versao);
const SW = path.join(RAIZ, 'sw.js');

/* ---- Pasta publicada e cabeçalhos de segurança ------------------------------
   Só vai para a internet o que tem de ser público. O resto do repositório
   (fontes, Edge Functions, migrações, testes) fica fora do site.
   A Cloudflare lê os cabeçalhos do ficheiro _headers. */
const GUIAS = ['', 'mt5/', 'mt4/', 'ctrader/', 'ninjatrader/', 'importar-historico/'].map((g) => `guias/${g}index.html`);
const PUBLICO = ['index.html', '404.html', 'robots.txt', 'sitemap.xml', 'sw.js', 'manifest.json', 'consentimento.js', 'avisos-cartao.js', 'legal.css',
  'icones', 'fontes', 'material', 'leitor', 'mt4', 'mt5', 'ctrader', 'ninjatrader', 'privacidade', 'termos', ...GUIAS, 'guias/guias.css', 'conhecer/index.html', 'conhecer/movimento.js', 'conhecer/img', 'dicionario', 'como-trabalhamos', 'ferramentas'];
const SUPABASE = 'https://dbvkbhdsfqelgreuvnbg.supabase.co';

/** Os hashes dos <script> embutidos, para a CSP só deixar correr esses.
    Os dados estruturados (ld+json) não são executados e ficam de fora. */
function hashesScripts(doc) {
  const out = [];
  for (const m of doc.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g)) {
    // O browser lê CRLF como LF antes de calcular o hash: aqui tem de ser igual, senão o script é bloqueado.
    out.push(`'sha256-${crypto.createHash('sha256').update(m[1].replace(/\r\n/g, '\n'), 'utf8').digest('base64')}'`);
  }
  return [...new Set(out)].join(' ');
}

/* A janela do calendário económico no painel (src/js/core/noticias.js). */
const TRADINGVIEW = 'https://www.tradingview-widget.com';
/* Os avisos de prop firms (src/js/core/avisos.js): só dados, o código do cartão é deste site. */
const ALERTAS = 'https://kunanga-alertas.kukulatech.workers.dev';

function csp(doc, extra = {}) {
  return [
    "default-src 'self'",
    `script-src 'self' ${hashesScripts(doc)}${extra.script ? ' ' + extra.script : ''}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    'img-src \'self\' data: blob: https:',
    `connect-src 'self' ${SUPABASE}${extra.connect ? ' ' + extra.connect : ''}`,
    ...(extra.frame ? [`frame-src ${extra.frame}`] : []),
    "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'",
    "form-action 'self'", "frame-ancestors 'none'", 'upgrade-insecure-requests'
  ].join('; ');
}

function cabecalhos(app) {
  const ler2 = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8').replace(/\r\n/g, '\n');
  const landing = ler2('conhecer/index.html');
  const legal = csp(ler2('privacidade/index.html') + ler2('termos/index.html'));
  const bloco = (rota, linhas) => `${rota}\n${linhas.map((l) => '  ' + l).join('\n')}\n`;
  return [
    '# Gerado por build.mjs. Não editar à mão.',
    bloco('/*', [
      'X-Content-Type-Options: nosniff',
      'Referrer-Policy: strict-origin-when-cross-origin',
      'X-Frame-Options: DENY',
      'Strict-Transport-Security: max-age=31536000; includeSubDomains',
      'Cross-Origin-Opener-Policy: same-origin',
      'Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
    ]),
    bloco('/', [`Content-Security-Policy: ${csp(app, { frame: TRADINGVIEW, connect: ALERTAS })}`]),
    bloco('/index.html', [`Content-Security-Policy: ${csp(app, { frame: TRADINGVIEW, connect: ALERTAS })}`]),
    bloco('/conhecer/', [`Content-Security-Policy: ${csp(landing)}`]),
    bloco('/conhecer/index.html', [`Content-Security-Policy: ${csp(landing)}`]),
    bloco('/privacidade/', [`Content-Security-Policy: ${legal}`]),
    bloco('/termos/', [`Content-Security-Policy: ${legal}`]),
    bloco('/guias/*', [`Content-Security-Policy: ${legal}`]),
    bloco('/dicionario/*', [`Content-Security-Policy: ${legal}`]),
    bloco('/como-trabalhamos/*', [`Content-Security-Policy: ${legal}`]),
    bloco('/ferramentas/', [`Content-Security-Policy: ${legal}`]),
    bloco('/conhecer/img/*', ['Cache-Control: public, max-age=86400']),
    bloco('/fontes/*', ['Cache-Control: public, max-age=2592000']),
    bloco('/material/*', ['Cache-Control: public, max-age=86400']),
    // A versão do PDF.js vai no nome do ficheiro.
    bloco('/leitor/*', ['Cache-Control: public, max-age=31536000, immutable']),
    bloco('/sw.js', ['Cache-Control: no-cache']),
    bloco('/mt4/*', ['Content-Disposition: attachment']),
    bloco('/mt5/*', ['Content-Disposition: attachment']),
    bloco('/ctrader/*', ['Content-Disposition: attachment']),
    bloco('/ninjatrader/*', ['Content-Disposition: attachment'])
  ].join('\n');
}

/**
 * Na versão publicada, os scripts do terminal (src/js) saem para um único
 * ficheiro app-<hash>.js. Assim a CSP autoriza 'self' em vez de 54 hashes,
 * e cabe no limite de 2000 caracteres por linha do _headers da Cloudflare.
 */
function separarScripts(app) {
  const partes = [];
  const MARCA = /<script>\n\/\* === (js\/[^ ]+) === \*\/\n([\s\S]*?)\n<\/script>\s*/g;
  let primeiro = true;
  const html = app.replace(MARCA, (m, f, codigo) => {
    partes.push(`/* === ${f} === */\n${codigo}\n;`);
    if (!primeiro) return '';
    primeiro = false;
    return '<script src=\"/__APP__\"></script>\n';
  });
  const js = partes.join('\n');
  const nome = 'app-' + crypto.createHash('sha256').update(js).digest('hex').slice(0, 12) + '.js';
  return { html: html.replace('__APP__', nome), js, nome };
}

function publicar(app, swTexto) {
  const destino = path.join(RAIZ, 'publicar');
  fs.rmSync(destino, { recursive: true, force: true });
  for (const rel of PUBLICO) {
    fs.cpSync(path.join(RAIZ, rel), path.join(destino, rel), { recursive: true });
  }
  const sep = separarScripts(app);
  fs.writeFileSync(path.join(destino, 'index.html'), sep.html);
  fs.writeFileSync(path.join(destino, sep.nome), sep.js);
  // O service worker guarda também o ficheiro dos scripts, para o terminal abrir sem rede.
  fs.writeFileSync(path.join(destino, 'sw.js'), swTexto.replace("'./index.html',", `'./index.html', './${sep.nome}',`));
  fs.writeFileSync(path.join(destino, '_headers'), cabecalhos(sep.html));
  // No Pages, só as calculadoras passam pelo worker; o índice é um ficheiro. No Worker, estes dois ficam de fora.
  fs.copyFileSync(path.join(RAIZ, 'servidor/worker.mjs'), path.join(destino, '_worker.js'));
  fs.writeFileSync(path.join(destino, '_routes.json'), JSON.stringify({ version: 1, include: ['/ferramentas/*'], exclude: ['/ferramentas/'] }));
  fs.writeFileSync(path.join(destino, '.assetsignore'), '_worker.js\n_routes.json\n');
}

if (process.argv.includes('--check')) {
  const lido = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
  if (lido(SAIDA) !== html || lido(SW) !== sw) {
    console.error('index.html ou sw.js não correspondem a src/ — corre: node build.mjs');
    process.exit(1);
  }
  console.log('index.html e sw.js estão atualizados');
} else {
  fs.writeFileSync(SAIDA, html);
  fs.writeFileSync(SW, sw);
  publicar(html, sw);
  console.log(`index.html — ${Math.round(fs.statSync(SAIDA).size / 1024)} KB · sw.js ${versao}`);
}
