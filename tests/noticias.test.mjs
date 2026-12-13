// O calendário económico: agrupa por dia, apaga o que passou e encontra a próxima notícia forte.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { carregar, NUCLEO } from './carregar.mjs';

const noticias = () => carregar(NUCLEO.concat(['js/core/noticias.js'])).noticias;
const ev = (data, impacto, titulo = 'CPI m/m', moeda = 'USD') => ({ titulo, moeda, data, impacto, previsao: '', anterior: '' });

const SEMANA = [
  ev('2026-12-14T08:30:00Z', 'High', 'Empire State'),
  ev('2026-12-14T10:00:00Z', 'Medium', 'NAHB'),
  ev('2026-12-16T19:00:00Z', 'High', 'FOMC'),
  ev('2026-12-15T07:00:00Z', 'High', 'CPI y/y', 'GBP')
];

test('ordena por hora, agrupa por dia e marca o que já passou', () => {
  const s = noticias().porDia(SEMANA, new Date('2026-12-14T09:00:00Z'));
  assert.equal(s.total, 4);
  assert.equal(s.dias.length, 3);
  assert.equal(s.dias[0].eventos[0].passou, true);
  assert.equal(s.dias[0].eventos[1].passou, false);
  assert.equal(s.proximo.titulo, 'CPI y/y');
  assert.equal(s.dias[1].eventos[0].proximo, true);
});

test('só fortes deixa as médias de fora', () => {
  const s = noticias().porDia(SEMANA, new Date('2026-12-13T00:00:00Z'), 'High');
  assert.equal(s.total, 3);
  assert.ok(s.dias.every((d) => d.eventos.every((e) => e.impacto === 'High')));
});

test('datas inválidas e listas vazias não partem nada', () => {
  const n = noticias();
  assert.equal(n.porDia([ev('nada', 'High')]).total, 0);
  assert.equal(n.porDia(null).proximo, null);
});

test('a função noticias só aceita GET e só responde às origens do terminal', () => {
  const f = fs.readFileSync(new URL('../supabase/functions/noticias/index.ts', import.meta.url), 'utf8');
  assert.match(f, /'Access-Control-Allow-Methods': 'GET, OPTIONS'/);
  assert.match(f, /ORIGENS\.includes\(o\) \? o : ORIGENS\[0\]/);
  assert.doesNotMatch(f, /SERVICE_ROLE/);
});
