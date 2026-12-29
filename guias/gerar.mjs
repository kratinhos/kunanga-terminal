// Gera as páginas públicas dos guias (/guias/…) com os mesmos passos e os
// mesmos desenhos da página "Ligar conta" do terminal (src/js/views/ligar.js).
// Mudas lá, corres isto, e o guia público fica igual.
//   node guias/gerar.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar } from '../tests/carregar.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');
const SITE = 'https://terminal.kunangacourse.com';
export const ATUALIZADO = { texto: '12 de dezembro de 2026', iso: '2026-12-12' };

const KA = carregar(['js/core/utils.js', 'js/core/auth.js', 'js/core/contas.js', 'js/core/store.js', 'js/core/state.js', 'js/core/sessao.js']);
KA.ui = KA.ui || {}; KA.views = KA.views || {};
const { runInContext, createContext } = await import('node:vm');
const caixa = createContext({ window: { KA } });
runInContext(fs.readFileSync(path.join(RAIZ, 'src/js/views/ligar.js'), 'utf8'), caixa);
const PLAT = KA.views.ligar.plataformas;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* --- O que cada plataforma tem de próprio ---------------------------------- */
const ligado = ['ligado · 14:32', 'Está tudo certo. A hora é a do último contacto com o terminal.'];
const internet = ['sem ligação à internet', 'O computador está sem rede, ou um antivírus está a travar a plataforma. Assim que a ligação voltar, ele tenta outra vez sozinho.'];
const recusado = ['recusado (401)', 'O código está errado ou foi trocado por outro mais novo. Gera um código em Ligar conta e cola-o no lugar do antigo.'];
const acesso = ['recusado (403)', 'O teu acesso ao terminal está suspenso ou acabou. Entra no terminal para veres o estado da conta.'];
const webrequest = ['falta autorizar o WebRequest', 'O endereço do terminal não está na lista do passo "Autoriza o envio para a internet". Confirma que o copiaste inteiro e que carregaste em OK.'];

const META = (n) => ({
  intro: `O Kunanga Terminal tem um robô que corre no teu MT${n}, lê o histórico da conta e envia cada posição fechada para o journal. Instala-se uma vez. A partir daí, as operações entram sozinhas com a entrada, a saída, o lote, o stop e o resultado.`,
  precisas: [`O MT${n} instalado no computador. A aplicação do telemóvel não corre robôs.`, 'Uma conta no Kunanga Terminal.', 'Cerca de dez minutos.'],
  mensagens: [ligado, webrequest, internet, recusado, acesso, ...(n === 5 ? [['sem acesso ao histórico', 'O MT5 ainda não carregou o histórico da conta. Abre o separador Histórico, em baixo, e espera um pouco.']] : [])],
  perguntas: [
    [`O robô pode abrir ou fechar operações no meu MT${n}?`, 'Não. Ele lê o histórico e envia-o. O código do robô vem no ficheiro que descarregas, por isso podes abri-lo no MetaEditor e confirmar.'],
    [`Tenho de deixar o MT${n} aberto?`, 'Para enviar no momento em que fechas, sim. O que fechares com a plataforma desligada segue da próxima vez que a abrires.'],
    ['Que operações entram quando ligo pela primeira vez?', 'As dos últimos 30 dias. Se quiseres mais, muda o parâmetro DiasHistorico antes de carregar em OK.'],
    ['Opero em mais do que uma conta. Preciso de vários códigos?', `Um código serve para todas. Instala o robô no MT${n} de cada conta e cola o mesmo código.`],
    ['Fechei metade da posição e não apareceu. Porquê?', 'O terminal espera que a posição feche por completo, para juntar as partes numa só operação.']
  ]
});

const GUIAS = {
  mt5: {
    p: 'MT5', nome: 'MT5', curto: 'MetaTrader 5', forma: 'Automático',
    titulo: 'Como ligar o MT5 ao trading journal · Kunanga Terminal',
    desc: 'Passo a passo, com imagens, para ligar o MetaTrader 5 ao journal: instalar o robô, autorizar o envio e confirmar que as operações chegam.',
    h1: 'Como ligar o MT5 ao teu trading journal', ...META(5)
  },
  mt4: {
    p: 'MT4', nome: 'MT4', curto: 'MetaTrader 4', forma: 'Automático',
    titulo: 'Como ligar o MT4 ao trading journal · Kunanga Terminal',
    desc: 'Instala o robô no MetaTrader 4 e as posições que fechas passam a entrar no teu journal. Guia em português com uma imagem por passo.',
    h1: 'Como ligar o MT4 ao teu trading journal', ...META(4)
  },
  ctrader: {
    p: 'cTrader', nome: 'cTrader', curto: 'cTrader', forma: 'Automático',
    titulo: 'Como ligar o cTrader ao trading journal · Kunanga Terminal',
    desc: 'Cria o cBot no cTrader, cola o teu código e as posições fechadas entram no journal. Inclui o significado de cada mensagem no gráfico.',
    h1: 'Como ligar o cTrader ao teu trading journal',
    intro: 'No cTrader a ligação faz-se com um cBot: um pequeno programa que lê o histórico da conta e envia as posições fechadas para o teu journal. Colas o código do cBot, compilas e dás-lhe o teu código de ligação.',
    precisas: ['O cTrader para Windows ou Mac. O cTrader Web e a app do telemóvel não criam cBots.', 'Uma conta no Kunanga Terminal.', 'Cerca de dez minutos.'],
    mensagens: [ligado, internet, recusado, acesso],
    perguntas: [
      ['O cBot é em Python?', 'Não, é em C#. Ao criar o cBot, o cTrader pergunta a linguagem: escolhe C#. Não precisas de instalar o Python nem mais nada.'],
      ['Porque é que o cTrader pede Full Access?', 'Porque o cBot precisa da internet para enviar as posições ao terminal, e no cTrader essa autorização chama-se Full Access. O cBot não abre nem fecha operações.'],
      ['Que operações entram quando ligo pela primeira vez?', 'As dos últimos 30 dias. Podes mudar esse número nos parâmetros, entre 1 e 365.'],
      ['O stop de algumas operações não aparece. Porquê?', 'O cTrader não guarda o stop inicial no histórico. O cBot só o conhece se já estava a correr quando abriste a posição.'],
      ['Tenho de deixar o cTrader aberto?', 'Para enviar no momento em que fechas, sim, com o cBot a correr. O resto segue da próxima vez que o iniciares.']
    ]
  },
  ninjatrader: {
    p: 'NinjaTrader', nome: 'NinjaTrader', curto: 'NinjaTrader 8', forma: 'Automático, em teste',
    titulo: 'Ligar o NinjaTrader 8 ao trading journal · Kunanga Terminal',
    desc: 'Instala o AddOn no NinjaTrader 8 e envia as operações de futuros para o journal. Ligação em teste, com o histórico antigo por CSV.',
    h1: 'Como ligar o NinjaTrader 8 ao teu trading journal',
    intro: 'Um AddOn lê as execuções do NinjaTrader 8 e envia cada operação fechada para o teu journal. Serve para contas de corretora e de mesas de futuros. O histórico anterior à instalação entra por ficheiro CSV.',
    precisas: ['O NinjaTrader 8 instalado no computador.', 'Uma conta no Kunanga Terminal.', 'Cerca de dez minutos.'],
    mensagens: [['à espera do código de ligação', 'Ainda falta colar o código na janela Kunanga Terminal e carregar em Guardar.'], ligado, internet, recusado, acesso],
    perguntas: [
      ['O que quer dizer "em teste"?', 'A ligação é nova. Compara as primeiras operações com as do NinjaTrader e, se alguma não bater certo, avisa o teu mentor.'],
      ['E as operações que fechei antes de instalar?', 'Exporta-as em CSV e importa-as no journal. Escolhe só os dias que faltam.', '/guias/importar-historico/#ninjatrader'],
      ['A conta de simulação também segue?', 'Só se a marcares na janela do AddOn. As contas da corretora e das mesas seguem todas.'],
      ['Compilei e deu erro noutro ficheiro. O que faço?', 'O NinjaTrader compila tudo ao mesmo tempo, por isso um erro noutro indicador também trava este. Vê na lista de erros qual é o ficheiro e corrige-o ou retira-o da pasta.']
    ]
  }
};

/* --- Importar por ficheiro -------------------------------------------------- */
const IMPORTAR = [
  ['mt5', 'MetaTrader 5', ['No MT5, abre o separador <b>Histórico</b>, em baixo.', 'Clica com o botão direito e escolhe o período.', 'Outra vez com o botão direito: <b>Relatório → HTML</b>.']],
  ['mt4', 'MetaTrader 4', ['Abre o separador <b>Histórico da conta</b>.', 'Clica com o botão direito e escolhe o período.', 'Clica com o botão direito e escolhe <b>Guardar como relatório</b>.']],
  ['ctrader', 'cTrader', ['Abre o separador <b>Histórico</b>.', 'Exporta em <b>CSV</b>.']],
  ['ninjatrader', 'NinjaTrader 8', ['No Control Center, abre <b>New → Trade Performance</b> e escolhe as datas.', 'Abre o separador <b>Trades</b> ou <b>Executions</b>.', 'Clica com o botão direito na lista e escolhe <b>Export</b>.']],
  ['tradovate', 'Tradovate', ['Abre os relatórios da conta.', 'Escolhe <b>Performance</b> ou <b>Orders</b> e descarrega o CSV.', 'O relatório Performance não traz as comissões.']],
  ['tradingview', 'TradingView', ['Abre o painel de negociação, por baixo do gráfico.', 'No separador <b>Histórico</b>, exporta o histórico de saldo.']],
  ['csv', 'Outra corretora', ['Serve qualquer CSV com a data, o ativo e a direção.', 'Se o ficheiro também tiver lote, entrada, saída, stop e lucro, essas colunas entram.']]
];

/* --- A página ---------------------------------------------------------------- */
function pagina({ rota, titulo, desc, corpo, migalhas }) {
  const url = `${SITE}/guias/${rota}`;
  const dados = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: migalhas.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) };
  return `<!doctype html>
<!-- Gerado por guias/gerar.mjs. Não editar à mão. -->
<html lang="pt">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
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
<script type="application/ld+json">${JSON.stringify(dados)}</script>
<script src="/consentimento.js"></script>
</head>
<body>
<header class="topo"><div class="wrap">
  <a class="marca" href="/conhecer/"><img src="/conhecer/img/logo.png" alt="" width="28" height="28">Kunanga Terminal</a>
  <nav><a href="/guias/"${rota ? '' : ' aria-current="page"'}>Guias</a><a href="/ferramentas/">Ferramentas</a><a href="/dicionario/">Dicionário</a><a href="/#registo">Criar conta</a><a href="/#entrar">Entrar</a></nav>
</div></header>

<main><div class="wrap">
${corpo}
</div></main>

<footer><div class="wrap">
  <span>Kunanga Terminal · uma ferramenta da Kunanga Academy</span>
  <a href="/guias/">Guias</a><a href="/dicionario/">Dicionário</a><a href="/ferramentas/">Ferramentas</a><a href="/ferramentas/calculadora-de-risco/">Calculadora de risco</a><a href="/como-trabalhamos/">Como trabalhamos</a><a href="/termos/">Termos de Uso</a><a href="/privacidade/">Política de Privacidade</a><a href="#" data-cookies>Preferências de cookies</a>
</div></footer>
</body>
</html>
`;
}

const outros = (menos) => `<h2 id="outros">Outros guias</h2>
  <ul class="g-lista">${[...Object.entries(GUIAS).map(([r, g]) => [r, g.curto, g.forma]), ['importar-historico', 'Importar o histórico', 'Por ficheiro']]
    .filter(([r]) => r !== menos).map(([r, n, f]) => `<li><a href="/guias/${r}/"><b>${esc(n)}</b><span>${esc(f)}</span></a></li>`).join('')}</ul>`;
const convite = `<aside class="g-fim"><h2>Ainda não tens conta?</h2>
    <p>Cria-a com o teu email, sem cartão, e liga a plataforma a seguir.</p>
    <p><a class="btn" href="/#registo">Criar conta</a> <a href="/conhecer/">Conhecer o terminal</a></p></aside>`;

function guiaPlataforma(rota, g) {
  const p = PLAT[g.p], passos = p.passos();
  const todos = [{ titulo: 'Gera o teu código de ligação', texto: `Entra no <a href="/#entrar">terminal</a>, abre <b>Contas → Ligar conta</b>, escolhe <b>${esc(g.p)}</b> e carrega em <b>Gerar código de ligação</b>. Copia-o logo: só aparece uma vez. O código começa por <code>kt_</code> e serve para todas as tuas contas. Nunca te pedimos a senha da conta de trading.`,
    ilu: '<div class="g-kt"><span>O teu código</span><b>kt_3f9a7c…e21b</b><span>guarda-o como uma senha</span></div>' }, ...passos];
  return pagina({
    rota: rota + '/', titulo: g.titulo, desc: g.desc, migalhas: [['Guias', '/guias/'], [g.curto, `/guias/${rota}/`]],
    corpo: `  <p class="g-volta"><a href="/guias/">Guias</a></p>
  <h1>${esc(g.h1)}</h1>
  <p class="data">Atualizado a ${ATUALIZADO.texto}</p>
  <p class="g-intro">${esc(g.intro)}</p>
${p.aviso ? `  <p class="g-aviso">${esc(p.aviso)}</p>\n` : ''}${p.nota ? `  <p>${esc(p.nota)}</p>\n` : ''}
  <h2 id="precisas">O que precisas</h2>
  <ul>${g.precisas.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>

  <h2 id="passos">Passo a passo</h2>
  <ol class="g-passos">
${todos.map((s, i) => `    <li id="passo-${i + 1}"><div><h3>${esc(s.titulo)}</h3><p>${s.texto}</p>${s.baixar ? `<p><a class="btn" href="/${p.ficheiro}" download>${esc(p.descarregar)}</a></p>` : ''}</div>
      <figure>${s.ilu}</figure></li>`).join('\n')}
  </ol>
  <p class="g-nota">As imagens são ilustrações. Os nomes dos menus podem variar com a versão e a língua da plataforma.</p>

  <h2 id="mensagens">O que dizem as mensagens</h2>
  <div class="tabela"><table><thead><tr><th>${g.p === 'NinjaTrader' ? 'Na janela do AddOn' : 'No canto do gráfico'}</th><th>O que fazer</th></tr></thead><tbody>
${g.mensagens.map(([a, b]) => `    <tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`).join('\n')}
  </tbody></table></div>

  <h2 id="perguntas">Perguntas frequentes</h2>
${g.perguntas.map(([q, r, l]) => `  <h3>${esc(q)}</h3>\n  <p>${esc(r)}${l ? ` <a href="${l}">Ver como exportar</a>.` : ''}</p>`).join('\n')}

  ${outros(rota)}
  ${convite}`
  });
}

const paginas = { 'index.html': pagina({
  rota: '', titulo: 'Guias: ligar a conta ao trading journal · Kunanga', migalhas: [['Guias', '/guias/']],
  desc: 'Guias em português para ligar o MT5, o MT4, o cTrader e o NinjaTrader ao Kunanga Terminal, ou importar o histórico por ficheiro.',
  corpo: `  <h1>Guias do Kunanga Terminal</h1>
  <p class="g-intro">Escolhe a plataforma onde operas. Cada guia tem os passos com imagens, o significado das mensagens e o que fazer quando algo falha.</p>
  <h2 id="ligar">Ligar a conta</h2>
  <ul class="g-lista">${Object.entries(GUIAS).map(([r, g]) => `<li><a href="/guias/${r}/"><b>${esc(g.curto)}</b><span>${esc(g.forma)}</span></a></li>`).join('')}</ul>
  <h2 id="importar">Importar um ficheiro</h2>
  <ul class="g-lista">${IMPORTAR.map(([id, n]) => `<li><a href="/guias/importar-historico/#${id}"><b>${esc(n)}</b><span>Por ficheiro</span></a></li>`).join('')}</ul>
  ${convite}`
}) };
for (const [rota, g] of Object.entries(GUIAS)) paginas[`${rota}/index.html`] = guiaPlataforma(rota, g);
paginas['importar-historico/index.html'] = pagina({
  rota: 'importar-historico/', titulo: 'Importar o histórico para o journal · Kunanga Terminal', migalhas: [['Guias', '/guias/'], ['Importar o histórico', '/guias/importar-historico/']],
  desc: 'Como exportar as operações do MT5, MT4, cTrader, NinjaTrader, Tradovate ou TradingView e importá-las no teu trading journal.',
  corpo: `  <p class="g-volta"><a href="/guias/">Guias</a></p>
  <h1>Como importar o histórico para o teu journal</h1>
  <p class="data">Atualizado a ${ATUALIZADO.texto}</p>
  <p class="g-intro">Exportas um ficheiro na tua plataforma e importas no terminal. As operações entram todas de uma vez, e podes completar depois o modelo, as notas e as imagens.</p>

  <h2 id="exportar">Exportar em cada plataforma</h2>
${IMPORTAR.map(([id, n, ls]) => `  <h3 id="${id}">${esc(n)}</h3>\n  <ol>${ls.map((l) => `<li>${l}</li>`).join('')}</ol>`).join('\n')}

  <h2 id="no-terminal">Importar no terminal</h2>
  <ol><li>Abre <b>Trading Journal → Importar histórico</b>.</li><li>Escolhe a conta a que as operações pertencem e junta o ficheiro.</li><li>Vê a lista do que foi reconhecido e confirma.</li></ol>

  <h2 id="perguntas">Perguntas frequentes</h2>
  <h3>Importei o mesmo ficheiro duas vezes. Fico com operações repetidas?</h3>
  <p>Não. As que já lá estão são reconhecidas e ficam de fora.</p>
  <h3>O que quer dizer o asterisco ao lado do R?</h3>
  <p>O ficheiro não trazia o stop, por isso o resultado em R é uma estimativa. Abre a operação e escreve o stop para o valor ficar certo.</p>
  <h3>Posso importar e ligar a conta ao mesmo tempo?</h3>
  <p>Podes. Importa só os dias anteriores à ligação, para não misturares as duas origens.</p>

  ${outros('importar-historico')}
  ${convite}`
});

for (const [f, html] of Object.entries(paginas)) {
  fs.mkdirSync(path.dirname(path.join(AQUI, f)), { recursive: true });
  fs.writeFileSync(path.join(AQUI, f), html);
}
console.log('guias/ —', Object.keys(paginas).length, 'páginas');
