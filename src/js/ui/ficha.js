/* ==========================================================================
   FICHA — criar a conta de trader, uma pergunta de cada vez.

   O nome, cinco perguntas curtas que se podem saltar, e no fim o email e a
   senha. À esquerda fica a ficha, que se vai preenchendo e deixa voltar a
   qualquer resposta.

   As respostas servem para o terminal saber por onde a pessoa deve começar
   (ligar o MT5, importar um ficheiro, escrever a primeira operação). Ficam
   neste navegador até à primeira entrada e passam depois para o perfil. O
   registo no servidor continua a receber só nome, email e senha.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;
  const CHAVE = 'ficha-registo';

  /* Cada opção: [valor, o que quer dizer, ícone]. Um ícone que começa por / é uma imagem. */
  const BLOCO = '/conhecer/img/blocos/';
  const PERGUNTAS = [
    { id: 'estilo', rotulo: 'Estilo', titulo: 'Como operas?', opcoes: [
      ['Day trade', 'Abres e fechas no mesmo dia.', 'diurno'],
      ['Scalping', 'Muitas entradas, cada uma de poucos minutos.', 'raio'],
      ['Swing', 'Ficas na posição alguns dias ou semanas.', 'ondas'],
      ['Posição', 'Ficas na posição semanas ou meses.', 'montanha'],
      ['Ainda não sei', 'O journal ajuda-te a descobrir.', 'ajuda']] },
    { id: 'mercados', rotulo: 'Mercados', titulo: 'O que operas?', varias: 6, opcoes: [
      ['Forex', '', 'trocas'], ['Índices', '', 'indice'], ['Futuros', '', 'camadas'], ['Ouro e metais', '', 'moedas'], ['Cripto', '', 'bitcoin'], ['Ações', '', 'colunas']] },
    { id: 'plataforma', rotulo: 'Plataforma', titulo: 'Onde executas as tuas operações?', opcoes: [
      ['MT5', 'As operações entram sozinhas, com um robô que só lê o histórico.', BLOCO + 'mt5.webp'],
      ['MT4', 'As operações entram sozinhas, com um robô que só lê o histórico.', BLOCO + 'mt4.webp'],
      ['cTrader', 'As operações entram sozinhas, com um cBot que só lê o histórico.', BLOCO + 'ctrader.webp'],
      ['NinjaTrader', 'Ligação automática em teste. Também podes importar o ficheiro.', BLOCO + 'ninjatrader.webp'],
      ['Tradovate', 'Importas o ficheiro CSV da tua conta.', BLOCO + 'tradovate.webp'],
      ['TradingView', 'Importas o histórico do painel de negociação.', BLOCO + 'tradingview.webp'],
      ['Outra', 'Escreves as operações à mão ou importas um CSV.', BLOCO + 'csv.webp']] },
    { id: 'conta', rotulo: 'Conta', titulo: 'Com que conta operas agora?', opcoes: [
      ['Conta própria', '', 'bolsa'], ['Avaliação de uma mesa', '', 'edificio'], ['Conta financiada', '', 'aprovado'], ['Conta demo', '', 'ensaio'], ['Ainda não opero', '', 'ampulheta']] },
    { id: 'objetivos', rotulo: 'Objetivo', titulo: 'O que vens cá fazer?', varias: 3, opcoes: [
      ['Ganhar consistência', '', 'repetir'], ['Passar uma avaliação', '', 'trofeu'], ['Perceber os meus erros', '', 'lupa'],
      ['Controlar o risco', '', 'escudo'], ['Testar a minha estratégia', '', 'velas'], ['Ter tudo registado num sítio', '', 'caderno']] }
  ];

  const texto = (v) => (Array.isArray(v) ? v.join(', ') : v || '');
  const tem = (v) => !!(Array.isArray(v) ? v.length : v);

  const ficha = {
    PERGUNTAS, i: 0, d: {},

    /** Os botões de resposta de uma pergunta. */
    opcoes(p, valor) {
      const on = (o) => (p.varias ? (valor || []).includes(o) : valor === o);
      return `<div class="fi-opcoes" role="group" aria-label="${u.esc(p.titulo)}" data-pergunta="${p.id}">
        ${p.opcoes.map(([o, , ic]) => `<button type="button" class="fi-op" aria-pressed="${on(o)}" data-op="${u.esc(o)}">${ic[0] === '/' ? `<img src="${ic}" alt="" width="34" height="34">` : u.icon(ic, 19)}<span>${u.esc(o)}</span></button>`).join('')}
      </div>`;
    },

    /** O valor da pergunta depois de um toque numa resposta. */
    escolher(p, valor, o) {
      if (!p.varias) return valor === o ? '' : o;
      const lista = (valor || []).slice(), k = lista.indexOf(o);
      if (k >= 0) { lista.splice(k, 1); return lista; }
      if (lista.length >= p.varias) lista.shift();
      lista.push(o);
      return lista;
    },

    marcar(grupo, p, valor) {
      u.$$('.fi-op', grupo).forEach((b) =>
        b.setAttribute('aria-pressed', p.varias ? valor.includes(b.dataset.op) : valor === b.dataset.op));
    },

    /** O azul da resposta enche a partir do ponto por onde o rato entrou e recolhe para onde saiu. */
    seguirRato(zona, aoEntrar) {
      const ponto = (e) => {
        const b = e.target.closest('[data-op]');
        if (!b || b.contains(e.relatedTarget)) return;
        const r = b.getBoundingClientRect();
        b.style.setProperty('--x', u.clamp(e.clientX - r.left, 0, r.width) + 'px');
        b.style.setProperty('--y', u.clamp(e.clientY - r.top, 0, r.height) + 'px');
        if (aoEntrar) aoEntrar(e.type === 'pointerover' ? b.dataset.op : '');
      };
      zona.addEventListener('pointerover', ponto);
      zona.addEventListener('pointerout', ponto);
    },

    /* --- O registo ------------------------------------------------------- */

    /** Desenha o registo por passos dentro do ecrã de entrada. */
    abrir(fora) {
      this.i = 0; this.d = {}; this.fora = fora; this.vistos = {};
      /* Quem ainda não escolheu o tema regista-se no claro, como na página de apresentação. */
      if (!KA.Store.get('tema-escolhido')) KA.tema.aplicar('claro', true);
      u.$('#gate').innerHTML = `
        <div class="gate-in fi">
          <header class="fi-topo">
            <a class="fi-marca" href="/conhecer/"><img src="${u.esc(KA.marca.logo() || 'assets/logo.png')}" alt=""><span>Kunanga Terminal</span></a>
            <button type="button" class="btn ghost tema-btn" data-tema-toggle></button>
            <button type="button" class="btn ghost" data-entrar>Já tenho conta</button>
          </header>
          <div class="fi-corpo">
            <nav class="fi-ficha" aria-label="A tua ficha"></nav>
            <div class="fi-palco"><form id="gateForm" class="fi-form" autocomplete="on" novalidate></form></div>
            <div class="fi-pensador">${KA.pensador ? KA.pensador.html('grande') : ''}</div>
          </div>
        </div>`;
      KA.tema.pintarBotoes();
      u.$('#gate [data-entrar]').addEventListener('click', () => fora.entrar());
      u.$('.fi-ficha').addEventListener('click', (e) => {
        const b = e.target.closest('[data-passo]');
        if (b && !b.disabled && u.$('#gateForm.fi-form')) { this.recolher(); this.ir(+b.dataset.passo); }
      });
      const form = u.$('#gateForm');
      form.addEventListener('submit', (e) => { e.preventDefault(); this.avancar(); });
      form.addEventListener('click', (e) => {
        const op = e.target.closest('[data-op]');
        if (op) this.tocar(op);
        else if (e.target.closest('[data-voltar]')) { this.recolher(); this.ir(this.i - 1); }
        else if (e.target.closest('[data-saltar]')) this.ir(this.i + 1);
        else if (e.target.closest('[data-olho]')) this.verSenha(e.target.closest('[data-olho]'));
      });
      /* A linha por baixo explica a resposta em que o rato ou o teclado está. */
      const explicar = (o) => {
        const p = this.passos[this.i], nota = u.$('.fi-nota', form);
        if (nota && (o || tem(this.d[p.id]))) nota.textContent = this.nota(p, o);
      };
      this.seguirRato(form, explicar);
      form.addEventListener('focusin', (e) => { const b = e.target.closest('[data-op]'); if (b) explicar(b.dataset.op); });
      /* O nome aparece na ficha à medida que se escreve. */
      form.addEventListener('input', (e) => { if (e.target.id === 'rNome') { this.d.nome = e.target.value.trim(); this.pintarFicha(); } });
      this.passos = [{ id: 'nome', rotulo: 'Nome' }].concat(PERGUNTAS, [{ id: 'acesso', rotulo: 'Acesso' }]);
      this.desenhar();
      if (this.mexe()) this.cascata(u.$$('.fi-topo, .fi-ficha li'), 1, 28);
      this.entrar(1);
    },

    mexe() { return !KA.movimento.calmo() && !!Element.prototype.animate; },

    /** Faz aparecer uma lista de elementos, um a seguir ao outro. */
    cascata(els, sinal, intervalo) {
      els.forEach((el, k) => el.animate(
        [{ opacity: 0, filter: 'blur(8px)', transform: `translateY(${10 * sinal}px)` }, { opacity: 1, filter: 'blur(0)', transform: 'none' }],
        { duration: 420, delay: k * intervalo, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' }));
    },

    /** A pergunta nova: primeiro o título, depois cada resposta, no fim o botão. */
    entrar(sinal) {
      if (!this.mexe()) return;
      this.cascata([...u.$('#gateForm').children].flatMap((c) => (c.matches('.fi-opcoes') ? [...c.children] : [c])), sinal, 36);
    },

    verSenha(b) {
      const campo = u.$('#rSenha'), ver = campo.type === 'password';
      campo.type = ver ? 'text' : 'password';
      b.innerHTML = u.icon(ver ? 'olhofechado' : 'olho', 18);
      b.setAttribute('aria-label', ver ? 'Esconder a senha' : 'Mostrar a senha');
    },

    /** Guarda o que está escrito antes de mudar de passo. A senha nunca fica guardada. */
    recolher() {
      const n = u.$('#rNome'), e = u.$('#rEmail');
      if (n) this.d.nome = n.value.trim();
      if (e) this.d.email = e.value.trim();
    },

    ir(n) {
      const form = u.$('#gateForm'), para = u.clamp(n, 0, this.passos.length - 1);
      if (para === this.i) { this.pintarFicha(); return; }
      const sinal = para > this.i ? 1 : -1;
      this.i = para;
      if (!this.mexe()) { this.desenhar(); return; }
      form.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(6px)' }], { duration: 90, easing: 'ease-in' })
        .finished.catch(() => {}).then(() => { this.desenhar(); this.entrar(sinal); });
    },

    /** A ficha da esquerda: o que já respondeste, com o passo atual marcado. */
    pintarFicha() {
      const podeIr = (this.d.nome || '').length >= 2;
      u.$('.fi-ficha').innerHTML = `<p>A tua ficha</p><ol>${this.passos.map((p, k) => {
        const v = p.id === 'acesso' ? (this.d.email || '') : texto(this.d[p.id]);
        const nova = v && k !== 0 && v !== this.vistos[p.id];
        this.vistos[p.id] = v;
        return `<li class="${k === this.i ? 'agora' : ''}">
          <button type="button" data-passo="${k}" ${k === this.i ? 'aria-current="step"' : ''} ${k && !podeIr ? 'disabled' : ''}>
            <span>${u.esc(p.rotulo)}</span>${v ? `<b${nova ? ' class="nova"' : ''}>${u.esc(v)}</b>` : '<i></i>'}</button></li>`;
      }).join('')}</ol>`;
    },

    desenhar() {
      const p = this.passos[this.i], form = u.$('#gateForm');
      const topo = `<div class="fi-prog" role="img" aria-label="Passo ${this.i + 1} de ${this.passos.length}">${
        this.passos.map((x, k) => `<i class="${k <= this.i ? 'feito' : ''}"></i>`).join('')}</div>${
        this.i ? '<button type="button" class="fi-voltar" data-voltar>' + u.icon('atras', 16) + 'Voltar</button>' : ''}<p class="fi-rot">${u.esc(p.rotulo)}</p>`;
      if (p.id === 'nome') {
        form.innerHTML = `${topo}<h2><label for="rNome">Como te chamas?</label></h2>
          <input id="rNome" class="fi-nome" autocomplete="name" placeholder="Nome e apelido" value="${u.esc(this.d.nome || '')}">
          <p class="small">É o nome que aparece no teu terminal.</p>
          <div class="fi-acoes"><button class="btn pri" type="submit">Continuar</button></div>
          <div class="msg" id="gErro" aria-live="polite"></div>
          <p class="small fi-pe">És estudante da academia? A tua conta é criada pelo teu mentor, que te envia o utilizador e a senha.</p>`;
        u.$('#rNome').focus();
      } else if (p.id === 'acesso') {
        form.innerHTML = `${topo}<h2>Falta o teu acesso.</h2>
          <p class="small" id="rIntro">Tens o terminal completo durante o período de teste, sem cartão. O que registares continua guardado.</p>
          <div class="fgroup mt-4"><label for="rEmail">Email</label>
            <input id="rEmail" type="email" class="inp" autocomplete="email" autocapitalize="none" spellcheck="false" value="${u.esc(this.d.email || '')}" required></div>
          <div class="fgroup"><label for="rSenha">Senha <span class="small">(mínimo 8 caracteres)</span></label>
            <div class="fi-senha"><input id="rSenha" type="password" class="inp" autocomplete="new-password" minlength="8" required>
              <button type="button" data-olho aria-label="Mostrar a senha">${u.icon('olho', 18)}</button></div></div>
          <div class="gate-isco" aria-hidden="true"><label for="rSite">Website</label><input id="rSite" tabindex="-1" autocomplete="off"></div>
          <label class="gate-aceito" for="rTermos"><input type="checkbox" id="rTermos" required>
            <span>Li e aceito os <a href="/termos/" target="_blank" rel="noopener">Termos de Uso</a>
              e a <a href="/privacidade/" target="_blank" rel="noopener">Política de Privacidade</a>.</span></label>
          <div class="fi-acoes"><button class="btn pri" type="submit">Criar conta</button></div>
          <div class="msg mt-3" id="gErro" aria-live="polite"></div>
          ${this.fora.legal}`;
        this.fora.aviso();
        u.$('#rEmail').focus();
      } else {
        form.innerHTML = `${topo}<h2>${u.esc(p.titulo)}</h2>
          ${p.varias ? `<p class="small">Escolhe ${p.varias >= p.opcoes.length ? 'as que quiseres' : `até ${p.varias}`}.</p>` : ''}
          ${this.opcoes(p, this.d[p.id])}
          <p class="small fi-nota" aria-live="polite">${u.esc(this.nota(p))}</p>
          <div class="fi-acoes"><button class="btn pri" type="submit" ${tem(this.d[p.id]) ? '' : 'disabled'}>Continuar</button>
            <button type="button" class="btn ghost" data-saltar>Saltar</button></div>`;
      }
      this.pintarFicha();
    },

    nota(p, qual) {
      const o = !p.varias && p.opcoes.find(([x]) => x === (qual || this.d[p.id]));
      return (o && o[1]) || '';
    },

    tocar(botao) {
      const p = this.passos[this.i], form = u.$('#gateForm');
      this.d[p.id] = this.escolher(p, this.d[p.id], botao.dataset.op);
      this.marcar(form, p, this.d[p.id]);
      u.$('.fi-nota', form).textContent = this.nota(p);
      u.$('[type=submit]', form).disabled = !tem(this.d[p.id]);
      this.pintarFicha();
    },

    avancar() {
      const p = this.passos[this.i];
      this.recolher();
      if (p.id === 'nome' && this.d.nome.length < 2) {
        KA.login.aviso('Escreve o teu nome.', 'erro'); u.$('#rNome').focus(); return;
      }
      if (p.id === 'acesso') this.fora.enviar(this.d.nome, this.d.email, u.$('#rSenha').value);
      else this.ir(this.i + 1);
    },

    /* --- Das respostas ao perfil ----------------------------------------- */

    /** Só as perguntas, e só o que foi respondido. */
    respostas(d) {
      const r = {};
      PERGUNTAS.forEach((p) => { if (tem(d[p.id])) r[p.id] = d[p.id]; });
      return Object.keys(r).length ? r : null;
    },

    /** A conta foi criada: as respostas esperam pela primeira entrada neste navegador. */
    guardar() {
      const r = this.respostas(this.d);
      if (r) KA.Store.set(CHAVE, r);
    },

    /** Na primeira entrada de um trader, as respostas passam para o perfil. */
    aplicar() {
      const r = KA.Store.get(CHAVE);
      if (!r || !KA.nuvem.ativa() || (st.root.sessao || {}).papel !== 'aluno' || !st.eTrader(st.db)) return;
      const p = st.db.perfil;
      if (!p.ficha) {
        p.ficha = r;
        if (!p.objetivo && r.objetivos) p.objetivo = texto(r.objetivos);
        st.guardar();
      }
      KA.Store.remove(CHAVE);
    },

    resumo(f) {
      return PERGUNTAS.filter((p) => tem((f || {})[p.id])).map((p) =>
        `<div><dt>${u.esc(p.rotulo)}</dt><dd>${u.esc(texto(f[p.id]))}</dd></div>`).join('');
    },

    /** Mudar as respostas, todas no mesmo ecrã. */
    editar() {
      const d = Object.assign({}, st.db.perfil.ficha);
      ui.modal({
        titulo: 'A tua ficha', sub: 'Serve para o terminal te mostrar por onde começar.',
        corpo: PERGUNTAS.map((p) => `<div class="fgroup"><span class="flabel">${u.esc(p.titulo)}</span>${this.opcoes(p, d[p.id])}</div>`).join(''),
        rodape: `<button class="btn pri" data-guardar>Guardar</button><button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => {
          this.seguirRato(m);
          u.$$('[data-pergunta]', m).forEach((g) => g.addEventListener('click', (e) => {
            const b = e.target.closest('[data-op]');
            if (!b) return;
            const p = PERGUNTAS.find((x) => x.id === g.dataset.pergunta);
            d[p.id] = this.escolher(p, d[p.id], b.dataset.op);
            this.marcar(g, p, d[p.id]);
          }));
          m.querySelector('[data-guardar]').addEventListener('click', () => {
            st.db.perfil.ficha = this.respostas(d) || {};
            st.guardar(); ui.fechar(); KA.app.render(true); u.toast('Ficha guardada.');
          });
        }
      });
    }
  };

  KA.ficha = ficha;
})(window.KA = window.KA || {});
