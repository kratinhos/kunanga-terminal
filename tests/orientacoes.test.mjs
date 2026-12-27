// As orientações da Biblioteca: todas com texto, e a leitura não se perde na sincronização.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

function entrar() {
  const KA = carregar(NUCLEO.concat(['js/core/dia.js', 'js/core/orientacoes.js']));
  KA.state.carregar('db');
  const eu = Object.assign(KA.ALUNO_VAZIO('Teresa Kiala'), { id: 'eu', materiais: KA.materiaisBase() });
  KA.state.root.alunos.push(eu);
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'eu' };
  return { KA, eu };
}
const copia = (x) => JSON.parse(JSON.stringify(x));

test('cada material tem uma orientação, e não sobra nenhuma', () => {
  const { KA, eu } = entrar();
  assert.deepEqual(Object.keys(KA.ORIENTACOES).sort(), Array.from(eu.materiais, (m) => m.titulo).sort());
  eu.materiais.forEach((m) => assert.ok(KA.orientacao(m.titulo).minutos >= 1));
  assert.equal(KA.orientacao('Outro título'), null);
});

test('as etiquetas de cada texto fecham', () => {
  const { KA } = entrar();
  for (const [titulo, o] of Object.entries(KA.ORIENTACOES)) {
    const pilha = [];
    for (const [, fecha, nome] of o.corpo.matchAll(/<(\/?)([a-z0-9]+)[^>]*>/g)) {
      if (nome === 'input') continue;
      if (fecha) assert.equal(pilha.pop(), nome, titulo); else pilha.push(nome);
    }
    assert.deepEqual(pilha, [], titulo);
  }
});

test('a checklist da orientação é a mesma do registo', () => {
  const { KA } = entrar(), texto = KA.ORIENTACOES['Checklist de pré-operação'].corpo;
  KA.CHECKS.forEach((c) => assert.ok(texto.includes(`<b>${c}</b>`), c));
});

test('a cópia do mentor não apaga o que o aluno já leu', () => {
  const { KA, eu } = entrar(), doMentor = copia(eu.materiais);
  Object.assign(eu.materiais[0], { estado: 'Lido', estadoEm: '2026-12-27T10:00:00Z' });
  const extra = { id: 'novo', titulo: 'Material novo', categoria: 'Futuros', estado: 'Pendente', data: '2026-12-27' };
  KA.sync.importarDoMentor({ tipo: 'kunanga-mentor', para: { id: 'eu', materiais: doMentor.concat(extra) } });
  assert.equal(eu.materiais[0].estado, 'Lido');
  assert.equal(eu.materiais.length, 13);
});

test('a leitura chega ao mentor e a outro aparelho, e vale a marca mais recente', () => {
  const { KA, eu } = entrar(), m = entrar(), novo = entrar();
  m.eu.materiais = copia(eu.materiais);
  novo.eu.materiais = [];
  Object.assign(eu.materiais[1], { estado: 'Lido', estadoEm: '2026-12-27T10:00:00Z' });
  const pasta = copia(KA.sync.exportarAluno(eu));
  m.KA.sync.importarAluno(pasta);
  assert.equal(m.eu.materiais[1].estado, 'Lido');
  novo.KA.sync.recuperarMinhaPasta(copia(pasta.aluno));
  assert.equal(novo.eu.materiais[1].estado, 'Lido');
  Object.assign(eu.materiais[1], { estado: 'Pendente', estadoEm: '2026-12-27T11:00:00Z' });
  KA.sync.recuperarMinhaPasta(copia(pasta.aluno));
  assert.equal(eu.materiais[1].estado, 'Pendente');
});
