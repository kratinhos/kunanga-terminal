// O resumo do mês: que mês está pronto, o que conta e o que se cala por falta de dados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { carregar, NUCLEO } from './carregar.mjs';

const HOJE = '2026-12-13';
function entrar(trades, diario = []) {
  const KA = carregar(NUCLEO.concat(['js/core/dia.js', 'js/core/diario.js', 'js/core/mes.js']));
  KA.state.carregar('db');
  KA.state.root.alunos.push(Object.assign(KA.ALUNO_VAZIO('Teresa'), { id: 'eu', tipo: 'trader', trades, diario }));
  KA.state.root.sessao = { papel: 'aluno', alunoId: 'eu' };
  return KA.mes;
}
const op = (data, r, o) => Object.assign({ id: data + r + Math.random(), data, hora: '10:00', r, ativo: 'MNQ', modelo: '', janela: '', plano: '' }, o);

test('o mês anterior passa o ano e só está pronto com operações que cheguem', () => {
  const l = [op('2026-11-03', 2), op('2026-11-03', -1), op('2026-11-10', 1)];
  const mes = entrar(l);
  assert.equal(mes.anterior('2027-01'), '2026-12');
  assert.equal(mes.pronto(HOJE), '2026-11');
  assert.equal(mes.tem('2026-12', HOJE), false);
  assert.equal(entrar(l.slice(1)).pronto(HOJE), null);
  assert.equal(entrar([]).pronto(HOJE), null);
  assert.equal(entrar([]).calcular('2026-11'), null);
});

test('soma o mês, guarda a curva por dia e compara com o anterior', () => {
  const x = entrar([op('2026-10-30', -1), op('2026-11-03', 2), op('2026-11-03', -1), op('2026-11-10', -2), op('2026-11-12', 0),
    op('2026-11-12', null, { aberta: true }), op('2026-12-01', 9)]).calcular('2026-11');
  assert.equal(x.n, 4);
  assert.equal(x.r, -1);
  assert.deepEqual([x.ganhos, x.perdas, x.acerto], [1, 2, 25]);
  assert.deepEqual(Array.from(x.curva, (p) => p.valor), [1, -1, -1]);
  assert.deepEqual([x.melhor.data, x.pior.data, x.verdes], ['2026-11-03', '2026-11-10', 1]);
  assert.equal(x.antes.r, -1);
});

test('num mês só de perdas não há melhor dia, e num só de ganhos não há pior', () => {
  assert.equal(entrar([op('2026-11-03', -1), op('2026-11-04', -1)]).calcular('2026-11').melhor, null);
  assert.equal(entrar([op('2026-11-03', 1), op('2026-11-04', 1)]).calcular('2026-11').pior, null);
});

test('compara modelos com três operações cada, e sem eles passa às janelas', () => {
  const tres = (o, r) => [3, 4, 5].map((d) => op(`2026-11-0${d}`, r, o));
  const a = entrar([...tres({ modelo: 'A' }, 1), ...tres({ modelo: 'B' }, -1), op('2026-11-06', 9, { modelo: 'C' })]).calcular('2026-11').grupo;
  assert.deepEqual([a.nome, ...a.linhas.map((l) => l.rotulo)], ['modelo', 'A', 'B']);
  const b = entrar([...tres({ modelo: 'A', janela: 'Ásia' }, -1), ...tres({ modelo: 'A', janela: 'Londres' }, 1)]).calcular('2026-11').grupo;
  assert.deepEqual([b.nome, b.linhas[0].rotulo], ['janela', 'Londres']);
});

test('os ecrãs sem dados ficam de fora', () => {
  const mes = entrar([op('2026-11-03', 1), op('2026-11-03', 1), op('2026-11-03', 1)]);
  assert.deepEqual(Array.from(mes.ecras(mes.calcular('2026-11'))), ['capa', 'resultado', 'acerto', 'fim']);
  const cheio = entrar([3, 4, 5].flatMap((d) => [op(`2026-11-0${d}`, 1, { plano: 'seguido' }), op(`2026-11-0${d}`, -1, { ativo: 'MES', plano: 'violado' })]),
    [{ id: '2026-11-04', revisao: { plano: 'sim', licao: 'Esperar o fecho.' } }, { id: '2026-12-01', revisao: { plano: 'sim', licao: 'De outro mês.' } }]);
  const x = cheio.calcular('2026-11');
  assert.equal(x.diario.licao.texto, 'Esperar o fecho.');
  assert.deepEqual([x.plano.dentro.n, x.plano.fora.media], [3, -1]);
  assert.deepEqual(Array.from(cheio.ecras(x)), ['capa', 'resultado', 'acerto', 'dias', 'grupo', 'plano', 'licao', 'fim']);
});

test('as mesas do terminal são as da página inicial, e os links de afiliado são https', () => {
  const KA = carregar(['js/core/utils.js', 'js/core/parceiros.js']);
  const l = JSON.parse(fs.readFileSync(new URL('../conhecer/parceiros.json', import.meta.url), 'utf8'));
  assert.equal(JSON.stringify(KA.parceiros), JSON.stringify({ mesas: l.mesas, corretoras: l.corretoras }));
  [...l.mesas, ...l.corretoras].forEach((m) => {
    assert.ok(fs.existsSync(new URL('../conhecer/img/parceiros/' + m.logo, import.meta.url)), 'falta o símbolo: ' + m.nome);
    if (m.afiliado && m.afiliado.link) assert.match(m.afiliado.link, /^https:\/\//);
    if (m.afiliado && m.afiliado.brevemente) assert.equal(m.afiliado.link, undefined);
  });
});
