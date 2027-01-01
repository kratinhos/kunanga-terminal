/* ==========================================================================
   APP — arranque, navegação e ciclo de render.

   Há dois menus: o do aluno e o do mentor. O mentor pode abrir o terminal
   de um aluno — nessa altura vê exatamente o que o aluno vê, com uma faixa
   no topo a lembrar de quem é a pasta aberta.

   Adicionar uma secção = criar js/views/<nome>.js, registá-la em KA.views
   e acrescentar uma linha ao menu certo.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;

  const MENU_ALUNO = [
    { id: 'dashboard',   nome: 'Dashboard',        icone: 'dashboard', tecla: '1' },
    { id: 'percurso',    nome: 'Percurso',         icone: 'mapa',      tecla: '8' },
    { id: 'agenda',      nome: 'Agenda',           icone: 'calendar',  tecla: '9' },
    { id: 'journal',     nome: 'Trading Journal',  curto: 'Journal', icone: 'journal',   tecla: '2', recurso: 'journal' },
    { id: 'diario',      nome: 'Diário',           icone: 'caderno',   tecla: '',  recurso: 'journal', oculto: true },
    { id: 'semanal',     nome: 'Semanal',          icone: 'calendar',  tecla: '',  recurso: 'journal', oculto: true },
    { id: 'calendario',  nome: 'Calendário',       icone: 'calendar',  tecla: '',  recurso: 'journal', oculto: true },
    { id: 'contas',      nome: 'Contas',           icone: 'cofre',     tecla: '',  recurso: 'journal' },
    { id: 'mesas',       nome: 'Mesas',            icone: 'edificio',  tecla: '',  recurso: 'journal', oculto: true },
    { id: 'ligar',       nome: 'Ligar conta',      icone: 'ligar',     tecla: '',  recurso: 'journal', oculto: true },
    { id: 'backtesting', nome: 'Backtesting',      icone: 'backtest',  tecla: '3', recurso: 'backtest' },
    { id: 'analise',     nome: 'Análise',          icone: 'insight',   tecla: '4', recurso: 'analise' },
    { id: 'modelos',     nome: 'Modelos e Ativos', curto: 'Modelos', icone: 'target',    tecla: '5', recurso: 'modelos' },
    { id: 'biblioteca',  nome: 'Biblioteca',       icone: 'library',   tecla: '6', recurso: 'pdfs' },
    { id: 'perfil',      nome: 'Perfil',           icone: 'user',      tecla: '7' },
    { id: 'pagamentos',  nome: 'Pagamentos',       icone: 'carteira',  tecla: '0', nuvem: true }
  ];

  /* O trader não faz o curso. Tirar-lhe o Percurso e a Agenda não é esconder
     funcionalidades: é que não existe currículo para seguir nem aulas para
     assistir. Fica-lhe a mesa de trabalho, que é todo o objetivo da conta. */
  const MENU_TRADER = [
    { id: 'dashboard',   nome: 'Painel',           icone: 'dashboard', tecla: '1' },
    { id: 'journal',     nome: 'Trading Journal',  curto: 'Journal', icone: 'journal',   tecla: '2', recurso: 'journal' },
    { id: 'diario',      nome: 'Diário',           icone: 'caderno',   tecla: '',  recurso: 'journal', oculto: true },
    { id: 'semanal',     nome: 'Semanal',          icone: 'calendar',  tecla: '',  recurso: 'journal', oculto: true },
    { id: 'calendario',  nome: 'Calendário',       icone: 'calendar',  tecla: '',  recurso: 'journal', oculto: true },
    { id: 'contas',      nome: 'Contas',           icone: 'cofre',     tecla: '9', recurso: 'journal' },
    { id: 'mesas',       nome: 'Mesas',            icone: 'edificio',  tecla: '',  recurso: 'journal', oculto: true },
    { id: 'ligar',       nome: 'Ligar conta',      icone: 'ligar',     tecla: '',  recurso: 'journal', oculto: true },
    { id: 'backtesting', nome: 'Backtesting',      icone: 'backtest',  tecla: '3', recurso: 'backtest' },
    { id: 'analise',     nome: 'Análise',          icone: 'insight',   tecla: '4', recurso: 'analise' },
    { id: 'modelos',     nome: 'Modelos e Ativos', curto: 'Modelos', icone: 'target',    tecla: '5', recurso: 'modelos' },
    { id: 'perfil',      nome: 'Perfil',           icone: 'user',      tecla: '6' },
    { id: 'planos',      nome: 'Planos',           icone: 'selo',      tecla: '8', nuvem: true },
    { id: 'pagamentos',  nome: 'Pagamentos',       icone: 'carteira',  tecla: '7', nuvem: true }
  ];

  const MENU_MENTOR = [
    { id: 'painel',   nome: 'Painel',   icone: 'dashboard', tecla: '1' },
    { id: 'turma',    nome: 'Turma',    icone: 'turma',     tecla: '2' },
    { id: 'traders',  nome: 'Traders',  icone: 'trend',     tecla: '3' },
    { id: 'programa', nome: 'Programa', icone: 'mapa',      tecla: '4' },
    { id: 'aulas',    nome: 'Aulas',    icone: 'calendar',  tecla: '5' },
    { id: 'cobrancas', nome: 'Pagamentos', icone: 'carteira', tecla: '6', nuvem: true },
    { id: 'academia', nome: 'Academia', icone: 'academia',  tecla: '7', nuvem: true }
  ];

  const app = {
    atual: 'dashboard',

    /* --- Arranque --------------------------------------------------------- */
    iniciar() {
      KA.Store.init();
      KA.tema.iniciar();
      KA.aparencia.iniciar();
      KA.sessao.carregar();
      KA.nuvem.carregarConfig();

      /* O link que o mentor envia ao aluno: #academia=<id> liga este
         terminal à academia, e o aluno só tem de entrar. Colado numa aba
         onde o terminal já está aberto, o navegador só muda o # e não
         recarrega — por isso ouve-se também a mudança. */
      this.lerLinkAcademia(location.hash);
      KA.marca.carregar();

      /* O regresso do link de confirmação do email: entra já com a conta nova. */
      if (KA.sessao.linkDeConfirmacao()) {
        this.novo = st.carregar('db');
        KA.login.aConfirmar();
        (async () => {
          await KA.sessao.entrarPeloLink();
          const recuperacao = KA.sessao.tipoLink === 'recovery';
          // O link de "Esqueci-me da senha": primeiro a senha nova.
          if (recuperacao) await new Promise((feito) => KA.login.novaSenha(feito));
          // Com segundo fator ativo, o link não chega: falta o código.
          const fator = await KA.sessao.fatorTotp().catch(() => null);
          if (fator && KA.sessao.nivel() !== 'aal2') { KA.login.mostrar(); KA.login.pedirCodigo(fator.id); return; }
          const r = await KA.Auth.abrirConta();
          if (r && r.erro) { KA.login.mostrar(r.erro, 'erro'); return; }
          if (r && r.semAcademia) { KA.login.semAcademia(); return; }
          if (recuperacao) { KA.login.esconder(); this.arrancar(); return; }
          KA.login.emailConfirmado(st.root.sessao, () => { KA.login.esconder(); this.arrancar(); });
        })().catch((e) => KA.login.mostrar(e.message, 'erro'));
        return;
      }

      /* A página pública de verificação de um certificado: abre sem sessão,
         seja quem for que leia o QR. */
      const verificar = /^#\/verificar\/([A-Z0-9-]{6,40})$/i.exec(location.hash);
      if (verificar) { KA.certificado.verificar(decodeURIComponent(verificar[1])); return; }

      window.addEventListener('hashchange', async () => {
        if (!this.lerLinkAcademia(location.hash)) return;
        KA.marca.carregar();
        if (KA.Auth.papel()) await KA.Auth.sair();
        KA.login.mostrar('Terminal ligado à academia. Entra com o teu utilizador e a tua senha.', 'ok');
      });

      /* Com sessão da nuvem, abre o espaço dessa conta; sem ela, o espaço da
         demonstração. */
      const eu = KA.sessao.utilizador();
      if (KA.nuvem.ativa() && eu) {
        this.novo = st.carregar(`db:${KA.nuvem.academiaId()}:${eu.id}`);
        // O "Sair" do menu da conta na página de apresentação chega aqui como #sair.
        if (location.hash === '#sair') { this.sair(); return; }
        if (!KA.Auth.papel()) { KA.login.mostrar(); return; }
        this.arrancar();
        KA.Auth.verificarAcesso();
        if (!st.root.sessao.bloqueado) KA.nuvem.sincronizar().then(() => this.render(true)).catch(() => this.render(true));
        return;
      }
      this.novo = st.carregar('db');
      if (location.hash === '#sair' && KA.Auth.papel()) { this.sair(); return; }
      if (!KA.Auth.papel()) { KA.login.mostrar(); return; }
      this.arrancar();
    },

    /**
     * Liga este terminal à academia de um link (ou de texto que o contenha).
     * @returns {boolean} se mudou de academia
     */
    lerLinkAcademia(texto) {
      const m = /academia=([0-9a-f-]{36})/i.exec(texto || '');
      if (!m) return false;
      if (/academia=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#entrar');
      if (m[1] === KA.nuvem.academiaId()) return false;
      KA.sessao.limpar();
      KA.nuvem.guardarConfig({ academiaId: m[1], academiaNome: '' });
      return true;
    },

    /** Chamado depois da entrada. */
    arrancar() {
      const s = st.root.sessao;
      KA.guia.parar();
      KA.ficha.aplicar();
      const inicial = s.papel === 'mentor' && !s.alunoId ? 'painel' : s.bloqueado ? this.vistaBloqueado() : 'dashboard';
      this.pintarMenu();
      if (!this._ligado) { this.ligarEventos(); this._ligado = true; }
      /* As posições da conta ligada atualizam-se sozinhas em qualquer página. */
      if (KA.contaUi) KA.contaUi.iniciar();
      if (!s.bloqueado) KA.avisos.ligar();

      const alvo = location.hash.replace('#/', '');
      this.ir(this.menu().some((m) => m.id === alvo) ? alvo : inicial);

      // Em dezembro e janeiro, os votos de ano novo. Depois, na primeira
      // entrada de um aluno, a visita guiada abre sozinha.
      KA.anoNovo.talvez(() => KA.guia.talvez());
      if (KA.instalar) KA.instalar.talvez();

      if (this.novo) {
        this.novo = false;
        u.toast('Terminal iniciado com uma turma de exemplo. Podes limpá-la no Perfil.');
      }
    },

    /** Para onde vai quem está suspenso: os planos, se veio de um teste ou de um plano; senão, os pagamentos. */
    vistaBloqueado() {
      const s = st.root.sessao;
      return s.teste || s.plano ? 'planos' : 'pagamentos';
    },

    /** O menu depende do papel — e de o mentor ter ou não um aluno aberto. */
    menu() {
      const s = st.root.sessao;
      // As secções que vivem na nuvem não existem na demonstração.
      // Com o terminal gratuito não há planos, e só quem paga um curso vê pagamentos.
      const gratuito = KA.pagamentos.eGratuito();
      const comNuvem = (l) => l.filter((m) => (!m.nuvem || KA.nuvem.ativa())
        && !(gratuito && (m.id === 'planos' || (m.id === 'pagamentos' && !s.mensalidade && st.eTrader(st.alunoAtivo())))));
      /* Um aluno com o acesso suspenso por falta de pagamento só vê os
         pagamentos: é por lá que volta a ter acesso. */
      if (s.papel === 'aluno' && s.bloqueado) {
        const planos = MENU_TRADER.find((m) => m.id === 'planos');
        return (s.teste || s.plano ? [planos] : []).concat(MENU_ALUNO.filter((m) => m.id === 'pagamentos'));
      }
      const doAluno = comNuvem(this.menuAluno());
      if (s.papel !== 'mentor') return doAluno;
      return comNuvem(s.alunoId ? MENU_MENTOR.concat(doAluno.filter((m) => m.id !== 'pagamentos')) : MENU_MENTOR);
    },

    /** O menu do aluno depende dos recursos incluídos no pacote dele. */
    menuAluno() {
      const aluno = st.alunoAtivo();
      const base = st.eTrader(aluno) ? MENU_TRADER : MENU_ALUNO;
      if (!aluno || !KA.programa) return base;
      const porVista = {};
      KA.programa.RECURSOS.forEach((r) => { if (r.vista) porVista[r.vista] = r.chave; });
      return base.filter((m) => {
        /* O diário é uma parte do journal: sai com ele. */
        const chave = porVista[KA.views[m.id].seccao || m.id];
        return !chave || KA.programa.recursoAtivo(aluno, chave);
      });
    },

    /* --- Navegação -------------------------------------------------------- */
    pintarMenu() {
      /* As vistas ocultas abrem-se de dentro de outra (Ligar conta, a partir de Contas). */
      /* Com as três colunas o menu vive em cima: nomes curtos, e o que é da conta vai para o menu do nome. */
      const cima = KA.colunas.existe();
      /* No menu de cima as letras rolam com o rato em cima (css/moldura.css). O nome fica no aria-label. */
      const nome = (t) => (cima ? `<span class="rola" aria-hidden="true">${[...t].map((c, i) =>
        `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : u.esc(c)}</span>`).join('')}</span>` : `<span>${u.esc(t)}</span>`);
      u.$('#navlist').innerHTML = this.menu().filter((m) => !m.oculto).map((m) => `
        <button class="nav${cima && KA.colunas.DA_CONTA.includes(m.id) ? ' da-conta' : ''}" data-ir="${m.id}"${cima ? ` aria-label="${u.esc(m.curto || m.nome)}"` : ''}>
          ${u.icon(m.icone)}${nome(cima && m.curto || m.nome)}<span class="k">${m.tecla || ''}</span>
        </button>`).join('') + (cima ? `<button class="nav fora" data-mais aria-haspopup="menu" aria-expanded="false">${u.icon('reticencias')}<span>Mais</span></button>` : '') + (st.root.sessao.papel === 'aluno' && !st.root.sessao.bloqueado
        ? `<button class="nav guia-nav" data-guia>${u.icon('mapa')}<span>Guia do terminal</span></button>` : '')
        + `<a class="nav guia-nav" href="/ferramentas/calculadora-de-risco/" target="_blank" rel="noopener">${u.icon('calculadora')}<span>Calculadora de risco</span></a>`
        + `<button class="nav guia-nav" data-instalar hidden>${u.icon('download')}<span>Instalar aplicação</span></button>`;
      if (KA.instalar) KA.instalar.pintar();
      this.pintarRodape();
      KA.colunas.arrumar();
    },

    ir(id) {
      if (!KA.views[id]) return;
      if (!this.menu().some((m) => m.id === id)) id = this.menu()[0].id;
      // Uma vista fora do pacote do aluno não é acessível nem pelo endereço.
      if (st.root.sessao.papel === 'aluno' && !this.menu().some((m) => m.id === id)) {
        u.toast('Essa secção não faz parte do teu pacote.');
        id = 'dashboard';
      }
      this.atual = id;
      this._entrada = true;
      location.hash = '#/' + id;
      const noMenu = id === 'ligar' ? 'contas' : KA.views[id].seccao || id;
      u.$$('#navlist .nav').forEach((b) => b.classList.toggle('on', b.dataset.ir === noMenu));
      KA.colunas.marcarFora();
      this.marcarAba();
      u.$('#rail').classList.remove('open');
      u.$('#railscrim').classList.remove('on');
      KA.colunas.fecharGavetas();
      KA.movimento.marcarMenu();
      /* A secção antiga apaga-se e só depois se desenha a nova. O menu já
         respondeu ao clique. Se entretanto alguém redesenhar (a nuvem que
         chega) ou se carregar noutra secção, `_saida` muda e este desenho
         já não corre: nunca se desenha duas vezes. */
      const vista = u.$('#view');
      const vez = this._saida = {};
      if (!vista.firstElementChild || KA.movimento.calmo() || !vista.animate) { this.render(); return; }
      vista.style.pointerEvents = 'none';
      u.$('#main').classList.add('a-mudar');
      KA.movimento.sair(vista, !KA.views[id].abas).then((limpar) => {
        if (this._saida === vez) this.render();
        limpar();
      });
    },

    /** Os separadores do cabeçalho. Entre duas vistas que os partilham ficam onde estão, para a marca poder deslizar. */
    pintarAbas(v) {
      const el = u.$('#topAbas'), html = v.abas ? v.abas() : '';
      if (this._abas !== html) {
        if (html && !this._abas) KA.movimento.trocar(el);
        this._abas = html;
        el.innerHTML = html;
      }
      this.marcarAba();
    },
    marcarAba() {
      u.$$('#topAbas [data-ir]').forEach((b) => {
        b.classList.toggle('on', b.dataset.ir === this.atual);
        if (b.dataset.ir === this.atual) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      });
    },

    /** O mentor entra na pasta de um aluno. */
    abrirAluno(id) {
      KA.Auth.verComoAluno(id);
      this.pintarMenu();
      this.ir('dashboard');
      u.toast('A ver o terminal de ' + st.db.perfil.nome + '.');
    },

    /** ...e volta à consola. */
    voltarATurma() {
      const id = st.root.sessao.alunoId;
      const eraTrader = st.eTrader(st.root.alunos.find((a) => a.id === id));
      st.root.sessao = { papel: 'mentor', alunoId: null };
      st.guardarJa();
      if (KA.views.turma.abrirDossie) KA.views.turma.abrirDossie(id);
      this.pintarMenu();
      this.ir(eraTrader ? 'traders' : 'turma');
    },

    /**
     * Redesenha a vista atual.
     * @param {boolean} manterScroll — usado por filtros, para o ecrã não saltar.
     */
    /**
     * Redesenha a vista atual.
     *
     * Duas coisas tornam isto fluido: a posição da página é sempre preservada
     * (só a navegação a põe no topo), e a animação de entrada só corre quando
     * se muda de secção — não a cada tecla escrita num filtro.
     *
     * @param {boolean} manterScroll — mantido por compatibilidade; hoje o
     *   scroll é preservado sempre, e `ir()` é quem o repõe no topo.
     */
    render(manterScroll) {
      const v = KA.views[this.atual];
      this._saida = null;
      const main = u.$('#main');
      const scroll = main.scrollTop;

      u.$('#topTitulo').textContent = v.titulo;
      u.$('#topSub').textContent = typeof v.sub === 'function' ? v.sub() : (v.sub || '');
      this.pintarAbas(v);
      u.$('#topAcoes').innerHTML = v.acoes ? v.acoes() : '';

      const faixa = u.$('#faixa'), aFechar = !!faixa.dataset.aFechar;
      const tinhaFaixa = faixa.classList.contains('on') && !aFechar;
      const antes = { html: faixa.innerHTML, classe: faixa.className };
      this.pintarFaixa();
      const temFaixa = faixa.classList.contains('on');
      /* O aviso que deixou de valer sai a encolher: fica o antigo à vista enquanto recolhe.
         Se outro aviso aparece a meio, o recolher pára e fica o novo. */
      if (aFechar && temFaixa) {
        delete faixa.dataset.aFechar;
        faixa.inert = false;
        faixa.getAnimations().forEach((a) => a.cancel());
      } else if (aFechar || (tinhaFaixa && !temFaixa)) {
        faixa.innerHTML = antes.html;
        faixa.className = antes.classe;
        if (!aFechar) KA.movimento.fecharFaixa(faixa, () => { faixa.className = 'faixa'; faixa.innerHTML = ''; });
      }
      if (!tinhaFaixa && !aFechar && !this._entrada && temFaixa) KA.movimento.abrirFaixa(faixa);

      /* O elemento é trocado por um irmão limpo a cada desenho.
         `montar()` pendura os ouvintes de clique NESTE elemento, e trocar só
         o `innerHTML` destruía o conteúdo mas deixava os ouvintes todos lá:
         ao fim de algumas navegações o mesmo clique passava a ser tratado
         duas, três, quatro vezes. Num alternador — abrir uma fase no Percurso,
         mudar de aba, filtrar — o número par de tratamentos anulava-se e o
         clique deixava simplesmente de fazer efeito. Trocar o nó descarta os
         ouvintes antigos com ele, e cada vista volta a ligar os seus uma vez. */
      const velho = u.$('#view');
      const numeros = this._entrada ? null : KA.movimento.lembrar(velho);
      const el = velho.cloneNode(false);
      el.style.pointerEvents = '';
      velho.replaceWith(el);
      el.className = 'view on' + (this._entrada ? ' entrar' : '');
      el.innerHTML = v.render();
      if (v.montar) v.montar(el);
      KA.imagens.pintar(el);   // <img data-ref> → imagem real

      this.pintarRodape();
      KA.colunas.pintar();
      const nb = u.$('#nuvemBtn');
      if (nb) nb.innerHTML = KA.nuvemUI.botao();
      KA.tema.pintarBotoes();

      // Sem isto, cada filtro escrito atirava a página para o topo.
      // "instant": com o deslizar suave da página, a secção nova entrava a correr para cima.
      main.scrollTo({ top: this._entrada ? 0 : scroll, behavior: 'instant' });
      if (this._entrada) KA.movimento.entrar(el); else KA.movimento.atualizar(el, numeros);
      // Só depois de medir: mexer na barra obrigava a refazer a secção outra vez.
      main.classList.remove('a-mudar');
      this._entrada = false;
    },

    /** Faixa de supervisão: o mentor tem de saber sempre de quem é a pasta. */
    pintarFaixa() {
      const s = st.root.sessao;
      const faixa = u.$('#faixa');

      /* Uma gravação falhada é perda de dados a acontecer: o que está no
         ecrã já não fica guardado, e ao recarregar a página desaparece.
         Passa à frente de tudo o resto, e não sai enquanto não for
         resolvido — ao contrário do toast, que sai em três segundos. */
      if (KA.Store.falhou) {
        faixa.innerHTML = `<span><b>O armazenamento deste navegador está cheio.</b>
          Desde ${u.dataCurta(KA.Store.falhou.slice(0, 10))} que nada do que registas aqui fica
          guardado. Se recarregares a página, perde-se. Exporta uma cópia agora e apaga capturas antigas.</span>`;
        faixa.className = 'faixa on risco';
        return;
      }

      if (s.papel === 'mentor' && s.alunoId) {
        const eTrader = st.eTrader(st.db);
        faixa.innerHTML = `<span>Estás a ver o terminal de <b>${u.esc(st.db.perfil.nome)}</b> como mentor.
          Tudo o que registares aqui fica na pasta deste ${eTrader ? 'trader' : 'aluno'}.</span>
          <button class="btn sm push" data-voltar-turma>${eTrader ? 'Voltar aos traders' : 'Voltar à turma'}</button>`;
        faixa.className = 'faixa on';
      } else if (s.papel === 'aluno' && s.bloqueado && s.teste) {
        faixa.innerHTML = `<span><b>O teu período de teste terminou.</b>
          O teu journal, as análises e a ligação MT5 estão guardados. ${KA.pagamentos.gratuitoEmBreve()
            ? `A ${u.dataLonga(KA.pagamentos.gratuitoEmBreve())} o terminal passa a ser gratuito e voltas a entrar sem pagar.`
            : 'Escolhe um plano para voltares a ter acesso.'}</span>
          <button class="btn sm pri push" data-ir="planos">Ver planos</button>`;
        faixa.className = 'faixa on risco';
      } else if (s.papel === 'aluno' && s.bloqueado) {
        faixa.innerHTML = `<span><b>O teu acesso está suspenso por falta de pagamento.</b>
          Os teus registos estão guardados. Quando o mentor confirmar o pagamento, voltas a ter tudo.</span>
          <button class="btn sm push" data-ir="${this.vistaBloqueado()}">${s.plano ? 'Renovar o plano' : 'Ver pagamentos'}</button>`;
        faixa.className = 'faixa on risco';
      } else if (s.papel === 'aluno' && KA.Auth.aviso) {
        const a = KA.Auth.aviso;
        faixa.innerHTML = `<span><b>${u.esc(a.titulo)}</b> ${u.esc(a.texto)}</span>
          <button class="btn sm ${a.planos ? 'pri ' : ''}push" data-ir="${a.planos ? 'planos' : 'pagamentos'}">${a.planos ? 'Ver planos' : 'Pagar'}</button>`;
        faixa.className = 'faixa on' + (a.urgente ? ' risco' : '');
      } else if (st.eDemo()) {
        faixa.innerHTML = `<span><b>Demonstração.</b> Os dados são de exemplo e não saem deste navegador.
          Para usar a sério, entra com a conta da tua academia.</span>
          <button class="btn sm push" data-sair>Sair da demonstração</button>`;
        faixa.className = 'faixa on';
      } else {
        faixa.className = 'faixa';
        faixa.innerHTML = '';
      }
    },

    pintarRodape() {
      const s = st.root.sessao;
      const mentorPuro = s.papel === 'mentor' && !s.alunoId;

      /* O mesmo terminal, três perfis: o nome da plataforma leva sempre o
         perfil de quem está à frente dele — ou da pasta que o mentor abriu. */
      const perfil = u.$('#perfilTerminal');
      if (perfil) {
        const tipo = mentorPuro ? 'mentor' : st.eTrader(st.db) ? 'trader' : 'estudante';
        perfil.innerHTML = `Kunanga Terminal<span class="perfil-tag ${tipo}">${
          { mentor: 'Mentor', trader: 'Trader', estudante: 'Estudante' }[tipo]}</span>`;
      }

      const p = mentorPuro ? { nome: st.root.mentor.nome, foto: null } : st.db.perfil;
      const legenda = mentorPuro
        ? `Mentor · ${u.plural(st.estudantes().length, 'aluno')}${st.traders().length ? ' · ' + u.plural(st.traders().length, 'trader') : ''}`
        : `Nível ${st.nivel().nome} · ${s.papel === 'mentor' ? 'supervisão' : 'Ativo'}`;

      const foto = p.foto
        ? `<img class="ava" src="${u.src(p.foto)}" alt="">`
        : `<div class="ava">${u.esc((p.nome || 'E').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase())}</div>`;

      const quem = `${foto}
        <div class="who">
          <b>${u.esc(p.nome)}</b>
          <span>${u.esc(legenda)}</span>
        </div>`;
      const html = `${KA.colunas.existe()
        ? `<button class="eu" data-menu-conta aria-haspopup="menu" aria-expanded="false" aria-label="A tua conta: ${u.esc(p.nome)}">${quem}
            <svg class="seta" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`
        : quem}
        <button class="sair" data-sair title="Sair" aria-label="Sair">${u.icon('sair', 15)}</button>`;
      /* Só se mexe no botão quando muda: um menu aberto a partir dele perdia o dono. */
      if (this._rodape !== html) { this._rodape = html; u.$('#railfoot').innerHTML = html; }
      KA.colunas.marcarFora();
    },

    /* --- Eventos globais -------------------------------------------------- */
    ligarEventos() {
      KA.movimento.ligarMenu();
      KA.colunas.iniciar();
      KA.movimento.ligarSeparadores();
      document.addEventListener('click', (e) => {
        if (e.target.closest('[data-voltar-turma]')) { this.voltarATurma(); return; }
        if (e.target.closest('[data-sair]')) { this.sair(); return; }

        const ir = e.target.closest('[data-ir]');
        if (ir && KA.views[ir.dataset.ir]) { this.ir(ir.dataset.ir); return; }

        const acao = e.target.closest('#topAcoes [data-acao], #view [data-acao]');
        if (acao) {
          const v = KA.views[this.atual];
          if (v.acao) v.acao(acao.dataset.acao);
        }
      });

      /* Os campos que contam coisas continuam a ser `type="number"`, e esses
         aceitam "e" por causa da notacao cientifica: quem escreve um "e" ve
         o campo com texto, mas o navegador devolve vazio e o valor perde-se
         sem aviso. Aqui recusa-se a tecla. Os campos com casas decimais sao
         de texto e leem-se com `u.num`, que aceita a virgula. */
      document.addEventListener('keydown', (e) => {
        const el = e.target;
        if (el && el.tagName === 'INPUT' && el.type === 'number' && (e.key === 'e' || e.key === 'E')) {
          e.preventDefault();
        }
      });

      u.$('#burger').addEventListener('click', () => {
        KA.colunas.fecharGavetas();
        u.$('#rail').classList.toggle('open');
        u.$('#railscrim').classList.toggle('on');
      });
      u.$('#railscrim').addEventListener('click', () => {
        u.$('#rail').classList.remove('open');
        u.$('#railscrim').classList.remove('on');
        KA.colunas.fecharGavetas();
      });

      window.addEventListener('hashchange', () => {
        const alvo = location.hash.replace('#/', '');
        if (KA.views[alvo] && alvo !== this.atual) this.ir(alvo);
      });

      document.addEventListener('keydown', (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
        if (u.$('#modal').classList.contains('on') || u.$('#gate').classList.contains('on') || KA.guia.aDecorrer()) return;
        const m = this.menu().find((x) => x.tecla && x.tecla === e.key);
        if (m) { e.preventDefault(); this.ir(m.id); }
      });
    },

    async sair() {
      await KA.Auth.sair();
      history.replaceState(null, '', location.pathname + location.search + '#entrar');
      KA.login.mostrar('Sessão terminada.');
    }
  };

  KA.views = KA.views || {};
  KA.app = app;
  document.addEventListener('DOMContentLoaded', () => { if (!window.KT_DE_SAIDA) app.iniciar(); });
})(window.KA = window.KA || {});
