// Os votos de ano novo: quando aparecem, a quem, e o que dizem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregar, NUCLEO } from './carregar.mjs';

function entrar(hoje, nome = 'Teresa Kiala', papel = 'aluno') {
  const KA = carregar(NUCLEO.concat(['js/ui/ano-novo.js']));
  KA.state.carregar('db');
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO(nome), { id: 'eu' }));
  KA.state.root.sessao = { papel, alunoId: papel === 'aluno' ? 'eu' : null };
  KA.marca = { nome: () => 'Kunanga Academy' };
  const dia = { hoje }, mostrados = [];
  KA.u.hoje = () => dia.hoje;
  KA.anoNovo.mostrar = (depois) => { mostrados.push(dia.hoje); depois(); };
  return { KA, an: KA.anoNovo, dia, mostrados };
}

test('o ano festejado: em dezembro o que vem, em janeiro o que começou', () => {
  const { an } = entrar('2027-01-01');
  assert.equal(an.ano('2026-12-01'), 2027);
  assert.equal(an.ano('2026-12-31'), 2027);
  assert.equal(an.ano('2027-01-01'), 2027);
  assert.equal(an.ano('2027-01-31'), 2027);
  for (const fora of ['2026-11-30', '2027-02-01', '2027-07-15']) assert.equal(an.ano(fora), null, fora);
});

test('aparece uma vez por dia, e o que vem a seguir corre sempre', () => {
  const { an, dia, mostrados } = entrar('2027-01-01');
  let depois = 0;
  const entra = () => an.talvez(() => { depois++; });
  assert.equal(entra(), true);
  assert.equal(entra(), false);
  dia.hoje = '2027-01-02';
  assert.equal(entra(), true);
  dia.hoje = '2027-02-01';
  assert.equal(entra(), false);
  assert.deepEqual(mostrados, ['2027-01-01', '2027-01-02']);
  assert.equal(depois, 4);
});

test('duas contas no mesmo aparelho recebem os votos cada uma', () => {
  const { KA, an, mostrados } = entrar('2027-01-01');
  an.talvez(() => {});
  KA.state.root.sessao = { papel: 'mentor', alunoId: null };
  an.talvez(() => {});
  assert.equal(mostrados.length, 2);
});

test('trata pelo primeiro nome, e sem nome também se lê bem', () => {
  assert.deepEqual({ ...entrar('2027-01-01').an.texto() }, { ano: 2027, votos: 'Teresa, a Kunanga Academy deseja-te um ano de disciplina e boas decisões.' });
  assert.equal(entrar('2026-12-20', 'Estudante').an.texto().votos, 'A Kunanga Academy deseja-te boas festas e um bom ano novo.');
});
