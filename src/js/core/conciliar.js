/* ==========================================================================
   CONCILIAR — o journal comparado com a conta da corretora.

   O journal é o que o aluno diz que fez; a conta é o que a corretora
   executou. Quando a conta MT5 está ligada (core/conta.js), cada operação
   fechada chega com os números reais. Aqui cruzam-se as duas listas:

     pares        operação do journal ↔ posição da conta, com as diferenças
     soNaConta    posições que nunca foram registadas no journal
     soNoJournal  operações registadas que a conta não tem

   O par faz-se pelo ticket quando a operação veio da conta (importada ou
   automática). As registadas à mão emparelham pelo ativo, pela direção e
   pela hora de entrada (até 20 minutos de diferença), escolhendo a mais
   próxima — e cada posição só serve a uma operação. Uma operação que ainda
   está aberta no journal tem 12 horas de folga: muitas vezes regista-se o
   plano antes de entrar, ou a entrada um bom bocado depois.

   Funções puras sobre listas: nada toca no estado nem no ecrã
   (tests/terminal.test.mjs).
   ========================================================================== */
(function (KA) {
  'use strict';

  const JANELA_MIN = 20;          // minutos de tolerância entre a hora do journal e a da conta
  const JANELA_ABERTA_MIN = 12 * 60;   // o mesmo, para a operação que ainda está aberta no journal
  const LIMIAR_R = 0.15;          // abaixo disto, uma diferença em R é arredondamento

  /* --- Ativos ----------------------------------------------------------------
     Cada corretora escreve o mesmo ativo à sua maneira: EURUSDm, EURUSD.r,
     XAUUSD+, US100.cash. Fica a raiz, e os nomes alternativos mais comuns
     contam como o mesmo ativo. */
  const SINONIMOS = [
    ['XAUUSD', 'GOLD', 'MGC', 'GC', 'OURO'],
    ['XAGUSD', 'SILVER', 'SI'],
    ['NAS100', 'US100', 'USTEC', 'NDX', 'NQ', 'MNQ', 'NASDAQ', 'USTECH'],
    ['US500', 'SPX500', 'SP500', 'SPX', 'ES', 'MES', 'USSPX500'],
    ['US30', 'DJ30', 'DOW', 'YM', 'MYM', 'WS30', 'USA30'],
    ['GER40', 'DE40', 'DAX', 'GER30', 'DE30', 'FDAX'],
    ['UK100', 'FTSE', 'FTSE100'],
    ['USOIL', 'WTI', 'CL', 'XTIUSD', 'OIL'],
    ['BTCUSD', 'BTC', 'BITCOIN']
  ];
  const SUFIXOS = /(MICRO|MINI|CASH|SPOT|PRO|ECN|RAW|STD|ZERO|FX|M|C|I|R|E)$/;

  function normAtivo(s) {
    let a = String(s || '').toUpperCase().split(/[.#+_\-/ ]/)[0].replace(/[^A-Z0-9]/g, '');
    if (/^[A-Z]{6}[A-Z]{1,5}$/.test(a) && !SINONIMOS.some((g) => g.includes(a))) a = a.slice(0, 6);   // EURUSDM → EURUSD
    else if (a.length > 3 && SUFIXOS.test(a) && !SINONIMOS.some((g) => g.includes(a))) {
      const sem = a.replace(SUFIXOS, '');
      if (SINONIMOS.some((g) => g.includes(sem)) || sem.length >= 6) a = sem;
    }
    // Futuros com mês e ano no nome: MNQZ5, NQH26.
    const fut = /^([A-Z]{1,3})[FGHJKMNQUVXZ]\d{1,2}$/.exec(a);
    if (fut && SINONIMOS.some((g) => g.includes(fut[1]))) a = fut[1];
    const g = SINONIMOS.find((x) => x.includes(a));
    return g ? g[0] : a;
  }
  const mesmoAtivo = (a, b) => normAtivo(a) === normAtivo(b);

  /* --- Tempo ---------------------------------------------------------------
     A conta fala em UTC; o journal na hora local de quem regista. */
  const pad = (n) => String(n).padStart(2, '0');
  function local(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return { data: '', hora: '' };
    return {
      data: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      hora: `${pad(d.getHours())}:${pad(d.getMinutes())}`
    };
  }
  const instante = (t) => (t.data ? Date.parse(`${t.data}T${t.hora || '12:00'}:00`) : NaN);

  /* --- R da posição --------------------------------------------------------- */
  const sentido = (o) => (o.direcao === 'Compra' ? 1 : -1);

  /** O tamanho de 1R em preço: o stop inicial da conta, ou o do journal. */
  function umR(op, stopJournal) {
    const stop = op.slInicial || stopJournal;
    const d = stop ? Math.abs(op.precoEntrada - stop) : 0;
    return d > 0 ? d : null;
  }

  /** O resultado real em R (null se não houver stop em lado nenhum). */
  function rReal(op, stopJournal) {
    const d = umR(op, stopJournal);
    return d ? Math.round((op.precoSaida - op.precoEntrada) * sentido(op) / d * 100) / 100 : null;
  }

  /** 1R em dinheiro pela perda média das posições perdedoras — para as que não têm stop. */
  function rMonetario(ops) {
    const perdas = ops.filter((o) => o.lucro < 0).map((o) => -o.lucro);
    return perdas.length ? perdas.reduce((a, b) => a + b, 0) / perdas.length : null;
  }

  /** O stop foi afastado depois da entrada (contra a posição)? */
  function stopAfastado(op) {
    if (!op.slInicial || !op.slFinal) return false;
    const d = umR(op);
    return d && (op.slInicial - op.slFinal) * sentido(op) > d * 0.05;
  }

  /* --- Uma posição como operação do journal ------------------------------ */
  function paraTrade(op, rMon) {
    const ini = local(op.abertura), fim = local(op.fecho);
    let r = rReal(op), estimado = false;
    if (r == null && rMon) { r = Math.round(op.lucro / rMon * 100) / 100; estimado = true; }
    const tempo = (Date.parse(op.fecho) - Date.parse(op.abertura)) / 60000;
    return {
      data: ini.data, hora: ini.hora, ativo: String(op.ativo || '').toUpperCase(), direcao: op.direcao,
      contratos: op.volume, precoEntrada: op.precoEntrada, precoStop: op.slInicial || null, precoSaida: op.precoSaida,
      r, rEstimado: estimado, usd: op.lucro, tempo: tempo > 0 ? Math.round(tempo) : null,
      aberta: false, modelo: '', janela: '', condicao: '', checklist: [], emocao: '', emocaoSaida: '',
      plano: '', licao: '', fecho: fim, fechoUtc: op.fecho || null,
      importada: { plataforma: 'mt5', ticket: String(op.ticket) },
      conta: { ticket: String(op.ticket), conta: op.conta || '' }
    };
  }

  const ticketDe = (t) => (t.conta && t.conta.ticket) || (t.importada && t.importada.plataforma === 'mt5' && t.importada.ticket) || null;

  /* --- As diferenças de um par -------------------------------------------- */
  const f = (v, c) => (v == null ? '—' : Number(v).toLocaleString('pt-PT', { maximumFractionDigits: c == null ? 5 : c }));
  const fR = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('pt-PT', { maximumFractionDigits: 2 }) + 'R';

  function diferencas(t, op) {
    const out = [];
    const d = umR(op, t.precoStop);
    const real = rReal(op, t.precoStop);
    const fim = local(op.fecho);

    if (t.aberta) out.push({ campo: 'fecho', tom: 'aviso',
      texto: `Fechou na conta a ${fim.data} às ${fim.hora}, mas continua aberta no journal.` });

    if (t.precoEntrada && d) {
      const dif = (op.precoEntrada - t.precoEntrada) * sentido(op) / d;    // positivo = entrou pior
      if (Math.abs(dif) > LIMIAR_R / 1.5) out.push({ campo: 'entrada', tom: dif > 0.25 ? 'aviso' : 'info', valor: dif,
        texto: `Entrada registada a ${f(t.precoEntrada)}, executada a ${f(op.precoEntrada)} (${dif > 0 ? 'pior' : 'melhor'} ${f(Math.abs(dif), 2)}R).` });
    }

    if (t.precoStop && !op.slInicial) out.push({ campo: 'stop', tom: 'risco',
      texto: `No journal o stop está a ${f(t.precoStop)}, mas a posição abriu sem stop na conta.` });
    else if (t.precoStop && op.slInicial && d && Math.abs(t.precoStop - op.slInicial) / d > LIMIAR_R)
      out.push({ campo: 'stop', tom: 'aviso',
        texto: `Stop registado a ${f(t.precoStop)}; na conta abriu a ${f(op.slInicial)}.` });

    if (stopAfastado(op)) out.push({ campo: 'stop-movido', tom: 'risco',
      texto: `O stop foi afastado depois da entrada: abriu a ${f(op.slInicial)} e estava a ${f(op.slFinal)} no fecho.` });

    if (!t.aberta && t.r != null && real != null) {
      const dif = t.r - real;
      if ((t.r > 0) !== (real > 0) && Math.abs(dif) > LIMIAR_R && (t.r > 0 || real > 0)) out.push({ campo: 'resultado', tom: 'risco', valor: dif,
        texto: `No journal fechou em ${fR(t.r)}; na conta fechou em ${fR(real)}.` });
      else if (Math.abs(dif) > LIMIAR_R) out.push({ campo: 'resultado', tom: dif > 0.5 ? 'risco' : 'aviso', valor: dif,
        texto: `No journal fechou em ${fR(t.r)}; na conta fechou em ${fR(real)} (${dif > 0 ? 'o journal está ' + f(dif, 2) + 'R acima' : 'a conta está ' + f(-dif, 2) + 'R acima'}).` });
    } else if (!t.aberta && t.usd != null && op.lucro != null && (t.usd > 0) !== (op.lucro > 0) && Math.abs(t.usd - op.lucro) > 1) {
      out.push({ campo: 'resultado', tom: 'risco', texto: `No journal o resultado é ${f(t.usd, 2)}; na conta é ${f(op.lucro, 2)}.` });
    }

    if (t.contratos && op.volume && Math.abs(t.contratos - op.volume) > 1e-6) out.push({ campo: 'lote', tom: 'aviso',
      texto: `Lote: ${f(t.contratos, 2)} no journal, ${f(op.volume, 2)} na conta.` });
    return out;
  }

  /* --- O cruzamento -------------------------------------------------------- */
  /**
   * @param {object[]} trades  as operações do journal
   * @param {object[]} ops     as posições fechadas da conta
   * @param {object} [o]       { desde: 'AAAA-MM-DD' } — posições anteriores não contam
   *                           como "fora do journal" (por omissão, o primeiro dia do journal)
   */
  function conciliar(trades, ops, o) {
    trades = trades || []; ops = (ops || []).slice().sort((a, b) => a.fecho.localeCompare(b.fecho));
    const opcoes = o || {};
    const datas = trades.map((t) => t.data).filter(Boolean).sort();
    const desde = opcoes.desde || datas[0] || '';
    const porTicket = new Map(ops.map((x) => [String(x.ticket), x]));
    const usadas = new Set(), pares = [], livres = [];

    trades.forEach((t) => {
      const k = ticketDe(t);
      const op = k && porTicket.get(String(k));
      if (op && !usadas.has(op)) { usadas.add(op); pares.push({ trade: t, op, origem: 'ticket' }); }
      else if (!(t.importada && t.importada.plataforma !== 'mt5')) livres.push(t);
    });

    // As registadas à mão: os candidatos todos, e depois o mais próximo primeiro.
    const cand = [], grupos = new Map();
    ops.forEach((op) => {
      if (usadas.has(op)) return;
      const k = normAtivo(op.ativo) + '|' + op.direcao;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(op);
    });
    livres.forEach((t) => {
      const ti = instante(t);
      (grupos.get(normAtivo(t.ativo) + '|' + t.direcao) || []).forEach((op) => {
        const ta = Date.parse(op.abertura);
        let custo;
        if (t.hora) {
          const dm = Math.abs(ta - ti) / 60000;
          if (dm > (t.aberta ? JANELA_ABERTA_MIN : JANELA_MIN)) return;
          custo = dm;
        } else {
          if (local(op.abertura).data !== t.data) return;
          custo = JANELA_MIN;
        }
        const d = umR(op, t.precoStop);
        if (t.precoEntrada && d) custo += Math.abs(op.precoEntrada - t.precoEntrada) / d * 5;
        cand.push({ t, op, custo });
      });
    });
    cand.sort((a, b) => a.custo - b.custo);
    const ligadas = new Set();
    cand.forEach((c) => {
      if (usadas.has(c.op) || ligadas.has(c.t)) return;
      usadas.add(c.op); ligadas.add(c.t);
      pares.push({ trade: c.t, op: c.op, origem: 'hora' });
    });

    pares.forEach((p) => { p.diferencas = diferencas(p.trade, p.op); p.rReal = rReal(p.op, p.trade.precoStop); });

    const naJanela = ops.filter((x) => local(x.fecho).data >= desde);
    const soNaConta = naJanela.filter((x) => !usadas.has(x));
    const primeira = ops.length ? local(ops[0].abertura).data : null;
    const ultima = ops.length ? local(ops[ops.length - 1].fecho).data : null;
    const soNoJournal = livres.filter((t) => !ligadas.has(t) && !t.aberta && primeira && t.data >= primeira && t.data <= ultima);

    return { pares, soNaConta, soNoJournal, anteriores: ops.length - naJanela.length, desde, resumo: resumir(pares, soNaConta, soNoJournal, ops) };
  }

  /* --- Os números da conciliação ----------------------------------------- */
  function resumir(pares, soNaConta, soNoJournal, ops) {
    const nPares = pares.length;
    const naJanela = nPares + soNaConta.length;
    const semDif = pares.filter((p) => !p.diferencas.some((d) => d.tom !== 'info')).length;
    const comR = pares.filter((p) => p.trade.r != null && p.rReal != null && !p.trade.aberta);
    const rJournal = comR.reduce((a, p) => a + p.trade.r, 0);
    const rConta = comR.reduce((a, p) => a + p.rReal, 0);
    const rMon = rMonetario(ops);
    const rForaJournal = soNaConta.reduce((a, x) => a + (rReal(x) != null ? rReal(x) : rMon ? x.lucro / rMon : 0), 0);
    const semStop = ops.filter((x) => !x.slInicial).length;
    const stopMovido = ops.filter(stopAfastado).length;

    // Quanto do movimento a favor ficou no bolso, nas ganhadoras.
    const ganhas = ops.filter((x) => x.mfe > 0 && (x.precoSaida - x.precoEntrada) * sentido(x) > 0);
    const eficiencia = ganhas.length ? ganhas.reduce((a, x) => a + Math.min(1, (x.precoSaida - x.precoEntrada) * sentido(x) / x.mfe), 0) / ganhas.length * 100 : null;
    // Quanto as ganhadoras andaram contra antes de dar certo, em R.
    const comMae = ganhas.filter((x) => x.mae != null && umR(x));
    const maeGanhas = comMae.length ? comMae.reduce((a, x) => a + x.mae / umR(x), 0) / comMae.length : null;
    const deslize = pares.map((p) => (p.diferencas.find((d) => d.campo === 'entrada') || {}).valor || 0);

    const taxaRegisto = naJanela ? nPares / naJanela * 100 : null;
    const precisao = nPares ? semDif / nPares * 100 : null;
    return {
      posicoes: ops.length, naJanela, pares: nPares, comDiferencas: nPares - semDif,
      soNaConta: soNaConta.length, soNoJournal: soNoJournal.length,
      taxaRegisto, precisao,
      confianca: taxaRegisto == null ? null : Math.round(taxaRegisto * 0.6 + (precisao == null ? 0 : precisao) * 0.4),
      rJournal: Math.round(rJournal * 100) / 100, rConta: Math.round(rConta * 100) / 100,
      desvio: Math.round((rJournal - rConta) * 100) / 100, comparadas: comR.length,
      rForaJournal: Math.round(rForaJournal * 100) / 100,
      semStop, stopMovido, eficiencia, ganhasComMfe: ganhas.length, maeGanhas,
      deslizeMedio: deslize.length ? deslize.reduce((a, b) => a + b, 0) / deslize.length : 0,
      abertasNoJournal: pares.filter((p) => p.trade.aberta).length,
      lucroConta: Math.round(ops.reduce((a, x) => a + (x.lucro || 0), 0) * 100) / 100
    };
  }

  /* --- O que a conciliação ensina ------------------------------------------
     No mesmo formato das descobertas de core/insights.js, para a Análise as
     mostrar lado a lado. */
  function achados(c) {
    const s = c.resumo, out = [];
    const pct = (v) => Math.round(v) + '%';
    if (!s.posicoes) return out;

    if (s.soNaConta && s.taxaRegisto < 95) out.push({
      tom: s.taxaRegisto < 75 ? 'risco' : 'aviso', titulo: 'Há operações na conta que não estão no journal',
      texto: `${s.soNaConta} de ${s.naJanela} posições fechadas na conta não foram registadas (${pct(100 - s.taxaRegisto)}), com ${fR(s.rForaJournal)} no total. As operações que ficam fora do registo costumam ser as impulsivas, e a Análise não as consegue ver.`,
      sugestao: 'Regista cada operação no momento em que entras, mesmo as que não estavam no plano. Abre o journal e completa as que estão na lista "Só na conta".',
      amostra: s.naJanela
    });

    if (s.comparadas >= 5 && s.desvio > Math.max(1.5, s.comparadas * 0.02)) out.push({
      tom: s.desvio > 10 || s.desvio / s.comparadas > 0.2 ? 'risco' : 'aviso', titulo: 'O journal está mais otimista do que a conta',
      texto: `Nas ${s.comparadas} operações comparadas, o journal soma ${fR(s.rJournal)} e a conta ${fR(s.rConta)}: ${f(s.desvio, 2)}R a mais no papel.`,
      sugestao: 'Copia o preço de saída da plataforma em vez de o escrever de memória. Com a conta ligada, usa "Corrigir com a conta" nas operações marcadas.',
      amostra: s.comparadas
    });

    if (s.semStop) out.push({
      tom: s.semStop / s.posicoes > 0.1 ? 'risco' : 'aviso', titulo: 'Há posições abertas sem stop na conta',
      texto: `${s.semStop} de ${s.posicoes} posições (${pct(s.semStop / s.posicoes * 100)}) abriram sem stop na plataforma. Um stop "mental" não protege a conta de uma notícia ou de uma falha de ligação.`,
      sugestao: 'Coloca o stop na própria ordem, antes de a enviar. Se o stop não cabe no risco do dia, a operação não se faz.',
      amostra: s.posicoes
    });

    if (s.stopMovido) out.push({
      tom: 'risco', titulo: 'O stop é afastado depois de entrar',
      texto: `Em ${s.stopMovido} posições o stop estava mais longe no fecho do que na abertura. É a forma mais rápida de transformar uma perda de 1R numa de 2R.`,
      sugestao: 'Depois de entrar, o stop só se mexe a teu favor. Se tens vontade de o afastar, a análise estava errada: aceita o stop.',
      amostra: s.posicoes
    });

    if (s.eficiencia != null && s.ganhasComMfe >= 8 && s.eficiencia < 45) out.push({
      tom: 'aviso', titulo: 'As saídas deixam grande parte do movimento',
      texto: `Nas ${s.ganhasComMfe} ganhadoras, ficaste em média com ${pct(s.eficiencia)} do movimento máximo a favor que o preço chegou a dar.`,
      sugestao: 'Define o alvo antes de entrar e deixa uma parte da posição correr até ele. Compara no journal as saídas antecipadas com onde o preço chegou.',
      amostra: s.ganhasComMfe
    });

    if (s.maeGanhas != null && s.ganhasComMfe >= 8 && s.maeGanhas > 0.75) out.push({
      tom: 'aviso', titulo: 'As ganhadoras quase tocam no stop',
      texto: `Antes de dar certo, as tuas ganhadoras andaram em média ${f(s.maeGanhas, 2)}R contra. O ponto de entrada está cedo demais.`,
      sugestao: 'Espera pela confirmação descrita no modelo antes de entrar: a mesma ideia com uma entrada mais tardia arrisca menos.',
      amostra: s.ganhasComMfe
    });

    if (s.pares >= 5 && s.deslizeMedio > 0.12) out.push({
      tom: 'aviso', titulo: 'A entrada real é pior do que a planeada',
      texto: `Em média, a execução ficou ${f(s.deslizeMedio, 2)}R pior do que o preço registado no journal.`,
      sugestao: 'Usa ordens limite em vez de ordens a mercado, e evita entrar nos segundos a seguir a uma notícia.',
      amostra: s.pares
    });

    if (s.soNoJournal >= 3) out.push({
      tom: 'aviso', titulo: 'Há operações no journal que a conta não tem',
      texto: `${s.soNoJournal} operações registadas no período da conta não aparecem nela. Ou foram feitas noutra conta, ou a data, a hora ou o ativo estão errados no registo.`,
      sugestao: 'Confirma a hora e o ativo dessas operações. Se foram noutra conta (ou em simulação), escreve isso nas notas para a Análise as ler bem.',
      amostra: s.soNoJournal
    });

    if (s.abertasNoJournal) out.push({
      tom: 'aviso', titulo: 'Operações fechadas na conta continuam abertas no journal',
      texto: `${s.abertasNoJournal} operação(ões) já fecharam na conta mas não têm fecho no journal.`,
      sugestao: 'Fecha-as no journal e escreve a lição enquanto ainda te lembras do que aconteceu.',
      amostra: s.abertasNoJournal
    });

    if (s.pares >= 5 && s.taxaRegisto >= 95 && s.precisao >= 90) out.push({
      tom: 'ok', titulo: 'O journal bate certo com a conta',
      texto: `${pct(s.taxaRegisto)} das posições estão registadas e ${pct(s.precisao)} delas sem diferenças. As conclusões da Análise assentam em dados verdadeiros.`,
      sugestao: 'Mantém o hábito de registar ao entrar: é isto que torna a Análise digna de confiança.',
      amostra: s.pares
    });
    return out;
  }

  /**
   * O journal com os números da conta: cada operação emparelhada passa a ter
   * a entrada, a saída, o lote e o resultado reais; as que só existem na conta
   * entram também. O resto do registo (modelo, plano, emoção) fica como está.
   */
  function verificadas(trades, c, ops) {
    const rMon = rMonetario(ops || c.pares.map((p) => p.op).concat(c.soNaConta));
    const porTrade = new Map(c.pares.map((p) => [p.trade, p]));
    const lista = trades.map((t) => {
      const p = porTrade.get(t);
      if (!p || t.aberta) return t;
      const real = p.rReal != null ? p.rReal : rMon ? Math.round(p.op.lucro / rMon * 100) / 100 : t.r;
      return Object.assign({}, t, {
        precoEntrada: p.op.precoEntrada, precoSaida: p.op.precoSaida, contratos: p.op.volume,
        r: real, usd: p.op.lucro, verificada: true, contaNum: String(p.op.conta || ''), fechoUtc: p.op.fecho || t.fechoUtc || null
      });
    });
    c.soNaConta.forEach((op) => lista.push(Object.assign(paraTrade(op, rMon), { soNaConta: true, verificada: true })));
    return lista.sort((a, b) => (b.data + (b.hora || '')).localeCompare(a.data + (a.hora || '')));
  }

  /** Os números da conta copiados para a operação do journal. */
  function corrigir(t, op) {
    const r = rReal(op, t.precoStop);
    return Object.assign(t, {
      precoEntrada: op.precoEntrada, precoSaida: op.precoSaida, contratos: op.volume,
      precoStop: t.precoStop || op.slInicial || null, usd: op.lucro,
      r: r != null ? r : t.r, rEstimado: r == null ? t.rEstimado : false,
      aberta: false, planeada: false, conta: { ticket: String(op.ticket), conta: op.conta || '' }, fechoUtc: op.fecho || null,
      /* A hora certa da entrada é a da conta (o plano pode ter sido escrito antes). */
      data: local(op.abertura).data || t.data, hora: local(op.abertura).hora || t.hora,
      tempo: t.tempo != null ? t.tempo : Math.max(0, Math.round((Date.parse(op.fecho) - Date.parse(op.abertura)) / 60000)) || null
    });
  }

  /** Uma operação em que o aluno ainda não escreveu nada. */
  const vazia = (t) => !t.modelo && !t.motivo && !t.licao && !t.emocao && !t.emocaoSaida && !t.plano
    && !Object.values(t.fases || {}).some((l) => l && l.length) && !t.imagem && !(t.checklist && t.checklist.length);

  /**
   * Cópias da mesma posição (mesma conta e ticket) no journal. Fica a que tem
   * trabalho do aluno; entre iguais, a de id fixo (cx_…) e depois a de id mais
   * baixo, para todos os aparelhos escolherem a mesma. Só se devolvem cópias
   * vazias: uma com trabalho escrito nunca sai.
   */
  function repetidas(trades) {
    const grupos = new Map();
    (trades || []).forEach((t) => {
      const tk = ticketDe(t);
      if (!tk || t.aberta) return;
      const k = `${(t.conta && t.conta.conta) || ''}|${tk}`;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(t);
    });
    const tirar = [];
    grupos.forEach((g) => {
      if (g.length < 2) return;
      const ordem = g.slice().sort((a, b) => (vazia(a) - vazia(b))
        || ((String(b.id).startsWith('cx_')) - (String(a.id).startsWith('cx_')))
        || String(a.id).localeCompare(String(b.id)));
      ordem.slice(1).forEach((t) => { if (vazia(t)) tirar.push(t); });
    });
    return tirar;
  }

  /**
   * Passa para `manter` o trabalho escrito em `tirar` (modelo, notas, emoções,
   * checklist, capturas) que `manter` ainda não tem. Nada do que `manter` já
   * tem é substituído; as capturas das duas juntam-se.
   */
  function juntarTrabalho(manter, tirar) {
    ['modelo', 'motivo', 'licao', 'emocao', 'emocaoSaida', 'plano', 'janela', 'condicao', 'riscoPct', 'precoStop', 'precoAlvo']
      .forEach((k) => { if ((manter[k] == null || manter[k] === '') && tirar[k] != null && tirar[k] !== '') manter[k] = tirar[k]; });
    if (!(manter.checklist && manter.checklist.some(Boolean)) && tirar.checklist && tirar.checklist.length) manter.checklist = tirar.checklist.slice();
    /* As capturas de uma operação: as das fases e a imagem antiga, se houver. */
    const capturas = (t) => {
      const f = {};
      Object.entries(t.fases || {}).forEach(([k, l]) => { if (l && l.length) f[k] = l.slice(); });
      if (t.imagem && !Object.values(f).some((l) => l.includes(t.imagem))) f.Entrada = (f.Entrada || []).concat(t.imagem);
      return Object.keys(f).length ? f : null;
    };
    const daOutra = capturas(tirar);
    if (daOutra) {
      const fases = capturas(manter) || {};
      Object.keys(daOutra).forEach((f) => {
        fases[f] = [...new Set((fases[f] || []).concat(daOutra[f] || []))];
      });
      manter.fases = fases;
      delete manter.imagem;
    }
    return manter;
  }

  /**
   * Operações que a conta meteu no journal em duplicado: a posição entrou
   * sozinha (com ticket, sem nada escrito pelo aluno) e a mesma operação já
   * estava registada à mão. Devolve [{ manual, auto, op }]; quem chama junta-as.
   */
  function duplicadas(trades, ops) {
    const porTicket = new Map((ops || []).map((x) => [String(x.ticket), x]));
    const autos = trades.filter((t) => ticketDe(t) && porTicket.has(String(ticketDe(t))) && vazia(t));
    const manuais = trades.filter((t) => !ticketDe(t) && !t.importada);
    const cand = [];
    autos.forEach((a) => {
      const op = porTicket.get(String(ticketDe(a))), ta = Date.parse(op.abertura);
      manuais.forEach((m) => {
        if (m.direcao !== op.direcao || !mesmoAtivo(m.ativo, op.ativo)) return;
        if (m.contaId && a.contaId && m.contaId !== a.contaId) return;
        const dm = m.hora ? Math.abs(ta - instante(m)) / 60000 : (local(op.abertura).data === m.data ? JANELA_MIN : Infinity);
        if (dm <= (m.aberta ? JANELA_ABERTA_MIN : JANELA_MIN)) cand.push({ manual: m, auto: a, op, custo: dm });
      });
    });
    cand.sort((x, y) => x.custo - y.custo);
    const usados = new Set();
    return cand.filter((c) => {
      if (usados.has(c.manual) || usados.has(c.auto)) return false;
      usados.add(c.manual); usados.add(c.auto);
      return true;
    });
  }

  KA.conciliar = { conciliar, achados, verificadas, corrigir, duplicadas, repetidas, juntarTrabalho, ticketDe, paraTrade, normAtivo, mesmoAtivo, rReal, local, stopAfastado, rMonetario };
})(window.KA = window.KA || {});
