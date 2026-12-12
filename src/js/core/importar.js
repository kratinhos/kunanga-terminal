/* ==========================================================================
   IMPORTAR — o histórico de uma plataforma de trading, direto para o journal.

   Formatos lidos:
     mt5          relatório HTML do MetaTrader 5 (Histórico → Relatório), secção "Posições"
     mt4          relatório HTML do MetaTrader 4 (Histórico da conta → Guardar como relatório)
     ctrader      CSV do histórico do cTrader
     tradingview  CSV do histórico de saldo do TradingView (Paper Trading / corretora),
                  onde cada linha "Close long position…" é uma operação fechada
     tradovate    CSV da Tradovate: Performance (uma linha por par compra/venda), Orders ou Fills
     ninjatrader  CSV do NinjaTrader 8: Trades ou Executions, do Trade Performance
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
   * "2026.10.03 14:22:05" · "2026-10-03T14:22" · "03/10/2026 14:22" · "10/3/2026 2:22:05 PM"
   * → { data, hora, seg }. Datas com barras leem-se dia/mês (como em Angola e em
   * Portugal), a não ser que o "dia" passe de 12 ou que `ordem` seja 'mdy'.
   */
  function momento(v, ordem) {
    const s = String(v || '').trim();
    const H = '(?:[ T,]+(\\d{1,2}):(\\d{2})(?::(\\d{2}))?(?:[.\\d]*)\\s*([AP]M)?)?';
    let m = new RegExp('(\\d{4})[.\\-/](\\d{1,2})[.\\-/](\\d{1,2})' + H, 'i').exec(s);
    let a, me, d;
    if (m) { [, a, me, d] = m; }
    else {
      m = new RegExp('(\\d{1,2})[.\\-/](\\d{1,2})[.\\-/](\\d{4})' + H, 'i').exec(s);
      if (!m) return null;
      [, d, me, a] = m;
      if (ordem === 'mdy') [d, me] = [me, d];
      if (+me > 12 && +d <= 12) [d, me] = [me, d];
    }
    const p2 = (x) => String(x).padStart(2, '0');
    if (+me < 1 || +me > 12 || +d < 1 || +d > 31) return null;
    let h = m[4];
    if (h && m[7]) h = (+h % 12) + (/p/i.test(m[7]) ? 12 : 0);
    return { data: `${a}-${p2(me)}-${p2(d)}`, hora: h != null ? `${p2(h)}:${m[5]}` : '', seg: m[6] || '00' };
  }
  function dataHora(v, ordem) {
    const m = momento(v, ordem);
    return m && { data: m.data, hora: m.hora };
  }

  /** A ordem das datas de um ficheiro inteiro: basta uma com mais de 12 para se saber. */
  function ordemDatas(valores, padrao) {
    for (const v of valores) {
      const m = /^\s*(\d{1,2})[.\-/](\d{1,2})[.\-/]\d{4}/.exec(v || '');
      if (m && +m[1] > 12) return 'dmy';
      if (m && +m[2] > 12) return 'mdy';
    }
    return valores.some((v) => /\d\s*[AP]M\b/i.test(v || '')) ? 'mdy' : padrao;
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

  /* --- Futuros: Tradovate e NinjaTrader -----------------------------------
     Estas plataformas contam execuções ou pares de execuções, e uma operação
     com saídas parciais vem em várias linhas. No journal, uma operação vai de
     zero a zero: as linhas juntam-se, como no robô do NinjaTrader. */

  /** Quanto vale um ponto, por contrato, em dólares. Sem o ativo aqui, não se calcula dinheiro. */
  const PONTO = {
    NQ: 20, MNQ: 2, ES: 50, MES: 5, YM: 5, MYM: 0.5, RTY: 50, M2K: 5, NKD: 5,
    GC: 100, MGC: 10, SI: 5000, SIL: 1000, HG: 25000, MHG: 2500, PL: 50, PA: 100,
    CL: 1000, MCL: 100, QM: 500, NG: 10000, QG: 2500, RB: 42000, HO: 42000,
    '6E': 125000, M6E: 12500, '6B': 62500, M6B: 6250, '6A': 100000, M6A: 10000,
    '6C': 100000, '6S': 125000, '6N': 100000, '6J': 12500000,
    ZB: 1000, UB: 1000, ZN: 1000, TN: 1000, ZF: 1000, ZT: 2000,
    ZC: 50, ZW: 50, ZS: 50, ZL: 600, ZM: 100, BTC: 5, MBT: 0.1, ETH: 50, MET: 0.1
  };

  /** "MNQZ6" · "MNQ 12-26" · "MNQZ2026" → "MNQ". */
  const raizFuturo = (s) => String(s || '').toUpperCase().trim().split(/\s+/)[0].replace(/(.)[FGHJKMNQUVXZ]\d{1,4}$/, '$1');

  /** Um preço. As obrigações vêm em 32 avos ("110'16"), que não são um número decimal. */
  const preco = (v) => (/['´’]/.test(v || '') ? null : numero(v));
  /** A primeira coluna pela ordem dos apelidos, e não pela ordem do ficheiro. */
  const melhor = (cab, apelidos) => { for (const a of apelidos) { const i = coluna(cab, [a]); if (i >= 0) return i; } return -1; };
  const ms = (m) => Date.parse(`${m.data}T${m.hora || '00:00'}:${m.seg}Z`);
  const cent = (v) => Math.round(v * 100) / 100;
  const lista = (v) => [...new Set(v.filter(Boolean))];
  const media = (ls, k) => (ls.some((l) => l[k] == null) ? null
    : Math.round(ls.reduce((a, l) => a + l[k] * l.qtd, 0) / ls.reduce((a, l) => a + l.qtd, 0) * 1e8) / 1e8);

  /** Pares entrada/saída → operações: os pares do mesmo lado que se sobrepõem são a mesma posição. */
  function juntarPares(pares) {
    const grupos = [], ultimo = new Map();
    pares.sort((a, b) => ms(a.abre) - ms(b.abre) || ms(a.fecha) - ms(b.fecha)).forEach((p) => {
      const k = `${p.conta}|${p.contrato}`, g = ultimo.get(k);
      const ids = [p.idEntra, p.idSai].filter(Boolean);
      if (g && g.dir === p.dir && (ms(p.abre) < g.fim || ids.some((i) => g.ids.has(i)))) {
        g.pares.push(p); ids.forEach((i) => g.ids.add(i)); g.fim = Math.max(g.fim, ms(p.fecha));
      } else {
        const novo = { dir: p.dir, pares: [p], ids: new Set(ids), fim: ms(p.fecha) };
        grupos.push(novo); ultimo.set(k, novo);
      }
    });
    return grupos.map((g) => {
      const a = g.pares[0], z = g.pares.reduce((x, p) => (ms(p.fecha) > ms(x.fecha) ? p : x));
      return {
        ticket: a.idEntra || `${a.abre.data} ${a.abre.hora}:${a.abre.seg} ${a.contrato} ${a.dir} ${a.conta}`.trim(),
        data: a.abre.data, hora: a.abre.hora, ativo: raizFuturo(a.contrato), direcao: g.dir,
        contratos: g.pares.reduce((n, p) => n + p.qtd, 0),
        precoEntrada: media(g.pares, 'entra'), precoSaida: media(g.pares, 'sai'), precoStop: null,
        usd: g.pares.some((p) => p.usd == null) ? null : cent(g.pares.reduce((n, p) => n + p.usd, 0)),
        fecho: { data: z.fecha.data, hora: z.fecha.hora }
      };
    });
  }

  /** Tradovate · Performance: cada linha tem a compra e a venda; o que veio primeiro diz a direção. */
  function tradovatePares(linhas) {
    const cab = linhas[0], c = (...n) => melhor(cab, n);
    const i = { ativo: c('symbol', 'contract'), qtd: c('qty', 'quantity'), cp: c('buyprice'), vp: c('sellprice'), lucro: c('pnl', 'p&l'),
      ct: c('boughttimestamp'), vt: c('soldtimestamp'), cid: c('buyfillid'), vid: c('sellfillid'), conta: c('account') };
    const ordem = ordemDatas(linhas.slice(1).flatMap((l) => [l[i.ct], l[i.vt]]), 'mdy');
    const pares = [];
    linhas.slice(1).forEach((l) => {
      const compra = momento(l[i.ct], ordem), venda = momento(l[i.vt], ordem), qtd = numero(l[i.qtd]);
      if (!compra || !venda || !qtd || !l[i.ativo]) return;
      const longa = ms(compra) === ms(venda) ? Number(l[i.cid]) <= Number(l[i.vid]) : ms(compra) < ms(venda);
      const cp = preco(l[i.cp]), vp = preco(l[i.vp]), cid = l[i.cid] || '', vid = l[i.vid] || '';
      pares.push({ conta: l[i.conta] || '', contrato: l[i.ativo], dir: longa ? 'Compra' : 'Venda', qtd,
        entra: longa ? cp : vp, sai: longa ? vp : cp, abre: longa ? compra : venda, fecha: longa ? venda : compra,
        idEntra: longa ? cid : vid, idSai: longa ? vid : cid, usd: numero(l[i.lucro]) });
    });
    return { ops: juntarPares(pares), contas: lista(pares.map((p) => p.conta)) };
  }

  /** As colunas de taxas (comissão, clearing, exchange…) somadas, sempre positivas. */
  const taxas = (cab) => {
    const cols = cab.map((n, i) => (/^commission$|fee$/.test(norm(n)) ? i : -1)).filter((i) => i >= 0);
    return (l) => cols.reduce((n, i) => n + Math.abs(numero(l[i]) || 0), 0);
  };

  /** NinjaTrader · Trades: cada linha é um par entrada/saída. */
  function ninjaPares(linhas) {
    const cab = linhas[0], c = (...n) => melhor(cab, n), custo = taxas(cab);
    const i = { ativo: c('instrument'), conta: c('account'), lado: c('marketpos', 'marketposition'), qtd: c('qty', 'quantity'),
      ep: c('entryprice'), sp: c('exitprice'), et: c('entrytime'), st: c('exittime'), lucro: c('profit') };
    const ordem = ordemDatas(linhas.slice(1).flatMap((l) => [l[i.et], l[i.st]]), 'dmy');
    const pares = [];
    linhas.slice(1).forEach((l) => {
      const abre = momento(l[i.et], ordem), fecha = momento(l[i.st], ordem), dir = direcao(l[i.lado]), qtd = numero(l[i.qtd]);
      if (!abre || !fecha || !dir || !qtd) return;
      const entra = preco(l[i.ep]), sai = preco(l[i.sp]), ponto = PONTO[raizFuturo(l[i.ativo])];
      let usd = i.lucro >= 0 ? numero(l[i.lucro]) : null;
      // O lucro pode vir com ou sem comissão. Se é igual à conta dos preços, ainda falta descontá-la.
      if (usd != null && ponto && entra != null && sai != null
        && Math.abs(usd - (sai - entra) * qtd * ponto * (dir === 'Compra' ? 1 : -1)) < 0.006) usd -= custo(l);
      pares.push({ conta: l[i.conta] || '', contrato: l[i.ativo], dir, qtd, entra, sai, abre, fecha, usd });
    });
    return { ops: juntarPares(pares), contas: lista(pares.map((p) => p.conta)) };
  }

  /** Execuções soltas (NinjaTrader Executions, Tradovate Orders e Fills): somam-se até a posição voltar a zero. */
  function execucoes(linhas, padrao) {
    const cab = linhas[0], c = (...n) => melhor(cab, n), custo = taxas(cab);
    const i = { ativo: c('instrument', 'contract', 'symbol'), conta: c('account'), lado: c('b/s', 'action', 'side'),
      cheia: c('filledqty'), qtd: c('filledqty', 'qty', 'quantity'), preco: c('avgfillprice', 'avgprice', 'price'),
      quando: c('filltime', 'time', 'timestamp'), id: c('id', 'fillid', 'orderid'), estado: c('status'), posicao: c('position') };
    let corpo = linhas.slice(1);
    const ordem = ordemDatas(corpo.map((l) => l[i.quando]), padrao);
    let xs = corpo.map((l) => {
      const t = momento(l[i.quando], ordem), p = preco(l[i.preco]), qtd = numero(l[i.qtd]);
      const lado = /^b/i.test(l[i.lado] || '') ? 1 : /^s/i.test(l[i.lado] || '') ? -1 : 0;
      if (!t || !p || !(qtd > 0) || !lado) return null;
      if (i.cheia < 0 && i.estado >= 0 && !/fill/i.test(l[i.estado])) return null;
      const m = /^(\d+)\s*([LS])/i.exec(l[i.posicao] || '');
      return { t, p, qtd, lado, conta: l[i.conta] || '', contrato: l[i.ativo], id: l[i.id] || '', custo: custo(l),
        depois: i.posicao < 0 ? null : m ? +m[1] * (/l/i.test(m[2]) ? 1 : -1) : 0 };
    }).filter(Boolean);
    if (xs.length > 1 && ms(xs[0].t) > ms(xs[xs.length - 1].t)) xs.reverse();       // o mais recente vinha primeiro
    xs = xs.map((x, n) => [x, n]).sort((a, b) => ms(a[0].t) - ms(b[0].t) || a[1] - b[1]).map((x) => x[0]);

    const livros = new Map(), ops = [];
    xs.forEach((x) => {
      const k = `${x.conta}|${x.contrato}`;
      // O ficheiro pode começar a meio de uma posição: essa não se consegue ler inteira.
      if (!livros.has(k)) livros.set(k, { net: x.depois == null ? 0 : x.depois - x.lado * x.qtd, pernas: [], meio: x.depois != null && x.depois !== x.lado * x.qtd });
      const b = livros.get(k);
      const contra = b.net && Math.sign(b.net) !== x.lado;
      const partes = contra && x.qtd > Math.abs(b.net) ? [Math.abs(b.net), x.qtd - Math.abs(b.net)] : [x.qtd];
      partes.forEach((qtd) => {
        b.pernas.push({ lado: x.lado, qtd, preco: x.p, t: x.t, id: x.id, custo: x.custo * qtd / x.qtd });
        b.net += x.lado * qtd;
        if (b.net) return;
        if (!b.meio) ops.push(fecharLivro(b.pernas, x));
        b.pernas = []; b.meio = false;
      });
    });
    return { ops, contas: lista(xs.map((x) => x.conta)) };
  }

  function fecharLivro(pernas, x) {
    const a = pernas[0], z = pernas[pernas.length - 1], lado = a.lado;
    const entradas = pernas.filter((p) => p.lado === lado), saidas = pernas.filter((p) => p.lado !== lado);
    const soma = (ls) => ls.reduce((n, p) => n + p.preco * p.qtd, 0);
    const ativo = raizFuturo(x.contrato), ponto = PONTO[ativo];
    return {
      ticket: a.id || `${a.t.data} ${a.t.hora}:${a.t.seg} ${x.contrato} ${lado} ${x.conta}`.trim(),
      data: a.t.data, hora: a.t.hora, ativo, direcao: lado > 0 ? 'Compra' : 'Venda',
      contratos: entradas.reduce((n, p) => n + p.qtd, 0),
      precoEntrada: media(entradas, 'preco'), precoSaida: media(saidas, 'preco'), precoStop: null,
      usd: ponto ? cent((soma(saidas) - soma(entradas)) * lado * ponto - pernas.reduce((n, p) => n + p.custo, 0)) : null,
      fecho: { data: z.t.data, hora: z.t.hora }
    };
  }

  const tradovate = (linhas) => (coluna(linhas[0], ['buyprice']) >= 0 ? tradovatePares(linhas) : execucoes(linhas, 'mdy'));
  const ninjatrader = (linhas) => (coluna(linhas[0], ['entryprice']) >= 0 ? ninjaPares(linhas) : execucoes(linhas, 'dmy'));

  /* --- Interface ---------------------------------------------------------- */

  const NOMES = { mt5: 'MetaTrader 5', mt4: 'MetaTrader 4', ctrader: 'cTrader', tradingview: 'TradingView', tradovate: 'Tradovate', ninjatrader: 'NinjaTrader', csv: 'CSV' };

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
    const tem = (...n) => n.every((x) => cab.includes(x));
    if (tem('buyprice', 'sellprice', 'boughttimestamp') || tem('b/s', 'contract')) return 'tradovate';
    if (tem('marketpos', 'entryprice', 'exitprice') || tem('instrument', 'action', 'e/x')) return 'ninjatrader';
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
   * @returns {{ plataforma, nome, novas: object[], repetidas: number, contas: string[] }}
   *          contas: as contas que o ficheiro traz, quando a plataforma as escreve
   */
  function ler(texto, existentes) {
    const plataforma = detetar(texto);
    if (!plataforma) throw new Error('Não reconheci este ficheiro. Exporta o histórico em HTML (MetaTrader) ou CSV.');
    const futuros = plataforma === 'tradovate' ? tradovate(linhasCsv(texto)) : plataforma === 'ninjatrader' ? ninjatrader(linhasCsv(texto)) : null;
    const brutas = futuros ? futuros.ops
      : plataforma === 'mt5' ? mt5(texto)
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
    return { plataforma, nome: NOMES[plataforma], novas, repetidas, contas: futuros ? futuros.contas : [] };
  }

  KA.importar = { ler, detetar, numero, dataHora, direcao, linhasCsv, linhasHtml, NOMES };
})(window.KA = window.KA || {});
