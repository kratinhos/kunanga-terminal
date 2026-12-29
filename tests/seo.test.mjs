/* O que os motores de busca leem: endereços canónicos, descrições, sitemap e robots. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGINAS as CONTEUDO } from '../conteudo/gerar.mjs';
import { FERRAMENTAS } from '../conteudo/ferramentas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const SITE = 'https://terminal.kunangacourse.com';
const PAGINAS = { '/conhecer/': 'conhecer/index.html', '/termos/': 'termos/index.html', '/privacidade/': 'privacidade/index.html',
  ...Object.fromEntries(['', 'mt5/', 'mt4/', 'ctrader/', 'ninjatrader/', 'importar-historico/'].map((g) => [`/guias/${g}`, `guias/${g}index.html`])),
  ...Object.fromEntries(Object.keys(CONTEUDO).map((r) => [r, `${r.slice(1)}index.html`])) };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

test('cada página pública tem título, descrição curta e endereço canónico próprio', () => {
  const vistos = new Set();
  for (const [rota, f] of Object.entries(PAGINAS)) {
    const t = ler(f);
    assert.ok(t.includes(`<link rel="canonical" href="${SITE}${rota}">`), f);
    assert.ok(t.includes(`<meta property="og:url" content="${SITE}${rota}">`), f);
    const titulo = /<title>([^<]+)<\/title>/.exec(t)[1];
    const desc = /<meta name="description" content="([^"]+)"/.exec(t)[1];
    assert.ok(titulo.length <= 60, `${f}: título com ${titulo.length}`);
    assert.ok(desc.length <= 160, `${f}: descrição com ${desc.length}`);
    assert.ok(!/name="robots"[^>]*noindex/.test(t), f);
    assert.ok(!vistos.has(titulo) && !vistos.has(desc), f);
    vistos.add(titulo).add(desc);
  }
});

test('a raiz aponta para a apresentação, que é o que um visitante vê', () => {
  const t = ler('index.html');
  assert.ok(t.includes(`<link rel="canonical" href="${SITE}/conhecer/">`));
  assert.ok(!ler('sitemap.xml').includes(`<loc>${SITE}/</loc>`));
});

test('a raiz traz a verificação do Google Search Console', () => {
  assert.match(ler('index.html').split('</head>')[0], /<meta name="google-site-verification" content="[\w-]{43}">/);
});

test('o sitemap tem as páginas públicas, com a data da versão das legais', () => {
  const s = ler('sitemap.xml');
  const locs = [...s.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
  // As calculadoras não têm ficheiro aqui: são entregues por servidor/worker.mjs.
  assert.deepEqual(locs, [...Object.keys(PAGINAS), ...FERRAMENTAS.map((f) => f.rota)].map((r) => SITE + r).sort());
  for (const p of ['termos', 'privacidade']) {
    const [, d, m, a] = /Versão de (\d+) de (\S+) de (\d{4})/.exec(ler(`${p}/index.html`));
    const data = `${a}-${String(MESES.indexOf(m) + 1).padStart(2, '0')}-${d.padStart(2, '0')}`;
    assert.ok(s.includes(`<loc>${SITE}/${p}/</loc><lastmod>${data}</lastmod>`), `${p}: ${data}`);
  }
  assert.match(ler('robots.txt'), new RegExp(`^Sitemap: ${SITE}/sitemap\\.xml$`, 'm'));
});

test('os dados estruturados da apresentação são JSON válido', () => {
  const j = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(ler('conhecer/index.html'))[1]);
  assert.deepEqual(j['@graph'].map((x) => x['@type']), ['Organization', 'WebSite', 'WebApplication']);
});
