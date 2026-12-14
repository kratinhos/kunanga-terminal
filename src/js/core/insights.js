/* ==========================================================================
   INSIGHTS — o motor de análise do estudante.

   Como funciona: cada regra olha para um recorte das operações, exige uma
   amostra mínima e devolve uma descoberta com uma sugestão acionável. Sem
   amostra suficiente, a regra cala-se em vez de inventar uma conclusão —
   é essa a diferença entre analisar e adivinhar.

   Nada aqui usa serviços externos: tudo sai dos dados que o estudante
   registou. Cada descoberta declara o tamanho da amostra em que se baseia.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const st = KA.state;

  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const MIN = 5;            // amostra mínima por grupo comparado
  const negativas = new Set(KA.EMOCOES.filter(([, n]) => n).map(([nome]) => nome));
  const saidaNegativa = new Set(KA.EMOCOES_SAIDA.filter(([, n]) => n).map(([nome]) => nome));

  const media = (arr) => u.media(arr, (t) => t.r || 0);

  /** Compara dois grupos e devolve a diferença em R por operação. */
  function comparar(a, b) { return media(a) - media(b); }

  /* ======================= INDICADORES =======================
     Os números que um trader profissional olha antes de qualquer conclusão.
     Tudo em R — múltiplos do risco — para que contas, ativos e tamanhos
     diferentes se possam comparar. As operações são lidas por ordem de data
     e hora, porque o drawdown e as sequências dependem da ordem. */
  function cronologica(t) {
    return [...t].sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
  }

  const FAIXAS = [
    { nome: '≤ −2R',    dentro: (r) => r <= -2 },
    /* −1R é um stop cumprido: fica com as perdas normais. Só passa para a
       faixa de cima o que vai além de −1,1R, como em `alemDoStop`. */
    { nome: '−2 a −1R', dentro: (r) => r > -2 && r < -1.1 },
    { nome: '−1 a 0R',  dentro: (r) => r >= -1.1 && r < 0 },
    { nome: '0 a 1R',   dentro: (r) => r >= 0 && r < 1 },
    { nome: '1 a 2R',   dentro: (r) => r >= 1 && r < 2 },
    { nome: '2 a 3R',   dentro: (r) => r >= 2 && r < 3 },
    { nome: '≥ 3R',     dentro: (r) => r >= 3 }
  ];

  function indicadores(lista) {
    const t = cronologica((lista || []).filter((x) => !x.aberta && x.r != null));
    const rs = t.map((x) => +x.r || 0);
    const n = rs.length;
    const ganhos = rs.filter((r) => r > 0), perdas = rs.filter((r) => r < 0);
    const bruto = u.soma(ganhos, (r) => r), perdido = Math.abs(u.soma(perdas, (r) => r));
    const med = n ? u.soma(rs, (r) => r) / n : 0;
    const desvio = n > 1 ? Math.sqrt(u.soma(rs, (r) => (r - med) ** 2) / (n - 1)) : 0;

    // Curva de capital em R: o pico, o maior recuo desde um pico e o atual.
    let acc = 0, pico = 0, maxDD = 0;
    rs.forEach((r) => { acc += r; pico = Math.max(pico, acc); maxDD = Math.max(maxDD, pico - acc); });
    const ddAtual = pico - acc;

    // Sequências seguidas de ganhos e de perdas.
    let seqG = 0, seqP = 0, maxG = 0, maxP = 0;
    rs.forEach((r) => {
      if (r > 0) { seqG++; seqP = 0; } else if (r < 0) { seqP++; seqG = 0; } else { seqG = 0; seqP = 0; }
      maxG = Math.max(maxG, seqG); maxP = Math.max(maxP, seqP);
    });

    const ganhoMedio = ganhos.length ? bruto / ganhos.length : 0;
    const perdaMedia = perdas.length ? -perdido / perdas.length : 0;
    const winRate = n ? ganhos.length / n * 100 : 0;
    /* Taxa de acerto mínima para empatar com este payoff: abaixo dela, o
       modelo perde dinheiro mesmo com todas as regras cumpridas. */
    const payoff = perdaMedia ? ganhoMedio / Math.abs(perdaMedia) : null;
    const breakEven = payoff ? 100 / (1 + payoff) : null;

    /* SQN (Van Tharp): expectativa dividida pelo desvio, vezes a raiz da
       amostra (limitada a 100, para uma amostra grande não inflacionar a
       nota). Mede se a vantagem se distingue do ruído. */
    const sqn = n >= 2 && desvio ? Math.sqrt(Math.min(n, 100)) * med / desvio : null;

    // Perdas maiores do que o risco planeado: stop alargado ou ignorado.
    const alemDoStop = perdas.filter((r) => r < -1.1).length;

    return {
      n, winRate, expectativa: med, desvio, rTotal: acc,
      fatorLucro: perdido ? bruto / perdido : null,
      ganhoMedio, perdaMedia, payoff, breakEven,
      maxDD, ddAtual, maxSeqGanhos: maxG, maxSeqPerdas: maxP,
      sqn, alemDoStop,
      maiorGanho: n ? Math.max(...rs) : 0, maiorPerda: n ? Math.min(...rs) : 0,
      faixas: FAIXAS.map((f, i) => ({ nome: f.nome, negativa: i < 3, n: rs.filter(f.dentro).length })),
      serie: rs
    };
  }


  /* ======================= ESTATÍSTICAS AVANÇADAS =======================
     O que as plataformas de verificação de contas mostram (desvio padrão,
     Sharpe, Z-score, AHPR/GHPR, risco de ruína, recortes por hora, dia,
     duração e ativo), calculado sobre o journal do aluno. Tudo em R, e em
     dinheiro só onde a operação traz o valor. */

  /** Função de distribuição da normal padrão (Abramowitz & Stegun 7.1.26). */
  function normalCdf(z) {
    const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
      * Math.exp(-(z * z) / 2);
    return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
  }

  /**
   * Z-score do teste de sequências (runs test). Negativo: os ganhos tendem a
   * seguir-se a ganhos e as perdas a perdas. Positivo: alternam. A
   * probabilidade é a confiança de que essa dependência não é acaso.
   */
  function zScore(rs) {
    const s = rs.filter((r) => r !== 0).map((r) => r > 0);
    const N = s.length, W = s.filter(Boolean).length, L = N - W;
    if (N < 10 || !W || !L) return null;
    let R = 1;
    for (let i = 1; i < N; i++) if (s[i] !== s[i - 1]) R++;
    const X = 2 * W * L;
    const den = Math.sqrt(X * (X - N) / (N - 1));
    if (!den) return null;
    const z = (N * (R - 0.5) - X) / den;
    return { z, probabilidade: (2 * normalCdf(Math.abs(z)) - 1) * 100, sequencias: R };
  }

  /** Gerador pseudoaleatório com semente — o mesmo journal dá sempre o mesmo número. */
  function gerador(semente) {
    let a = semente >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Risco de ruína por simulação: reamostra os resultados reais do aluno,
   * com o risco por operação que ele usa, e conta quantas vezes a conta
   * chega a cada nível de perda antes de 200 operações. Não assume que os
   * resultados seguem uma curva bonita — usa os que existem.
   */
  function riscoDeRuina(rs, riscoPct, opcoes) {
    const o = Object.assign({ simulacoes: 2000, operacoes: 200, niveis: [10, 20, 30, 40, 50] }, opcoes);
    if (rs.length < 10 || !(riscoPct > 0)) return null;
    const aleatorio = gerador(rs.length * 7919 + Math.round(u.soma(rs, (r) => r) * 1000));
    const atingiu = o.niveis.map(() => 0);
    for (let s = 0; s < o.simulacoes; s++) {
      let conta = 1, pico = 1, pior = 0;
      for (let i = 0; i < o.operacoes; i++) {
        const r = rs[Math.floor(aleatorio() * rs.length)];
        conta *= 1 + r * riscoPct / 100;
        if (conta <= 0) { pior = 1; break; }
        pico = Math.max(pico, conta);
        pior = Math.max(pior, 1 - conta / pico);
      }
      o.niveis.forEach((nv, k) => { if (pior * 100 >= nv - 1e-9) atingiu[k]++; });
    }
    return {
      riscoPct, simulacoes: o.simulacoes, operacoes: o.operacoes,
      niveis: o.niveis.map((nv, k) => ({ perda: nv, prob: atingiu[k] / o.simulacoes * 100 }))
    };
  }

  /** Agrupa e resume: operações, acerto, R médio e total por grupo. */
  function porGrupo(t, chave, ordem) {
    const g = u.agrupar(t.filter((x) => chave(x) != null), chave);
    const linhas = Object.entries(g).map(([nome, v]) => ({
      nome, n: v.length,
      winRate: v.filter((x) => (x.r || 0) > 0).length / v.length * 100,
      mediaR: media(v), rTotal: u.soma(v, (x) => x.r || 0)
    }));
    return ordem ? linhas.sort((a, b) => ordem.indexOf(a.nome) - ordem.indexOf(b.nome))
                 : linhas.sort((a, b) => b.n - a.n);
  }

  const DURACOES = [
    ['Até 15 min', 0, 15], ['15–30 min', 15, 30], ['30–60 min', 30, 60],
    ['1–2 h', 60, 120], ['2–4 h', 120, 240], ['Mais de 4 h', 240, Infinity]
  ];

  function avancadas(lista) {
    const t = cronologica((lista || []).filter((x) => !x.aberta && x.r != null));
    const ind = indicadores(t);
    const rs = ind.serie;
    const lado = (d) => {
      const v = t.filter((x) => x.direcao === d);
      return { n: v.length, ganhas: v.filter((x) => (x.r || 0) > 0).length };
    };
    const comUsd = t.filter((x) => typeof x.usd === 'number' && isFinite(x.usd));
    const extremo = (lst, f, maior) => lst.reduce((m, x) => (!m || (maior ? f(x) > f(m) : f(x) < f(m)) ? x : m), null);
    const melhor = extremo(t, (x) => x.r, true), pior = extremo(t, (x) => x.r, false);
    const melhorUsd = extremo(comUsd, (x) => x.usd, true), piorUsd = extremo(comUsd, (x) => x.usd, false);

    // Retorno de cada operação em % da conta, onde o risco foi registado.
    const comRisco = t.filter((x) => x.riscoPct > 0);
    const ret = comRisco.map((x) => x.r * x.riscoPct / 100);
    const ahpr = ret.length ? u.soma(ret, (x) => x) / ret.length * 100 : null;
    const prod = ret.reduce((p, x) => p * (1 + x), 1);
    const ghpr = ret.length && prod > 0 ? (Math.pow(prod, 1 / ret.length) - 1) * 100 : null;
    const riscoMedio = comRisco.length ? u.media(comRisco, (x) => x.riscoPct) : null;

    const comTempo = t.filter((x) => x.tempo > 0);
    const tempoDe = (f) => { const v = comTempo.filter(f); return v.length ? u.media(v, (x) => x.tempo) : null; };

    const w = ind.winRate / 100;
    const kelly = ind.payoff ? (w - (1 - w) / ind.payoff) * 100 : null;

    return {
      ind,
      compras: lado('Compra'), vendas: lado('Venda'),
      melhor, pior, melhorUsd, piorUsd,
      sharpe: ind.desvio ? ind.expectativa / ind.desvio : null,
      /* Como o Sharpe, mas só a variação das perdas pesa: ganhos grandes não castigam o modelo. */
      sortino: (() => { const neg = rs.length ? Math.sqrt(u.soma(rs, (r) => Math.min(0, r) ** 2) / rs.length) : 0; return neg ? ind.expectativa / neg : null; })(),
      z: zScore(rs),
      fatorRecuperacao: ind.maxDD ? ind.rTotal / ind.maxDD : null,
      kelly,
      usd: comUsd.length ? {
        n: comUsd.length, total: u.soma(comUsd, (x) => x.usd),
        expectativa: u.media(comUsd, (x) => x.usd),
        ganhoMedio: (() => { const g = comUsd.filter((x) => x.usd > 0); return g.length ? u.media(g, (x) => x.usd) : 0; })(),
        perdaMedia: (() => { const p = comUsd.filter((x) => x.usd < 0); return p.length ? u.media(p, (x) => x.usd) : 0; })()
      } : null,
      ahpr, ghpr, riscoMedio,
      duracao: {
        media: tempoDe(() => true), ganhas: tempoDe((x) => x.r > 0), perdidas: tempoDe((x) => x.r < 0),
        faixas: DURACOES.map(([nome, de, ate]) => {
          const v = comTempo.filter((x) => x.tempo >= de && x.tempo < ate);
          return { nome, n: v.length, winRate: v.length ? v.filter((x) => x.r > 0).length / v.length * 100 : 0,
                   mediaR: media(v), rTotal: u.soma(v, (x) => x.r || 0) };
        }).filter((f) => f.n)
      },
      porHora: porGrupo(t, (x) => (x.hora ? x.hora.slice(0, 2) + 'h' : null))
        .sort((a, b) => a.nome.localeCompare(b.nome)),
      porDia: porGrupo(t, (x) => DIAS[new Date(x.data + 'T12:00:00').getDay()],
        ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']),
      porAtivo: porGrupo(t, (x) => x.ativo || null),
      porMes: Object.entries(u.agrupar(t, (x) => (x.data || '').slice(0, 7)))
        .filter(([mes]) => mes.length === 7)
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([mes, v]) => {
          const usd = v.filter((x) => typeof x.usd === 'number' && isFinite(x.usd));
          let acc = 0, pico = 0, dd = 0;
          v.forEach((x) => { acc += x.r || 0; pico = Math.max(pico, acc); dd = Math.max(dd, pico - acc); });
          return { mes, n: v.length, winRate: v.filter((x) => (x.r || 0) > 0).length / v.length * 100,
                   rTotal: acc, usd: usd.length ? u.soma(usd, (x) => x.usd) : null, maxDD: dd };
        }),
      ruina: riscoDeRuina(rs, riscoMedio || 1)
    };
  }

  /** Leitura do SQN em palavras, com as fronteiras usadas por Van Tharp. */
  function leituraSqn(v) {
    if (v == null) return 'sem amostra';
    if (v < 0) return 'negativa';
    if (v < 1.6) return 'fraca';
    if (v < 2) return 'razoável';
    if (v < 3) return 'boa';
    return 'excelente';
  }

  /* ======================= REGRAS ======================= */
  const REGRAS = [];
  const regra = (fn) => REGRAS.push(fn);

  /* --- 1. Disciplina declarada ----------------------------------------- */
  regra((t) => {
    const comChecklist = t.filter((x) => (x.checklist || []).length);
    if (comChecklist.length < MIN) return null;
    const d = st.desempenho(comChecklist).disciplina;
    if (d >= 88) return {
      tom: 'ok', titulo: 'Processo cumprido',
      texto: `Cumpres em média ${u.fmt(d, 0)}% dos critérios da checklist antes de entrar.`,
      sugestao: 'Mantém a checklist como está e resiste à tentação de a encurtar quando estiveres com pressa.',
      amostra: comChecklist.length
    };
    return {
      tom: d < 65 ? 'risco' : 'aviso', titulo: 'Checklist a ser saltada',
      texto: `Só ${u.fmt(d, 0)}% dos critérios ficam cumpridos, em média, nas operações que registas.`,
      sugestao: 'Antes da próxima sessão, escolhe os três critérios que mais falhas e recusa qualquer entrada que não os cumpra.',
      amostra: comChecklist.length
    };
  });

  /* --- 2. Custo de violar o plano --------------------------------------- */
  regra((t) => {
    const viol = t.filter((x) => x.plano && x.plano !== 'seguido');
    const limpas = t.filter((x) => x.plano === 'seguido');
    if (viol.length < 3 || limpas.length < MIN) return null;
    const dif = comparar(limpas, viol);
    return {
      // Quatro desvios num ano são um aviso, não uma emergência: "corrigir já" pede amostra.
      tom: dif > 0.2 && viol.length >= MIN ? 'risco' : 'aviso',
      titulo: 'O que custa desviar do plano',
      texto: `As ${viol.length} operações fora do plano deram ${u.R(media(viol))} por operação; as restantes deram ${u.R(media(limpas))}.`,
      sugestao: dif > 0
        ? `Cada desvio custa-te cerca de ${u.fmt(dif, 2)}R. Marca no journal o momento em que decides desviar: é nesse momento que a decisão se pode travar.`
        : 'Curiosamente as operações fora do plano saíram melhor. Isso costuma ser sorte da amostra, não uma regra nova: continua a testar antes de mudar o plano.',
      amostra: t.length
    };
  });

  /* --- 3. Melhor e pior modelo ------------------------------------------ */
  regra((t) => {
    const g = u.agrupar(t.filter((x) => x.modelo), (x) => x.modelo);
    const cs = Object.entries(g).filter(([, v]) => v.length >= MIN)
      .map(([nome, v]) => ({ nome, r: media(v), n: v.length }))
      .sort((a, b) => b.r - a.r);
    if (cs.length < 2) return null;
    const bom = cs[0], mau = cs[cs.length - 1];
    return {
      tom: mau.r < 0 ? 'aviso' : 'ok', titulo: 'Onde o teu dinheiro é feito',
      texto: `"${bom.nome}" dá ${u.R(bom.r)} por operação em ${bom.n} entradas. "${mau.nome}" dá ${u.R(mau.r)} em ${mau.n}.`,
      sugestao: mau.r < 0
        ? `Suspende "${mau.nome}" no journal e leva-o para backtesting até teres 30 repetições. Concentra as entradas reais em "${bom.nome}".`
        : `Os dois dão lucro. Se tiveres de escolher um, dá mais entradas a "${bom.nome}".`,
      amostra: bom.n + mau.n
    };
  });

  /* --- 4. Direção preferida --------------------------------------------- */
  regra((t) => {
    const c = t.filter((x) => x.direcao === 'Compra'), v = t.filter((x) => x.direcao === 'Venda');
    if (c.length < MIN || v.length < MIN) return null;
    const dif = Math.abs(comparar(c, v));
    if (dif < 0.3) return null;
    const melhor = media(c) > media(v) ? 'compras' : 'vendas';
    const pior = melhor === 'compras' ? 'vendas' : 'compras';
    return {
      tom: 'aviso', titulo: 'Um lado do mercado corre-te melhor',
      texto: `Compras: ${u.R(media(c))} por operação (${c.length}). Vendas: ${u.R(media(v))} (${v.length}).`,
      sugestao: `A diferença é de ${u.fmt(dif, 2)}R. Antes de cortar as ${pior}, testa-as em backtesting: pode ser o mercado do período e não a tua leitura. Se o padrão se repetir, exige uma confluência a mais para operar ${pior}.`,
      amostra: c.length + v.length
    };
  });

  /* --- 5. Janela do dia -------------------------------------------------- */
  regra((t) => {
    const g = u.agrupar(t.filter((x) => x.janela), (x) => x.janela);
    const cs = Object.entries(g).filter(([, v]) => v.length >= MIN)
      .map(([nome, v]) => ({ nome, r: media(v), n: v.length })).sort((a, b) => b.r - a.r);
    if (cs.length < 2) return null;
    const mau = cs[cs.length - 1];
    if (mau.r >= 0) return {
      tom: 'ok', titulo: 'Todas as janelas positivas',
      texto: `A melhor é ${cs[0].nome}, com ${u.R(cs[0].r)} por operação.`,
      sugestao: `Se quiseres reduzir tempo de ecrã sem perder resultado, concentra-te em ${cs[0].nome}.`,
      amostra: t.length
    };
    return {
      tom: 'aviso', titulo: 'Uma janela está a drenar resultado',
      texto: `${mau.nome}: ${u.R(mau.r)} por operação em ${mau.n} entradas. ${cs[0].nome}: ${u.R(cs[0].r)}.`,
      sugestao: `Experimenta duas semanas sem operar ${mau.nome} e compara. Cortar horas más costuma valer mais do que acrescentar horas boas.`,
      amostra: cs[0].n + mau.n
    };
  });

  /* --- 6. Dia da semana -------------------------------------------------- */
  regra((t) => {
    const g = u.agrupar(t, (x) => DIAS[new Date(x.data).getDay()]);
    const cs = Object.entries(g).filter(([, v]) => v.length >= 4)
      .map(([nome, v]) => ({ nome, r: media(v), n: v.length })).sort((a, b) => b.r - a.r);
    if (cs.length < 3) return null;
    const mau = cs[cs.length - 1];
    if (mau.r > -0.15) return null;
    return {
      tom: 'aviso', titulo: `${mau.nome} é o teu dia fraco`,
      texto: `${mau.nome}: ${u.R(mau.r)} por operação em ${mau.n} entradas. ${cs[0].nome}: ${u.R(cs[0].r)}.`,
      sugestao: `Repara no que muda à ${mau.nome.toLowerCase()}: sono, agenda, notícias. Se não encontrares causa, usa esse dia só para backtesting durante um mês.`,
      amostra: t.length
    };
  });

  /* --- 7. Emoção à entrada ----------------------------------------------- */
  regra((t) => {
    const comEmo = t.filter((x) => x.emocao);
    if (comEmo.length < MIN + 3) return null;
    const negs = comEmo.filter((x) => negativas.has(x.emocao));
    const pos = comEmo.filter((x) => !negativas.has(x.emocao));
    if (negs.length < 3 || pos.length < 3) return null;
    const dif = comparar(pos, negs);
    const top = u.melhorGrupo(negs, (x) => x.emocao, (itens) => itens.length);
    // "Não se degrada" só é elogio se as entradas desconfortáveis não perderem dinheiro.
    if (dif <= 0.3 && media(negs) < 0) return null;
    return {
      tom: dif > 0.3 ? 'risco' : 'ok', titulo: 'O estado com que entras',
      texto: `Entradas em estado desconfortável: ${u.R(media(negs))} (${negs.length}). Entradas em estado estável: ${u.R(media(pos))} (${pos.length}).`,
      sugestao: dif > 0.3
        ? `O estado mais frequente nessas entradas é "${top ? top.chave : '—'}". Cria uma regra dura: quando o marcares antes de entrar, a operação não acontece.`
        : 'A tua execução não se degrada com o desconforto. Continua a marcar o estado, porque é assim que isto se vê.',
      amostra: comEmo.length
    };
  });

  /* --- 8. Operar a seguir a uma perda ------------------------------------ */
  regra((t) => {
    const ordenadas = [...t].sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
    const depois = [], resto = [];
    ordenadas.forEach((x, i) => {
      const ant = ordenadas[i - 1];
      const mesmoDia = ant && ant.data === x.data && (ant.r || 0) < 0;
      (mesmoDia ? depois : resto).push(x);
    });
    if (depois.length < 4 || resto.length < MIN) return null;
    const dif = comparar(resto, depois);

    /* Perseguir perdas não aparece só no R: aparece no tamanho. Quem dobra o
       risco para recuperar pode render o mesmo em R e perder o dobro em
       dinheiro. Antes de dizer "não persegues perdas", olha-se para isso. */
    const risco = (l) => { const c = l.filter((x) => x.riscoPct > 0); return c.length >= 3 ? u.media(c, (x) => x.riscoPct) : null; };
    const rDepois = risco(depois), rResto = risco(resto);
    if (dif < 0.25 && rDepois && rResto && rDepois > rResto * 1.2) return {
      tom: 'risco', titulo: 'Depois de perder, arriscas mais',
      texto: `A seguir a uma perda no mesmo dia arriscas ${u.fmt(rDepois, 2)}% da conta por operação; nas outras, ${u.fmt(rResto, 2)}%. Foram ${depois.length} entradas assim.`,
      sugestao: 'É a forma mais rápida de transformar um dia mau numa semana má: a perda seguinte custa mais do que a primeira. O risco fica fixo o dia inteiro, e à segunda perda seguida o dia acaba.',
      amostra: t.length
    };
    if (dif < 0.25 && media(depois) >= 0) return {
      tom: 'ok', titulo: 'Não persegues perdas',
      texto: `As ${depois.length} entradas feitas logo a seguir a uma perda no mesmo dia rendem ${u.R(media(depois))}, em linha com as restantes.`,
      sugestao: 'É um dos sinais mais fiáveis de maturidade. Mantém o limite diário que já usas.',
      amostra: t.length
    };
    if (dif < 0.25) return null;
    const escala = rDepois && rResto && rDepois > rResto * 1.2;
    return {
      // Ainda a ganhar depois de uma perda, sem subir o risco: vale vigiar, não é urgente.
      tom: escala || media(depois) < 0 ? 'risco' : 'aviso',
      titulo: escala ? 'Depois de perder, arriscas mais e rendes menos' : 'A operação a seguir à perda',
      texto: `Depois de uma perda no mesmo dia rendes ${u.R(media(depois))} (${depois.length} entradas). Nas outras, ${u.R(media(resto))}.` +
        (escala ? ` E arriscas ${u.fmt(rDepois, 2)}% da conta nessas entradas, contra ${u.fmt(rResto, 2)}% nas outras.` : ''),
      sugestao: `Custa-te ${u.fmt(dif, 2)}R por entrada${escala ? ', e com mais dinheiro em jogo' : ''}. Impõe uma pausa obrigatória de 15 minutos depois de qualquer perda, mantém o risco fixo o dia inteiro e fecha o dia à segunda perda seguida.`,
      amostra: t.length
    };
  });

  /* --- 9. Volume de operações por dia ------------------------------------ */
  regra((t) => {
    const porDia = u.agrupar(t, (x) => x.data);
    const chaves = Object.keys(porDia);
    if (chaves.length < 8) return null;
    const limite = 3;
    const muitos = chaves.filter((k) => porDia[k].length > limite).flatMap((k) => porDia[k]);
    const poucos = chaves.filter((k) => porDia[k].length <= limite).flatMap((k) => porDia[k]);
    if (muitos.length < MIN || poucos.length < MIN) return null;
    const dif = comparar(poucos, muitos);
    if (dif < 0.25) return null;
    return {
      tom: 'aviso', titulo: 'Dias com demasiadas entradas',
      texto: `Nos dias com mais de ${limite} operações rendes ${u.R(media(muitos))} por entrada; nos dias mais calmos, ${u.R(media(poucos))}.`,
      sugestao: `Fixa um teto de ${limite} operações por dia durante duas semanas. Se o mercado exigir a quarta, ela vai para o backtesting, não para a conta.`,
      amostra: t.length
    };
  });

  /* --- 10. Confiança declarada ------------------------------------------- */
  regra((t) => {
    const com = t.filter((x) => x.confianca);
    if (com.length < MIN + 3) return null;
    const alta = com.filter((x) => x.confianca >= 8), baixa = com.filter((x) => x.confianca <= 5);
    if (alta.length < 3 || baixa.length < 3) return null;
    const dif = comparar(alta, baixa);
    return {
      tom: dif > 0 ? 'ok' : 'aviso', titulo: 'A tua confiança é calibrada?',
      texto: `Confiança alta: ${u.R(media(alta))} (${alta.length}). Confiança baixa: ${u.R(media(baixa))} (${baixa.length}).`,
      sugestao: dif > 0
        ? 'A tua leitura de qualidade funciona. Podes usá-la para filtrar: quando a confiança for baixa, deixa passar.'
        : 'As entradas em que te sentes mais seguro não rendem mais. Costuma ser sinal de que a confiança vem do último resultado, não do gráfico. Escreve o motivo da confiança antes de entrar.',
      amostra: com.length
    };
  });

  /* --- 10b. Entrada calma, saída assustada -------------------------------
     Não é indisciplina: o plano estava certo e a checklist foi cumprida. É o
     nervo que não aguentou o tempo em posição. Por isso a regra só olha para
     operacões entradas em estado estável — misturá-las com as outras dava a
     conclusão errada, que é "opera menos ansioso". */
  regra((t) => {
    /* Só os ganhos. Comparar todas as saídas era uma tautologia: quem perde
       sai frustrado, por isso "as saídas frustradas rendem menos" aparecia a
       toda a gente. A pergunta útil é outra — entre as operações que
       ganharam, as que saíram com o nervo à flor da pele ganharam menos? É
       aí que se vê quem corta o ganho antes do alvo. */
    const com = t.filter((x) => x.emocao && x.emocaoSaida && !negativas.has(x.emocao) && (x.r || 0) > 0);
    if (com.length < MIN + 3) return null;
    const inquieto = com.filter((x) => saidaNegativa.has(x.emocaoSaida));
    const tranquilo = com.filter((x) => !saidaNegativa.has(x.emocaoSaida));
    if (inquieto.length < 3 || tranquilo.length < 3) return null;

    const dif = comparar(tranquilo, inquieto);
    if (dif < 0.4) return null;

    /* Sair mal de uma entrada calma tem duas causas possíveis, e o tempo em
       posição separa-as: cortar cedo deixa a operação mais curta. */
    const tempo = (lista) => u.media(lista.filter((x) => x.tempo), (x) => x.tempo);
    const curto = tempo(inquieto) && tempo(tranquilo) && tempo(inquieto) < tempo(tranquilo) * 0.8;

    return {
      tom: 'aviso', titulo: 'Os nervos cortam-te os ganhos',
      texto: `Em ${inquieto.length} operações ganhas, entradas com calma, saíste arrependido ou ansioso. Essas ganharam ${u.R(media(inquieto))} em média. As ganhas com saída tranquila deram ${u.R(media(tranquilo))}.`,
      sugestao: curto
        ? `Duram em média ${u.fmt(tempo(inquieto), 0)} minutos contra ${u.fmt(tempo(tranquilo), 0)} das outras: estás a cortar o ganho antes do alvo. Escreve o alvo no plano antes de entrar e não olhes para o ecrã até lá chegar.`
        : 'A entrada não é o problema: a gestão é. Define a regra de saída ao mesmo tempo que defines a entrada, e escreve-a no campo do motivo.',
      amostra: com.length
    };
  });

  /* --- 10c. A confiança a puxar o risco -----------------------------------
     A pergunta não é se a confiança acerta — isso é a regra 10. É se a
     confiança muda o tamanho da aposta sem o dizer a ninguém. */
  regra((t) => {
    const com = t.filter((x) => x.confianca && x.riscoPct);
    if (com.length < MIN + 3) return null;
    const alta = com.filter((x) => x.confianca >= 8);
    const resto = com.filter((x) => x.confianca < 8);
    if (alta.length < 3 || resto.length < 3) return null;

    const rAlta = u.media(alta, (x) => x.riscoPct);
    const rResto = u.media(resto, (x) => x.riscoPct);
    if (rAlta <= rResto * 1.2) return null;          // não há escalada

    const dif = comparar(resto, alta);
    return {
      tom: dif > 0 ? 'risco' : 'aviso', titulo: 'A confiança está a mexer no tamanho',
      texto: `Quando te sentes muito confiante arriscas ${u.fmt(rAlta, 2)}% da conta; nas outras, ${u.fmt(rResto, 2)}%. Essas entradas rendem ${u.R(media(alta))} contra ${u.R(media(resto))}.`,
      sugestao: dif > 0
        ? `Arriscas mais precisamente onde rendes menos: ${u.fmt(dif, 2)}R a menos por entrada. Fixa o risco antes da sessão e não o deixes depender de como te sentes nesse momento.`
        : 'Por agora está a correr bem, mas o risco variar com o humor é o que transforma uma má semana num rombo. Fixa a percentagem e deixa a confiança decidir só se entras ou não.',
      amostra: com.length
    };
  });

  /* --- 10d. Emoção × modelo ------------------------------------------------
     O único cruzamento. Cruzar emoção com modelo, conta, ativo e risco partia
     uma amostra pequena em células de duas ou três operações — tabelas com ar
     de ciência e conteúdo de ruído. Aqui exige-se MIN de cada lado. */
  regra((t) => {
    const com = t.filter((x) => x.emocao && x.modelo);
    if (com.length < MIN * 3) return null;

    const porModelo = u.agrupar(com, (x) => x.modelo);
    let achado = null;
    for (const nome in porModelo) {
      const grupo = porModelo[nome];
      const estavel = grupo.filter((x) => !negativas.has(x.emocao));
      const instavel = grupo.filter((x) => negativas.has(x.emocao));
      if (estavel.length < MIN || instavel.length < MIN) continue;
      const dif = comparar(estavel, instavel);
      if (!achado || dif > achado.dif) achado = { nome, estavel, instavel, dif };
    }
    if (!achado || achado.dif < 0.4) return null;

    return {
      tom: 'aviso', titulo: `${achado.nome} depende do teu estado`,
      texto: `Em estado estável este modelo rende ${u.R(media(achado.estavel))} (${achado.estavel.length} entradas). Em estado desconfortável, ${u.R(media(achado.instavel))} (${achado.instavel.length}).`,
      sugestao: `A diferença é de ${u.fmt(achado.dif, 2)}R por entrada, e a causa está em quem executa o modelo, não no modelo. Acrescenta o estado à condição de entrada deste modelo, como já fazes com a janela.`,
      amostra: com.length
    };
  });

  /* --- 10e. Registo diferido ----------------------------------------------
     Uma nota sobre a fiabilidade do resto. Se a maioria das operações for
     registada já depois de fechada, todas as conclusões sobre estado emocional
     valem menos — e o terminal deve dizer isso em vez de fingir que não. */
  regra((t) => {
    if (t.length < MIN * 2) return null;
    const diferidas = t.filter((x) => x.emDiferido).length;
    const pct = diferidas / t.length * 100;
    if (pct < 60) return null;
    return {
      tom: 'aviso', titulo: 'Registas quase tudo depois de fechar',
      texto: `${u.fmt(pct, 0)}% das tuas operações foram registadas de uma assentada, já com o resultado à vista.`,
      sugestao: 'O que escreves sobre o teu estado passa a descrever o resultado em vez da decisão, e as descobertas sobre emoção desta página perdem valor. Grava a entrada quando entras, mesmo que leve dez segundos.',
      amostra: t.length
    };
  });

  /* --- 11. Assimetria entre ganho e perda -------------------------------- */
  regra((t) => {
    if (t.length < MIN + 5) return null;
    const d = st.desempenho(t);
    const payoff = d.perdaMedia ? Math.abs(d.ganhoMedio / d.perdaMedia) : 0;
    if (payoff >= 1.6) return {
      tom: 'ok', titulo: 'Ganhos maiores do que perdas',
      texto: `Ganho médio ${u.R(d.ganhoMedio)}, perda média ${u.R(d.perdaMedia)}. Rácio de ${u.fmt(payoff, 2)} para 1, com ${u.fmt(d.winRate, 0)}% de acerto.`,
      sugestao: 'É esta assimetria que sustenta o resultado, não a taxa de acerto. Não a estragues a fechar cedo por conforto.',
      amostra: t.length
    };
    return {
      tom: 'aviso', titulo: 'Ganhos pequenos, perdas grandes',
      texto: `Ganho médio ${u.R(d.ganhoMedio)} contra perda média ${u.R(d.perdaMedia)}, um rácio de ${u.fmt(payoff, 2)} para 1.`,
      sugestao: 'Escolhe um alvo mínimo em R e não fecha antes dele sem uma razão escrita. Fechar cedo é a forma mais comum de transformar um bom modelo num resultado nulo.',
      amostra: t.length
    };
  });

  /* --- 12. Qualidade do registo ------------------------------------------ */
  regra((t) => {
    if (t.length < 3) return null;
    const comFases = t.filter((x) => st.imagensDe(x).length >= 2).length;
    const comRevisao = t.filter((x) => (x.licao || '').trim()).length;
    const pctF = comFases / t.length * 100, pctR = comRevisao / t.length * 100;
    if (pctF >= 70 && pctR >= 70) return {
      tom: 'ok', titulo: 'Journal completo',
      texto: `${u.fmt(pctF, 0)}% das operações têm registo visual e ${u.fmt(pctR, 0)}% têm o campo de melhoria preenchido.`,
      sugestao: 'Daqui a três meses este arquivo vale mais do que qualquer curso. Mantém-no.',
      amostra: t.length
    };
    return {
      tom: 'aviso', titulo: 'Registo incompleto',
      texto: `Só ${u.fmt(pctF, 0)}% das operações têm imagens e ${u.fmt(pctR, 0)}% dizem o que vais melhorar.`,
      sugestao: 'Uma operação sem gráfico não se pode rever. Fotografa pelo menos a análise e o resultado, mesmo nas operações que correram bem.',
      amostra: t.length
    };
  });

  /* --- 13. Modelos ainda por validar ------------------------------------- */
  regra((t) => {
    const emTeste = st.db.modelos.filter((m) => m.estado === 'Em teste').map((m) => m.nome);
    if (!emTeste.length) return null;
    const usados = t.filter((x) => emTeste.includes(x.modelo));
    if (usados.length < 3) return null;
    return {
      tom: 'aviso', titulo: 'Modelos em teste a serem operados',
      texto: `${usados.length} operações usaram modelos que ainda marcaste como "Em teste": ${emTeste.slice(0, 3).join(', ')}.`,
      sugestao: 'Ou levas o modelo a 30 sessões de backtesting e passas a "Validado", ou reduzes o tamanho para metade enquanto ele estiver em teste.',
      amostra: usados.length
    };
  });


  /* --- 14. Perdas maiores do que o risco ---------------------------------
     A regra mais simples e a que mais conta: se o stop é 1R, nenhuma perda
     passa de 1R. Uma perda de 2R apaga dois ganhos inteiros. */
  regra((t) => {
    const ind = indicadores(t);
    if (ind.n < MIN) return null;
    if (!ind.alemDoStop) return ind.n >= MIN * 2 ? {
      tom: 'ok', titulo: 'O stop é respeitado',
      texto: `Nenhuma das ${ind.n} operações perdeu mais do que o risco planeado. A maior perda foi ${u.R(ind.maiorPerda)}.`,
      sugestao: 'É a base de tudo o resto. Continua a pôr o stop antes de entrar e a nunca o afastar.',
      amostra: ind.n
    } : null;
    const pct = ind.alemDoStop / ind.n * 100;
    return {
      tom: ind.alemDoStop >= 2 || ind.maiorPerda <= -2 ? 'risco' : 'aviso',
      titulo: 'Perdas maiores do que o risco',
      texto: `${ind.alemDoStop} ${ind.alemDoStop === 1 ? 'operação' : 'operações'} (${u.fmt(pct, 0)}%) perderam mais de 1R. A maior perda foi ${u.R(ind.maiorPerda)}.`,
      sugestao: 'Ou o stop foi afastado, ou não estava no mercado. Coloca a ordem de stop no momento da entrada e regista no journal qualquer mexida. Uma perda acima de 1R viola o plano, mesmo que a entrada estivesse certa.',
      amostra: ind.n
    };
  });

  /* --- 15. Drawdown atual ------------------------------------------------- */
  regra((t) => {
    const ind = indicadores(t);
    if (ind.n < MIN * 2 || ind.ddAtual < 3) return null;
    const grave = ind.ddAtual >= 6 || ind.ddAtual >= ind.maxDD * 0.9;
    return {
      tom: grave ? 'risco' : 'aviso', titulo: 'Estás em drawdown',
      texto: `A curva está ${u.fmt(ind.ddAtual, 1)}R abaixo do último pico. O maior recuo até hoje foi de ${u.fmt(ind.maxDD, 1)}R.`,
      sugestao: grave
        ? 'Corta o risco para metade até recuperares metade do recuo, e revê as últimas dez operações com o mentor antes de voltar ao tamanho normal.'
        : 'Não aumentes o tamanho para recuperar. Mantém o risco fixo e volta à checklist completa até a curva fazer um novo pico.',
      amostra: ind.n
    };
  });

  /* --- 16. Vantagem estatística (SQN) -------------------------------------
     A expectativa positiva diz que ganhaste; o SQN diz se isso se distingue
     do acaso, tendo em conta quanto os resultados variam. */
  regra((t) => {
    const ind = indicadores(t);
    if (ind.n < 20 || ind.sqn == null) return null;
    if (ind.expectativa <= 0) return {
      tom: 'risco', titulo: 'Ainda não há vantagem',
      texto: `Expectativa de ${u.R(ind.expectativa)} por operação em ${ind.n} operações, com fator de lucro ${ind.fatorLucro == null ? '—' : u.fmt(ind.fatorLucro, 2)}.`,
      sugestao: 'Volta ao backtesting com um só modelo até ele mostrar expectativa positiva em pelo menos 30 repetições. Operar sem vantagem só treina a perder com disciplina.',
      amostra: ind.n
    };
    if (ind.sqn < 1.6) return {
      tom: 'aviso', titulo: 'A vantagem ainda se confunde com o acaso',
      texto: `Expectativa positiva (${u.R(ind.expectativa)}), mas o SQN é ${u.fmt(ind.sqn, 2)}: os resultados variam muito para a amostra que tens.`,
      sugestao: 'Não aumentes o risco ainda. Reduz a variação com alvos e stops mais consistentes e menos modelos ao mesmo tempo, e deixa a amostra crescer.',
      amostra: ind.n
    };
    return {
      tom: 'ok', titulo: 'Vantagem consistente',
      texto: `SQN de ${u.fmt(ind.sqn, 2)} (${leituraSqn(ind.sqn)}) com ${u.R(ind.expectativa)} por operação em ${ind.n} operações.`,
      sugestao: 'Já podes pensar em escalar, devagar. Sobe o risco um degrau de cada vez, e só depois de um novo pico na curva.',
      amostra: ind.n
    };
  });

  /* --- 17. Forma recente -------------------------------------------------- */
  regra((t) => {
    const crono = cronologica(t);
    if (crono.length < 20) return null;
    const recentes = crono.slice(-10), antes = crono.slice(0, -10);
    const dif = media(recentes) - media(antes);
    if (Math.abs(dif) < 0.4) return null;
    if (dif < 0) return {
      tom: 'aviso', titulo: 'As últimas dez operações caíram',
      texto: `Nas últimas 10 operações rendeste ${u.R(media(recentes))} por operação; antes disso, ${u.R(media(antes))}.`,
      sugestao: 'Compara as últimas dez com as anteriores no journal: mudou o mercado, o modelo ou o teu estado? Até saberes, reduz o tamanho em vez de mudar a estratégia.',
      amostra: crono.length
    };
    return {
      tom: 'ok', titulo: 'A forma recente está a subir',
      texto: `Nas últimas 10 operações rendeste ${u.R(media(recentes))} por operação, contra ${u.R(media(antes))} antes.`,
      sugestao: 'Escreve o que mudou enquanto ainda te lembras. É isso que vais repetir quando a forma voltar a cair.',
      amostra: crono.length
    };
  });

  /* --- 18. Perdas a durar mais do que os ganhos --------------------------- */
  regra((t) => {
    const g = t.filter((x) => (x.r || 0) > 0 && x.tempo), p = t.filter((x) => (x.r || 0) < 0 && x.tempo);
    if (g.length < MIN || p.length < MIN) return null;
    const tg = u.media(g, (x) => x.tempo), tp = u.media(p, (x) => x.tempo);
    if (tp < tg * 1.3) return null;
    return {
      tom: 'aviso', titulo: 'Seguras as perdas mais tempo do que os ganhos',
      texto: `As operações perdedoras duram em média ${u.fmt(tp, 0)} minutos; as vencedoras, ${u.fmt(tg, 0)}.`,
      sugestao: 'É o padrão clássico de esperar que a perda volte. Decide antes de entrar quanto tempo a ideia tem para funcionar e sai quando o tempo acabar, mesmo sem tocar no stop.',
      amostra: g.length + p.length
    };
  });

  /* --- 19. Risco por operação a variar ------------------------------------ */
  regra((t) => {
    const com = t.filter((x) => x.riscoPct > 0);
    if (com.length < MIN * 2) return null;
    const m = u.media(com, (x) => x.riscoPct);
    const dp = Math.sqrt(u.media(com, (x) => (x.riscoPct - m) ** 2));
    if (!m || dp / m < 0.35) return null;
    const max = Math.max(...com.map((x) => x.riscoPct)), min = Math.min(...com.map((x) => x.riscoPct));
    return {
      tom: max >= min * 3 ? 'risco' : 'aviso', titulo: 'O risco muda de operação para operação',
      texto: `Arriscas entre ${u.fmt(min, 2)}% e ${u.fmt(max, 2)}% da conta, com média de ${u.fmt(m, 2)}%.`,
      sugestao: 'Com o risco a variar, o resultado em R deixa de prever o resultado em dinheiro: uma perda grande no dia errado apaga uma semana. Fixa uma percentagem e só a mudes no início do mês.',
      amostra: com.length
    };
  });

  /* --- 20. Sequência de perdas -------------------------------------------- */
  regra((t) => {
    const ind = indicadores(t);
    if (ind.n < MIN * 2 || ind.maxSeqPerdas < 5) return null;
    return {
      tom: 'aviso', titulo: `${ind.maxSeqPerdas} perdas seguidas`,
      texto: `A tua pior sequência foi de ${ind.maxSeqPerdas} perdas seguidas. Com ${u.fmt(ind.winRate, 0)}% de acerto, sequências assim vão voltar a acontecer.`,
      sugestao: 'Define já a regra para a próxima: ao fim de três perdas seguidas, pára o dia; ao fim de cinco, a semana passa a ser só backtesting. Decidir isto agora custa menos do que decidir a meio da sequência.',
      amostra: ind.n
    };
  });


  /* --- 21. Resultados em série (Z-score) ----------------------------------
     Só fala com 95% de confiança: abaixo disso, a ordem dos resultados é
     indistinguível do acaso e não há nada a fazer com ela. */
  regra((t) => {
    const z = zScore(cronologica(t).map((x) => x.r || 0));
    if (!z || z.probabilidade < 95) return null;
    if (z.z < 0) return {
      tom: 'aviso', titulo: 'Os resultados vêm em séries',
      texto: `Z-score de ${u.fmt(z.z, 2)} (${u.fmt(z.probabilidade, 1)}% de confiança): uma perda costuma trazer outra, e um ganho costuma trazer outro.`,
      sugestao: 'Usa isto a teu favor: depois de uma perda, pára o dia ou reduz o tamanho para metade; depois de um ganho, mantém o tamanho normal. Não aumentes depois de ganhar, porque a série acaba sempre.',
      amostra: t.length
    };
    return {
      tom: 'aviso', titulo: 'Os resultados alternam',
      texto: `Z-score de ${u.fmt(z.z, 2)} (${u.fmt(z.probabilidade, 1)}% de confiança): a seguir a um ganho vem com frequência uma perda, e o contrário.`,
      sugestao: 'Repara no que fazes depois de ganhar: entras mais depressa, com menos critério? A operação a seguir a um ganho merece a mesma checklist completa.',
      amostra: t.length
    };
  });

  /* --- 22. Risco de ruína --------------------------------------------------
     Parte comercial: só para traders, que operam a conta a sério. Um
     estudante está a aprender a executar; o tamanho vem depois. */
  regra((t) => {
    if (!st.eTrader(st.db)) return null;
    const rs = cronologica(t).map((x) => x.r || 0);
    const com = t.filter((x) => x.riscoPct > 0);
    if (com.length < MIN || rs.length < 15) return null;
    const risco = u.media(com, (x) => x.riscoPct);
    const rr = riscoDeRuina(rs, risco, { simulacoes: 1000 });
    if (!rr) return null;
    const p20 = rr.niveis.find((n) => n.perda === 20).prob;
    if (p20 < 10) return null;
    return {
      tom: p20 >= 25 ? 'risco' : 'aviso', titulo: 'O risco por operação é alto para estes resultados',
      texto: `Com ${u.fmt(risco, 2)}% por operação e os resultados que tens, em ${u.fmt(p20, 0)}% das simulações a conta chega a perder 20% do pico em 200 operações.`,
      sugestao: `Reduz o risco até essa probabilidade descer abaixo de 10%. Normalmente basta ${u.fmt(risco / 2, 2)}%. Numa conta financiada, um recuo de 10% costuma bastar para a perder.`,
      amostra: rs.length
    };
  });

  /* ======================= AGREGAÇÃO ======================= */

  /** Nota de processo — mede como operas, não quanto ganhas. */
  /**
   * @param {object} [d] — resultado de `st.desempenho(t)`, se já o tiveres à mão.
   * @param {object} [m] — resultado de `st.metricas()`, se já o tiveres à mão.
   *   Evita recalcular o mesmo journal duas vezes por render (ver views/mentor.js).
   */
  function nota(t, d, m) {
    d = d || st.desempenho(t);
    m = m || st.metricas();
    const comFases = t.length ? t.filter((x) => st.imagensDe(x).length >= 2).length / t.length * 100 : 0;
    const comRevisao = t.length ? t.filter((x) => (x.licao || '').trim()).length / t.length * 100 : 0;

    const partes = [
      { nome: 'Disciplina na entrada', valor: d.disciplina, peso: .30 },
      { nome: 'Registo das operações', valor: (comFases + comRevisao) / 2, peso: .25 },
      { nome: 'Rotina de prática', valor: m.consistencia, peso: .25 },
      { nome: 'Aderência ao plano', valor: t.length ? (1 - d.violacoes / t.length) * 100 : 0, peso: .20 }
    ];
    const valor = Math.round(u.soma(partes, (p) => p.valor * p.peso));
    const letra = valor >= 85 ? 'A' : valor >= 70 ? 'B' : valor >= 55 ? 'C' : 'D';
    return { valor, letra, partes };
  }

  /**
   * Análise completa.
   * @param {object[]} [lista]  as operações a analisar (por omissão, as fechadas do journal;
   *                            com a conta ligada, as verificadas por ela — core/conta.js)
   * @param {object[]} [extra]  descobertas vindas de fora das regras (a conciliação com a conta)
   */
  function analisar(lista, extra) {
    /* Só as fechadas: uma operação a decorrer ainda não ensinou nada. */
    const t = lista || st.fechadas();
    const descobertas = REGRAS.map((f) => { try { return f(t); } catch (e) { return null; } }).filter(Boolean)
      .concat(extra || []);

    const ordem = { risco: 0, aviso: 1, ok: 2 };
    descobertas.sort((a, b) => ordem[a.tom] - ordem[b.tom]);

    // O plano da semana são as três sugestões mais urgentes, sem repetir tom.
    const plano = descobertas.filter((d) => d.tom !== 'ok').slice(0, 3).map((d) => ({
      titulo: d.titulo, acao: d.sugestao
    }));
    if (plano.length < 3) {
      const m = st.metricas();
      const extras = [
        { titulo: 'Backtesting em falta', acao: `Faltam ${Math.max(0, st.db.metas.sessoesSemana - m.semana.sessoes)} sessões para cumprir a meta desta semana.`, quando: m.semana.sessoes < st.db.metas.sessoesSemana },
        { titulo: 'Journal em dia', acao: 'Revê as operações desta semana e escreve uma frase de melhoria em cada uma.', quando: m.streakJournal < 3 },
        { titulo: 'Biblioteca parada', acao: 'Escolhe um material pendente e marca-o como lido até domingo.', quando: st.db.materiais.some((x) => x.estado !== 'Lido') },
        { titulo: 'Manter o ritmo', acao: 'Nada urgente esta semana. Aumenta a amostra: mais repetições, mesmo tamanho.', quando: true }
      ];
      extras.filter((e) => e.quando).slice(0, 3 - plano.length).forEach((e) => plano.push(e));
    }

    return {
      nota: nota(t),
      indicadores: indicadores(t),
      descobertas,
      plano,
      amostraTotal: t.length,
      suficiente: t.length >= 12
    };
  }

  /**
   * As mesmas contas em três recortes: tudo, os últimos `dias` e o que veio antes.
   * É o que deixa o painel dizer se a taxa de acerto está a subir ou a descer.
   */
  function recente(lista, dias) {
    const corte = u.diasAtras((dias || 30) - 1);
    const medir = (l) => {
      const g = l.filter((t) => (t.r || 0) > 0), p = l.filter((t) => (t.r || 0) < 0);
      const ganho = u.media(g, (t) => t.r), perda = Math.abs(u.media(p, (t) => t.r));
      return { n: l.length, ganhos: g.length, perdas: p.length, ganho, perda,
        acerto: l.length ? g.length / l.length * 100 : null,
        rr: g.length && p.length ? ganho / perda : null,
        fator: p.length ? u.soma(g, (t) => t.r) / Math.abs(u.soma(p, (t) => t.r)) : null };
    };
    return { total: medir(lista), dentro: medir(lista.filter((t) => t.data >= corte)), antes: medir(lista.filter((t) => t.data < corte)) };
  }

  KA.insights = { analisar, nota, recente, indicadores, leituraSqn, avancadas, zScore, riscoDeRuina, normalCdf };
})(window.KA = window.KA || {});
