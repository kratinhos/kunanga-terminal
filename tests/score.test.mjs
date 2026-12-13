// A Nota Kunanga: os cinco eixos, o mínimo de operações e o eixo mais fraco.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

const score = () => carregar(NUCLEO.concat(['js/core/score.js'])).score;
const op = (data, r, o) => Object.assign({ data, r }, o);

test('com menos de 10 operações não dá nota e diz quantas faltam', () => {
  const s = score().calcular([op('2026-12-01', 1), op('2026-12-02', -1)]);
  assert.equal(s.valor, null);
  assert.equal(s.falta, 8);
  assert.equal(s.fraco, null);
});

test('soma os eixos e aponta o mais fraco', () => {
  // 6 ganhos de 2R e 4 perdas de 1R em 10 dias: acerto 60%, fator 3, média +0,8R.
  const l = [];
  for (let i = 0; i < 10; i++) l.push(op(`2026-12-${String(i + 1).padStart(2, '0')}`, i < 6 ? 2 : -1,
    { checklist: [true, true, false, false], plano: 'seguido' }));
  const s = score().calcular(l);
  const v = Object.fromEntries(s.partes.map((p) => [p.id, p.valor]));
  assert.deepEqual(v, { acerto: 92, fator: 100, media: 100, consistencia: 92, disciplina: 75 });
  assert.equal(s.valor, 92);
  assert.equal(s.letra, 'A');
  assert.equal(s.fraco.id, 'disciplina');
});

test('sem checklist nem plano a disciplina fica de fora e não puxa a nota', () => {
  const l = [];
  for (let i = 0; i < 10; i++) l.push(op('2026-12-0' + (i % 5 + 1), i % 2 ? -1 : 1));
  const s = score().calcular(l);
  assert.equal(s.partes.find((p) => p.id === 'disciplina').valor, null);
  assert.notEqual(s.fraco.id, 'disciplina');
  // acerto 50% → 77, fator 1 → 40, média 0 → 40, dias: soma 0 por dia → 0 verdes → 0
  assert.equal(s.valor, Math.round((77 + 40 + 40 + 0) / 4));
  assert.equal(s.fraco.id, 'consistencia');
});

test('as operações abertas não contam', () => {
  const l = Array.from({ length: 10 }, (_, i) => op('2026-12-01', 1));
  l.push(op('2026-12-01', -50, { aberta: true }));
  assert.equal(score().calcular(l).n, 10);
});
