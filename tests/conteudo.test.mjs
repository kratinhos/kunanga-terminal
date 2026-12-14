/* O dicionário público e a página editorial: estão gerados, ligam-se entre si
   e os exemplos batem com as contas que o terminal faz. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar } from './carregar.mjs';
import { PAGINAS, TIPOS } from '../conteudo/gerar.mjs';
import { TERMOS } from '../conteudo/termos.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');

test('as páginas no disco são as que o gerador produz (corre node conteudo/gerar.mjs)', () => {
  for (const [rota, html] of Object.entries(PAGINAS)) assert.equal(ler(`${rota.slice(1)}index.html`), html, rota);
});

test('cada termo tem endereço único e só liga a termos que existem', () => {
  const slugs = TERMOS.map((t) => t.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const t of TERMOS) {
    assert.match(t.slug, /^[a-z0-9-]+$/);
    for (const r of t.relacionados || []) assert.ok(slugs.includes(r), `${t.slug} -> ${r}`);
  }
});

test('os dados estruturados são JSON válido e cada termo é um DefinedTerm', () => {
  for (const [rota, html] of Object.entries(PAGINAS)) {
    const j = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]);
    if (rota.split('/').length === 4) assert.ok(j['@graph'].some((x) => x['@type'] === 'DefinedTerm'), rota);
  }
});

test('os avisos nunca prometem nem recomendam', () => {
  for (const t of Object.values(TIPOS)) assert.doesNotMatch(t.aviso, /garant|compr[ae] agora|sinal/i);
  // A página editorial cita estas palavras para dizer que não as usamos; as outras não as têm.
  for (const [rota, html] of Object.entries(PAGINAS)) if (rota !== '/como-trabalhamos/') assert.doesNotMatch(html, /garantid|lucro certo|entra agora/i, rota);
});

test('os exemplos do dicionário batem com as contas do terminal', () => {
  const ins = carregar().insights;
  const op = (r, i) => ({ data: `2026-12-${String(i + 1).padStart(2, '0')}`, hora: '10:00', r });
  const cinco = [2, -1, 2, -1, -1].map(op);
  const av = ins.avancadas(cinco);
  assert.equal(+av.ind.expectativa.toFixed(2), 0.2);
  assert.equal(+av.ind.desvio.toFixed(2), 1.64);
  assert.equal(+av.sharpe.toFixed(2), 0.12);
  assert.equal(+av.sortino.toFixed(2), 0.26);
  // 20 operações, 10 e 10, em 6 sequências.
  const seq = [1, 1, 1, 1, -1, -1, -1, 1, 1, 1, -1, -1, -1, -1, 1, 1, 1, -1, -1, -1];
  const z = ins.zScore(seq);
  assert.equal(z.sequencias, 6);
  assert.equal(+z.z.toFixed(2), -2.07);
  assert.equal(Math.round(z.probabilidade), 96);
});
