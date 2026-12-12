/* ==========================================================================
   LOGIN — o ecrã de entrada.

   A senha é verificada pelo servidor (core/sessao.js). Este ecrã só recolhe
   o utilizador e a senha, e oferece a demonstração a quem quer experimentar.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;

  /** O motivo grande do painel da marca: o losango do padrão africano em
      ponto grande, com anéis e pontos, como numa pintura mural. A cor vem
      da marca da academia. */
  const MOTIVO = `<svg class="gb-motivo" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <defs><linearGradient id="gbMotivoCor" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style="stop-color:var(--marca-cor2, #01D7F9)"/>
        <stop offset="1" style="stop-color:var(--marca-cor, #0A62E4)"/></linearGradient></defs>
      <g fill="none" stroke="url(#gbMotivoCor)" stroke-width="2" stroke-linejoin="round">
        <path d="M200 12 388 200 200 388 12 200Z"/>
        <path d="M200 58 342 200 200 342 58 200Z" stroke-dasharray="2 9" stroke-linecap="round" stroke-width="3"/>
        <path d="M200 96 304 200 200 304 96 200Z"/>
        <path d="M200 132 268 200 200 268 132 200Z"/>
      </g>
      <path d="M200 166 234 200 200 234 166 200Z" fill="url(#gbMotivoCor)"/>
      <g fill="url(#gbMotivoCor)">
        <circle cx="200" cy="36" r="4"/><circle cx="364" cy="200" r="4"/><circle cx="200" cy="364" r="4"/><circle cx="36" cy="200" r="4"/>
        <circle cx="200" cy="114" r="3"/><circle cx="286" cy="200" r="3"/><circle cx="200" cy="286" r="3"/><circle cx="114" cy="200" r="3"/>
      </g>
    </svg>`;

  /* As ligações legais, por baixo do formulário de entrada e do de registo. */
  const LEGAL_HTML = `<nav class="gate-legal" aria-label="Sobre o terminal">
      <a href="/conhecer/">Conhecer o terminal</a>
      <a href="/termos/" target="_blank" rel="noopener">Termos de Uso</a>
      <a href="/privacidade/" target="_blank" rel="noopener">Privacidade</a>
      <a href="#" data-cookies>Cookies</a></nav>`;

  const login = {
    mostrar(mensagem, tom) {
      const gate = u.$('#gate');
      const nv = KA.nuvem;
      const academia = nv.ligada() ? (nv.cfg.academiaNome || 'a tua academia') : '';

      gate.innerHTML = `
        <div class="gate-in">
          <aside class="gate-brand">
            ${MOTIVO}
            <div class="gb-top">
              <img src="${u.esc(KA.marca.logo() || 'assets/logo.png')}" alt="" data-marca-logo>
              <div><h1 data-marca-nome>${u.esc(KA.marca.nome())}</h1><span>Kunanga Terminal</span></div>
            </div>
            <div class="gb-mid">
              <p class="gate-claim" data-marca-slogan>${KA.marca.slogan()
                ? u.esc(KA.marca.slogan())
                : 'Consistência antes de resultado. <em>Documenta, revê, repete.</em>'}</p>
            </div>
            <ul class="gb-lista">
              <li><b>Journal</b>Cada operação com o plano, o contexto e a revisão.</li>
              <li><b>Backtesting</b>Repetições da mesma estratégia, sem dinheiro real.</li>
              <li><b>Análise</b>O que os teus números dizem, em múltiplos de risco.</li>
            </ul>
          </aside>

          <div class="gate-lado">
          <form class="gate-form" id="gateForm" autocomplete="on">
            <div class="seg gate-abas mb-4" role="tablist">
              <button type="button" class="on" role="tab" aria-selected="true">Entrar</button>
              <button type="button" role="tab" aria-selected="false" data-registar>Criar conta</button>
            </div>
            <div class="gate-cab"><h2>Entrar</h2>
              <button type="button" class="btn ghost tema-btn" data-tema-toggle></button></div>
            <p class="small">${academia
              ? `Ligado a <b>${u.esc(academia)}</b>. Trader: entra com o teu email. Aluno: entra com o utilizador e a senha que o teu mentor te deu.`
              : 'Aluno: entra com o utilizador e a senha que o teu mentor te deu. Mentor: entra com o teu email.'}</p>

            <div class="fgroup mt-4">
              <label for="gUtilizador">Utilizador ou email</label>
              <input id="gUtilizador" name="username" class="inp" placeholder="nome.apelido"
                     autocomplete="username" autocapitalize="none" spellcheck="false"
                     style="font-size:17px">
            </div>
            <div class="fgroup">
              <label for="gSenha">Senha</label>
              <input id="gSenha" name="password" type="password" class="inp" autocomplete="current-password">
            </div>
            <button class="btn pri" type="submit" style="width:100%;justify-content:center">Entrar no terminal</button>
            <div class="msg mt-3" id="gErro" aria-live="polite" data-tom="${tom || 'info'}">${mensagem ? u.esc(mensagem) : ''}</div>

            <div class="gate-demo">
              <div class="row" style="justify-content:space-between">
                <button type="button" class="btn ghost" id="gAjuda" style="padding:0">
                  Não consigo entrar</button>
                <button type="button" class="btn ghost" data-recuperar style="padding:0">Esqueci-me da senha</button>
                <button type="button" class="btn ghost" data-instalar hidden style="padding:0">${u.icon('download')} Instalar aplicação</button>
              </div>
              ${LEGAL_HTML}
              <div id="gMais" hidden>
                <p class="small mt-3">${academia ? '' : `<b>Aluno:</b> abre primeiro o link que o teu mentor
                  te enviou. É esse link que liga este terminal à tua academia. `}Se perdeste a senha,
                  pede ao teu mentor uma nova.</p>
                <div class="fgroup mt-3">
                  <label for="gLink">Link do teu mentor</label>
                  <div class="row">
                    <input id="gLink" class="inp" placeholder="cola aqui o link que recebeste" autocomplete="off" spellcheck="false">
                    <button type="button" class="btn sm" data-ligar>Ligar</button>
                  </div>
                  <span class="small">Útil se abriste o link noutra aplicação (o WhatsApp abre-o no navegador dele).</span>
                </div>
                <div class="row mt-3">
                  <button type="button" class="btn sm" data-criar-mentor>Criar conta de mentor</button>
                  <button type="button" class="btn sm ghost" data-demo="mentor">Demonstração · mentor</button>
                  <button type="button" class="btn sm ghost" data-demo="aluno">Demonstração · aluno</button>
                </div>
                <p class="small mt-3">A demonstração usa dados de exemplo e nada sai deste navegador.</p>
                ${academia ? '<button type="button" class="btn sm ghost mt-3" data-desligar>Ligar a outra academia</button>' : ''}
              </div>
            </div>
          </form>
          </div>
        </div>`;

      gate.classList.add('on');
      document.body.classList.add('no-shell');
      if (KA.instalar) { KA.instalar.pintar(); KA.instalar.talvez(); }
      KA.tema.pintarBotoes();

      u.$('#gAjuda').addEventListener('click', () => {
        const bloco = u.$('#gMais');
        bloco.hidden = !bloco.hidden;
        u.$('#gAjuda').textContent = bloco.hidden ? 'Não consigo entrar' : 'Esconder';
      });

      u.$('[data-registar]').addEventListener('click', () => this.registar());
      /* Vindo da landing page, abre logo o registo. */
      if (/^#registo/.test(location.hash)) { history.replaceState(null, '', location.pathname + location.search); this.registar(); return; }

      const campo = u.$('#gUtilizador');
      campo.focus();

      u.$('#gateForm').addEventListener('submit', (e) => {
        e.preventDefault();
        this.tentar(campo.value, u.$('#gSenha').value);
      });

      gate.onclick = (e) => {
        const demo = e.target.closest('[data-demo]');
        if (demo) { KA.Auth.entrarDemo(demo.dataset.demo); this.esconder(); KA.app.arrancar(); return; }
        if (e.target.closest('[data-criar-mentor]')) { this.criarMentor(); return; }
        if (e.target.closest('[data-recuperar]')) { this.recuperar(); return; }
        if (e.target.closest('[data-ligar]')) {
          const texto = u.$('#gLink').value;
          if (!/academia=[0-9a-f-]{36}/i.test(texto)) { this.aviso('Esse link não tem o código da academia. Copia-o inteiro da mensagem do mentor.', 'erro'); return; }
          KA.app.lerLinkAcademia(texto);
          KA.marca.carregar();
          this.mostrar('Terminal ligado à academia. Entra com o teu utilizador e a tua senha.', 'ok');
          return;
        }
        if (e.target.closest('[data-desligar]')) { KA.nuvem.desligar(); this.mostrar(); }
      };
    },

    async tentar(identificador, senha) {
      this.aviso('A entrar…');
      const r = await KA.Auth.entrar(identificador, senha);
      if (r.erro) { this.aviso(r.erro, 'erro'); return; }
      if (r.fator) { this.pedirCodigo(r.fator); return; }
      if (r.semAcademia) { this.semAcademia(); return; }
      this.esconder();
      KA.app.arrancar();
    },

    /** O código de 6 dígitos da aplicação de autenticação, depois da senha certa. */
    pedirCodigo(fatorId) {
      u.$('#gateForm').outerHTML = `
        <form class="gate-form" id="gateForm" autocomplete="off" novalidate>
          <div class="gate-cab"><h2>Código de segurança</h2></div>
          <p class="small">Esta conta tem o segundo fator ativo. Abre a aplicação de autenticação
            (Google Authenticator, Authy, 1Password) e escreve o código de 6 dígitos do Kunanga Terminal.</p>
          <div class="fgroup mt-4"><label for="gCodigo">Código</label>
            <input id="gCodigo" class="inp" inputmode="numeric" autocomplete="one-time-code" maxlength="7"
                   pattern="[0-9 ]*" style="font-size:22px;letter-spacing:.3em" required></div>
          <button class="btn pri" type="submit" style="width:100%;justify-content:center">Confirmar</button>
          <div class="msg mt-3" id="gErro" aria-live="polite"></div>
          <button type="button" class="btn ghost mt-3" data-cancelar style="padding:0">Cancelar e sair</button>
        </form>`;
      u.$('#gCodigo').focus();
      u.$('[data-cancelar]').addEventListener('click', async () => { await KA.sessao.sair(); this.mostrar(); });
      u.$('#gateForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const codigo = u.$('#gCodigo').value.replace(/\s/g, '');
        if (!/^\d{6}$/.test(codigo)) { this.aviso('O código tem 6 dígitos.', 'erro'); return; }
        this.aviso('A confirmar…');
        try { await KA.sessao.confirmarTotp(fatorId, codigo); } catch (err) {
          this.aviso(/invalid|expired/i.test(err.message) ? 'Código errado ou fora de tempo. Usa o código que está agora na aplicação.' : err.message, 'erro');
          return;
        }
        const r = await KA.Auth.abrirConta();
        if (r.erro) { this.aviso(r.erro, 'erro'); return; }
        if (r.semAcademia) { this.semAcademia(); return; }
        this.esconder();
        KA.app.arrancar();
      });
    },

    /** "Esqueci-me da senha": o link chega ao email e vale uma vez. */
    recuperar() {
      u.$('#gateForm').outerHTML = `
        <form class="gate-form" id="gateForm" autocomplete="on" novalidate>
          <div class="gate-cab"><h2>Recuperar a senha</h2></div>
          <p class="small">Escreve o email com que criaste a conta. Enviamos um link para escolheres uma senha nova.
            O link só funciona uma vez e expira ao fim de uma hora.</p>
          <div class="fgroup mt-4"><label for="gEmailRec">Email</label>
            <input id="gEmailRec" type="email" class="inp" autocomplete="email" autocapitalize="none" spellcheck="false" required></div>
          <button class="btn pri" type="submit" style="width:100%;justify-content:center">Enviar o link</button>
          <div class="msg mt-3" id="gErro" aria-live="polite"></div>
          <p class="small mt-3">Estudante da academia (entras com um utilizador, sem email)? Pede uma senha nova ao teu mentor.</p>
          <button type="button" class="btn ghost mt-3" data-voltar style="padding:0">Voltar a entrar</button>
        </form>`;
      u.$('#gEmailRec').focus();
      u.$('[data-voltar]').addEventListener('click', () => this.mostrar());
      u.$('#gateForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = u.$('#gEmailRec').value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { this.aviso('Esse email não parece válido.', 'erro'); return; }
        this.aviso('A enviar…');
        try { await KA.sessao.pedirRecuperacao(email); } catch (err) {
          if (err.estado === 429) { this.aviso('Já pediste vários links. Espera uns minutos e tenta de novo.', 'erro'); return; }
        }
        // A mesma resposta exista ou não a conta: não se revela quem está registado.
        this.aviso('Se esse email tiver conta, o link chega dentro de momentos. Vê também a pasta de spam.', 'ok');
      });
    },

    /** Depois do link de recuperação: a senha nova, escrita duas vezes. */
    novaSenha(depois) {
      this.mostrar();
      u.$('#gateForm').outerHTML = `
        <form class="gate-form" id="gateForm" autocomplete="on" novalidate>
          <div class="gate-cab"><h2>Senha nova</h2></div>
          <p class="small">Escolhe a senha nova. As sessões abertas noutros aparelhos fecham.</p>
          <div class="fgroup mt-4"><label for="gNova1">Senha nova <span class="small">(mínimo 8 caracteres)</span></label>
            <input id="gNova1" type="password" class="inp" autocomplete="new-password" minlength="8" required></div>
          <div class="fgroup"><label for="gNova2">Repete a senha</label>
            <input id="gNova2" type="password" class="inp" autocomplete="new-password" minlength="8" required></div>
          <button class="btn pri" type="submit" style="width:100%;justify-content:center">Guardar e entrar</button>
          <div class="msg mt-3" id="gErro" aria-live="polite"></div>
        </form>`;
      u.$('#gNova1').focus();
      u.$('#gateForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const a = u.$('#gNova1').value, b = u.$('#gNova2').value;
        if (a.length < 8) { this.aviso('A senha tem de ter pelo menos 8 caracteres.', 'erro'); return; }
        if (a !== b) { this.aviso('As duas senhas não são iguais.', 'erro'); return; }
        this.aviso('A guardar…');
        try { await KA.sessao.mudarSenha(a); } catch (err) { this.aviso(err.message, 'erro'); return; }
        this.aviso('Senha guardada.', 'ok');
        depois();
      });
    },

    /**
     * Um trader cria a sua conta: nome, email e senha. A conta nasce em
     * período de teste (supabase/functions/registo) e entra logo. Os
     * estudantes não se registam aqui: é a academia que os inscreve.
     */
    registar() {
      const academia = KA.nuvem.academiaId() || (KA.sessao.NUVEM.academia || {}).id;
      u.$('#gateForm').outerHTML = `
        <form class="gate-form" id="gateForm" autocomplete="on" novalidate>
          <div class="seg gate-abas mb-4" role="tablist">
            <button type="button" role="tab" aria-selected="false" data-entrar>Entrar</button>
            <button type="button" class="on" role="tab" aria-selected="true">Criar conta</button>
          </div>
          <div class="gate-cab"><h2>Criar conta</h2>
            <button type="button" class="btn ghost tema-btn" data-tema-toggle></button></div>
          <p class="small" id="rIntro">Para traders. Tens o terminal completo durante o período de teste, sem cartão.
            No fim escolhes um plano, e tudo o que registaste continua lá.</p>
          <div class="fgroup mt-4"><label for="rNome">Nome</label>
            <input id="rNome" class="inp" autocomplete="name" placeholder="Nome e apelido" required></div>
          <div class="fgroup"><label for="rEmail">Email</label>
            <input id="rEmail" type="email" class="inp" autocomplete="email" autocapitalize="none" spellcheck="false" required></div>
          <div class="fgroup"><label for="rSenha">Senha <span class="small">(mínimo 8 caracteres)</span></label>
            <input id="rSenha" type="password" class="inp" autocomplete="new-password" minlength="8" required></div>
          <div class="gate-isco" aria-hidden="true"><label for="rSite">Website</label><input id="rSite" tabindex="-1" autocomplete="off"></div>
          <label class="gate-aceito" for="rTermos"><input type="checkbox" id="rTermos" required>
            <span>Li e aceito os <a href="/termos/" target="_blank" rel="noopener">Termos de Uso</a>
              e a <a href="/privacidade/" target="_blank" rel="noopener">Política de Privacidade</a>.</span></label>
          <button class="btn pri" type="submit" style="width:100%;justify-content:center">Criar conta e começar</button>
          <div class="msg mt-3" id="gErro" aria-live="polite"></div>
          <p class="small mt-3">És estudante da academia? A tua conta é criada pelo teu mentor, que te envia o utilizador e a senha.</p>
          ${LEGAL_HTML}
        </form>`;
      KA.tema.pintarBotoes();
      /* A academia pode já ser gratuita, ou ter data para isso: o texto acompanha. */
      KA.pagamentos.publico(academia).then((d) => {
        const p = u.$('#rIntro');
        if (!p || !d) return;
        const breve = KA.pagamentos.gratuitoEmBreve(d.gratuito_desde || null);
        if (d.gratuito) p.textContent = 'Para traders. O terminal é gratuito: sem cartão e sem mensalidade.';
        else if (breve) p.textContent = `Para traders. Tens ${d.teste_dias} dias com o terminal completo, sem cartão. A ${u.dataLonga(breve)} passa a ser gratuito.`;
      }).catch(() => {});
      u.$('[data-entrar]').addEventListener('click', () => this.mostrar());
      u.$('#rNome').focus();
      u.$('#gateForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const nome = u.$('#rNome').value.trim(), email = u.$('#rEmail').value.trim(), senha = u.$('#rSenha').value;
        if (nome.length < 2) { this.aviso('Escreve o teu nome.', 'erro'); u.$('#rNome').focus(); return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { this.aviso('Esse email não parece válido.', 'erro'); u.$('#rEmail').focus(); return; }
        if (senha.length < 8) { this.aviso('A senha tem de ter pelo menos 8 caracteres.', 'erro'); u.$('#rSenha').focus(); return; }
        if (!u.$('#rTermos').checked) { this.aviso('Para criar a conta, aceita os Termos de Uso e a Política de Privacidade.', 'erro'); u.$('#rTermos').focus(); return; }
        if (!academia) { this.aviso('Este terminal não está ligado a nenhuma academia.', 'erro'); return; }
        const botao = u.$('#gateForm button[type=submit]');
        botao.disabled = true;
        this.aviso('A criar a tua conta…');
        let r, corpo = {};
        try {
          r = await fetch(`${KA.sessao.NUVEM.url}/functions/v1/registo`, {
            method: 'POST',
            headers: { apikey: KA.sessao.NUVEM.chave, 'Content-Type': 'application/json' },
            body: JSON.stringify({ academia_id: academia, nome, email, senha, website: u.$('#rSite').value, termos: KA.LEGAL.versao })
          });
          corpo = await r.json().catch(() => ({}));
        } catch (err) {
          botao.disabled = false;
          this.aviso('Sem ligação à internet.', 'erro'); return;
        }
        if (!r.ok) { botao.disabled = false; this.aviso(corpo.erro || `Erro ${r.status}`, 'erro'); return; }
        if (!KA.nuvem.ligada()) KA.nuvem.guardarConfig({ academiaId: academia, academiaNome: KA.marca.nome() });
        if (corpo.confirmar) { this.confirmarEmail(email, corpo.teste_ate, corpo.gratuito); return; }
        this.aviso('Conta criada. A entrar…', 'ok');
        await this.tentar(email, senha);
        if (KA.Auth.papel()) u.toast(corpo.teste_ate ? `Bem-vindo. O teu período de teste vai até ${u.dataCurta(corpo.teste_ate)}.` : 'Bem-vindo ao Kunanga Terminal.');
      });
    },

    /** Enquanto o link de confirmação é lido: o ecrã de entrada, sem formulário. */
    aConfirmar() {
      this.mostrar();
      u.$('#gateForm').outerHTML = `
        <form class="gate-form" id="gateForm">
          <div class="gate-cab"><h2>A confirmar o teu email…</h2></div>
          <p>Só um momento.</p>
        </form>`;
    },

    /** O link do email foi aberto: a conta está confirmada e a sessão já está aberta. */
    emailConfirmado(sessao, entrar) {
      const s = sessao || {};
      const prazo = s.teste
        ? `O teu período de teste vai até <b>${u.esc(u.dataLonga(s.teste))}</b>, com tudo incluído: journal, ligação ao MT5, análise e backtesting.`
        : 'Já podes usar o terminal.';
      u.$('#gateForm').outerHTML = `
        <form class="gate-form" id="gateForm">
          <div class="gate-cab"><h2>Email confirmado</h2>
            <button type="button" class="btn ghost tema-btn" data-tema-toggle></button></div>
          <p>A tua conta no Kunanga Terminal está ativa.</p>
          <p class="mt-3">${prazo}</p>
          <p class="small mt-3">Para voltares a entrar, usa o teu email e a senha que escolheste.</p>
          <button type="submit" class="btn pri mt-4" style="width:100%;justify-content:center">Entrar no terminal</button>
        </form>`;
      KA.tema.pintarBotoes();
      u.$('#gateForm').addEventListener('submit', (e) => { e.preventDefault(); entrar(); });
    },

    /** Depois do registo: falta abrir o link que chegou ao email. */
    confirmarEmail(email, testeAte, gratuito) {
      u.$('#gateForm').outerHTML = `
        <form class="gate-form" id="gateForm">
          <div class="gate-cab"><h2>Confirma o teu email</h2>
            <button type="button" class="btn ghost tema-btn" data-tema-toggle></button></div>
          <p>Enviámos um link para <b>${u.esc(email)}</b>. Abre-o e entras logo no terminal, com tudo incluído
            ${gratuito ? 'e sem pagar' : testeAte ? `até ${u.dataLonga(testeAte)}` : 'durante o período de teste'}.</p>
          <p class="small mt-3">Não chegou? Vê a pasta de spam ou de promoções. Pode demorar um minuto.</p>
          <div class="row mt-4" style="gap:10px;flex-wrap:wrap">
            <button type="button" class="btn" data-reenviar>Enviar outra vez</button>
            <button type="button" class="btn ghost" data-ja-confirmei>Já confirmei: entrar</button>
          </div>
          <div class="msg mt-3" id="gErro" aria-live="polite"></div>
        </form>`;
      KA.tema.pintarBotoes();
      u.$('[data-reenviar]').addEventListener('click', async (e) => {
        e.target.disabled = true;
        try { await KA.sessao.reenviarConfirmacao(email); this.aviso('Enviámos outro link. Vê o teu email.', 'ok'); }
        catch (err) { this.aviso(/rate|limit|seconds/i.test(err.message) ? 'Espera um minuto antes de pedir outro email.' : err.message, 'erro'); }
        setTimeout(() => { e.target.disabled = false; }, 30000);
      });
      u.$('[data-ja-confirmei]').addEventListener('click', () => {
        this.mostrar('Entra com o email e a senha que escolheste.', 'ok');
        const c = u.$('#gUtilizador');
        if (c) { c.value = email; u.$('#gSenha').focus(); }
      });
    },

    /** Uma conta de mentor nova: o email, a senha e o nome da academia. */
    criarMentor() {
      u.$('#gateForm').outerHTML = `
        <form class="gate-form" id="gateForm">
          <div class="row"><h2>Conta de mentor</h2></div>
          <p class="small">Cria a tua conta e a tua academia. Depois inscreves os alunos na consola.</p>
          <div class="fgroup mt-4"><label for="cEmail">Email</label>
            <input id="cEmail" type="email" class="inp" autocomplete="email" required></div>
          <div class="fgroup"><label for="cSenha">Senha <span class="small">(mínimo 10 caracteres)</span></label>
            <input id="cSenha" type="password" class="inp" autocomplete="new-password" minlength="10" required></div>
          <div class="fgroup"><label for="cAcademia">Nome da academia</label>
            <input id="cAcademia" class="inp" placeholder="Kunanga Academy" required></div>
          <button class="btn pri" type="submit" style="width:100%;justify-content:center">Criar conta</button>
          <button type="button" class="btn ghost mt-3" data-voltar style="width:100%;justify-content:center">Voltar</button>
          <div class="msg mt-3" id="gErro" aria-live="polite"></div>
        </form>`;
      u.$('#cEmail').focus();
      u.$('[data-voltar]').addEventListener('click', () => this.mostrar());
      u.$('#gateForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = u.$('#cEmail').value.trim(), senha = u.$('#cSenha').value, nome = u.$('#cAcademia').value.trim();
        if (senha.length < 10) { this.aviso('A senha precisa de pelo menos 10 caracteres.', 'erro'); return; }
        this.aviso('A criar a conta…');
        let comSessao;
        try { comSessao = await KA.sessao.criarConta(email, senha); } catch (err) { this.aviso(err.message, 'erro'); return; }
        if (!comSessao) {
          this.aviso('Conta criada. Abre o email de confirmação que te enviámos e depois entra aqui com o email e a senha.', 'ok');
          return;
        }
        // Uma conta que já foi convidada para uma academia entra nela.
        const r = await KA.Auth.abrirConta();
        if (r.erro) { this.aviso(r.erro, 'erro'); return; }
        if (r.semAcademia) { await this.criarAcademia(nome); return; }
        this.esconder();
        KA.app.arrancar();
      });
    },

    /** Entrou, mas a conta ainda não pertence a nenhuma academia. */
    semAcademia() {
      u.$('#gateForm').outerHTML = `
        <form class="gate-form" id="gateForm">
          <div class="row"><h2>Sem academia</h2></div>
          <p class="small">A tua conta ainda não pertence a nenhuma academia. Se és aluno, pede ao
            teu mentor que te inscreva. Se és mentor, cria a tua academia.</p>
          <div class="fgroup mt-4"><label for="cAcademia">Nome da academia</label>
            <input id="cAcademia" class="inp" placeholder="Kunanga Academy" required></div>
          <button class="btn pri" type="submit" style="width:100%;justify-content:center">Criar academia</button>
          <button type="button" class="btn ghost mt-3" data-voltar style="width:100%;justify-content:center">Sair</button>
          <div class="msg mt-3" id="gErro" aria-live="polite"></div>
        </form>`;
      u.$('[data-voltar]').addEventListener('click', async () => { await KA.sessao.sair(); this.mostrar(); });
      u.$('#gateForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.criarAcademia(u.$('#cAcademia').value.trim());
      });
    },

    async criarAcademia(nome) {
      if (!nome) { this.aviso('Indica o nome da academia.', 'erro'); return; }
      this.aviso('A criar a academia…');
      try {
        const id = await KA.nuvem.criarAcademia(nome);
        KA.nuvem.guardarConfig({ academiaId: id, academiaNome: nome });
      } catch (err) { this.aviso(err.message, 'erro'); return; }
      const r = await KA.Auth.abrirConta();
      if (r.erro) { this.aviso(r.erro, 'erro'); return; }
      KA.state.root.mentor = Object.assign(KA.state.root.mentor || {}, { nome: KA.state.root.mentor.nome || 'Mentor' });
      this.esconder();
      KA.app.arrancar();
    },

    /**
     * A linha de estado do ecrã de entrada. O vermelho fica só para o que
     * correu mal: o que está a acontecer é neutro e o que correu bem é verde.
     */
    aviso(texto, tom) {
      const el = u.$('#gErro');
      if (!el) return;
      el.textContent = texto || '';
      el.dataset.tom = tom || 'info';
    },

    esconder() {
      u.$('#gate').classList.remove('on');
      u.$('#gate').innerHTML = '';
      document.body.classList.remove('no-shell');
    }
  };

  KA.login = login;
})(window.KA = window.KA || {});
