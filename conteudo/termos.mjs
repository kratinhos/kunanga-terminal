/* Os termos do dicionário público (/dicionario/). Cada um tem página própria.
   As fórmulas são as mesmas que o terminal usa (src/js/core/insights.js e
   desafio.js): se uma mudar lá, muda aqui. Os exemplos foram calculados à mão. */

export const CATEGORIAS = ['Resultados do journal', 'Gestão de risco', 'Ordens', 'Mercado', 'Mesas proprietárias', 'Disciplina'];

export const TERMOS = [
  /* --- Resultados do journal ------------------------------------------- */
  {
    slug: 'trading-journal', nome: 'Trading journal (diário de trading)', cat: 'Resultados do journal',
    titulo: 'Trading journal: o que é e o que registar · Kunanga',
    def: 'O registo de cada operação de um trader: a entrada, a saída, o stop, o lote, o resultado e a razão por que entrou. No Brasil diz-se também diário de trade ou diário de operações.',
    explicacao: [
      'A plataforma da corretora guarda o histórico, mas não sabe porque entraste, que modelo seguiste, se cumpriste a checklist ou como estavas. O journal junta isso ao resultado. Com dezenas de operações registadas, deixa de ser uma opinião saber que hora, que ativo ou que hábito te dá ou te tira dinheiro.',
      'O mínimo que vale a pena registar: data e hora, ativo, direção, entrada, stop inicial, saída, lote e resultado. A seguir: o modelo ou setup, se cumpriste o plano, uma imagem do gráfico e uma nota curta. Com o stop inicial calcula-se o resultado em R, que deixa comparar operações de tamanhos diferentes.',
      'Pode ser uma folha de cálculo ou uma aplicação. A diferença está no trabalho: numa folha escreves tudo à mão e fazes as contas; numa aplicação ligada à plataforma, as operações entram sozinhas e os indicadores calculam-se ao fechar cada uma.'
    ],
    noTerminal: 'O Kunanga Terminal é um trading journal em português, feito em Luanda. As operações entram sozinhas do MT5, do MT4, do cTrader ou do NinjaTrader, ou por ficheiro de outras plataformas, e juntas-lhes o modelo, a checklist, a emoção, as notas e as imagens. A partir daí calcula os indicadores deste dicionário e segue as contas das mesas proprietárias.',
    relacionados: ['multiplo-r', 'expectativa', 'taxa-de-acerto']
  },
  {
    slug: 'multiplo-r', nome: 'Múltiplo R', cat: 'Resultados do journal',
    def: 'O resultado de uma operação medido em unidades do risco que se aceitou nela. 1R é o que se perde se o preço bater no stop.',
    explicacao: [
      'Medir em R tira o tamanho da conta da comparação. Uma operação de +2R ganhou o dobro do que arriscou, seja a conta de 500 ou de 100 000 dólares. É por isso que quase todos os indicadores de um journal se calculam em R.',
      'Para o R ser certo é preciso saber onde estava o stop no momento da entrada. Se o stop foi mudado depois, conta o primeiro. Uma perda maior do que 1R quer dizer que o stop foi alargado, ignorado, ou que o preço saltou por cima dele.'
    ],
    formula: 'R = (preço de saída − preço de entrada) ÷ (preço de entrada − stop inicial), com o sinal trocado nas vendas',
    exemplo: 'Compra de EUR/USD a 1,1000 com stop a 1,0975: 1R são 25 pips. Se saíres a 1,1050, ganhaste 50 pips, ou +2R. Se saíres a 1,0960, perdeste 40 pips, ou −1,6R.',
    noTerminal: 'Cada operação registada com stop mostra o resultado em R. Em Análise, nos Indicadores de desempenho, o número "Perdas acima de 1R" conta as operações que perderam mais do que o risco planeado. Quando o stop não veio no ficheiro importado, o R aparece com um asterisco, porque é uma estimativa.',
    relacionados: ['expectativa', 'stop-loss', 'risco-por-operacao']
  },
  {
    slug: 'taxa-de-acerto', nome: 'Taxa de acerto', cat: 'Resultados do journal',
    def: 'A percentagem de operações que terminaram com ganho. Em inglês, win rate.',
    explicacao: [
      'Sozinha não diz se um modelo ganha dinheiro. Um modelo que acerta 35% das vezes pode ser lucrativo se os ganhos forem três vezes as perdas; um que acerta 70% pode perder dinheiro se cada perda apagar três ganhos.',
      'O número que importa é a taxa de acerto mínima para empatar, que depende da relação entre o ganho médio e a perda média (o payoff): 1 a dividir por (1 + payoff). Acima dela o modelo ganha, abaixo perde, antes de custos.'
    ],
    formula: 'Taxa de acerto = operações com ganho ÷ total de operações × 100. Para empatar: 100 ÷ (1 + ganho médio ÷ perda média)',
    exemplo: 'Em 100 operações, 45 deram ganho: taxa de acerto de 45%. Se o ganho médio for 1,5 vezes a perda média, o mínimo para empatar é 100 ÷ 2,5 = 40%. Estás 5 pontos acima.',
    noTerminal: 'Aparece em Análise, nos Indicadores de desempenho, e a explicação ao lado diz a taxa mínima para empatar com o teu payoff. As tabelas por hora, por dia, por ativo e por mês mostram a taxa de acerto de cada grupo.',
    relacionados: ['relacao-risco-retorno', 'expectativa', 'fator-de-lucro']
  },
  {
    slug: 'expectativa', nome: 'Expectativa', cat: 'Resultados do journal',
    def: 'O resultado médio por operação. Diz quanto rende, em média, cada vez que entras no mercado com o teu modelo. Em inglês, expectancy.',
    explicacao: [
      'É o indicador que diz se há vantagem. Positiva, o modelo ganha a longo prazo se for repetido da mesma forma; negativa, perde, por melhor que tenha corrido a última semana.',
      'Medida em R deixa comparar modelos e traders com contas de tamanhos diferentes. Não diz quão acidentado é o caminho: para isso há o desvio padrão.'
    ],
    formula: 'Expectativa = soma dos resultados em R ÷ número de operações = (acerto × ganho médio) − (taxa de perdas × perda média)',
    exemplo: 'Em 100 operações, 45 ganharam em média 2R e 55 perderam 1R. Total: 90R − 55R = +35R. Expectativa: +0,35R por operação.',
    noTerminal: 'É o primeiro número da fila de indicadores do Dashboard. Em Análise → Resumo aparece também em dinheiro, quando as operações têm o resultado em dólares.',
    relacionados: ['fator-de-lucro', 'desvio-padrao', 'sqn']
  },
  {
    slug: 'fator-de-lucro', nome: 'Fator de lucro', cat: 'Resultados do journal',
    def: 'Tudo o que se ganhou a dividir por tudo o que se perdeu, num conjunto de operações. Em inglês, profit factor.',
    explicacao: [
      'Acima de 1 o conjunto deu lucro; abaixo de 1 deu prejuízo. Um fator de 2 quer dizer que, por cada unidade perdida, entraram duas.',
      'Com poucas operações engana: duas ou três operações grandes chegam para o puxar para cima. Lê-se ao lado da expectativa e do número de operações.'
    ],
    formula: 'Fator de lucro = soma dos ganhos ÷ soma das perdas (em valor absoluto)',
    exemplo: 'Com 45 ganhos de 2R (90R) e 55 perdas de 1R (55R), o fator de lucro é 90 ÷ 55 = 1,64.',
    noTerminal: 'Está na fila de indicadores do Dashboard, calculado em R a partir de todas as operações fechadas do período escolhido.',
    relacionados: ['expectativa', 'taxa-de-acerto', 'fator-de-recuperacao']
  },
  {
    slug: 'desvio-padrao', nome: 'Desvio padrão', cat: 'Resultados do journal',
    def: 'Mede quanto os resultados das operações se afastam da média. Quanto maior, mais irregular é o percurso da conta.',
    explicacao: [
      'Dois traders com a mesma expectativa podem ter vidas muito diferentes: um ganha e perde sempre perto de 1R, o outro alterna −1R com +6R. O segundo tem um desvio maior e vai passar por sequências mais duras, mesmo com o mesmo resultado final.',
      'O desvio entra no cálculo do Sharpe e do SQN. Sozinho não é bom nem mau; diz quanta paciência e quanto capital o modelo pede.'
    ],
    formula: 'Desvio = raiz quadrada da soma de (resultado − média)² ÷ (número de operações − 1), com os resultados em R',
    exemplo: 'Cinco operações: +2R, −1R, +2R, −1R, −1R. A média é +0,2R. Os quadrados das diferenças somam 10,8; a dividir por 4 dá 2,7; a raiz é cerca de 1,64R.',
    noTerminal: 'Está na fila de indicadores do Dashboard, em R.',
    relacionados: ['indice-de-sharpe', 'sqn', 'expectativa']
  },
  {
    slug: 'indice-de-sharpe', nome: 'Índice de Sharpe', cat: 'Resultados do journal',
    def: 'O retorno médio a dividir pela variação desse retorno. Diz quanto se ganha por cada unidade de irregularidade. Em inglês, Sharpe ratio.',
    explicacao: [
      'Na versão dos fundos, o Sharpe usa retornos anuais e desconta a taxa sem risco. Num journal de trading faz mais sentido por operação: a expectativa a dividir pelo desvio padrão, as duas em R.',
      'Castiga por igual os ganhos grandes e as perdas grandes, porque ambos aumentam o desvio. O índice de Sortino corrige isso.'
    ],
    formula: 'Sharpe por operação = expectativa ÷ desvio padrão (em R)',
    exemplo: 'Com expectativa de +0,2R e desvio de 1,64R, o Sharpe por operação é 0,2 ÷ 1,64 = 0,12.',
    noTerminal: 'Está na fila de indicadores do Dashboard, calculado por operação e sem taxa sem risco.',
    relacionados: ['indice-de-sortino', 'desvio-padrao', 'expectativa']
  },
  {
    slug: 'indice-de-sortino', nome: 'Índice de Sortino', cat: 'Resultados do journal',
    def: 'Como o índice de Sharpe, mas só conta a variação das perdas. Os ganhos grandes não baixam a nota.',
    explicacao: [
      'Um modelo que deixa correr os ganhos tem um desvio padrão alto e, por isso, um Sharpe baixo, mesmo que as perdas sejam sempre pequenas. O Sortino olha só para o lado de baixo: quanto as perdas pesam.',
      'Quando o Sortino é muito maior do que o Sharpe, a irregularidade vem sobretudo dos ganhos, o que costuma ser bom sinal.'
    ],
    formula: 'Sortino = expectativa ÷ raiz da média de (mínimo entre 0 e o resultado)², com os resultados em R',
    exemplo: 'Nas cinco operações +2R, −1R, +2R, −1R, −1R, as perdas ao quadrado somam 3; a média sobre as 5 operações é 0,6 e a raiz cerca de 0,77. Com expectativa de +0,2R, o Sortino é 0,2 ÷ 0,77 = 0,26, o dobro do Sharpe.',
    noTerminal: 'Está na fila de indicadores do Dashboard, ao lado do Sharpe, para os comparares.',
    relacionados: ['indice-de-sharpe', 'desvio-padrao', 'drawdown']
  },
  {
    slug: 'sqn', nome: 'SQN (System Quality Number)', cat: 'Resultados do journal',
    def: 'Uma nota para o modelo de trading, criada por Van Tharp: a expectativa a dividir pelo desvio padrão, multiplicada pela raiz do número de operações.',
    explicacao: [
      'Junta três coisas num número: se há vantagem (a expectativa), quão regular ela é (o desvio) e quanta prova existe (o número de operações). Serve para perceber se a vantagem já se distingue do acaso.',
      'No terminal, a raiz do número de operações tem um teto de 100 operações, para uma amostra muito grande não inflacionar a nota. A leitura que o terminal usa: abaixo de 1,6 é fraca, de 1,6 a 2 razoável, de 2 a 3 boa, acima de 3 excelente.'
    ],
    formula: 'SQN = raiz(mínimo entre o número de operações e 100) × expectativa ÷ desvio padrão',
    exemplo: 'Com 100 operações, expectativa de +0,3R e desvio de 1,5R: SQN = 10 × 0,3 ÷ 1,5 = 2,0.',
    noTerminal: 'Está na fila de indicadores do Dashboard, com a cor a indicar se passou de 1,6 e de 2.',
    relacionados: ['expectativa', 'desvio-padrao', 'z-score']
  },
  {
    slug: 'z-score', nome: 'Z-score (teste de sequências)', cat: 'Resultados do journal',
    def: 'Mede se os ganhos e as perdas aparecem em séries ou alternados, mais do que o acaso explicaria.',
    explicacao: [
      'Conta quantas sequências há no histórico (cada mudança de ganho para perda, ou o contrário, abre uma nova) e compara com o número esperado se a ordem fosse aleatória. Um Z negativo quer dizer menos sequências do que o esperado: os ganhos vêm juntos e as perdas também. Um Z positivo quer dizer que alternam.',
      'Só tem peso quando a confiança passa de cerca de 95%, o que corresponde a um Z acima de 1,96 ou abaixo de −1,96. Com um Z negativo forte, há quem reduza o risco depois de uma perda; com um positivo forte, depois de um ganho. As operações empatadas não entram, e são precisas pelo menos 10.'
    ],
    formula: 'Z = (N × (S − 0,5) − X) ÷ raiz(X × (X − N) ÷ (N − 1)), com N operações, S sequências e X = 2 × ganhas × perdidas',
    exemplo: '20 operações, 10 ganhas e 10 perdidas, em 6 sequências. X = 200. Z = (20 × 5,5 − 200) ÷ raiz(200 × 180 ÷ 19) = −90 ÷ 43,5 = −2,07, com confiança de cerca de 96%: as perdas tendem a vir seguidas.',
    noTerminal: 'Está na fila de indicadores do Dashboard. A explicação ao lado do número diz a confiança do teu caso.',
    relacionados: ['sqn', 'drawdown', 'overtrading']
  },
  {
    slug: 'fator-de-recuperacao', nome: 'Fator de recuperação', cat: 'Resultados do journal',
    def: 'O resultado total a dividir pelo maior drawdown do período. Diz quantas vezes o modelo ganhou o pior recuo que teve.',
    explicacao: [
      'Um modelo que ganhou 30R mas passou por um recuo de 25R é mais difícil de seguir do que um que ganhou 30R com recuos de 5R. O fator de recuperação põe isso num número.',
      'No terminal, um valor acima de 3 aparece como bom. Com poucas operações é instável, porque um único recuo muda muito o resultado.'
    ],
    formula: 'Fator de recuperação = resultado total em R ÷ drawdown máximo em R',
    exemplo: 'Um trimestre com +30R e um drawdown máximo de 6R tem fator de recuperação de 30 ÷ 6 = 5.',
    noTerminal: 'Está na fila de indicadores do Dashboard, ao lado do drawdown máximo.',
    relacionados: ['drawdown', 'fator-de-lucro', 'risco-de-ruina']
  },

  /* --- Gestão de risco --------------------------------------------------- */
  {
    slug: 'drawdown', nome: 'Drawdown', cat: 'Gestão de risco',
    def: 'Quanto a conta caiu desde o ponto mais alto que tinha atingido. O drawdown máximo é o maior desses recuos em todo o histórico.',
    explicacao: [
      'Diz-se em percentagem ou em R. Recuperar custa mais do que perder: depois de cair 10%, é preciso ganhar 11,1% para voltar ao pico; depois de cair 50%, é preciso ganhar 100%.',
      'As mesas proprietárias põem um limite ao drawdown. Nalgumas a linha é fixa, calculada sobre o saldo inicial; noutras sobe com o melhor saldo atingido, e a margem para errar fica mais curta à medida que a conta cresce.'
    ],
    formula: 'Drawdown = (pico − valor atual) ÷ pico. Em R: o maior recuo da soma acumulada dos resultados',
    exemplo: 'A conta sobe de 10 000 para 12 000 USD e depois desce a 10 800. O drawdown é 1 200 ÷ 12 000 = 10%.',
    noTerminal: 'O drawdown máximo em R está na fila de indicadores do Dashboard, e a tabela Por mês da Análise mostra o de cada mês. Numa conta de mesa, a página Contas segue a perda máxima com as regras da mesa: fixa, ao fim do dia ou ao longo do dia.',
    relacionados: ['perda-diaria-maxima', 'fator-de-recuperacao', 'risco-de-ruina']
  },
  {
    slug: 'risco-por-operacao', nome: 'Risco por operação', cat: 'Gestão de risco',
    def: 'A parte da conta que se perde se a operação bater no stop. Fixa-se antes de entrar, em percentagem do saldo.',
    explicacao: [
      'É o que impede uma operação de estragar o mês. O efeito vê-se nas sequências de perdas, que acontecem a qualquer modelo: com 1% por operação, dez perdas seguidas deixam a conta perto de 9,6% abaixo; com 5%, deixam-na cerca de 40% abaixo.',
      'Escolher o risco primeiro e o tamanho da posição depois mantém o mesmo risco em todas as operações, seja o stop curto ou largo.'
    ],
    formula: 'Depois de n perdas seguidas com risco p: conta = (1 − p)ⁿ',
    exemplo: 'Numa conta de 5 000 USD, arriscar 1% é aceitar perder 50 USD nessa operação. Dez perdas seguidas: 0,99¹⁰ = 0,904, ou seja, 9,6% abaixo.',
    noTerminal: 'Cada operação tem um campo para o risco em percentagem. Com ele, a Análise calcula o retorno médio por operação (AHPR e GHPR), e uma conta de mesa sem valores em dinheiro estima o progresso a partir do R e do "Risco habitual" escrito nas regras da conta.',
    relacionados: ['tamanho-da-posicao', 'risco-de-ruina', 'drawdown']
  },
  {
    slug: 'tamanho-da-posicao', nome: 'Tamanho da posição', cat: 'Gestão de risco',
    def: 'O número de lotes ou contratos de uma operação, calculado a partir do dinheiro que se aceita perder e da distância até ao stop. Em inglês, position sizing.',
    explicacao: [
      'Com o risco em dinheiro fixo, uma operação com stop largo leva menos lotes do que uma com stop curto, e as duas arriscam o mesmo.',
      'Escolher os lotes primeiro e o stop depois é o erro mais comum: o risco muda de operação para operação sem o trader dar por isso.'
    ],
    formula: 'Lotes = dinheiro em risco ÷ (distância do stop em pips × valor de um pip por lote)',
    exemplo: 'Conta de 10 000 USD, risco de 1% (100 USD), stop de 25 pips no EUR/USD, onde um pip vale 10 USD por lote padrão: 100 ÷ (25 × 10) = 0,4 lotes.',
    noTerminal: 'O terminal regista o lote, o stop e o resultado de cada operação. Se o risco em percentagem variar muito de operação para operação, aparece na Análise, no risco médio.',
    relacionados: ['risco-por-operacao', 'pip', 'stop-loss']
  },
  {
    slug: 'risco-de-ruina', nome: 'Risco de ruína', cat: 'Gestão de risco',
    def: 'A probabilidade de a conta recuar uma dada percentagem desde o pico, com o modelo e o risco por operação que usas.',
    explicacao: [
      'Uma forma prática de o estimar é simular: sortear muitas vezes sequências de operações a partir dos teus próprios resultados, aplicar o risco por operação e contar em quantas a conta chegou a cair 10%, 20% ou mais.',
      'É útil antes de uma avaliação de mesa: se a probabilidade de recuar o limite da mesa é alta, o risco por operação está grande demais para esse modelo.'
    ],
    formula: 'Probabilidade = simulações em que a conta recuou X% ÷ total de simulações',
    noTerminal: 'Em Análise → Risco de ruína, o terminal corre 2 000 simulações de 200 operações sorteadas do teu histórico, com o teu risco médio por operação (ou 1%, se não o registaste), e mostra a probabilidade de perder 10%, 20%, 30%, 40% e 50%. Precisa de pelo menos 10 operações.',
    relacionados: ['drawdown', 'risco-por-operacao', 'perda-diaria-maxima']
  },
  {
    slug: 'relacao-risco-retorno', nome: 'Relação risco/retorno', cat: 'Gestão de risco',
    def: 'Compara a distância até ao stop com a distância até ao alvo. Uma operação 1:3 arrisca uma unidade para ganhar três. Em inglês, risk/reward ou R:R.',
    explicacao: [
      'Lê-se sempre com a taxa de acerto. Com 1:3, basta acertar mais de 25% das vezes para o resultado ser positivo, antes de custos; com 1:1, é preciso acertar mais de 50%.',
      'É a relação planeada. A que conta no fim é a realizada, que o journal mede: o ganho médio a dividir pela perda média.'
    ],
    formula: 'Taxa de acerto mínima para empatar = 1 ÷ (1 + retorno)',
    exemplo: 'Stop a 20 pips e alvo a 60 pips: relação de 1:3. Em 10 operações com 3 ganhas e 7 perdidas, o resultado é 3 × 3R − 7 × 1R = +2R.',
    noTerminal: 'O payoff (ganho médio a dividir pela perda média) está em Análise, nos Indicadores de desempenho, e a taxa mínima para empatar aparece na explicação da taxa de acerto.',
    relacionados: ['taxa-de-acerto', 'expectativa', 'take-profit']
  },
  {
    slug: 'alavancagem', nome: 'Alavancagem', cat: 'Gestão de risco',
    def: 'Deixa abrir uma posição maior do que o dinheiro na conta. Com 1:100, cada dólar de margem controla 100 dólares de exposição.',
    explicacao: [
      'Não muda o risco de uma operação bem dimensionada: o que decide a perda é o tamanho da posição e a distância do stop. O que a alavancagem faz é deixar abrir posições grandes demais, e é aí que as contas se perdem.'
    ],
    exemplo: 'Com 1:100, um lote de EUR/USD (100 000 euros) a 1,1000 vale 110 000 USD e pede cerca de 1 100 USD de margem. Um movimento de 1% contra a posição custa 1 100 USD, tanto quanto a margem.',
    noTerminal: 'O terminal não usa a alavancagem nos cálculos: mede o risco pelo stop e, quando o registas, pela percentagem da conta.',
    relacionados: ['margem', 'tamanho-da-posicao', 'risco-por-operacao']
  },
  {
    slug: 'margem', nome: 'Margem e margin call', cat: 'Gestão de risco',
    def: 'A margem é a parte do capital que a corretora reserva enquanto uma posição alavancada está aberta. O margin call é o aviso de que essa reserva está a ficar curta.',
    explicacao: [
      'A margem não é um custo: volta a estar livre quando a posição fecha. O nível de margem é o capital da conta, com os ganhos e perdas das posições abertas, a dividir pela margem usada.',
      'Quando as perdas baixam o nível até um valor definido pela corretora, ela avisa. Se continuar a descer até outro valor, fecha posições sozinha (stop out). Os níveis estão no contrato de cada corretora.'
    ],
    formula: 'Nível de margem = capital ÷ margem usada × 100',
    exemplo: 'Capital de 2 000 USD com 1 100 USD de margem usada: nível de margem de 181,8%.',
    relacionados: ['alavancagem', 'stop-loss']
  },
  {
    slug: 'correlacao', nome: 'Correlação entre ativos', cat: 'Gestão de risco',
    def: 'Mede se dois ativos se mexem no mesmo sentido. Vai de −1, sempre em sentidos opostos, a +1, sempre juntos.',
    explicacao: [
      'O problema prático é o risco duplicado. EUR/USD e GBP/USD costumam mexer-se no mesmo sentido, porque ambos dependem do dólar: comprar os dois com 1% de risco cada fica perto de arriscar 2% numa só ideia.',
      'As correlações mudam com o tempo e costumam apertar-se nos dias de crise, quando quase tudo cai ao mesmo tempo.'
    ],
    noTerminal: 'A tabela Ativos, em Análise, mostra o resultado de cada ativo. Se dois ativos correlacionados perdem nos mesmos dias, estás a arriscar duas vezes na mesma ideia.',
    relacionados: ['risco-por-operacao', 'drawdown']
  },

  /* --- Ordens ------------------------------------------------------------ */
  {
    slug: 'stop-loss', nome: 'Stop loss', cat: 'Ordens',
    def: 'Uma ordem que fecha a posição se o preço chegar a um nível escolhido antes. Define quanto custa estar errado.',
    explicacao: [
      'É a partir do stop que se calcula o tamanho da posição e o R de cada operação. Deve ficar onde a ideia da operação deixa de fazer sentido, e não a uma distância escolhida por conforto.',
      'Um stop não garante o preço. Num salto (na abertura de segunda-feira ou numa notícia forte), executa ao primeiro preço disponível, que pode ser pior. Essa diferença chama-se slippage.'
    ],
    exemplo: 'Compras EUR/USD a 1,1000 com stop em 1,0975. Se o preço descer até 1,0975, a posição fecha com uma perda de 25 pips, que é 1R.',
    noTerminal: 'O robô do MT4 e do MT5 envia o stop com a operação. No cTrader só é conhecido se o cBot já estava a correr quando abriste a posição. Sem stop, o terminal não consegue calcular o R com certeza.',
    relacionados: ['multiplo-r', 'tamanho-da-posicao', 'trailing-stop']
  },
  {
    slug: 'take-profit', nome: 'Take profit', cat: 'Ordens',
    def: 'Uma ordem que fecha a posição quando o preço chega ao alvo. Executa ao preço pedido ou melhor, porque é uma ordem limite.',
    explicacao: [
      'Há quem feche tudo no alvo e há quem feche uma parte e deixe o resto correr com o stop mais perto. As duas formas mudam a estatística: fechar parciais sobe a taxa de acerto e baixa o ganho médio.'
    ],
    exemplo: 'Compra a 1,1000, stop a 1,0975 e take profit a 1,1075: arriscas 25 pips para ganhar 75, uma relação de 1:3.',
    noTerminal: 'Quando fechas uma posição em partes, o terminal espera que ela feche por completo e junta as partes numa só operação.',
    relacionados: ['relacao-risco-retorno', 'stop-loss', 'trailing-stop']
  },
  {
    slug: 'trailing-stop', nome: 'Trailing stop', cat: 'Ordens',
    def: 'Um stop que acompanha o preço a uma distância fixa enquanto a operação ganha, e fica parado quando o preço volta para trás.',
    explicacao: [
      'Protege parte do ganho sem fechar a posição cedo. Na maior parte das plataformas de retalho, o trailing stop corre no programa do trader: se a plataforma estiver fechada, o stop deixa de subir.',
      'Para o R da operação conta o stop inicial, não o stop no momento em que a posição fechou.'
    ],
    exemplo: 'Compra a 1,1000 com trailing de 30 pips. O preço sobe a 1,1050 e o stop sobe a 1,1020. Se o preço descer depois, o stop fica em 1,1020.',
    relacionados: ['stop-loss', 'take-profit', 'multiplo-r']
  },

  /* --- Mercado ----------------------------------------------------------- */
  {
    slug: 'pip', nome: 'Pip', cat: 'Mercado',
    def: 'A unidade em que se mede a variação de preço de um par de moedas. Na maior parte dos pares é a quarta casa decimal (0,0001); nos pares com o iene, a segunda (0,01).',
    explicacao: [
      'O pipette é a décima parte de um pip, a casa decimal seguinte. O valor de um pip em dinheiro depende do tamanho da posição e da moeda de cotação.',
      'Num par cotado em dólares, como o EUR/USD, um pip vale 10 USD por lote padrão (100 000 unidades), 1 USD por mini lote e 0,10 USD por micro lote.'
    ],
    exemplo: 'O EUR/USD passa de 1,1000 para 1,1025: subiu 25 pips. Com 0,4 lotes, cada pip vale 4 USD, e o movimento vale 100 USD.',
    relacionados: ['tamanho-da-posicao', 'alavancagem']
  },

  /* --- Mesas proprietárias ------------------------------------------------ */
  {
    slug: 'prop-firm', nome: 'Prop firm (mesa proprietária)', cat: 'Mesas proprietárias',
    titulo: 'Prop firm (mesa proprietária): o que é e como funciona',
    def: 'Uma empresa que dá ao trader uma conta para operar depois de ele passar uma avaliação paga, e lhe paga uma parte do lucro.',
    explicacao: [
      'A avaliação tem regras: um objetivo de lucro, uma perda máxima por dia, uma perda máxima total e, por vezes, um número mínimo de dias ou uma regra de consistência. Quem passa recebe uma conta financiada e fica com a parte do lucro que a mesa definir.',
      'Em muitas mesas de retalho a conta financiada é simulada, e os pagamentos saem da empresa; as condições estão nos termos de cada uma. O custo da avaliação perde-se se o trader reprovar, por isso vale ler as regras de perda antes de pagar.'
    ],
    noTerminal: 'Em Contas, uma conta de mesa segue o objetivo da fase, a perda diária e a perda máxima com as regras dessa mesa, a partir das operações do journal.',
    relacionados: ['perda-diaria-maxima', 'drawdown', 'risco-de-ruina']
  },
  {
    slug: 'perda-diaria-maxima', nome: 'Perda diária máxima', cat: 'Mesas proprietárias',
    def: 'A perda máxima aceite num dia. Nas mesas proprietárias é uma regra da conta: passá-la reprova a avaliação ou fecha a conta financiada. Em inglês, daily loss limit.',
    explicacao: [
      'As mesas medem-na de formas diferentes. Algumas usam o saldo inicial da conta, outras o saldo ao fecho do dia anterior; algumas contam só as operações fechadas, outras incluem as perdas das posições abertas. A regra exata está nas condições de cada mesa.',
      'Fora das mesas é uma regra pessoal útil: um limite que pára o dia antes de a frustração começar a decidir.'
    ],
    exemplo: 'Numa conta de 100 000 USD com limite diário de 5% sobre o saldo inicial, a perda do dia não pode passar 5 000 USD.',
    noTerminal: 'Nas regras de uma conta de mesa, em Contas, escreves a percentagem e se ela se mede sobre o saldo inicial ou sobre o fecho de ontem.',
    relacionados: ['prop-firm', 'drawdown', 'overtrading']
  },

  /* --- Disciplina --------------------------------------------------------- */
  {
    slug: 'overtrading', nome: 'Overtrading', cat: 'Disciplina',
    titulo: 'Overtrading: o que é e como evitar · Kunanga',
    def: 'Operar mais do que o plano prevê: entradas sem o setup completo, ou várias seguidas para recuperar uma perda.',
    explicacao: [
      'Quase sempre aparece depois de uma perda ou de um dia parado, e quase sempre custa dinheiro, porque as operações extra não cumprem as regras que dão vantagem ao modelo.',
      'O remédio mais simples é um número máximo de operações por dia, escrito antes de abrir a plataforma, e uma pausa obrigatória quando ele é atingido.'
    ],
    noTerminal: 'Em Editar perfil defines o máximo de operações por dia e os minutos de pausa. Quando chegas ao máximo, o registo da operação seguinte pede uma pausa com contagem decrescente. O Dashboard também mostra o hábito que mais te custa em R, como entrar sem cumprir a checklist.',
    relacionados: ['perda-diaria-maxima', 'z-score', 'risco-por-operacao']
  }
];

export const termo = (slug) => TERMOS.find((t) => t.slug === slug);
