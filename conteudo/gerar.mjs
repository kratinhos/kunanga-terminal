// Gera as páginas públicas de conteúdo: o dicionário (/dicionario/…) e a
// política editorial (/como-trabalhamos/). Também acerta essas entradas no
// sitemap.xml. Mudas conteudo/termos.mjs, corres isto, e as páginas ficam iguais.
//   node conteudo/gerar.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TERMOS, CATEGORIAS, termo } from './termos.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');
const SITE = 'https://terminal.kunangacourse.com';
export const ATUALIZADO = { texto: '14 de dezembro de 2026', iso: '2026-12-14' };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* O tipo de cada texto e o aviso que lhe corresponde (ver /como-trabalhamos/). */
export const TIPOS = {
  educacao: { rotulo: 'Educação', aviso: 'Explica conceitos e mercados. Não é uma recomendação de investimento.' },
  noticia: { rotulo: 'Notícia', aviso: 'Os factos vêm das fontes citadas no texto, à data e hora indicadas.' },
  analise: { rotulo: 'Análise', aviso: 'Leitura geral do mercado, feita para todos os leitores. Não tem em conta a tua situação nem o teu perfil de risco e não é uma recomendação de investimento.' },
  opiniao: { rotulo: 'Opinião', aviso: 'Tese pessoal de quem assina. Não é uma recomendação de investimento nem a posição da Kunanga Academy.' }
};

const aviso = (tipo) => `<aside class="c-aviso"><p><b>${TIPOS[tipo].rotulo}.</b> ${esc(TIPOS[tipo].aviso)}</p>
    <p>Trading envolve risco de perda de capital. <a href="/como-trabalhamos/">Como escrevemos os textos</a>.</p></aside>`;

/* A calculadora de risco, nos termos que entram na conta do tamanho da posição. */
const COM_CALCULADORA = {
  'tamanho-da-posicao': 'Escreve o saldo, o risco e o stop, e a calculadora dá-te os lotes ou os contratos.',
  'risco-por-operacao': 'Vê quantos lotes ou contratos cabem no risco que escolheste.',
  pip: 'Vê quanto vale um pip no teu par, na moeda da tua conta.',
  'stop-loss': 'Vê quantos lotes podes usar com o stop onde ele tem de estar.',
  'relacao-risco-retorno': 'Escreve a entrada, o stop e o alvo, e vê a relação em dinheiro.',
  'perda-diaria-maxima': 'Vê quanto ainda podes perder hoje na tua conta de mesa e o risco máximo por operação.'
};
const ferramenta = (t) => (COM_CALCULADORA[t.slug] ? `  <p class="c-ferramenta">${esc(COM_CALCULADORA[t.slug])} <a href="/ferramentas/calculadora-de-risco/">Abrir a calculadora de risco</a></p>\n` : '');

const convite = `<aside class="g-fim"><h2>Vê estes números no teu journal</h2>
    <p>O Kunanga Terminal calcula-os a partir das tuas operações: ligas o MT4, o MT5, o cTrader ou o NinjaTrader, ou importas o histórico.</p>
    <p><a class="btn" href="/#registo">Criar conta</a> <a href="/guias/">Ver os guias</a></p></aside>`;

/* --- A página ---------------------------------------------------------------- */
function pagina({ rota, titulo, desc, corpo, dados, tipoOg = 'article', atual }) {
  const url = `${SITE}${rota}`;
  const nav = [['/guias/', 'Guias'], ['/dicionario/', 'Dicionário']]
    .map(([h, n]) => `<a href="${h}"${atual === h ? ' aria-current="page"' : ''}>${n}</a>`).join('');
  return `<!doctype html>
<!-- Gerado por conteudo/gerar.mjs. Não editar à mão. -->
<html lang="pt">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${tipoOg}">
<meta property="og:site_name" content="Kunanga Terminal">
<meta property="og:locale" content="pt_AO">
<meta property="og:locale:alternate" content="pt_PT">
<meta property="og:locale:alternate" content="pt_BR">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/conhecer/img/partilha.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icones/icon-192.png">
<link rel="preload" href="/fontes/instrument-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/legal.css">
<link rel="stylesheet" href="/guias/guias.css">
<script type="application/ld+json">${JSON.stringify(dados).replace(/</g, '\\u003c')}</script>
<script src="/consentimento.js"></script>
</head>
<body>
<header class="topo"><div class="wrap">
  <a class="marca" href="/conhecer/"><img src="/conhecer/img/logo.png" alt="" width="28" height="28">Kunanga Terminal</a>
  <nav>${nav}<a href="/#registo">Criar conta</a><a href="/#entrar">Entrar</a></nav>
</div></header>

<main><div class="wrap">
${corpo}
</div></main>

<footer><div class="wrap">
  <span>Kunanga Terminal · uma ferramenta da Kunanga Academy</span>
  <a href="/guias/">Guias</a><a href="/dicionario/">Dicionário</a><a href="/ferramentas/calculadora-de-risco/">Calculadora de risco</a><a href="/como-trabalhamos/">Como trabalhamos</a><a href="/termos/">Termos de Uso</a><a href="/privacidade/">Política de Privacidade</a><a href="#" data-cookies>Preferências de cookies</a>
</div></footer>
</body>
</html>
`;
}

const migalhas = (lista) => ({ '@type': 'BreadcrumbList', itemListElement: lista.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) });
const CONJUNTO = { '@type': 'DefinedTermSet', '@id': `${SITE}/dicionario/#conjunto`, name: 'Dicionário do trader', url: `${SITE}/dicionario/` };

/* --- Dicionário ------------------------------------------------------------- */
const curto = (s, max) => (s.length <= max ? s : s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…');

function paginaTermo(t) {
  const rota = `/dicionario/${t.slug}/`;
  const ligados = (t.relacionados || []).map(termo).filter(Boolean);
  const corpo = `  <p class="g-volta"><a href="/dicionario/">Dicionário</a></p>
  <p class="c-rotulos"><span class="c-tipo">${TIPOS.educacao.rotulo}</span><span>${esc(t.cat)}</span></p>
  <h1>${esc(t.nome)}</h1>
  <p class="data">Atualizado a ${ATUALIZADO.texto}</p>
  <p class="g-intro">${esc(t.def)}</p>
${t.explicacao.map((p) => `  <p>${esc(p)}</p>`).join('\n')}
${t.formula ? `  <h2 id="calculo">Como se calcula</h2>\n  <p class="c-formula">${esc(t.formula)}</p>\n` : ''}${t.exemplo ? `  <h2 id="exemplo">Exemplo</h2>\n  <p>${esc(t.exemplo)}</p>\n` : ''}${ferramenta(t)}${t.noTerminal ? `  <h2 id="no-terminal">No Kunanga Terminal</h2>\n  <p>${esc(t.noTerminal)}</p>\n` : ''}${ligados.length ? `  <h2 id="ligados">Termos ligados</h2>
  <ul class="g-lista">${ligados.map((r) => `<li><a href="/dicionario/${r.slug}/"><b>${esc(r.nome)}</b><span>${esc(curto(r.def, 90))}</span></a></li>`).join('')}</ul>\n` : ''}
  ${aviso('educacao')}
  ${convite}`;
  return pagina({
    rota, atual: '/dicionario/',
    titulo: t.titulo || curto(`${t.nome}: o que é e como se calcula`, 60),
    desc: curto(t.def, 158),
    dados: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'DefinedTerm', '@id': `${SITE}${rota}#termo`, name: t.nome, description: t.def, url: SITE + rota, inDefinedTermSet: { '@id': CONJUNTO['@id'] } },
      { '@type': 'Article', headline: t.nome, description: t.def, url: SITE + rota, inLanguage: 'pt', dateModified: ATUALIZADO.iso,
        author: { '@type': 'Organization', name: 'Kunanga Academy', url: 'https://www.kunangacourse.com' } },
      migalhas([['Dicionário', '/dicionario/'], [t.nome, rota]])
    ] },
    corpo
  });
}

function indiceDicionario() {
  const grupos = CATEGORIAS.map((c) => [c, TERMOS.filter((t) => t.cat === c)]).filter(([, l]) => l.length);
  return pagina({
    rota: '/dicionario/', atual: '/dicionario/', tipoOg: 'website',
    titulo: 'Dicionário do trader: indicadores e risco · Kunanga',
    desc: 'Expectativa, fator de lucro, drawdown, SQN, Sortino, risco de ruína e outros termos de trading explicados em português, com a fórmula e um exemplo.',
    dados: { '@context': 'https://schema.org', '@graph': [
      { ...CONJUNTO, description: 'Termos de trading e de gestão de risco, com a fórmula e um exemplo.',
        hasDefinedTerm: TERMOS.map((t) => ({ '@id': `${SITE}/dicionario/${t.slug}/#termo` })) },
      migalhas([['Dicionário', '/dicionario/']])
    ] },
    corpo: `  <h1>Dicionário do trader</h1>
  <p class="g-intro">Os números que um journal de trading calcula, e os termos de risco que estão por trás deles. Cada termo tem a fórmula, um exemplo com contas e o sítio onde o vês no Kunanga Terminal.</p>
  <p>Para fazer as contas com os teus valores, usa a <a href="/ferramentas/calculadora-de-risco/">calculadora de risco</a>.</p>
${grupos.map(([c, l]) => `  <h2 id="${c.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, '-')}">${esc(c)}</h2>
  <ul class="g-lista">${l.map((t) => `<li><a href="/dicionario/${t.slug}/"><b>${esc(t.nome)}</b><span>${esc(curto(t.def, 90))}</span></a></li>`).join('')}</ul>`).join('\n')}
  ${aviso('educacao')}
  ${convite}`
  });
}

/* --- Como trabalhamos -------------------------------------------------------- */
function comoTrabalhamos() {
  const descricao = {
    educacao: 'Explica um conceito, um mercado ou um instrumento. Continua certo com o tempo e é revisto no mesmo endereço quando alguma coisa muda.',
    noticia: 'Relata um facto com fonte e hora: uma decisão de um banco central, um dado de inflação, uma mudança de regras.',
    analise: 'Lê dados e cenários sobre um ativo ou um acontecimento. Tem data e hora e diz o que faria o cenário cair.',
    opiniao: 'Uma tese de quem assina, apresentada como tal.'
  };
  return pagina({
    rota: '/como-trabalhamos/', tipoOg: 'website',
    titulo: 'Como trabalhamos: regras editoriais · Kunanga',
    desc: 'Que tipos de texto publicamos, que fontes usamos, como tratamos as afiliações com mesas proprietárias e porque não fazemos recomendações de investimento.',
    dados: { '@context': 'https://schema.org', '@graph': [migalhas([['Como trabalhamos', '/como-trabalhamos/']])] },
    corpo: `  <h1>Como trabalhamos</h1>
  <p class="g-intro">O Kunanga Terminal é uma ferramenta da Kunanga Academy, uma academia de trading em Luanda. Os textos públicos do terminal servem para ensinar: explicam mercados, instrumentos e números, e nunca te dizem o que fazer com o teu dinheiro.</p>

  <h2 id="tipos">Quatro tipos de texto</h2>
  <p>Cada texto diz por cima do título que tipo de conteúdo é, e acaba com o aviso desse tipo.</p>
  <div class="tabela"><table><thead><tr><th>Tipo</th><th>O que é</th><th>Aviso no fim</th></tr></thead><tbody>
${Object.entries(TIPOS).map(([k, t]) => `    <tr><td><b>${t.rotulo}</b></td><td>${esc(descricao[k])}</td><td>${esc(t.aviso)}</td></tr>`).join('\n')}
  </tbody></table></div>

  <h2 id="recomendacoes">O que não fazemos</h2>
  <p>Não fazemos recomendações personalizadas. Dizer a uma pessoa o que comprar, vender ou manter, tendo em conta a situação dela, é consultoria para investimento: em Angola precisa de autorização da Comissão do Mercado de Capitais (CMC), em Portugal da CMVM e no Brasil da CVM. A Kunanga Academy não tem essa autorização.</p>
  <p>Por isso nenhum texto nosso diz "compra", "vende" ou "entra agora", e nenhum promete resultados. Não vendemos sinais e não gerimos contas. O terminal mostra os números das tuas próprias operações; as decisões são tuas.</p>

  <h2 id="fontes">Fontes</h2>
  <p>Cada número, data e regra vem de uma fonte primária, citada no texto: bancos centrais, reguladores, institutos de estatística, bolsas, e as condições publicadas pelas próprias corretoras e mesas proprietárias. As fórmulas do dicionário são as mesmas que o terminal usa nos cálculos, e o código do terminal é público.</p>

  <h2 id="afiliacoes">Afiliações</h2>
  <p>A Kunanga Academy tem acordos de afiliação com algumas mesas proprietárias: os códigos de desconto que aparecem no terminal vêm desses acordos. Um texto que fala de uma dessas empresas diz isso no início, junto ao link, e as comparações usam as mesmas colunas para todas, com a data em que as regras foram vistas.</p>

  <h2 id="erros">Erros e correções</h2>
  <p>Se encontrares um erro, manda o endereço da página e o que está errado para <a href="mailto:kunangaacademy@gmail.com">kunangaacademy@gmail.com</a>. Corrigimos no próprio texto e a data de atualização muda no topo da página.</p>

  <p>Lê também os <a href="/termos/">Termos de Uso</a> e a <a href="/privacidade/">Política de Privacidade</a>.</p>`
  });
}

/* --- Escrever ---------------------------------------------------------------- */
export const PAGINAS = {
  '/dicionario/': indiceDicionario(),
  '/como-trabalhamos/': comoTrabalhamos(),
  ...Object.fromEntries(TERMOS.map((t) => [`/dicionario/${t.slug}/`, paginaTermo(t)]))
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.rmSync(path.join(RAIZ, 'dicionario'), { recursive: true, force: true });
  for (const [rota, html] of Object.entries(PAGINAS)) {
    const f = path.join(RAIZ, rota, 'index.html');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, html);
  }

  // As entradas destas páginas no sitemap são deste gerador; as outras ficam como estão.
  const mapa = path.join(RAIZ, 'sitemap.xml');
  const linhas = fs.readFileSync(mapa, 'utf8').replace(/\r\n/g, '\n').split('\n')
    .filter((l) => !/\/(dicionario|como-trabalhamos)\//.test(l));
  const fim = linhas.findIndex((l) => l.includes('</urlset>'));
  linhas.splice(fim, 0, ...Object.keys(PAGINAS).map((r) => `  <url><loc>${SITE}${r}</loc><lastmod>${ATUALIZADO.iso}</lastmod></url>`));
  fs.writeFileSync(mapa, linhas.join('\n'));
  console.log('conteúdo —', Object.keys(PAGINAS).length, 'páginas');
}
