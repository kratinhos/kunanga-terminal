/* ==========================================================================
   TRADERS DE DEMONSTRAÇÃO — um ano de operações, dois perfis opostos.

   Servem para ver a Análise como ela fica com uma amostra real, e não com
   as vinte operações de um aluno a começar:

   · Marta Neto — a trader disciplinada. Risco fixo de 0,5%, stop sempre
     respeitado, ganhos deixados correr até 2–3R, poucas operações por dia
     e só nas janelas que conhece. Tem um mau mês a meio do ano, como toda
     a gente, e sai dele sem mudar o tamanho.

   · Jorge Calunga — o trader que trabalha muito e ganha pouco. Corta os
     ganhos cedo, afasta o stop quando o preço vai contra, aumenta o risco
     depois de perder para recuperar, opera a tarde de Nova Iorque cansado e
     regista quase tudo depois de fechar.

   Os comportamentos estão escritos como regras, não como resultados: o que
   a Análise mostra sai do que eles "fizeram", tal como sairia de um journal
   verdadeiro. Determinístico — o mesmo ano sempre.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;

  function rng(semente) {
    return function () {
      semente |= 0; semente = semente + 0x6D2B79F5 | 0;
      let t = Math.imul(semente ^ semente >>> 15, 1 | semente);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const ATIVOS = [
    { codigo: 'MNQ', nome: 'Micro Nasdaq 100', classe: 'Índices', base: 17250, passo: 0.25 },
    { codigo: 'MES', nome: 'Micro S&P 500',    classe: 'Índices', base: 5100,  passo: 0.25 },
    { codigo: 'MGC', nome: 'Micro Ouro',       classe: 'Metais',  base: 2350,  passo: 0.10 },
    { codigo: 'EURUSD', nome: 'Euro / Dólar',  classe: 'Forex',   base: 1.085, passo: 0.00001 }
  ];

  const MODELOS = [
    { nome: 'Varrimento de liquidez', tipo: 'Reversão', estado: 'Validado',
      descricao: 'Varrimento de um máximo ou mínimo relevante seguido de deslocamento na direção oposta.',
      regras: ['Liquidez óbvia acima ou abaixo', 'Varrimento com rejeição', 'Deslocamento com quebra de estrutura', 'Entrada no retorno ao desequilíbrio'],
      alvo: 'Liquidez oposta; parcial a 2R.' },
    { nome: 'Abertura em impulso', tipo: 'Continuação', estado: 'Validado',
      descricao: 'Continuação do primeiro impulso da sessão depois da primeira correção.',
      regras: ['Impulso claro nos primeiros 15 minutos', 'Correção até 50%', 'Entrada no rompimento da correção'],
      alvo: 'Projeção do impulso.' },
    { nome: 'Reconquista da VWAP', tipo: 'Retorno à média', estado: 'Em teste',
      descricao: 'Preço volta a fechar do outro lado da VWAP depois de a perder.',
      regras: ['Perda da VWAP', 'Fecho de volta acima/abaixo', 'Entrada no reteste'],
      alvo: 'Extremo do dia anterior.' }
  ];

  const MELHORAR = [
    'Esperar o fecho da vela antes de entrar.',
    'Não mexer no stop depois de entrar.',
    'Deixar o alvo trabalhar sem olhar para o ecrã a cada minuto.',
    'Sair do ecrã depois de duas perdas seguidas.',
    'Confirmar o contexto no timeframe superior antes de procurar a entrada.',
    'Registar a operação quando entro, não ao fim do dia.'
  ];

  /** Miniatura de gráfico leve: um ano de operações com imagens não pode pesar megas. */
  function grafico(fase, sobe) {
    const linha = sobe ? 'M8 52 L22 44 L34 47 L48 30 L60 34 L76 14' : 'M8 14 L22 22 L34 18 L48 36 L60 32 L76 52';
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 84 64'><rect width='84' height='64' fill='#0B1220'/>` +
      `<path d='${linha}' fill='none' stroke='${sobe ? '#16C784' : '#F2416B'}' stroke-width='2'/>` +
      `<text x='6' y='60' fill='#64748F' font-family='sans-serif' font-size='7'>${fase}</text></svg>`);
  }

  /**
   * Um ano de mercado para um trader.
   * @param {object} p — o perfil de comportamento (ver PERFIS).
   */
  function gerarTrader(p) {
    const r = rng(p.semente);
    const escolher = (a) => a[Math.floor(r() * a.length)];
    const entre = (a, b) => a + r() * (b - a);
    const modelos = MODELOS.map((m) => Object.assign({ id: u.uid() }, m));
    const ativos = ATIVOS.filter((a) => p.ativos.includes(a.codigo))
      .map((a) => ({ id: u.uid(), codigo: a.codigo, nome: a.nome, classe: a.classe, notas: '' }));

    const trades = [], dias = [];
    let conta = p.conta;

    for (let i = 364; i >= 1; i--) {
      const data = u.diasAtras(i);
      const dow = new Date(data + 'T12:00:00').getDay();
      if (dow === 0 || dow === 6) continue;
      const mes = 12 - Math.floor(i / 30.5);           // 1 = o mais antigo
      if (r() > p.diasAOperar) { if (r() < .5) dias.push({ data, horas: 1 + Math.floor(r() * 2) }); continue; }

      let nHoje = p.porDia(r);
      let perdeuHoje = 0;
      dias.push({ data, horas: 2 + Math.floor(r() * 3) });

      for (let k = 0; k < nHoje; k++) {
        const ctx = { r, k, perdeuHoje, dow, mes, escolher, entre };
        const janela = p.janela(ctx);
        const emocao = p.emocao(Object.assign(ctx, { janela }));
        const negativa = !!(KA.EMOCOES.find(([n]) => n === emocao) || [])[1];
        const plano = p.plano(Object.assign(ctx, { negativa }));
        const modelo = p.modelo(ctx);
        const riscoPct = +p.risco(Object.assign(ctx, { negativa })).toFixed(2);
        const ganha = r() < p.acerto(Object.assign(ctx, { janela, negativa, plano, modelo }));
        let rr = ganha ? p.ganho(ctx) : p.perda(Object.assign(ctx, { plano, negativa }));
        if (!ganha && r() < p.empate) rr = 0;
        rr = +rr.toFixed(2);

        const codigo = escolher(p.ativos);
        const info = ATIVOS.find((a) => a.codigo === codigo);
        const compra = r() < .5;
        const dist = info.base * entre(.0008, .0018);
        const casas = info.passo < .001 ? 5 : 2;
        const entrada = +(info.base * (1 + (r() - .5) * .03)).toFixed(casas);
        const stop = +(entrada + (compra ? -dist : dist)).toFixed(casas);
        const saida = +(entrada + (compra ? 1 : -1) * dist * rr).toFixed(casas);
        const usd = Math.round(rr * conta * riscoPct / 100);
        conta += usd;

        const hora = { 'Ásia': 2, 'Londres': 8, 'Nova Iorque manhã': 14, 'Nova Iorque tarde': 18 }[janela] + Math.floor(r() * 3);
        const fases = KA.fasesVazias();
        if (r() < p.imagens) {
          fases['Análise'] = [grafico('Análise', compra)];
          fases['Entrada'] = [grafico('Entrada', compra)];
          if (r() < .8) fases['Resultado'] = [grafico('Resultado', rr > 0)];
        }

        trades.push({
          id: u.uid(), data, hora: String(hora).padStart(2, '0') + ':' + String(Math.floor(r() * 60)).padStart(2, '0'),
          ativo: info.codigo, direcao: compra ? 'Compra' : 'Venda', modelo, janela,
          contratos: 1 + Math.floor(r() * 2),
          precoEntrada: entrada, precoStop: stop, precoSaida: saida,
          r: rr, usd, riscoPct,
          tempo: Math.round(p.tempo(Object.assign(ctx, { ganha: rr > 0 }))),
          aberta: false, emDiferido: r() < p.diferido,
          checklist: KA.CHECKS.map(() => r() < p.checklist(Object.assign(ctx, { plano }))),
          plano, emocao,
          /* Quem fecha cedo por nervos sai arrependido: foi um ganho, mas pequeno. */
          emocaoSaida: rr > 0 ? ((rr < p.corteNervoso && r() < .65) || r() < p.saidaInquieta
                                  ? 'Arrependido' : escolher(['Satisfeito', 'Confiante', 'Aliviado']))
                              : escolher(p.saidaPerda),
          confianca: Math.round(u.clamp(p.confianca(Object.assign(ctx, { ganha: rr > 0, negativa })), 1, 10)),
          condicao: escolher(['Tendência de alta', 'Tendência de baixa', 'Acumulação em intervalo', 'Expansão de volatilidade']),
          motivo: '', licao: r() < p.licoes ? escolher(MELHORAR) : '',
          fases
        });
        if (rr < 0) perdeuHoje++;
        // Quem persegue perdas acrescenta operações ao dia.
        if (rr < 0 && k === nHoje - 1 && r() < p.vingar) nHoje++;
      }
    }

    trades.sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
    /* A conta onde operam: a mesma que a ligação MT5 de demonstração envia. */
    const contaT = Object.assign({ id: u.uid(), numero: '51042287', moeda: 'USD', criada: u.diasAtras(365) }, p.contaTrading);
    trades.forEach((t) => { t.contaId = contaT.id; });
    /* A Marta está a meio de uma avaliação: as regras de exemplo, com a fase a começar há três semanas. */
    if (contaT.tipo === 'Avaliação' && KA.desafio) {
      contaT.desafio = KA.desafio.novo('duas', p.conta, u.diasAtras(21));
      contaT.desafio.faseAtual = 1;
    }

    const sessoes = [];
    for (let i = 0; i < p.sessoes; i++) {
      const ganhos = 4 + Math.floor(r() * 8), perdas = 3 + Math.floor(r() * 7);
      sessoes.push({
        id: u.uid(), data: u.diasAtras(Math.floor(r() * 360) + 1),
        ativo: escolher(p.ativos), timeframe: escolher(['5m', '15m']),
        estrategia: escolher(modelos).nome,
        r: +(ganhos * entre(1.2, 2.2) - perdas).toFixed(2), ganhos, perdas,
        janela: escolher(KA.JANELAS), imagem: null, notas: ''
      });
    }
    sessoes.sort((a, b) => b.data.localeCompare(a.data));

    return Object.assign(KA.ALUNO_VAZIO(p.nome), {
      tipo: 'trader',
      criado: u.diasAtras(365),
      perfil: { nome: p.nome, foto: null, entrada: u.diasAtras(365), objetivo: p.objetivo },
      ativos, modelos, trades, sessoes, dias, contasTrading: [contaT], ultimaConta: contaT.id,
      metas: { horasSemana: 15, tradesSemana: p.metaTrades, sessoesSemana: 2 },
      notas: [], certificados: [], notificacoes: []
    });
  }

  const PERFIS = [
    {
      nome: 'Marta Neto', semente: 5150917, conta: 25000, sessoes: 46, metaTrades: 6,
      contaTrading: { nome: 'Avaliação 25k', tipo: 'Avaliação', corretora: 'FTMO' },
      objetivo: 'Passar a avaliação da mesa de 100 000 USD sem mudar o processo.',
      ativos: ['MNQ', 'MES'],
      diasAOperar: .55,
      porDia: (r) => (r() < .7 ? 1 : 2),
      vingar: 0,
      janela: ({ r }) => (r() < .55 ? 'Nova Iorque manhã' : 'Londres'),
      emocao: ({ r, escolher }) => (r() < .9 ? escolher(['Focado', 'Paciente', 'Calmo', 'Confiante']) : escolher(['Ansioso', 'Cansado'])),
      plano: ({ r }) => (r() < .98 ? 'seguido' : 'parcial'),
      modelo: ({ r }) => (r() < .62 ? 'Varrimento de liquidez' : r() < .85 ? 'Abertura em impulso' : 'Reconquista da VWAP'),
      risco: () => 0.5,
      acerto: ({ mes, modelo, negativa }) => {
        // Um mês mau a meio do ano (o mercado mudou), e um modelo ainda em teste mais fraco.
        let p = mes === 6 ? .3 : .52;
        if (modelo === 'Reconquista da VWAP') p -= .08;
        if (negativa) p -= .1;
        return p;
      },
      ganho: ({ entre, r }) => (r() < .75 ? entre(1.4, 2.2) : entre(2.2, 3.2)),
      perda: ({ entre, r }) => (r() < .85 ? -entre(.92, 1.02) : -entre(.4, .7)),
      empate: .06,
      tempo: ({ ganha, entre }) => (ganha ? entre(40, 140) : entre(12, 45)),
      checklist: () => .93,
      confianca: ({ ganha, r }) => (ganha ? 7 + r() * 3 : 5 + r() * 3),
      saidaInquieta: .03, corteNervoso: 0, saidaPerda: ['Neutro'],
      diferido: .1, licoes: .85, imagens: .85
    },
    {
      nome: 'Jorge Calunga', semente: 8812046, conta: 10000, sessoes: 5, metaTrades: 15,
      contaTrading: { nome: 'XM real', tipo: 'Real', corretora: 'XM' },
      objetivo: 'Recuperar a conta e voltar ao saldo inicial.',
      ativos: ['MNQ', 'MGC', 'EURUSD'],
      diasAOperar: .86,
      porDia: (r) => 1 + Math.floor(r() * 3),
      vingar: .4,
      janela: ({ r, escolher }) => (r() < .35 ? 'Nova Iorque tarde' : escolher(['Ásia', 'Londres', 'Nova Iorque manhã'])),
      emocao: ({ r, perdeuHoje, escolher }) => (perdeuHoje
        ? escolher(['A recuperar perda', 'Frustrado', 'Impaciente', 'Ganancioso'])
        : r() < .4 ? escolher(['Medo de ficar de fora', 'Ansioso', 'Impaciente']) : escolher(['Focado', 'Confiante'])),
      plano: ({ r, negativa }) => (r() < (negativa ? .45 : .82) ? 'seguido' : r() < .5 ? 'parcial' : 'abandonado'),
      modelo: ({ escolher }) => escolher(['Varrimento de liquidez', 'Abertura em impulso', 'Reconquista da VWAP']),
      // Aumenta o risco depois de perder, para recuperar depressa.
      risco: ({ perdeuHoje, entre, r }) => (perdeuHoje ? entre(1.6, 2.6) : r() < .12 ? 1.5 : 1),
      acerto: ({ janela, negativa, plano, perdeuHoje, dow }) => {
        let p = .62;
        if (janela === 'Nova Iorque tarde') p -= .14;
        if (negativa) p -= .08;
        if (plano !== 'seguido') p -= .06;
        if (perdeuHoje) p -= .08;
        if (dow === 5) p -= .05;
        return p;
      },
      // Corta os ganhos cedo...
      ganho: ({ entre, r }) => (r() < .7 ? entre(.5, 1.4) : entre(1.4, 2.6)),
      // ...e afasta o stop quando o preço vai contra.
      perda: ({ entre, r, plano }) => (r() < (plano === 'seguido' ? .08 : .35) ? -entre(1.25, 2.2) : -entre(.9, 1.05)),
      empate: .03,
      tempo: ({ ganha, entre }) => (ganha ? entre(4, 25) : entre(30, 160)),
      checklist: ({ plano }) => (plano === 'seguido' ? .7 : .35),
      // Confiança alta mesmo quando não devia: não está calibrada.
      confianca: ({ r }) => 6 + r() * 4,
      saidaInquieta: .05, corteNervoso: 1.1, saidaPerda: ['Frustrado', 'Arrependido', 'Frustrado'],
      diferido: .7, licoes: .3, imagens: .12
    }
  ];

  const DIARIO = { 'Marta Neto': [90, .96, .88, 5], 'Jorge Calunga': [60, .34, .42, 1], 'Ana Kiluanje': [45, .8, .72, 2], 'Bruno Sacaia': [45, .4, .35, 0] };
  const REGRAS = ['Duas operações no máximo.', 'Nada nos primeiros cinco minutos da abertura.', 'Parar depois de duas perdas.', 'Só entradas com deslocamento confirmado.', 'Não mexer no stop.'];
  const NIVEIS = ['Máximo de ontem e mínimo da Ásia.', 'Abertura de Nova Iorque e VWAP.', 'Mínimo da semana e desequilíbrio das 9h30.', 'Máximo da Ásia e fecho de ontem.'];
  const BEM = ['Esperei pela confirmação antes de entrar.', 'Parei quando a regra mandou.', 'O tamanho foi o do plano.', 'Saí no alvo sem mexer em nada.'];

  const REPETIR = ['Só operei na minha janela.', 'Parei quando a regra mandou.', 'Esperei pela confirmação em todas.'];
  const PARAR = { 'Entrei fora do plano': 'Entrar sem a entrada estar no plano.', 'Afastei o stop': 'Afastar o stop quando o preço se aproxima.', 'Quis recuperar uma perda': 'Voltar a entrar logo a seguir a uma perda.' };
  const FOCOS = ['Duas operações por dia, no máximo.', 'Não tocar no stop depois de entrar.', 'Escrever o plano antes das 14h.', 'Cinco minutos fora do ecrã depois de cada perda.'];

  /** Os balanços das semanas que já acabaram, tirados do que o diário diz desses dias. Quem quase não revê os dias também não faz balanços. */
  function balancosDemo(a, dias, reve) {
    if (reve < .4) return;
    const r = rng(dias * 613), um = (l) => l[Math.floor(r() * l.length)], esta = KA.diario.segunda(u.hoje()), porSemana = u.agrupar(a.diario.filter((d) => d.revisao), (d) => KA.diario.segunda(d.id));
    let foco = '';
    Object.keys(porSemana).filter((s) => s < esta).sort().forEach((s) => {
      if (r() > reve) { foco = ''; return; }
      const q = porSemana[s].flatMap((d) => d.revisao.quebras), semana = { nota: !q.length ? 'bem' : q.length < 3 ? 'normal' : 'mal', foco: foco ? (!q.length ? 'sim' : q.length < 3 ? 'parte' : 'nao') : '',
        repetir: r() < .7 ? um(REPETIR) : '', parar: q.length ? PARAR[q[0]] || '' : '', proximo: foco = um(FOCOS) };
      const d = a.diario.find((x) => x.id === s);
      if (d) d.semana = semana; else a.diario.push({ id: s, semana });
    });
  }

  /**
   * O diário de exemplo: plano e revisão dos últimos dias, tirados das operações
   * que a pessoa fez. O acaso é próprio, para as operações ficarem como estavam.
   */
  KA.diarioDemo = (a) => {
    const [dias, planeia, reve, paradas] = DIARIO[a.perfil.nome] || [];
    if (!dias) return;
    const r = rng(a.perfil.nome.length * 7919 + dias), um = (l) => l[Math.floor(r() * l.length)], ops = u.agrupar(a.trades, (t) => t.data);
    let faltam = paradas;
    a.diario = [];
    for (let i = dias; i >= 1; i--) {
      const id = u.diasAtras(i), t = (ops[id] || []).filter((x) => !x.aberta), d = { id }, dow = new Date(id + 'T12:00:00').getDay();
      if (dow === 0 || dow === 6) continue;
      if (!t.length) {
        if (!faltam || i > 40 || r() > .5 || ops[id]) continue;
        faltam--;
        a.diario.push({ id, regra: um(REGRAS), semOperar: um([{ como: 'regras', motivos: ['Nenhuma entrada válida'], nota: 'O preço nunca chegou aos meus níveis.' },
          { como: 'perdido', motivos: ['Hesitei'], nota: 'A entrada apareceu e fiquei a ver.' }, { como: 'folga', motivos: [], nota: '' }]) });
        const s = a.diario[a.diario.length - 1].semOperar; s.emocao = ''; s.imagens = [];
        continue;
      }
      const desvio = t.filter((x) => x.plano && x.plano !== 'seguido').length, nervos = t.some((x) => (KA.EMOCOES.find(([n]) => n === x.emocao) || [])[1]), rTotal = u.soma(t, (x) => x.r || 0);
      if (r() < planeia) Object.assign(d, { vies: t[0].direcao === 'Compra' ? 'Alta' : 'Baixa', niveis: um(NIVEIS), regra: um(REGRAS) });
      if (r() < reve) {
        d.revisao = { plano: !d.regra ? 'sem' : !desvio ? 'sim' : desvio === t.length ? 'nao' : 'parte', cabeca: nervos ? 'agitada' : r() < .72 ? 'calma' : 'normal',
          fim: rTotal > 0 ? um(['satisfeito', 'satisfeito', 'neutro']) : um(['neutro', 'cansado', 'frustrado']),
          quebras: desvio ? [um(['Entrei fora do plano', 'Afastei o stop', 'Quis recuperar uma perda'])] : [],
          bem: r() < .6 ? um(BEM) : '', mudar: '', licao: r() < .7 ? um(MELHORAR) : '' };
      }
      if (d.regra || d.revisao) a.diario.push(d);
    }
    if (KA.diario) balancosDemo(a, dias, reve);
  };

  /** Os dois traders, prontos a juntar à turma de demonstração. */
  KA.tradersDemo = () => PERFIS.map((p) => {
    const t = gerarTrader(p);
    KA.diarioDemo(t);
    if (KA.contas && KA.contas.garantirCredenciais) KA.contas.garantirCredenciais(t);
    t.ultimoAcesso = null;
    return t;
  });

  /**
   * A conta MT5 de um trader de exemplo: as posições que a corretora teria
   * executado. Saem do journal dele com os desvios do perfil — a Marta
   * regista tudo e certo; o Jorge esquece operações (as de vingança), escreve
   * as saídas de memória a favor dele, afasta o stop e às vezes entra sem ele.
   */
  const CONTA = {
    'Marta Neto':    { semente: 771, esquece: .01, otimista: .02, semStop: 0,   deslize: .03, captura: [.62, .9], contra: [.15, .55], extra: .01 },
    'Jorge Calunga': { semente: 913, esquece: .04, otimista: .22, semStop: .07, deslize: .14, captura: [.3, .55], contra: [.45, .95], extra: .11 }
  };
  const SIMBOLO = { MNQ: 'NAS100', MES: 'US500', MGC: 'XAUUSD', EURUSD: 'EURUSDm' };

  KA.tradersDemo.conta = (aluno) => {
    const p = CONTA[aluno.perfil && aluno.perfil.nome];
    if (!p) return [];
    const r = rng(p.semente);
    const entre = (a, b) => a + r() * (b - a);
    const iso = (data, hora, mais) => new Date(Date.parse(`${data}T${hora || '12:00'}:00`) + (mais || 0) * 60000).toISOString();
    const ops = [];
    let n = 0;
    const posicao = (t, rr) => {
      const s = t.direcao === 'Compra' ? 1 : -1;
      const umR = Math.abs(t.precoEntrada - t.precoStop) || t.precoEntrada * .001;
      const casas = t.precoEntrada < 10 ? 5 : 2;
      const entrada = +(t.precoEntrada + s * umR * (r() < .4 ? entre(0, p.deslize * 2) : 0)).toFixed(casas);
      const saida = +(entrada + s * umR * rr).toFixed(casas);
      const semStop = r() < p.semStop;
      const afastou = !semStop && rr < -1.2;
      const ganho = rr > 0;
      const lucro = t.usd != null && t.r ? t.usd * rr / t.r : rr * 50;
      return {
        ticket: String(48210000 + (++n) * 7), conta: '51042287', ativo: SIMBOLO[t.ativo] || t.ativo, direcao: t.direcao,
        volume: t.contratos || 1, abertura: iso(t.data, t.hora), fecho: iso(t.data, t.hora, t.tempo || 30),
        precoEntrada: entrada, precoSaida: saida,
        slInicial: semStop ? null : t.precoStop,
        slFinal: semStop ? null : afastou ? +(t.precoStop - s * umR * entre(.5, 1.1)).toFixed(casas) : t.precoStop,
        tp: null, lucro: Math.round(lucro * 100) / 100,
        mfe: +(umR * (ganho ? rr / entre(p.captura[0], p.captura[1]) : entre(.05, .6))).toFixed(casas),
        mae: +(umR * (ganho ? entre(p.contra[0], p.contra[1]) : Math.max(1, -rr))).toFixed(casas),
        tipoConta: 'demo'
      };
    };
    aluno.trades.filter((t) => !t.aberta && t.precoEntrada && t.precoStop).forEach((t) => {
      if (r() < p.esquece && t.r < 0) return;   // registada, mas a posição nunca existiu nesta conta
      // O journal arredondou a saída a seu favor: a conta tem menos.
      const real = r() < p.otimista && t.r > 0 ? +(t.r - entre(.25, .6)).toFixed(2) : t.r;
      ops.push(posicao(t, real));
      // Operações de impulso que nunca chegaram ao journal.
      if (r() < p.extra) {
        const hora = String(Math.min(21, parseInt(t.hora, 10) + 1)).padStart(2, '0') + ':' + String(Math.floor(r() * 60)).padStart(2, '0');
        const ex = Object.assign({}, t, { hora, contratos: (t.contratos || 1) + 1, usd: null });
        ops.push(posicao(ex, r() < .7 ? -entre(.9, 1.6) : entre(.4, 1.2)));
      }
    });
    return ops.sort((a, b) => b.fecho.localeCompare(a.fecho));
  };
})(window.KA = window.KA || {});
