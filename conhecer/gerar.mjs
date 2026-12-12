// Gera conhecer/index.html a partir de conhecer/modelo.html, com o padrão
// africano e os ícones tirados do próprio terminal (src/css/tokens.css e
// src/js/core/utils.js), para a landing page nunca divergir do produto.
//   node conhecer/gerar.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');
const tokens = fs.readFileSync(path.join(RAIZ, 'src/css/tokens.css'), 'utf8');
const utils = fs.readFileSync(path.join(RAIZ, 'src/js/core/utils.js'), 'utf8');

const token = (nome) => {
  const m = new RegExp(`--${nome}: (url\\("data:image/svg\\+xml,[^"]+"\\));`).exec(tokens);
  if (!m) throw new Error('Não encontrei o token --' + nome);
  return `--${nome}: ${m[1]};`;
};
const icone = (nome) => {
  const m = new RegExp(`\\n\\s*${nome}:\\s*'([^']+)'`).exec(utils);
  if (!m) throw new Error('Não encontrei o ícone ' + nome);
  return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${m[1]}</svg>`;
};

let html = fs.readFileSync(path.join(AQUI, 'modelo.html'), 'utf8')
  .replace('%%CONSENTIMENTO%%', () => fs.readFileSync(path.join(RAIZ, 'consentimento.js'), 'utf8'))
  .replace('%%PADRAO%%', token('padrao'))
  .replace('%%FAIXA%%', token('faixa'));
for (const [marca, nome] of [['JOURNAL', 'journal'], ['LIGAR', 'ligar'], ['ANALISE', 'insight'], ['COFRE', 'cofre'], ['BACKTEST', 'backtest'], ['TURMA', 'turma'], ['PAINEL', 'dashboard'], ['MODELOS', 'target'], ['DOWNLOAD', 'download']]) {
  html = html.split(`%%IC_${marca}%%`).join(icone(nome));
}
/* Ícones pequenos (16 px) para a linha "Também incluído". */
const pequeno = (nome) => icone(nome).replace(/width="22" height="22"/, 'width="16" height="16"');
for (const [marca, nome] of [['TURMA_P', 'turma'], ['DOWNLOAD_P', 'download'], ['TEL_P', 'dashboard']]) {
  html = html.split(`%%IC_${marca}%%`).join(pequeno(nome));
}
/* O endereço muda quando o ficheiro muda, para o navegador não ficar com o antigo. */
html = html.replace('%%V_MOV%%', crypto.createHash('sha256').update(fs.readFileSync(path.join(AQUI, 'movimento.js'), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8));
if (/%%[A-Z_]+%%/.test(html)) throw new Error('Ficou uma marca por substituir: ' + html.match(/%%[A-Z_]+%%/)[0]);
fs.mkdirSync(path.join(AQUI, 'img'), { recursive: true });
fs.copyFileSync(path.join(RAIZ, 'src/assets/logo.png'), path.join(AQUI, 'img/logo.png'));
fs.writeFileSync(path.join(AQUI, 'index.html'), html);
console.log('conhecer/index.html —', Math.round(html.length / 1024), 'KB');
