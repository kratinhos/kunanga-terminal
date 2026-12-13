/* ==========================================================================
   SESSÃO — contas reais, verificadas pelo servidor (Supabase Auth).

   É aqui que a senha é verificada: o terminal manda-a ao Auth, e o Auth
   devolve um token assinado que o servidor confere em cada pedido. As regras
   de acesso da base de dados (RLS) usam esse token para decidir o que cada
   pessoa pode ler e escrever — o navegador já não decide nada sozinho.

   O mentor entra com o seu email. O aluno entra com o utilizador que o mentor
   lhe deu; por trás, esse utilizador corresponde a um email interno que
   nunca recebe correio (ver emailInterno). A mesma regra existe na Edge
   Function `contas`, que é quem cria essas contas.

   O endereço do projeto e a chave publicável vão no próprio ficheiro: são
   públicos por natureza. O que protege os dados são as regras do servidor.
   ========================================================================== */
(function (KA) {
  /** Os documentos legais em vigor. Mudar a versão quando os textos mudarem. */
  KA.LEGAL = { versao: '2026-12-13', termos: '/termos/', privacidade: '/privacidade/' };

  'use strict';

  const NUVEM = {
    url: 'https://dbvkbhdsfqelgreuvnbg.supabase.co',
    chave: 'sb_publishable_LJFdpT1yB1pqa5dqoBUzQA_YJ38bJMj',
    /* A academia deste site. Com ela, o aluno entra só com o utilizador e
       a senha, sem precisar do link de ligação. Um site de outra academia
       muda este id (ou deixa-o a null e liga-se pelo link). */
    academia: { id: '6c207acb-c51d-4218-9d88-41590b81fa21', nome: 'Kunanga Academy' }
  };

  const sessao = {
    NUVEM,
    _s: null,      // { access_token, refresh_token, expires_at, user: { id, email } }

    carregar() { this._s = KA.Store.get('sessao-nuvem') || null; return this._s; },
    ativa() { return !!(this._s && this._s.refresh_token); },
    utilizador() { return this._s ? this._s.user : null; },

    /** O email interno de um aluno: utilizador + o início do id da academia. */
    emailInterno(username, academiaId) {
      return `${String(username).trim().toLowerCase()}.${String(academiaId).replace(/-/g, '').slice(0, 12)}@alunos.kunanga.app`;
    },

    _guardar(r) {
      this._s = {
        access_token: r.access_token,
        refresh_token: r.refresh_token,
        expires_at: r.expires_at || Math.floor(Date.now() / 1000) + (r.expires_in || 3600),
        user: { id: r.user.id, email: r.user.email }
      };
      KA.Store.set('sessao-nuvem', this._s);
    },

    async _auth(caminho, corpo, metodo, token) {
      let r;
      try {
        r = await fetch(`${NUVEM.url}/auth/v1/${caminho}`, {
          method: metodo || 'POST',
          headers: Object.assign({ apikey: NUVEM.chave, 'Content-Type': 'application/json' },
            token ? { Authorization: 'Bearer ' + token } : {}),
          body: corpo ? JSON.stringify(corpo) : undefined
        });
      } catch (e) {
        throw new Error('Sem ligação à internet.');
      }
      const dados = await r.json().catch(() => ({}));
      if (!r.ok) {
        const msg = dados.error_description || dados.msg || dados.message || '';
        const e = new Error(/invalid login|invalid_grant|credentials/i.test(msg + (dados.error_code || ''))
          ? 'Utilizador ou senha errados.'
          : /not confirmed/i.test(msg) ? 'Ainda não confirmaste o email. Abre o link que te enviámos (vê também a pasta de spam).'
          : /banned/i.test(msg) ? 'Esta conta está suspensa. Fala com o teu mentor.'
          : msg || `Erro ${r.status}`);
        e.estado = r.status;
        throw e;
      }
      return dados;
    },

    async entrar(email, senha) {
      this._guardar(await this._auth('token?grant_type=password', { email, password: senha }));
      return this._s.user;
    },

    /** Conta nova de mentor (o email recebe um link de confirmação). */
    async criarConta(email, senha) {
      const r = await this._auth('signup', { email, password: senha });
      if (r.access_token) this._guardar(r);
      return !!r.access_token;
    },

    async renovar() {
      if (!this._s) throw new Error('Sem sessão.');
      try {
        this._guardar(await this._auth('token?grant_type=refresh_token', { refresh_token: this._s.refresh_token }));
      } catch (e) {
        if (e.estado && e.estado < 500) this.limpar();   // token revogado: é preciso entrar de novo
        throw e;
      }
    },

    /** Um token válido, renovado se faltar menos de um minuto. */
    async token() {
      if (!this._s) return null;
      if (this._s.expires_at * 1000 - Date.now() < 60000) await this.renovar();
      return this._s.access_token;
    },

    async mudarSenha(nova) {
      const t = await this.token();
      await this._auth('user', { password: nova }, 'PUT', t);
      // Os outros aparelhos com sessão aberta saem; este continua.
      await this._auth('logout?scope=others', null, 'POST', t).catch(() => {});
    },

    /** Envia o link de recuperação da senha (uso único, expira). Não diz se o email existe. */
    async pedirRecuperacao(email) {
      await this._auth(`recover?redirect_to=${encodeURIComponent(location.origin + '/')}`, { email });
    },

    /* ---- Segundo fator (TOTP: Google Authenticator, Authy, 1Password…) ---- */

    /** O nível da sessão: aal1 = só senha; aal2 = senha e código. */
    nivel() {
      try {
        const b = this._s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(atob(b + '==='.slice((b.length + 3) % 4))).aal || 'aal1';
      } catch (e) { return 'aal1'; }
    },

    /** O fator TOTP confirmado desta conta, ou null. */
    async fatorTotp() {
      const user = await this._auth('user', null, 'GET', await this.token());
      return (user.factors || []).find((f) => f.factor_type === 'totp' && f.status === 'verified') || null;
    },

    /** Começa a inscrição: devolve { id, segredo, uri } para o QR e a confirmação. */
    async inscreverTotp() {
      const t = await this.token();
      // Uma inscrição antiga por confirmar não deixa criar outra com o mesmo nome.
      const user = await this._auth('user', null, 'GET', t);
      for (const f of (user.factors || []).filter((x) => x.status !== 'verified')) {
        await this._auth(`factors/${f.id}`, null, 'DELETE', t).catch(() => {});
      }
      const r = await this._auth('factors', { factor_type: 'totp', friendly_name: 'Kunanga Terminal' }, 'POST', t);
      return { id: r.id, segredo: r.totp.secret, uri: r.totp.uri };
    },

    /** Confirma um código de 6 dígitos; a sessão passa a aal2. */
    async confirmarTotp(fatorId, codigo) {
      const t = await this.token();
      const ch = await this._auth(`factors/${fatorId}/challenge`, {}, 'POST', t);
      const r = await this._auth(`factors/${fatorId}/verify`, { challenge_id: ch.id, code: String(codigo).replace(/\s/g, '') }, 'POST', t);
      this._guardar(r);
    },

    async removerTotp(fatorId) {
      await this._auth(`factors/${fatorId}`, null, 'DELETE', await this.token());
    },

    limpar() { this._s = null; KA.Store.remove('sessao-nuvem'); },

    /** O endereço traz o regresso do link de confirmação do email (com sessão, ou com um erro)? */
    linkDeConfirmacao() { return /[#&](access_token|error_description)=/.test(location.hash); },

    /**
     * Entra com a sessão que o link de confirmação do email traz no endereço,
     * e limpa o endereço para os tokens não ficarem à vista nem no histórico.
     */
    async entrarPeloLink() {
      const p = new URLSearchParams(location.hash.replace(/^#/, ''));
      history.replaceState(null, '', location.pathname + location.search);
      if (p.get('error_description') || p.get('error')) {
        const expirou = /expired|invalid/i.test((p.get('error_code') || '') + (p.get('error_description') || ''));
        throw new Error(expirou
          ? 'O link de confirmação já não é válido. Entra com o teu email e a tua senha: se ainda faltar confirmar, enviamos outro.'
          : (p.get('error_description') || 'Não foi possível confirmar o email.').replace(/\+/g, ' '));
      }
      /* type=recovery: o link de "Esqueci-me da senha". Quem chama pede a senha nova. */
      this.tipoLink = p.get('type') || 'signup';
      const access = p.get('access_token'), refresh = p.get('refresh_token');
      if (!access || !refresh) throw new Error('O link de confirmação está incompleto.');
      const user = await this._auth('user', null, 'GET', access);
      this._guardar({ access_token: access, refresh_token: refresh, expires_in: Number(p.get('expires_in')) || 3600, user });
      return user;
    },

    /** Volta a enviar o email de confirmação de uma conta por confirmar. */
    async reenviarConfirmacao(email) {
      await this._auth(`resend?redirect_to=${encodeURIComponent(location.origin + '/')}`, { type: 'signup', email });
    },

    async sair() {
      const t = this._s && this._s.access_token;
      this.limpar();
      if (t) { try { await this._auth('logout', null, 'POST', t); } catch (e) { /* já saiu deste lado */ } }
    }
  };

  KA.sessao = sessao;
})(window.KA = window.KA || {});
