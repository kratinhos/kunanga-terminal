// A sincronização das posições da conta ligada (core/conta.js) e o dia de
// trading das mesas (core/desafio.js). O servidor é simulado: corta cada
// resposta em 1000 linhas, como o Supabase, e grava a hora de cada envio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

const MODULOS = NUCLEO.concat(['js/core/traders-demo.js', 'js/core/conciliar.js', 'js/core/contas-trading.js',
  'js/core/conta.js', 'js/core/desafio.js']);

/** Uma linha da tabela conta_operacoes, como o servidor a devolve. */
function linha(o) {
  const fecho = o.fecho || '2026-12-10T15:00:00.000Z';
  return Object.assign({
    ticket: String(o.ticket), conta: '9001', ativo: 'EURUSD', direcao: 'Compra', volume: 1,
    abertura: new Date(Date.parse(fecho) - 30 * 60000).toISOString(), fecho,
    preco_entrada: 1.1, preco_saida: 1.102, sl_inicial: 1.099, sl_final: 1.099, tp: null,
    lucro: 200, comissao: -7, swap: 0, mfe: null, mae: null, tipo_conta: 'demo',
    recebida_em: '2026-12-10T15:01:00.000Z'
  }, o, { ticket: String(o.ticket) });
}

/** Um servidor de mentira com as regras do PostgREST que interessam aqui. */
function servidor(KA, linhas, opc = {}) {
  const pedidos = [];
  KA.nuvem.ativa = () => true;
  KA.nuvem.academiaId = () => 'acad';
  KA.nuvem.pedir = async (url) => {
    pedidos.push(url);
    if (url.startsWith('rpc/kd_estado_conta')) {
      if (opc.estadoFalha) throw new Error('503: indisponível');
      return opc.estado === undefined ? { conta: '9001', ultimo_contacto: new Date().toISOString() } : opc.estado;
    }
    if (opc.falha) throw new Error('Sem ligação à internet.');
    const q = new URLSearchParams(url.split('?')[1]);
    let l = linhas.slice();
    const gte = q.getAll('recebida_em').find((x) => x.startsWith('gte.'));
    if (gte) l = l.filter((x) => Date.parse(x.recebida_em) >= Date.parse(gte.slice(4)));
    q.getAll('fecho').forEach((f) => {
      const [op, v] = [f.slice(0, f.indexOf('.')), f.slice(f.indexOf('.') + 1)];
      l = l.filter((x) => (op === 'gte' ? Date.parse(x.fecho) >= Date.parse(v) : Date.parse(x.fecho) < Date.parse(v)));
    });
    const ordem = q.get('order') || '';
    if (ordem.startsWith('fecho.desc')) l.sort((a, b) => Date.parse(b.fecho) - Date.parse(a.fecho) || b.ticket.localeCompare(a.ticket));
    if (ordem.startsWith('recebida_em.asc')) l.sort((a, b) => Date.parse(a.recebida_em) - Date.parse(b.recebida_em));
    const off = Number(q.get('offset') || 0);
    const lim = Math.min(Number(q.get('limit') || 1e9), 1000);   // o corte do Supabase
    return l.slice(off, off + lim);
  };
  return pedidos;
}

function aluno(KA, id = 'a1') {
  KA.state.carregar(`db:acad:${id}`);   // a pasta de um aluno com conta na nuvem (a 'db' é a demonstração)
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Teste'), { id }));
  KA.state.root.sessao = { papel: 'aluno', alunoId: id };
}

const muitas = (n, conta = '9001') => Array.from({ length: n }, (_, i) => linha({
  ticket: i + 1, conta, fecho: new Date(Date.parse('2026-01-01T10:00:00Z') + i * 3600e3).toISOString()
}));

test('lê o histórico todo, página a página, mesmo com o corte de 1000 linhas do servidor', async () => {
  const KA = carregar(MODULOS);
  aluno(KA);
  const pedidos = servidor(KA, muitas(2500));
  const ops = await KA.conta.atualizar();
  assert.equal(ops.length, 2500, 'antes ficavam só as 1000 mais recentes');
  assert.equal(new Set(ops.map((o) => o.ticket)).size, 2500, 'sem repetidas');
  assert.ok(pedidos.filter((p) => p.startsWith('conta_operacoes')).length >= 3);
  assert.equal(ops[0].comissao, -7, 'a comissão e o swap chegam ao navegador');
});

test('depois da primeira leitura só pede o que mudou, com folga, e não duplica', async () => {
  const KA = carregar(MODULOS);
  aluno(KA);
  const linhas = [linha({ ticket: 1 }), linha({ ticket: 2, fecho: '2026-12-10T16:00:00.000Z', recebida_em: '2026-12-10T16:01:00.000Z' })];
  const pedidos = servidor(KA, linhas);
  await KA.conta.atualizar();
  // Chega uma posição nova; a 2 volta a ser enviada pelo robô (o mesmo ticket).
  linhas.push(linha({ ticket: 3, fecho: '2026-12-10T17:00:00.000Z', recebida_em: '2026-12-10T17:00:30.000Z' }));
  linhas[1] = linha({ ticket: 2, fecho: '2026-12-10T16:00:00.000Z', lucro: 190, recebida_em: '2026-12-10T17:00:30.000Z' });
  const ops = await KA.conta.atualizar();
  const ultimo = pedidos.filter((p) => p.startsWith('conta_operacoes')).pop();
  assert.match(ultimo, /recebida_em=gte\./, 'o segundo pedido é só do que mudou');
  assert.deepEqual(Array.from(ops, (o) => o.ticket).sort(), ['1', '2', '3']);
  assert.equal(ops.find((o) => o.ticket === '2').lucro, 190, 'a versão gravada mais tarde vale');
  assert.equal(KA.conta.sincronizacao().novas, 1);
  assert.equal(KA.conta.sincronizacao().mudou, true);
});

test('um envio atrasado nunca apaga uma versão mais recente da mesma posição', () => {
  const KA = carregar(MODULOS);
  const nova = { conta: '9001', ticket: '7', lucro: 120, fecho: '2026-12-10T10:00:00Z', recebida: '2026-12-10T10:05:00Z' };
  const velha = Object.assign({}, nova, { lucro: 100, recebida: '2026-12-10T10:01:00Z' });
  assert.equal(KA.conta.juntar([nova], [velha])[0].lucro, 120);
  assert.equal(KA.conta.juntar([velha], [nova])[0].lucro, 120);
  // O mesmo ticket noutra conta é outra posição.
  assert.equal(KA.conta.juntar([nova], [Object.assign({}, nova, { conta: '9002' })]).length, 2);
});

test('uma falha do estado da ligação não dá a conta como desligada', async () => {
  const KA = carregar(MODULOS);
  aluno(KA);
  servidor(KA, [linha({ ticket: 1 })], { estado: { conta: '9001', ultimo_contacto: '2026-12-10T15:00:00Z' } });
  await KA.conta.atualizar();
  assert.equal(KA.conta.estado().conta, '9001');
  servidor(KA, [linha({ ticket: 1 })], { estadoFalha: true });
  KA.Store.set('conta-sync:a1', Object.assign(KA.Store.get('conta-sync:a1'), { lidoTudo: 0 }));
  await KA.conta.atualizar();
  assert.equal(KA.conta.estado().conta, '9001', 'fica o estado que havia');
});

test('uma falha de rede fica registada e não apaga o que havia', async () => {
  const KA = carregar(MODULOS);
  aluno(KA);
  servidor(KA, [linha({ ticket: 1 })]);
  await KA.conta.atualizar();
  servidor(KA, [], { falha: true });
  await assert.rejects(KA.conta.atualizar(), /internet/);
  assert.match(KA.conta.sincronizacao().erro, /internet/);
  assert.equal(KA.conta.ops().length, 1);
});

test('dois pedidos ao mesmo tempo dão uma só ida ao servidor', async () => {
  const KA = carregar(MODULOS);
  aluno(KA);
  const pedidos = servidor(KA, [linha({ ticket: 1 })]);
  await Promise.all([KA.conta.atualizar(), KA.conta.atualizar(), KA.conta.atualizar()]);
  assert.equal(pedidos.filter((p) => p.startsWith('rpc/')).length, 1);
});

test('um mês antigo que este navegador não guarda pede-se ao servidor', async () => {
  const KA = carregar(MODULOS);
  aluno(KA);
  const pedidos = servidor(KA, muitas(3200));   // mais do que as 3000 guardadas
  await KA.conta.atualizar();
  assert.equal(KA.conta.ops().length, 3000);
  const antes = pedidos.length;
  // As posições começam a 1 de janeiro às 10:00 UTC, uma por hora: 14 nesse dia e 24 no seguinte.
  const jan = await KA.conta.opsEntre('2026-01-01T00:00:00Z', '2026-01-03T00:00:00Z');
  assert.equal(jan.length, 38, 'as primeiras horas, que já não cabiam no navegador');
  assert.ok(pedidos.slice(antes).some((p) => /fecho=gte\./.test(p)), 'foram pedidas ao servidor');
});

test('a mesma posição tem o mesmo id em todos os aparelhos', () => {
  const um = carregar(MODULOS), dois = carregar(MODULOS);
  [um, dois].forEach((KA) => {
    aluno(KA);
    KA.conta._ops.a1 = [{ ticket: '55', conta: '9001', ativo: 'EURUSD', direcao: 'Compra', volume: 1,
      abertura: '2026-12-10T10:00:00Z', fecho: '2026-12-10T10:30:00Z', precoEntrada: 1.1, precoSaida: 1.102,
      slInicial: 1.099, slFinal: 1.099, lucro: 200 }];
    KA.conta.definirModo('automatico');
    KA.conta.aplicarAutomatico();
  });
  assert.equal(um.state.db.trades[0].id, dois.state.db.trades[0].id, 'a fusão na nuvem junta-as por id');
  assert.equal(um.state.db.trades[0].fechoUtc, '2026-12-10T10:30:00Z');
});

test('cópias repetidas da mesma posição: sai a vazia, nunca a que tem trabalho', () => {
  const KA = carregar(MODULOS);
  aluno(KA);
  const base = { data: '2026-12-10', hora: '10:00', ativo: 'EURUSD', direcao: 'Compra', aberta: false, conta: { ticket: '55', conta: '9001' } };
  KA.state.db.trades.push(
    Object.assign({ id: 'zzz' }, base),
    Object.assign({ id: 'aaa', modelo: 'Rompimento' }, base),
    Object.assign({ id: 'cx_9001_55' }, base),
    Object.assign({ id: 'outra' }, base, { conta: { ticket: '55', conta: '9002' } })
  );
  assert.equal(KA.conta.limparRepetidas(), 2);
  assert.deepEqual(Array.from(KA.state.db.trades, (t) => t.id).sort(), ['aaa', 'outra']);
  // Duas com trabalho escrito ficam as duas.
  KA.state.db.trades.push(Object.assign({ id: 'bbb', licao: 'Esperar pelo fecho' }, base));
  assert.equal(KA.conta.limparRepetidas(), 0);
});

test('cada conta nova fica com a moeda e a corretora dela, não com as da última que enviou', () => {
  const KA = carregar(MODULOS);
  aluno(KA);
  KA.conta._ops.a1 = [{ ticket: '1', conta: '111', tipoConta: 'demo' }, { ticket: '2', conta: '222', tipoConta: 'real' }];
  KA.conta._estado.a1 = { conta: '222', corretora: 'Mesa B', moeda: 'EUR',
    contas: [{ conta: '111', corretora: 'Mesa A', moeda: 'USD' }, { conta: '222', corretora: 'Mesa B', moeda: 'EUR' }] };
  KA.conta.associarContas();
  assert.equal(KA.contasTrading.porNumero('111').moeda, 'USD');
  assert.equal(KA.contasTrading.porNumero('111').corretora, 'Mesa A');
  assert.equal(KA.contasTrading.porNumero('222').moeda, 'EUR');
});

test('o dia de trading segue a hora a que a mesa muda de dia', () => {
  const KA = carregar(MODULOS);
  const dia = KA.desafio.diaDeTrading;
  // 16:59 e 17:01 em Nova Iorque, no verão (UTC-4) e no inverno (UTC-5).
  assert.equal(dia('2026-07-15T20:59:00Z', 'ny17'), '2026-07-15');
  assert.equal(dia('2026-07-15T21:01:00Z', 'ny17'), '2026-07-16');
  assert.equal(dia('2026-12-15T21:59:00Z', 'ny17'), '2026-12-15');
  assert.equal(dia('2026-12-15T22:01:00Z', 'ny17'), '2026-12-16');
  // Domingo à noite nos futuros já é segunda-feira.
  assert.equal(dia('2026-12-13T23:30:00Z', 'ny17'), '2026-12-14');
  assert.equal(dia('2026-12-15T23:30:00Z', 'praga'), '2026-12-16');
  assert.equal(dia('2026-12-15T23:30:00Z', 'utc'), '2026-12-15');
});

test('a perda diária conta no dia em que a posição fechou, à hora da mesa', () => {
  const KA = carregar(MODULOS);
  const d = KA.desafio.novo('futuros-fimdodia', 50000, '2026-12-01');
  assert.equal(d.fechoDia, 'ny17');
  d.perdaDiariaPct = 1;   // 500 dólares
  // Duas perdas de 300: uma fecha às 16:30 e a outra às 17:30 de Nova Iorque.
  // Para a mesa são dias diferentes; nenhum passa dos 500.
  const t = (id, fecho, usd) => ({ id, data: '2026-12-15', hora: '16:00', aberta: false, usd, r: -1, fechoUtc: fecho });
  const trades = [t('a', '2026-12-15T21:30:00Z', -300), t('b', '2026-12-15T22:30:00Z', -300)];
  const r = KA.desafio.calcular(d, trades, '2026-12-16');
  assert.equal(r.violacao || null, null, 'com a data do journal as duas somavam 600 no mesmo dia');
  d.fechoDia = 'utc';
  const r2 = KA.desafio.calcular(d, trades, '2026-12-16');
  assert.equal(r2.violacao && r2.violacao.regra, 'diaria');
});

test('a conta criada pelo robô fica com a plataforma, e o tamanho conta em lotes ou contratos', () => {
  const KA = carregar(MODULOS);
  aluno(KA);
  const ct = KA.contasTrading;
  KA.conta._ops.a1 = [{ ticket: '1', conta: '111' }, { ticket: '2', conta: 'APEX-4410-01' }, { ticket: '3', conta: '333' }];
  KA.conta._estado.a1 = { conta: '333', servidor: 'cTrader', contas: [] };
  KA.conta.associarContas();
  assert.equal(ct.porNumero('APEX-4410-01').plataforma, 'NinjaTrader', 'o NinjaTrader usa nomes de conta');
  assert.equal(ct.unidade(ct.porNumero('APEX-4410-01').id), 'contratos');
  assert.equal(ct.porNumero('333').plataforma, 'cTrader');
  // Só um número e nada a dizer de onde vem: MT5, MT4 ou cTrader, todas em lotes.
  assert.equal(ct.porNumero('111').plataforma, '');
  assert.equal(ct.unidade(ct.porNumero('111').id), 'lotes');
});

test('as contas criadas sem plataforma ficam com ela; a escolha do aluno não se toca', () => {
  const KA = carregar(MODULOS);
  aluno(KA);
  const ct = KA.contasTrading;
  const vazia = ct.nova({ nome: 'Conta 9001', numero: '9001' });
  const escolhida = ct.nova({ nome: 'Conta 9002', numero: '9002', plataforma: 'MT4' });
  KA.conta._ops.a1 = [{ ticket: '1', conta: '9001' }, { ticket: '2', conta: '9002' }];
  KA.conta._estado.a1 = { conta: '9001', contas: [{ conta: '9001', plataforma: 'MT5' }, { conta: '9002', plataforma: 'MT5' }] };
  assert.equal(KA.conta.associarContas(), 0, 'nenhuma conta nova');
  assert.equal(vazia.plataforma, 'MT5');
  assert.equal(escolhida.plataforma, 'MT4');
});
