// Fase 2: o melhor setup, o hábito que mais custa e a pausa por operações a mais.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

const ka = () => carregar(NUCLEO.concat(['js/core/habitos.js']));
const op = (r, o) => Object.assign({ data: '2026-12-10', r }, o);
const vezes = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test('o melhor setup é o modelo com mais R somado e pelo menos 5 operações', () => {
  const h = ka().habitos;
  const l = [
    ...vezes(5, () => op(1, { modelo: 'VWAP', usd: 100 })),
    ...vezes(4, () => op(3, { modelo: 'Abertura' })),          // mais R, mas só 4 operações
    ...vezes(6, (i) => op(i < 3 ? 1 : -1, { modelo: 'Liquidez' }))
  ];
  const s = h.melhorSetup(l);
  assert.equal(s.nome, 'VWAP');
  assert.equal(s.n, 5);
  assert.equal(s.r, 5);
  assert.equal(s.usd, 500);
  assert.equal(s.acerto, 100);
});

test('sem modelo no positivo não há melhor setup', () => {
  const h = ka().habitos;
  assert.equal(h.melhorSetup(vezes(6, () => op(-1, { modelo: 'X' }))), null);
  assert.equal(h.melhorSetup([op(2), op(2)]), null);
});

test('o hábito que mais custa junta checklist, plano e emoção e escolhe o pior', () => {
  const k = ka(), h = k.habitos;
  const checks = ['Modelo validado', 'Stop antes de entrar'];
  const l = [
    ...vezes(3, () => op(-2, { checklist: [true, false], usd: -200 })),   // stop: -6R
    ...vezes(4, () => op(-1, { checklist: [true, true], plano: 'parcial' })), // plano parcial: -4R
    ...vezes(3, () => op(-1, { checklist: [true, true], emocao: 'Ansioso' })), // emoção: -3R
    ...vezes(2, () => op(-5, { checklist: [false, true] }))               // só 2 operações: fica de fora
  ];
  const c = h.habitoCaro(l, checks, k.EMOCOES);
  assert.equal(c.tipo, 'checklist');
  assert.equal(c.nome, 'Stop antes de entrar');
  assert.equal(c.n, 3);
  assert.equal(c.r, -6);
  assert.equal(c.usd, -600);
});

test('um hábito que dá lucro não é o que mais custa', () => {
  const k = ka();
  const l = vezes(4, () => op(1, { plano: 'abandonado' }));
  assert.equal(k.habitos.habitoCaro(l, [], k.EMOCOES), null);
});

test('a pausa só aparece depois do máximo do dia e acaba ao fim dos minutos', () => {
  const k = ka(), h = k.habitos;
  const db = { id: 'a1', metas: { maxDia: 2, pausaMin: 5 }, trades: [op(1), op(-1, { data: '2026-12-09' })] };
  const base = { hoje: '2026-12-10', agora: 1000 };
  assert.equal(h.pausa(db, base).livre, true);                    // 1 de 2

  db.trades.push(op(1));                                         // 2 de 2: a próxima pede pausa
  const antes = h.pausa(db, base);
  assert.equal(antes.livre, false);
  assert.equal(antes.nova, true);

  const p = h.pausa(db, Object.assign({ comecar: true }, base));
  assert.equal(p.livre, false);
  assert.equal(p.falta, 5 * 60000);
  assert.equal(h.pausa(db, { hoje: '2026-12-10', agora: 1000 + 60000 }).falta, 4 * 60000);
  assert.equal(h.pausa(db, { hoje: '2026-12-10', agora: 1000 + 5 * 60000 }).livre, true);

  db.trades.push(op(1));                                         // registou: a seguinte pede outra pausa
  assert.equal(h.pausa(db, { hoje: '2026-12-10', agora: 1000 + 6 * 60000 }).livre, false);
});

test('sem máximo do dia não há pausa', () => {
  const h = ka().habitos;
  assert.equal(h.pausa({ id: 'a', metas: {}, trades: vezes(30, () => op(1)) }, { hoje: '2026-12-10' }).livre, true);
});

test('a conta de avaliação anda com operações registadas só em R', () => {
  const KA = carregar(NUCLEO.concat(['js/core/desafio.js']));
  const d = KA.desafio.novo('duas', 25000, '2026-12-01');
  const ops = [op(2, { data: '2026-12-02', riscoPct: 1 }), op(-1, { data: '2026-12-03' }), op(1, { data: '2026-12-04', usd: 300 })];
  let r = KA.desafio.calcular(d, ops, '2026-12-05');
  assert.equal(r.lucroFase, 800, 'a do risco escrito conta (2R × 1% × 25 000); a sem risco fica de fora');
  assert.equal(r.estimadas, 1);
  assert.equal(r.semDinheiro, 1);

  d.riscoPct = 0.5;                                      // risco habitual da conta
  r = KA.desafio.calcular(d, ops, '2026-12-05');
  assert.equal(r.lucroFase, 800 - 125);
  assert.equal(r.estimadas, 2);
  assert.equal(r.semDinheiro, 0);
  assert.equal(r.alvo.falta, 2500 - 675);
});

test('o Sortino só olha para a variação das perdas', () => {
  const KA = ka();
  const l = [2, -1, 3, -1, 1].map((r, i) => op(r, { data: `2026-12-0${i + 1}` }));
  const av = KA.insights.avancadas(l);
  assert.ok(Math.abs(av.sortino - 0.8 / Math.sqrt(2 / 5)) < 1e-9);
});

test('regras juntas a uma conta que já ia a meio: a primeira fase conta desde a primeira operação', () => {
  const KA = carregar(NUCLEO.concat(['js/core/desafio.js']));
  const d = KA.desafio.novo('duas', 25000, '2026-12-13');          // regras escritas a 13, operações de antes
  const ops = [op(1, { data: '2026-12-09', usd: 300 }), op(1, { data: '2026-12-11', usd: 223 })];
  let r = KA.desafio.calcular(d, ops, '2026-12-14');
  assert.equal(r.inicio, '2026-12-09');
  assert.equal(r.lucroFase, 523);
  assert.equal(r.diasOperados, 2);

  d.inicioFixo = true;                                            // o trader escolheu a data
  assert.equal(KA.desafio.calcular(d, ops, '2026-12-14').lucroFase, 0);

  d.inicioFixo = false;
  KA.desafio.avancar(d, '2026-12-12');                            // na fase 2 conta só desde a passagem
  assert.equal(KA.desafio.calcular(d, ops, '2026-12-14').lucroFase, 0);
});
