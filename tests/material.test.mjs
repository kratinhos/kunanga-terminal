// O material inicial: quem o vê, o que fica marcado e como se abre um PDF.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { carregar, NUCLEO } from './carregar.mjs';

const MODULOS = NUCLEO.concat(['js/core/material.js']);

function entrar(tipo = 'aluno', papel = 'aluno') {
  const KA = carregar(MODULOS);
  KA.state.carregar('db');
  const eu = Object.assign(KA.ALUNO_VAZIO('Teresa Kiala'), { id: 'eu', tipo });
  KA.state.root.alunos.push(eu);
  KA.state.root.sessao = { papel, alunoId: 'eu' };
  return { KA, mt: KA.material, eu };
}

test('na primeira entrada o aluno vê o material, e o trader não', () => {
  const a = entrar(), t = entrar('trader');
  assert.equal(a.mt.noPainel(a.eu), true);
  assert.equal(a.mt.seguinte(a.eu).id, 'inicial-1');
  assert.equal(t.mt.noPainel(t.eu), false);
});

test('ler os volumes prontos tira a faixa do Dashboard', () => {
  const { mt, eu } = entrar();
  const prontos = mt.LIVROS.filter(mt.pronto);
  prontos.forEach((l, i) => {
    assert.equal(mt.seguinte(eu).id, l.id);
    mt.marcar(l.id, { aberto: '2026-12-27', lido: '2026-12-27' });
    assert.equal(mt.progresso(eu).lidos, i + 1);
  });
  assert.equal(mt.noPainel(eu), false);
});

test('esconder tira a faixa e não marca nada como lido', () => {
  const { mt, eu } = entrar();
  mt.esconder();
  assert.equal(mt.noPainel(eu), false);
  assert.equal(mt.progresso(eu).lidos, 0);
});

test('o mentor que vê a pasta de um aluno não marca leituras', () => {
  const { mt, eu } = entrar('aluno', 'mentor');
  assert.equal(mt.marcar('inicial-1', { lido: '2026-12-27' }), false);
  assert.equal(eu.leituras.length, 0);
});

test('as leituras seguem para outro aparelho e chegam ao mentor', () => {
  const { KA, mt, eu } = entrar();
  mt.marcar('inicial-1', { aberto: '2026-12-27' });
  KA.sync.recuperarMinhaPasta({ id: 'eu', leituras: [{ id: 'inicial-2', lido: '2026-12-26' }] });
  assert.equal(mt.estado(eu, 'inicial-1'), 'Aberto');
  assert.equal(mt.estado(eu, 'inicial-2'), 'Lido');
  const pasta = JSON.parse(JSON.stringify(KA.sync.exportarAluno(eu)));
  const m = entrar('aluno', 'mentor');
  m.KA.sync.importarAluno(pasta);
  assert.equal(m.mt.estado(m.eu, 'inicial-2'), 'Lido');
});

test('abrir um PDF: separador aberto antes da rede, e fechado se o servidor recusar', async () => {
  for (const aceite of [true, false]) {
    const { KA, mt, eu } = entrar();
    const passos = [], janela = KA.u.$.constructor('return this')();
    KA.nuvem.ativa = () => true;
    KA.nuvem.academiaId = () => 'acad';
    KA.nuvem._cabecalhos = async () => ({});
    janela.window.open = () => { passos.push('abre'); return { close: () => passos.push('fecha'), location: { replace: (x) => passos.push(x) } }; };
    janela.window.fetch = async (x) => { passos.push('rede ' + x.split('/storage/v1')[1]); return { ok: aceite, json: async () => ({ signedURL: '/object/sign/x?token=t' }) }; };
    assert.equal(await mt.abrir('inicial-1'), aceite);
    assert.deepEqual(passos.slice(0, 2), ['abre', 'rede /object/sign/materiais/acad/inicial-1.pdf']);
    if (aceite) assert.match(passos[2], /\/storage\/v1\/object\/sign\/x\?token=t$/); else assert.equal(passos[2], 'fecha');
    assert.equal(mt.estado(eu, 'inicial-1'), aceite ? 'Aberto' : '');
  }
});

test('um volume em preparação não abre, e cada volume pronto tem capa', async () => {
  const { mt } = entrar();
  for (const l of mt.TODOS) {
    if (!mt.pronto(l)) assert.equal(await mt.abrir(l.id), false);
    if (l.paginas) assert.ok(fs.existsSync(new URL(`../material/capa-${l.id.replace('inicial-', '')}.webp`, import.meta.url)), `falta a capa de ${l.id}`);
  }
});

test('os livros do Kreiros ficam fora da ordem inicial, e a versão 2 espera pelo dia', () => {
  const { KA, mt, eu } = entrar();
  const v2 = mt.livro('merda-2');
  KA.u.hoje = () => '2026-12-29';
  assert.equal(mt.pronto(v2), false);
  assert.equal(mt.progresso(eu, mt.KREIROS).total, 1);
  KA.u.hoje = () => '2026-12-30';
  assert.equal(mt.pronto(v2), true);
  mt.KREIROS.forEach((l) => mt.marcar(l.id, { lido: '2026-12-30' }));
  assert.equal(mt.progresso(eu, mt.KREIROS).lidos, 2);
  assert.equal(mt.progresso(eu).lidos, 0);
  assert.equal(mt.seguinte(eu).id, 'inicial-1');
});

test('nenhum PDF no repositório nem no site: o repositório é público', () => {
  assert.deepEqual(fs.readdirSync(new URL('../material/', import.meta.url)).filter((f) => !/\.webp$/.test(f)), []);
});
