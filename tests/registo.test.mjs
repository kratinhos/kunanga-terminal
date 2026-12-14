// O registo de uma operação ou de um dia sem operar: contas, validação, rascunhos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

const simples = (o) => JSON.parse(JSON.stringify(o));
function novo() {
  const KA = carregar([...NUCLEO, 'js/core/dia.js', 'js/core/registo.js', 'js/core/habitos.js']);
  KA.state.root = { versao: 1, mentor: { nome: 'M' }, sessao: {}, alunos: [], pacotes: [], aulas: [] };
  const eu = KA.ALUNO_VAZIO('Teste');
  KA.state.root.alunos.push(eu);
  KA.state.root.sessao = { papel: 'aluno', alunoId: eu.id };
  KA.state.guardar = KA.state.guardarJa = () => {};
  return { KA, rg: KA.registo, st: KA.state, eu };
}

test('a entrada guarda-se aberta e sem resultado', () => {
  const { rg } = novo();
  const e = rg.novo({ ativo: ' mnq ', entrada: '17250,25', stop: '17235', alvo: '17280,75' });
  assert.equal(rg.validar(e), null);
  const t = rg.operacao(e);
  assert.equal(t.ativo, 'MNQ');
  assert.equal(t.aberta, true);
  assert.equal(t.r, null);
  assert.equal(t.plano, '');
  assert.equal(t.emDiferido, false);
  assert.equal(t.precoAlvo, 17280.75);
  assert.equal(t.confianca, null, 'a confiança só se grava se a pessoa a disser');
  assert.equal(rg.calcular(e).planeado, 2);
});

test('sem ativo, sem entrada ou sem resultado não se guarda', () => {
  const { rg } = novo();
  assert.equal(rg.validar(rg.novo()).campo, 'ativo');
  assert.equal(rg.validar(rg.novo({ ativo: 'ES' })).campo, 'entrada');
  assert.equal(rg.validar(rg.novo({ ativo: 'ES', fechada: true })).campo, 'r');
  assert.equal(rg.validar(rg.novo({ ativo: 'ES', fechada: true, r: 'abc' })).campo, 'r');
  assert.equal(rg.validar(rg.novo({ ativo: 'ES', fechada: true, res: 'nulo' })), null);
});

test('o R sai dos preços, com sinal, nas duas direções', () => {
  const { rg } = novo();
  const c = (o) => rg.calcular(rg.novo({ fechada: true, ...o }));
  assert.equal(c({ entrada: '100', stop: '98', saida: '103' }).r, 1.5);
  assert.equal(c({ direcao: 'Venda', entrada: '100', stop: '102', saida: '103' }).r, -1.5);
  assert.match(c({ entrada: '100', stop: '101' }).erro, /stop está do lado errado/);
  assert.match(c({ direcao: 'Venda', entrada: '100', stop: '102', alvo: '101' }).erro, /alvo está do lado errado/);
  assert.equal(rg.calcular(rg.novo({ entrada: '100', stop: '98', saida: '103' })).r, null, 'aberta não tem resultado');
});

test('corrigir não perde o que a janela não mostra nem mexe no que não se tocou', () => {
  const { rg } = novo();
  const t = { id: 'x1', aberta: false, data: '2026-12-01', hora: '', ativo: 'NQ', direcao: 'Venda', contratos: 2, precoEntrada: 100, precoStop: 101,
    precoSaida: 98, r: -1.25, usd: -40, plano: '', checklist: [], fases: { Entrada: ['img:1'] }, origem: 'mt5', posicao: 77, rEstimado: true };
  const f = simples(rg.operacao(rg.deOperacao(t), t));
  assert.equal(f.origem, 'mt5');
  assert.equal(f.posicao, 77);
  assert.equal(f.r, -1.25);
  assert.equal(f.plano, '', 'uma importada sem resposta não passa a ter seguido o plano');
  assert.deepEqual(f.checklist, []);
  assert.deepEqual(f.fases.Entrada, ['img:1']);
  assert.deepEqual(t.fases, { Entrada: ['img:1'] });
});

test('a operação por fechar abre no fecho', () => {
  const { rg } = novo();
  const e = rg.deOperacao({ id: 'a', aberta: true, ativo: 'ES', direcao: 'Compra', precoEntrada: 10, precoStop: 9, data: '2026-12-01', emDiferido: false });
  assert.equal(e.fechada, true);
  assert.equal(e.r, '');
  const t = rg.operacao(Object.assign(e, { r: '2' }), { id: 'a', aberta: true, emDiferido: false });
  assert.equal(t.aberta, false);
  assert.equal(t.r, 2);
  assert.equal(t.emDiferido, false);
});

test('a janela do mercado segue a hora de Nova Iorque', () => {
  const { rg } = novo();
  const em = (iso) => { const d = new Date(iso), p = (n) => String(n).padStart(2, '0');
    return rg.janelaDaHora(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, `${p(d.getHours())}:${p(d.getMinutes())}`); };
  assert.equal(em('2026-12-10T08:30:00Z'), 'Londres');
  assert.equal(em('2026-12-10T14:30:00Z'), 'Nova Iorque manhã');
  assert.equal(em('2026-07-10T13:30:00Z'), 'Nova Iorque manhã');
  assert.equal(em('2026-12-10T18:30:00Z'), 'Nova Iorque tarde');
  assert.equal(em('2026-12-10T23:30:00Z'), 'Ásia');
  assert.equal(rg.janelaDaHora('2026-12-10', ''), '');
});

test('o rascunho retoma-se, fica na pasta de cada aluno e não leva imagens por extenso', () => {
  const { KA, rg, st } = novo();
  const e = rg.novo({ ativo: 'mgc' });
  e.fases.Entrada.push('img:7', 'data:image/webp;base64,AAAA');
  rg.rascunhos.guardar('novo', e);
  const r = rg.rascunhos.ler('novo');
  assert.equal(r.estado.ativo, 'mgc');
  assert.deepEqual(simples(r.estado.fases.Entrada), ['img:7']);
  assert.match(rg.rascunhos.titulo(r), /^MGC · Compra/);

  const outro = KA.ALUNO_VAZIO('Outro');
  st.root.alunos.push(outro);
  st.root.sessao.alunoId = outro.id;
  assert.equal(rg.rascunhos.lista().length, 0);
  st.root.sessao.alunoId = st.root.alunos[0].id;
  rg.rascunhos.apagar('novo');
  assert.equal(rg.rascunhos.lista().length, 0);
});

test('o rascunho de uma operação apagada deixa de aparecer', () => {
  const { rg, eu } = novo();
  eu.trades.push({ id: 't1', ativo: 'ES' });
  rg.rascunhos.guardar('t1', rg.deOperacao(eu.trades[0]));
  assert.equal(rg.rascunhos.lista().length, 1);
  eu.trades.length = 0;
  assert.equal(rg.rascunhos.lista().length, 0);
});

test('um dia sem operar junta-se ao plano desse dia e sai se afinal houve operação', () => {
  const { KA, rg, eu } = novo();
  KA.dia.guardar({ vies: 'Alta' }, '2026-12-03');
  const e = rg.novo({ aba: 'dia', dData: '2026-12-03', dMotivos: ['Hesitei'] });
  assert.equal(rg.validar(e).campo, 'dComo');
  e.dComo = 'perdido';
  assert.equal(rg.validar(e), null);
  KA.dia.guardar({ semOperar: rg.semOperar(e) }, e.dData);
  assert.equal(eu.diario.length, 1);
  assert.equal(eu.diario[0].vies, 'Alta');
  assert.equal(KA.dia.semOperar().length, 1);
  assert.equal(rg.deDia(eu.diario[0]).dComo, 'perdido');

  eu.trades.push({ id: 't', data: '2026-12-03' });
  assert.equal(KA.dia.semOperar().length, 0);
  assert.match(rg.validar(e).texto, /1 operação registada/);
  eu.trades.length = 0;

  KA.dia.apagarSemOperar('2026-12-03');
  assert.equal(KA.dia.semOperar().length, 0);
  const junto = KA.sync.juntarPorId(eu.diario, [{ id: '2026-12-03', semOperar: { como: 'perdido' } }]);
  assert.equal(junto[0].semOperar, null, 'o outro aparelho não o volta a trazer');
});

test('a operação planeada guarda-se sem entrada, fica fora das contas e passa a aberta quando se entra', () => {
  const { rg, KA } = novo();
  const e = rg.novo({ ativo: 'eurusd', planeada: true, direcao: 'Venda', stop: '1,0850', alvo: '1,0790' });
  assert.equal(rg.validar(e), null, 'o plano não precisa do preço de entrada');
  const t = rg.operacao(e);
  assert.equal(t.aberta, true);
  assert.equal(t.planeada, true);
  assert.equal(t.r, null);
  // Ao reabrir, mostra "A planear" e não o fecho.
  const de = rg.deOperacao(Object.assign({ id: 'p1' }, simples(t)));
  assert.equal(de.planeada, true);
  assert.equal(de.fechada, false);
  // "Já entrei": deixa de ser plano e passa a pedir a entrada.
  Object.assign(de, { planeada: false });
  assert.equal(rg.validar(de).campo, 'entrada');
  de.entrada = '1,0820';
  const entrou = rg.operacao(de, t);
  assert.equal(entrou.aberta, true);
  assert.equal(entrou.planeada, false);
  // Um plano não conta para o máximo de operações do dia.
  KA.state.db.metas = { maxDia: 1 };
  KA.state.db.trades = [Object.assign({ id: 'p2', data: KA.u.hoje() }, simples(t))];
  assert.equal(KA.habitos.pausa(KA.state.db).livre, true);
});

test('a lista de ativos põe primeiro os da pessoa e traz os mercados todos', () => {
  const { rg } = novo();
  const l = simples(rg.sugestoesAtivos(['mnq', 'NASDAQ', 'MNQ']));
  assert.deepEqual(l[0], ['MNQ', 'Futuro · Micro E-mini Nasdaq 100']);
  assert.deepEqual(l[1], ['NASDAQ', 'Já usaste']);
  assert.equal(l.filter(([c]) => c === 'MNQ').length, 1, 'sem repetidos');
  const mercados = new Set(l.slice(2).map(([, d]) => d.split(' · ')[0]));
  ['Forex', 'Índice', 'Futuro', 'Matéria-prima', 'Ação', 'Cripto', 'Sintético (Deriv)'].forEach((m) => assert.ok(mercados.has(m), m));
  assert.ok(l.some(([c]) => c === 'XAUUSD'));
});
