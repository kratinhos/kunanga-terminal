// node --test — os testes do terminal, sem dependências.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar } from './carregar.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Uma academia de demonstração com o primeiro aluno aberto. */
function comAluno() {
  const KA = carregar();
  KA.state.carregar('db');
  const a = KA.state.root.alunos.find((x) => x.tipo !== 'trader');
  KA.state.root.sessao = { papel: 'aluno', alunoId: a.id };
  return { KA, st: KA.state, a };
}

const trade = (id, r, extra) => Object.assign({
  id, data: '2026-10-01', r, aberta: false, plano: 'seguido', emocao: '', checklist: []
}, extra);

test('o index.html publicado corresponde às fontes', () => {
  execFileSync(process.execPath, [path.join(RAIZ, 'build.mjs'), '--check'], { stdio: 'pipe' });
});

test('todos os módulos têm sintaxe válida', async () => {
  const fs = await import('node:fs');
  const pasta = path.join(RAIZ, 'src', 'js');
  const todos = [];
  const andar = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) =>
    e.isDirectory() ? andar(path.join(d, e.name)) : e.name.endsWith('.js') && todos.push(path.join(d, e.name)));
  andar(pasta);
  for (const f of todos) execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  assert.ok(todos.length > 30);
});

test('o email interno do aluno é o mesmo que a Edge Function cria', () => {
  const KA = carregar();
  const id = '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90';
  assert.equal(KA.sessao.emailInterno(' Ana.Kiluanje ', id), 'ana.kiluanje.3f2a9c1e5b7d@alunos.kunanga.app');
  // A mesma fórmula, escrita na função do servidor.
  const funcao = execFileSync('node', ['-e', `
    const s = require('fs').readFileSync(process.argv[1], 'utf8');
    process.stdout.write(/\\$\\{username\\}\\.\\$\\{academiaId\\.replace\\(\\/-\\/g, ''\\)\\.slice\\(0, 12\\)\\}@alunos\\.kunanga\\.app/.test(s) ? 'ok' : 'diferente');
  `, path.join(RAIZ, 'supabase', 'functions', 'contas', 'index.ts')]).toString();
  assert.equal(funcao, 'ok');
});

test('sem link, o terminal fica ligado à academia deste site', () => {
  const KA = carregar();
  KA.nuvem.carregarConfig();
  assert.equal(KA.nuvem.academiaId(), KA.sessao.NUVEM.academia.id);
  KA.nuvem.guardarConfig({ academiaId: '11111111-1111-1111-1111-111111111111', academiaNome: 'Outra' });
  KA.nuvem.carregarConfig();
  assert.equal(KA.nuvem.academiaId(), '11111111-1111-1111-1111-111111111111', 'um link aberto prevalece');
  KA.nuvem.desligar();
  assert.equal(KA.nuvem.academiaId(), KA.sessao.NUVEM.academia.id);
});

test('a migração v9 tira do estado tudo o que servia para entrar', () => {
  const KA = carregar();
  const velho = {
    versao: 8,
    mentor: { nome: 'M', codigo: 'KA-MENTOR', chave: { sal: 'x', iter: 1, hash: 'y' } },
    sessao: { papel: null, alunoId: null }, pacotes: [], aulas: [],
    alunos: [{ id: 'a1', perfil: { nome: 'Ana' }, senhaHash: 'h', senhaSal: 's', senha: 'p', trades: [] }]
  };
  const novo = KA.state.migrar(velho);
  assert.equal(novo.versao, 9);
  assert.equal(novo.mentor.codigo, undefined);
  assert.equal(novo.mentor.chave, undefined);
  assert.equal(novo.alunos[0].senhaHash, undefined);
  assert.equal(novo.alunos[0].senhaSal, undefined);
  assert.equal(novo.alunos[0].senha, undefined);
  assert.equal(KA.state.migrar9(novo).versao, 9);   // idempotente
});

test('cada conta tem o seu espaço, e a demonstração não se mistura', () => {
  const KA = carregar();
  KA.state.carregar('db');
  assert.ok(KA.state.root.alunos.length > 0, 'a demonstração traz alunos de exemplo');
  assert.ok(KA.state.eDemo());

  KA.state.carregar('db:acad:user1');
  assert.equal(KA.state.root.alunos.length, 0, 'uma conta começa vazia');
  assert.equal(KA.state.eDemo(), false);
  KA.state.root.mentor.nome = 'Conta 1';
  KA.state.guardarJa();

  KA.state.carregar('db:acad:user2');
  assert.notEqual(KA.state.root.mentor.nome, 'Conta 1');
  KA.state.carregar('db:acad:user1');
  assert.equal(KA.state.root.mentor.nome, 'Conta 1');
});

test('as métricas e a análise ignoram operações por fechar', () => {
  const { KA, st, a } = comAluno();
  a.trades = [trade('t1', 1), trade('t2', 2), trade('t3', null, { aberta: true })];
  const m = st.metricas();
  assert.equal(m.trades, 2);
  assert.equal(m.porFechar, 1);
  assert.equal(m.winRate, 100);
  assert.equal(KA.insights.analisar().amostraTotal, 2);
});

test('juntarPorId guarda tudo, e a versão local ganha', () => {
  const { KA } = comAluno();
  const r = KA.sync.juntarPorId([{ id: 1, v: 'local' }, { id: 2, v: 'só local' }], [{ id: 1, v: 'remoto' }, { id: 3, v: 'só remoto' }]);
  assert.deepEqual(Array.from(r, (x) => x.id).sort(), [1, 2, 3]);
  assert.equal(r.find((x) => x.id === 1).v, 'local');
});

test('o mentor num dispositivo novo recupera as fichas da turma antes de publicar', () => {
  const KA = carregar();
  KA.state.carregar('db:acad:mentor');
  KA.state.root.sessao = { papel: 'mentor', alunoId: null };
  const a = KA.sync.importarFichaMentor('x1', {
    nome: 'Bruno', notas: [{ id: 'n1', texto: 'foca no plano' }], matricula: { pacoteId: 'p1', expira: '2027-01-01' },
    certificados: [], tarefas: [], tipo: 'trader', username: 'bruno.s', ativo: true
  });
  assert.equal(a.perfil.nome, 'Bruno');
  assert.equal(a.notas.length, 1);
  assert.equal(a.matricula.pacoteId, 'p1');
  assert.equal(a.tipo, 'trader');
  assert.equal(a.username, 'bruno.s', 'o utilizador vem da nuvem, não é inventado de novo');

  // Uma nota escrita aqui entretanto não se perde com a ficha antiga da nuvem.
  a.notas.push({ id: 'n2', texto: 'nova' });
  KA.sync.importarFichaMentor('x1', { notas: [{ id: 'n1', texto: 'foca no plano' }] });
  assert.deepEqual(Array.from(a.notas, (n) => n.id).sort(), ['n1', 'n2']);
});

test('o aluno recupera a pasta da nuvem sem perder o que registou aqui', () => {
  const KA = carregar();
  KA.state.carregar('db:acad:aluno');
  const eu = Object.assign(KA.ALUNO_VAZIO(), { id: 'al1' });
  KA.state.root.alunos.push(eu);
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'al1' };

  // Dispositivo virgem: o perfil e as metas vêm da nuvem.
  KA.sync.recuperarMinhaPasta({ id: 'al1', perfil: { nome: 'Ana Real' }, metas: { horasSemana: 3 }, trades: [trade('t1', 1)] });
  assert.equal(eu.perfil.nome, 'Ana Real');
  assert.equal(eu.metas.horasSemana, 3);
  assert.equal(eu.trades.length, 1);

  // Depois de trabalhar aqui, a cópia antiga da nuvem junta-se, não substitui.
  eu.trades.push(trade('t2', -1));
  eu.perfil.nome = 'Ana Editada';
  KA.sync.recuperarMinhaPasta({ id: 'al1', perfil: { nome: 'Ana Real' }, trades: [trade('t1', 1)] });
  assert.deepEqual(Array.from(eu.trades, (t) => t.id).sort(), ['t1', 't2']);
  assert.equal(eu.perfil.nome, 'Ana Editada');

  // A pasta de outro aluno não entra.
  assert.equal(KA.sync.recuperarMinhaPasta({ id: 'outro', trades: [] }), false);
});

test('a sincronização do aluno recebe o mentor e publica a pasta', async () => {
  const KA = carregar();
  KA.state.carregar('db:acad:aluno');
  const eu = Object.assign(KA.ALUNO_VAZIO(), { id: 'al1' });
  KA.state.root.alunos.push(eu);
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'al1' };
  const docs = [
    { chave: 'academia', valor: { mentor: { nome: 'Mentor K' }, pacotes: [{ id: 'p1', nome: 'Prime', fases: [] }], aulas: [] } },
    { chave: 'mentor:al1', valor: { nome: 'Délcio', notas: [{ id: 'n1', texto: 'olá' }], matricula: { pacoteId: 'p1' } } },
    { chave: 'aluno:al1', valor: { id: 'al1', perfil: { nome: 'Délcio' }, trades: [trade('t1', 1)] } }
  ];
  await KA.nuvem.absorver(docs);
  assert.equal(KA.state.root.mentor.nome, 'Mentor K');
  assert.equal(eu.trades.length, 1);
  assert.equal(eu.notas.length, 1);

  const escritos = [];
  KA.nuvem.escrever = async (chave, valor) => { escritos.push([chave, valor]); };
  assert.equal(await KA.nuvem.publicar(), 1);
  assert.deepEqual(escritos.map(([k]) => k), ['aluno:al1']);

  // O pacote que o mentor envia por ficheiro também não parte.
  KA.state.root.sessao = { papel: 'mentor', alunoId: null };
  assert.equal(KA.sync.exportarParaAluno(eu).mentor.nome, 'Mentor K');
});

test('o que o mentor publica não leva senhas nem códigos', async () => {
  const KA = carregar();
  KA.state.carregar('db:acad:mentor');
  KA.state.root.sessao = { papel: 'mentor', alunoId: null };
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Ana'), { id: 'a1', username: 'ana', senhaHash: 'h', senhaSal: 's', codigo: 'KA-XXXX' }));
  KA.state.root.mentor = { nome: 'M', chave: { hash: 'x' }, codigo: 'KA-MENTOR' };
  const escritos = [];
  KA.nuvem.escrever = async (chave, valor) => { escritos.push([chave, valor]); };
  await KA.nuvem.publicar();
  const texto = JSON.stringify(escritos);
  for (const proibido of ['senhaHash', 'senhaSal', 'KA-XXXX', 'KA-MENTOR', '"chave":{']) {
    assert.ok(!texto.includes(proibido), `não devia publicar ${proibido}`);
  }
  assert.deepEqual(escritos.map(([k]) => k).sort(), ['academia', 'mentor:a1']);
});

test('os códigos de acesso e de certificado usam o gerador do sistema', () => {
  const KA = carregar();
  const vistos = new Set(Array.from({ length: 200 }, () => KA.acesso.codigoCertificado()));
  assert.equal(vistos.size, 200);
  assert.match(KA.acesso.codigoCertificado(), /^KA-\d{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
});

test('os indicadores medem drawdown, sequências, SQN e perdas além do stop', () => {
  const { KA } = comAluno();
  // Por ordem: +2, −1, −1, −1.5, +3, −1  →  curva 2, 1, 0, −1.5, 1.5, 0.5
  const t = [2, -1, -1, -1.5, 3, -1].map((r, i) => trade('i' + i, r, { data: `2026-10-0${i + 1}` }));
  const ind = KA.insights.indicadores(t);
  assert.equal(ind.n, 6);
  assert.equal(ind.maxDD, 3.5, 'do pico de 2R ao fundo de −1,5R');
  assert.equal(ind.ddAtual, 1.5, 'abaixo do pico de 2R, a 0,5R');
  assert.equal(ind.maxSeqPerdas, 3);
  assert.equal(ind.alemDoStop, 1, 'só a perda de −1,5R passa do stop');
  assert.equal(+ind.fatorLucro.toFixed(2), 1.11);
  assert.ok(ind.sqn > 0 && ind.sqn < 1.6, 'expectativa positiva, mas ainda ruído');
  assert.equal(ind.faixas.reduce((s, f) => s + f.n, 0), 6, 'cada operação cai numa faixa só');
  assert.equal(ind.faixas.find((f) => f.nome.startsWith('−1 a')).n, 3, '−1R é um stop cumprido');
});

test('a análise avisa quando as perdas passam do risco planeado', () => {
  const { KA, a } = comAluno();
  a.trades = [1.5, -1, 2, -2.4, 1, -1.8, 0.8].map((r, i) => trade('s' + i, r, { data: `2026-10-1${i}` }));
  const d = KA.insights.analisar().descobertas.find((x) => x.titulo === 'Perdas maiores do que o risco');
  assert.ok(d, 'a regra aparece');
  assert.equal(d.tom, 'risco');
});

test('o Z-score separa resultados em série de resultados que alternam', () => {
  const { KA } = comAluno();
  const alterna = KA.insights.zScore([1, -1, 1, -1, 1, -1, 1, -1, 1, -1]);
  assert.ok(alterna.z > 2.9 && alterna.probabilidade > 99, 'dez alternâncias seguidas não são acaso');
  const series = KA.insights.zScore([1, 1, 1, 1, 1, -1, -1, -1, -1, -1]);
  assert.ok(series.z < -2.3 && series.probabilidade > 98, 'cinco ganhos e depois cinco perdas é uma série');
  assert.equal(KA.insights.zScore([1, -1, 1]), null, 'abaixo de 10 operações não há teste');
  assert.ok(Math.abs(KA.insights.normalCdf(0.98) - 0.8365) < 0.001);
});

test('as estatísticas avançadas recortam por hora, dia, duração e lado', () => {
  const { KA } = comAluno();
  const t = [
    trade('a', 2, { data: '2026-10-05', hora: '09:10', direcao: 'Compra', tempo: 10, riscoPct: 1, usd: 200 }),
    trade('b', -1, { data: '2026-10-05', hora: '14:20', direcao: 'Venda', tempo: 90, riscoPct: 1, usd: -100 }),
    trade('c', 1, { data: '2026-10-06', hora: '09:40', direcao: 'Compra', tempo: 20, riscoPct: 1, usd: 100 })
  ];
  const av = KA.insights.avancadas(t);
  assert.equal(av.compras.ganhas, 2);
  assert.equal(av.vendas.n, 1);
  assert.deepEqual(Array.from(av.porHora, (h) => h.nome), ['09h', '14h']);
  assert.equal(av.porDia[0].nome, 'Segunda');
  assert.equal(av.usd.total, 200);
  assert.equal(+av.ahpr.toFixed(4), +(2 / 3).toFixed(4), 'média de +2%, −1% e +1%');
  assert.ok(av.ghpr < av.ahpr, 'a média geométrica fica abaixo da aritmética');
  assert.equal(av.duracao.perdidas, 90);
});

test('o risco de ruína sobe com o risco por operação e repete-se com o mesmo journal', () => {
  const { KA } = comAluno();
  const rs = [2, -1, -1, 1.5, -1, 3, -1, -1, 0.5, -1, 2, -1];
  const baixo = KA.insights.riscoDeRuina(rs, 0.5), alto = KA.insights.riscoDeRuina(rs, 5);
  const p20 = (r) => r.niveis.find((n) => n.perda === 20).prob;
  assert.ok(p20(alto) > p20(baixo));
  assert.equal(p20(KA.insights.riscoDeRuina(rs, 5)), p20(alto), 'a mesma semente dá o mesmo número');
});

test('o certificado sai com a assinatura e o nome do mentor', () => {
  const { KA, a } = comAluno();
  a.matricula = a.matricula || {};
  KA.state.root.mentor = { nome: 'Délcio Bessa', assinatura: 'data:image/png;base64,AAAA' };
  if (!KA.programa.progresso(a).pacote) return;   // sem pacote de exemplo não há o que emitir
  const c = KA.acesso.emitirCertificado(a);
  assert.equal(c.emitidoPor, 'Délcio Bessa');
  assert.equal(c.assinatura, 'data:image/png;base64,AAAA', 'a assinatura viaja dentro do certificado');
});

test('a assinatura do mentor vem da nuvem e não passa por ficha de aluno', async () => {
  const KA = carregar();
  KA.state.carregar('db:acad:mentor');
  KA.state.root.sessao = { papel: 'mentor', alunoId: null };
  KA.sessao.utilizador = () => ({ id: 'u-mentor' });
  KA.state.root.mentor = { nome: 'Paulo Domingos', assinatura: null, assinaturaEm: '2026-11-01T10:00:00Z' };
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Aluno'), {
    certificados: [{ codigo: 'KA-1', aluno: 'Aluno', data: '2026-11-01' }] }));
  const antes = KA.state.root.alunos.length;
  await KA.nuvem.absorver([
    { chave: 'mentor:~assinatura:u-mentor', valor: { nome: 'Paulo Domingos', assinatura: 'data:image/webp;base64,XYZ', em: '2026-11-04T12:00:00Z' } },
    { chave: 'mentor:~assinatura:outro', valor: { assinatura: 'data:image/webp;base64,OUTRO', em: '2026-11-05T12:00:00Z' } }
  ]);
  assert.equal(KA.state.root.alunos.length, antes, 'nenhum aluno fantasma');
  assert.equal(KA.state.root.mentor.assinatura, 'data:image/webp;base64,XYZ', 'só a deste mentor, e a mais recente');
  assert.equal(KA.state.root.alunos[antes - 1].certificados[0].assinatura, 'data:image/webp;base64,XYZ', 'o certificado já emitido fica assinado');

  // Uma assinatura mais antiga na nuvem não apaga a deste dispositivo.
  KA.state.root.mentor.assinaturaEm = '2026-11-06T00:00:00Z';
  await KA.nuvem.absorver([{ chave: 'mentor:~assinatura:u-mentor', valor: { assinatura: null, em: '2026-11-04T12:00:00Z' } }]);
  assert.equal(KA.state.root.mentor.assinatura, 'data:image/webp;base64,XYZ');
});

test('os dois traders de demonstração mostram o que a Análise deve ver', async () => {
  const { NUCLEO } = await import('./carregar.mjs');
  const mods = [...NUCLEO];
  mods.splice(mods.indexOf('js/core/seed.js') + 1, 0, 'js/core/traders-demo.js');
  const KA = carregar(mods);
  KA.state.carregar('db');
  const R = KA.state.root;
  const ver = (nome) => {
    const t = R.alunos.find((a) => a.perfil.nome === nome);
    assert.equal(t.tipo, 'trader');
    R.sessao = { papel: 'aluno', alunoId: t.id };
    return KA.insights.analisar();
  };

  const marta = ver('Marta Neto');
  assert.ok(marta.indicadores.n > 150, 'um ano de operações');
  assert.ok(marta.indicadores.expectativa > 0.2 && marta.indicadores.sqn > 2, 'vantagem real e consistente');
  assert.equal(marta.indicadores.alemDoStop, 0, 'nunca passa do stop');
  assert.ok(marta.descobertas.some((d) => d.titulo === 'O stop é respeitado'));

  const jorge = ver('Jorge Calunga');
  assert.ok(jorge.indicadores.expectativa < 0 && jorge.indicadores.fatorLucro < 1, 'sem vantagem');
  assert.ok(jorge.indicadores.alemDoStop > 20, 'afasta o stop');
  const titulos = jorge.descobertas.map((d) => d.titulo);
  assert.ok(titulos.some((x) => /arriscas mais/.test(x)), 'vê a subida de risco depois de perder');
  assert.ok(!titulos.includes('Não persegues perdas'), 'não elogia quem persegue perdas');
  assert.ok(titulos.includes('Perdas maiores do que o risco'));
});

test('o nome novo do mentor chega aos certificados que ele já emitiu', async () => {
  const KA = carregar();
  KA.state.carregar('db:acad:mentor');
  KA.state.root.sessao = { papel: 'mentor', alunoId: null };
  KA.sessao.utilizador = () => ({ id: 'u-mentor' });
  KA.state.root.mentor = { nome: 'Mentor da Kunanga' };
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Aluno'), { certificados: [
    { codigo: 'KA-1', emitidoPor: 'Mentor da Kunanga' }, { codigo: 'KA-2', emitidoPor: 'Outra pessoa' }] }));
  await KA.nuvem.absorver([{ chave: 'academia', valor: { mentor: { nome: 'Paulo Domingos' }, pacotes: [], aulas: [] } }]);
  const certs = KA.state.root.alunos[KA.state.root.alunos.length - 1].certificados;
  assert.equal(KA.state.root.mentor.nome, 'Paulo Domingos');
  assert.equal(certs[0].emitidoPor, 'Paulo Domingos');
  assert.equal(certs[1].emitidoPor, 'Outra pessoa', 'os de outra pessoa ficam como estão');
});

test('os textos antigos do programa oficial são trocados pelos reescritos, e só esses', () => {
  const KA = carregar();
  const pacotes = [{ descricao: 'Da leitura de liquidez à vantagem estatística — e as regras que decidem se uma operação existe.',
    fases: [{ nome: 'F', objetivo: 'Identificar as zonas onde a entrada tem sentido — e as que só parecem ter.',
      modulos: [{ nome: 'M', temas: [{ titulo: 'SH — Stop Hunt' }, { titulo: 'O meu tema — escrito pelo mentor' }] }] }] }];
  assert.equal(KA.atualizarTextosPrograma(pacotes), 3);
  assert.equal(pacotes[0].fases[0].modulos[0].temas[0].titulo, 'SH (Stop Hunt)');
  assert.equal(pacotes[0].fases[0].modulos[0].temas[1].titulo, 'O meu tema — escrito pelo mentor');
  assert.ok(!/—/.test(pacotes[0].descricao));
  assert.equal(KA.atualizarTextosPrograma(pacotes), 0);
});

test('planos: preço por mês, poupança face ao mensal e estado do período de teste', async () => {
  const { NUCLEO } = await import('./carregar.mjs');
  const KA = carregar(NUCLEO.concat(['js/core/pagamentos.js']));
  const pg = KA.pagamentos;
  const [m, t, a] = pg.precos({ mensal: 15000, trimestral: 40500, anual: 144000 });
  assert.equal(m.poupa, null);
  assert.equal(t.porMes, 13500);
  assert.equal(t.poupa, 10);
  assert.equal(a.poupa, 20);
  assert.equal(pg.precos({ mensal: 15000 })[1].valor, null, 'um plano sem preço não aparece');
  assert.equal(pg.diasDeTeste('2026-11-20', '2026-11-06'), 14);
  assert.equal(pg.diasDeTeste('2026-11-06', '2026-11-06'), 0);
  assert.equal(pg.estadoDe([], { teste_ate: '2026-11-20' }, '2026-11-10'), 'teste');
  assert.equal(pg.estadoDe([], { teste_ate: '2026-11-20' }, '2026-11-21'), 'teste-acabou');
  assert.equal(pg.estadoDe([], { plano: 'anual', acesso_ate: '2027-11-01' }, '2026-11-10'), 'em-dia');
  assert.equal(pg.estadoDe([], { plano: 'mensal', acesso_ate: '2026-11-01' }, '2026-11-10'), 'suspenso');
  assert.equal(pg.estadoDe([], { cobranca_mensal: null }, '2026-11-10'), null);
});

test('a sequência a operar não quebra num fim de semana vazio, e conta o fim de semana com operações', () => {
  const KA = carregar();
  const u = KA.u;
  const fds = (iso) => [0, 6].includes(new Date(iso + 'T12:00:00').getDay());
  // Dias úteis dos últimos 15 dias, como um trader de forex.
  const uteis = [];
  for (let i = 0; i < 15; i++) if (!fds(u.diasAtras(i))) uteis.push(u.diasAtras(i));
  const semRegra = u.streak(uteis);
  const comRegra = u.streak(uteis, { fimDeSemanaLivre: true });
  assert.equal(comRegra, uteis.length, 'cada dia útil conta e o fim de semana não parte a sequência');
  assert.ok(semRegra < comRegra, 'sem a regra, o primeiro fim de semana partia a sequência');
  // Um sábado com uma operação de cripto soma à sequência.
  let sabado = null;
  for (let i = 1; i < 15 && !sabado; i++) if (new Date(u.diasAtras(i) + 'T12:00:00').getDay() === 6) sabado = u.diasAtras(i);
  assert.equal(u.streak(uteis.concat([sabado]), { fimDeSemanaLivre: true }), uteis.length + 1);
  // Um dia útil em falta continua a partir.
  const semUm = uteis.filter((d) => d !== uteis[2]);
  assert.ok(u.streak(semUm, { fimDeSemanaLivre: true }) < uteis.length - 1);
});

test('segurança: só imagens seguras chegam a um atributo src', () => {
  const KA = carregar();
  const s = KA.u.src;
  assert.equal(s('x" onerror="alert(1)'), '', 'não sai das aspas do atributo');
  assert.equal(s('javascript:alert(1)'), '');
  assert.equal(s('data:text/html;base64,PHNjcmlwdD4='), '', 'só data-URL de imagem');
  assert.equal(s('data:image/svg+xml;base64,PHN2Zz4='), '', 'SVG fica de fora (pode levar script)');
  assert.equal(s('https://a"b.com/x.png'), '');
  assert.equal(s('data:image/png;base64,iVBORw0KGgo='), 'data:image/png;base64,iVBORw0KGgo=');
  assert.equal(s('https://dbvkbhdsfqelgreuvnbg.supabase.co/x.png'), 'https://dbvkbhdsfqelgreuvnbg.supabase.co/x.png');
});

test('segurança: o site publicado só leva o que é público, com CSP sem scripts soltos', async () => {
  const fs = await import('node:fs');
  execFileSync(process.execPath, [path.join(RAIZ, 'build.mjs')], { stdio: 'pipe' });
  const pub = path.join(RAIZ, 'publicar');
  for (const fora of ['src', 'supabase', 'tests', 'build.mjs', 'README.md', 'conhecer/modelo.html', 'conhecer/gerar.mjs']) {
    assert.ok(!fs.existsSync(path.join(pub, fora)), `${fora} não pode ir para o site`);
  }
  for (const dentro of ['index.html', 'sw.js', '_headers', 'mt5/KunangaTerminal.mq5', 'conhecer/index.html', 'privacidade/index.html']) {
    assert.ok(fs.existsSync(path.join(pub, dentro)), `${dentro} tem de ir para o site`);
  }
  const cab = fs.readFileSync(path.join(pub, '_headers'), 'utf8');
  for (const l of cab.split('\n')) assert.ok(l.length < 2000, 'a Cloudflare ignora linhas com mais de 2000 caracteres');
  const csp = /^\/\n {2}Content-Security-Policy: (.+)$/m.exec(cab)[1];
  const script = csp.split('; ').find((d) => d.startsWith('script-src'));
  assert.ok(!/unsafe-inline|unsafe-eval|\*/.test(script), 'script-src sem unsafe-inline, unsafe-eval nem *');
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(cab, /X-Content-Type-Options: nosniff/);
  // Cada script embutido no index publicado tem o seu hash na CSP.
  const html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  const crypto = await import('node:crypto');
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    const h = crypto.createHash('sha256').update(m[1], 'utf8').digest('base64');
    assert.ok(script.includes(h), 'falta o hash de um script embutido');
  }
});

test('terminal gratuito: a data acaba com o teste e os planos, mas não com a mensalidade de um curso', async () => {
  const { NUCLEO } = await import('./carregar.mjs');
  const KA = carregar(NUCLEO.concat(['js/core/pagamentos.js']));
  const pg = KA.pagamentos, DESDE = '2027-01-04';
  const expirado = { aluno_id: 'a', teste_ate: '2026-12-07', acesso_ate: '2026-12-07', plano: null, cobranca_mensal: null };

  // Na véspera nada muda; no dia, quem estava em pausa volta a entrar.
  assert.equal(pg.eGratuito(DESDE, '2027-01-03'), false);
  assert.equal(pg.gratuitoEmBreve(DESDE, '2027-01-03'), DESDE);
  assert.equal(pg.normalizar(expirado, DESDE, '2027-01-03').acesso_ate, '2026-12-07');
  assert.equal(pg.eGratuito(DESDE, DESDE), true);
  assert.equal(pg.gratuitoEmBreve(DESDE, DESDE), null);
  const livre = pg.normalizar(expirado, DESDE, DESDE);
  assert.equal(livre.acesso_ate, null);
  assert.equal(pg.estadoDe([], livre, DESDE), null, 'sem cobrança nem aviso');
  assert.equal(expirado.acesso_ate, '2026-12-07', 'não mexe no original');

  // Um curso com mensalidade continua a depender do pagamento.
  const curso = { aluno_id: 'b', acesso_ate: '2026-12-01', cobranca_mensal: 15000 };
  assert.equal(pg.estadoDe([], pg.normalizar(curso, DESDE, '2027-02-01'), '2027-02-01'), 'suspenso');

  // Uma academia sem data marcada fica como estava.
  assert.equal(pg.eGratuito(null, '2030-01-01'), false);
  assert.equal(pg.normalizar(expirado, null, '2030-01-01').teste_ate, '2026-12-07');
});
