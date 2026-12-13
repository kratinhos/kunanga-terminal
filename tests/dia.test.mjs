// O dia (plano, checklist, sessão) e a comparação dos últimos 30 dias.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

const plano = (o) => JSON.parse(JSON.stringify(o));
function novo() {
  const KA = carregar([...NUCLEO, 'js/core/dia.js']);
  KA.state.root = { versao: 1, mentor: { nome: 'M' }, sessao: {}, alunos: [], pacotes: [], aulas: [] };
  const eu = KA.ALUNO_VAZIO('Teste');
  KA.state.root.alunos.push(eu);
  KA.state.root.sessao = { papel: 'aluno', alunoId: eu.id };
  KA.state.guardar = KA.state.guardarJa = () => {};
  return { KA, eu: KA.state.alunoAtivo() };
}

test('o plano e a checklist ficam no mesmo registo do dia', () => {
  const { KA, eu } = novo();
  KA.dia.guardar({ vies: 'Alta', regra: 'Duas no máximo' });
  KA.dia.marcar(1, true);
  assert.equal(eu.diario.length, 1);
  assert.equal(eu.diario[0].id, KA.u.hoje());
  assert.equal(KA.dia.checklist().filter((x) => x.feito).length, 1);
  assert.equal(KA.dia.checklist()[1].feito, true);
  assert.equal(KA.dia.de().regra, 'Duas no máximo');
});

test('ler um dia sem registo não cria nada', () => {
  const { KA, eu } = novo();
  assert.equal(KA.dia.temPlano(KA.dia.de('2026-01-05')), false);
  assert.equal(eu.diario.length, 0);
});

test('os minutos da sessão param quando ela termina', () => {
  const { KA } = novo();
  const d = { inicio: '2026-12-12T09:00:00Z', fim: '' };
  assert.equal(KA.dia.minutos(d, new Date('2026-12-12T10:35:00Z')), 95);
  assert.equal(KA.dia.minutos({ ...d, fim: '2026-12-12T09:40:00Z' }, new Date('2026-12-12T18:00:00Z')), 40);
  assert.equal(KA.dia.minutos({ inicio: '', fim: '' }), 0);
});

test('dois aparelhos juntam os dias e fica a versão local do mesmo dia', () => {
  const { KA, eu } = novo();
  eu.trades = [{ id: 't1', r: 1 }];
  eu.diario = [{ id: '2026-12-11', regra: 'local' }];
  KA.sync.recuperarMinhaPasta({ id: eu.id, perfil: { nome: 'Teste' }, diario: [{ id: '2026-12-11', regra: 'nuvem' }, { id: '2026-12-10', regra: 'antigo' }] });
  assert.deepEqual(plano(eu.diario).sort((a, b) => a.id.localeCompare(b.id)), [{ id: '2026-12-10', regra: 'antigo' }, { id: '2026-12-11', regra: 'local' }]);
});

test('as contas voltam a um aparelho vazio, mas uma conta apagada não ressuscita', () => {
  const a = novo();
  a.KA.sync.recuperarMinhaPasta({ id: a.eu.id, perfil: { nome: 'Teste' }, contasTrading: [{ id: 'c1', nome: 'Mesa' }] });
  assert.equal(a.eu.contasTrading.length, 1);
  const b = novo();
  b.eu.trades = [{ id: 't1', r: 1 }];
  b.KA.sync.recuperarMinhaPasta({ id: b.eu.id, perfil: { nome: 'Teste' }, contasTrading: [{ id: 'c1', nome: 'Mesa' }] });
  assert.equal(b.eu.contasTrading.length, 0);
});

test('os últimos 30 dias separam-se do resto', () => {
  const { KA } = novo();
  const op = (dias, r) => ({ data: KA.u.diasAtras(dias), r });
  const x = KA.insights.recente([op(2, 2), op(29, -1), op(30, 1), op(60, -1), op(90, -1)]);
  assert.equal(x.dentro.n, 2);
  assert.equal(x.dentro.acerto, 50);
  assert.equal(x.dentro.rr, 2);
  assert.equal(x.antes.n, 3);
  assert.equal(x.total.fator, 1);
  assert.equal(KA.insights.recente([op(1, 1)]).total.rr, null);
  assert.equal(KA.insights.recente([]).total.acerto, null);
});
