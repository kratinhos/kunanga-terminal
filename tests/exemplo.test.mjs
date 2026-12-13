// A conta de exemplo da visita guiada: vê-se no ecrã e não chega ao disco nem à nuvem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

const MODULOS = NUCLEO.concat(['js/core/traders-demo.js', 'js/core/contas-trading.js', 'js/core/conciliar.js', 'js/core/conta.js', 'js/core/exemplo.js']);

function entrar(tipo, trades = []) {
  const KA = carregar(MODULOS);
  KA.state.carregar('db');
  const eu = Object.assign(KA.ALUNO_VAZIO('Teresa Kiala'), { id: 'eu', tipo, trades });
  KA.state.root.alunos.push(eu);
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'eu' };
  return { KA, st: KA.state, eu };
}

for (const tipo of ['trader', 'estudante']) {
  test(`o exemplo de um ${tipo} tem operações, e a pasta da pessoa fica como estava`, () => {
    const { KA, st, eu } = entrar(tipo);
    const antes = JSON.stringify(st.root);
    assert.equal(KA.exemplo.ligar(), true);
    assert.ok(st.db.trades.length > 10);
    assert.equal(st.db.perfil.nome, 'Teresa Kiala');
    assert.equal(st.eTrader(st.db), tipo === 'trader');
    assert.equal(st.alunoAtivo(), eu);

    st.guardarJa();
    assert.equal(JSON.stringify(st.root), antes);
    assert.equal(KA.Store.get('db').alunos.find((a) => a.id === 'eu').trades.length, 0);
    assert.equal(KA.sync.exportarAluno(st.alunoAtivo()).aluno.trades.length, 0);

    KA.exemplo.desligar();
    assert.equal(st.db, eu);
  });
}

test('quem já tem operações vê as suas na visita', () => {
  const { KA, st, eu } = entrar('trader', [{ id: 't1', r: 1, data: '2026-12-10' }]);
  assert.equal(KA.exemplo.ligar(), false);
  assert.equal(st.db, eu);
});

test('com o exemplo à vista, a ligação à corretora não escreve no journal', () => {
  const { KA } = entrar('trader');
  assert.equal(KA.conta._podeEscrever(), true);
  KA.exemplo.ligar();
  assert.equal(KA.conta._podeEscrever(), false);
  assert.equal(KA.conta.aplicarAutomatico(), 0);
});
