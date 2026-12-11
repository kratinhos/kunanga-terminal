/* ==========================================================================
   CURRÍCULO — o programa oficial da Kunanga Academy.

   Este ficheiro existe sozinho de propósito: é o único sítio a tocar quando
   o programa mudar. A estrutura é sempre pacote → fase → módulo → tema.

   Os objetivos das fases e as durações dos temas são pontos de partida
   editáveis na interface (Programa → fase/tema). O conteúdo dos módulos é
   o oficial da academia.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;

  /* Atalhos: t = tema, m = módulo, f = fase. */
  const t = (titulo, duracao) => ({ id: u.uid(), titulo, descricao: '', duracao: duracao || 45 });
  const m = (numero, nome, temas) => ({ id: u.uid(), numero, nome, temas });
  const f = (nome, objetivo, modulos) => ({ id: u.uid(), nome, objetivo, modulos });

  /* Fases da Money Society: seis módulos, em três fases. */
  KA.fasesMoney = function () {
    return [
      f('Base',
        'Ler um gráfico e controlar o risco antes de procurar entradas.', [
        m(1, 'Fundamentos e gestão de risco', [
          t('OHLC e OLHC'),
          t('Pips'),
          t('Stop Loss (SL)'),
          t('Take Profit (TP)'),
          t('Relação risco/retorno (Risk/Reward)', 60)
        ]),
        m(2, 'Estrutura do mercado', [
          t('Market Structure', 60),
          t('Impulsos e retrações'),
          t('Consolidação'),
          t('Estrutura de alta (Bullish Structure)'),
          t('Estrutura de baixa (Bearish Structure)'),
          t('Topos e fundos fortes e fracos'),
          t('Trading Range')
        ])
      ]),
      f('Liquidez e zonas',
        'Saber onde está a liquidez e em que zonas faz sentido esperar pelo preço.', [
        m(3, 'Liquidez', [
          t('Conceito de liquidez', 60),
          t('Buy Side Liquidity (BSL)'),
          t('Sell Side Liquidity (SSL)'),
          t('Liquidez interna e externa'),
          t('Equal Highs e Equal Lows'),
          t('Inducement')
        ]),
        m(4, 'POI e PD', [
          t('Order Block', 60),
          t('Breaker Block'),
          t('Mitigation Block'),
          t('Rejection Block'),
          t('Fair Value Gap (FVG)', 60),
          t('Premium e Discount')
        ])
      ]),
      f('Tempo e execução',
        'Escolher a hora certa e juntar tudo numa operação, da narrativa à gestão.', [
        m(5, 'Sessões e horários', [
          t('Sessão asiática'),
          t('Sessão de Londres'),
          t('Sessão de Nova Iorque'),
          t('Killzones', 60),
          t('Asian High e Asian Low'),
          t('AMD (Accumulation, Manipulation e Distribution)', 60),
          t('A liquidez da sessão asiática como combustível para a movimentação do mercado', 60)
        ]),
        m(6, 'Aplicação prática', [
          t('Contexto e narrativa (perfis diários e semanais)', 60),
          t('Marcação de topos e fundos'),
          t('Identificação da liquidez'),
          t('Identificação de Order Blocks e FVGs'),
          t('Identificação de Premium e Discount'),
          t('Análise das Killzones'),
          t('Definição de entradas', 60),
          t('Colocação do Stop Loss'),
          t('Definição do Take Profit'),
          t('Gestão de risco e execução de operações', 60)
        ])
      ])
    ];
  };

  /* Fases da Turma Principal. */
  KA.fasesPrincipal = function () {
    return [
      f('Fundamentos',
        'Perceber o que é o mercado e o que move os preços antes de olhar para um gráfico.', [
        m(1, 'Introdução ao Mercado Financeiro', [
          t('O que é o mercado financeiro'),
          t('Como o mercado funciona'),
          t('Tipos de mercados (Forex, Futuros, Índices, Commodities e Criptomoedas)', 60),
          t('Horários e sessões de mercado'),
          t('Relação entre economia e preços dos ativos')
        ]),
        m(2, 'Análise Fundamentalista', [
          t('O que é análise fundamentalista'),
          t('Calendário económico'),
          t('Indicadores económicos de alto impacto', 60),
          t('Bancos centrais e taxas de juros', 60),
          t('Geopolítica'),
          t('Especulação financeira'),
          t('Sentimento do mercado')
        ])
      ]),

      f('Fundamentos Básicos',
        'Dominar as ferramentas e o vocabulário técnico do dia a dia.', [
        m(3, 'Ferramentas do Trader', [
          t('TradingView', 60),
          t('MetaTrader', 60),
          t('Plataformas de Futuros', 60),
          t('Websites essenciais'),
          t('Terminal Kunanga'),
          t('Organização do ambiente de trabalho')
        ]),
        m(4, 'Conceitos Básicos', [
          t('Pips'), t('Pontos'), t('Ticks'), t('Lotes'), t('Contratos'),
          t('Alavancagem', 60), t('Margem', 60), t('Corretoras'),
          t('Participantes do mercado'), t('Tipos de ordens', 60)
        ])
      ]),

      f('Estrutura',
        'Ler o gráfico como contexto: onde está o preço e para onde o mercado está inclinado.', [
        m(5, 'Estrutura de Mercado', [
          t('Price Action', 60),
          t('Smart Money Concepts (SMC)', 90),
          t('DRT', 60),
          t('Premium e Discount', 60),
          t('Alinhamento de tempo gráfico', 60),
          t('Introdução ao IPDA', 60)
        ])
      ]),

      f('Liquidez',
        'Perceber onde estão as ordens paradas e porque é que o preço vai buscá-las.', [
        m(6, 'Liquidez Institucional', [
          t('Liquidez Retail vs Liquidez Institucional', 60),
          t('Construção de Liquidez', 60),
          t('Time-Based Liquidity', 60),
          t('Liquidity Sweep', 60),
          t('Liquidity Grab', 60),
          t('Acceptance'),
          t('Absorption')
        ])
      ]),

      f('PDArray e Zonas de Interesse',
        'Distinguir as zonas onde a entrada tem sentido das que só parecem ter.', [
        m(7, 'PDArray', [
          t('Order Block', 60),
          t('Break Block', 60),
          t('Rejection Block', 60),
          t('Fair Value Gap (FVG)', 60),
          t('Suporte e Resistência'),
          t('IPDA Avançado', 90),
          t('Confluência entre zonas', 60)
        ])
      ]),

      f('Modelos de Ciclo do Mercado',
        'Reconhecer em que ponto do ciclo o mercado está, no dia e na semana.', [
        m(8, 'Ciclos Institucionais', [
          t('Daily Cycle', 60),
          t('Weekly Cycle', 60),
          t('AMD', 60),
          t('xAMD', 60),
          t('MMXM', 90),
          t('Power of 3', 60)
        ])
      ]),

      f('Modelos de Entrada',
        'Transformar leitura em execução, com critérios verificáveis.', [
        m(9, 'Execução Operacional', [
          t('Modelos de entrada', 90),
          t('Confirmação de entrada', 60),
          t('Entradas em liquidez', 60),
          t('Entradas em PDArray', 60),
          t('Checklist operacional')
        ])
      ]),

      f('Gerenciamento de Risco',
        'Sobreviver tempo suficiente para a vantagem aparecer.', [
        m(10, 'Gestão de Capital', [
          t('Risco por operação', 60),
          t('Relação risco/recompensa', 60),
          t('Position Sizing', 60),
          t('Drawdown', 60),
          t('Limites diários e semanais')
        ])
      ]),

      f('Compilação da Estratégia',
        'Juntar tudo num modelo escrito, com plano e métricas.', [
        m(11, 'Construção da Estratégia', [
          t('Estrutura + Liquidez + PDArray', 90),
          t('Modelo operacional', 90),
          t('Plano de trading', 60),
          t('Diário de trading', 60),
          t('Métricas de desempenho', 60)
        ])
      ]),

      f('Backtesting',
        'Validar a estratégia com amostra antes de arriscar capital.', [
        m(12, 'Validação da Estratégia', [
          t('Backtesting', 90),
          t('Replay de mercado', 60),
          t('Coleta de dados', 60),
          t('Win Rate'),
          t('Profit Factor'),
          t('R-Multiple', 60),
          t('Otimização da estratégia', 60)
        ])
      ]),

      f('Transição para o Mercado Real',
        'Da demo à conta financiada, com as regras de cada etapa.', [
        m(13, 'Demo Account', [
          t('Regras da conta demo'),
          t('Desenvolvimento de consistência', 60),
          t('Controle emocional', 60)
        ]),
        m(14, 'Live Account', [
          t('Diferenças entre demo e conta real', 60),
          t('Adaptação psicológica', 60),
          t('Escala de capital', 60)
        ]),
        m(15, 'Funded Account', [
          t('Funcionamento das Prop Firms', 60),
          t('Evaluation', 60),
          t('Funded', 60),
          t('Profit Target'),
          t('Daily Drawdown'),
          t('Max Drawdown'),
          t('EOD vs Intraday Drawdown', 60),
          t('Estratégias para aprovação', 90)
        ])
      ])
    ];

  };

  /* ------------------------------------------------------------------------
     PROGRAMA AVANÇADO VIP — DRTK
     O documento oficial organiza-se em seis módulos. Cada um deles é aqui uma
     fase, para o aluno ver a progressão; os blocos internos (DRT Type 1 e
     Type 2, e as duas partes do módulo 6) mantêm-se como módulos dentro da
     fase, tal como no original.
     --------------------------------------------------------------------- */
  /* Fases da mentoria DRTK. */
  KA.fasesDrtk = function () {
    return [
      f('Fundamentos DRTK',
        'Perceber o enquadramento antes dos modelos: o que o DRTK assume sobre o mercado.', [
        m(1, 'Fundamentos DRTK', [
          t('Introdução ao Framework DRTK', 60),
          t('Princípios de distribuição, movimento e liquidez', 90),
          t('Relação entre preço e participantes do mercado', 60)
        ])
      ]),
      f('Modelos DRT',
        'Dominar os dois modelos e saber em que contexto cada um se aplica.', [
        m(2, 'DRT Type 1', [
          t('Estrutura e formação', 90),
          t('Contexto operacional', 60),
          t('Critérios de entrada e gestão', 90)
        ]),
        m(2, 'DRT Type 2', [
          t('Estrutura e diferenças do Type 1', 90),
          t('Desenvolvimento do movimento', 60),
          t('Aplicação operacional', 90)
        ])
      ]),
      f('Low & High Theory',
        'Ler os extremos: como se formam, que liquidez guardam e o que a sua quebra significa.', [
        m(3, 'Low & High Theory', [
          t('Formação dos máximos e mínimos', 60),
          t('Liquidez nos extremos', 60),
          t('Manipulação e captura de liquidez', 90),
          t('Mudança estrutural através dos highs e lows', 90)
        ])
      ]),
      f('Market Behavior',
        'Interpretar a intenção por trás do movimento, e não apenas a sua forma.', [
        m(4, 'Market Behavior', [
          t('Formação dos 3 Corvos', 60),
          t('Absorption vs Rejection vs Acceptance', 90),
          t('Interpretação da intenção do mercado', 90)
        ])
      ]),
      f('Order Flow & Auction Theory',
        'Perceber o mercado como leilão: onde há desequilíbrio e onde o preço é aceite.', [
        m(5, 'Order Flow & Auction Theory', [
          t('Teoria do leilão', 90),
          t('Fluxo de ordens', 90),
          t('Desequilíbrio entre compradores e vendedores', 60),
          t('Áreas de valor e aceitação de preço', 90)
        ])
      ]),
      f('Construção da Estratégia',
        'Sair do programa com um modelo operacional próprio, testado e pronto a executar.', [
        m(6, 'Escolha do modelo base', [
          t('Estratégia sobre DRT Type 1', 90),
          t('Estratégia sobre DRT Type 2', 90),
          t('Estratégia sobre Low & High Theory', 90)
        ]),
        m(6, 'Estrutura da estratégia', [
          t('Regras de entrada', 90),
          t('Gestão de risco', 90),
          t('Gestão da operação', 90),
          t('Backtesting', 120),
          t('Validação em Demo / Live / Funded', 120)
        ])
      ])
    ];

  };

  /* ------------------------------------------------------------------------
     PRIME SETUP 2 — o método da casa

     Seis módulos, cada um com um objetivo e uma avaliação com número. As
     avaliações entram como tema próprio, no fim de cada módulo: são trabalho
     a fazer, não teoria a ouvir, e assim aparecem no percurso do aluno.

     A sétima fase reúne as regras, a checklist e a fórmula — a parte que o
     aluno vai consultar durante meses, e que por isso merece lugar próprio.
     --------------------------------------------------------------------- */
  KA.fasesPrime = function () {
    return [
      f('Fundamentos',
        'Compreender estrutura, tendência e liquidez.', [
        m(1, 'Fundamentos', [
          t('Estrutura', 90),
          t('Swing', 60),
          t('Tendência', 60),
          t('Liquidez', 90),
          t('Price Action Institucional', 90),
          t('Avaliação: mapear liquidez em 100 gráficos', 180)
        ])
      ]),
      f('Liquidez e Transição',
        'Identificar manipulação e zonas institucionais.', [
        m(2, 'Liquidez e Transição', [
          t('Captura de Liquidez', 90),
          t('SH (Stop Hunt)', 60),
          t('Order Block', 90),
          t('Breaker', 60),
          t('Mitigation', 60),
          t('Supply', 45),
          t('Demand', 45),
          t('Avaliação: catalogar 100 transições válidas', 180)
        ])
      ]),
      f('Intenção e Desequilíbrio',
        'Reconhecer o início do deslocamento institucional.', [
        m(3, 'Intenção e Desequilíbrio', [
          t('Intent', 90),
          t('FVG (Fair Value Gap)', 90),
          t('RTO (Return to Origin)', 90),
          t('Avaliação: replay de 100 desequilíbrios', 180)
        ])
      ]),
      f('Confirmação Estrutural',
        'Validar quando o mercado realmente mudou de direção.', [
        m(4, 'Confirmação Estrutural', [
          t('BOS (Break of Structure)', 90),
          t('BOS Pro', 90),
          t('Invalidação', 60),
          t('Avaliação: classificar confirmações válidas e falsas', 150)
        ])
      ]),
      f('Execução',
        'Entrar apenas em setups completos.', [
        m(5, 'Execução', [
          t('POI Entry', 90),
          t('Stop', 60),
          t('Target', 60),
          t('Gestão de posição', 90),
          t('Avaliação: 50 operações simuladas', 240)
        ])
      ]),
      f('Backtesting e Estatística',
        'Transformar o método em vantagem estatística.', [
        m(6, 'Backtesting e Estatística', [
          t('Registo de operações', 60),
          t('Win Rate', 60),
          t('RR (relação risco/recompensa)', 60),
          t('Drawdown', 60),
          t('Expectativa Matemática', 90),
          t('Meta: 300 operações documentadas', 300)
        ])
      ]),
      f('O Método',
        'As regras que decidem se uma operação existe ou não. Consulta permanente.', [
        m(7, 'Regras Oficiais do Prime Setup 2', [
          t('Liquidez removida', 30),
          t('Zona de transição', 30),
          t('Intenção clara', 30),
          t('Desequilíbrio (FVG)', 30),
          t('Mitigação do desequilíbrio', 30),
          t('Confirmação estrutural', 30),
          t('POI definido', 30),
          t('Qualquer ausência invalida a operação', 45)
        ]),
        m(7, 'Checklist Operacional', [
          t('Liquidez capturada', 15),
          t('Transição identificada', 15),
          t('Intenção confirmada', 15),
          t('FVG presente', 15),
          t('Mitigação realizada', 15),
          t('BOS confirmado', 15),
          t('POI definido', 15),
          t('Stop definido', 15),
          t('RR mínimo de 1:2', 30)
        ]),
        m(7, 'A Fórmula', [
          t('Liquidez → Transição → Intenção → Desequilíbrio → Confirmação → Execução', 60)
        ])
      ])
    ];
  };


  /* A checklist operacional do Prime Setup 2 — usada no journal de quem
     estiver neste programa, em vez da checklist genérica. */
  KA.CHECKLIST_PRIME = [
    'Liquidez capturada',
    'Transição identificada',
    'Intenção confirmada',
    'FVG presente',
    'Mitigação realizada',
    'BOS confirmado',
    'POI definido',
    'Stop definido',
    'RR mínimo de 1:2'
  ];

  /* ------------------------------------------------------------------------
     OS TRÊS PACOTES DA ACADEMIA

     O VIP Course não duplica conteúdo: reutiliza os mesmos objetos de fase
     dos outros dois. Como o progresso do aluno é guardado por tema, quem
     fizer a Turma Principal e depois subir para o VIP entra já com essa
     parte concluída — e um tema aprendido conta uma só vez.
     --------------------------------------------------------------------- */
  KA.curriculos = function () {
    const principal = KA.fasesPrincipal();
    const drtk = KA.fasesDrtk();
    const prime = KA.fasesPrime();
    const money = KA.fasesMoney();

    return [
      {
        id: u.uid(),
        nome: 'Turma Principal',
        descricao: 'Dos fundamentos do mercado financeiro à operação profissional em contas demo, reais e financiadas.',
        duracao: 'Programa completo',
        config: { dias: 365, aulas: 0, sessoes: 2,
          recursos: { journal: true, backtesting: true, analise: true, modelos: true,
                      biblioteca: true, videos: true, comunidade: true, lives: false, certificado: true } },
        preco: '',
        progressao: 'Fundamentos → Ferramentas → Estrutura → Liquidez → PDArray → Ciclos → Entradas → Gestão de Risco → Estratégia → Backtesting → Demo → Live → Funded',
        fases: principal
      },
      {
        id: u.uid(),
        nome: 'DRTK Mentoria',
        descricao: 'Leitura avançada de mercado a partir de estrutura, liquidez, comportamento institucional e teoria de leilão. ' +
                   'O aluno termina com um modelo operacional próprio, testado e preparado para execução profissional.',
        duracao: 'Mentoria avançada',
        config: { dias: 180, aulas: 0, sessoes: 6,
          recursos: { journal: true, backtesting: true, analise: true, modelos: true,
                      biblioteca: true, videos: true, comunidade: true, lives: true, certificado: true } },
        preco: '',
        progressao: 'Fundamentos DRTK → Modelos DRT → Low & High Theory → Market Behavior → Order Flow & Auction Theory → Construção da Estratégia',
        fases: drtk
      },
      {
        id: u.uid(),
        nome: 'Prime Setup 2',
        descricao: 'O método da casa, em seis módulos com avaliação em cada um. ' +
                   'Da leitura de liquidez à vantagem estatística, com as regras que decidem se uma operação existe.',
        duracao: 'Método operacional',
        preco: '',
        progressao: 'Liquidez → Transição → Intenção → Desequilíbrio → Confirmação → Execução',
        fases: prime,
        // A checklist do método substitui a genérica no journal deste aluno.
        config: Object.assign(KA.CONFIG_PACOTE(), { checklist: KA.CHECKLIST_PRIME })
      },
      {
        id: u.uid(),
        nome: 'Money Society',
        descricao: 'Dos fundamentos e da gestão de risco à execução: estrutura de mercado, liquidez, zonas de interesse, ' +
                   'sessões e killzones, juntos numa leitura completa do gráfico até à operação.',
        duracao: 'Seis módulos',
        config: { dias: 180, aulas: 0, sessoes: 3,
          recursos: { journal: true, backtesting: true, analise: true, modelos: true,
                      biblioteca: true, videos: true, comunidade: true, lives: false, certificado: true } },
        preco: '',
        progressao: 'Fundamentos e risco → Estrutura → Liquidez → POI e PD → Sessões e horários → Aplicação prática',
        fases: money
      },
      {
        id: u.uid(),
        nome: 'DRTK VIP Course',
        descricao: 'O percurso completo: a Turma Principal seguida da mentoria DRTK, do primeiro contacto com o mercado ao modelo operacional próprio.',
        duracao: 'Principal + DRTK',
        config: { dias: 540, aulas: 0, sessoes: 10,
          recursos: { journal: true, backtesting: true, analise: true, modelos: true,
                      biblioteca: true, videos: true, comunidade: true, lives: true, certificado: true } },
        preco: '',
        progressao: 'Turma Principal → DRTK Mentoria',
        fases: principal.concat(drtk)
      }
    ];
  };

  /* Textos do programa oficial que foram reescritos. Uma academia que instalou
     o programa antes guarda a versão antiga nos seus dados; esta troca só mexe
     em textos exatamente iguais aos antigos, para não tocar no que o mentor
     tenha escrito. */
  const REESCRITOS = {
    'Identificar as zonas onde a entrada tem sentido — e as que só parecem ter.': 'Distinguir as zonas onde a entrada tem sentido das que só parecem ter.',
    'Avaliação — mapear liquidez em 100 gráficos': 'Avaliação: mapear liquidez em 100 gráficos',
    'SH — Stop Hunt': 'SH (Stop Hunt)',
    'Avaliação — catalogar 100 transições válidas': 'Avaliação: catalogar 100 transições válidas',
    'FVG — Fair Value Gap': 'FVG (Fair Value Gap)',
    'RTO — Return to Origin': 'RTO (Return to Origin)',
    'Avaliação — replay de 100 desequilíbrios': 'Avaliação: replay de 100 desequilíbrios',
    'BOS — Break of Structure': 'BOS (Break of Structure)',
    'Avaliação — classificar confirmações válidas e falsas': 'Avaliação: classificar confirmações válidas e falsas',
    'Avaliação — 50 operações simuladas': 'Avaliação: 50 operações simuladas',
    'RR — relação risco/recompensa': 'RR (relação risco/recompensa)',
    'Meta — 300 operações documentadas': 'Meta: 300 operações documentadas'
  };
  const FRASES = [['à vantagem estatística — e as regras que decidem', 'à vantagem estatística, com as regras que decidem']];

  /** Troca os textos antigos do programa oficial pelos atuais. Devolve quantos trocou. */
  KA.atualizarTextosPrograma = function (pacotes) {
    let n = 0;
    const troca = (o, k) => {
      const v = o && o[k];
      if (typeof v !== 'string') return;
      let novo = REESCRITOS[v] || v;
      FRASES.forEach(([a, b]) => { novo = novo.split(a).join(b); });
      if (novo !== v) { o[k] = novo; n++; }
    };
    (pacotes || []).forEach((pk) => {
      troca(pk, 'descricao');
      (pk.fases || []).forEach((f) => {
        troca(f, 'nome'); troca(f, 'objetivo');
        (f.modulos || []).forEach((m) => {
          troca(m, 'nome');
          (m.temas || []).forEach((t) => { troca(t, 'titulo'); troca(t, 'descricao'); });
        });
      });
    });
    return n;
  };

  /* Compatibilidade com chamadas antigas. */
  KA.curriculo = function () { return KA.curriculos()[0]; };

})(window.KA = window.KA || {});
