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

test('ler online abre o leitor do terminal, e só conta como aberto se o livro apareceu', async () => {
  for (const abriu of [true, false]) {
    const { KA, mt, eu } = entrar(), pedidos = [];
    KA.leitor = { abrir: async (l) => { pedidos.push(l.id); return abriu; } };
    KA.nuvem.ativa = () => false;
    assert.equal(await mt.abrir('inicial-3'), false);
    KA.nuvem.ativa = () => true;
    assert.equal(await mt.abrir('inicial-3'), abriu);
    assert.deepEqual(pedidos, ['inicial-3']);
    assert.equal(mt.estado(eu, 'inicial-3'), abriu ? 'Aberto' : '');
  }
});

test('o PDF.js que o leitor pede existe, com a licença, e só vem do próprio site', () => {
  const fonte = fs.readFileSync(new URL('../src/js/ui/leitor.js', import.meta.url), 'utf8');
  const versao = fonte.match(/VERSAO = '([\d.]+)'/)[1];
  assert.deepEqual(fs.readdirSync(new URL('../leitor/', import.meta.url)).sort(), ['LICENSE', `pdf-${versao}.js`, `pdf.worker-${versao}.js`]);
  for (const f of ['pdf', 'pdf.worker']) assert.ok(fs.readFileSync(new URL(`../leitor/${f}-${versao}.js`, import.meta.url), 'utf8').includes(versao), f);
  assert.doesNotMatch(fonte, /https?:\/\//);
});

test('noutro separador: aberto antes da rede, e fechado se o servidor recusar', async () => {
  for (const aceite of [true, false]) {
    const { KA, mt, eu } = entrar();
    const passos = [], janela = KA.u.$.constructor('return this')();
    KA.nuvem.ativa = () => true;
    KA.nuvem.academiaId = () => 'acad';
    KA.nuvem._cabecalhos = async () => ({});
    janela.window.open = () => { passos.push('abre'); return { close: () => passos.push('fecha'), location: { replace: (x) => passos.push(x) } }; };
    janela.window.fetch = async (x) => { passos.push('rede ' + x.split('/storage/v1')[1]); return { ok: aceite, json: async () => ({ signedURL: '/object/sign/x?token=t' }) }; };
    assert.equal(await mt.abrirFora('inicial-1'), aceite);
    assert.deepEqual(passos.slice(0, 2), ['abre', 'rede /object/sign/materiais/acad/inicial-1.pdf']);
    if (aceite) assert.match(passos[2], /\/storage\/v1\/object\/sign\/x\?token=t$/); else assert.equal(passos[2], 'fecha');
    assert.equal(mt.estado(eu, 'inicial-1'), aceite ? 'Aberto' : '');
  }
});

test('descarregar: pede o PDF como ficheiro, com o nome do livro, e não abre separador', async () => {
  for (const aceite of [true, false]) {
    const { KA, mt, eu } = entrar();
    const janela = KA.u.$.constructor('return this')(), cliques = [], avisos = [];
    KA.nuvem.ativa = () => true;
    KA.nuvem.academiaId = () => 'acad';
    KA.nuvem._cabecalhos = async () => ({});
    KA.u.toast = (t) => avisos.push(t);
    janela.window.open = () => { throw new Error('não devia abrir um separador'); };
    janela.document.createElement = () => ({ click() { cliques.push(this.href); }, remove() {} });
    janela.window.fetch = async () => ({ ok: aceite, json: async () => ({ signedURL: '/object/sign/x?token=t' }) });
    assert.equal(await mt.baixar('inicial-2'), aceite);
    assert.equal(cliques.length, aceite ? 1 : 0);
    if (aceite) assert.equal(new URL(cliques[0]).searchParams.get('download'), 'Volume 2 - Como ler o gráfico.pdf');
    else assert.match(avisos[0], /ainda não está disponível/);
    assert.equal(mt.estado(eu, 'inicial-2'), aceite ? 'Aberto' : '');
  }
});

test('os nomes dos ficheiros descarregados são todos diferentes e servem em qualquer sistema', () => {
  const { mt } = entrar(), nomes = mt.TODOS.map((l) => mt.ficheiro(l));
  assert.equal(new Set(nomes).size, mt.TODOS.length);
  nomes.forEach((n) => assert.match(n, /^[^\\/:*?"<>|]+\.pdf$/));
});

test('cada livro pronto tem as duas opções, e o que está em preparação não tem nenhuma', () => {
  const KA = carregar(MODULOS.concat(['js/ui/components.js', 'js/ui/material-ui.js']));
  KA.state.carregar('db');
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Teresa Kiala'), { id: 'eu', tipo: 'aluno' }));
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'eu' };
  KA.u.hoje = () => '2026-12-29';
  const html = KA.materialUi.biblioteca();
  for (const l of KA.material.TODOS) {
    const n = (x) => html.split(x + '="' + l.id + '"').length - 1;
    assert.equal(n('data-livro-baixar'), KA.material.pronto(l) ? 1 : 0, l.id);
    assert.equal(n('data-livro'), KA.material.pronto(l) ? 2 : 0, l.id);
  }
});

test('um volume em preparação não abre, e cada volume pronto tem capa', async () => {
  const { mt } = entrar();
  for (const l of mt.TODOS) {
    if (!mt.pronto(l)) { assert.equal(await mt.abrir(l.id), false); assert.equal(await mt.baixar(l.id), false); }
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
