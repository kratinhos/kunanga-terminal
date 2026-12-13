/* As imagens e a letra que o terminal pede por endereço têm de existir no repositório. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '..');
const ler = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const existe = (rel) => assert.ok(fs.existsSync(path.join(RAIZ, rel)), `falta ${rel}`);

test('cada plataforma com ligação tem o seu ícone', () => {
  const lista = /const PLATAFORMAS = \{[\s\S]*?\n  \};/.exec(ler('src/js/views/ligar.js'))[0];
  const nomes = [...lista.matchAll(/^    (\w+): \{/gm)].map((m) => m[1]);
  assert.deepEqual(nomes, ['MT5', 'MT4', 'cTrader', 'NinjaTrader']);
  nomes.forEach((n) => existe(`conhecer/img/blocos/${n.toLowerCase()}.webp`));
});

test('cada opção do registo tem um ícone que existe', () => {
  const codigo = ler('src/js/ui/ficha.js');
  const icones = ler('src/js/core/utils.js');
  const lista = codigo.slice(codigo.indexOf('PERGUNTAS'), codigo.indexOf('function opcoes'));
  const blocos = [...lista.matchAll(/BLOCO \+ '([^']+)'/g)].map((m) => m[1]);
  const nomes = [...lista.matchAll(/', '([a-z]+)'\]/g)].map((m) => m[1]);
  assert.equal(blocos.length, 7);
  assert.equal(nomes.length, 22);
  blocos.forEach((f) => existe(`conhecer/img/blocos/${f}`));
  nomes.forEach((n) => assert.match(icones, new RegExp(`\\n    ${n}: +'<`), `falta o ícone ${n}`));
});

test('a letra do site está na pasta fontes e segue para a versão publicada', () => {
  existe('fontes/instrument-sans.woff2');
  existe('fontes/OFL.txt');
  assert.match(ler('build.mjs'), /'fontes'/);
});
