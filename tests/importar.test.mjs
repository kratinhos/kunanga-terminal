// node --test — a importação do histórico das plataformas de trading.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar } from './carregar.mjs';

const AMOSTRAS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'amostras');
const ler = (f) => fs.readFileSync(path.join(AMOSTRAS, f), 'utf8');
const KA = carregar(['js/core/utils.js', 'js/core/importar.js']);
const imp = KA.importar;
const simples = (o) => JSON.parse(JSON.stringify(o));

test('deteta cada plataforma pelo conteúdo', () => {
  assert.equal(imp.detetar(ler('mt5.htm')), 'mt5');
  assert.equal(imp.detetar(ler('mt4.htm')), 'mt4');
  assert.equal(imp.detetar(ler('ctrader.csv')), 'ctrader');
  assert.equal(imp.detetar(ler('tradingview.csv')), 'tradingview');
  assert.equal(imp.detetar(ler('generico.csv')), 'csv');
  assert.equal(imp.detetar('isto não é um relatório'), null);
});

test('MT5: lê as posições fechadas e para antes das ordens', () => {
  const r = imp.ler(ler('mt5.htm'), []);
  assert.equal(r.novas.length, 3);
  const [nas, ouro, eur] = simples(r.novas);
  assert.deepEqual([nas.data, nas.hora, nas.ativo, nas.direcao], ['2026-10-01', '14:30', 'NAS100', 'Compra']);
  assert.equal(nas.precoEntrada, 17200);
  assert.equal(nas.r, 2, 'com stop: (17240-17200)/(17200-17180) = 2R');
  assert.equal(nas.rEstimado, false);
  assert.equal(nas.tempo, 22);
  assert.equal(ouro.direcao, 'Venda');
  assert.equal(ouro.r, -1);
  assert.equal(eur.precoStop, null);
  assert.equal(eur.rEstimado, true, 'sem stop, R estimado pela perda média');
  assert.equal(eur.r, 3, '150 / 50 de perda média');
  assert.ok(r.novas.every((t) => t.aberta === false && t.importada.plataforma === 'mt5'));
});

test('MT4: ignora movimentos de saldo e ordens pendentes', () => {
  const r = imp.ler(ler('mt4.htm'), []);
  assert.equal(r.novas.length, 1);
  const t = simples(r.novas[0]);
  assert.deepEqual([t.ativo, t.direcao, t.usd, t.r], ['GBPUSD', 'Venda', 80, 2]);
  assert.equal(t.importada.ticket, '5002');
});

test('cTrader: datas dia/mês e o lucro líquido', () => {
  const r = imp.ler(ler('ctrader.csv'), []);
  assert.equal(r.novas.length, 2);
  assert.deepEqual(simples(r.novas.map((t) => [t.data, t.hora, t.direcao, t.usd])),
    [['2026-10-03', '14:31', 'Compra', 50], ['2026-10-04', '15:02', 'Venda', -30]]);
});

test('TradingView: cada fecho de posição é uma operação; comissões ficam de fora', () => {
  const r = imp.ler(ler('tradingview.csv'), []);
  assert.equal(r.novas.length, 2);
  const [nq, es] = simples(r.novas);
  assert.deepEqual([nq.ativo, nq.direcao, nq.precoEntrada, nq.precoSaida, nq.usd], ['NQ1!', 'Compra', 17200.25, 17250, 250]);
  assert.deepEqual([es.ativo, es.direcao, es.contratos, es.usd], ['ES1!', 'Venda', 2, -100]);
});

test('CSV genérico em português, com vírgula decimal e ponto e vírgula', () => {
  const r = imp.ler(ler('generico.csv'), []);
  assert.equal(r.nome, 'CSV');
  const [a, b] = simples(r.novas);
  assert.deepEqual([a.data, a.ativo, a.direcao, a.contratos, a.precoEntrada, a.r], ['2026-10-07', 'MNQ', 'Compra', 2, 17200.25, 3]);
  assert.deepEqual([b.direcao, b.r], ['Venda', -1.67]);
});

test('importar o mesmo ficheiro duas vezes não duplica', () => {
  const primeira = imp.ler(ler('mt5.htm'), []);
  const segunda = imp.ler(ler('mt5.htm'), primeira.novas);
  assert.equal(segunda.novas.length, 0);
  assert.equal(segunda.repetidas, 3);
});

test('números e datas nos formatos que as plataformas usam', () => {
  assert.equal(imp.numero('1 234,56'), 1234.56);
  assert.equal(imp.numero('1,234.56'), 1234.56);
  assert.equal(imp.numero('(12.50)'), -12.5);
  assert.equal(imp.numero(''), null);
  assert.deepEqual(simples(imp.dataHora('2026.10.03 14:22:05')), { data: '2026-10-03', hora: '14:22' });
  assert.deepEqual(simples(imp.dataHora('10/25/2026 09:05')), { data: '2026-10-25', hora: '09:05' }, 'mês/dia quando o dia passa de 12');
  assert.equal(imp.dataHora('ontem'), null);
});

test('um CSV sem as colunas mínimas explica o que falta', () => {
  assert.throws(() => imp.ler('a,b,c\n1,2,3', []), /data, ativo e direção/);
});

test('horas AM/PM e datas americanas', () => {
  assert.deepEqual(simples(imp.dataHora('12/3/2026 3:05:00 PM', 'mdy')), { data: '2026-12-03', hora: '15:05' });
  assert.deepEqual(simples(imp.dataHora('12/03/2026 12:10 AM', 'mdy')), { data: '2026-12-03', hora: '00:10' });
  assert.deepEqual(simples(imp.dataHora('03/12/2026 12:10')), { data: '2026-12-03', hora: '12:10' }, 'sem indicação, dia/mês');
});

test('Tradovate Performance: junta as saídas parciais e descobre a direção pelas horas', () => {
  const r = imp.ler(ler('tradovate-performance.csv'), []);
  assert.equal(r.nome, 'Tradovate');
  const v = simples(r.novas.map((t) => [t.data, t.hora, t.ativo, t.direcao, t.contratos, t.precoEntrada, t.precoSaida, t.usd, t.tempo]));
  assert.deepEqual(v, [
    ['2026-12-02', '09:31', 'MNQ', 'Compra', 2, 21000, 21015, 60, 14],
    ['2026-12-03', '10:02', 'MES', 'Venda', 2, 6005, 6010, -50, 13],
    ['2026-12-04', '14:05', 'NQ', 'Compra', 1, 21100, 21160, 1200, 25]
  ]);
  assert.equal(imp.ler(ler('tradovate-performance.csv'), r.novas).repetidas, 3);
});

test('Tradovate Orders: só as executadas, e uma inversão dá duas operações', () => {
  const r = imp.ler(ler('tradovate-orders.csv'), []);
  assert.deepEqual(simples(r.novas.map((t) => [t.direcao, t.contratos, t.precoEntrada, t.precoSaida, t.usd, t.importada.ticket])),
    [['Compra', 2, 21000, 21010, 40, '9001'], ['Venda', 1, 21010, 21005, 10, '9003']]);
  assert.deepEqual(simples(r.contas), ['DEMO1']);
});

test('NinjaTrader Executions: do mais recente para o mais antigo, sem a posição que já vinha aberta', () => {
  const r = imp.ler(ler('ninja-executions.csv'), []);
  assert.equal(r.nome, 'NinjaTrader');
  assert.deepEqual(simples(r.novas.map((t) => [t.data, t.hora, t.ativo, t.direcao, t.contratos, t.usd])),
    [['2026-12-03', '09:40', 'MNQ', 'Venda', 2, 38], ['2026-12-03', '14:59', 'MNQ', 'Compra', 1, 19]]);
});

test('NinjaTrader Trades: dia/mês, vírgula decimal, e a comissão só se desconta uma vez', () => {
  const r = imp.ler(ler('ninja-trades.csv'), []);
  assert.deepEqual(simples(r.novas.map((t) => [t.data, t.ativo, t.direcao, t.contratos, t.precoSaida, t.usd])),
    [['2026-12-02', 'ES', 'Compra', 2, 6003, 292], ['2026-12-14', 'ES', 'Venda', 1, 6012, -104]]);
});
