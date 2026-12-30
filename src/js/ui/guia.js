/* ==========================================================================
   GUIA — a visita ao terminal para quem entra pela primeira vez.

   Abre sozinho na primeira entrada de cada conta de aluno (ou de trader),
   depois da escolha do tema, e acaba nas boas-vindas com o nome. Quem ainda
   não tem operações vê uma conta de exemplo (core/exemplo.js). Em cada passo
   o terminal abre a secção de que se fala e o cartão fica ao pé dela.
   Na primeira vez os textos são curtos; no botão "Guia do terminal" vêm
   completos.

   Os passos saem do menu real do aluno, por isso uma secção que não faz
   parte do pacote dele também não aparece no guia.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;

  /* O que cada zona é, para que serve e o que se faz lá. Escrito para quem
     nunca abriu um journal: sem jargão por explicar. */
  const ZONAS = {
    dashboard: {
      titulo: 'Dashboard: onde estás hoje',
      serve: 'O resumo do teu trabalho: dias seguidos de prática, operações, resultado em R, horas e a meta da semana.',
      fazes: [
        'Carrega em “Registar o dia” sempre que praticares. É isso que conta a tua sequência.',
        'Lê os recados e as tarefas do teu mentor, que aparecem aqui primeiro.',
        'Acompanha o calendário e a faixa de consistência: cada dia com prática fica pintado.'
      ],
      dica: 'R é o teu risco por operação. Ganhar 2R é ganhar o dobro do que arriscaste. Pensar em R mantém a cabeça no processo e não no dinheiro.'
    },
    percurso: {
      titulo: 'Percurso: o teu programa',
      serve: 'As fases, os módulos e os temas do curso, por ordem, com o que já foi dado e o que falta.',
      fazes: [
        'Vê em que fase estás e o que vem a seguir.',
        'Abre cada tema para rever o conteúdo das aulas que já tiveste.'
      ],
      dica: 'Não saltes fases: cada uma assenta na anterior.'
    },
    agenda: {
      titulo: 'Agenda: as tuas aulas',
      serve: 'As aulas marcadas pelo mentor, com data, hora e o tema de cada uma.',
      fazes: [
        'Consulta as próximas aulas e prepara o tema antes.',
        'Revê as aulas passadas e o que foi dado em cada uma.'
      ]
    },
    journal: {
      titulo: 'Trading Journal: o coração do terminal',
      serve: 'O registo de cada operação: ativo, direção, modelo, preços, resultado em R, checklist, estado emocional e imagens do gráfico.',
      fazes: [
        'Regista a operação quando entras, e não só depois de fechar.',
        'Junta as imagens: análise, entrada, saída e resultado.',
        'Escreve uma frase sobre o que vais melhorar. É essa frase que te faz evoluir.',
        'No separador Diário, escreve o plano antes do mercado e revê o dia quando acabares.',
        'No separador Semanal, faz o balanço à sexta-feira e escolhe um foco para a semana seguinte.',
        'Importa o histórico do MetaTrader, cTrader, NinjaTrader, Tradovate ou TradingView em “Importar histórico”.',
        'Com a conta ligada, cada operação ganha um selo: “conta ✓” quando bate certo, “≠ conta” quando não bate.'
      ],
      dica: 'Tudo o que a Análise te diz sai daqui. Um journal incompleto dá uma análise cega.'
    },
    contas: {
      titulo: 'Contas: cada sítio onde operas',
      serve: 'Uma conta para cada sítio onde operas: a real, a demo, a avaliação de uma mesa, a financiada. Cada uma com o seu resultado e, nas mesas, o caminho até à próxima fase ou ao próximo saque.',
      fazes: [
        'Carrega em “Nova conta” e junta a plataforma, a corretora, o número e o servidor. Nunca te pedimos a senha.',
        'Liga a conta ao terminal (MT5, MT4, cTrader ou NinjaTrader): o guia passo a passo abre logo a seguir, com imagens.',
        'Nas avaliações e contas financiadas, escreve as regras da mesa e acompanha a perda diária, a perda máxima e o saque.'
      ],
      dica: 'Com a conta ligada, os números de cada cartão vêm da corretora, incluindo as operações que não registaste. Por baixo dos números está escrito de onde vêm.'
    },
    backtesting: {
      titulo: 'Backtesting: treino sem dinheiro',
      serve: 'Sessões em que repetes uma estratégia em gráfico passado, para saber se ela funciona antes de arriscar.',
      fazes: [
        'Cria uma sessão por estratégia e regista cada repetição.',
        'Leva cada modelo a 30 repetições antes de o usar a sério.'
      ],
      dica: 'Um modelo sem backtesting é uma opinião. Com 30 repetições, passa a ser uma estatística.'
    },
    analise: {
      titulo: 'Análise: o que os teus números dizem',
      serve: 'A nota de processo, os indicadores (expectativa, drawdown, SQN…), as estatísticas avançadas e descobertas automáticas sobre a tua execução.',
      fazes: [
        'Lê as descobertas marcadas “Corrigir já” primeiro.',
        'Com a conta ligada, escolhe “Dados da conta” ou “Só o journal” e vê o painel “Conta vs journal”.',
        'Segue o plano de três ações para a semana.',
        'Passa o rato pelos ícones ⓘ para perceber cada indicador.'
      ],
      dica: 'A análise só fala quando há amostra. Com menos de 12 operações, lê-a como hipóteses, não como conclusões.'
    },
    modelos: {
      titulo: 'Modelos e Ativos: o teu plano escrito',
      serve: 'As tuas estratégias (modelos de entrada) com as regras de cada uma, e os ativos que operas.',
      fazes: [
        'Escreve as condições de entrada, o stop e o alvo de cada modelo.',
        'Marca o estado: em teste ou validado.',
        'Vê quanto rende cada modelo nas tuas operações reais.'
      ]
    },
    biblioteca: {
      titulo: 'Biblioteca: material de estudo',
      serve: 'Os ebooks do material de estudo inicial, os dois livros do Kreiros e as orientações da academia, para leres em poucos minutos.',
      fazes: [
        'Lê o volume 1 online ou descarrega-o, e marca-o como lido quando acabares.',
        'Lê a «Rotina antes da abertura» e usa-a já na próxima sessão.'
      ]
    },
    perfil: {
      titulo: 'Perfil: os teus dados e metas',
      serve: 'O teu nome, foto, metas semanais e preferências do terminal.',
      fazes: [
        'Ajusta as metas da semana: horas, operações e sessões de backtesting.',
        'Vê os teus certificados quando terminares uma etapa.'
      ]
    },
    planos: {
      titulo: 'Planos: como continuas',
      serve: 'Os planos mensal, trimestral e anual, o estado do teu período de teste e o plano que tens agora.',
      fazes: [
        'Escolhe o plano antes de o teste acabar e continuas na mesma conta, com tudo o que registaste.',
        'Ao escolher, recebes a referência para pagar em Pagamentos.'
      ]
    },
    pagamentos: {
      titulo: 'Pagamentos: a tua mensalidade',
      serve: 'As faturas da academia, com a referência para pagar e o estado de cada uma.',
      fazes: [
        'Paga por transferência ou Multicaixa Express com a referência da fatura no descritivo.',
        'Envia o comprovativo aqui, para o mentor confirmar.'
      ]
    }
  };

  /* O trader não faz o curso: opera a conta. Onde a zona serve outra coisa
     para ele, o texto muda — e a parte comercial passa para a frente. */
  const TRADER = {
    dashboard: {
      titulo: 'Painel: a tua conta hoje',
      serve: 'O resumo da tua atividade: operações, resultado em R, horas de trabalho e a meta da semana.',
      fazes: [
        'Confirma o resultado acumulado e a meta da semana antes de abrires o gráfico.',
        'Usa “Registar o dia” também nos dias de estudo e revisão.'
      ]
    },
    journal: {
      titulo: 'Trading Journal: o registo da conta',
      serve: 'Cada operação com ativo, direção, modelo, preços, resultado em R e em dinheiro, risco em % da conta e imagens.',
      fazes: [
        'Liga a conta em Contas e as operações entram sozinhas (modo automático), ou registas tu e a conta confere (modo manual).',
        'Com a conta ligada, o journal mostra o que só existe na conta e o que difere: entrada, stop, lote ou resultado.',
        'Escreve o motivo da entrada e o que vais melhorar.',
        'No separador Diário, escreve o plano antes do mercado e revê o dia quando acabares.',
        'No separador Semanal, faz o balanço à sexta-feira e escolhe um foco para a semana seguinte.'
      ],
      dica: 'Sem o resultado em dinheiro e o risco por operação, as estatísticas da conta ficam em branco.'
    },
    analise: {
      titulo: 'Análise: a tua vantagem e o teu risco',
      serve: 'Indicadores em R, estatísticas da conta (dinheiro, AHPR/GHPR, Kelly, resultado por mês) e a simulação de risco de ruína, além das descobertas sobre a tua execução.',
      fazes: [
        'Vê o separador “Risco de ruína” antes de uma avaliação de mesa proprietária.',
        'Acompanha “Por mês”: o drawdown de cada mês diz se a conta aguenta o ritmo.',
        'Lê primeiro as descobertas marcadas “Corrigir já”.'
      ],
      dica: 'Escala o risco só depois de um novo pico na curva, e nunca acima de um quarto do Kelly.'
    }
  };

  /* As duas colunas dos lados, quando estão à vista. */
  const COLUNAS = {
    contas: { titulo: 'As tuas contas', icone: 'cofre', serve: 'O saldo de cada conta. Nas contas de mesa, também a perda máxima, a perda diária e o que falta para o objetivo.' },
    dia: { titulo: 'O teu dia', icone: 'caderno', serve: 'O plano antes do mercado, a checklist e as últimas operações. Fica aberta em todas as secções.' }
  };

  const guia = {
    passos: [],
    i: -1,

    /** Chave por conta: cada aluno vê o guia uma vez, em qualquer navegador onde entre pela primeira vez. */
    chave() { return 'guia:' + (st.chave || 'db'); },

    /** O tema, a visita ou as boas-vindas estão no ecrã. */
    aDecorrer() { return this.i >= 0 || !!u.$('#boasVindas'); },

    /** Abre sozinho na primeira entrada de um aluno ou trader. */
    talvez() {
      const s = st.root.sessao || {};
      if (s.papel !== 'aluno' || s.bloqueado) return;
      if (KA.Store.get(this.chave())) return;
      u.$('#shell').inert = true;
      KA.boasVindas.mostrar(() => this.abrir(true));
    },

    /** @param {boolean} primeira: a visita da primeira entrada, com os textos curtos e as boas-vindas no fim. */
    abrir(primeira) {
      if (this.i >= 0) return;
      this.primeira = primeira === true;
      KA.colunas.fecharGavetas();
      u.$('#rail').classList.remove('open');
      u.$('#railscrim').classList.remove('on');
      if (KA.exemplo.ligar()) { KA.app.pintarMenu(); KA.app.ir('dashboard'); }

      const aberta = (id) => { const c = u.$(id === 'contas' ? '#colContas' : '#colDia').getBoundingClientRect(); return innerWidth >= 1340 && c.width > 120; };
      const passos = [];
      KA.app.menu().filter((m) => ZONAS[m.id]).forEach((m) => {
        passos.push(Object.assign({ id: m.id, icone: m.icone }, ZONAS[m.id], st.eTrader(st.db) ? TRADER[m.id] || {} : {}));
        if (m.id === 'dashboard') Object.keys(COLUNAS).filter(aberta).forEach((c) => passos.push(Object.assign({ id: 'dashboard', coluna: c }, COLUNAS[c])));
      });
      this.passos = [{ inicio: true }].concat(passos, [{ fim: true }]);
      this.i = 0;

      const el = document.createElement('div');
      el.id = 'guia';
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if ('gSeg' in b.dataset) this.ir(1);
        else if ('gAnt' in b.dataset) this.ir(-1);
        else if ('gSair' in b.dataset) this.fechar();
        else if (b.dataset.gIr) this.fechar(b.dataset.gIr);
      });
      document.body.appendChild(el);
      this._teclas = (e) => {
        if (u.$('#boasVindas')) return;
        if (e.key === 'Escape') this.fechar();
        else if (e.key === 'ArrowRight') this.ir(1);
        else if (e.key === 'ArrowLeft') this.ir(-1);
        else if (e.key === 'Tab') this.prender(e);
      };
      this._medir = () => this.colocar();
      document.addEventListener('keydown', this._teclas);
      window.addEventListener('resize', this._medir);
      u.$('#shell').inert = true;
      document.body.classList.add('vg-visita');
      this.desenhar();
    },

    /**
     * Tira a visita do ecrã e a conta de exemplo da memória. Não a dá por vista.
     * @param {boolean} aSaudar: as boas-vindas ficam, e o terminal continua tapado.
     */
    parar(aSaudar) {
      KA.resumoMes.parar();
      KA.exemplo.desligar();
      ['#guia', '#guiaFoco'].concat(aSaudar ? [] : '#boasVindas').forEach((s) => { const el = u.$(s); if (el) el.remove(); });
      document.removeEventListener('keydown', this._teclas);
      window.removeEventListener('resize', this._medir);
      document.body.classList.remove('vg-fundo', 'vg-visita');
      u.$('#shell').inert = !!aSaudar;
      this._aSair = !!aSaudar;
      this.i = -1;
    },

    /** Acabou ou saiu. `destino` é a secção que abre a seguir. */
    fechar(destino) {
      if (this._aSair) return;
      const primeira = this.primeira, tinhaExemplo = KA.exemplo.ligado();
      KA.Store.set(this.chave(), { visto: u.hoje() });
      const limpar = () => {
        this.parar(primeira);
        if (tinhaExemplo) KA.app.pintarMenu();
        if (destino || tinhaExemplo || primeira) KA.app.ir(destino || 'dashboard');
      };
      const voltar = () => { const m = u.$('#main'); u.$('#shell').inert = false; m.tabIndex = -1; m.focus({ preventScroll: true }); };
      if (!primeira) { limpar(); voltar(); return; }
      this._aSair = true;
      KA.boasVindas.saudar(limpar, () => {
        this._aSair = false;
        voltar();
        /* O painel volta a montar-se à medida que o nome se desfaz. */
        KA.app._entrada = true;
        KA.app.render();
      });
    },

    ir(delta) {
      const n = u.clamp(this.i + delta, 0, this.passos.length - 1);
      if (n === this.i) return;
      this.i = n;
      this.desenhar();
    },

    prender(e) {
      const b = u.$$('#guia button'), a = document.activeElement, k = b.indexOf(a);
      if (k < 0 || (e.shiftKey ? k === 0 : k === b.length - 1)) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); }
    },

    /** A peça de que se fala: a coluna, ou o botão do menu (o que não cabe está em Mais ou no teu nome). */
    alvo() {
      const p = this.passos[this.i];
      if (!p || !p.id || innerWidth <= 860) return null;
      if (p.coluna) return u.$(p.coluna === 'contas' ? '#colContas' : '#colDia');
      const nav = u.$(`#navlist .nav[data-ir="${p.id}"]`);
      return !nav || nav.offsetHeight ? nav : nav.classList.contains('da-conta') ? u.$('#railfoot .eu') : u.$('#navlist [data-mais]');
    },

    /** O cartão ao pé da peça, e o contorno à volta dela. */
    colocar() {
      const el = u.$('#guia'), p = this.passos[this.i], a = this.alvo();
      let foco = u.$('#guiaFoco');
      if (!a) { if (foco) foco.remove(); el.style.left = ''; el.style.top = ''; if (p && p.id && innerWidth > 860) { el.style.left = innerWidth - el.offsetWidth - 24 + 'px'; el.style.top = '80px'; } return; }
      const r = a.getBoundingClientRect(), f = p.coluna ? 4 : 0;
      if (!foco) { foco = document.createElement('i'); foco.id = 'guiaFoco'; document.body.appendChild(foco); }
      Object.assign(foco.style, { left: r.left + f + 'px', top: r.top + f + 'px', width: r.width - 2 * f + 'px', height: r.height - 2 * f + 'px' });
      const w = el.offsetWidth, h = el.offsetHeight;
      const x = p.coluna === 'contas' ? r.right + 16 : p.coluna === 'dia' ? r.left - w - 16 : r.left + r.width / 2 - w / 2;
      const y = p.coluna ? r.top + 56 : r.bottom + 16;
      el.style.left = u.clamp(x, 12, innerWidth - w - 12) + 'px';
      el.style.top = u.clamp(y, 12, Math.max(12, innerHeight - h - 12)) + 'px';
    },

    desenhar() {
      const p = this.passos[this.i], el = u.$('#guia'), total = this.passos.length - 2;
      if (p.id && KA.app.atual !== p.id) KA.app.ir(p.id);
      el.className = p.id ? 'vg-passo' : 'vg-centro';
      document.body.classList.toggle('vg-fundo', !p.id);
      el.innerHTML = `<div class="vg-cartao" role="dialog" aria-modal="true" aria-labelledby="gTit">${p.inicio ? this.inicioHtml(total) : p.fim ? this.fimHtml() : this.passoHtml(p, total)}</div>`;

      this.colocar();
      const foco = el.querySelector('[data-g-seg], .btn.pri');
      if (foco) foco.focus({ preventScroll: true });
    },

    inicioHtml(total) {
      const trader = st.eTrader(st.db);
      return `<img src="${u.esc(KA.marca.logo() || 'assets/logo.png')}" alt="" class="vg-logo">
        <h3 id="gTit">${this.primeira ? 'Vê o terminal por dentro' : 'Guia do terminal'}</h3>
        <p>${trader
          ? 'O terminal junta as operações da tua conta e mostra, em números, onde ganhas, onde perdes e quanto risco corres.'
          : `Na ${u.esc(KA.marca.nome())}, é aqui que registas o que praticas e que o teu mentor acompanha o teu progresso.`}
          ${KA.exemplo.ligado() ? 'A visita usa dados de exemplo, para veres cada secção preenchida.' : 'A visita passa por cada secção.'}</p>
        <div class="vg-acoes"><button class="btn pri" data-g-seg>Começar</button><button class="btn ghost" data-g-sair>${this.primeira ? 'Saltar' : 'Fechar'}</button></div>
        <p class="vg-mini">${u.plural(total, 'passo')}.${this.primeira ? ' Podes voltar a esta visita no menu do teu nome.' : ''}</p>`;
    },

    passoHtml(p, total) {
      const fazes = p.fazes ? (this.primeira ? p.fazes.slice(0, 1) : p.fazes) : [];
      return `<div class="vg-topo"><span>${u.icon(p.icone, 16)}</span><span>${this.i} de ${total}${KA.exemplo.ligado() ? ' · dados de exemplo' : ''}</span>
          <button class="vg-x" data-g-sair>${this.primeira ? 'Saltar' : 'Fechar'}</button></div>
        <h3 id="gTit">${u.esc(p.titulo)}</h3>
        <p>${u.esc(p.serve)}</p>
        ${fazes.length ? `<ul class="vg-lista">${fazes.map((f) => `<li>${u.esc(f)}</li>`).join('')}</ul>` : ''}
        ${p.dica && !this.primeira ? `<p class="vg-dica">${u.esc(p.dica)}</p>` : ''}
        <div class="vg-acoes"><button class="btn ghost sm" data-g-ant>Anterior</button>
          <span class="vg-prog" aria-hidden="true">${this.passos.slice(1, -1).map((_, k) => `<i class="${k + 1 < this.i ? 'feito' : k + 1 === this.i ? 'agora' : ''}"></i>`).join('')}</span>
          <button class="btn pri sm" data-g-seg>${this.i === total ? 'Terminar' : 'Seguinte'}</button></div>`;
    },

    fimHtml() {
      const trader = st.eTrader(st.db), tem = (id) => KA.app.menu().some((m) => m.id === id);
      const contas = trader && tem('contas');
      return `<h3 id="gTit">Agora é a tua vez</h3>
        <p>${trader
          ? 'Cria a tua conta em Contas e liga-a ao MT5, MT4, cTrader ou NinjaTrader. As operações passam a entrar sozinhas. Também podes importar o histórico no journal.'
          : KA.material.noPainel(st.db) ? 'Começa pelo material de estudo inicial: os ebooks estão no topo do Dashboard, e o primeiro é o volume 1. Quando operares, regista a operação no journal.'
          : 'Regista o dia de hoje no Dashboard e, quando operares, a operação no journal. A Análise começa a dar respostas com uma semana de registos.'}</p>
        <div class="vg-acoes">
          ${contas ? '<button class="btn pri" data-g-ir="contas">Criar e ligar a conta</button>' : ''}
          <button class="btn ${contas ? '' : 'pri'}" data-g-ir="dashboard">${trader ? 'Ir para o painel' : KA.material.noPainel(st.db) ? 'Ver os ebooks' : 'Ir para o Dashboard'}</button>
          <button class="btn ghost" data-g-ant>Voltar</button>
        </div>`;
    }
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-guia]') && !e.defaultPrevented) guia.abrir();
  });

  KA.guia = guia;
})(window.KA = window.KA || {});
