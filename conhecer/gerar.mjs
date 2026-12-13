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
/* Mesas, corretoras e botões de afiliado, a partir de parceiros.json. */
const parceiros = JSON.parse(fs.readFileSync(path.join(AQUI, 'parceiros.json'), 'utf8'));
/* A mesma lista serve a página das mesas, dentro do terminal. */
const { mesas, corretoras } = parceiros;
fs.writeFileSync(path.join(RAIZ, 'src/js/core/parceiros.js'), `/* Gerado por conhecer/gerar.mjs a partir de conhecer/parceiros.json. Não editar à mão. */\n(window.KA = window.KA || {}).parceiros = ${JSON.stringify({ mesas, corretoras }, null, 2)};\n`);
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const PLATAFORMA = { mt5: 'MT5', mt4: 'MT4', ctrader: 'cTrader', ninjatrader: 'NinjaTrader', tradovate: 'CSV da Tradovate', tradingview: 'TradingView', csv: 'CSV ou à mão' };
const simbolo = (p) => {
  const rel = p.logo ? `img/parceiros/${p.logo}` : `img/blocos/${p.plataformas[0]}.webp`;
  if (!fs.existsSync(path.join(AQUI, rel))) throw new Error('Falta o ficheiro ' + rel);
  return p.logo ? `<img class="lg" src="${rel}" alt="" width="160" height="160" loading="lazy">` : `<img class="bl" src="${rel}" alt="" width="560" height="560" loading="lazy">`;
};
const laco = (p) => (!p.afiliado ? '' : p.parceira ? 'Parceira · ' : p.afiliado.brevemente ? 'Brevemente · ' : 'Afiliada · ');
const linha = (p) => `<li>${simbolo(p)}<span><small>${laco(p)}${p.plataformas.map((x) => PLATAFORMA[x]).join(' · ')}</small>${esc(p.nome)}</span></li>`;
/* Um botão por afiliação. Sem link (parceria sem endereço, ou por começar) fica só o cartão, que também abre. */
const SETA = '<i aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></i>';
const botao = (p) => {
  const a = p.afiliado;
  if (a.link && !/^https:\/\//.test(a.link)) throw new Error('O link de afiliado tem de ser https: ' + p.nome);
  if (!a.link !== !a.codigo) throw new Error('O link e o código andam juntos: ' + p.nome);
  if (a.brevemente && a.link) throw new Error('Com link já não é brevemente: ' + p.nome);
  const [longo, curto] = a.brevemente ? ['Brevemente', 'Brevemente']
    : a.codigo && !a.desconto ? [`Código ${a.codigo}`, `Código ${a.codigo}`]
    : a.codigo ? [`Menos ${a.desconto}, código ${a.codigo}`, `${a.desconto}, ${a.codigo}`] : ['Mesa parceira da Kunanga', 'Parceira'];
  const dentro = `<img src="img/parceiros/${p.logo}" alt="" width="160" height="160" loading="lazy"><span class="afil-mais"><span class="afil-txt"><span><b>${esc(p.nome)}</b><small><span class="longo">${esc(longo)}</span><span class="curto">${esc(curto)}</span></small></span>${a.link ? SETA : ''}</span></span>`;
  const comum = `class="afil" style="--cor:${esc(a.cor)}" aria-label="${esc(`${p.nome}. ${longo}`)}"`;
  return `<li>${a.link ? `<a ${comum} href="${esc(a.link)}" target="_blank" rel="sponsored noopener">${dentro}</a>` : `<button type="button" ${comum}>${dentro}</button>`}</li>`;
};
const comAfiliado = [...parceiros.mesas, ...parceiros.corretoras].filter((p) => p.afiliado);
/* A palavra grande de cada botão, letra a letra: quem a mostra é o movimento.js. */
const palavra = (p) => `<span class="afil-palavra${p.fixa ? ' fixa' : ''}" style="--cor:${esc(p.afiliado.cor)}">${[...(p.fixa || (p.parceira ? 'PARCEIRA' : 'AFILIADA'))].map((l, i) => `<b style="--d:${i * 55}ms">${l}</b>`).join('')}</span>`;
const recuo = '\n            ';
html = html.replace('%%AFILIADOS%%', () => comAfiliado.map(botao).join(recuo)).replace('%%PALAVRAS%%', () => [{ fixa: 'PARCERIAS', afiliado: { cor: '#0B4FB3' } }, ...comAfiliado].map(palavra).join(''))
  
  .replace(/%%FILA_(MESAS|CORRETORAS)%%/g, (_, q) => `--volta:${parceiros[q.toLowerCase()].length * 6}s`)
  .replace('%%MESAS%%', () => parceiros.mesas.map(linha).join(recuo))
  .replace('%%CORRETORAS%%', () => parceiros.corretoras.map(linha).join(recuo));
/* O endereço muda quando o ficheiro muda, para o navegador não ficar com o antigo. */
html = html.replace('%%V_MOV%%', crypto.createHash('sha256').update(fs.readFileSync(path.join(AQUI, 'movimento.js'), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8));
/* O mesmo para as imagens: o site guarda-as um dia no navegador, e uma imagem nova com o nome antigo não aparecia. */
const versao = (rel) => crypto.createHash('sha256').update(fs.readFileSync(path.join(AQUI, rel))).digest('hex').slice(0, 8);
html = html.replace(/(["'(])(img\/[\w\-\/.]+\.(?:webp|png|jpe?g|svg))(?=["')])/g, (_, antes, rel) => `${antes}${rel}?v=${versao(rel)}`);
if (/%%[A-Z_]+%%/.test(html)) throw new Error('Ficou uma marca por substituir: ' + html.match(/%%[A-Z_]+%%/)[0]);
fs.mkdirSync(path.join(AQUI, 'img'), { recursive: true });
fs.copyFileSync(path.join(RAIZ, 'src/assets/logo.png'), path.join(AQUI, 'img/logo.png'));
fs.writeFileSync(path.join(AQUI, 'index.html'), html);
console.log('conhecer/index.html —', Math.round(html.length / 1024), 'KB');
