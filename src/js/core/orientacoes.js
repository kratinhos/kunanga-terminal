/* ==========================================================================
   ORIENTAÇÕES: o texto dos materiais da Biblioteca.

   A chave é o título do material (a lista está em core/seed.js): as pastas que
   já existem guardam o título e um id diferente em cada aluno. Mudar um título
   aqui obriga a mudá-lo lá, e há um teste que confirma os dois.

   `ir` é a página do terminal onde se aplica o que se leu.

   Contratos e horários: especificações do CME Group, lidas a 27 de dezembro de
   2026. Os limites (0,5% a 1%, dois losses, −5R) são os dos ebooks da Kunanga.
   ========================================================================== */
(function (KA) {
  'use strict';

  const linha = (c, tag) => `<tr>${c.map((x) => `<${tag}>${x}</${tag}>`).join('')}</tr>`;
  const tabela = (cab, linhas) => `<div class="or-tabela"><table><thead>${linha(cab, 'th')}</thead><tbody>${linhas.map((l) => linha(l, 'td')).join('')}</tbody></table></div>`;
  const passos = (l) => `<ol>${l.map((x) => `<li>${x}</li>`).join('')}</ol>`;
  const pontos = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  const nota = (titulo, texto) => `<div class="or-nota"><b>${titulo}</b><p>${texto}</p></div>`;
  /* Para ir marcando enquanto se lê. Não fica guardado: cada operação começa do zero. */
  const marcar = (l) => `<div class="or-marcar">${l.map(([t, x]) => `<label><input type="checkbox"><span><b>${t}</b>${x}</span></label>`).join('')}</div>`;
  const termos = (l) => `<dl class="or-termos">${l.map(([t, x]) => `<div><dt>${t}</dt><dd>${x}</dd></div>`).join('')}</dl>`;

  KA.ORIENTACOES = {

    'Introdução aos futuros e ao valor do tick': { ir: ['modelos', 'Ver os meus ativos'], corpo: `
      <p>Um contrato de futuros é um acordo para comprar ou vender uma coisa numa data marcada, a um preço combinado hoje. Negoceia-se em bolsa e o tamanho é igual para toda a gente. Quem faz day trade quase nunca chega à data: abre e fecha no mesmo dia e fica com a diferença de preço.</p>
      <p>O preço de um futuro anda aos degraus. Ao degrau mais pequeno chama-se <b>tick</b>, e cada contrato diz quanto vale o seu em dólares. Tens de saber esse número de cor, porque é ele que te diz quanto perdes se o stop for tocado.</p>
      ${tabela(['Contrato', 'O que é', 'Tick', 'Vale', 'Um ponto inteiro'], [
        ['MES', 'Micro S&amp;P 500', '0,25', '$1,25', '$5'],
        ['MNQ', 'Micro Nasdaq 100', '0,25', '$0,50', '$2'],
        ['MGC', 'Micro ouro', '0,10', '$1', '$10'],
        ['MCL', 'Micro petróleo', '0,01', '$1', '$100']])}
      <p>O ES e o NQ são os irmãos grandes do MES e do MNQ e valem dez vezes mais: $12,50 e $5 por tick. É fácil enganares-te na plataforma e abrires o grande a pensar que é o micro, por isso confirma sempre a letra M antes de enviares a ordem.</p>
      <h4>A conta que vais fazer em todas as operações</h4>
      <p>Divide a distância do stop pelo tamanho do tick e multiplica pelo valor do tick. Um stop de 8 pontos no MES são 32 ticks, porque 8 ÷ 0,25 = 32. A $1,25 cada um, arriscas $40 por contrato, mais a comissão.</p>
      <p>No MNQ, um stop de 30 pontos são 120 ticks, que custam $60. O número de pontos é muito maior do que no MES e o risco nem chega ao dobro. Comparar stops de contratos diferentes em pontos não serve para nada; compara em dólares.</p>
      ${nota('Experimenta', 'Quanto arriscas num contrato de MGC com um stop de 4,50? E num de MCL com um stop de 0,25? As respostas são $45 e $25. Se não te deram isto, volta à tabela e refaz.')}` },

    'Margens, alavancagem e horários de negociação': { ir: ['contas', 'Abrir as minhas contas'], corpo: `
      <p>Para abrires um futuro não pagas o contrato inteiro. Deixas uma parte de lado como garantia, e essa parte é a <b>margem</b>. O CME, a bolsa onde estes contratos se negoceiam, diz que costuma ficar entre 3% e 12% do valor do contrato.</p>
      <p>Com o S&amp;P 500 a 7 000 pontos, um MES controla $35 000, porque cada ponto vale $5. Se a margem for de $2 500, estás a mexer em catorze vezes o que deixaste de lado. Chama-se a isto <b>alavancagem</b>. O valor da margem é um exemplo: a bolsa muda-o quando o mercado fica mais agitado.</p>
      ${tabela(['Nome', 'O que quer dizer'], [
        ['Margem inicial', 'O que precisas de ter para abrir'],
        ['Margem de manutenção', 'O mínimo que tens de manter enquanto a posição está aberta'],
        ['Margem intradiária', 'Um valor mais baixo que muitas corretoras pedem a quem fecha no mesmo dia'],
        ['Margin call', 'O aviso de que desceste do mínimo. Pões dinheiro ou fecham-te a posição']])}
      <h4>A margem não te diz quantos contratos deves abrir</h4>
      <p>Imagina uma conta de $500 numa corretora que pede $50 por MES durante o dia. A plataforma deixa-te abrir vários. Com um só, um movimento de 40 pontos contra ti leva $200, que são 40% da conta. O índice faz isso em muitos dias normais. Quem decide o tamanho é o risco que aceitas perder, e a margem só diz se a corretora te deixa.</p>
      <h4>Horas, em Luanda</h4>
      <p>Angola não muda a hora e os Estados Unidos mudam. Por isso os horários andam uma hora para trás entre março e novembro.</p>
      ${tabela(['', 'Novembro a março', 'Março a novembro'], [
        ['Futuros abrem a semana', 'Segunda, 00h', 'Domingo, 23h'],
        ['Pausa de todos os dias', '23h às 00h', '22h às 23h'],
        ['Bolsa de Nova Iorque abre', '15h30', '14h30'],
        ['Bolsa de Nova Iorque fecha', '22h', '21h'],
        ['Futuros fecham a semana', 'Sexta, 23h', 'Sexta, 22h']])}
      <p>Isto vale para os índices. Nos feriados americanos a bolsa fecha mais cedo ou nem abre, e isso vem no calendário económico. Não deixes uma operação de day trade chegar à pausa: algumas corretoras fecham-na por ti e cobram por isso.</p>
      <p>Os contratos também têm data de fim. Os de índices acabam em março, junho, setembro e dezembro. Uns dias antes, os negócios passam para o contrato seguinte e tu passas também.</p>` },

    'Dimensionar a posição a partir do risco': { ir: ['contas', 'Abrir as minhas contas'], corpo: `
      <p>Muita gente escolhe primeiro o lote e depois vê onde cabe o stop. A ordem certa é a contrária. O gráfico diz onde a tua ideia deixa de fazer sentido, e é aí que fica o stop. Só depois calculas o tamanho.</p>
      ${passos([
        'Decide quanto aceitas perder. No pacote inicial da Kunanga é entre 0,5% e 1% da conta, e nunca mais de 2%.',
        'Marca o stop no gráfico e mede a distância até à entrada.',
        'Calcula quanto custa essa distância com o tamanho mais pequeno que podes abrir.',
        'Divide o que aceitas perder por esse custo e arredonda para baixo.'])}
      <h4>No forex</h4>
      <p>Tens $1 000 e arriscas 1%, ou seja, $10. O stop no EUR/USD está a 20 pips. Com 0,01 lotes cada pip vale $0,10, por isso 20 pips custam $2. A conta é 10 ÷ 2 = 5, e abres 0,05 lotes.</p>
      <h4>Nos futuros</h4>
      <p>Tens $5 000 e arriscas 1%, que são $50. O stop no MES está a 8 pontos, e 8 pontos custam $40 por contrato. A conta dá 1,25 e abres 1.</p>
      <p>Agora põe o stop a 12 pontos. Um contrato passa a custar $60 e o teu limite são $50. Não cabe, e portanto não há operação. Encurtar o stop para a conta dar certo é o erro mais comum aqui: o stop fica num sítio que não quer dizer nada e o preço toca-lhe por acaso.</p>
      ${nota('Porque é que se arredonda para baixo', 'A conta deu 1,25 e não existe um quarto de contrato. Se abrires 2, arriscas $80, que são 1,6% da conta. Fazes isso uma vez e parece pouco. Fazes sempre e já não estás a usar a regra que escreveste.')}
      <p>Se tiveres duas operações abertas, soma os riscos. Buy em EUR/USD e buy em GBP/USD são quase a mesma aposta contra o dólar, e perdem muitas vezes ao mesmo tempo.</p>
      <p>A <a href="/ferramentas/calculadora-de-risco/" target="_blank" rel="noopener">calculadora de risco</a> faz estas contas. Faz as primeiras dez à mão na mesma, para notares quando o resultado não bate certo.</p>` },

    'Limite diário de perda: porquê e como': { ir: ['contas', 'Pôr o limite na minha conta'], corpo: `
      <p>O limite diário é o que podes perder num dia antes de fechares a plataforma. No pacote inicial são <b>dois losses, ou −2R</b>. Um R é o que arriscas numa operação: se arriscas 1%, −2R são cerca de 2% da conta.</p>
      <h4>Vais lá chegar muitas vezes</h4>
      <p>Uma estratégia que acerta 40% das vezes perde as duas primeiras operações do dia em 36% dos dias em que faz duas. Chegar ao limite é normal e não quer dizer que a estratégia deixou de funcionar. Serve para que um dia desses custe 2% e acabe ali.</p>
      ${tabela(['Losses seguidos a 1%', 'Perdeste', 'Precisas de ganhar para voltar'], [
        ['2', '2,0%', '2,0%'], ['4', '3,9%', '4,1%'], ['6', '5,9%', '6,2%'], ['10', '9,6%', '10,6%']])}
      <p>A tabela supõe que manténs o mesmo risco. Num dia mau quase ninguém mantém. Dois investigadores, Coval e Shumway, viram que os traders profissionais de Chicago que perdiam de manhã tinham cerca de 16% mais probabilidade de arriscar acima da média à tarde.</p>
      <h4>Como se cumpre</h4>
      ${passos([
        'Escreve o número antes de abrires o gráfico. Em R, para valer com qualquer saldo.',
        'Ao segundo loss, regista as duas operações e fecha a sessão no computador e no telemóvel.',
        'Manda uma mensagem ao teu mentor ou a um colega: “dois losses, acabei”.',
        'Se a plataforma ou a corretora deixar bloquear a conta quando chegas ao limite, liga essa opção.'])}
      <p>O que não resulta é ficar só a ver. Com o gráfico aberto acabas por encontrar uma entrada.</p>
      ${nota('Se operas numa mesa', 'O teu limite tem de ser mais apertado do que o dela. Numa conta com 5% de perda diária máxima, parar aos 2% deixa-te longe da regra que fecha a conta. Confirma também como é que a mesa mede o dia, porque algumas contam as posições ainda abertas.')}
      <p>Há também um limite para a semana, de −5R. Quando lá chegas, voltas na segunda, depois de releres o journal.</p>` },

    'O custo real de vingar uma perda': { ir: ['journal', 'Abrir o Journal'], corpo: `
      <p>Uma operação de vingança é a que abres para recuperar a anterior. Não havia sinal, ou havia um que noutro dia não aceitavas. Costuma vir minutos depois do loss e com um lote maior.</p>
      <p>Vê um exemplo inventado. O plano dizia 1R de risco e a primeira operação perdeu. A pessoa voltou a entrar com o dobro e perdeu. Depois entrou com o triplo e perdeu outra vez.</p>
      ${tabela(['Operação', 'Estava no plano?', 'Resultado', 'O dia vai em'], [
        ['1.ª', 'Sim', '−1R', '−1R'], ['2.ª', 'Não', '−2R', '−3R'], ['3.ª', 'Não', '−3R', '−6R']])}
      <p>O loss do plano custou 1R. A vingança custou 5R. Se a estratégia ganha em média 0,2R por operação, são precisas 25 operações bem feitas para voltar ao mesmo sítio. Com oito sinais por mês, dá uns três meses de trabalho para pagar uma hora.</p>
      <h4>E quando a vingança ganha</h4>
      <p>É pior. Aprendes que resulta, e da próxima vez entras mais depressa e com mais. No journal, essa operação vai para a pilha das que quebraram o plano, mesmo que tenha dado lucro.</p>
      <h4>Depois de um loss</h4>
      ${passos([
        'Escreve a operação no journal, com o print, antes de olhares para outro gráfico.',
        'Levanta-te e sai da sala durante 20 minutos.',
        'Quando voltares, pergunta: “abria esta operação se a anterior tivesse sido um gain?”. Se demorares a responder, a resposta é não.'])}
      <p>Descobre também como é que o teu corpo avisa. Há quem fique com a cara quente, quem aperte o maxilar e quem mude de H1 para M1 à procura de qualquer coisa. Quando deres por isso, já não estás a ler o gráfico.</p>
      ${nota('Faz esta conta com as tuas', 'Procura no Journal as operações que abriste menos de meia hora depois de um loss. Soma os R de todas. Esse total é quanto a vingança já te custou.')}` },

    'Rotina antes da abertura': { ir: ['dashboard', 'Escrever o plano de hoje'], corpo: `
      <p>A rotina serve para chegares à hora de operar com as decisões já tomadas. São 15 minutos, sempre pela mesma ordem, antes do horário que escolheste. Se operas a abertura de Nova Iorque, às 14h30 ou 15h30 de Luanda conforme a época do ano, começas um quarto de hora antes.</p>
      ${passos([
        '<b>Dá um número ao teu estado,</b> de 0 (calmo) a 10 (zangado, eufórico ou aflito). De 4 a 6 operas com metade do risco. Com 7 ou mais, hoje não operas.',
        '<b>Vê o calendário económico</b> e escreve as horas das notícias fortes. Não abres nada 30 minutos antes nem 30 minutos depois.',
        '<b>Marca o gráfico,</b> do prazo maior para o menor: direção, zonas, máximo e mínimo do dia anterior.',
        '<b>Escreve dois cenários.</b> Por exemplo: “se o preço vier a esta zona e rejeitar, procuro buy; se fechar abaixo, não faço nada”.',
        '<b>Põe alertas</b> nos níveis e sai da frente do ecrã.',
        '<b>Lê o teu plano,</b> incluindo a linha do erro que mais repetes.'])}
      <h4>Porque é que os alertas contam tanto</h4>
      <p>Quem fica três horas a olhar para velas de um minuto acaba por ver um sinal, porque a cabeça não aguenta tanto tempo sem encontrar alguma coisa. Com alertas, vais ao gráfico quando o preço chega onde tu mandaste.</p>
      <h4>O telemóvel</h4>
      <p>Tira-o da mesa e fecha os grupos. A opinião de outra pessoa, lida dez minutos antes da abertura, só te faz duvidar do que acabaste de escrever.</p>
      ${nota('Nos dias em que chegas atrasado', 'Sem rotina não há operações. Faz a rotina na mesma, para manteres o costume, e fica a ver.')}
      <p>No Dashboard, a coluna da direita tem “O plano” e a checklist. Escreve lá os dois cenários, e à noite comparas com o que fizeste.</p>` },

    'Como montar uma amostra de backtest': { ir: ['backtesting', 'Abrir o Backtesting'], corpo: `
      <p>Fazer backtest é percorrer o passado e registar o que a tua estratégia teria feito. O conjunto de operações que recolhes é a <b>amostra</b>. Se for pequena ou escolhida a dedo, os números saem bonitos e não te dizem nada sobre o mês que vem.</p>
      ${passos([
        '<b>Escreve as regras primeiro:</b> ativo, horário, condição, entrada, stop e alvo. Se duas pessoas lerem e marcarem entradas diferentes, ainda falta escrever alguma coisa.',
        '<b>Escolhe o período antes de o veres.</b> Por exemplo, de janeiro a junho. Se escolheres depois, vais ficar com os meses que te agradam.',
        '<b>Avança vela a vela,</b> sem ver o que vem a seguir. O modo de repetição do TradingView faz isto.',
        '<b>Regista todos os sinais,</b> também os que perderam e os que te pareceram feios. Se cumpria as regras, entra.',
        '<b>Desconta os custos.</b> Um pip de spread com um stop de 20 pips tira 0,05R a cada operação. Em 30 operações são 1,5R.',
        '<b>Não mudes nada a meio.</b> Se mudares uma regra, começa uma amostra nova.'])}
      <h4>Quantas operações</h4>
      <p>Imagina uma estratégia que acerta mesmo 40% das vezes. O acerto que vês na folha depende de quantas operações fizeste:</p>
      ${tabela(['Operações', 'Em 95% das amostras vês entre'], [['30', '23% e 57%'], ['100', '31% e 50%'], ['300', '34% e 46%']])}
      <p>Com 30, a mesma estratégia pode parecer péssima ou excelente. Trinta chegam para perceberes se as regras estão claras e se as consegues cumprir. Para acreditares nos números, aponta para 100.</p>
      <h4>Mercados diferentes</h4>
      <p>Cem operações tiradas de dois meses de tendência só te falam de tendência. Escolhe um período que tenha subidas, descidas e semanas de lado. Escreve em cada operação qual era o caso, para depois poderes separar.</p>
      ${nota('Guarda uma parte', 'Usa os primeiros dois terços do período para afinar as regras. No último terço não mexas em nada e vê se o resultado se parece. Se só funcionava na primeira parte, estavas a decorar o passado.')}` },

    'Ler as estatísticas sem enganar-se': { ir: ['analise', 'Abrir a Análise'], corpo: `
      <p>É fácil ler nos números aquilo que queremos ver. Começa por estes quatro, sempre juntos.</p>
      ${tabela(['Número', 'O que responde'], [
        ['Expectativa', 'Quanto ganho ou perco, em média, por operação'],
        ['Fator de lucro', 'Quantos dólares ganhei por cada dólar perdido'],
        ['Drawdown máximo', 'Qual foi a maior queda desde o ponto mais alto'],
        ['Número de operações', 'Quanto posso confiar nos outros três']])}
      <h4>A taxa de acerto sozinha não diz nada</h4>
      <p>Quem acerta 40% com alvos de 2R ganha em média 0,2R por operação. Quem acerta 70% e perde 3R de cada vez que falha, a ganhar 1R quando acerta, perde 0,2R por operação. O segundo sente-se muito melhor durante a semana e tem a conta a descer.</p>
      <h4>Tira a melhor operação</h4>
      <p>Uma folha com 30 operações e +6R parece boa. Se uma delas foi de +8R, as outras 29 perderam 2R. Volta a fazer a conta sem a melhor. Se o lucro desaparecer, ainda não tens uma estratégia, tens uma operação.</p>
      <h4>Cuidado com o que escolheste depois de ver</h4>
      <p>Pega numa regra sem vantagem nenhuma, que ganha ou perde como uma moeda ao ar. A probabilidade de acertar 20 ou mais em 30 é de cerca de 5%. Agora experimenta 20 variações: a probabilidade de pelo menos uma chegar lá sobe para 64%. Quem testa muitas versões encontra sempre uma que parece ótima. Antes de acreditares nela, testa-a em operações que ainda não viste.</p>
      <p>Acontece o mesmo quando divides a folha em pedaços. “À terça, no MNQ, das 15h às 16h, ganho sempre” pode ser verdade com quatro operações e não quer dizer nada.</p>
      ${nota('Antes de mudares alguma coisa', 'Separa primeiro as operações que cumpriram o plano das que não cumpriram. Se as primeiras ganham, a estratégia está bem e o que tens de corrigir é a execução. Se também perdem ao fim de 50, volta aos testes.')}
      <p>Muda uma regra de cada vez e escreve a data em que a mudaste. Assim, daqui a 50 operações, sabes o que fez diferença.</p>` },

    'Checklist de pré-operação': { ir: ['journal', 'Registar a operação'], corpo: `
      <p>Lê estas linhas antes de carregares no botão, de preferência em voz alta. São as cinco da checklist do terminal, com o que cada uma quer dizer. Com quatro em cinco não entras.</p>
      ${marcar([
        ['O modelo estava na minha lista validada', 'Tens este modelo escrito e testado. Se o descobriste hoje, vai para o backtest.'],
        ['Operei dentro da janela habitual', 'Estás no horário do teu plano. Fora dele o preço costuma andar de outra maneira.'],
        ['Risco por operação dentro do limite', 'Calculaste o tamanho para este stop, e a soma com o que já tens aberto não passa de 2%.'],
        ['Stop definido antes de entrar', 'Está num sítio que o gráfico justifica e vai entrar na plataforma junto com a ordem.'],
        ['Sem evento de alto impacto por perto', 'Não sai nenhuma notícia forte nos próximos 30 minutos.']])}
      <h4>Mais duas perguntas, só para ti</h4>
      ${marcar([
        ['Abria esta operação se a anterior tivesse sido um gain?', 'Se a resposta demora, estás a tentar recuperar.'],
        ['Ainda não cheguei ao limite do dia?', 'Com dois losses o dia acabou, por muito bom que o sinal seja.']])}
      <h4>Logo depois de entrares</h4>
      ${pontos([
        'Confirma que o stop e o alvo estão mesmo na plataforma.',
        'Tira o print e escreve a razão da entrada no Journal.',
        'Responde já se cumpriste o plano. Depois de saberes o resultado, a resposta vem viciada.'])}
      ${nota('Quando dás por ti a negociar com a lista', 'Se estás a dizer que uma linha “é quase sim”, já tens a resposta. Escreve no Journal que ficaste de fora e porquê. Ficar de fora também é uma decisão e merece registo.')}
      <p>As marcas desta página não ficam guardadas. As que contam são as que pões no registo da operação.</p>` },

    'Checklist de revisão semanal': { ir: ['semanal', 'Fazer o balanço da semana'], corpo: `
      <p>Reserva meia hora na sexta à noite ou no sábado, com o mercado fechado. Não abras gráficos à procura de sinais. Vais só ler o que escreveste durante a semana.</p>
      ${marcar([
        ['As operações estão todas registadas', 'Compara com o histórico da plataforma. A que falta costuma ser a que te custa mais ver.'],
        ['Somei os R da semana', 'Em R e não em dinheiro, para poderes comparar com outras semanas.'],
        ['Separei em duas pilhas', 'De um lado as que cumpriram o plano, do outro as que não cumpriram. Soma os R de cada uma.'],
        ['Escolhi a pior decisão', 'Pode ter dado lucro. Escreve-a numa frase, com o dia e a hora.'],
        ['Escolhi a melhor decisão', 'Pode ter sido um loss bem feito ou um dia em que ficaste de fora.'],
        ['Vi os prints das entradas', 'Todos seguidos. Os erros repetidos notam-se logo.'],
        ['Contei os dias com rotina', 'Se faltaram, escreve o que aconteceu nesses dias.'],
        ['Escrevi uma regra para a semana que vem', 'Só uma, do tipo “se acontecer isto, faço aquilo”.'],
        ['Mostrei o journal a alguém', 'Ao mentor ou a um colega, com tudo lá dentro.']])}
      <h4>O que as duas pilhas te dizem</h4>
      ${tabela(['As que cumpriram', 'As que não cumpriram', 'O que fazes'], [
        ['Ganham', 'Perdem', 'Não mexas na estratégia. Trabalha a execução'],
        ['Perdem', 'Perdem', 'Espera por 50 operações cumpridas. Se continuar, volta aos testes'],
        ['Perdem', 'Ganham', 'Desconfia. Costuma ser sorte de poucas operações'],
        ['Ganham', 'Ganham', 'Cumpre na mesma. A segunda pilha não se consegue repetir']])}
      <p>Uma semana tem poucas operações e pode enganar. Soma as últimas quatro antes de tirares conclusões.</p>
      <p>A página Semanal, dentro do Journal, já junta os números e guarda o balanço: se cumpriste o foco, o que repetir, o que parar e o foco da semana seguinte.</p>` },

    'Glossário da academia': { ir: null, corpo: `
      <p>As palavras que mais vais ouvir nas aulas. Muitas ficam em inglês porque é assim que aparecem nas plataformas. As que têm contas estão explicadas com exemplos no <a href="/dicionario/" target="_blank" rel="noopener">dicionário de trading</a>.</p>
      ${termos([
        ['Alavancagem', 'Controlar uma posição maior do que o dinheiro que tens na conta.'],
        ['Backtest', 'Testar uma estratégia no passado e registar o que teria acontecido.'],
        ['Banca', 'O dinheiro que separaste para operar.'],
        ['Break-even', 'Sair sem ganhar nem perder. Pôr o stop em break-even é movê-lo para o preço de entrada.'],
        ['Buy e sell', 'Comprar, para ganhar com a subida, e vender, para ganhar com a descida.'],
        ['Drawdown', 'Quanto a conta caiu desde o ponto mais alto.'],
        ['Expectativa', 'O que ganhas ou perdes, em média, por operação. Em inglês, expectancy.'],
        ['Fator de lucro', 'O total ganho a dividir pelo total perdido. Acima de 1 há lucro.'],
        ['Fair Value Gap (FVG)', 'A zona que três velas seguidas deixam por preencher quando o preço anda depressa.'],
        ['FOMO', 'Medo de ficar de fora. É o que te faz entrar tarde.'],
        ['Gain e loss', 'Uma operação que ganhou e uma que perdeu.'],
        ['Journal', 'O registo de todas as operações, com print, razão, sentimento e resultado.'],
        ['Killzone', 'O horário do dia em que costuma haver mais movimento, como as aberturas de Londres e de Nova Iorque.'],
        ['Liquidez', 'As ordens que estão à espera num preço. Há muita acima dos topos e abaixo dos fundos.'],
        ['Lote', 'A medida do tamanho no forex. Um lote são 100 000 unidades da primeira moeda do par.'],
        ['Margem', 'O dinheiro que a corretora reserva enquanto a posição está aberta.'],
        ['Order Block', 'A última vela contrária antes de um movimento forte, usada como zona de interesse.'],
        ['Overtrading', 'Operar mais do que o plano prevê.'],
        ['Pip', 'A unidade de preço no forex. Quase sempre a quarta casa decimal; nos pares com o iene, a segunda.'],
        ['POI', 'Ponto de interesse: a zona onde esperas pelo preço.'],
        ['Premium e discount', 'A metade cara e a metade barata de um intervalo de preços.'],
        ['Prop firm ou mesa', 'Empresa que te dá uma conta depois de uma avaliação paga e fica com parte do lucro.'],
        ['R', 'O risco de uma operação. Se arriscas $10 e ganhas $20, ganhaste 2R.'],
        ['Risco e retorno', 'A distância até ao stop comparada com a distância até ao alvo, como 1:2.'],
        ['Setup ou modelo', 'As condições que têm de se juntar para entrares.'],
        ['Spread', 'A diferença entre o preço de compra e o de venda. Pagas sempre.'],
        ['Stop loss (SL)', 'A ordem que fecha a posição quando a ideia falhou.'],
        ['Take profit (TP)', 'A ordem que fecha a posição no alvo.'],
        ['Tick', 'O degrau mais pequeno do preço de um futuro.'],
        ['Trailing stop', 'Um stop que acompanha o preço enquanto a operação ganha.']])}
      <p>Se ouvires numa aula uma palavra que não está aqui, pergunta ao mentor.</p>` },

    'Regras da mesa de estudantes': { ir: ['journal', 'Abrir o Journal'], corpo: `
      <p>Estas são as regras para operares como estudante da Kunanga. Valem para as operações em demo do curso e para as 30 com que se conclui o pacote inicial. O que se avalia é se as cumpriste. O dinheiro que a conta demo ganhou ou perdeu não conta.</p>
      <h4>Risco</h4>
      ${tabela(['Limite', 'Quanto', 'Quando lá chegas'], [
        ['Numa operação', '0,5% a 1%, máximo 2%', 'O stop fecha'],
        ['Tudo o que tens aberto', '2% no total', 'Não abres mais nada'],
        ['Num dia', 'Dois losses, −2R', 'Fechas a plataforma até amanhã'],
        ['Numa semana', '−5R', 'Voltas na segunda, depois de releres o journal'],
        ['Desde o ponto mais alto', '−10R', 'Passas a metade do risco'],
        ['Desde o ponto mais alto', '−15R', 'Paras e voltas aos testes']])}
      <h4>Em todas as operações</h4>
      ${pontos([
        'O stop está marcado antes de entrares e só pode mexer para reduzir a perda.',
        'A checklist está completa. Se falta um ponto, ficas de fora.',
        'Não abres nada 30 minutos antes nem 30 minutos depois de uma notícia forte.',
        'A operação vai para o Journal no próprio dia, com print, razão e resultado em R.'])}
      <h4>O que põe as 30 operações a zero</h4>
      ${passos(['Mexer no stop para perder mais.', 'Passar o risco máximo.', 'Esconder um loss.'])}
      <p>Um loss escrito com honestidade não te atrasa em nada. Quem cumpriu tudo e perdeu passa. Quem ganhou com o stop afastado recomeça.</p>
      <h4>Com os outros</h4>
      ${pontos([
        'Não aceitas dinheiro de ninguém para operar.',
        'Não dás sinais nem publicas resultados enquanto não acabares as 30 operações.',
        'Podes discordar da análise de um colega. Mostra o gráfico e a razão.',
        'Se não consegues parar, dizes ao mentor nesse mesmo dia. Isso não te tira do curso.'])}
      <p>Se tiveres dúvidas sobre um caso que não está aqui, pergunta ao teu mentor antes de operar.</p>` }
  };

  /** A orientação de um material, com o tempo de leitura a 200 palavras por minuto. */
  KA.orientacao = (titulo) => {
    const o = KA.ORIENTACOES[titulo];
    if (!o) return null;
    const palavras = o.corpo.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    return { corpo: o.corpo, ir: o.ir, minutos: Math.ceil(palavras / 200) };
  };
})(window.KA = window.KA || {});
