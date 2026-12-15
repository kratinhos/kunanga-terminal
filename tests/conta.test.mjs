// A conta MT5 comparada com o journal (core/conciliar.js e core/conta.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

const MODULOS = NUCLEO.concat(['js/core/traders-demo.js', 'js/core/conciliar.js', 'js/core/contas-trading.js', 'js/core/conta.js']);

/** Uma posição da conta aberta à hora local indicada. */
function posicao(o) {
  const abre = new Date(`${o.data}T${o.hora}:00`);
  return Object.assign({
    ticket: String(o.ticket), conta: '123', ativo: 'EURUSDm', direcao: 'Compra', volume: 1,
    abertura: abre.toISOString(), fecho: new Date(abre.getTime() + 30 * 60000).toISOString(),
    precoEntrada: 1.1000, precoSaida: 1.1020, slInicial: 1.0990, slFinal: 1.0990, lucro: 200, mfe: 0.0025, mae: 0.0004
  }, o, { ticket: String(o.ticket) });
}
const trade = (o) => Object.assign({
  id: 't' + Math.random(), data: '2026-10-05', hora: '10:00', ativo: 'EURUSD', direcao: 'Compra',
  contratos: 1, precoEntrada: 1.1000, precoStop: 1.0990, precoSaida: 1.1020, r: 2, usd: 200, aberta: false
}, o);

test('os nomes das corretoras contam como o mesmo ativo', () => {
  const KA = carregar(MODULOS);
  const n = KA.conciliar.normAtivo;
  assert.equal(n('EURUSDm'), 'EURUSD');
  assert.equal(n('EURUSD.r'), 'EURUSD');
  assert.equal(n('XAUUSD+'), n('GOLD'));
  assert.equal(n('US100.cash'), n('MNQ'));
  assert.equal(n('MNQZ5'), n('NAS100'));
  assert.equal(n('US500m'), n('MES'));
  assert.notEqual(n('EURUSD'), n('GBPUSD'));
});

test('emparelha pela hora e aponta o que difere da conta', () => {
  const KA = carregar(MODULOS);
  const ops = [
    posicao({ ticket: 1, data: '2026-10-05', hora: '10:04', precoSaida: 1.1008, lucro: 80 }),   // saiu a +0,8R
    posicao({ ticket: 2, data: '2026-10-05', hora: '15:00', slInicial: null, slFinal: null }),    // sem stop
    posicao({ ticket: 3, data: '2026-10-06', hora: '09:00', direcao: 'Venda', precoSaida: 1.1015, slInicial: 1.1010, slFinal: 1.1020, lucro: -150 })
  ];
  const trades = [
    trade({ hora: '10:00' }),                                    // diz +2R; a conta fechou em +0,8R
    trade({ hora: '15:02' }),                                    // stop no journal, não na conta
    trade({ data: '2026-10-06', hora: '11:00', ativo: 'GBPUSD' }) // não existe na conta
  ];
  const c = KA.conciliar.conciliar(trades, ops);
  assert.equal(c.pares.length, 2);
  assert.equal(c.soNaConta.length, 1, 'a venda do dia 6 nunca foi registada');
  assert.equal(c.soNaConta[0].ticket, '3');
  assert.equal(c.soNoJournal.length, 1);

  const p1 = c.pares.find((p) => p.op.ticket === '1');
  assert.equal(p1.trade, trades[0]);
  assert.equal(p1.rReal, 0.8);
  assert.ok(p1.diferencas.some((d) => d.campo === 'resultado' && d.tom === 'risco'));
  const p2 = c.pares.find((p) => p.op.ticket === '2');
  assert.ok(p2.diferencas.some((d) => d.campo === 'stop' && /sem stop/.test(d.texto)));

  assert.ok(KA.conciliar.stopAfastado(ops[2]), 'a venda abriu com stop a 1,1010 e fechou com ele a 1,1020');
  const s = c.resumo;
  assert.equal(s.stopMovido, 1);
  assert.equal(s.semStop, 1);
  assert.equal(Math.round(s.taxaRegisto), 67);
  const titulos = KA.conciliar.achados(c).map((a) => a.titulo);
  assert.ok(titulos.includes('Há operações na conta que não estão no journal'));
  assert.ok(titulos.includes('O stop é afastado depois de entrar'));
});

test('uma operação a mais de 20 minutos não emparelha, e cada posição serve uma só', () => {
  const KA = carregar(MODULOS);
  const ops = [posicao({ ticket: 1, data: '2026-10-05', hora: '10:00' })];
  const c = KA.conciliar.conciliar([trade({ hora: '10:25' }), trade({ hora: '10:30' })], ops);
  assert.equal(c.pares.length, 0);
  const c2 = KA.conciliar.conciliar([trade({ hora: '10:05' }), trade({ hora: '10:02' })], ops);
  assert.equal(c2.pares.length, 1);
  assert.equal(c2.pares[0].trade.hora, '10:02', 'fica a mais próxima');
});

test('as importadas da conta emparelham pelo ticket, sem duplicar', () => {
  const KA = carregar(MODULOS);
  const op = posicao({ ticket: 99, data: '2026-10-05', hora: '10:00' });
  const t = KA.conciliar.paraTrade(op);
  assert.equal(t.r, 2);
  assert.equal(t.importada.ticket, '99');
  t.hora = '13:00';   // mesmo com a hora mudada no journal
  const c = KA.conciliar.conciliar([t], [op]);
  assert.equal(c.pares.length, 1);
  assert.equal(c.pares[0].origem, 'ticket');
});

test('corrigir com a conta copia os números reais', () => {
  const KA = carregar(MODULOS);
  const op = posicao({ ticket: 5, data: '2026-10-05', hora: '10:00', precoEntrada: 1.1002, precoSaida: 1.1012, lucro: 100, volume: 2 });
  const t = KA.conciliar.corrigir(trade({}), op);
  assert.equal(t.precoEntrada, 1.1002);
  assert.equal(t.contratos, 2);
  assert.equal(t.usd, 100);
  assert.equal(t.r, 0.83);
  assert.equal(t.conta.ticket, '5');
});

test('a Análise com a conta usa os números verificados e conta as posições fora do journal', () => {
  const KA = carregar(MODULOS);
  const ops = [
    posicao({ ticket: 1, data: '2026-10-05', hora: '10:00', precoSaida: 1.1008, lucro: 80 }),
    posicao({ ticket: 2, data: '2026-10-06', hora: '09:00', precoSaida: 1.0990, lucro: -100 })
  ];
  const trades = [trade({ hora: '10:00' })];
  const c = KA.conciliar.conciliar(trades, ops);
  const v = KA.conciliar.verificadas(trades, c, ops);
  assert.equal(v.length, 2);
  assert.equal(v.find((x) => !x.soNaConta).r, 0.8);
  assert.equal(v.find((x) => x.soNaConta).r, -1);
  assert.equal(trades[0].r, 2, 'o journal não é alterado');
});

test('modo automático: as posições da conta entram no journal uma vez', () => {
  const KA = carregar(MODULOS);
  KA.state.carregar('db');
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Teste'), { id: 'aluno1' }));
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'aluno1' };
  KA.conta._ops.aluno1 = [posicao({ ticket: 1, data: '2026-10-05', hora: '10:00' }), posicao({ ticket: 2, data: '2026-10-06', hora: '10:00' })];
  KA.conta.definirModo('manual');
  assert.equal(KA.conta.aplicarAutomatico(), 0, 'no modo manual a conta não escreve');
  KA.conta.definirModo('automatico');
  assert.equal(KA.conta.aplicarAutomatico(), 2);
  assert.equal(KA.state.db.trades.length, 2);
  assert.equal(KA.conta.aplicarAutomatico(), 0, 'à segunda não duplica');
});

test('os traders de demonstração têm conta: a Marta bate certo, o Jorge não', () => {
  const KA = carregar(MODULOS);
  const [marta, jorge] = KA.tradersDemo();
  const cm = KA.conciliar.conciliar(marta.trades, KA.tradersDemo.conta(marta));
  const cj = KA.conciliar.conciliar(jorge.trades, KA.tradersDemo.conta(jorge));
  assert.ok(cm.resumo.taxaRegisto >= 95 && cm.resumo.precisao >= 90);
  assert.ok(cj.resumo.soNaConta > 20);
  assert.ok(cj.resumo.desvio > 5, 'o journal do Jorge é mais otimista do que a conta');
  assert.ok(cj.resumo.stopMovido > 10);
  assert.ok(KA.conciliar.achados(cm).some((a) => a.tom === 'ok'));
  assert.ok(KA.conciliar.achados(cj).filter((a) => a.tom === 'risco').length >= 2);
});

test('contas de trading: criar, encontrar pelo número MT5 e filtrar operações', () => {
  const KA = carregar(MODULOS);
  KA.state.carregar('db');
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Teste'), { id: 'aluno2' }));
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'aluno2' };
  const ct = KA.contasTrading;
  const ftmo = ct.nova({ nome: 'FTMO 100k', tipo: 'Financiada', numero: '5104 2287' });
  assert.throws(() => ct.nova({ nome: 'ftmo 100K' }), /Já tens/);
  assert.throws(() => ct.nova({ nome: '  ' }), /nome/);
  assert.equal(ct.porNumero('51042287').id, ftmo.id, 'os espaços no número não contam');
  const nova = ct.garantirMt5('99887766', { corretora: 'XM Global Limited', tipo: 'real' });
  assert.equal(nova.nome, 'XM 99887766');
  assert.equal(nova.tipo, 'Real');
  assert.equal(ct.garantirMt5('99887766').id, nova.id, 'não cria duas vezes');
  const trades = [{ contaId: ftmo.id }, { contaId: nova.id }, {}];
  assert.equal(ct.filtrar(trades, ftmo.id).length, 1);
  assert.equal(ct.filtrar(trades, '-').length, 1);
  assert.equal(ct.filtrar(trades, '').length, 3);
});

test('modo automático: as posições entram na conta do seu número, e outras contas ficam fora da comparação', () => {
  const KA = carregar(MODULOS);
  KA.state.carregar('db');
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Teste'), { id: 'aluno3' }));
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'aluno3' };
  const outra = KA.contasTrading.nova({ nome: 'cTrader demo', tipo: 'Demo' });
  KA.state.db.trades.push({ id: 'x', data: '2026-10-05', hora: '12:00', ativo: 'GBPUSD', direcao: 'Venda', r: 1, contaId: outra.id });
  KA.conta._ops.aluno3 = [posicao({ ticket: 7, conta: '123', data: '2026-10-05', hora: '10:00' })];
  KA.conta.definirModo('automatico');
  assert.equal(KA.conta.aplicarAutomatico(), 1);
  const nova = KA.state.db.trades.find((t) => t.importada);
  assert.equal(KA.contasTrading.porId(nova.contaId).numero, '123');
  assert.equal(KA.conta.conciliacao().soNoJournal.length, 0, 'a operação da cTrader não conta como "só no journal"');
});

test('Contas usa a conta ligada: uma perda por registar conta nos limites da mesa', () => {
  const KA = carregar(MODULOS.concat(['js/core/desafio.js']));
  KA.state.carregar('db');
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Teste'), { id: 'aluno4' }));
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'aluno4' };
  const ftmo = KA.contasTrading.nova({ nome: 'FTMO 100k', tipo: 'Avaliação', numero: '123' });
  const semLigacao = KA.contasTrading.nova({ nome: 'Demo', tipo: 'Demo', numero: '999' });
  /* O journal só tem a ganhadora, e diz +200; a conta fechou-a em +80 e tem uma perda de 3000 por registar. */
  KA.state.db.trades.push(trade({ id: 'g1', hora: '10:00', contaId: ftmo.id }));
  KA.state.db.trades.push(trade({ id: 'd1', hora: '12:00', usd: 50, contaId: semLigacao.id }));
  KA.conta._ops.aluno4 = [
    posicao({ ticket: 1, data: '2026-10-05', hora: '10:00', precoSaida: 1.1008, lucro: 80 }),
    posicao({ ticket: 2, data: '2026-10-06', hora: '09:00', precoSaida: 1.0970, lucro: -3000 })
  ];
  KA.conta.definirModo('manual');

  const f = KA.conta.operacoesDaConta(ftmo);
  assert.equal(f.fonte, 'conta');
  assert.equal(f.trades.length, 2, 'a posição que não está no journal também conta');
  assert.equal(f.trades.reduce((a, t) => a + t.usd, 0), -2920, 'os números são os da corretora');
  assert.equal(KA.state.db.trades.find((t) => t.id === 'g1').usd, 200, 'o journal não é alterado');

  const d = KA.desafio.novo('duas', 100000, '2026-10-01');
  assert.equal(KA.desafio.calcular(d, f.trades, '2026-10-07').saldo, 97080);
  assert.equal(KA.desafio.calcular(d, KA.state.db.trades.filter((t) => t.contaId === ftmo.id), '2026-10-07').saldo, 100200,
    'só com o journal, a perda não aparecia e a conta parecia a ganhar');

  const s = KA.conta.operacoesDaConta(semLigacao);
  assert.equal(s.fonte, 'journal', 'uma conta sem posições recebidas continua a usar o journal');
  assert.equal(s.trades.length, 1);
});

test('desafio: objetivo, dias mínimos, perda diária e passagem de fase', () => {
  const KA = carregar(MODULOS.concat(['js/core/desafio.js']));
  const d = KA.desafio.novo('duas', 100000, '2026-10-01');
  const op = (data, usd) => ({ data, usd, aberta: false });
  let r = KA.desafio.calcular(d, [op('2026-10-02', 4000), op('2026-10-03', 3000)], '2026-10-03');
  assert.equal(r.estado, 'em-curso');
  assert.equal(r.alvo.falta, 3000);
  assert.equal(r.diasOperados, 2);
  r = KA.desafio.calcular(d, [op('2026-10-02', 4000), op('2026-10-03', 3000), op('2026-10-06', 2000), op('2026-10-07', 1500)], '2026-10-07');
  assert.equal(r.estado, 'cumprida', 'objetivo de 10% e 4 dias');
  assert.equal(r.proxima.nome, 'Fase 2');
  KA.desafio.avancar(d, '2026-10-08');
  assert.equal(d.faseAtual, 1);
  r = KA.desafio.calcular(d, [op('2026-10-02', 4000), op('2026-10-09', -5600)], '2026-10-09');
  assert.equal(r.lucroFase, -5600, 'as operações da fase anterior já não contam');
  assert.equal(r.violacao.regra, 'diaria', '5 600 de perda num dia passa os 5% de 100 000');
});

test('desafio: drawdown móvel para no saldo inicial, e o saque recomeça o ciclo', () => {
  const KA = carregar(MODULOS.concat(['js/core/desafio.js']));
  const d = KA.desafio.novo('financiada', 50000, '2026-10-01');
  Object.assign(d, { drawdown: 'fimdodia', perdaMaxPct: 4, paraNoInicial: true, perdaDiariaPct: 10, cicloDias: 14, consistenciaFinPct: 50 });
  const op = (data, usd) => ({ data, usd, aberta: false });
  const lista = [op('2026-10-02', 1000), op('2026-10-03', 3000), op('2026-10-06', 500)];
  let r = KA.desafio.calcular(d, lista, '2026-10-10');
  assert.equal(r.perdaMaxima.piso, 50000, 'a linha subiu até ao saldo inicial e parou');
  assert.equal(r.saque.lucro, 4500);
  assert.equal(r.saque.teu, 3600);
  assert.ok(!r.saque.elegivel, 'o ciclo de 14 dias ainda não passou, e o melhor dia vale 67%');
  r = KA.desafio.calcular(d, lista.concat([op('2026-10-14', 2000)]), '2026-10-15');
  assert.ok(r.saque.elegivel);
  d.saques.push({ data: '2026-10-15', valor: 6500 });
  r = KA.desafio.calcular(d, lista.concat([op('2026-10-14', 2000), op('2026-10-16', 300)]), '2026-10-16');
  assert.equal(r.saque.lucro, 300, 'o lucro conta de novo depois do saque');
  assert.equal(r.saldo, 50300);
  assert.equal(r.saque.proximaData, '2026-10-29');
});

test('desafio: almofada, saque máximo, dias vencedores, sem limite diário e custos', () => {
  const KA = carregar(MODULOS.concat(['js/core/desafio.js']));
  const d = KA.desafio.novo('futuros-fimdodia', 50000, '2026-10-01');
  assert.equal(d.perdaDiariaPct, null, 'este modelo não tem perda diária');
  Object.assign(d, { fases: [{ nome: 'Financiada', alvoPct: null, diasMin: 0 }], faseAtual: 0, cicloDias: 0,
    almofada: 500, saqueMax: 2000, diasLucroMin: 3, lucroMinDia: 150, saqueMin: 250, consistenciaFinPct: null,
    custoInicial: 100, custoMensal: 100, compradaEm: '2026-08-01', financiadaEm: '2026-09-25' });
  const op = (data, usd, contratos) => ({ data, usd, contratos: contratos || 1, aberta: false });
  let r = KA.desafio.calcular(d, [op('2026-10-02', 1200), op('2026-10-03', 100), op('2026-10-06', 2000, 7)], '2026-10-07');
  assert.equal(r.perdaDiaria, null);
  assert.equal(r.saque.disponivel, 2800, 'saldo 53 300 menos o inicial e a almofada de 500');
  assert.equal(r.saque.sacavel, 2000, 'limitado ao saque máximo');
  assert.equal(r.saque.teu, 1800, '90% de 2 000');
  assert.ok(!r.saque.elegivel, 'só 2 dias de 150 ou mais');
  assert.equal(r.acimaContratos, 1);
  assert.equal(r.saque.frequencia, 'a pedido');
  r = KA.desafio.calcular(d, [op('2026-10-02', 1200), op('2026-10-03', 160), op('2026-10-06', 2000)], '2026-10-07');
  assert.ok(r.saque.elegivel);
  d.saques.push({ data: '2026-10-07', valor: 2000, recebidoEm: '2026-10-09', recebido: 1800 });
  r = KA.desafio.calcular(d, [op('2026-10-02', 1200), op('2026-10-03', 160), op('2026-10-06', 2000)], '2026-10-10');
  assert.equal(r.saque.diasAteReceber, 2);
  assert.equal(r.custos.total, 100 + 100 * 2, 'ativação e dois meses até ficar financiada');
  assert.equal(r.custos.liquido, 1500);
});

test('desafio: um saque não conta como perda na perda máxima móvel', () => {
  const KA = carregar(MODULOS.concat(['js/core/desafio.js']));
  const d = KA.desafio.novo('financiada', 50000, '2026-10-01');
  Object.assign(d, { drawdown: 'fimdodia', perdaMaxPct: 4, paraNoInicial: false, perdaDiariaPct: null, cicloDias: 0 });
  d.saques.push({ data: '2026-10-05', valor: 2500 });
  const op = (data, usd) => ({ data, usd, aberta: false });
  const r = KA.desafio.calcular(d, [op('2026-10-02', 3000), op('2026-10-06', -100)], '2026-10-06');
  assert.equal(r.violacao, null);
  assert.equal(r.saldo, 50400);
});

test('o painel mostra o mesmo total que a Análise: com conta ligada, conta o que a conta confirmou', () => {
  const KA = carregar(MODULOS);
  KA.state.carregar('db');
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Teste'), { id: 'aluno4' }));
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'aluno4' };
  const st = KA.state;
  // O journal diz +2R; a conta fechou a posição em +0,8R. E há uma perda que só a conta tem.
  st.db.trades.push(trade({ hora: '10:00' }));
  assert.equal(st.resultado().fonte, 'journal', 'sem conta, o total é o do journal');
  assert.equal(st.resultado().rTotal, 2);
  KA.conta._ops.aluno4 = [
    posicao({ ticket: 1, data: '2026-10-05', hora: '10:04', precoSaida: 1.1008, lucro: 80 }),
    posicao({ ticket: 2, data: '2026-10-06', hora: '09:00', precoSaida: 1.0990, lucro: -100 })
  ];
  KA.conta.invalidar();
  const r = st.resultado();
  assert.equal(r.fonte, 'conta');
  const analise = KA.conta.paraAnalise();
  assert.equal(r.rTotal, analise.reduce((s, t) => s + (t.r || 0), 0), 'o mesmo número da Análise');
  assert.notEqual(r.rTotal, 2, 'já não é o +2R que o journal dizia');
});

test('uma operação aberta no journal junta-se à posição até 12 horas depois', () => {
  const KA = carregar(MODULOS);
  const ops = [posicao({ ticket: 7, data: '2026-10-05', hora: '13:40' })];
  const aberta = trade({ hora: '10:00', aberta: true, precoSaida: null, r: null, usd: null, modelo: 'Bloco' });
  const c = KA.conciliar.conciliar([aberta], ops);
  assert.equal(c.pares.length, 1, 'registada às 10:00, executada às 13:40');
  assert.equal(c.soNaConta.length, 0);
  KA.conciliar.corrigir(aberta, ops[0]);
  assert.equal(aberta.aberta, false);
  assert.equal(aberta.hora, '13:40', 'fica a hora real da entrada');
  assert.equal(aberta.modelo, 'Bloco', 'o que o aluno escreveu fica');
  assert.equal(aberta.conta.ticket, '7');
  const fechada = trade({ hora: '10:00' });
  assert.equal(KA.conciliar.conciliar([fechada], ops).pares.length, 0, 'fechada, continua a precisar dos 20 minutos');
});

test('a posição que entrou em duplicado junta-se à operação registada', () => {
  const KA = carregar(MODULOS);
  const ops = [posicao({ ticket: 9, data: '2026-10-05', hora: '11:00' })];
  const manual = trade({ hora: '09:30', aberta: true, precoSaida: null, r: null, modelo: 'Varrimento' });
  const auto = Object.assign(KA.conciliar.paraTrade(ops[0], null), { id: 'auto' });
  const comNotas = Object.assign(KA.conciliar.paraTrade(ops[0], null), { id: 'auto2', licao: 'escrevi aqui' });
  const d = KA.conciliar.duplicadas([manual, auto], ops);
  assert.equal(d.length, 1);
  assert.equal(d[0].manual, manual);
  assert.equal(d[0].auto, auto);
  assert.equal(KA.conciliar.duplicadas([manual, comNotas], ops).length, 0, 'a que o aluno já completou não se apaga');
});
