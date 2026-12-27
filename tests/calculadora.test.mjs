/* A calculadora de risco vive noutro repositório. O terminal entrega-a em
   /ferramentas/calculadora-de-risco/ e liga para lá nas páginas e na app. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as modulo from '../servidor/worker.mjs';
import { PAGINAS } from '../conteudo/gerar.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const PASTA = '/ferramentas/calculadora-de-risco/';
const SITE = 'https://terminal.kunangacourse.com';
const ORIGEM = 'https://kunanga-risk-calculator.kukulatech.workers.dev';
const worker = modulo.default;

/** Corre o worker com a rede e os ficheiros do terminal trocados por respostas de teste. */
async function pedir(url, resposta, init) {
  const pedidos = [], antes = globalThis.fetch;
  globalThis.fetch = async (alvo, opc) => { pedidos.push({ url: String(alvo), ...opc }); return resposta(); };
  try {
    const r = await worker.fetch(new Request(url, init), { ASSETS: { fetch: async () => new Response('ficheiro do terminal') } });
    return { r, pedidos };
  } finally { globalThis.fetch = antes; }
}
const pagina = () => new Response('<h1>Calculadora</h1>', { headers: { 'content-type': 'text/html', 'x-robots-tag': 'noindex', etag: '"1"' } });

test('a calculadora sai no endereço do terminal, sem o noindex da origem', async () => {
  const { r, pedidos } = await pedir(`${SITE}${PASTA}`, pagina);
  assert.equal(pedidos[0].url, `${ORIGEM}${PASTA}`);
  assert.equal(await r.text(), '<h1>Calculadora</h1>');
  assert.equal(r.headers.get('x-robots-tag'), null);
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.match(r.headers.get('strict-transport-security'), /max-age=31536000/);
});

test('os cookies e as credenciais do terminal não seguem para a calculadora', async () => {
  const { pedidos } = await pedir(`${SITE}${PASTA}`, pagina, { headers: { cookie: 'sessao=1', authorization: 'Bearer x', 'if-none-match': '"1"' } });
  const h = new Headers(pedidos[0].headers);
  assert.equal(h.get('cookie'), null);
  assert.equal(h.get('authorization'), null);
  assert.equal(h.get('if-none-match'), '"1"');
});

test('sem barra no fim vai para o endereço certo', async () => {
  const { r, pedidos } = await pedir(`${SITE}${PASTA.slice(0, -1)}?a=1`, pagina);
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), `${SITE}${PASTA}?a=1`);
  assert.equal(pedidos.length, 0);
});

test('se a calculadora falhar, a página diz o que aconteceu e não entra no Google', async () => {
  for (const falha of [() => new Response('erro', { status: 503 }), () => { throw new Error('sem rede'); }]) {
    const { r } = await pedir(`${SITE}${PASTA}`, falha);
    assert.equal(r.status, 503);
    assert.equal(r.headers.get('x-robots-tag'), 'noindex');
    assert.match(await r.text(), /calculadora não abriu/i);
  }
  const { r } = await pedir(`${SITE}${PASTA}assets/nada.js`, () => new Response('', { status: 404 }));
  assert.equal(r.status, 404);
});

test('os outros endereços continuam a ser os ficheiros do terminal', async () => {
  for (const rota of ['/', '/dicionario/', '/ferramentas/calculadora-de-risco-velha/']) {
    const { r, pedidos } = await pedir(SITE + rota, pagina);
    assert.equal(await r.text(), 'ficheiro do terminal', rota);
    assert.equal(pedidos.length, 0);
  }
});

test('as páginas públicas levam à calculadora', () => {
  const liga = `href="${PASTA}"`;
  for (const [rota, html] of Object.entries(PAGINAS)) assert.ok(html.includes(liga), rota);
  for (const f of ['guias/index.html', 'guias/mt5/index.html', 'guias/mt4/index.html', 'guias/ctrader/index.html', 'guias/ninjatrader/index.html', 'guias/importar-historico/index.html']) assert.ok(ler(f).includes(liga), f);
  assert.equal(ler('conhecer/index.html').split('href="../ferramentas/calculadora-de-risco/"').length - 1, 2, 'corpo e rodapé da apresentação');
});

test('os termos de risco convidam a fazer a conta', () => {
  for (const s of ['tamanho-da-posicao', 'risco-por-operacao', 'pip', 'stop-loss', 'relacao-risco-retorno', 'perda-diaria-maxima']) assert.match(PAGINAS[`/dicionario/${s}/`], /class="c-ferramenta"/, s);
  assert.doesNotMatch(PAGINAS['/dicionario/sqn/'], /class="c-ferramenta"/);
});

test('a app tem o link no menu, no menu do nome e junto ao tamanho da operação', () => {
  for (const f of ['src/js/app.js', 'src/js/ui/colunas.js', 'src/js/ui/registo-ui.js']) assert.ok(ler(f).includes(PASTA), f);
});

test('o worker só exporta o que a Cloudflare aceita', () => {
  assert.deepEqual(Object.keys(modulo), ['default']);
});

test('a pasta da calculadora passa pelo worker antes dos ficheiros, também ao navegar', () => {
  // Sem isto, a Cloudflare responde às navegações com o 404.html e nunca chama o worker.
  const conf = JSON.parse(ler('wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));
  assert.deepEqual(conf.assets.run_worker_first, [PASTA.slice(0, -1), `${PASTA}*`]);
});
