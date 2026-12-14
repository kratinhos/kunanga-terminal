/* A porta do site: quem vê a apresentação e quem fica no terminal. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const porta = /<script>\s*(\/\* Quem chega sem sessão[\s\S]*?)<\/script>/.exec(html)[1];

/** Para onde vai quem abre o endereço, ou null se ficar no terminal. */
function abrir({ caminho = '/', hash = '', search = '', guardado = {}, instalada = false, iphone, rede = true, protocolo = 'https:' } = {}) {
  let destino = null;
  const window = {};
  vm.runInNewContext(porta, {
    window, document: { documentElement: { style: {} } }, JSON,
    location: { protocol: protocolo, pathname: caminho, hash, search, replace: (x) => { destino = x; } },
    navigator: { onLine: rede, standalone: iphone },
    matchMedia: () => ({ matches: instalada }),
    localStorage: { getItem: (k) => (k in guardado ? guardado[k] : null) }
  });
  assert.equal(!!window.KT_DE_SAIDA, destino !== null);
  return destino;
}

test('sem sessão, a raiz abre a apresentação e leva os parâmetros do link', () => {
  assert.equal(abrir(), '/conhecer/');
  assert.equal(abrir({ caminho: '/index.html' }), '/conhecer/');
  assert.equal(abrir({ search: '?utm_source=instagram' }), '/conhecer/?utm_source=instagram');
  assert.equal(abrir({ guardado: { 'kunanga:db': '{"sessao":null}' } }), '/conhecer/');
});

test('com sessão, ou com a demonstração aberta, fica no terminal', () => {
  assert.equal(abrir({ guardado: { 'kunanga:sessao-nuvem': '{"refresh_token":"x"}' } }), null);
  assert.equal(abrir({ guardado: { 'kunanga:db': '{"sessao":{"papel":"aluno"}}' } }), null);
});

test('os links com # chegam ao terminal', () => {
  for (const hash of ['#entrar', '#registo', '#academia=6c207acb-c51d-4218-9d88-41590b81fa21', '#access_token=a&type=recovery', '#error_description=x', '#/verificar/ABC-123', '#/journal'])
    assert.equal(abrir({ hash }), null, hash);
});

test('a aplicação instalada, sem internet ou aberta de um ficheiro fica no terminal', () => {
  assert.equal(abrir({ instalada: true }), null);
  assert.equal(abrir({ iphone: true }), null);
  assert.equal(abrir({ rede: false }), null);
  assert.equal(abrir({ protocolo: 'file:' }), null);
  assert.equal(abrir({ caminho: '/conhecer/' }), null);
});

test('os botões Entrar das páginas públicas vão para o formulário, não para a raiz', () => {
  for (const f of ['conhecer/index.html', '404.html', 'termos/index.html', 'privacidade/index.html', 'guias/index.html', 'guias/mt5/index.html', 'dicionario/index.html', 'dicionario/sqn/index.html', 'como-trabalhamos/index.html']) {
    const t = fs.readFileSync(path.join(RAIZ, f), 'utf8');
    assert.ok(!/href="(\/|\.\.\/)"/.test(t), f);
    assert.match(t, /href="(\/|\.\.\/)#entrar"/, f);
  }
});