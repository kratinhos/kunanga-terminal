// O calendário de desempenho das contas ligadas (core/calendario.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

const MODULOS = NUCLEO.concat(['js/core/contas-trading.js', 'js/core/calendario.js']);

/* Os objetos vêm de outro contexto (vm): comparam-se pelo conteúdo. */
const js = (x) => JSON.parse(JSON.stringify(x));

/** Uma posição fechada, com o fecho em UTC. */
const pos = (o) => Object.assign({
  ticket: '1', conta: '111', ativo: 'EURUSD', direcao: 'Compra', volume: 1,
  abertura: '2026-12-15T09:00:00Z', fecho: '2026-12-15T10:00:00Z', lucro: 100
}, o);

/** Uma pasta com contas do terminal. */
function pasta(KA, contas) {
  const db = { contasTrading: [] };
  contas.forEach((c) => KA.contasTrading.nova(c, db));
  return db;
}

test('a mesma posição repetida conta uma vez, e o ticket de outra conta conta à parte', () => {
  const KA = carregar(MODULOS), cal = KA.calendario;
  const l = cal.unicas([
    pos({ ticket: '7', lucro: 50 }),
    pos({ ticket: '7', lucro: 80 }),            // a mesma posição, reenviada com o valor final
    pos({ ticket: '7', conta: '222', lucro: 10 }),
    pos({ ticket: '8', conta: '111 ', lucro: 5 }),
    pos({ ticket: '8', conta: '111', lucro: 6 })  // o espaço no número não faz outra conta
  ]);
  assert.equal(l.length, 3);
  assert.equal(l.find((o) => o.ticket === '7' && o.conta === '111').lucro, 80);
  assert.equal(l.find((o) => o.ticket === '8').lucro, 6);
});

test('na sessão de Nova Iorque o dia muda às 17:00, com e sem hora de verão', () => {
  const KA = carregar(MODULOS), d = (f) => KA.calendario.diaDe(f, 'ny');
  assert.equal(d('2026-12-15T21:59:00Z'), '2026-12-15');   // 16:59 em Nova Iorque (inverno)
  assert.equal(d('2026-12-15T22:00:00Z'), '2026-12-16');   // 17:00: já é o dia seguinte
  assert.equal(d('2026-07-15T20:59:00Z'), '2026-07-15');   // 16:59 com hora de verão
  assert.equal(d('2026-07-15T21:00:00Z'), '2026-07-16');
  assert.equal(d('2026-12-13T23:30:00Z'), '2026-12-14');   // domingo à noite conta para segunda
  assert.equal(KA.calendario.diaDe('2026-12-15T10:00:00Z', 'local'), KA.u.iso(new Date('2026-12-15T10:00:00Z')));
  assert.equal(KA.calendario.diaDe('não é data', 'ny'), '');
});

test('o dia soma o resultado, as operações e o maior recuo realizado', () => {
  const KA = carregar(MODULOS), cal = KA.calendario;
  const ops = [
    pos({ ticket: '1', fecho: '2026-12-15T10:00:00Z', lucro: 100 }),
    pos({ ticket: '2', fecho: '2026-12-15T11:00:00Z', lucro: -250 }),
    pos({ ticket: '3', fecho: '2026-12-15T12:00:00Z', lucro: 50.1 }),
    pos({ ticket: '4', fecho: '2026-12-15T13:00:00Z', lucro: 0 }),
    pos({ ticket: '5', fecho: '2026-12-16T10:00:00Z', lucro: -80 }),
    pos({ ticket: '6', fecho: '2026-12-16T11:00:00Z', lucro: 30 })
  ];
  const info = cal.contas(ops, { contasTrading: [] });
  const dias = cal.dias(ops, info, 'ny');
  const a = dias['2026-12-15'], b = dias['2026-12-16'];
  assert.equal(a.net, -99.9);
  assert.equal(a.n, 4);
  assert.equal(a.ganhos, 2);
  assert.equal(a.perdas, 1);                   // o zero não é ganho nem perda
  assert.equal(a.somaGanhos, 150.1);
  assert.equal(a.somaPerdas, -250);
  assert.equal(a.recuo, 250);                  // de +100 a −150
  assert.deepEqual(js(a.ops.map((o) => o.ticket)), ['1', '2', '3', '4']);
  assert.equal(b.recuo, 80);                   // um dia que abre a perder também recua
  assert.equal(a.custos, false);
});

test('a percentagem só aparece quando todas as contas do dia têm saldo inicial', () => {
  const KA = carregar(MODULOS), cal = KA.calendario;
  const db = pasta(KA, [
    { nome: 'FTMO 100k', numero: '111', saldoInicial: 100000, moeda: 'USD', corretora: 'FTMO', tipo: 'Avaliação' },
    { nome: 'Apex 50k', numero: '222', moeda: 'USD', corretora: 'Apex', tipo: 'Financiada', plataforma: 'NinjaTrader' }
  ]);
  const ops = [pos({ ticket: '1', conta: '111', lucro: 500 }), pos({ ticket: '2', conta: '222', lucro: -200 })];
  const info = cal.contas(ops, db);
  const dia = cal.dias(ops, info, 'ny')['2026-12-15'];
  assert.equal(dia.pct, null);
  assert.equal(dia.contas[0].nome, 'FTMO 100k');       // a melhor primeiro
  assert.equal(dia.contas[0].pct, 0.5);
  assert.equal(dia.contas[1].pct, null);
  assert.deepEqual(js(dia.volume), { volume: 1, contratos: 1 });

  db.contasTrading[1].saldoInicial = 50000;
  const dia2 = cal.dias(ops, cal.contas(ops, db), 'ny')['2026-12-15'];
  assert.equal(dia2.pct, 300 / 150000 * 100);
});

test('as moedas não se misturam e os filtros seguem a mesa e o tipo', () => {
  const KA = carregar(MODULOS), cal = KA.calendario;
  const db = pasta(KA, [
    { nome: 'A', numero: '1', moeda: 'USD', corretora: 'FTMO', tipo: 'Avaliação' },
    { nome: 'B', numero: '2', moeda: 'USD', corretora: 'FundingPips', tipo: 'Financiada' },
    { nome: 'C', numero: '3', moeda: 'EUR', corretora: 'FTMO', tipo: 'Financiada' }
  ]);
  const ops = [pos({ ticket: '1', conta: '1', lucro: 10 }), pos({ ticket: '2', conta: '2', lucro: 20 }),
    pos({ ticket: '3', conta: '3', lucro: 1000 }), pos({ ticket: '4', conta: '1', lucro: 5 })];
  const info = cal.contas(ops, db);
  const o = cal.opcoes(info);
  assert.deepEqual(js(o.moedas), ['EUR', 'USD']);
  assert.deepEqual(js(o.mesas), ['FTMO', 'FundingPips']);
  assert.equal(cal.moedaPrincipal(ops, info), 'USD');
  const usd = cal.filtrar(ops, info, { moeda: 'USD' });
  assert.equal(KA.u.fmt(cal.dias(usd, info, 'ny')['2026-12-15'].net, 0), '35');
  assert.equal(cal.filtrar(ops, info, { mesa: 'FTMO', moeda: 'USD' }).length, 2);
  assert.equal(cal.filtrar(ops, info, { tipo: 'Financiada', moeda: 'USD' }).length, 1);
  assert.equal(cal.filtrar(ops, info, { conta: '3' }).length, 1);
});

test('uma conta que ainda não está nas Contas fica com o número e o tipo da corretora', () => {
  const KA = carregar(MODULOS), cal = KA.calendario;
  const info = cal.contas([pos({ conta: '9 876', tipoConta: 'demo' })], { contasTrading: [] }, 'eur');
  assert.deepEqual(js(info['9876']), { num: '9876', id: '', nome: 'Conta 9876', mesa: '', tipo: 'Demo', moeda: 'EUR', saldo: null, unidade: 'volume' });
});

test('comissões e swap somam-se quando a corretora os manda', () => {
  const KA = carregar(MODULOS), cal = KA.calendario;
  const ops = [pos({ ticket: '1', lucro: 93, comissao: -7, swap: 0 }), pos({ ticket: '2', lucro: -12.5, comissao: -7, swap: -0.5 })];
  const dia = cal.dias(ops, cal.contas(ops, { contasTrading: [] }), 'ny')['2026-12-15'];
  assert.equal(dia.custos, true);
  assert.equal(dia.comissao, -14);
  assert.equal(dia.swap, -0.5);
  assert.equal(dia.net, 80.5);
});

test('o resumo do mês conta dias, acerto, melhor e pior dia', () => {
  const KA = carregar(MODULOS), cal = KA.calendario;
  const ops = [
    pos({ ticket: '1', fecho: '2026-12-01T15:00:00Z', lucro: 300 }),
    pos({ ticket: '2', fecho: '2026-12-01T16:00:00Z', lucro: -100 }),
    pos({ ticket: '3', fecho: '2026-12-02T15:00:00Z', lucro: -400 }),
    pos({ ticket: '4', fecho: '2026-12-03T15:00:00Z', lucro: 50 }),
    pos({ ticket: '5', fecho: '2026-11-30T15:00:00Z', lucro: 999 })   // fica no mês anterior
  ];
  const dias = cal.dias(ops, cal.contas(ops, { contasTrading: [] }), 'ny');
  const [de, ate] = cal.limites(2026, 11);
  assert.deepEqual(js([de, ate]), ['2026-12-01', '2026-12-31']);
  const r = cal.resumo(cal.entre(dias, de, ate));
  assert.equal(r.liquido, -150);
  assert.equal(r.somaGanhos, 350);
  assert.equal(r.somaPerdas, -500);
  assert.equal(r.dias, 3);
  assert.equal(r.diasPositivos, 2);
  assert.equal(r.diasNegativos, 1);
  assert.equal(r.melhor.data, '2026-12-01');
  assert.equal(r.pior.data, '2026-12-02');
  assert.equal(r.acerto, 50);
  assert.equal(r.media, -50);
  const m = cal.meses(dias, 2026);
  assert.equal(m[10].liquido, 999);
  assert.equal(m[11].liquido, -150);
  assert.equal(cal.resumo([]).acerto, null);
});

test('a grelha começa à segunda-feira e fecha a última semana', () => {
  const KA = carregar(MODULOS), cal = KA.calendario;
  const g = cal.grelha(2026, 11);   // dezembro de 2026 começa a uma terça
  assert.equal(g[0][0], null);
  assert.equal(g[0][1], '2026-12-01');
  assert.equal(g.length, 5);
  assert.ok(g.every((s) => s.length === 7));
  assert.equal(g[4][3], '2026-12-31');
  assert.equal(cal.segunda('2026-12-20'), '2026-12-14');
  assert.equal(cal.segunda('2026-12-14'), '2026-12-14');
});
