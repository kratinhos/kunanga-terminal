// Carrega módulos do terminal num contexto isolado, com o mínimo de navegador
// que eles precisam (localStorage em memória, document vazio). Cada chamada
// devolve um KA novo, para os testes não partilharem estado.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

export const NUCLEO = [
  'js/core/utils.js', 'js/core/auth.js', 'js/core/contas.js', 'js/core/store.js', 'js/core/state.js',
  'js/core/seed.js', 'js/core/curriculo.js', 'js/core/programa.js', 'js/core/acesso.js',
  'js/core/sync.js', 'js/core/sessao.js', 'js/core/nuvem.js', 'js/core/insights.js'
];

export function carregar(modulos = NUCLEO) {
  const mem = new Map();
  const localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
    key: (i) => [...mem.keys()][i] ?? null,
    get length() { return mem.size; }
  };
  const elemento = () => ({ classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {},
    addEventListener() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [] });
  const document = {
    addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
    createElement: elemento, body: elemento(), documentElement: elemento()
  };
  const janela = {
    localStorage, document, crypto: globalThis.crypto, TextEncoder, URL, Blob,
    setTimeout, clearTimeout, console, matchMedia: () => ({ matches: false, addEventListener() {} }),
    location: { protocol: 'https:', origin: 'https://terminal.exemplo', hash: '', pathname: '/', search: '' },
    navigator: {}, history: { replaceState() {} }, atob, btoa, fetch: async () => { throw new Error('sem rede nos testes'); }
  };
  janela.window = janela;
  const ctx = vm.createContext(janela);
  for (const m of modulos) vm.runInContext(fs.readFileSync(path.join(SRC, m), 'utf8'), ctx, { filename: m });
  const KA = janela.KA;
  KA.u.toast = () => {};
  if (KA.Store) KA.Store.init();
  return KA;
}
