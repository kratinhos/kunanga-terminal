// Juntar à mão duas operações do journal que são a mesma: a que entrou pela
// conta ligada e a que o aluno registou, longe demais no tempo para a junção
// automática (20 minutos) as apanhar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

const MODULOS = NUCLEO.concat(['js/core/traders-demo.js', 'js/core/conciliar.js', 'js/core/contas-trading.js', 'js/core/conta.js']);

const posicao = (ticket, abertura, o = {}) => Object.assign({
  ticket: String(ticket), conta: '9001', ativo: 'XAUUSD.RAW', direcao: 'Venda', volume: 0.5,
  abertura, fecho: new Date(Date.parse(abertura) + 40 * 60000).toISOString(),
  precoEntrada: 2650.5, precoSaida: 2654.7, slInicial: 2654.6, slFinal: 2654.6, tp: null, lucro: -42
}, o);

/** Um aluno em modo automático com uma posição que já entrou no journal. */
function cenario() {
  const KA = carregar(MODULOS);
  KA.state.carregar('db:acad:a1');
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Teste'), { id: 'a1' }));
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'a1' };
  KA.conta._ops.a1 = [posicao(500, '2026-12-15T12:00:00Z')];
  KA.conta.definirModo('automatico');
  KA.conta.aplicarAutomatico();
  const robo = KA.state.db.trades[0];
  // A registada à mão, 55 minutos antes da abertura que a conta diz.
  const d = new Date(Date.parse(`${robo.data}T${robo.hora}:00`) - 55 * 60000);
  const p2 = (n) => String(n).padStart(2, '0');
  const manual = {
    id: 'manual1', data: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, hora: `${p2(d.getHours())}:${p2(d.getMinutes())}`,
    ativo: 'XAUUSD', direcao: 'Venda', aberta: false, r: 0, modelo: 'DRTK 1', janela: 'Londres',
    checklist: [true, true, true, true, true], fases: { Entrada: ['img:a', 'img:b'] }, contaId: robo.contaId
  };
  KA.state.db.trades.push(manual);
  return { KA, robo, manual };
}

test('a operação do robô e a registada à mão aparecem uma à outra como candidatas', () => {
  const { KA, robo, manual } = cenario();
  assert.equal(KA.conciliar.duplicadas(KA.state.db.trades, KA.conta.ops()).length, 0, 'a 55 minutos a junção automática não as junta');
  assert.deepEqual(Array.from(KA.conta.candidatasJuntar(robo), (t) => t.id), ['manual1']);
  assert.deepEqual(Array.from(KA.conta.candidatasJuntar(manual), (t) => t.id), [robo.id]);
  // Direção diferente, ou duas registadas à mão, não são candidatas.
  KA.state.db.trades.push(Object.assign({}, manual, { id: 'manual2', direcao: 'Compra' }));
  KA.state.db.trades.push(Object.assign({}, manual, { id: 'manual3' }));
  assert.deepEqual(Array.from(KA.conta.candidatasJuntar(robo), (t) => t.id).sort(), ['manual1', 'manual3']);
  assert.deepEqual(Array.from(KA.conta.candidatasJuntar(manual), (t) => t.id), [robo.id]);
});

for (const ordem of ['robo primeiro', 'manual primeiro']) {
  test(`juntar (${ordem}): fica a registada, com os números da conta, e a cópia sai`, () => {
    const { KA, robo, manual } = cenario();
    const ficou = ordem === 'robo primeiro' ? KA.conta.juntarOperacoes(robo, manual) : KA.conta.juntarOperacoes(manual, robo);
    assert.equal(ficou.id, 'manual1');
    assert.equal(KA.state.db.trades.length, 1);
    assert.equal(ficou.modelo, 'DRTK 1');
    assert.deepEqual(Array.from(ficou.fases.Entrada), ['img:a', 'img:b']);
    assert.equal(ficou.usd, -42);
    assert.equal(ficou.conta.ticket, '500');
    assert.equal(ficou.hora, robo.hora, 'a hora passa a ser a da conta');
    // A posição fica ligada à operação pelo ticket e não volta a entrar.
    assert.equal(KA.conta.aplicarAutomatico(), 0);
    assert.equal(KA.state.db.trades.length, 1);
    // Se a nuvem trouxer a cópia de volta, a limpeza de repetidas tira-a.
    KA.state.db.trades.push(robo);
    assert.equal(KA.conta.limparRepetidas(), 1);
    assert.deepEqual(Array.from(KA.state.db.trades, (t) => t.id), ['manual1']);
  });
}

test('as capturas e as notas da cópia passam para a que fica, sem substituir nada', () => {
  const { KA, robo, manual } = cenario();
  robo.imagem = 'img:c';
  robo.licao = 'Entrei antes do fecho da vela';
  manual.licao = '';
  KA.conta.juntarOperacoes(robo, manual);
  assert.deepEqual(Array.from(manual.fases.Entrada), ['img:a', 'img:b', 'img:c']);
  assert.equal(manual.licao, 'Entrei antes do fecho da vela');
  assert.equal(manual.modelo, 'DRTK 1');
});

test('se a registada estava a ser comparada com outra posição, essa fica à parte', () => {
  const { KA, robo, manual } = cenario();
  // Uma segunda posição, aberta dois minutos depois da hora registada.
  const inicio = Date.parse(`${manual.data}T${manual.hora}:00`) + 2 * 60000;
  KA.conta._ops.a1.push(posicao(499, new Date(inicio).toISOString(), { lucro: 0 }));
  KA.conta.invalidar();
  const c = KA.conciliar.conciliar(KA.state.db.trades, KA.conta.ops());
  assert.equal(c.pares.find((p) => p.trade.id === 'manual1').op.ticket, '499');
  KA.conta.juntarOperacoes(manual, robo);
  // Em modo automático, a 499 entra no journal como operação dela.
  assert.equal(KA.conta.aplicarAutomatico(), 1);
  assert.deepEqual(Array.from(KA.state.db.trades, (t) => (t.conta && t.conta.ticket) || '').sort(), ['499', '500']);
});
