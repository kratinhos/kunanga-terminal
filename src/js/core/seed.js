/* ==========================================================================
   SEED — dados de demonstração da primeira utilização.
   Determinístico: o ecrã inicial é sempre o mesmo.
   Apagar este ficheiro (e a chamada em state.carregar) deixa o terminal vazio.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;

  /* Gerador determinístico (mulberry32). */
  function rng(semente) {
    return function () {
      semente |= 0; semente = semente + 0x6D2B79F5 | 0;
      let t = Math.imul(semente ^ semente >>> 15, 1 | semente);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const ATIVOS = [
    { codigo: 'MNQ', nome: 'Micro Nasdaq 100', classe: 'Índices', base: 17250, passo: 0.25, notas: 'Rápido na primeira hora de Nova Iorque. Exige stop mais largo do que parece.' },
    { codigo: 'MES', nome: 'Micro S&P 500',    classe: 'Índices', base: 5100,  passo: 0.25, notas: 'Mais calmo do que o MNQ. Bom para aprender gestão sem pânico.' },
    { codigo: 'MGC', nome: 'Micro Ouro',       classe: 'Metais',  base: 2350,  passo: 0.10, notas: 'Reage a notícias de taxas de juro. Cuidado com a abertura de Londres.' },
    { codigo: 'MCL', nome: 'Micro Petróleo',   classe: 'Energia', base: 78.4,  passo: 0.01, notas: 'Inventários à quarta-feira. Fora da minha janela nesse dia.' }
  ];

  const MODELOS = [
    {
      nome: 'Varrimento de liquidez', tipo: 'Reversão', estado: 'Validado',
      tese: 'O mercado procura ordens paradas acima de um topo ou abaixo de um fundo antes de seguir na direção contrária.',
      entrada: 'Depois do varrimento do extremo anterior, esperar a vela de reação fechar e entrar na correção seguinte.',
      invalidacao: 'Stop acima do extremo varrido. Se o preço aceitar do outro lado, a tese morreu.',
      alvo: 'Primeiro alvo na liquidez oposta do intervalo; parcial a 2R e o resto com a estrutura.',
      ativos: ['MNQ', 'MES'], timeframes: ['1m', '5m'], janelas: ['Nova Iorque manhã']
    },
    {
      nome: 'Abertura em impulso', tipo: 'Continuação', estado: 'Validado',
      tese: 'Quando a abertura sai com força e não volta ao preço de abertura, o dia tende a expandir nessa direção.',
      entrada: 'Primeira correção que respeite a média de 20 nos primeiros 30 minutos.',
      invalidacao: 'Regresso ao preço de abertura anula a ideia.',
      alvo: 'Medida do primeiro impulso projetada a partir da correção.',
      ativos: ['MNQ', 'MES'], timeframes: ['5m'], janelas: ['Nova Iorque manhã']
    },
    {
      nome: 'Reconquista da VWAP', tipo: 'Retorno à média', estado: 'Em teste',
      tese: 'Depois de um afastamento exagerado, o preço tende a voltar à VWAP e a testá-la pelo outro lado.',
      entrada: 'Fecho acima da VWAP após duas tentativas falhadas abaixo.',
      invalidacao: 'Novo fecho abaixo da VWAP com volume.',
      alvo: 'Extremo do dia anterior.',
      ativos: ['MGC', 'MES'], timeframes: ['5m', '15m'], janelas: ['Londres', 'Nova Iorque tarde']
    },
    {
      nome: 'Bloco de mitigação', tipo: 'Continuação', estado: 'Em teste',
      tese: 'A zona onde a última tentativa contrária foi absorvida costuma segurar o preço na segunda visita.',
      entrada: 'Retorno à zona com vela de rejeição.',
      invalidacao: 'Fecho do outro lado da zona.',
      alvo: '2R fixo enquanto a amostra for pequena.',
      ativos: ['MNQ'], timeframes: ['1m', '5m'], janelas: ['Nova Iorque manhã', 'Nova Iorque tarde']
    }
  ];

  const CONDICOES_USO = ['Tendência de alta', 'Tendência de baixa', 'Acumulação em intervalo',
                         'Expansão de volatilidade', 'Reversão após varrimento'];

  const BEM = [
    'Esperei a confirmação em vez de antecipar a entrada.',
    'Respeitei o stop inicial sem o alargar.',
    'Só operei depois do primeiro impulso da abertura.',
    'Fechei no alvo planeado, sem correr atrás do movimento.',
    'Segui o plano escrito do início ao fim.'
  ];
  const MAL = [
    'Entrei antes do fecho da vela de confirmação.',
    'Aumentei o tamanho depois de uma perda.',
    'Operei fora da minha janela habitual.',
    'Saí cedo por desconforto, não por sinal técnico.',
    'Não anotei o contexto antes de entrar.'
  ];
  const MELHORAR = [
    'Marcar os níveis na véspera, antes da abertura.',
    'Parar ao fim de duas perdas seguidas.',
    'Manter o mesmo tamanho durante toda a semana.',
    'Rever a operação no próprio dia, não no fim da semana.',
    'Fotografar sempre a saída, não só a entrada.'
  ];
  const NOTAS_BT = [
    'Padrão claro nas primeiras duas horas; perde qualidade depois do almoço.',
    'A maioria das perdas veio de entradas sem varrimento prévio.',
    'Resultado estável quando o alvo é fixo em 2R.',
    'Sessão testada em dias de notícia. Evitar repetir.',
    'Amostra pequena, precisa de mais repetições antes de concluir.'
  ];

  const MATERIAIS = [
    ['Introdução aos futuros e ao valor do tick', 'Futuros', 'Lido'],
    ['Margens, alavancagem e horários de negociação', 'Futuros', 'Lido'],
    ['Dimensionar a posição a partir do risco', 'Gestão de Risco', 'Lido'],
    ['Limite diário de perda: porquê e como', 'Gestão de Risco', 'Em progresso'],
    ['O custo real de vingar uma perda', 'Psicologia', 'Lido'],
    ['Rotina antes da abertura', 'Psicologia', 'Em progresso'],
    ['Como montar uma amostra de backtest', 'Backtesting', 'Lido'],
    ['Ler as estatísticas sem enganar-se', 'Backtesting', 'Pendente'],
    ['Checklist de pré-operação', 'Checklists', 'Lido'],
    ['Checklist de revisão semanal', 'Checklists', 'Em progresso'],
    ['Glossário da academia', 'PDFs Gerais', 'Pendente'],
    ['Regras da mesa de estudantes', 'PDFs Gerais', 'Pendente']
  ];

  /**
   * Gera um gráfico de demonstração em SVG (data URI), só para as operações
   * de exemplo terem registo visual. As imagens reais são carregadas pelo
   * estudante no formulário.
   */
  function graficoDemo(r, fase, alta) {
    const W = 420, H = 260, n = 30;
    let preco = 60, caminho = '', velas = '';
    const tendencia = alta ? 0.9 : -0.9;
    const ys = [];
    for (let i = 0; i < n; i++) {
      preco += (r() - 0.5) * 9 + tendencia;
      const y = H - 30 - u.clamp(preco, 5, 190);
      ys.push(y);
      const x = 20 + i * ((W - 40) / n);
      const alto = y - (4 + r() * 10), baixo = y + (4 + r() * 10);
      const sobe = r() > 0.45;
      const cor = sobe ? '#16C784' : '#F2416B';
      velas += `<line x1='${x.toFixed(1)}' x2='${x.toFixed(1)}' y1='${alto.toFixed(1)}' y2='${baixo.toFixed(1)}' stroke='${cor}' stroke-width='1'/>`
             + `<rect x='${(x - 3).toFixed(1)}' y='${(y - 4).toFixed(1)}' width='6' height='8' fill='${cor}' opacity='.85'/>`;
      caminho += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
    }
    const marca = { 'Análise': 'Contexto marcado', 'Entrada': 'Entrada + stop', 'Saída': 'Saída no alvo', 'Resultado': 'Depois do fecho' }[fase] || fase;
    const yMed = ys.reduce((s, y) => s + y, 0) / n;

    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}'>
      <rect width='${W}' height='${H}' fill='#0B1220'/>
      <g stroke='#1B2842' stroke-width='1'>
        ${[60, 110, 160, 210].map((y) => `<line x1='10' x2='${W - 10}' y1='${y}' y2='${y}'/>`).join('')}
      </g>
      <path d='${caminho}' fill='none' stroke='#01D7F9' stroke-width='1.2' opacity='.45'/>
      ${velas}
      <line x1='10' x2='${W - 10}' y1='${yMed.toFixed(1)}' y2='${yMed.toFixed(1)}' stroke='#0A62E4' stroke-dasharray='4 4'/>
      <text x='16' y='24' fill='#93A2BC' font-family='Inter,sans-serif' font-size='12'>${marca}</text>
      <text x='${W - 16}' y='24' text-anchor='end' fill='#64748F' font-family='Inter,sans-serif' font-size='11'>exemplo</text>
    </svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  KA.materiaisBase = () => MATERIAIS.map(([titulo, categoria], i) => ({
    id: u.uid(), titulo, categoria, estado: 'Pendente', data: u.diasAtras(70 - i * 5)
  }));

  /**
   * Gera o espaço de trabalho de um aluno.
   * @param {number} semente   — torna cada aluno diferente mas reproduzível
   * @param {number} empenho   — 0..1: quanto o aluno pratica e documenta
   */
  function gerarAluno(nome, semente, empenho, objetivo) {
    const r = rng(semente);
    const escolher = (a) => a[Math.floor(r() * a.length)];

    /* --- 90 dias de prática ---------------------------------------------- */
    const dias = [];
    for (let i = 89; i >= 0; i--) {
      const data = u.diasAtras(i);
      const dow = new Date(data).getDay();
      const fds = dow === 0 || dow === 6;
      const prob = (i <= 13 ? 1 : i < 35 ? (fds ? 0.6 : 0.94) : (fds ? 0.3 : 0.76)) * empenho;
      if (r() < prob) dias.push({ data, horas: fds ? 1 + Math.floor(r() * 2) : 1 + Math.floor(r() * 4) });
    }
    dias.sort((a, b) => a.data.localeCompare(b.data));

    /* --- Ativos e modelos ------------------------------------------------- */
    const ativos = ATIVOS.map((a) => ({
      id: u.uid(), codigo: a.codigo, nome: a.nome, classe: a.classe, notas: a.notas
    }));
    const modelos = MODELOS.map((m) => Object.assign({ id: u.uid() }, m));
    const nomesModelos = modelos.map((m) => m.nome);

    /* --- Operações completas ---------------------------------------------- */
    const nTrades = Math.round(22 * empenho);
    const trades = [];
    for (let i = 0; i < nTrades; i++) {
      const data = u.diasAtras(i < 7 ? i : 6 + Math.floor((i - 6) * 1.9));
      const info = escolher(ATIVOS);
      const modelo = escolher(nomesModelos);
      const compra = r() < 0.5;
      const ganho = r() < 0.6;
      const rr = ganho ? +(0.8 + r() * 2.4).toFixed(2) : -+(0.4 + r() * 0.8).toFixed(2);

      // Preços coerentes com o R registado.
      const risco = +(info.base * (0.0008 + r() * 0.0009)).toFixed(2);
      const entrada = +(info.base + (r() - 0.5) * info.base * 0.004).toFixed(2);
      const stop = +(entrada + (compra ? -risco : risco)).toFixed(2);
      const saida = +(entrada + (compra ? 1 : -1) * risco * rr).toFixed(2);

      // Disciplina: pior quando a operação foge ao plano.
      const desviou = r() < (0.05 + (1 - empenho) * 0.35);
      const plano = desviou ? (r() < 0.55 ? 'abandonado' : 'parcial') : 'seguido';
      const checklist = KA.CHECKS.map(() => r() < (desviou ? 0.5 : 0.5 + empenho * 0.45));

      const desconfortavel = desviou || r() < 0.25;
      const emocao = desconfortavel
        ? escolher(['Ansioso', 'Impaciente', 'Medo de ficar de fora', 'A recuperar perda', 'Frustrado', 'Cansado'])
        : escolher(['Focado', 'Paciente', 'Calmo', 'Confiante']);
      /* Ao fecho, quem entrou desconfortável raramente sai tranquilo — e há
         sempre quem entre calmo e saia a morder as unhas. */
      const emocaoSaida = ganho
        ? escolher(desconfortavel ? ['Aliviado', 'Confiante'] : ['Satisfeito', 'Confiante', 'Satisfeito'])
        : escolher(desconfortavel ? ['Frustrado', 'Arrependido'] : ['Frustrado', 'Neutro']);

      const fases = KA.fasesVazias();
      if (i < Math.round(6 * empenho)) {                                        // as seis mais recentes ficam documentadas
        fases['Análise'] = [graficoDemo(r, 'Análise', compra)];
        fases['Entrada'] = [graficoDemo(r, 'Entrada', compra)];
        if (r() < 0.8) fases['Saída'] = [graficoDemo(r, 'Saída', compra)];
        if (r() < 0.6) fases['Resultado'] = [graficoDemo(r, 'Resultado', ganho)];
      } else if (i < Math.round(12 * empenho)) {
        fases['Entrada'] = [graficoDemo(r, 'Entrada', compra)];
      }

      trades.push({
        id: u.uid(), data,
        hora: String(9 + Math.floor(r() * 6)).padStart(2, '0') + ':' + String(Math.floor(r() * 60)).padStart(2, '0'),
        ativo: info.codigo,
        direcao: compra ? 'Compra' : 'Venda',
        modelo,
        janela: escolher(KA.JANELAS),
        contratos: 1 + Math.floor(r() * 2),
        precoEntrada: entrada, precoStop: stop, precoSaida: saida,
        r: rr,
        usd: Math.round(rr * (50 + Math.floor(r() * 4) * 25)),
        tempo: 5 + Math.floor(r() * 70),
        aberta: false,
        checklist, plano,
        condicao: escolher(CONDICOES_USO),
        emocao, emocaoSaida,
        confianca: desconfortavel ? 3 + Math.floor(r() * 4) : 6 + Math.floor(r() * 5),
        licao: r() < 0.8 ? escolher(MELHORAR) : '',
        fases
      });
    }
    /* Uma operação por fechar. Não é enfeite: quem abre o terminal pela
       primeira vez tem de ver que uma entrada se grava sozinha e que o fecho
       vem depois — e uma linha âmbar no topo da lista explica isso melhor do
       que qualquer texto de ajuda. */
    if (empenho > 0.45) {
      const info = escolher(ATIVOS);
      const compra = r() < 0.5;
      const risco = +(info.base * 0.0009).toFixed(2);
      const entrada = +(info.base + (r() - 0.5) * info.base * 0.003).toFixed(2);
      trades.push({
        id: u.uid(), data: u.hoje(),
        hora: String(9 + Math.floor(r() * 5)).padStart(2, '0') + ':' + String(Math.floor(r() * 60)).padStart(2, '0'),
        ativo: info.codigo,
        direcao: compra ? 'Compra' : 'Venda',
        modelo: escolher(nomesModelos),
        janela: escolher(KA.JANELAS),
        contratos: 1,
        precoEntrada: entrada,
        precoStop: +(entrada + (compra ? -risco : risco)).toFixed(2),
        precoSaida: null, r: null, usd: null, tempo: null,
        aberta: true, emDiferido: false,
        checklist: KA.CHECKS.map(() => r() < 0.85),
        plano: '',
        condicao: escolher(CONDICOES_USO),
        riscoPct: 0.5,
        emocao: escolher(['Focado', 'Paciente', 'Calmo']),
        motivo: 'Varrimento da liquidez e confirmação no timeframe de entrada.',
        emocaoSaida: '', confianca: 6 + Math.floor(r() * 3), licao: '',
        fases: KA.fasesVazias()
      });
    }

    trades.sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));

    /* --- Sessões de backtesting -------------------------------------------- */
    const sessoes = [];
    for (let i = 0; i < Math.round(10 * empenho); i++) {
      const ganhos = 5 + Math.floor(r() * 7);
      const perdas = 4 + Math.floor(r() * 7);
      sessoes.push({
        id: u.uid(),
        data: u.diasAtras(Math.floor(i * 3.1) + 1),
        ativo: escolher(ATIVOS).codigo,
        timeframe: escolher(['1m', '5m', '15m', '1h']),
        estrategia: escolher(nomesModelos),
        r: +(ganhos * (0.9 + r() * 0.8) - perdas).toFixed(2),
        ganhos, perdas,
        janela: escolher(KA.JANELAS),
        imagem: null,
        notas: escolher(NOTAS_BT)
      });
    }
    sessoes.sort((a, b) => b.data.localeCompare(a.data));

    /* --- Biblioteca -------------------------------------------------------- */
    const materiais = MATERIAIS.map(([titulo, categoria, estado], i) => ({
      id: u.uid(), titulo, categoria,
      estado: r() < empenho ? estado : 'Pendente',
      data: u.diasAtras(70 - i * 5)
    }));

    return Object.assign(KA.ALUNO_VAZIO(nome), {
      criado: u.diasAtras(88),
      perfil: { nome, foto: null, entrada: u.diasAtras(88), objetivo },
      ativos,
      modelos: empenho > 0.5 ? modelos : modelos.slice(0, 1),
      trades, sessoes, dias, materiais,
      metas: { horasSemana: 10, tradesSemana: 5, sessoesSemana: 3 },
      notas: []
    });
  }

  /* --- Programa de demonstração -------------------------------------------
     Substitui este bloco pelo currículo real da academia. A estrutura é
     sempre a mesma: pacote → fases → temas.
     ---------------------------------------------------------------------- */
  /* O programa vem de js/core/curriculo.js — é lá que se edita. */
  function gerarPrograma() {
    return KA.curriculos();
  }

  /* --- A turma de demonstração ------------------------------------------- */
  KA.seed = function seed() {
    const alunos = [
      gerarAluno('Ana Kiluanje', 20260806, 1,
        'Fechar 30 dias seguidos de journal antes de aumentar o tamanho.'),
      gerarAluno('Bruno Sacaia', 771203, 0.55,
        'Reduzir o número de operações por dia e cumprir a checklist.'),
      gerarAluno('Cátia Mbala', 431900, 0.28,
        'Criar o hábito: registar todos os dias de estudo.')
    ];
    alunos.forEach((a) => {
      KA.contas.garantirCredenciais(a);
      a.ultimoAcesso = null;
      a.certificados = [];
      a.notificacoes = [];
      if (KA.diarioDemo) KA.diarioDemo(a);
    });

    alunos[0].codigo = 'KA-ANA1';
    alunos[1].codigo = 'KA-BRU2';
    alunos[2].codigo = 'KA-CAT3';

    /* --- Programa, matrículas e aulas ------------------------------------ */
    const pacotes = gerarPrograma();

    // Configurações que distinguem os planos.
    /* Configuração por nome, não por posição: acrescentar um pacote ao
       catálogo mudava a ordem e a configuração ia parar ao pacote errado.
       Foi o que aconteceu quando entrou o Prime Setup 2 — e apagou-lhe a
       checklist do método. */
    const configurar = (nome, extra) => {
      const pk = pacotes.find((p) => p.nome === nome);
      if (pk) pk.config = Object.assign(KA.CONFIG_PACOTE(), pk.config || {}, extra);
    };
    configurar('Turma Principal', {
      aulas: 40, dias: 240,
      recursos: Object.assign(KA.CONFIG_PACOTE().recursos, { sessoes: false, lives: false })
    });
    configurar('DRTK Mentoria', { aulas: 16, dias: 120 });
    configurar('Prime Setup 2', { aulas: 24, dias: 180 });
    configurar('DRTK VIP Course', { aulas: null, dias: 365 });

    const base = pacotes[0];
    const temasDe = (p) => p.fases.flatMap((f) => f.modulos.flatMap((mo) => mo.temas.map((t) => t.id)));

    alunos[0].matricula = { pacoteId: base.id, inicio: u.diasAtras(88), pagamento: 'Pago', valor: '', notas: '' };
    alunos[1].matricula = { pacoteId: base.id, inicio: u.diasAtras(60), pagamento: 'Parcial', valor: '', notas: 'Segunda prestação combinada para o fim do mês.' };
    alunos[2].matricula = { pacoteId: base.id, inicio: u.diasAtras(24), pagamento: 'Pendente', valor: '', notas: '' };

    // Aulas dadas ao longo do tempo, cobrindo o programa por ordem.
    const aulas = [];
    const todosTemas = temasDe(base);
    const presentes = [
      [alunos[0].id, alunos[1].id, alunos[2].id],
      [alunos[0].id, alunos[1].id],
      [alunos[0].id, alunos[2].id],
      [alunos[0].id]
    ];
    let cursor = 0;
    const moduloDe = (temaId) => {
      for (const f of base.fases)
        for (const mo of f.modulos)
          if (mo.temas.some((t) => t.id === temaId)) return { f, mo };
      return null;
    };
    for (let i = 0; i < 12; i++) {
      const temas = todosTemas.slice(cursor, cursor + 3);
      cursor += 3;
      if (!temas.length) break;
      const loc = moduloDe(temas[0]);
      aulas.push({
        id: u.uid(),
        data: u.diasAtras(84 - i * 7),
        hora: i % 4 === 3 ? '10:00' : '18:00',
        duracao: 90,
        tipo: i % 4 === 3 ? 'Individual' : 'Grupo',
        pacoteId: base.id,
        titulo: loc ? 'Módulo ' + loc.mo.numero + ' · ' + loc.mo.nome : 'Aula ' + (i + 1),
        temas,
        alunos: presentes[i % presentes.length],
        estado: 'Dada',
        notas: i % 3 === 0 ? 'Turma acompanhou bem. Ficou trabalho de casa: dez repetições em backtesting.' : ''
      });
    }
    // Aulas já marcadas no calendário dos alunos.
    [[2, '18:00', 'Grupo'], [5, '18:00', 'Grupo'], [9, '10:00', 'Individual'], [12, '18:00', 'Grupo']]
      .forEach(([d, hora, tipo]) => {
        const temas = todosTemas.slice(cursor, cursor + 3);
        cursor += 3;
        const loc = moduloDe(temas[0]);
        aulas.push({
          id: u.uid(), data: u.iso(new Date(Date.now() + d * 864e5)), hora, duracao: 90,
          tipo, pacoteId: base.id,
          titulo: loc ? 'Módulo ' + loc.mo.numero + ' · ' + loc.mo.nome : 'Próxima aula',
          temas,
          alunos: tipo === 'Individual' ? [alunos[1].id] : alunos.map((a) => a.id),
          estado: 'Agendada', notas: ''
        });
      });

    // Aplica as presenças ao progresso de cada aluno.
    aulas.filter((a) => a.estado === 'Dada').forEach((a) => {
      a.alunos.forEach((id) => {
        const al = alunos.find((x) => x.id === id);
        a.temas.forEach((tid) => { al.progresso[tid] = { estado: 'Dado', data: a.data, aulaId: a.id }; });
      });
    });
    // A Ana já praticou e domina parte do que recebeu.
    Object.keys(alunos[0].progresso).forEach((tid, i) => {
      alunos[0].progresso[tid].estado = i < 14 ? 'Dominado' : i < 22 ? 'Em prática' : 'Dado';
    });
    Object.keys(alunos[1].progresso).forEach((tid, i) => {
      if (i < 4) alunos[1].progresso[tid].estado = 'Em prática';
    });

    alunos[1].notas = [{
      id: u.uid(), data: u.diasAtras(6), autor: 'Mentor', fixada: true,
      texto: 'Bruno, esta semana quero só três coisas: teto de duas operações por dia, checklist cumprida a 100% e a captura da fase de saída em todas as entradas. Falamos na sexta.'
    }];

    return {
      versao: 5,
      mentor: { nome: 'Mentor da Kunanga' },
      sessao: { papel: null, alunoId: null },
      // Dois traders com um ano de operações, para ver a Análise com amostra real.
      alunos: alunos.concat(KA.tradersDemo ? KA.tradersDemo() : []),
      tradersDemo: !!KA.tradersDemo,
      pacotes, aulas
    };
  };
})(window.KA = window.KA || {});
