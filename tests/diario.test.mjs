// O diário: o dia junto, a sequência, o mês, as comparações e a junção entre aparelhos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

const simples = (o) => JSON.parse(JSON.stringify(o));
function novo() {
  const KA = carregar([...NUCLEO, 'js/core/dia.js', 'js/core/registo.js', 'js/core/diario.js']);
  KA.state.root = { versao: 1, mentor: { nome: 'M' }, sessao: {}, alunos: [], pacotes: [], aulas: [] };
  const eu = KA.ALUNO_VAZIO('Teste');
  KA.state.root.alunos.push(eu);
  KA.state.root.sessao = { papel: 'aluno', alunoId: eu.id };
  KA.state.guardar = KA.state.guardarJa = () => {};
  return { KA, di: KA.diario, eu, u: KA.u };
}
const op = (data, r, o) => Object.assign({ id: data + r + Math.random(), data, hora: '10:00', r, ativo: 'MNQ' }, o);
const rev = (o) => Object.assign({ plano: 'sim', cabeca: 'calma', fim: 'neutro', quebras: [], bem: '', mudar: '', licao: '' }, o);

test('um dia junta o plano, as operações fechadas e a revisão', () => {
  const { di, eu } = novo();
  eu.trades = [op('2026-12-10', 1.5, { usd: 75 }), op('2026-12-10', -1, { usd: -50, hora: '09:00' }), op('2026-12-10', null, { aberta: true })];
  eu.diario = [{ id: '2026-12-10', vies: 'Alta' }];
  const x = di.dias().get('2026-12-10');
  assert.equal(x.r, 0.5);
  assert.equal(x.usd, 25);
  assert.deepEqual([x.fechadas, x.abertas, x.ganhos, x.plano, x.revisao], [2, 1, 1, true, null]);
  assert.equal(x.trades[0].hora, '09:00', 'por ordem da hora');
});

test('um dia vazio guardado sem nada não aparece', () => {
  const { di, eu } = novo();
  eu.diario = [{ id: '2026-12-10', vies: '', checks: [true] }];
  assert.equal(di.dias().size, 0);
});

test('os três passos seguem o que já aconteceu', () => {
  const { di, eu } = novo();
  const ver = () => di.passos(di.dia('2026-12-10')).map((p) => p.estado).join();
  assert.equal(ver(), 'agora,depois,depois');
  eu.diario = [{ id: '2026-12-10', vies: 'Alta' }];
  assert.equal(ver(), 'feito,agora,depois');
  eu.trades = [op('2026-12-10', null, { aberta: true })];
  assert.equal(ver(), 'feito,agora,depois', 'com uma operação aberta ainda se está a operar');
  eu.trades = [op('2026-12-10', 1)];
  assert.equal(ver(), 'feito,feito,agora');
  eu.diario[0].revisao = rev();
  assert.equal(ver(), 'feito,feito,feito');
  eu.diario = [];
  assert.equal(ver(), 'saltado,feito,agora', 'operou sem plano: esse passo já passou');
});

test('a revisão pede os quatro toques e diz qual falta', () => {
  const { di, eu } = novo();
  const e = di.novaRevisao(di.dia('2026-12-10'));
  assert.equal(e.plano, 'sem', 'sem plano escrito, a resposta já vem dada');
  assert.equal(di.validar(e).campo, 'cabeca');
  Object.assign(e, { cabeca: 'calma', fim: 'neutro' });
  assert.equal(di.validar(e).campo, 'quebrou');
  e.quebrou = 'sim';
  assert.equal(di.validar(e).campo, 'quebras');
  e.quebras = ['Afastei o stop'];
  assert.equal(di.validar(e), null);
  e.licao = '  Esperar o fecho.  ';
  di.guardar(e, '2026-12-10');
  assert.equal(eu.diario[0].revisao.licao, 'Esperar o fecho.');
  assert.deepEqual(simples(di.novaRevisao(di.dia('2026-12-10')).quebras), ['Afastei o stop']);
  e.quebrou = 'nao';
  di.guardar(e, '2026-12-10');
  assert.deepEqual(simples(eu.diario[0].revisao.quebras), [], 'dizer que não quebrou limpa as marcadas');
});

test('as comparações só aparecem com dias que cheguem dos dois lados', () => {
  const { di, eu } = novo();
  const d = (n) => `2026-11-${String(n).padStart(2, '0')}`;
  eu.trades = [2, 3, 4, 5, 6, 9, 10].map((n, i) => op(d(n), i < 3 ? 2 : -1));
  eu.trades.push(op('2026-10-01', -5));
  eu.diario = [2, 3, 4].map((n) => ({ id: d(n), regra: 'x', revisao: rev() })).concat([5, 6].map((n) => ({ id: d(n), revisao: rev({ cabeca: 'agitada' }) })));
  let r = di.dizem(di.dias());
  assert.deepEqual(simples(r.lista.map((x) => x.id)), ['plano']);
  assert.deepEqual(simples(r.lista[0].lados.map((l) => [l.n, l.media])), [[3, 2], [4, -1]], 'outubro é de antes do diário e não conta');
  eu.diario.push({ id: d(9), revisao: rev({ cabeca: 'agitada', quebras: ['Afastei o stop'] }) });
  r = di.dizem(di.dias());
  assert.deepEqual(simples(r.lista.map((x) => x.id)).sort(), ['cabeca', 'plano']);
});

test('a lição vem de dias anteriores e muda de dia para dia', () => {
  const { di, eu } = novo();
  assert.equal(di.licao(di.dias(), '2026-12-10'), null);
  eu.diario = ['07', '08', '10'].map((n) => ({ id: `2026-12-${n}`, revisao: rev({ licao: 'L' + n }) }));
  const ver = (h) => di.licao(di.dias(), h).revisao.licao;
  assert.notEqual(ver('2026-12-09'), ver('2026-12-10'));
  assert.notEqual(ver('2026-12-10'), 'L10', 'a de hoje não volta hoje');
});

test('o mês começa à segunda e a semana tem cinco dias', () => {
  const { di, eu } = novo();
  const m = di.mes(2026, 11, di.dias());
  assert.equal(m.filter((x) => !x).length, 1, 'o dia 1 de dezembro de 2026 é uma terça');
  assert.equal(m.length, 32);
  assert.deepEqual(simples(di.semana(di.dias(), '2026-12-13').map((x) => x.data)), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']);
  eu.trades = [op('2026-12-12', 1)];
  assert.equal(di.semana(di.dias(), '2026-12-13').length, 6, 'quem operou ao sábado vê o sábado');
});

test('planeia-se o próximo dia útil', () => {
  const { di, eu } = novo();
  assert.equal(di.paraPlanear('2026-12-13'), '2026-12-14');
  assert.equal(di.paraPlanear('2026-12-10'), '2026-12-10');
  eu.diario = [{ id: '2026-12-11', revisao: rev() }];
  assert.equal(di.paraPlanear('2026-12-11'), '2026-12-14', 'sexta revista, planeia-se segunda');
});

test('o fim de semana dos futuros conta-se em Nova Iorque', () => {
  const { di } = novo();
  const m = di.mercado(new Date('2026-12-13T09:00:00Z'));
  assert.equal(m.fimDeSemana, true);
  assert.equal(m.abre.toISOString(), '2026-12-13T23:00:00.000Z');
  assert.equal(di.mercado(new Date('2026-07-12T09:00:00Z')).abre.toISOString(), '2026-07-12T22:00:00.000Z', 'no verão de lá é uma hora mais cedo');
  assert.equal(di.mercado(new Date('2026-12-14T15:00:00Z')).janela, 'Nova Iorque manhã');
  assert.equal(di.mercado(new Date('2026-12-14T22:30:00Z')).aberto, false, 'a pausa das 17h');
  assert.equal(di.mercado(new Date('2026-12-11T22:30:00Z')).fimDeSemana, true);
});

test('o mesmo dia em dois aparelhos junta-se por partes', () => {
  const { KA, eu } = novo();
  /* O telemóvel tem o plano da manhã; o computador fez a revisão à noite. */
  eu.diario = [{ id: '2026-12-10', vies: 'Alta', regra: 'Duas', em: { plano: '2026-12-10T07:00:00Z' } }];
  KA.sync.recuperarMinhaPasta({ id: eu.id, perfil: { nome: 'Teste' }, diario: [
    { id: '2026-12-10', vies: 'Baixa', regra: 'Uma', revisao: rev({ licao: 'A' }), em: { plano: '2026-12-10T08:00:00Z', revisao: '2026-12-10T20:00:00Z' } }] });
  assert.equal(eu.diario.length, 1);
  assert.equal(eu.diario[0].vies, 'Baixa', 'fica o plano mais recente');
  assert.equal(eu.diario[0].revisao.licao, 'A', 'a revisão do outro aparelho não se perde');
  /* E um que foi apagado depois não volta. */
  eu.diario = [{ id: '2026-12-09', semOperar: null, em: { semOperar: '2026-12-10T10:00:00Z' } }];
  KA.sync.recuperarMinhaPasta({ id: eu.id, perfil: { nome: 'Teste' }, diario: [{ id: '2026-12-09', semOperar: { como: 'folga' }, em: { semOperar: '2026-12-09T10:00:00Z' } }] });
  assert.equal(eu.diario[0].semOperar, null);
});

test('guardar marca a hora de cada parte', () => {
  const { KA, eu } = novo();
  KA.dia.guardar({ vies: 'Alta' }, '2026-12-10');
  KA.dia.guardar({ checks: [true] }, '2026-12-10');
  assert.deepEqual(Object.keys(eu.diario[0].em).sort(), ['checks', 'plano']);
});
