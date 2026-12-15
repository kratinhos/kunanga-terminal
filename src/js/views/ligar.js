/* ==========================================================================
   VISTA — LIGAR CONTA (guia com imagens)

   O passo a passo para ligar a conta ao terminal, para cada plataforma:
   MT5 e MT4 com um Expert Advisor, cTrader com um cBot, NinjaTrader 8 com um
   Add-On. Todos só leem o
   histórico e enviam as posições fechadas à Edge Function `conta`, com o
   código de ligação que o trader gera aqui mesmo.

   As imagens são desenhos em SVG das janelas de cada plataforma, com o sítio
   onde carregar em destaque. Usam as cores do tema, por isso ficam certas no
   modo escuro e no claro.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  let plat = 'MT5';
  let codigo = '';          // o código acabado de gerar (só existe nesta visita)
  let aGerar = false;

  /* --- Peças dos desenhos ------------------------------------------------- */
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const T = (x, y, txt, cls = 'ilu-txt', tam = 11, extra = '') =>
    `<text x="${x}" y="${y}" class="${cls}" font-size="${tam}" ${extra}>${esc(txt)}</text>`;
  const R = (x, y, w, h, cls = 'ilu-caixa', r = 4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"/>`;
  const janela = (titulo, corpo, w = 480, h = 270) => `
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(titulo)}" xmlns="http://www.w3.org/2000/svg">
      ${R(1, 1, w - 2, h - 2, 'ilu-janela', 10)}
      <path d="M1 30 H${w - 1}" class="ilu-linha"/>
      <circle cx="18" cy="16" r="4" class="ilu-ponto"/><circle cx="31" cy="16" r="4" class="ilu-ponto"/><circle cx="44" cy="16" r="4" class="ilu-ponto"/>
      ${T(60, 20, titulo, 'ilu-fraco', 11)}
      ${corpo}
    </svg>`;
  /* Um botão ou uma opção; "on" pinta-o com a cor da marca. */
  const botao = (x, y, w, txt, on, h = 24) =>
    `${R(x, y, w, h, on ? 'ilu-marca' : 'ilu-caixa', 5)}${T(x + w / 2, y + h / 2 + 4, txt, on ? 'ilu-branco' : 'ilu-txt', 11, 'text-anchor="middle"')}`;
  const caixa = (x, y, txt, on) => `${R(x, y, 12, 12, on ? 'ilu-marca' : 'ilu-caixa', 3)}
    ${on ? `<path d="M${x + 3} ${y + 6.5} l2.5 2.5 l4 -5" class="ilu-visto"/>` : ''}${T(x + 20, y + 10, txt, 'ilu-forte', 11)}`;
  /* O número do passo, num círculo, e o cursor do rato. */
  const marca = (x, y, n) => `<circle cx="${x}" cy="${y}" r="11" class="ilu-marca"/>${T(x, y + 4, n, 'ilu-branco', 12, 'text-anchor="middle" font-weight="700"')}`;
  const cursor = (x, y) => `<path d="M${x} ${y} l0 17 l4.5 -4 l3 7 l3 -1.4 l-3 -6.8 l6 0 z" class="ilu-cursor"/>`;
  const seta = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} C ${(x1 + x2) / 2} ${y1 - 30}, ${(x1 + x2) / 2} ${y2 - 30}, ${x2} ${y2}" class="ilu-seta"/>
    <path d="M${x2 - 6} ${y2 - 9} L${x2} ${y2} L${x2 + 4} ${y2 - 10}" class="ilu-seta"/>`;
  const ficheiro = (x, y, nome, ext) => `${R(x, y, 46, 56, 'ilu-caixa', 5)}<path d="M${x + 32} ${y} v12 h14" class="ilu-linha"/>
    ${R(x + 6, y + 30, 34, 14, 'ilu-marca', 3)}${T(x + 23, y + 41, ext, 'ilu-branco', 9, 'text-anchor="middle" font-weight="700"')}
    ${T(x + 23, y + 72, nome, 'ilu-forte', 10, 'text-anchor="middle"')}`;
  const pasta = (x, y, nome, on) => `<path d="M${x} ${y + 6} h14 l4 5 h22 v26 h-40 z" class="${on ? 'ilu-pasta-on' : 'ilu-pasta'}"/>${T(x + 48, y + 28, nome, on ? 'ilu-forte' : 'ilu-txt', 11)}`;
  const grafico = (x, y, w, h) => {
    let d = '', v = 0;
    for (let i = 0; i < 22; i++) {
      const cx = x + 10 + i * ((w - 20) / 22), sobe = Math.sin(i * 1.7) > -0.2;
      const base = y + h * 0.62 - v, alto = 8 + (i * 7) % 14;
      d += `<path d="M${cx} ${base - alto - 5} V${base + 5}" class="ilu-pavio"/>${R(cx - 3, sobe ? base - alto : base, 6, alto, sobe ? 'ilu-sobe' : 'ilu-desce', 1)}`;
      v += sobe ? 2 : -1.5;
    }
    return R(x, y, w, h, 'ilu-fundo', 6) + d;
  };

  /* --- Os desenhos de cada passo ------------------------------------------ */
  const ILU = {
    pastaMeta: (mql, prog) => janela(`${prog} · Ficheiro → Abrir pasta de dados`, `
      ${pasta(28, 50, 'MQL' + mql, false)}${pasta(48, 90, 'Experts', true)}${pasta(48, 130, 'Indicators', false)}${pasta(48, 170, 'Scripts', false)}
      ${ficheiro(330, 70, 'KunangaTerminal', '.mq' + mql)}
      ${seta(330, 110, 205, 112)}${marca(410, 200, '↓')}
      ${T(300, 228, 'Copia o ficheiro para a pasta Experts', 'ilu-txt', 11)}`),

    compilar: (mql) => janela('MetaEditor', `
      ${R(12, 40, 456, 30, 'ilu-fundo', 5)}
      ${botao(20, 43, 70, 'Novo', false)}${botao(96, 43, 70, 'Abrir', false)}${botao(172, 43, 90, 'Compilar', true)}
      ${cursor(236, 60)}${marca(285, 56, '1')}
      ${R(12, 80, 456, 120, 'ilu-fundo', 5)}
      ${T(24, 100, `KunangaTerminal.mq${mql}`, 'ilu-forte', 11)}
      ${[0, 1, 2, 3, 4].map((i) => R(24, 112 + i * 16, 90 + (i * 53) % 220, 7, 'ilu-codigo', 3)).join('')}
      ${R(12, 208, 456, 50, 'ilu-fundo', 5)}${T(24, 228, 'Erros', 'ilu-fraco', 10)}
      ${T(24, 248, 'Resultado: 0 errors, 0 warnings', 'ilu-bom', 12, 'font-weight="700"')}${marca(300, 243, '2')}`),

    webrequest: (prog) => janela(`${prog} · Ferramentas → Opções`, `
      ${['Servidor', 'Gráficos', 'Negociação', 'Expert Advisors', 'Eventos'].map((a, i) =>
        `${R(14 + i * 90, 40, 86, 24, i === 3 ? 'ilu-marca' : 'ilu-caixa', 5)}${T(57 + i * 90, 56, a, i === 3 ? 'ilu-branco' : 'ilu-txt', 10, 'text-anchor="middle"')}`).join('')}
      ${caixa(28, 84, 'Permitir negociação algorítmica', true)}
      ${caixa(28, 110, 'Permitir WebRequest para os URL listados:', true)}${marca(320, 116, '1')}
      ${R(46, 134, 400, 66, 'ilu-fundo', 5)}
      ${T(58, 156, 'https://dbvkbhdsfqelgreuvnbg.supabase.co', 'ilu-forte', 11)}
      ${R(46, 168, 400, 1, 'ilu-caixa', 0)}${T(58, 188, '+ acrescentar novo URL', 'ilu-fraco', 10)}${marca(460, 154, '2')}
      ${botao(300, 226, 80, 'OK', true, 26)}${botao(388, 226, 80, 'Cancelar', false, 26)}${cursor(345, 240)}`),

    arrastar: (prog) => janela(`${prog} · Navegador e gráfico`, `
      ${R(12, 40, 140, 218, 'ilu-fundo', 6)}${T(22, 58, 'Navegador', 'ilu-forte', 11, 'font-weight="700"')}
      ${T(22, 82, '▸ Indicadores', 'ilu-txt', 10)}${T(22, 102, '▾ Expert Advisors', 'ilu-txt', 10)}
      ${R(30, 110, 116, 20, 'ilu-marca', 4)}${T(38, 124, 'KunangaTerminal', 'ilu-branco', 10)}
      ${T(22, 148, '▸ Scripts', 'ilu-txt', 10)}
      ${grafico(162, 40, 306, 218)}
      ${seta(140, 120, 300, 150)}${cursor(300, 150)}${marca(326, 170, '↗')}
      ${T(200, 248, 'Arrasta para qualquer gráfico', 'ilu-fraco', 10)}`),

    entradas: (nome, rotulo, prog) => janela(`${nome} · Parâmetros`, `
      ${['Comum', 'Entradas'].map((a, i) =>
        `${R(14 + i * 90, 40, 86, 24, i === 1 ? 'ilu-marca' : 'ilu-caixa', 5)}${T(57 + i * 90, 56, a, i === 1 ? 'ilu-branco' : 'ilu-txt', 10, 'text-anchor="middle"')}`).join('')}
      ${R(14, 76, 452, 26, 'ilu-fundo', 4)}${T(26, 93, 'Variável', 'ilu-fraco', 10)}${T(240, 93, 'Valor', 'ilu-fraco', 10)}
      ${R(14, 106, 452, 30, 'ilu-realce', 4)}${T(26, 125, rotulo, 'ilu-forte', 11)}
      ${R(232, 111, 224, 20, 'ilu-campo', 3)}${T(240, 125, 'kt_3f9a…  (cola aqui o teu código)', 'ilu-marca-txt', 10)}${marca(460, 121, '1')}
      ${R(14, 140, 452, 30, 'ilu-fundo', 4)}${T(26, 159, 'DiasHistorico', 'ilu-txt', 11)}${T(240, 159, '30', 'ilu-txt', 11)}
      ${caixa(26, 186, 'Permitir negociação algorítmica (separador Comum)', true)}
      ${botao(300, 226, 80, 'OK', true, 26)}${botao(388, 226, 80, 'Cancelar', false, 26)}${cursor(345, 240)}${marca(290, 239, '2')}`),

    ativar: (botaoNome, prog, conta) => janela(prog, `
      ${R(12, 40, 456, 30, 'ilu-fundo', 5)}
      ${botao(20, 43, 60, 'Novo', false)}${botao(86, 43, 120, botaoNome, true)}
      <circle cx="102" cy="55" r="4" fill="#22C08A"/>${cursor(170, 62)}${marca(225, 56, '1')}
      ${grafico(12, 78, 456, 180)}
      ${R(20, 86, 240, 40, 'ilu-nota', 5)}
      ${T(30, 102, `Kunanga Terminal · conta ${conta} 12345678`, 'ilu-forte', 10)}${T(30, 118, 'ligado · 14:32 · 12 operação(ões) enviadas', 'ilu-bom', 10)}
      ${marca(275, 106, '2')}`),

    ctraderNovo: () => janela('cTrader · Algo · cBots', `
      ${R(12, 40, 110, 218, 'ilu-fundo', 6)}
      ${['Trade', 'Copy', 'Algo', 'Analyze'].map((a, i) => `${R(20, 50 + i * 30, 94, 24, i === 2 ? 'ilu-marca' : 'ilu-caixa', 5)}${T(30, 66 + i * 30, a, i === 2 ? 'ilu-branco' : 'ilu-txt', 11)}`).join('')}
      ${marca(122, 122, '1')}
      ${R(132, 40, 336, 218, 'ilu-fundo', 6)}
      ${T(144, 60, 'cBots', 'ilu-forte', 12, 'font-weight="700"')}${botao(398, 46, 60, 'New', true)}${marca(388, 58, '2')}
      ${R(146, 80, 312, 170, 'ilu-janela', 8)}
      ${T(158, 102, 'Nome', 'ilu-fraco', 10)}${R(236, 90, 210, 18, 'ilu-campo', 3)}${T(244, 103, 'KunangaTerminal', 'ilu-forte', 10)}
      ${T(158, 132, 'Linguagem', 'ilu-fraco', 10)}${botao(236, 120, 60, 'C#', true, 20)}${botao(302, 120, 70, 'Python', false, 20)}${marca(392, 130, '3')}
      ${T(158, 162, 'Como criar', 'ilu-fraco', 10)}${botao(236, 150, 100, 'From scratch', true, 20)}${botao(342, 150, 104, 'Using a template', false, 20)}
      ${botao(362, 214, 84, 'Create', true, 26)}${cursor(404, 228)}${marca(344, 227, '4')}`),

    ctraderBuild: () => janela('cTrader · Algo · KunangaTerminal', `
      ${R(12, 40, 456, 30, 'ilu-fundo', 5)}${botao(20, 43, 70, 'Save', false)}${botao(96, 43, 80, 'Build', true)}${cursor(146, 60)}${marca(194, 56, '2')}
      ${R(12, 78, 456, 130, 'ilu-fundo', 5)}
      ${T(24, 96, 'Ctrl+A, apagar, Ctrl+V: o código do ficheiro', 'ilu-fraco', 10)}${marca(440, 92, '1')}
      ${[0, 1, 2, 3, 4, 5].map((i) => R(24, 108 + i * 15, 70 + (i * 71) % 260, 7, 'ilu-codigo', 3)).join('')}
      ${R(12, 214, 456, 44, 'ilu-fundo', 5)}${T(24, 231, 'Build result', 'ilu-fraco', 10)}${T(24, 249, 'Build succeeded', 'ilu-bom', 12, 'font-weight="700"')}${marca(150, 244, '3')}`),

    ctraderInstancia: () => janela('cTrader · Algo · cBots', `
      ${R(12, 40, 172, 218, 'ilu-fundo', 6)}
      ${T(22, 60, 'cBots', 'ilu-forte', 11, 'font-weight="700"')}
      ${R(20, 70, 156, 24, 'ilu-realce', 4)}${T(28, 86, 'KunangaTerminal', 'ilu-forte', 10)}
      ${botao(28, 102, 116, 'Add instance', true, 22)}${cursor(100, 116)}${marca(160, 113, '1')}
      ${R(28, 134, 148, 22, 'ilu-caixa', 4)}${T(36, 149, 'EURUSD · h1 · local', 'ilu-txt', 10)}
      ${R(192, 40, 276, 218, 'ilu-fundo', 6)}${T(204, 60, 'Parameters', 'ilu-forte', 11, 'font-weight="700"')}
      ${T(204, 86, 'Código de ligação', 'ilu-forte', 10)}
      ${R(204, 92, 252, 22, 'ilu-campo', 3)}${T(212, 107, 'kt_3f9a…  (cola aqui o teu código)', 'ilu-marca-txt', 10)}${marca(446, 103, '2')}
      ${T(204, 138, 'Na primeira vez, enviar os últimos N dias', 'ilu-txt', 10)}
      ${R(204, 144, 60, 22, 'ilu-campo', 3)}${T(212, 159, '30', 'ilu-txt', 10)}`),

    ctraderAcesso: () => janela('cTrader', `
      ${grafico(12, 40, 456, 218)}
      <rect x="0" y="0" width="480" height="270" rx="10" class="ilu-veu"/>
      ${R(90, 70, 300, 140, 'ilu-janela', 8)}
      ${T(110, 98, 'KunangaTerminal pede acesso total', 'ilu-forte', 12, 'font-weight="700"')}
      ${T(110, 122, 'Full Access: usa a internet para', 'ilu-txt', 11)}${T(110, 138, 'enviar as posições ao terminal.', 'ilu-txt', 11)}
      ${botao(200, 168, 84, 'Permitir', true, 26)}${botao(292, 168, 84, 'Recusar', false, 26)}${cursor(246, 182)}${marca(180, 181, '!')}`),

    ninjaPasta: () => janela('Documentos · NinjaTrader 8', `
      ${pasta(28, 46, 'bin', false)}${pasta(48, 86, 'Custom', false)}${pasta(68, 126, 'AddOns', true)}${pasta(68, 166, 'Indicators', false)}${pasta(68, 206, 'Strategies', false)}
      ${ficheiro(340, 70, 'KunangaTerminal', '.cs')}
      ${seta(340, 110, 215, 148)}${marca(420, 200, '↓')}
      ${T(292, 232, 'Copia o ficheiro para a pasta AddOns', 'ilu-txt', 10)}`),

    ninjaCompilar: () => janela('NinjaScript Editor', `
      ${R(12, 40, 456, 30, 'ilu-fundo', 5)}${botao(20, 43, 110, 'Compile (F5)', true)}${cursor(96, 60)}${marca(148, 56, '1')}
      ${R(12, 78, 320, 130, 'ilu-fundo', 5)}
      ${[0, 1, 2, 3, 4, 5, 6].map((i) => R(24, 92 + i * 15, 60 + (i * 61) % 210, 7, 'ilu-codigo', 3)).join('')}
      ${R(340, 78, 128, 130, 'ilu-fundo', 5)}${T(352, 98, 'Explorer', 'ilu-fraco', 10)}${T(352, 120, '▾ AddOns', 'ilu-txt', 11)}${T(364, 140, 'KunangaTerminal', 'ilu-forte', 10)}
      ${R(12, 214, 456, 44, 'ilu-fundo', 5)}${T(24, 241, 'Sem erros na lista de baixo', 'ilu-bom', 12, 'font-weight="700"')}${marca(220, 236, '2')}`),

    ninjaMenu: () => janela('Control Center', `
      ${['New', 'Tools', 'Workspaces', 'Connections'].map((a, i) => `${R(14 + i * 96, 40, 90, 24, i === 1 ? 'ilu-marca' : 'ilu-caixa', 5)}${T(59 + i * 96, 56, a, i === 1 ? 'ilu-branco' : 'ilu-txt', 11, 'text-anchor="middle"')}`).join('')}
      ${R(110, 68, 190, 120, 'ilu-janela', 6)}
      ${T(124, 90, 'Options', 'ilu-txt', 11)}${T(124, 114, 'Import', 'ilu-txt', 11)}${T(124, 138, 'Export', 'ilu-txt', 11)}
      ${R(116, 150, 178, 28, 'ilu-realce', 4)}${T(124, 168, 'Kunanga Terminal', 'ilu-forte', 11, 'font-weight="700"')}${cursor(262, 164)}${marca(320, 164, '1')}`),

    ninjaJanela: () => janela('Kunanga Terminal', `
      ${T(26, 60, 'Código de ligação', 'ilu-txt', 11)}
      ${R(26, 70, 420, 28, 'ilu-campo', 4)}${T(38, 88, 'kt_3f9a…  (cola aqui o teu código)', 'ilu-marca-txt', 11)}${marca(446, 70, '1')}
      ${caixa(26, 114, 'Enviar também a conta de simulação (Sim101)', false)}
      ${botao(26, 142, 96, 'Guardar', true, 28)}${cursor(96, 160)}${marca(142, 156, '2')}
      ${R(26, 188, 420, 34, 'ilu-nota', 5)}${T(38, 209, 'Estado: ligado · 14:32', 'ilu-bom', 11)}${marca(446, 205, '3')}
      ${T(26, 246, 'Só lê as tuas contas: não abre, não fecha e não altera ordens.', 'ilu-fraco', 10)}`)
  };

  /* --- Os passos de cada plataforma --------------------------------------- */
  const URL_SERVIDOR = () => KA.sessao.NUVEM.url;
  const icone = (k, px) => `<img src="/conhecer/img/blocos/${k.toLowerCase()}.webp" alt="" width="${px}" height="${px}">`;
  const PLATAFORMAS = {
    MT5: {
      nome: 'MetaTrader 5', robo: 'o EA', ficheiro: 'mt5/KunangaTerminal.mq5', descarregar: 'Descarregar o EA para MT5',
      passos: () => [
        { titulo: 'Põe o EA na pasta do MT5', ilu: ILU.pastaMeta('5', 'MT5'),
          texto: 'Descarrega o ficheiro. No MT5, abre <b>Ficheiro → Abrir pasta de dados</b>, entra em <b>MQL5 → Experts</b> e copia o ficheiro <code>KunangaTerminal.mq5</code> para lá.', baixar: true },
        { titulo: 'Compila o EA', ilu: ILU.compilar('5'),
          texto: 'No MT5, abre <b>Ferramentas → MetaQuotes Language Editor</b> (F4). Abre <b>Experts → KunangaTerminal.mq5</b> e carrega em <b>Compilar</b> (F7). Em baixo deve aparecer <b>0 errors</b>.' },
        { titulo: 'Autoriza o envio para a internet', ilu: ILU.webrequest('MT5'),
          texto: `No MT5: <b>Ferramentas → Opções → Expert Advisors</b>. Marca <b>Permitir negociação algorítmica</b> e <b>Permitir WebRequest para os URL listados</b>, acrescenta <code>${u.esc(URL_SERVIDOR())}</code> e carrega em <b>OK</b>.` },
        { titulo: 'Arrasta o EA para um gráfico', ilu: ILU.arrastar('MT5'),
          texto: 'Abre o <b>Navegador</b> (Ctrl+N), em <b>Expert Advisors</b> encontra <b>KunangaTerminal</b> e arrasta-o para qualquer gráfico. Se não aparecer, clica com o botão direito e escolhe <b>Atualizar</b>.' },
        { titulo: 'Cola o teu código', ilu: ILU.entradas('KunangaTerminal', 'CodigoLigacao', 'MT5'),
          texto: 'No separador <b>Entradas</b>, cola o código de ligação em <b>CodigoLigacao</b>. No separador <b>Comum</b>, confirma que <b>Permitir negociação algorítmica</b> está marcado. Carrega em <b>OK</b>.' },
        { titulo: 'Liga o Algo Trading e confirma', ilu: ILU.ativar('Algo Trading', 'MT5', 'MT5'),
          texto: 'Ativa o botão <b>Algo Trading</b> na barra de cima: fica verde. No canto do gráfico aparece <b>ligado</b> com a hora do último envio. O MT5 tem de ficar aberto para enviar.' }
      ]
    },
    MT4: {
      nome: 'MetaTrader 4', robo: 'o EA', ficheiro: 'mt4/KunangaTerminal.mq4', descarregar: 'Descarregar o EA para MT4',
      passos: () => [
        { titulo: 'Põe o EA na pasta do MT4', ilu: ILU.pastaMeta('4', 'MT4'),
          texto: 'Descarrega o ficheiro. No MT4, abre <b>Ficheiro → Abrir pasta de dados</b>, entra em <b>MQL4 → Experts</b> e copia o ficheiro <code>KunangaTerminal.mq4</code> para lá.', baixar: true },
        { titulo: 'Compila o EA', ilu: ILU.compilar('4'),
          texto: 'No MT4, abre <b>Ferramentas → MetaQuotes Language Editor</b> (F4). Abre <b>Experts → KunangaTerminal.mq4</b> e carrega em <b>Compilar</b> (F7). Em baixo deve aparecer <b>0 errors</b>.' },
        { titulo: 'Autoriza o envio para a internet', ilu: ILU.webrequest('MT4'),
          texto: `No MT4: <b>Ferramentas → Opções → Expert Advisors</b>. Marca <b>Permitir negociação automática</b> e <b>Permitir WebRequest para os URL listados</b>, acrescenta <code>${u.esc(URL_SERVIDOR())}</code> e carrega em <b>OK</b>.` },
        { titulo: 'Arrasta o EA para um gráfico', ilu: ILU.arrastar('MT4'),
          texto: 'Abre o <b>Navegador</b> (Ctrl+N), em <b>Expert Advisors</b> encontra <b>KunangaTerminal</b> e arrasta-o para qualquer gráfico. Se não aparecer, clica com o botão direito e escolhe <b>Atualizar</b>.' },
        { titulo: 'Cola o teu código', ilu: ILU.entradas('KunangaTerminal', 'CodigoLigacao', 'MT4'),
          texto: 'No separador <b>Entradas</b>, cola o código de ligação em <b>CodigoLigacao</b>. No separador <b>Comum</b>, marca <b>Permitir negociação automática</b>. Carrega em <b>OK</b>.' },
        { titulo: 'Liga o AutoTrading e confirma', ilu: ILU.ativar('AutoTrading', 'MT4', 'MT4'),
          texto: 'Ativa o botão <b>AutoTrading</b> na barra de cima: fica verde. No canto do gráfico aparece <b>ligado</b> com a hora do último envio. O MT4 tem de ficar aberto para enviar.' }
      ]
    },
    cTrader: {
      nome: 'cTrader', robo: 'o cBot', ficheiro: 'ctrader/KunangaTerminal.cs', descarregar: 'Descarregar o cBot (KunangaTerminal.cs)',
      nota: 'O cBot está escrito em C#, uma das duas linguagens do cTrader (a outra é Python). Não precisas de instalar nada nem de saber programar: crias um cBot vazio em C#, colas o código e compilas. Faz-se no cTrader para Windows ou Mac; o cTrader Web e a app do telemóvel não criam cBots.',
      passos: () => [
        { titulo: 'Cria um cBot novo, em C#', ilu: ILU.ctraderNovo(),
          texto: 'No cTrader, abre <b>Algo</b> na barra da esquerda e, no separador <b>cBots</b>, carrega em <b>New</b>. Na janela que abre: nome <b>KunangaTerminal</b>, linguagem <b>C#</b> (não escolhas Python) e <b>From scratch</b>. Carrega em <b>Create</b>. Abre-se o editor com um código de exemplo.' },
        { titulo: 'Cola o código e compila', ilu: ILU.ctraderBuild(),
          texto: 'Descarrega o ficheiro <code>KunangaTerminal.cs</code> e abre-o no Bloco de Notas (botão direito → <b>Abrir com</b>; no Mac, TextEdit). Copia tudo com Ctrl+A e Ctrl+C. No editor do cTrader, carrega em Ctrl+A e apaga o código de exemplo; cola com Ctrl+V. Carrega em <b>Build</b> (Ctrl+B). Em <b>Build result</b> tem de aparecer que correu bem. Se aparecer um erro, manda-o ao teu mentor.', baixar: true },
        { titulo: 'Adiciona uma instância e cola o código de ligação', ilu: ILU.ctraderInstancia(),
          texto: 'Por baixo do KunangaTerminal, carrega em <b>Add instance</b>. Serve qualquer símbolo e qualquer período, e a instância deve correr no computador (local), não na nuvem. Clica na instância: à direita, em <b>Parameters</b>, cola o teu código em <b>Código de ligação</b>.' },
        { titulo: 'Carrega em Start cBot e aceita o acesso', ilu: ILU.ctraderAcesso(),
          texto: 'Carrega em <b>Start cBot</b>. O cTrader mostra uma janela a avisar que o cBot pede acesso total (Full Access): aceita. O cBot só o usa para enviar as posições pela internet; não abre, não fecha nem altera operações.' },
        { titulo: 'Confirma no gráfico', ilu: ILU.ativar('Start cBot', 'cTrader', 'cTrader'),
          texto: 'No canto do gráfico aparece <b>ligado</b> com a hora do último envio. O cTrader tem de ficar aberto, com o cBot a correr, para enviar.' }
      ]
    },
    NinjaTrader: {
      nome: 'NinjaTrader 8, em teste', aviso: 'Esta ligação é nova e está em teste. Compara as primeiras operações com o NinjaTrader e, se alguma não bater certo, avisa o teu mentor.', robo: 'o robô', ficheiro: 'ninjatrader/KunangaTerminal.cs', descarregar: 'Descarregar o robô para NinjaTrader 8',
      desligado: 'O que fechar com o NinjaTrader desligado, e o que fechaste antes de o instalar, pode não chegar. Para isso, importa o CSV em Trading Journal → Importar histórico, só com os dias que faltam.',
      passos: () => [
        { titulo: 'Põe o ficheiro na pasta do NinjaTrader', ilu: ILU.ninjaPasta(),
          texto: 'Descarrega o ficheiro. Na pasta <b>Documentos</b> do computador, abre <b>NinjaTrader 8 → bin → Custom → AddOns</b> e copia o <code>KunangaTerminal.cs</code> para lá.', baixar: true },
        { titulo: 'Compila com F5', ilu: ILU.ninjaCompilar(),
          texto: 'No NinjaTrader, abre <b>New → NinjaScript Editor</b> e carrega em <b>F5</b>. Se aparecer um erro em baixo, vê em que ficheiro está: um erro noutro indicador também impede a compilação.' },
        { titulo: 'Abre o Kunanga Terminal no menu', ilu: ILU.ninjaMenu(),
          texto: 'No <b>Control Center</b>, abre o menu <b>Tools</b> e escolhe <b>Kunanga Terminal</b>. Se não aparecer, fecha o NinjaTrader e abre-o outra vez.' },
        { titulo: 'Cola o teu código', ilu: ILU.ninjaJanela(),
          texto: 'Cola o código de ligação e carrega em <b>Guardar</b>. Com a corretora ligada, o estado muda para <b>ligado</b>. As contas da corretora e das mesas seguem todas; a de simulação só segue se a marcares. O NinjaTrader tem de ficar aberto para enviar.' }
      ]
    }
  };

  /* --- O estado da ligação ------------------------------------------------- */
  function estadoHtml() {
    const est = KA.conta.estado();
    const lista = KA.conta.estados();
    /* Várias contas no mesmo código: cada uma com o seu último sinal, para se ver qual parou. */
    if (lista.length > 1) {
      return `<p class="msg" data-tom="ok">${u.icon('ligar', 14)} ${lista.length} contas enviam por este código.
        As operações aparecem em <a href="#/contas">Contas</a> e no <a href="#/journal">Trading Journal</a>.</p>
        <p class="mt-2">${KA.contaUi.estadoHtml()}</p>`;
    }
    if (est && est.ultimo_contacto) {
      return `<p class="msg" data-tom="ok">${u.icon('ligar', 14)} Ligada à conta <b>${u.esc(est.conta || '')}</b>${est.corretora ? ' · ' + u.esc(est.corretora) : ''}.
        Último envio: ${u.esc(new Date(est.ultimo_contacto).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }))}.
        As operações aparecem em <a href="#/contas">Contas</a> e no <a href="#/journal">Trading Journal</a>.</p>`;
    }
    if (est) return `<p class="msg" data-tom="aviso">Código gerado. À espera do primeiro envio ${'d' + PLATAFORMAS[plat].robo}: acaba os passos e carrega em <b>Verificar</b>.</p>`;
    return '<p class="small">Ainda não ligaste nenhuma conta.</p>';
  }

  KA.views.ligar = {
    /** Os passos, também usados nas páginas públicas (guias/gerar.mjs). */
    plataformas: PLATAFORMAS,
    icone,
    titulo: 'Ligar conta',
    sub: () => 'Passo a passo para MT5, MT4, cTrader e NinjaTrader',

    render() {
      const p = PLATAFORMAS[plat];
      const nuvem = KA.nuvem.ativa() && !st.eDemo();
      const escolha = `<div class="guia-plats" role="tablist" aria-label="Plataforma">
        ${Object.keys(PLATAFORMAS).map((k) => `<button type="button" role="tab" class="guia-plat${k === plat ? ' on' : ''}" aria-selected="${k === plat}" data-plat="${k}">
          ${icone(k, 52)}<b>${k}</b><span>${u.esc(PLATAFORMAS[k].nome)}</span></button>`).join('')}
      </div>
      <p class="small guia-outras">Operas na <b>Tradovate</b> ou no <b>TradingView</b>? Não têm ligação automática: exporta o CSV e junta-o em
        <a href="#/journal">Trading Journal</a> → Importar histórico.</p>`;

      const aviso = (p.aviso ? `<p class="msg mb-3" data-tom="aviso">${u.esc(p.aviso)}</p>` : '')
        + (p.nota ? `<p class="msg mb-3">${u.esc(p.nota)}</p>` : '');
      const passoCodigo = `<section class="panel guia-passo">
        <div class="guia-txt">
          <span class="guia-n">1</span>
          <h3>Gera o teu código de ligação</h3>
          <p>O código liga ${p.robo} à tua conta do terminal. Serve para todas as tuas contas e plataformas. Nunca te pedimos a senha da conta de trading.</p>
          ${nuvem ? `
            ${codigo ? `<div class="guia-codigo"><input class="inp num" id="guiaCodigo" readonly value="${u.esc(codigo)}"><button class="btn sm" data-copiar>Copiar</button></div>
              <p class="small">Guarda-o já: só aparece agora. Se o perderes, gera outro e o anterior deixa de funcionar.</p>`
              : `<button class="btn pri" data-gerar ${aGerar ? 'disabled' : ''}>${aGerar ? 'A gerar…' : KA.conta.estado() ? 'Gerar código novo' : 'Gerar código de ligação'}</button>`}`
            : '<p class="msg" data-tom="aviso">Na demonstração não há código. Entra com a tua conta da academia para ligar a tua conta.</p>'}
          <div id="guiaErro" aria-live="polite"></div>
        </div>
        <div class="guia-ilu guia-ilu-codigo">
          <div class="guia-kt"><span class="small">O teu código</span><b class="num">kt_3f9a7c…e21b</b><span class="small">começa sempre por kt_</span></div>
        </div>
      </section>`;

      const passos = p.passos().map((s, i) => `<section class="panel guia-passo">
        <div class="guia-txt">
          <span class="guia-n">${i + 2}</span>
          <h3>${u.esc(s.titulo)}</h3>
          <p>${s.texto}</p>
          ${s.baixar ? `<a class="btn pri" href="${p.ficheiro}" download>${u.icon('download')}${u.esc(p.descarregar)}</a>` : ''}
        </div>
        <figure class="guia-ilu">${s.ilu}<figcaption class="small">Ilustração: os nomes podem variar ligeiramente com a versão e a língua da plataforma.</figcaption></figure>
      </section>`).join('');

      const fim = `<section class="panel guia-passo guia-fim">
        <div class="guia-txt">
          <span class="guia-n">✓</span>
          <h3>Confirma a ligação</h3>
          <div id="guiaEstado">${estadoHtml()}</div>
          ${nuvem ? '<button class="btn" data-verificar>Verificar agora</button>' : ''}
          <p class="small mt-3">${u.esc(p.robo.replace(/^o /, 'O '))} só lê o histórico: não abre, não fecha e não altera operações.
            ${u.esc(p.desligado || 'O que fechar com a plataforma desligada segue da próxima vez que a abrires.')}</p>
        </div>
      </section>`;

      return `${escolha}${aviso}${passoCodigo}${passos}${fim}`;
    },

    montar(el) {
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-plat]');
        if (b) { plat = b.dataset.plat; KA.app.render(true); return; }
        if (e.target.closest('[data-copiar]')) {
          const v = u.$('#guiaCodigo', el).value;
          if (navigator.clipboard) navigator.clipboard.writeText(v).then(() => u.toast('Código copiado.'));
          else { u.$('#guiaCodigo', el).select(); document.execCommand('copy'); u.toast('Código copiado.'); }
          return;
        }
        if (e.target.closest('[data-gerar]') && !aGerar) {
          aGerar = true; KA.app.render(true);
          try { codigo = await KA.conta.gerarCodigo(); KA.conta.atualizar().catch(() => {}); }
          catch (err) { u.toast(err.message); }
          aGerar = false; KA.app.render(true);
          return;
        }
        const v = e.target.closest('[data-verificar]');
        if (v) {
          v.disabled = true;
          try { await KA.conta.atualizar(); } catch (err) { u.toast(err.message); }
          const alvo = u.$('#guiaEstado', el);
          if (alvo) alvo.innerHTML = estadoHtml();
          v.disabled = false;
        }
      });
    },

    /** Abrir o guia já numa plataforma (de Contas ou da janela da ligação). */
    abrir(p) { if (PLATAFORMAS[p]) plat = p; KA.app.ir('ligar'); },
    esquecer() { codigo = ''; aGerar = false; }
  };
})(window.KA = window.KA || {});
