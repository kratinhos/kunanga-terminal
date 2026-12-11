/* ==========================================================================
   CONTAS — utilizador, validade do acesso e estado da conta.

   Uma conta de aluno tem:
     username   gerado a partir do nome, único na academia
     criado     data de criação
     ultimoAcesso  carimbo da última entrada
     matricula.expira  data em que o acesso caduca

   A senha já não vive aqui. É o servidor (Supabase Auth) que a guarda e a
   verifica, e é a Edge Function `contas` que a gera quando o mentor cria a
   conta ou pede uma nova — ver core/sessao.js. O terminal só a vê no
   instante em que o servidor a devolve, para o mentor a entregar.

   O estado da conta é calculado, não guardado — assim nunca fica dessincronizado:
     Suspenso  o mentor bloqueou
     Expirado  passou a data de validade
     Ativo     tudo em ordem
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;

  /* A última senha temporária devolvida pelo servidor nesta sessão, só para
     a mostrar uma vez ao mentor. Nunca é guardada em `state.root`, por isso
     nunca chega ao localStorage nem à nuvem — desaparece ao recarregar. */
  let ultimaSenhaPlano = null;

  const contas = {
    /* --- Geração ---------------------------------------------------------- */

    /** "Ana Kiluanje" → "ana.kiluanje", com sufixo se já existir. */
    gerarUsername(nome) {
      const base = (nome || 'aluno')
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().trim().split(/\s+/).slice(0, 2).join('.')
        .replace(/[^a-z0-9.]/g, '').replace(/\.{2,}/g, '.').replace(/^\.|\.$/g, '') || 'aluno';
      const usados = new Set(KA.state.root.alunos.map((a) => (a.username || '').toLowerCase()));
      if (!usados.has(base)) return base;
      let i = 2;
      while (usados.has(base + i)) i++;
      return base + i;
    },

    /** Preenche o que falta a uma conta de aluno. */
    garantirCredenciais(a) {
      let mudou = false;
      if (!a.username) { a.username = this.gerarUsername(a.perfil.nome); mudou = true; }
      if (!a.criado) { a.criado = u.hoje(); mudou = true; }
      return mudou;
    },

    /** Guarda em memória a senha que o servidor acabou de devolver. */
    lembrarSenha(id, senha) { ultimaSenhaPlano = { id, senha }; },

    /** A senha em texto simples, só se tiver sido gerada agora mesmo nesta sessão. */
    senhaPlanoDe(id) {
      return (ultimaSenhaPlano && ultimaSenhaPlano.id === id) ? ultimaSenhaPlano.senha : null;
    },

    /* --- Validade --------------------------------------------------------- */

    /** Calcula a data de expiração a partir dos dias de acesso do pacote. */
    calcularExpiracao(inicio, dias) {
      if (!dias) return '';                 // 0 ou vazio = acesso sem prazo
      return u.iso(new Date(new Date(inicio || u.hoje()).getTime() + dias * 864e5));
    },

    diasRestantes(a) {
      const exp = (a.matricula || {}).expira;
      if (!exp) return null;                // sem prazo
      return u.diffDias(u.hoje(), exp);
    },

    expirado(a) {
      const d = this.diasRestantes(a);
      return d !== null && d < 0;
    },

    /** 'Suspenso' | 'Expirado' | 'Ativo' */
    estado(a) {
      if (a.ativo === false) return 'Suspenso';
      if (this.expirado(a)) return 'Expirado';
      return 'Ativo';
    },

    tagEstado(a) {
      const e = this.estado(a);
      const cls = e === 'Ativo' ? 'g' : e === 'Expirado' ? 'w' : 'r';
      return `<span class="tag ${cls}">${e}</span>`;
    },

    /** Estende o acesso em N dias a partir de hoje (ou do fim atual). */
    renovar(a, dias) {
      const m = a.matricula || (a.matricula = {});
      const base = m.expira && u.diffDias(u.hoje(), m.expira) > 0 ? m.expira : u.hoje();
      m.expira = this.calcularExpiracao(base, dias);
      KA.state.guardarJa();
      return m.expira;
    },

    /* --- Sessão ----------------------------------------------------------- */
    registarAcesso(a) {
      a.ultimoAcesso = new Date().toISOString();
      KA.state.guardar();
    },

    /** "hoje", "ontem", "há 4 dias" ou "nunca entrou". */
    ultimoAcessoTexto(a) {
      if (!a.ultimoAcesso) return 'nunca entrou';
      const d = u.diffDias(u.iso(new Date(a.ultimoAcesso)), u.hoje());
      return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`;
    }
  };

  KA.contas = contas;
})(window.KA = window.KA || {});
