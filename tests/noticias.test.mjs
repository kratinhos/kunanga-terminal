// O calendário económico do painel: a janela do TradingView e a autorização para a abrir.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { carregar, NUCLEO } from './carregar.mjs';

const noticias = () => carregar(NUCLEO.concat(['js/core/noticias.js'])).noticias;
const ler = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const opcoes = (u) => JSON.parse(decodeURIComponent(new URL(u).hash.slice(1)));

test('o calendário só abre depois de a pessoa o pedir, e pode voltar a desligá-lo', () => {
  const n = noticias();
  assert.equal(n.ligado(), false);
  n.ligar();
  assert.equal(n.ligado(), true);
  n.desligar();
  assert.equal(n.ligado(), false);
});

test('o endereço leva o idioma e o tema, abre nas notícias fortes e não diz de que página vem', () => {
  const n = noticias();
  const escuro = n.endereco(), claro = n.endereco({ claro: true });
  assert.equal(new URL(escuro).origin, 'https://www.tradingview-widget.com');
  assert.equal(new URL(escuro).searchParams.get('locale'), 'br');
  assert.equal(opcoes(escuro).colorTheme, 'dark');
  assert.equal(opcoes(claro).colorTheme, 'light');
  assert.equal(opcoes(escuro).importanceFilter, '1');
  assert.equal(opcoes(escuro)['page-uri'], undefined);
});

test('a página do terminal só autoriza a janela do TradingView, e as outras páginas nenhuma', () => {
  const b = ler('build.mjs');
  assert.match(b, /const TRADINGVIEW = 'https:\/\/www\.tradingview-widget\.com';/);
  assert.equal(b.split('csp(app, { frame: TRADINGVIEW, connect: ALERTAS })').length - 1, 2);
  assert.ok(!/csp\((landing|ler2)[^\n]*frame/.test(b));
});

test('a janela corre isolada, com a marca do TradingView e um aviso antes de abrir', () => {
  const v = ler('src/js/views/dashboard.js');
  const sandbox = /sandbox="([^"]+)"/.exec(v)[1];
  assert.ok(!/top-navigation|allow-forms|allow-modals/.test(sandbox));
  assert.match(v, /do TradingView/);
  assert.match(v, /endereço IP e pode guardar um cookie/);
  assert.match(ler('privacidade/index.html'), /<b>TradingView<\/b>/);
});
