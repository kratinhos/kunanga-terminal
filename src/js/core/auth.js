/* ==========================================================================
   AUTH — papéis e sessão.

   Há dois modos:

   • Conta da academia — o servidor verifica a senha (core/sessao.js) e diz a
     que academia a conta pertence e com que papel (tabela `membros`). Cada
     conta tem o seu espaço de dados neste navegador, e a nuvem só lhe entrega
     o que as regras do servidor deixam ver.

   • Demonstração — dados de exemplo, sem conta e sem nuvem, para
     experimentar o terminal. Nada do que se faz aqui sai do navegador.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;

  const Auth = {
    /** Código legível, sem caracteres ambíguos (certificados e afins). */
    gerarCodigo() {
      return 'KA-' + u.letras(4);
    },

    sessao() { return KA.state.root.sessao; },
    papel()  { return (KA.state.root.sessao || {}).papel || null; },
    eMentor() { return this.papel() === 'mentor'; },

    /**
     * Entra com uma conta da academia: o mentor com o email, o aluno com o
     * utilizador que recebeu (precisa de o terminal já estar ligado à
     * academia, pelo link do mentor).
     * @returns {Promise<{papel:string}|{erro:string}|{semAcademia:true}>}
     */
    async entrar(identificador, senha) {
      const id = (identificador || '').trim();
      if (!id || !senha) return { erro: 'Escreve o utilizador (ou email) e a senha.' };
      let email;
      if (id.includes('@')) email = id.toLowerCase();
      else {
        if (!KA.nuvem.ligada()) {
          return { erro: 'Este terminal ainda não está ligado à tua academia. Abre o link que o teu mentor te enviou, ou cola-o em «Não consigo entrar».' };
        }
        email = KA.sessao.emailInterno(id, KA.nuvem.academiaId());
      }
      try { await KA.sessao.entrar(email, senha); } catch (e) { return { erro: e.message }; }
      // Com o segundo fator ativo, a senha não chega: falta o código.
      try {
        const f = await KA.sessao.fatorTotp();
        if (f && KA.sessao.nivel() !== 'aal2') return { fator: f.id };
      } catch (e) { return { erro: e.message }; }
      return this.abrirConta();
    },

    /**
     * Depois de o servidor aceitar a senha: descobre a academia e o papel,
     * abre o espaço local desta conta e traz o que é dela da nuvem.
     */
    async abrirConta() {
      let lista;
      try { lista = await KA.nuvem.minhasAcademias(); } catch (e) { return { erro: e.message }; }
      if (!lista.length) return { semAcademia: true };
      const ativas = lista.filter((m) => m.ativo);
      if (!ativas.length) {
        await KA.sessao.sair();
        return { erro: 'Esta conta está suspensa. Fala com o teu mentor.' };
      }
      const m = ativas.find((x) => x.academia_id === KA.nuvem.academiaId()) || ativas[0];
      KA.nuvem.guardarConfig({ academiaId: m.academia_id, academiaNome: (m.academias || {}).nome || '', gratuitoDesde: m.gratuitoDesde || null });

      KA.state.carregar(`db:${m.academia_id}:${KA.sessao.utilizador().id}`);
      const raiz = KA.state.root;
      if (m.papel === 'mentor') {
        raiz.sessao = { papel: 'mentor', alunoId: null };
      } else {
        let a = raiz.alunos.find((x) => x.id === m.aluno_id);
        if (!a) {
          a = Object.assign(KA.ALUNO_VAZIO(), { id: m.aluno_id, username: m.username });
          const meta = (KA.sessao.utilizador() || {}).user_metadata || {};
          if (meta.nome) a.perfil.nome = String(meta.nome).trim();
          raiz.alunos.push(a);
        }
        raiz.sessao = { papel: 'aluno', alunoId: a.id, bloqueado: !!(m.acesso_ate && m.acesso_ate < u.hoje()),
          teste: m.teste_ate || null, plano: m.plano || null, acessoAte: m.acesso_ate || null,
          mensalidade: m.cobranca_mensal != null };
      }
      KA.state.guardarJa();

      // Suspenso por falta de pagamento: entra só para pagar, sem sincronizar.
      if (raiz.sessao.bloqueado) return { papel: m.papel };

      // Entra mesmo que a sincronização falhe: o botão da nuvem mostra o erro.
      try { await KA.nuvem.sincronizar(); } catch (e) { /* fica para o próximo sincronizar */ }
      if (m.papel === 'aluno') this.verificarAcesso();

      if (m.papel === 'aluno') {
        const a = KA.state.alunoAtivo();
        if (KA.contas.estado(a) === 'Expirado') {
          await this.sair();
          return { erro: 'O teu acesso expirou. Fala com o teu mentor para renovar.' };
        }
        KA.contas.registarAcesso(a);
      }
      return { papel: m.papel };
    },

    /** O aviso de pagamento a mostrar ao aluno (null = nada a dizer). */
    aviso: null,

    /**
     * Volta a perguntar ao servidor se o aluno tem o acesso em dia, e se há
     * mensalidade por pagar. O servidor é quem bloqueia; isto só acerta o
     * que o terminal mostra (o menu reduzido e a faixa de aviso).
     */
    async verificarAcesso() {
      if (!KA.nuvem.ativa()) return;
      if (this.papel() === 'mentor') { KA.pagamentos.dadosPagamento().catch(() => {}); return; }
      if (this.papel() !== 'aluno') return;
      try {
        const m = (await KA.nuvem.minhasAcademias()).find((x) => x.academia_id === KA.nuvem.academiaId());
        if (!m) return;
        const s = KA.state.root.sessao;
        const eraGratuito = KA.pagamentos.eGratuito();
        KA.nuvem.guardarConfig({ gratuitoDesde: m.gratuitoDesde || null });
        const emBreve = KA.pagamentos.gratuitoEmBreve();
        s.mensalidade = m.cobranca_mensal != null;
        const bloqueado = !!(m.acesso_ate && m.acesso_ate < u.hoje());
        s.teste = m.teste_ate || null; s.plano = m.plano || null; s.acessoAte = m.acesso_ate || null;
        this.aviso = null;
        /* Período de teste: a contagem dos dias, sempre à vista, e o convite para escolher um plano. */
        if (m.teste_ate && !bloqueado) {
          const dias = KA.pagamentos.diasDeTeste(m.teste_ate);
          this.aviso = {
            planos: true, urgente: dias <= 3 && !emBreve,
            titulo: dias <= 0 ? 'O teu período de teste termina hoje.'
              : `Período de teste: ${dias === 1 ? 'falta 1 dia' : `faltam ${dias} dias`}.`,
            texto: emBreve ? `A ${u.dataLonga(emBreve)} o terminal passa a ser gratuito.${m.teste_ate >= emBreve ? ' Não precisas de escolher um plano.' : ''}`
              : `Escolhe um plano antes de ${u.dataCurta(m.teste_ate)} para continuares com o journal, a análise e a ligação MT5 sem interrupção.`
          };
        } else if (m.plano && m.cobranca_mensal == null && !bloqueado && m.acesso_ate) {
          const dias = KA.pagamentos.diasDeTeste(m.acesso_ate);
          if (dias <= 7) this.aviso = {
            planos: true, urgente: dias <= 2,
            titulo: `O teu plano ${KA.pagamentos.nomePlano(m.plano).toLowerCase()} termina a ${u.dataCurta(m.acesso_ate)}.`,
            texto: emBreve ? `A ${u.dataLonga(emBreve)} o terminal passa a ser gratuito.`
              : 'Renova para não perderes o acesso. Os teus registos ficam guardados na mesma.'
          };
        }
        if (m.cobranca_mensal != null && !bloqueado) {
          const aberta = (await KA.pagamentos.minhas())
            .filter((f) => f.estado === 'pendente' || f.estado === 'rejeitada')
            .sort((a, b) => a.vence.localeCompare(b.vence))[0];
          if (aberta) {
            const atraso = KA.pagamentos.emAtraso(aberta);
            this.aviso = {
              titulo: atraso ? `Mensalidade de ${KA.pagamentos.mes(aberta.periodo)} em atraso.` : `Mensalidade de ${KA.pagamentos.mes(aberta.periodo)} por pagar.`,
              texto: m.acesso_ate ? `O acesso fica suspenso a ${u.dataCurta(m.acesso_ate)} se não for paga.` : ''
            };
          }
        }
        if (bloqueado !== !!s.bloqueado) {
          s.bloqueado = bloqueado;
          KA.state.guardarJa();
          KA.guia.parar();
          KA.app.pintarMenu();
          KA.app.ir(bloqueado ? KA.app.vistaBloqueado() : 'dashboard');
          if (!bloqueado) KA.nuvem.sincronizar().then(() => KA.app.render(true)).catch(() => {});
        } else {
          if (eraGratuito !== KA.pagamentos.eGratuito()) KA.app.pintarMenu();
          KA.app.render(true);
        }
      } catch (e) { /* sem rede: fica o que se sabia */ }
    },

    /** Demonstração: os dados de exemplo, sem conta. */
    entrarDemo(papel) {
      KA.state.carregar('db');
      const raiz = KA.state.root;
      /* Quem abriu a demonstração antes de haver traders de exemplo recebe-os
         agora, uma vez. Se os apagar, não voltam. */
      if (!raiz.tradersDemo && KA.tradersDemo) {
        raiz.alunos = raiz.alunos.concat(KA.tradersDemo());
        raiz.tradersDemo = true;
      }
      const primeiro = raiz.alunos.find((a) => a.tipo !== 'trader') || raiz.alunos[0];
      raiz.sessao = papel === 'mentor' || !primeiro
        ? { papel: 'mentor', alunoId: null }
        : { papel: 'aluno', alunoId: primeiro.id };
      KA.state.guardarJa();
    },

    async sair() {
      KA.state.root.sessao = { papel: null, alunoId: null };
      KA.state.guardarJa();
      if (!KA.state.eDemo()) {
        await KA.sessao.sair();
        KA.state.carregar('db');
        KA.state.root.sessao = { papel: null, alunoId: null };
        KA.state.guardarJa();
      }
    },

    /** O mentor entra no espaço de um aluno para o acompanhar. */
    verComoAluno(id) {
      KA.state.root.sessao = { papel: 'mentor', alunoId: id, aVer: true };
      KA.state.guardar();
    }
  };

  KA.Auth = Auth;
})(window.KA = window.KA || {});
