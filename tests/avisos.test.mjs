// As ofertas de prop firms: quem as desliga não as vê, e nenhum script de fora entra no terminal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { carregar, NUCLEO } from './carregar.mjs';

const ler = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('as ofertas aparecem por defeito e a escolha de as esconder fica guardada', () => {
  const a = carregar(NUCLEO.concat(['js/core/avisos.js'])).avisos;
  assert.equal(a.querer(), true);
  a.escolher(false);
  assert.equal(a.querer(), false);
  a.escolher(true);
  assert.equal(a.querer(), true);
});

test('o código do cartão é deste site, e o serviço só entra em connect-src', () => {
  const b = ler('build.mjs');
  assert.match(b, /'avisos-cartao\.js'/);
  assert.match(ler('src/js/core/avisos.js'), /s\.src = '\/avisos-cartao\.js'/);
  assert.equal(b.split('connect: ALERTAS').length - 1, 2);
  assert.ok(!/script: ALERTAS/.test(b));
});

test('liga quando a pessoa entra, desliga quando a sessão acaba, e a política explica', () => {
  assert.match(ler('src/js/app.js'), /if \(!s\.bloqueado\) KA\.avisos\.ligar\(\)/);
  assert.match(ler('src/js/ui/login.js'), /KA\.avisos\.desligar\(\)/);
  const p = ler('privacidade/index.html');
  assert.match(p, /Ofertas de prop firms \(podes desligar\)/);
  assert.ok(!/não mostramos publicidade/.test(p));
});
