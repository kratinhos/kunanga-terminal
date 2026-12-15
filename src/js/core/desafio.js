/* ==========================================================================
   DESAFIO — avaliações e contas financiadas de mesas proprietárias.

   Uma conta de avaliação ou financiada tem regras (conta.desafio):

     fases[]           { nome, alvoPct, diasMin }  — a financiada tem alvoPct null
     faseAtual         índice da fase em curso
     inicio            data em que a fase começou (as operações contam daqui)
     tamanho           saldo inicial da conta
     unidade           'pct' | 'dinheiro' — como o trader prefere ver e escrever os valores
     perdaDiariaPct    limite de perda num dia, em % (null = a mesa não tem limite diário)
     baseDiaria        'inicial' | 'ontem' — sobre que saldo se mede a perda diária
     perdaMaxPct       limite de perda total, em %
     drawdown          'estatico'    linha fixa no saldo inicial menos o limite
                       'fimdodia'    sobe com o melhor saldo de fecho do dia
                       'intradiario' sobe com o melhor saldo durante o dia
     paraNoInicial     num drawdown móvel, a linha deixa de subir quando chega ao saldo inicial
     maxContratos      contratos (ou lotes) por operação; null = sem limite
     consistenciaPct   na avaliação, o melhor dia não pode passar desta % do lucro
     consistenciaFinPct o mesmo, na conta financiada, para pedir saque
     -- saques (conta financiada) --
     divisaoPct        a parte do lucro que fica para o trader
     cicloDias         dias entre saques (1 = diário; 0 = a pedido)
     diasLucroMin      dias vencedores exigidos desde o último saque
     lucroMinDia       valor mínimo de um dia para contar como vencedor
     saqueMin          valor mínimo de um saque
     saqueMax          valor máximo de um saque (null = sem limite)
     almofada          lucro que tem de ficar na conta, acima do saldo inicial
     saques[]          { data, valor, recebidoEm, recebido } — pedido, e o que chegou
     -- custos --
     custoInicial      taxa de ativação ou preço único
     custoMensal       mensalidade da avaliação (0 se for preço único)
     compradaEm        data em que a conta foi comprada

   As regras mudam de mesa para mesa e de ano para ano: os modelos abaixo
   só preenchem o formulário com valores típicos. O trader confirma os
   números com a sua mesa.

   O cálculo usa o resultado em dinheiro de cada operação fechada (trade.usd),
   dia a dia. Não vê a flutuação das posições abertas: as mesas que medem a
   perda em tempo real (intradiário, ou pelo capital) podem fechar a conta
   antes do que isto mostra.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;

  const BASE = {
    baseDiaria: 'ontem', paraNoInicial: true, maxContratos: null, consistenciaPct: null, consistenciaFinPct: null,
    divisaoPct: 80, cicloDias: 14, diasLucroMin: 0, lucroMinDia: 0, saqueMin: 0, saqueMax: null, almofada: 0,
    custoInicial: 0, custoMensal: 0, fechoDia: 'local'
  };
  const fasesAval = (alvo, dias) => [{ nome: 'Avaliação', alvoPct: alvo, diasMin: dias }, { nome: 'Financiada', alvoPct: null, diasMin: 0 }];

  /* Valores típicos de 2026, tirados de comparadores públicos de mesas. Nenhum
     é a regra exata de uma mesa: servem para começar e editar. */
  const MODELOS = [
    { id: 'duas', nome: 'Forex · avaliação em 2 fases', regras: Object.assign({}, BASE, {
      fases: [{ nome: 'Fase 1', alvoPct: 10, diasMin: 4 }, { nome: 'Fase 2', alvoPct: 5, diasMin: 4 }, { nome: 'Financiada', alvoPct: null, diasMin: 0 }],
      perdaDiariaPct: 5, perdaMaxPct: 10, drawdown: 'estatico', divisaoPct: 80, cicloDias: 14 }) },
    { id: 'uma', nome: 'Forex · avaliação em 1 fase', regras: Object.assign({}, BASE, {
      fases: fasesAval(10, 3), perdaDiariaPct: 3, perdaMaxPct: 6, drawdown: 'fimdodia', consistenciaPct: 50,
      divisaoPct: 80, cicloDias: 14 }) },
    { id: 'futuros-fimdodia', nome: 'Futuros · drawdown de fim do dia', regras: Object.assign({}, BASE, {
      tamanhoSugerido: 50000, unidade: 'dinheiro',
      fases: fasesAval(6, 2), perdaDiariaPct: null, perdaMaxPct: 4, drawdown: 'fimdodia', maxContratos: 5,
      consistenciaPct: 50, consistenciaFinPct: 40, divisaoPct: 90, cicloDias: 7, diasLucroMin: 5, lucroMinDia: 150,
      saqueMin: 250, custoMensal: 100, fechoDia: 'ny17' }) },
    { id: 'futuros-intradiario', nome: 'Futuros · drawdown intradiário, saque diário', regras: Object.assign({}, BASE, {
      tamanhoSugerido: 50000, unidade: 'dinheiro',
      fases: fasesAval(6, 1), perdaDiariaPct: null, perdaMaxPct: 4, drawdown: 'intradiario', maxContratos: 5,
      consistenciaPct: 30, divisaoPct: 80, cicloDias: 1, saqueMin: 250, custoMensal: 130, fechoDia: 'ny17' }) },
    { id: 'instantanea', nome: 'Financiamento instantâneo (sem avaliação)', regras: Object.assign({}, BASE, {
      fases: [{ nome: 'Financiada', alvoPct: null, diasMin: 0 }],
      perdaDiariaPct: 3, perdaMaxPct: 6, drawdown: 'fimdodia', consistenciaFinPct: 20, divisaoPct: 70, cicloDias: 14 }) },
    { id: 'financiada', nome: 'Já financiada (passei a avaliação)', regras: Object.assign({}, BASE, {
      fases: [{ nome: 'Financiada', alvoPct: null, diasMin: 0 }],
      perdaDiariaPct: 5, perdaMaxPct: 10, drawdown: 'estatico', divisaoPct: 80, cicloDias: 14 }) }
  ];

  /* Quando acaba o dia de trading. Cada mesa reinicia a perda diária a uma
     hora sua; nos futuros da CME o dia fecha entre as 17:00 e as 18:00 de
     Nova Iorque, com o mercado parado, e qualquer hora nesse intervalo dá o
     mesmo dia. O trader escolhe a da sua mesa. */
  const FECHOS = {
    local: 'À meia-noite deste aparelho',
    ny17: 'Às 17:00 de Nova Iorque (futuros)',
    praga: 'À meia-noite da Europa Central',
    utc: 'À meia-noite UTC'
  };
  const noFuso = (ms, tz) => {
    const p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(ms)).forEach((x) => { p[x.type] = x.value; });
    return `${p.year}-${p.month}-${p.day}`;
  };
  /** O dia de trading (AAAA-MM-DD) de um instante em UTC, segundo a regra da mesa. */
  function diaDeTrading(iso, regra) {
    const ms = typeof iso === 'number' ? iso : Date.parse(iso);
    if (isNaN(ms)) return '';
    if (regra === 'ny17') return noFuso(ms + 7 * 3600e3, 'America/New_York');   // 17:00 passa a ser a meia-noite do dia seguinte
    if (regra === 'praga') return noFuso(ms, 'Europe/Prague');
    if (regra === 'utc') return new Date(ms).toISOString().slice(0, 10);
    return u.iso(new Date(ms));
  }

  const DRAWDOWNS = {
    estatico: 'Fixa (não se mexe)',
    fimdodia: 'Móvel no fim do dia',
    intradiario: 'Móvel durante o dia (intradiário)'
  };

  const somaDias = (iso, n) => {
    const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const n0 = (v) => Math.round(v).toLocaleString('pt-PT', { useGrouping: 'always' });
  const diasEntre = (a, b) => Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 86400000);
  const num = (v) => (v == null || v === '' || !isFinite(Number(v)) ? null : Number(v));

  /** Uma configuração nova a partir de um modelo. */
  function novo(modeloId, tamanho, inicio) {
    const m = MODELOS.find((x) => x.id === modeloId) || MODELOS[0];
    const r = JSON.parse(JSON.stringify(m.regras));
    const T = Number(tamanho) || r.tamanhoSugerido || 100000;
    delete r.tamanhoSugerido;
    return Object.assign({ unidade: 'pct' }, r, {
      modelo: m.id, tamanho: T, inicio: inicio || u.hoje(), compradaEm: inicio || u.hoje(), faseAtual: 0, saques: []
    });
  }

  const eFinanciada = (d) => !!d && d.fases[d.faseAtual] && d.fases[d.faseAtual].alvoPct == null;
  const movel = (d) => d.drawdown === 'fimdodia' || d.drawdown === 'intradiario' || d.drawdown === 'movel';

  /**
   * O estado da conta, dia a dia, a partir das operações fechadas dela.
   * @returns {object} tudo o que o painel de progresso mostra
   */
  /**
   * O resultado em dinheiro de uma operação: o que foi escrito, ou o R vezes o
   * risco (o da operação, ou o habitual da conta) sobre o tamanho da conta.
   * null quando não há maneira de o saber.
   */
  function dinheiro(t, d) {
    if (t.usd != null && t.usd !== '' && isFinite(t.usd)) return { valor: Number(t.usd), estimado: false };
    const risco = num(t.riscoPct) || num(d && d.riscoPct), T = Number(d && d.tamanho) || 0;
    if (typeof t.r !== 'number' || !isFinite(t.r) || !risco || !T) return null;
    return { valor: t.r * risco / 100 * T, estimado: true };
  }

  /**
   * Desde quando contam as operações da fase. Na primeira fase, sem data
   * escolhida pelo trader, contam desde a primeira operação da conta: quem
   * junta as regras a uma conta que já ia a meio não a vê voltar a zero.
   * Depois de passar de fase, ou com a data escrita à mão, vale d.inicio.
   */
  function inicioEfetivo(d, trades) {
    if (d.faseAtual > 0 || d.inicioFixo) return d.inicio;
    const primeira = (trades || []).filter((t) => !t.aberta && t.data).map((t) => t.data).sort()[0];
    return primeira && primeira < d.inicio ? primeira : d.inicio;
  }

  function calcular(d, trades, hoje) {
    /* O resultado de uma posição conta no dia em que fechou, à hora em que a
       mesa muda de dia. Sem a hora de fecho da conta, fica a data do journal. */
    const regra = FECHOS[d.fechoDia] ? d.fechoDia : 'local';
    trades = (trades || []).map((t) => (t.fechoUtc && !t.aberta ? Object.assign({}, t, { data: diaDeTrading(t.fechoUtc, regra) || t.data }) : t));
    hoje = hoje || diaDeTrading(Date.now(), regra);
    const fase = d.fases[d.faseAtual] || d.fases[0];
    const financiada = fase.alvoPct == null;
    const T = Number(d.tamanho) || 0;
    const saques = (d.saques || []).slice().sort((a, b) => a.data.localeCompare(b.data));
    const ultimoSaque = saques.length ? saques[saques.length - 1].data : null;
    const perdaDiariaPct = num(d.perdaDiariaPct);

    const inicio = inicioEfetivo(d, trades);
    const daConta = (trades || []).filter((t) => !t.aberta && t.data && t.data >= inicio);
    /* Quem regista só em R também vê a conta andar: sem o valor em dinheiro, o
       resultado sai do R vezes o risco (o da operação, ou o habitual da conta)
       sobre o tamanho da conta. Fica contado à parte, por ser uma estimativa. */
    let estimadas = 0;
    const validas = [];
    daConta.forEach((t) => {
      const v = dinheiro(t, d);
      if (v == null) return;
      if (v.estimado) estimadas++;
      validas.push(v.estimado ? Object.assign({}, t, { usd: v.valor }) : t);
    });
    const semDinheiro = daConta.length - validas.length;
    const acimaContratos = num(d.maxContratos) ? daConta.filter((t) => Number(t.contratos) > d.maxContratos).length : 0;

    // Resultado por dia e o saldo no fecho de cada dia (os saques saem do saldo).
    const porDia = new Map();
    validas.forEach((t) => porDia.set(t.data, (porDia.get(t.data) || 0) + Number(t.usd)));
    const dias = [...porDia.keys()].sort();
    let saldo = T, pico = T, violacao = null;
    const piso = (p) => {
      if (!movel(d)) return T * (1 - d.perdaMaxPct / 100);
      const linha = p - T * d.perdaMaxPct / 100;
      return d.paraNoInicial !== false ? Math.min(linha, T) : linha;
    };
    let pisoAtual = piso(T);
    const historico = [];
    let si = 0;
    dias.forEach((dia) => {
      /* Um saque baixa o saldo, mas não é uma perda: o pico de onde se mede a
         perda máxima móvel desce o mesmo, para o saque não parecer uma violação. */
      while (si < saques.length && saques[si].data <= dia) {
        const v = Number(saques[si++].valor) || 0;
        saldo -= v; pico = Math.max(T, pico - v); pisoAtual = piso(pico);
      }
      const abertura = saldo;
      const pl = porDia.get(dia);
      if (perdaDiariaPct) {
        const limiteDia = (d.baseDiaria === 'inicial' ? T : abertura) * perdaDiariaPct / 100;
        if (!violacao && pl < 0 && -pl > limiteDia + 1e-9) violacao = { regra: 'diaria', dia, valor: -pl, limite: limiteDia };
      }
      saldo += pl;
      if (!violacao && saldo < pisoAtual - 1e-9) violacao = { regra: 'maxima', dia, valor: saldo, limite: pisoAtual };
      pico = Math.max(pico, saldo);
      pisoAtual = piso(pico);
      historico.push({ dia, pl, saldo, piso: pisoAtual });
    });
    while (si < saques.length) saldo -= Number(saques[si++].valor) || 0;

    // Hoje
    const plHoje = porDia.get(hoje) || 0;
    const fechoOntem = historico.filter((h) => h.dia < hoje).map((h) => h.saldo).pop();
    const baseHoje = d.baseDiaria === 'inicial' ? T : (fechoOntem != null ? fechoOntem : T);
    const limiteHoje = perdaDiariaPct ? baseHoje * perdaDiariaPct / 100 : null;
    const diariaUsada = Math.max(0, -plHoje);

    // Lucro da fase (avaliação) ou desde o último saque (financiada)
    const desde = financiada && ultimoSaque ? ultimoSaque : inicio;
    const diasCiclo = dias.filter((x) => (financiada && ultimoSaque ? x > ultimoSaque : true));
    const lucroCiclo = diasCiclo.reduce((a, x) => a + porDia.get(x), 0);
    const lucroFase = dias.reduce((a, x) => a + porDia.get(x), 0);
    const melhorDia = diasCiclo.reduce((m, x) => Math.max(m, porDia.get(x)), 0);
    const lucroRef = financiada ? lucroCiclo : lucroFase;
    const regraCons = num(financiada ? d.consistenciaFinPct : d.consistenciaPct);
    const consistencia = regraCons && lucroRef > 0
      ? { pct: melhorDia / lucroRef * 100, limite: regraCons, ok: melhorDia / lucroRef * 100 <= regraCons,
          falta: Math.max(0, melhorDia / (regraCons / 100) - lucroRef) }
      : null;

    const out = {
      fase, financiada, tamanho: T, saldo, lucroFase, plHoje, inicio,
      perdaDiaria: limiteHoje ? { usada: diariaUsada, limite: limiteHoje, resta: Math.max(0, limiteHoje - diariaUsada), pct: diariaUsada / limiteHoje * 100 } : null,
      perdaMaxima: { piso: pisoAtual, distancia: saldo - pisoAtual, limite: T * d.perdaMaxPct / 100,
        pct: Math.max(0, Math.min(100, (1 - (saldo - pisoAtual) / (T * d.perdaMaxPct / 100)) * 100)), movel: movel(d), tipo: d.drawdown },
      diasOperados: dias.length, diasCiclo: diasCiclo.length, consistencia, violacao, semDinheiro, estimadas, acimaContratos, historico
    };

    if (!financiada) {
      const alvo = T * fase.alvoPct / 100;
      const falta = Math.max(0, alvo - lucroFase);
      const diasOk = dias.length >= (fase.diasMin || 0);
      const consOk = !consistencia || consistencia.ok;
      out.alvo = { valor: alvo, falta, pct: alvo ? Math.max(0, Math.min(100, lucroFase / alvo * 100)) : 0 };
      out.diasMin = fase.diasMin || 0;
      out.cumprida = !violacao && falta <= 0 && diasOk && consOk;
      out.proxima = d.fases[d.faseAtual + 1] || null;
      out.pendentes = [
        falta > 0 && `faltam ${n0(falta)} de lucro`,
        !diasOk && `faltam ${out.diasMin - dias.length} dia(s) de operação`,
        !consOk && `o melhor dia vale ${u.fmt(consistencia.pct, 0)}% do lucro (máximo ${consistencia.limite}%)`
      ].filter(Boolean);
    } else {
      const ciclo = Number(d.cicloDias) || 0;
      const proximaData = ciclo ? somaDias(desde, ciclo) : hoje;
      const minDia = Number(d.lucroMinDia) || 0;
      const diasVencedores = diasCiclo.filter((x) => porDia.get(x) > 0 && porDia.get(x) >= minDia).length;
      // O que se pode levantar: o saldo acima do inicial e da almofada, até ao máximo por saque.
      const disponivel = Math.max(0, saldo - T - (Number(d.almofada) || 0));
      const sacavel = num(d.saqueMax) ? Math.min(disponivel, d.saqueMax) : disponivel;
      const requisitos = [];
      if (ciclo > 1) requisitos.push({ nome: `Ciclo de ${ciclo} dias`, ok: hoje >= proximaData, detalhe: hoje >= proximaData ? 'cumprido' : `a ${u.dataCurta(proximaData)}` });
      requisitos.push({ nome: d.almofada ? `Saldo acima de ${n0(T + Number(d.almofada))} (almofada)` : 'Lucro acima do saldo inicial',
        ok: disponivel > 0, detalhe: n0(disponivel) });
      if (d.saqueMin) requisitos.push({ nome: `Saque mínimo de ${n0(d.saqueMin)}`, ok: sacavel >= d.saqueMin, detalhe: n0(sacavel) });
      if (d.diasLucroMin) requisitos.push({ nome: `${d.diasLucroMin} dias vencedores${minDia ? ` de ${n0(minDia)} ou mais` : ''}`,
        ok: diasVencedores >= d.diasLucroMin, detalhe: `${diasVencedores} de ${d.diasLucroMin}` });
      if (consistencia) requisitos.push({ nome: `Melhor dia até ${consistencia.limite}% do lucro`, ok: consistencia.ok, detalhe: `${u.fmt(consistencia.pct, 0)}%` });
      const recebidos = saques.filter((s) => s.recebidoEm);
      out.saque = {
        frequencia: ciclo === 0 ? 'a pedido' : ciclo === 1 ? 'diário' : `a cada ${ciclo} dias`,
        proximaData, diasFaltam: ciclo > 1 ? Math.max(0, diasEntre(hoje, proximaData)) : 0, lucro: lucroCiclo,
        disponivel, sacavel, teu: sacavel * (Number(d.divisaoPct) || 0) / 100, divisaoPct: d.divisaoPct,
        requisitos, elegivel: !violacao && requisitos.every((r) => r.ok), ultimo: ultimoSaque,
        total: saques.reduce((a, s) => a + (Number(s.valor) || 0), 0),
        recebido: recebidos.reduce((a, s) => a + (Number(s.recebido) || 0), 0),
        porReceber: saques.filter((s) => !s.recebidoEm).length,
        diasAteReceber: recebidos.length ? recebidos.reduce((a, s) => a + Math.max(0, diasEntre(s.data, s.recebidoEm)), 0) / recebidos.length : null
      };
    }

    // Custos da conta contra o que já chegou ao bolso.
    const meses = d.custoMensal && d.compradaEm
      ? Math.max(1, Math.ceil(diasEntre(d.compradaEm, d.financiadaEm || hoje) / 30)) : 0;
    const custos = (Number(d.custoInicial) || 0) + (Number(d.custoMensal) || 0) * meses;
    const recebidoTotal = saques.reduce((a, s) => a + (Number(s.recebido) || 0), 0);
    out.custos = custos ? { total: custos, meses, recebido: recebidoTotal, liquido: recebidoTotal - custos } : null;

    out.estado = violacao ? 'violada' : out.cumprida ? 'cumprida' : out.saque && out.saque.elegivel ? 'saque' : 'em-curso';
    return out;
  }

  /** Passa à fase seguinte: o saldo volta ao inicial e a contagem recomeça hoje. */
  function avancar(d, hoje) {
    if (d.faseAtual >= d.fases.length - 1) return d;
    d.faseAtual += 1;
    d.inicio = hoje || u.hoje();
    d.saques = [];
    if (eFinanciada(d)) d.financiadaEm = d.inicio;
    return d;
  }

  KA.desafio = { MODELOS, DRAWDOWNS, FECHOS, novo, calcular, avancar, eFinanciada, dinheiro, inicioEfetivo, diaDeTrading };
})(window.KA = window.KA || {});
