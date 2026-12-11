// O nome de quem se regista sobrevive às sincronizações (core/sync.js).
// "Estudante" é o nome provisório de uma pasta nova: nunca pode substituir um nome a sério.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar } from './carregar.mjs';

function mentor() {
  const KA = carregar();
  KA.state.carregar('db');
  KA.state.root.alunos = [];
  KA.state.root.sessao = { papel: 'mentor', alunoId: null };
  return KA;
}

test('a ficha do registo dá o nome a uma pasta que só tinha o provisório', () => {
  const KA = mentor();
  KA.sync.importarFichaMentor('t1', { nome: 'Ana Kiluanje', tipo: 'trader', username: 'ana.k',
    origem: 'registo', registadoEm: '2026-11-07', termos: { versao: '2026-11-07' } });
  const a = KA.state.root.alunos.find((x) => x.id === 't1');
  assert.equal(a.perfil.nome, 'Ana Kiluanje');
  assert.equal(a.tipo, 'trader');
  assert.equal(a.origem, 'registo', 'os dados do registo ficam para a próxima publicação');
  assert.equal(a.termos.versao, '2026-11-07');

  // Uma pasta que já existia com o nome provisório também o recebe.
  a.perfil.nome = 'Estudante';
  KA.sync.importarFichaMentor('t1', { nome: 'Ana Kiluanje' });
  assert.equal(a.perfil.nome, 'Ana Kiluanje');
});

test('a pasta do trader com o nome provisório não apaga o nome que o mentor já tem', () => {
  const KA = mentor();
  KA.sync.importarFichaMentor('t2', { nome: 'Bruno Sacaia', tipo: 'trader' });
  const pasta = Object.assign(KA.ALUNO_VAZIO(), { id: 't2' });   // nasce como "Estudante"
  KA.sync.importarAluno({ tipo: 'kunanga-aluno', aluno: pasta });
  assert.equal(KA.state.root.alunos.find((x) => x.id === 't2').perfil.nome, 'Bruno Sacaia');

  // Um nome novo a sério, esse sim, entra.
  const renomeada = Object.assign(KA.ALUNO_VAZIO(), { id: 't2' });
  renomeada.perfil.nome = 'Bruno S. Sacaia';
  KA.sync.importarAluno({ tipo: 'kunanga-aluno', aluno: renomeada });
  assert.equal(KA.state.root.alunos.find((x) => x.id === 't2').perfil.nome, 'Bruno S. Sacaia');
});
