// A semana: as contas dos dias, o foco que passa de uma para a outra e o balanço.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

const simples = (o) => JSON.parse(JSON.stringify(o));
function novo() {
  const KA = carregar([...NUCLEO, 'js/core/dia.js', 'js/core/registo.js', 'js/core/diario.js', 'js/core/semana.js']);
  KA.state.root = { versao: 1, mentor: { nome: 'M' }, sessao: {}, alunos: [], pacotes: [], aulas: [] };
  const eu = KA.ALUNO_VAZIO('Teste');
  KA.state.root.alunos.push(eu);
  KA.state.root.sessao = { papel: 'aluno', alunoId: eu.id };
  KA.state.guardar = KA.state.guardarJa = () => {};
  const juntar = (seg, hoje) => KA.semana.juntar(seg, KA.diario.dias(), hoje);
  return { KA, sem: KA.semana, eu, juntar };
}
const op = (data, r, o) => Object.assign({ id: data + r + Math.random(), data, hora: '10:00', r, ativo: 'MNQ' }, o);
const rev = (o) => Object.assign({ plano: 'sim', cabeca: 'calma', fim: 'neutro', quebras: [], bem: '', mudar: '', licao: '' }, o);
const balanco = (o) => Object.assign({ nota: 'bem', foco: '', repetir: '', parar: '', proximo: '' }, o);

test('a semana começa à segunda e diz-se por extenso, mesmo ao passar de mês e de ano', () => {
  const { sem } = novo();
  assert.equal(sem.de('2026-12-13'), '2026-12-07', 'o domingo ainda é da mesma semana');
  assert.equal(sem.de('2026-12-14'), '2026-12-14');
  assert.equal(sem.mover('2026-12-28', 1), '2027-01-04');
  assert.equal(sem.porExtenso('2026-12-07'), '7 a 13 de dezembro');
  assert.equal(sem.porExtenso('2026-12-28'), '28 de dezembro a 3 de janeiro');
});

test('soma os dias, e os que ainda não chegaram não contam como falta', () => {
  const { eu, juntar } = novo();
  eu.trades = [op('2026-12-07', 2), op('2026-12-07', -1), op('2026-12-08', -1.5), op('2026-12-09', null, { aberta: true }), op('2026-12-14', 9)];
  eu.diario = [{ id: '2026-12-07', regra: 'x', revisao: rev({ quebras: ['Afastei o stop'], licao: 'A' }) }, { id: '2026-12-08', revisao: rev({ quebras: ['Afastei o stop', 'Operações a mais'] }) }, { id: '2026-12-11', regra: 'y' }];
  const x = juntar('2026-12-07', '2026-12-09');
  assert.deepEqual([x.n, x.r, x.ganhos, x.abertas], [3, -0.5, 1, 1]);
  assert.deepEqual([x.uteis, x.planeados, x.revistos], [3, 1, 2], 'o plano de sexta ainda não conta');
  assert.deepEqual(simples(x.quebras), [{ nome: 'Afastei o stop', vezes: 2 }, { nome: 'Operações a mais', vezes: 1 }]);
  assert.deepEqual(simples(x.licoes), [{ data: '2026-12-07', texto: 'A' }]);
  assert.equal(x.atual, true);
});

test('uma semana vazia não inventa números', () => {
  const { sem, juntar } = novo();
  const x = juntar('2026-12-07', '2026-12-13');
  assert.deepEqual([x.n, x.r, x.acerto, x.media, x.balanco, x.foco], [0, 0, 0, 0, null, '']);
  assert.equal(x.lista.length, 5, 'o fim de semana só aparece com registo');
  assert.equal(sem.comAlgo(x), false);
});

test('o foco escreve-se numa semana e aparece na seguinte', () => {
  const { sem } = novo();
  const e = sem.novo('2026-11-30');
  assert.equal(sem.validar(e, '2026-11-30').campo, 'nota', 'sem foco anterior, só se pede a nota');
  sem.guardar(Object.assign(e, { nota: 'bem', proximo: '  Duas por dia.  ' }), '2026-11-30');
  assert.equal(sem.foco('2026-12-07'), 'Duas por dia.');
  const f = Object.assign(sem.novo('2026-12-07'), { nota: 'normal' });
  assert.equal(sem.validar(f, '2026-12-07').campo, 'foco', 'com foco, é preciso dizer se se cumpriu');
  assert.equal(sem.validar(Object.assign(f, { foco: 'sim' }), '2026-12-07'), null);
});

test('um balanço não faz da segunda-feira um dia de diário', () => {
  const { KA, sem, eu } = novo();
  sem.guardar(balanco({ proximo: 'x' }), '2026-11-30');
  assert.equal(KA.diario.dias().size, 0);
  assert.equal(KA.diario.sequencia(KA.diario.dias()).n, 0);
  assert.deepEqual(simples(sem.anteriores('2026-12-07', KA.diario.dias())), ['2026-11-30']);
  eu.trades = [op('2026-11-18', 1)];
  assert.deepEqual(simples(sem.anteriores('2026-12-07', KA.diario.dias())), ['2026-11-30', '2026-11-16']);
});

test('o balanço e o dia de segunda, escritos em aparelhos diferentes, ficam os dois', () => {
  const { KA, eu } = novo();
  eu.diario = [{ id: '2026-12-07', regra: 'Duas', em: { plano: '2026-12-07T07:00:00Z' } }];
  KA.sync.recuperarMinhaPasta({ id: eu.id, perfil: { nome: 'Teste' }, diario: [{ id: '2026-12-07', semana: balanco({ proximo: 'Foco' }), em: { semana: '2026-12-11T18:00:00Z' } }] });
  assert.equal(eu.diario[0].regra, 'Duas');
  assert.equal(eu.diario[0].semana.proximo, 'Foco');
  KA.sync.recuperarMinhaPasta({ id: eu.id, perfil: { nome: 'Teste' }, diario: [{ id: '2026-12-07', semana: balanco({ proximo: 'Antigo' }), em: { semana: '2026-12-11T09:00:00Z' } }] });
  assert.equal(eu.diario[0].semana.proximo, 'Foco', 'a versão mais antiga não ganha');
});
