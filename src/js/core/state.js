/* ==========================================================================
   STATE — o modelo de dados e tudo o que se calcula a partir dele.
   As vistas nunca calculam métricas: pedem-nas aqui.

   Modelo (versão 2)
   -----------------
   perfil    { nome, foto, entrada, objetivo }
   ativos[]  { id, codigo, nome, classe, notas }
   modelos[] { id, nome, tipo, tese, entrada, invalidacao, alvo,
               janelas[], timeframes[], ativos[], estado }
   trades[]  { id, aberta,
               -- entrada, gravada antes de haver resultado
               data, hora, ativo, direcao, modelo, janela, condicao,
               contratos, precoEntrada, precoStop, precoAlvo, motivo,
               checklist[], emocao, confianca,
               -- fecho, gravado depois
               precoSaida, r, usd, tempo, emocaoSaida, plano, licao,
               fases{} }
   sessoes[] { id, data, ativo, timeframe, estrategia, r, ganhos, perdas,
               janela, imagem, notas }
   dias[]    { data, horas }
   materiais[] { id, titulo, categoria, data, estado }
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const VERSAO = 9;

  const NIVEIS = [
    { nome: 'Fundação',    min: 0 },
    { nome: 'Aprendiz',    min: 250 },
    { nome: 'Operador',    min: 700 },
    { nome: 'Consistente', min: 1500 },
    { nome: 'Sénior',      min: 3000 }
  ];

  const CATEGORIAS = ['Futuros', 'Gestão de Risco', 'Psicologia', 'Backtesting', 'Checklists', 'PDFs Gerais'];
  const ESTADOS    = ['Lido', 'Em progresso', 'Pendente'];
  const JANELAS    = ['Ásia', 'Londres', 'Nova Iorque manhã', 'Nova Iorque tarde'];
  const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h', 'Diário'];
  const CLASSES    = ['Índices', 'Metais', 'Energia', 'Cripto', 'Divisas', 'Agrícolas'];
  const ESTADO_MODELO = ['Em teste', 'Validado', 'Arquivado'];

  /* As quatro fases visuais de uma operação. */
  const FASES = [
    ['Análise',   'O contexto e a tese, antes de entrares.'],
    ['Entrada',   'O momento da execução, com stop e alvo visíveis.'],
    ['Saída',     'Onde e como fechaste.'],
    ['Resultado', 'O gráfico depois de a operação terminar.']
  ];

  /* Checklist de disciplina — o que o estudante confirma ter cumprido. */
  /* Cinco factos verificáveis no momento em que se responde — todos sobre a
     decisão de entrar, nenhum sobre o que veio depois. Saíram daqui dois
     critérios que perguntavam o que já se pergunta noutro sítio: "Segui o plano
     escrito" é o campo `plano`, respondido ao fecho porque à entrada ainda não
     há plano seguido nenhum; "Estado emocional estável" é o campo `emocao`, de
     onde o motor de análise já deriva a mesma resposta pela marca de negativo.
     A checklist do Prime Setup 2 (CHECKLIST_PRIME) sempre teve esta forma. */
  const CHECKS = [
    'O modelo estava na minha lista validada',
    'Operei dentro da janela habitual',
    'Risco por operação dentro do limite',
    'Stop definido antes de entrar',
    'Sem evento de alto impacto por perto'
  ];

  const CONDICOES = ['Tendência de alta', 'Tendência de baixa', 'Acumulação em intervalo',
                     'Distribuição em intervalo', 'Expansão de volatilidade',
                     'Compressão antes de notícia', 'Reversão após varrimento', 'Liquidez fraca'];

  /* [nome, negativa?] — a marca negativa alimenta o motor de análise. */
  const EMOCOES = [['Focado', 0], ['Paciente', 0], ['Confiante', 0], ['Calmo', 0],
                   ['Ansioso', 1], ['Impaciente', 1], ['Medo de ficar de fora', 1],
                   ['Ganancioso', 1], ['Frustrado', 1], ['A recuperar perda', 1],
                   ['Cansado', 1]];

  /* À saída pergunta-se outra coisa. "Calmo" à entrada é uma condição para
     operar bem; "Calmo" à saída não quer dizer nada. O que interessa depois é
     se o resultado foi aceite ou se ficou a doer — é daí que sai o padrão de
     quem corta os ganhos cedo e deixa correr as perdas. */
  const EMOCOES_SAIDA = [['Satisfeito', 0], ['Aliviado', 0], ['Confiante', 0], ['Neutro', 0],
                         ['Frustrado', 1], ['Arrependido', 1], ['Ganancioso', 1]];

  const fasesVazias = () => FASES.reduce((o, [n]) => { o[n] = []; return o; }, {});

  /* Espaço de trabalho de um aluno — é isto que as vistas veem como `db`. */
  const ALUNO_VAZIO = (nome) => ({
    id: u.uid(),
    ativo: true,
    tipo: 'aluno',     // 'aluno' faz o curso; 'trader' só usa a mesa de trabalho
    criado: u.hoje(),
    perfil: { nome: nome || 'Estudante', foto: null, entrada: u.hoje(), objetivo: '' },
    ativos: [], modelos: [], trades: [], sessoes: [], dias: [], diario: [], contasTrading: [], materiais: [],
    metas: { horasSemana: 10, tradesSemana: 5, sessoesSemana: 3 },
    notas: [],         // feedback escrito pelo mentor
    username: '', ultimoAcesso: null,
    matricula: { pacoteId: null, inicio: u.hoje(), expira: '', pagamento: 'Pendente', valor: '', notas: '' },
    modulosBloqueados: [],   // ids de módulos que o mentor fechou a este aluno
    certificados: [],
    leituras: [],      // ebooks do material inicial que abriu e leu (core/material.js)
    pedidos: [],       // aulas pedidas pelo aluno, à espera de resposta
    tarefas: [],       // trabalho dado pelo mentor
    tarefasFeitas: {}, // { tarefaId: { data, nota } } — escrito pelo aluno
    progresso: {}      // { temaId: { estado, data } }
  });

  /* Raiz guardada: o mentor, a turma e a sessão aberta. */
  const RAIZ_VAZIA = () => ({
    versao: VERSAO,
    mentor: { nome: 'Mentor' },   // a senha (chave) define-a o mentor ao entrar — ver core/auth.js
    sessao: { papel: null, alunoId: null },
    alunos: [],
    pacotes: [],       // programa da academia: pacote → fases → temas
    aulas: []          // registo das aulas dadas
  });

  const state = {
    root: RAIZ_VAZIA(),

    /** O aluno cuja pasta está aberta (o próprio, ou o que o mentor abriu). */
    alunoAtivo() {
      const s = this.root.sessao || {};
      return this.root.alunos.find((a) => a.id === s.alunoId) || null;
    },

    /* --- Ciclo de vida --------------------------------------------------- */
    /**
     * Abre um espaço de dados neste navegador. `db` é a demonstração; cada
     * conta da nuvem tem o seu (`db:<academia>:<utilizador>`), para que os
     * dados de exemplo nunca subam para uma academia real e duas pessoas que
     * usem o mesmo navegador não vejam o trabalho uma da outra.
     */
    carregar(chave) {
      // Uma gravação ainda pendente pertence ao espaço que estava aberto.
      if (this._timer && this.chave) { clearTimeout(this._timer); KA.Store.set(this.chave, this.root); }
      this._timer = null;
      this.chave = chave || 'db';
      const guardado = KA.Store.get(this.chave);
      if (guardado && guardado.versao) {
        this.root = this.migrar(guardado);
        this.guardar();
        return false;
      }
      // Uma conta começa vazia: o que é dela chega na primeira sincronização.
      if (this.chave !== 'db') {
        this.root = RAIZ_VAZIA();
        this.guardarJa();
        return true;
      }
      // A semente passa pela migração como qualquer outro dado: assim uma
      // instalação nova nasce sempre na versão atual, sem exceções.
      this.root = KA.seed ? this.migrar(KA.seed()) : RAIZ_VAZIA();
      this.guardar();
      return true;
    },

    /**
     * v7 → v8 numa operação. Fica à parte de `migrar` porque a sincronização
     * também precisa dela: uma operação em formato antigo pode chegar de outro
     * dispositivo muito depois de o ficheiro local já estar em v8, e nesse
     * caminho ninguém passa por `migrar`.
     *
     * É idempotente — correr duas vezes na mesma operação não a estraga.
     */
    /** v8 → v9: tira do estado tudo o que servia para entrar. Idempotente. */
    migrar9(dados) {
      (dados.alunos || []).forEach((a) => { delete a.senhaHash; delete a.senhaSal; delete a.senha; });
      if (dados.mentor) { delete dados.mentor.chave; delete dados.mentor.codigo; }
      dados.versao = 9;
      return dados;
    },

    migrarTrade8(t) {
      /* `aberta` é o marcador de v8 porque é o único campo novo que existe
         sempre. `plano` não serve: numa operação por fechar está vazio, e a
         migração passava por cima dela a marcá-la como fechada. */
      if (!t || 'aberta' in t) return t;

      // Tudo o que foi registado antes desta mudança é uma operação fechada.
      t.aberta = false;

      /* A escolha múltipla passa a escolha única. Fica a primeira emoção
         negativa, porque é essa que o motor de análise já privilegiava: a
         regra da emoção à entrada classifica a operação inteira como
         desconfortável mal encontre uma. */
      if (t.emocao == null) {
        const lista = t.emocoes || [];
        const negativa = lista.find((e) => (KA.EMOCOES.find(([n]) => n === e) || [])[1]);
        t.emocao = negativa || lista[0] || '';
      }

      /* O sim/não antigo vira três estados. Quem não declarou desvio mas
         também não ticou "Segui o plano escrito" fica em 'parcial' — que é
         mais fiel do que arredondar para qualquer um dos extremos. */
      if (!t.plano) {
        const seguiuPlano = (t.checklist || []).length === 7 ? !!t.checklist[0] : true;
        t.plano = t.violou ? 'abandonado' : (seguiuPlano ? 'seguido' : 'parcial');
      }

      /* Os três campos de texto passam a um. Nenhum se perde: junta-se o que
         tiver conteúdo, pela ordem em que era útil. */
      if (t.licao == null) {
        t.licao = [t.melhorar, t.mal, t.bem].map((x) => (x || '').trim()).filter(Boolean).join(' · ');
      }

      /* A checklist genérica perdeu dois critérios (o 1.º e o 7.º). O
         comprimento diz qual das listas a operação usou: 7 é a genérica antiga,
         9 é a do Prime Setup 2, que não mudou e não se toca. */
      if ((t.checklist || []).length === 7) {
        t.checklist = [t.checklist[1], t.checklist[2], t.checklist[3], t.checklist[4], t.checklist[5]];
      }

      delete t.emocoes; delete t.violou;
      delete t.bem; delete t.mal; delete t.melhorar;
      return t;
    },

    /** Sobe dados antigos para o formato atual sem perder nada. */
    migrar(dados) {
      // v1 → v2: campos novos em cada operação.
      if (dados.versao < 2) {
        dados.ativos = dados.ativos || [];
        dados.modelos = dados.modelos || [];
        (dados.trades || []).forEach((t) => {
          if (!t.modelo) t.modelo = t.setup || '';
          if (!t.fases) {
            t.fases = fasesVazias();
            if (t.imagem) t.fases['Entrada'] = [t.imagem];
          }
          if (!t.emocoes) t.emocoes = [];
          if (!t.checklist) t.checklist = [];
        });
        dados.versao = 2;
      }
      // v2 → v3: o ficheiro deixa de ser um aluno e passa a ser a turma.
      if (dados.versao < 3) {
        const aluno = Object.assign(ALUNO_VAZIO(), dados, { notas: [] });
        delete aluno.versao;
        const raiz = RAIZ_VAZIA();
        raiz.alunos = [aluno];
        raiz.sessao = { papel: 'aluno', alunoId: aluno.id };
        return raiz;
      }
      // v3 → v4: programa, matrículas e registo de aulas.
      if (dados.versao < 4) {
        dados.pacotes = dados.pacotes || [];
        dados.aulas = dados.aulas || [];
        dados.versao = 4;
      }
      // v4 → v5: as fases passam a ter módulos; os temas soltos entram num.
      if (dados.versao < 5) {
        (dados.pacotes || []).forEach((pk) => (pk.fases || []).forEach((f) => {
          if (!f.modulos) {
            f.modulos = f.temas && f.temas.length
              ? [{ id: u.uid(), numero: 1, nome: f.nome, temas: f.temas }] : [];
            delete f.temas;
          }
        }));
        dados.versao = 5;
      }
      // v5 → v6: credenciais completas, configuração de pacotes e certificados.
      if (dados.versao < 6) {
        (dados.pacotes || []).forEach((pk) => { pk.config = pk.config || KA.CONFIG_PACOTE(); });
        (dados.alunos || []).forEach((a) => {
          a.certificados = a.certificados || [];
          a.notificacoes = a.notificacoes || [];
          a.matricula = a.matricula || {};
          if (a.matricula.expira === undefined) a.matricula.expira = null;
          if (KA.contas) KA.contas.garantirCredenciais(a);
        });
        dados.versao = 6;
      }
      // v6 → v7: a senha deixa de ficar em texto simples — passa a sal + hash
      // (ver core/contas.js). Contas que ainda não tinham senha nenhuma
      // ganham uma no bloco anterior, já em hash; aqui só convertemos as
      // que já existiam em texto simples, sem lhes mudar o valor.
      if (dados.versao < 7) dados.versao = 7;   // as senhas saíram do estado na v9

      // v7 → v8: a operação passa a ter dois momentos, entrada e fecho.
      if (dados.versao < 8) {
        (dados.alunos || []).forEach((a) => (a.trades || []).forEach((t) => state.migrarTrade8(t)));
        dados.versao = 8;
      }
      // v8 → v9: as senhas passam a viver só no servidor (Supabase Auth). Nada
      // que sirva para entrar fica neste navegador: nem hashes de alunos,
      // nem a chave do mentor da fase anterior, nem os códigos de acesso.
      if (dados.versao < 9) state.migrar9(dados);

      // Garante campos que possam faltar.
      dados.alunos = (dados.alunos || []).map((a) => Object.assign(ALUNO_VAZIO(), a));
      dados.aulas = dados.aulas || [];
      dados.pacotes = dados.pacotes || [];

      if (KA.atualizarTextosPrograma) KA.atualizarTextosPrograma(dados.pacotes);

      // A duração deixou de repetir as contagens que já aparecem em etiquetas.
      dados.pacotes.forEach((pk) => {
        if (/^\s*\d+\s*fases?\s*·/.test(pk.duracao || '')) pk.duracao = '';
      });

      // Credenciais completas para contas criadas antes desta versão.
      if (KA.contas) dados.alunos.forEach((a) => KA.contas.garantirCredenciais(a));

      // Quem instalou uma versão anterior ficou sem catálogo: o programa
      // oficial é instalado na primeira abertura desta versão.
      if (!dados.pacotes.length && KA.curriculos) dados.pacotes = KA.curriculos();

      return dados;
    },

    /**
     * Instala os pacotes oficiais que ainda não existem, comparando pelo nome.
     * Não mexe nos que já lá estão — o mentor pode ter editado o conteúdo.
     * @returns {string[]} nomes dos pacotes acrescentados
     */
    instalarProgramaOficial() {
      if (!KA.curriculos) return [];
      const existentes = new Set(this.root.pacotes.map((p) => (p.nome || '').toLowerCase().trim()));
      const novos = KA.curriculos().filter((p) => !existentes.has(p.nome.toLowerCase().trim()));
      novos.forEach((p) => this.root.pacotes.push(p));
      if (novos.length) this.guardarJa();
      return novos.map((p) => p.nome);
    },

    _timer: null,
    guardar() {
      if (KA.programa) KA.programa.invalidarIndiceTemas();
      clearTimeout(this._timer);
      this._timer = setTimeout(() => KA.Store.set(this.chave || 'db', this.root), 200);
    },
    guardarJa() {
      if (KA.programa) KA.programa.invalidarIndiceTemas();
      clearTimeout(this._timer);
      KA.Store.set(this.chave || 'db', this.root);
    },
    /** Estamos na demonstração (dados de exemplo, sem conta)? */
    eDemo() { return (this.chave || 'db') === 'db'; },

    reiniciar(comExemplos) {
      // Quem está a limpar é o mentor: não faz sentido expulsá-lo da consola
      // que acabou de esvaziar.
      const eraMentor = (this.root.sessao || {}).papel === 'mentor';
      const mentor = this.root.mentor;

      this.root = comExemplos && KA.seed ? this.migrar(KA.seed()) : RAIZ_VAZIA();
      if (eraMentor) {
        if (mentor) this.root.mentor = mentor;   // a senha do mentor sobrevive à limpeza
        this.root.sessao = { papel: 'mentor', alunoId: null };
      }
      this.guardarJa();
    },

    /* --- Turma ------------------------------------------------------------ */
    criarAluno(nome, objetivo) {
      const a = ALUNO_VAZIO(nome);
      a.perfil.objetivo = objetivo || '';
      if (KA.contas) KA.contas.garantirCredenciais(a);
      a.materiais = KA.materiaisBase ? KA.materiaisBase() : [];
      this.root.alunos.push(a);
      this.guardarJa();
      return a;
    },

    /**
     * Um trader não é um aluno: não tem currículo para seguir, não tem aulas
     * para assistir, não tem matrícula nem certificado. O que quer é a mesa
     * de trabalho — registar operações, testar, rever o que correu mal.
     *
     * Vive na mesma lista que os alunos de propósito: credenciais, journal,
     * análise, imagens, exportação e sincronização são exatamente o mesmo
     * trabalho para os dois. O que muda é o que lhe é mostrado e o que o
     * mentor lhe pode fazer — e isso decide-se pelo `tipo`, não por uma
     * segunda cópia de tudo.
     */
    criarTrader(nome, objetivo) {
      const a = this.criarAluno(nome, objetivo);
      a.tipo = 'trader';
      a.perfil.nome = nome || 'Trader';
      a.matricula = { pacoteId: null, inicio: u.hoje(), expira: '', pagamento: '', valor: '', notas: '' };
      this.guardarJa();
      return a;
    },

    /** Contas criadas antes disto não têm `tipo`: são todas de estudantes. */
    eTrader(a) { return !!a && a.tipo === 'trader'; },

    /** A turma — quem faz o curso. É esta a lista que a academia gere. */
    estudantes() { return this.root.alunos.filter((a) => !this.eTrader(a)); },

    /** Quem só usa a mesa de trabalho. */
    traders() { return this.root.alunos.filter((a) => this.eTrader(a)); },

    /** Corre uma função como se o aluno indicado fosse o ativo. */
    comAluno(id, fn) {
      const s = this.root.sessao;
      const antes = s.alunoId;
      s.alunoId = id;
      try { return fn(); } finally { s.alunoId = antes; }
    },

    /** Feedback do mentor sobre um aluno. */
    addNota(alunoId, texto, fixada) {
      const a = this.root.alunos.find((x) => x.id === alunoId);
      if (!a) return null;
      const n = { id: u.uid(), data: u.hoje(), autor: this.root.mentor.nome, texto, fixada: !!fixada };
      if (fixada) a.notas.forEach((x) => { x.fixada = false; });
      a.notas.unshift(n);
      this.guardarJa();
      return n;
    },
    notaFixada() {
      const a = this.alunoAtivo();
      return a ? (a.notas || []).find((n) => n.fixada) || null : null;
    },

    /* --- Escritas -------------------------------------------------------- */
    /**
     * Operações vindas de um histórico importado. Não marcam dias de prática:
     * importar seis meses de MetaTrader de uma vez não é estudar seis meses.
     */
    importarTrades(lista) {
      lista.forEach((t) => {
        t.id = t.id || u.uid();
        t.fases = t.fases || fasesVazias();
        this.db.trades.push(t);
      });
      this.db.trades.sort((a, b) => (b.data + (b.hora || '')).localeCompare(a.data + (a.hora || '')));
      this.guardarJa();
      return lista.length;
    },

    addTrade(t) {
      t.id = t.id || u.uid();
      t.fases = t.fases || fasesVazias();
      this.db.trades.unshift(t);
      this.db.trades.sort((a, b) => (b.data + (b.hora || '')).localeCompare(a.data + (a.hora || '')));
      this.marcarDia(t.data, 0);
      this.guardar();
      return t;
    },

    /**
     * Grava uma operação, nova ou corrigida.
     *
     * Uma operação mal registada só se podia apagar e voltar a escrever
     * inteira — incluindo as capturas de ecrã. As imagens que saem de uma
     * operação editada não são apagadas do arquivo: uma imagem órfã não
     * incomoda ninguém, uma imagem apagada por engano perde o gráfico.
     */
    guardarTrade(t) {
      if (!t.id) return this.addTrade(t);
      const i = this.db.trades.findIndex((x) => x.id === t.id);
      if (i < 0) return this.addTrade(t);
      this.db.trades[i] = t;
      this.db.trades.sort((a, b) => (b.data + (b.hora || '')).localeCompare(a.data + (a.hora || '')));
      this.marcarDia(t.data, 0);
      this.guardar();
      return t;
    },

    addSessao(s) {
      s.id = s.id || u.uid();
      this.db.sessoes.unshift(s);
      this.marcarDia(s.data, 0);
      this.guardar();
      return s;
    },

    /** Cria ou atualiza um item de uma coleção com id. */
    guardarItem(colecao, item) {
      const lista = this.db[colecao];
      const i = lista.findIndex((x) => x.id === item.id);
      if (i >= 0) lista[i] = item;
      else { item.id = item.id || u.uid(); lista.push(item); }
      this.guardar();
      return item;
    },

    remover(colecao, id) {
      const item = this.db[colecao].find((x) => x.id === id);
      this.db[colecao] = this.db[colecao].filter((x) => x.id !== id);
      if (item) this._libertarImagens(item);
      this.guardar();
    },

    /** Liberta do IndexedDB as capturas que só um registo apagado usava. */
    _libertarImagens(item) {
      if (!KA.imagens) return;
      const refs = [];
      if (KA.imagens.eReferencia(item.imagem)) refs.push(item.imagem);
      Object.values(item.fases || {}).forEach((lista) =>
        (lista || []).forEach((v) => { if (KA.imagens.eReferencia(v)) refs.push(v); }));
      /* Uma operação registada em várias contas partilha as capturas. */
      const usadas = new Set();
      this.db.trades.forEach((t) => Object.values(t.fases || {}).forEach((l) => (l || []).forEach((v) => usadas.add(v))));
      refs.filter((ref) => !usadas.has(ref)).forEach((ref) => KA.imagens.apagar(ref));
    },

    marcarDia(data, horas) {
      const d = this.db.dias.find((x) => x.data === data);
      if (d) { if (horas) d.horas = horas; }
      else this.db.dias.push({ data, horas: horas || 0 });
      this.db.dias.sort((a, b) => a.data.localeCompare(b.data));
      this.guardar();
    },

    horasDe(data) {
      const d = this.db.dias.find((x) => x.data === data);
      return d ? d.horas : 0;
    },

    /* --- Atalhos de leitura ---------------------------------------------- */
    codigosAtivos() {
      const registados = this.db.ativos.map((a) => a.codigo);
      const usados = this.db.trades.map((t) => t.ativo);
      return [...new Set(registados.concat(usados))].filter(Boolean).sort();
    },

    nomesModelos() {
      const registados = this.db.modelos.map((m) => m.nome);
      const usados = this.db.trades.map((t) => t.modelo);
      return [...new Set(registados.concat(usados))].filter(Boolean);
    },

    /** Todas as imagens de uma operação, por ordem de fase. */
    imagensDe(t) {
      if (!t.fases) return t.imagem ? [{ fase: 'Entrada', src: t.imagem }] : [];
      const out = [];
      FASES.forEach(([n]) => (t.fases[n] || []).forEach((src) => out.push({ fase: n, src })));
      return out;
    },

    /* --- Métricas -------------------------------------------------------- */
    atividade(data) {
      const horas = this.horasDe(data);
      const trades = this.db.trades.filter((t) => t.data === data).length;
      const sessoes = this.db.sessoes.filter((s) => s.data === data).length;
      return { horas, trades, sessoes, ativo: horas > 0 || trades > 0 || sessoes > 0 };
    },

    /**
     * As operações com resultado. Uma operação por fechar tem `r` a null, e a
     * null não é maior que zero — sem este filtro cada entrada por fechar
     * contava como uma perda e puxava a taxa de acerto para baixo.
     */
    fechadas() { return this.db.trades.filter((t) => !t.aberta); },

    /**
     * O resultado que todos os ecrãs mostram. Com uma conta ligada usa as operações
     * verificadas pela conta, tal como a Análise e as Contas; sem conta, o journal.
     * Assim o mesmo trader nunca vê dois totais diferentes.
     */
    resultado() {
      const conc = KA.conta && KA.conta.conciliacao && KA.conta.conciliacao();
      const lista = (conc && KA.conta.paraAnalise()) || this.fechadas();
      const rTotal = u.soma(lista, (t) => t.r || 0);
      const ganhos = lista.filter((t) => (t.r || 0) > 0).length;
      return {
        lista, fonte: conc ? 'conta' : 'journal', n: lista.length, rTotal,
        winRate: lista.length ? ganhos / lista.length * 100 : 0,
        expectativa: lista.length ? rTotal / lista.length : 0
      };
    },

    metricas() {
      const db = this.db;
      const fechadas = this.fechadas();
      const diasEstudo = db.dias.filter((d) => d.horas > 0).map((d) => d.data);
      /* Aqui ficam todas, abertas incluídas: isto mede o hábito de registar,
         e quem gravou uma entrada hoje registou hoje. */
      const diasJournal = db.trades.map((t) => t.data);

      const horas = u.soma(db.dias, (d) => d.horas);
      const rTotal = u.soma(fechadas, (t) => t.r || 0);
      const ganhos = fechadas.filter((t) => (t.r || 0) > 0).length;

      const hoje = new Date();
      const diaSemana = (hoje.getDay() + 6) % 7;
      const inicioSemana = u.iso(new Date(hoje.getTime() - diaSemana * 864e5));
      const naSemana = (d) => d >= inicioSemana;

      const hSem = u.soma(db.dias.filter((d) => naSemana(d.data)), (d) => d.horas);
      const tSem = fechadas.filter((t) => naSemana(t.data)).length;
      const sSem = db.sessoes.filter((s) => naSemana(s.data)).length;
      const m = db.metas;
      const meta = u.clamp(Math.round(
        (Math.min(1, hSem / m.horasSemana) + Math.min(1, tSem / m.tradesSemana) +
         Math.min(1, sSem / m.sessoesSemana)) / 3 * 100), 0, 100);

      // Um único varrimento aos registos em vez de 30 (um por dia, repetindo
      // os mesmos filtros sobre as mesmas listas) — mesma resposta que
      // `atividade()` dia a dia, mas sem repetir trabalho. Isto é o que mais
      // pesava neste cálculo: numa turma com vários alunos e journals
      // longos, dominava o tempo de cada render.
      const diasAtivos = new Set();
      db.dias.forEach((d) => { if (d.horas > 0) diasAtivos.add(d.data); });
      db.trades.forEach((t) => diasAtivos.add(t.data));
      db.sessoes.forEach((s) => diasAtivos.add(s.data));
      let ativos30 = 0;
      for (let i = 0; i < 30; i++) if (diasAtivos.has(u.diasAtras(i))) ativos30++;

      return {
        streakEstudo: u.streak(diasEstudo),
        streakJournal: u.streak(diasJournal, { fimDeSemanaLivre: true }),
        ultimaOperacao: diasJournal.length ? diasJournal.reduce((a, b) => (a > b ? a : b)) : null,
        sessoes: db.sessoes.length,
        trades: fechadas.length,
        porFechar: db.trades.length - fechadas.length,
        horas, meta,
        semana: { horas: hSem, trades: tSem, sessoes: sSem },
        consistencia: Math.round(ativos30 / 30 * 100),
        rTotal,
        winRate: fechadas.length ? ganhos / fechadas.length * 100 : 0,
        expectativa: fechadas.length ? rTotal / fechadas.length : 0
      };
    },

    /** Desempenho de um conjunto de operações — usado por modelos e análise. */
    desempenho(lista) {
      /* Filtra aqui em vez de confiar em quem chama: `desempenho` é usado pelos
         modelos, pela análise e pelo dossiê do mentor, e bastava um deles
         esquecer-se para os números ficarem errados sem ninguém dar por isso. */
      const trades = (lista || []).filter((t) => !t.aberta);
      const n = trades.length;
      const g = trades.filter((t) => (t.r || 0) > 0);
      const p = trades.filter((t) => (t.r || 0) < 0);
      return {
        n,
        winRate: n ? g.length / n * 100 : 0,
        mediaR: u.media(trades, (t) => t.r || 0),
        rTotal: u.soma(trades, (t) => t.r || 0),
        ganhoMedio: g.length ? u.media(g, (t) => t.r) : 0,
        perdaMedia: p.length ? u.media(p, (t) => t.r) : 0,
        // A percentagem é sobre os critérios respondidos nessa operação, não sobre
        // um total fixo: alunos em programas diferentes têm checklists diferentes.
        disciplina: n ? u.media(trades, (t) => {
          const lista = t.checklist || [];
          return lista.length ? lista.filter(Boolean).length / lista.length * 100 : 0;
        }) : 0,
        violacoes: trades.filter((t) => t.plano && t.plano !== 'seguido').length
      };
    },

    /**
     * Os números de uma sessão de backtesting.
     *
     * Uma sessão passou a ser um recipiente de repetições: as trades vivem
     * dentro dela e os totais saem delas. As sessões escritas antes disto não
     * têm trades — nessas continua a valer o que a pessoa escreveu à mão, e é
     * por isso que nada do que já foi registado se perde.
     */
    estatSessao(s) {
      const t = (s && s.trades) || [];
      if (!t.length) {
        const g = (s && s.ganhos) || 0, p = (s && s.perdas) || 0, r = (s && s.r) || 0;
        const n = g + p;
        return { n, ganhos: g, perdas: p, r, aMao: true,
                 winRate: n ? g / n * 100 : 0, mediaR: n ? r / n : 0,
                 fatorLucro: null, disciplina: null };
      }
      const ganhas = t.filter((x) => (x.r || 0) > 0);
      const perdidas = t.filter((x) => (x.r || 0) < 0);
      const r = u.soma(t, (x) => x.r || 0);
      const bruto = u.soma(ganhas, (x) => x.r || 0);
      const perdido = Math.abs(u.soma(perdidas, (x) => x.r || 0));
      const decididas = ganhas.length + perdidas.length;
      return {
        n: t.length, ganhos: ganhas.length, perdas: perdidas.length, r, aMao: false,
        winRate: decididas ? ganhas.length / decididas * 100 : 0,
        mediaR: r / t.length,
        fatorLucro: perdido ? bruto / perdido : null,
        disciplina: t.filter((x) => x.cumpriu).length / t.length * 100
      };
    },

    /**
     * Grava uma repetição dentro de uma sessão (nova ou editada).
     *
     * Os totais da sessão ficam a ser um espelho das trades. Isso é de
     * propósito: o motor de análise, os níveis, o painel do mentor e a
     * sincronização já lêem `ganhos`, `perdas` e `r` — mantendo esses campos
     * certos, tudo o resto continua a funcionar sem saber que as trades
     * passaram a existir.
     */
    addTradeSessao(sessaoId, trade) {
      const s = this.db.sessoes.find((x) => x.id === sessaoId);
      if (!s) return null;
      s.trades = s.trades || [];
      trade.id = trade.id || u.uid();
      const i = s.trades.findIndex((x) => x.id === trade.id);
      if (i >= 0) s.trades[i] = trade; else s.trades.push(trade);
      this._recontarSessao(s);
      this.marcarDia(s.data, 0);
      this.guardarJa();
      return trade;
    },

    removerTradeSessao(sessaoId, tradeId) {
      const s = this.db.sessoes.find((x) => x.id === sessaoId);
      if (!s) return;
      const t = (s.trades || []).find((x) => x.id === tradeId);
      if (t) this._libertarImagens(t);
      s.trades = (s.trades || []).filter((x) => x.id !== tradeId);
      this._recontarSessao(s);
      this.guardarJa();
    },

    _recontarSessao(s) {
      if (!(s.trades || []).length) return;
      const e = this.estatSessao(s);
      s.ganhos = e.ganhos;
      s.perdas = e.perdas;
      s.r = +e.r.toFixed(2);
    },

    estatSessoes() {
      const s = this.db.sessoes;
      const g = u.soma(s, (x) => x.ganhos || 0);
      const p = u.soma(s, (x) => x.perdas || 0);
      const melhorEstrategia = u.melhorGrupo(s, (x) => x.estrategia, (itens) =>
        itens.length >= 2 ? u.media(itens, (i) => i.r || 0) : -Infinity);
      const melhorJanela = u.melhorGrupo(s, (x) => x.janela, (itens) =>
        itens.length >= 2 ? u.media(itens, (i) => i.r || 0) : -Infinity);
      return {
        n: s.length,
        winRate: g + p ? g / (g + p) * 100 : 0,
        mediaR: u.media(s, (x) => x.r || 0),
        rTotal: u.soma(s, (x) => x.r || 0),
        operacoes: g + p,
        melhorEstrategia, melhorJanela
      };
    },

    /** @param {object} [m] — resultado de `metricas()`, se já o tiveres à mão. */
    nivel(m) {
      m = m || this.metricas();
      const pontos = Math.round(m.trades * 8 + m.sessoes * 12 + m.horas * 4
        + m.streakEstudo * 6 + this.db.modelos.length * 15);
      let idx = 0;
      NIVEIS.forEach((n, i) => { if (pontos >= n.min) idx = i; });
      const atual = NIVEIS[idx];
      const seguinte = NIVEIS[idx + 1] || null;
      const progresso = seguinte
        ? u.clamp((pontos - atual.min) / (seguinte.min - atual.min) * 100, 0, 100)
        : 100;
      return { pontos, idx, nome: atual.nome, seguinte, progresso, todos: NIVEIS };
    },

    objetivos() {
      const m = this.metricas();
      const lidos = this.db.materiais.filter((x) => x.estado === 'Lido').length;
      return [
        { nome: '100 operações documentadas', feito: m.trades, alvo: 100 },
        { nome: '30 dias consecutivos de estudo', feito: m.streakEstudo, alvo: 30 },
        { nome: '50 sessões de backtesting', feito: m.sessoes, alvo: 50 },
        { nome: 'Biblioteca lida por completo', feito: lidos, alvo: this.db.materiais.length || 1 }
      ].map((o) => Object.assign(o, {
        pct: u.clamp(o.feito / o.alvo * 100, 0, 100),
        done: o.feito >= o.alvo
      }));
    },

    /** Distinções desbloqueadas — dão vida ao perfil sem inventar dados. */
    conquistas() {
      const m = this.metricas();
      const d = this.desempenho(this.db.trades);
      const comFases = this.db.trades.filter((t) => this.imagensDe(t).length >= 3).length;
      return [
        { nome: 'Primeira operação', desc: 'Documentaste a primeira entrada.', ok: m.trades >= 1, icone: 'journal' },
        { nome: 'Sete dias seguidos', desc: 'Uma semana inteira de prática sem falhar.', ok: m.streakEstudo >= 7, icone: 'flame' },
        { nome: 'Arquivista', desc: 'Três operações com as quatro fases fotografadas.', ok: comFases >= 3, icone: 'image' },
        { nome: 'Modelo próprio', desc: 'Escreveste um modelo operacional teu.', ok: this.db.modelos.length >= 1, icone: 'target' },
        { nome: 'Amostra a sério', desc: 'Dez sessões de backtesting registadas.', ok: m.sessoes >= 10, icone: 'backtest' },
        { nome: 'Processo limpo', desc: 'Disciplina média acima de 85%.', ok: d.disciplina >= 85, icone: 'check' },
        { nome: 'Cem entradas', desc: 'Cem operações no journal.', ok: m.trades >= 100, icone: 'trend' },
        { nome: 'Cem horas', desc: 'Cem horas de prática deliberada.', ok: m.horas >= 100, icone: 'clock' }
      ];
    }
  };

  /* As vistas continuam a escrever `KA.state.db` — que agora é o espaço de
     trabalho do aluno aberto. Nenhuma vista precisou de mudar por causa disto. */
  Object.defineProperty(state, 'db', {
    /* Durante a visita guiada, uma conta de exemplo que só vive na memória (core/exemplo.js). */
    get() { return this.exemplo || this.alunoAtivo() || ALUNO_VAZIO(); },
    set(v) {                       // usado só pela importação de cópias
      const i = this.root.alunos.findIndex((a) => a.id === (this.root.sessao || {}).alunoId);
      if (i >= 0) this.root.alunos[i] = v; else this.root.alunos.push(v);
    }
  });

  KA.state = state;
  KA.ALUNO_VAZIO = ALUNO_VAZIO;
  KA.CATEGORIAS = CATEGORIAS;
  KA.ESTADOS = ESTADOS;
  KA.JANELAS = JANELAS;
  KA.TIMEFRAMES = TIMEFRAMES;
  KA.CLASSES = CLASSES;
  KA.ESTADO_MODELO = ESTADO_MODELO;
  KA.FASES = FASES;
  KA.CHECKS = CHECKS;
  KA.CONDICOES = CONDICOES;
  KA.EMOCOES = EMOCOES;
  KA.EMOCOES_SAIDA = EMOCOES_SAIDA;
  KA.fasesVazias = fasesVazias;
})(window.KA = window.KA || {});
