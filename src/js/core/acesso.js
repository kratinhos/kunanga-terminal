/* ==========================================================================
   ACESSO — o que cada pacote liberta, e o estado de cada conta.

   Um pacote não é só um currículo: é também um conjunto de permissões.
   Tudo o que o aluno vê no menu passa por aqui.

   AVISO: isto é controlo de *interface*, não de segurança. Esconder o
   Trading Journal do menu não impede ninguém de abrir as ferramentas do
   navegador e ler os dados. Enquanto correr só no navegador, isto organiza
   o produto — não protege nada. Ver README, "O que falta para ser seguro".
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;

  /* As funcionalidades que um pacote pode libertar. */
  const RECURSOS = [
    ['journal',    'Trading Journal',        'journal',  'journal'],
    ['backtest',   'Backtesting',            'backtest', 'backtesting'],
    ['analise',    'Análise e sugestões',    'insight',  'analise'],
    ['modelos',    'Modelos e Ativos',       'target',   'modelos'],
    ['pdfs',       'Biblioteca de PDFs',     'library',  'biblioteca'],
    ['videos',     'Aulas em vídeo',         'image',    null],
    ['comunidade', 'Acesso à comunidade',    'turma',    null],
    ['sessoes',    'Sessões individuais',    'user',     null],
    ['lives',      'Lives',                  'calendar', null],
    ['certificado','Certificado no final',   'file',     null]
  ];

  /* Configuração de origem de um pacote: tudo aberto, sem limites. */
  KA.CONFIG_PACOTE = () => ({
    checklist: null,      // checklist do journal; null = a genérica
    aulas: null,          // teto de aulas; null = sem limite
    dias: null,           // dias de acesso a contar da matrícula; null = sem prazo
    fasesBloqueadas: [],  // ids de fases que ficam fechadas neste pacote
    recursos: RECURSOS.reduce((o, [k]) => { o[k] = true; return o; }, {})
  });

  const acesso = {
    RECURSOS,

    config(pacote) {
      return Object.assign(KA.CONFIG_PACOTE(), (pacote && pacote.config) || {});
    },

    /** Configuração aplicável a um aluno (a do pacote em que está matriculado). */
    doAluno(aluno) {
      const pk = KA.programa.pacote((aluno.matricula || {}).pacoteId);
      return this.config(pk);
    },

    /**
     * A checklist que o journal deste aluno mostra antes de cada entrada.
     * Um programa com método próprio — o Prime Setup 2 — impõe a sua; os
     * outros usam a genérica. É o que torna o método verificável em vez de
     * ser só matéria dada.
     */
    checklist(aluno) {
      const c = this.doAluno(aluno).checklist;
      return (c && c.length) ? c : KA.CHECKS;
    },

    /** O aluno tem esta funcionalidade libertada? */
    pode(aluno, recurso) {
      const st = this.estado(aluno);
      if (st.chave !== 'ativo') return false;      // expirado ou suspenso não entra em nada
      return this.doAluno(aluno).recursos[recurso] !== false;
    },

    faseBloqueada(aluno, faseId) {
      return this.doAluno(aluno).fasesBloqueadas.includes(faseId);
    },

    /* --- Conta: delegado a core/contas.js -------------------------------
       Datas de validade e estado da conta vivem lá. Aqui ficam só os
       invólucros que as vistas de acesso usam, para não haver duas
       respostas possíveis à mesma pergunta. -------------------------- */

    expiraEm(aluno) {
      const m = aluno.matricula || {};
      if (m.expira) return m.expira;
      const dias = this.doAluno(aluno).dias;
      if (!dias) return null;
      return KA.contas.calcularExpiracao(m.inicio || aluno.criado, dias);
    },

    /* Usa expiraEm em vez de contas.diasRestantes porque também conta o prazo
       que vem do pacote, e não só a data gravada na matrícula. */
    diasRestantes(aluno) {
      const fim = this.expiraEm(aluno);
      return fim ? u.diffDias(u.hoje(), fim) : null;
    },

    /** O mesmo estado de contas.js, com cor e texto para a interface. */
    estado(aluno) {
      const e = KA.contas.estado(aluno);                 // 'Ativo' | 'Expirado' | 'Suspenso'
      if (e !== 'Ativo') return { chave: e.toLowerCase(), nome: e, cor: 'r' };
      const dias = this.diasRestantes(aluno);
      if (dias !== null && dias <= 7) return { chave: 'ativo', nome: `Termina em ${dias} dia(s)`, cor: 'w' };
      return { chave: 'ativo', nome: 'Ativo', cor: 'g' };
    },

    /** Aulas consumidas contra o teto do pacote. */
    aulas(aluno) {
      const teto = this.doAluno(aluno).aulas;
      const dadas = KA.programa.aulasDe(aluno.id).filter((a) => a.estado === 'Dada').length;
      return { dadas, teto, restantes: teto === null ? null : Math.max(0, teto - dadas), esgotado: teto !== null && dadas >= teto };
    },

    /* --- Notificações ----------------------------------------------------- */
    notificar(aluno, texto, tipo) {
      aluno.notificacoes = aluno.notificacoes || [];
      aluno.notificacoes.unshift({ id: u.uid(), data: u.hoje(), texto, tipo: tipo || 'info', lida: false });
      aluno.notificacoes = aluno.notificacoes.slice(0, 40);
      KA.state.guardar();
    },
    porLer(aluno) { return (aluno.notificacoes || []).filter((n) => !n.lida).length; },
    marcarLidas(aluno) {
      (aluno.notificacoes || []).forEach((n) => { n.lida = true; });
      KA.state.guardar();
    },

    /* --- Certificados ------------------------------------------------------ */
    /** Só se emite com o programa concluído — é o que dá valor ao papel. */
    podeCertificar(aluno) {
      const pr = KA.programa.progresso(aluno);
      return !!pr.pacote && pr.total > 0 && pr.dominados >= pr.total;
    },

    emitirCertificado(aluno) {
      const pr = KA.programa.progresso(aluno);
      if (!pr.pacote) return null;
      const horas = u.soma(KA.programa.temasDe(pr.pacote.id), (x) => (x.tema.duracao || 0) / 60);
      const cert = {
        id: u.uid(),
        codigo: this.codigoCertificado(),
        aluno: aluno.perfil.nome,
        curso: pr.pacote.nome,
        data: u.hoje(),
        horas: Math.round(horas),
        temas: pr.total,
        emitidoPor: (KA.state.root.mentor || {}).nome || '',
        assinatura: (KA.state.root.mentor || {}).assinatura || null
      };
      aluno.certificados = aluno.certificados || [];
      aluno.certificados.unshift(cert);
      this.notificar(aluno, `Certificado emitido: ${pr.pacote.nome}.`, 'ok');
      KA.state.guardarJa();
      return cert;
    },

    codigoCertificado() {
      return `KA-${new Date().getFullYear()}-${u.letras(4)}-${u.letras(4)}`;
    },

    /** Procura um certificado pelo código, em toda a academia. */
    validar(codigo) {
      const alvo = (codigo || '').trim().toUpperCase();
      for (const a of KA.state.root.alunos)
        for (const c of (a.certificados || []))
          if (c.codigo.toUpperCase() === alvo) return { certificado: c, aluno: a };
      return null;
    }
  };

  KA.acesso = acesso;

  /* O módulo do programa e o app leem a mesma lista, noutro formato.
     Uma só definição de recursos, dois consumidores. */
  if (KA.programa) {
    KA.programa.RECURSOS = RECURSOS.map(([chave, nome, icone, vista]) => ({ chave, nome, icone, vista }));
    if (!KA.programa.recursoAtivo) KA.programa.recursoAtivo = (aluno, chave) => acesso.pode(aluno, chave);
  }
})(window.KA = window.KA || {});
