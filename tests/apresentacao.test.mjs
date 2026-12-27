/* A apresentação, os guias públicos, a ficha do registo e as contagens do painel. */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar, NUCLEO } from './carregar.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\r\n/g, '\n');
const PLATS = { mt5: 'MT5', mt4: 'MT4', ctrader: 'cTrader', ninjatrader: 'NinjaTrader' };

test('nenhuma página carrega código do cdnjs', () => {
  for (const f of ['conhecer/index.html', 'consentimento.js', 'privacidade/index.html', 'build.mjs']) assert.ok(!/cdnjs|gsap/i.test(ler(f)), f);
});

test('a apresentação aponta para a versão atual do movimento.js', () => {
  const v = crypto.createHash('sha256').update(ler('conhecer/movimento.js')).digest('hex').slice(0, 8);
  assert.ok(ler('conhecer/index.html').includes(`src="movimento.js?${v}"`));
});

test('as imagens e as ligações internas das páginas públicas existem', () => {
  const paginas = ['conhecer', 'guias', 'guias/importar-historico', ...Object.keys(PLATS).map((p) => `guias/${p}`)];
  for (const p of paginas) {
    for (const [, alvo] of ler(`${p}/index.html`).replace(/<script>[\s\S]*?<\/script>/g, '').matchAll(/(?:src|href)="([^"#?:]+)(?:[#?][^"]*)?"/g)) {
      // Entregue por servidor/worker.mjs (tests/calculadora.test.mjs), sem ficheiro nesta pasta.
      if (alvo.endsWith('/ferramentas/calculadora-de-risco/')) continue;
      const f = path.join(RAIZ, alvo.startsWith('/') ? alvo : `${p}/${alvo}`);
      assert.ok(fs.existsSync(f.endsWith(path.sep) ? f + 'index.html' : f), `${p}: ${alvo}`);
    }
  }
});

test('a fotografia da serra existe e tem o crédito no rodapé', () => {
  const html = ler('conhecer/index.html');
  for (const f of ['serra']) {
    for (const v of ['', '-tel']) {
      assert.ok(fs.existsSync(path.join(RAIZ, `conhecer/img/paisagens/${f}${v}.webp`)), f + v);
      assert.ok(html.includes(`img/paisagens/${f}${v}.webp`), f + v);
    }
  }
  assert.match(html, /Erik Cleves Kristensen[\s\S]{0,120}CC BY 2\.0/);
});

test('cada guia público tem os mesmos passos que a página Ligar conta', () => {
  const KA = carregar(NUCLEO.slice(0, 5).concat('js/core/sessao.js'));
  KA.ui = {}; KA.views = {};
  new Function('window', ler('src/js/views/ligar.js'))({ KA });
  for (const [rota, p] of Object.entries(PLATS)) {
    const html = ler(`guias/${rota}/index.html`), passos = KA.views.ligar.plataformas[p].passos();
    assert.equal((html.match(/id="passo-/g) || []).length, passos.length + 1, p);
    for (const s of passos) assert.ok(html.includes(s.texto) && html.includes(s.ilu), `${p}: ${s.titulo} (corre node guias/gerar.mjs)`);
  }
});

const ui = () => { const KA = carregar(NUCLEO); KA.ui = {}; KA.login = {}; return KA; };

test('a ficha guarda só o que foi respondido e respeita o máximo de escolhas', () => {
  const KA = ui();
  new Function('window', ler('src/js/ui/ficha.js'))({ KA });
  const f = KA.ficha, um = f.PERGUNTAS.find((p) => !p.varias), varias = f.PERGUNTAS.find((p) => p.varias === 3);
  assert.equal(f.escolher(um, '', 'A'), 'A');
  assert.equal(f.escolher(um, 'A', 'A'), '');
  assert.deepEqual(f.escolher(varias, ['a', 'b', 'c'], 'd'), ['b', 'c', 'd']);
  assert.equal(f.respostas({ nome: 'x', email: 'x', mercados: [] }), null);
  assert.deepEqual({ ...f.respostas({ estilo: 'Swing', nome: 'x' }) }, { estilo: 'Swing' });
});

test('a contagem do painel lê um número e recusa textos com dois', () => {
  const KA = ui();
  new Function('window', 'matchMedia', ler('src/js/ui/movimento.js'))({ KA }, () => ({ matches: false }));
  const m = KA.movimento;
  assert.deepEqual({ ...m.ler('+85,09R') }, { antes: '+', valor: 85.09, casas: 2, depois: 'R' });
  assert.equal(m.ler('1 250 Kz').valor, 1250);
  assert.equal(m.ler('1,3 / 1,1'), null);
  assert.equal(m.ler('No pico'), null);
});

test('a contagem parte do valor antigo e sabe ler o sinal e o zero', () => {
  const KA = ui();
  new Function('window', 'matchMedia', ler('src/js/ui/movimento.js'))({ KA }, () => ({ matches: false }));
  const m = KA.movimento;
  assert.equal(m.valor('+85,09R'), 85.09);
  assert.equal(m.valor('−1,50R'), -1.5);
  assert.equal(m.valor('0,00R'), 0);
  assert.equal(m.valor('0%'), 0);
  assert.equal(m.valor('No pico'), null);
});
