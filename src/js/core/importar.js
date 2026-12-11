/* ==========================================================================
   IMPORTAR — o histórico de uma plataforma de trading, direto para o journal.

   Formatos lidos:
     mt5          relatório HTML do MetaTrader 5 (Histórico → Relatório), secção "Posições"
     mt4          relatório HTML do MetaTrader 4 (Histórico da conta → Guardar como relatório)
     ctrader      CSV do histórico do cTrader
     tradingview  CSV do histórico de saldo do TradingView (Paper Trading / corretora),
                  onde cada linha "Close long position…" é uma operação fechada
     csv          qualquer outro CSV com cabeçalho: as colunas são reconhecidas
                  pelo nome (data, ativo, direção, lote, entrada, saída, stop, lucro)

   Tudo aqui são funções puras sobre texto: nada toca no estado nem no ecrã,
   para se poderem testar com ficheiros de exemplo (tests/importar.test.mjs).

   Cada operação entra fechada e marcada com a origem (plataforma + ticket),
   para que importar o mesmo ficheiro duas vezes não a duplique. A emoção, o
   plano e a checklist ficam vazios — são o que o aluno acrescenta depois.

   O R precisa do stop. Quando a plataforma não o dá, estima-se 1R como a
   perda média em dinheiro das operações perdedoras do mesmo ficheiro, e a
   operação fica com `rEstimado: true`. Sem isso, uma operação sem R contava
   como 0R e a taxa de acerto do aluno descia sem razão.
   ========================================================================== */
(function (KA) {
  'use strict';

  /* --- Texto ---------------------------------------------------------------- */

  const ENTIDADES = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
  const limpar = (s) => String(s || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;|&#39;/g, (e) => ENTIDADES[e])
    .replace(/\s+/g, ' ').trim();

  /** "1 234,56" · "1,234.56" · "-12.5" · "(12.50)" → número, ou null. */
  function numero(v) {
    // Um separador no fim é pontuação da frase ("17200.25, currency…"), não decimal.
    let s = String(v == null ? '' : v).trim().replace(/[^\d,.\-()]/g, '').replace(/[.,]+$/, '');
    if (!s) return null;
    const negativo = /^\(.*\)$/.test(s) || s.startsWith('-');
    s = s.replace(/[()\-]/g, '');
    const ultVirg = s.lastIndexOf(','), ultPonto = s.lastIndexOf('.');
    if (ultVirg > ultPonto) s = s.replace(/\./g, '').replace(',', '.');   // decimal com vírgula
    else s = s.replace(/,/g, '');                                          // vírgula de milhares
    const n = parseFloat(s);
    return isNaN(n) ? null : (negativo ? -n : n);
  }

  /**
   * "2026.10.03 14:22:05" · "2026-10-03T14:22" · "03/10/2026 14:22" → { data, hora }.
   * Datas com barras leem-se dia/mês (como em Angola e em Portugal), a não
   * ser que o "dia" passe de 12 — então era mês/dia.
   */
  function dataHora(v) {
    const s = String(v || '').trim();
    let m = /(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(s);
    let a, me, d;
    if (m) { [, a, me, d] = m; }
    else {
      m = /(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})(?:[ T,]+(\d{1,2}):(\d{2}))?/.exec(s);
      if (!m) return null;
      [, d, me, a] = m;
      if (+me > 12 && +d <= 12) [d, me] = [me, d];
    }
    const p2 = (x) => String(x).padStart(2, '0');
    if (+me < 1 || +me > 12 || +d < 1 || +d > 31) return null;
    return { data: `${a}-${p2(me)}-${p2(d)}`, hora: m[4] ? `${p2(m[4])}:${m[5]}` : '' };
  }

  /** buy / long / compra / b → 'Compra'; sell / short / venda / s → 'Venda'. */
  function direcao(v) {
    const s = String(v || '').trim().toLowerCase();
    // "b" e "s" sozinhos — "balance" e "swap" não são operações.
    if (/^(buy|long|compra|bought|b)\b/.test(s)) return 'Compra';
    if (/^(sell|short|venda|sold|s)\b/.test(s)) return 'Venda';
    return null;
  }

  /* --- Tabelas ------------------------------------------------------------ */

  /** As linhas de todas as tabelas de um HTML, como listas de texto. */
  function linhasHtml(html) {
    const linhas = [];
    const reLinha = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let l;
    while ((l = reLinha.exec(html))) {
      const celulas = [];
      const reCel = /<t[dh]\b([^>]*)>([\s\S]*?)<\/t[dh]>/gi;
      let c;
      while ((c = reCel.exec(l[1]))) {
        const span = /colspan\s*=\s*["']?(\d+)/i.exec(c[1]);
        celulas.push(limpar(c[2]));
        for (let i = 1; span && i < +span[1]; i++) celulas.push('');
      }
      if (celulas.some(Boolean)) linhas.push(celulas);
    }
    return linhas;
  }

  /** CSV com aspas, separador detetado (vírgula, ponto e vírgula ou tab). */
  function linhasCsv(texto) {
    const t = String(texto || '').replace(/^﻿/, '');
    const primeira = t.split(/\r?\n/)[0] || '';
    const sep = [';', '\t', ','].sort((a, b) => primeira.split(b).length - primeira.split(a).length)[0];
    const linhas = [];
    let linha = [], campo = '', aspas = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (aspas) {
        if (ch === '"' && t[i + 1] === '"') { campo += '"'; i++; }
        else if (ch === '"') aspas = false;
        else campo += ch;
      } else if (ch === '"') aspas = true;
      else if (ch === sep) { linha.push(campo.trim()); campo = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && t[i + 1] === '\n') i++;
        linha.push(campo.trim()); campo = '';
        if (linha.some(Boolean)) linhas.push(linha);
        linha = [];
      } else campo += ch;
    }
    linha.push(campo.trim());
    if (linha.some(Boolean)) linhas.push(linha);
    return linhas;
  }

  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9&/]/g, '');

  /** Índice da primeira coluna cujo nome bate com algum dos apelidos. */
  const coluna = (cab, apelidos, aPartir) => {
    const ap = apelidos.map(norm);
    for (let i = aPartir || 0; i < cab.length; i++) if (ap.includes(norm(cab[i]))) return i;
    return -1;
  };

  /* --- Formatos ----------------------------------------------------------- */

  /** MT5: secção "Posições"/"Positions" — Time, Position, Symbol, Type, Volume, Price, S/L, T/P, Time, Price, …, Profit. */
  function mt5(html) {
    const linhas = linhasHtml(html);
    const ops = [];
    const iCab = linhas.findIndex((l) => coluna(l, ['position', 'posicao']) >= 0 && coluna(l, ['symbol', 'simbolo', 'ativo']) >= 0);
    if (iCab < 0) return ops;
    const cab = linhas[iCab];
    const c = {
      abertura: coluna(cab, ['time', 'hora', 'tempo']),
      ticket: coluna(cab, ['position', 'posicao']),
      ativo: coluna(cab, ['symbol', 'simbolo', 'ativo']),
      tipo: coluna(cab, ['type', 'tipo']),
      volume: coluna(cab, ['volume']),
      entrada: coluna(cab, ['price', 'preco']),
      stop: coluna(cab, ['s/l', 'sl']),
      lucro: coluna(cab, ['profit', 'lucro'])
    };
    c.fecho = coluna(cab, ['time', 'hora', 'tempo'], c.abertura + 1);
    c.saida = coluna(cab, ['price', 'preco'], c.entrada + 1);
    for (let i = iCab + 1; i < linhas.length; i++) {
      const l = linhas[i];
      if (l.filter(Boolean).length <= 2) break;                 // título da secção seguinte ("Ordens")
      const dir = direcao(l[c.tipo]);
      const quando = dataHora(l[c.abertura]);
      if (!dir || !quando) continue;
      ops.push({
        ticket: l[c.ticket], ...quando, ativo: l[c.ativo], direcao: dir,
        contratos: numero(l[c.volume]), precoEntrada: numero(l[c.entrada]),
        precoSaida: numero(l[c.saida]), precoStop: numero(l[c.stop]) || null,
        usd: numero(l[c.lucro]), fecho: dataHora(l[c.fecho])
      });
    }
    return ops;
  }

  /** MT4: "Closed Transactions" — Ticket, Open Time, Type, Size, Item, Price, S/L, T/P, Close Time, Price, …, Profit. */
  function mt4(html) {
    const linhas = linhasHtml(html);
    const ops = [];
    const iCab = linhas.findIndex((l) => coluna(l, ['ticket']) >= 0 && coluna(l, ['item', 'symbol']) >= 0);
    if (iCab < 0) return ops;
    const cab = linhas[iCab];
    const c = {
      ticket: coluna(cab, ['ticket']), abertura: coluna(cab, ['opentime', 'time']), tipo: coluna(cab, ['type']),
      volume: coluna(cab, ['size', 'lots', 'volume']), ativo: coluna(cab, ['item', 'symbol']),
      entrada: coluna(cab, ['price']), stop: coluna(cab, ['s/l', 'sl']),
      fecho: coluna(cab, ['closetime']), lucro: coluna(cab, ['profit'])
    };
    c.saida = coluna(cab, ['price'], c.entrada + 1);
    for (let i = iCab + 1; i < linhas.length; i++) {
      const l = linhas[i];
      const dir = direcao(l[c.tipo]);                           // balance, credit… ficam de fora
      const quando = dataHora(l[c.abertura]);
      if (!dir || !quando || /limit|stop/i.test(l[c.tipo] || '')) continue;
      ops.push({
        ticket: l[c.ticket], ...quando, ativo: l[c.ativo], direcao: dir,
        contratos: numero(l[c.volume]), precoEntrada: numero(l[c.entrada]),
        precoSaida: numero(l[c.saida]), precoStop: numero(l[c.stop]) || null,
        usd: numero(l[c.lucro]), fecho: dataHora(l[c.fecho])
      });
    }
    return ops;
  }

  const APELIDOS = {
    ticket:  ['id', 'ticket', 'position', 'positionid', 'order', 'orderid', 'deal', 'posicao'],
    data:    ['openingtime', 'opentime', 'opendate', 'entrytime', 'date', 'time', 'data', 'abertura', 'datahora'],
    fecho:   ['closingtime', 'closetime', 'closedate', 'exittime', 'fecho', 'datafecho'],
    ativo:   ['symbol', 'instrument', 'ativo', 'simbolo', 'market', 'ticker', 'item'],
    direcao: ['openingdirection', 'direction', 'side', 'type', 'direcao', 'tipo', 'buy/sell'],
    volume:  ['closingquantity', 'quantity', 'qty', 'volume', 'size', 'lots', 'lote', 'contratos', 'quantidade'],
    entrada: ['entryprice', 'openprice', 'openingprice', 'entrada', 'precoentrada', 'price', 'avgprice'],
    saida:   ['closingprice', 'closeprice', 'exitprice', 'saida', 'precosaida'],
    stop:    ['stoploss', 's/l', 'sl', 'stop', 'precostop'],
    lucro:   ['netusd', 'netprofit', 'net', 'profit', 'p&l', 'pnl', 'realizedp&l', 'lucro', 'resultado', 'grossusd']
  };

  /** cTrader e CSV genérico: as colunas pelo nome. */
  function porColunas(linhas) {
    const ops = [];
    if (linhas.length < 2) return ops;
    const cab = linhas[0];
    const c = {};
    Object.keys(APELIDOS).forEach((k) => { c[k] = coluna(cab, APELIDOS[k]); });
    if (c.saida >= 0 && c.entrada === c.saida) c.entrada = -1;
    if (c.ativo < 0 || c.direcao < 0 || c.data < 0) {
      throw new Error('Não reconheci as colunas deste ficheiro. Preciso pelo menos de data, ativo e direção (compra/venda).');
    }
    for (const l of linhas.slice(1)) {
      const dir = direcao(l[c.direcao]);
      const quando = dataHora(l[c.data]);
      if (!dir || !quando) continue;
      ops.push({
        ticket: c.ticket >= 0 ? l[c.ticket] : '', ...quando, ativo: l[c.ativo], direcao: dir,
        contratos: c.volume >= 0 ? numero(l[c.volume]) : null,
        precoEntrada: c.entrada >= 0 ? numero(l[c.entrada]) : null,
        precoSaida: c.saida >= 0 ? numero(l[c.saida]) : null,
        precoStop: c.stop >= 0 ? (numero(l[c.stop]) || null) : null,
        usd: c.lucro >= 0 ? numero(l[c.lucro]) : null,
        fecho: c.fecho >= 0 ? dataHora(l[c.fecho]) : null
      });
    }
    return ops;
  }

  /**
   * TradingView: o histórico de saldo descreve cada fecho numa frase —
   * "Close long position for symbol NASDAQ:NQ1! at price 17250 for 1 units.
   *  Position AVG Price was 17200.25…" — e traz o lucro na coluna ao lado.
   */
  function tradingview(linhas) {
    const cab = linhas[0] || [];
    const cTempo = coluna(cab, ['time', 'date']), cAcao = coluna(cab, ['action', 'acao']);
    const cLucro = coluna(cab, ['realizedp&lvalue', 'realizedp&l', 'p&l', 'pnl']);
    const ops = [];
    linhas.slice(1).forEach((l, i) => {
      const m = /close (long|short) position for symbol ([^\s]+) at price ([\d.,]+) for ([\d.,]+) units?\.?(?:.*?avg price was ([\d.,]+))?/i.exec(l[cAcao] || '');
      const quando = dataHora(l[cTempo]);
      if (!m || !quando) return;
      ops.push({
        ticket: `${l[cTempo]}#${i}`, ...quando, ativo: m[2].replace(/^[A-Z_]+:/, ''),
        direcao: m[1].toLowerCase() === 'long' ? 'Compra' : 'Venda',
        contratos: numero(m[4]), precoEntrada: m[5] ? numero(m[5]) : null, precoSaida: numero(m[3]),
        precoStop: null, usd: cLucro >= 0 ? numero(l[cLucro]) : null, fecho: quando
      });
    });
    return ops;
  }

  /* --- Interface ---------------------------------------------------------- */

  const NOMES = { mt5: 'MetaTrader 5', mt4: 'MetaTrader 4', ctrader: 'cTrader', tradingview: 'TradingView', csv: 'CSV' };

  /** Que formato é este ficheiro? */
  function detetar(texto) {
    const t = String(texto || '');
    if (/<t[dh]\b/i.test(t)) {
      const linhas = linhasHtml(t);
      if (linhas.some((l) => coluna(l, ['position', 'posicao']) >= 0 && coluna(l, ['symbol', 'simbolo']) >= 0)) return 'mt5';
      if (linhas.some((l) => coluna(l, ['ticket']) >= 0 && coluna(l, ['item', 'symbol']) >= 0)) return 'mt4';
      return null;
    }
    const cab = (linhasCsv(t.split(/\r?\n/).slice(0, 2).join('\n'))[0] || []).map(norm);
    if (cab.includes('action') && cab.some((c) => c.startsWith('realizedp&l'))) return 'tradingview';
    if (cab.includes('openingdirection') || cab.includes('netusd') || cab.includes('closingquantity')) return 'ctrader';
    return cab.length > 2 ? 'csv' : null;
  }

  /** Riscos e R: com stop, exato; sem stop, estimado pela perda média do ficheiro. */
  function comR(ops) {
    const perdas = ops.filter((o) => o.usd < 0).map((o) => -o.usd);
    const umR = perdas.length ? perdas.reduce((a, b) => a + b, 0) / perdas.length : null;
    return ops.map((o) => {
      let r = null, estimado = false;
      const sentido = o.direcao === 'Compra' ? 1 : -1;
      if (o.precoStop && o.precoEntrada && o.precoSaida != null && o.precoEntrada !== o.precoStop) {
        r = (o.precoSaida - o.precoEntrada) * sentido / Math.abs(o.precoEntrada - o.precoStop);
      } else if (o.usd != null && umR) {
        r = o.usd / umR; estimado = true;
      }
      return Object.assign(o, { r: r === null ? null : Math.round(r * 100) / 100, rEstimado: estimado });
    });
  }

  /**
   * Lê um ficheiro e devolve as operações prontas para o journal.
   * @param {string} texto   o conteúdo do ficheiro
   * @param {object[]} existentes  as operações que o aluno já tem (para não duplicar)
   * @returns {{ plataforma, nome, novas: object[], repetidas: number }}
   */
  function ler(texto, existentes) {
    const plataforma = detetar(texto);
    if (!plataforma) throw new Error('Não reconheci este ficheiro. Exporta o histórico em HTML (MetaTrader) ou CSV.');
    const brutas = plataforma === 'mt5' ? mt5(texto)
      : plataforma === 'mt4' ? mt4(texto)
      : plataforma === 'tradingview' ? tradingview(linhasCsv(texto))
      : porColunas(linhasCsv(texto));
    if (!brutas.length) throw new Error(`Li o ficheiro como ${NOMES[plataforma]}, mas não encontrei operações fechadas.`);

    const vistos = new Set((existentes || []).filter((t) => t.importada).map((t) => `${t.importada.plataforma}|${t.importada.ticket}`));
    const chave = (o) => `${plataforma}|${o.ticket || `${o.data} ${o.hora} ${o.ativo} ${o.precoEntrada}`}`;
    const novas = [];
    let repetidas = 0;
    comR(brutas).forEach((o) => {
      const k = chave(o);
      if (vistos.has(k)) { repetidas++; return; }
      vistos.add(k);
      const tempo = o.fecho && o.fecho.data === o.data && o.hora && o.fecho.hora
        ? (Date.parse(`2000-01-01T${o.fecho.hora}`) - Date.parse(`2000-01-01T${o.hora}`)) / 60000 : null;
      novas.push({
        data: o.data, hora: o.hora, ativo: String(o.ativo || '').toUpperCase(), direcao: o.direcao,
        contratos: o.contratos, precoEntrada: o.precoEntrada, precoStop: o.precoStop, precoSaida: o.precoSaida,
        r: o.r, rEstimado: o.rEstimado, usd: o.usd, tempo: tempo > 0 ? tempo : null,
        aberta: false, modelo: '', janela: '', condicao: '', checklist: [], emocao: '', emocaoSaida: '',
        plano: '', licao: '', importada: { plataforma, ticket: k.slice(plataforma.length + 1) }
      });
    });
    return { plataforma, nome: NOMES[plataforma], novas, repetidas };
  }

  KA.importar = { ler, detetar, numero, dataHora, direcao, linhasCsv, linhasHtml, NOMES };
})(window.KA = window.KA || {});
