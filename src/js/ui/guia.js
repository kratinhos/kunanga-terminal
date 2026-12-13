/* ==========================================================================
   GUIA — a visita ao terminal para quem entra pela primeira vez.

   Abre sozinho na primeira entrada de cada conta de aluno (ou de trader) e
   fica disponível para sempre no botão "Guia do terminal" da barra lateral.
   Não é um manual: em cada passo o terminal abre a secção de que se está a
   falar, para o aluno ver a zona enquanto lê para que serve.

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
      serve: 'Os PDFs e materiais que o mentor partilha contigo.',
      fazes: ['Lê o material pendente e marca-o como lido.']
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
        'No separador Diário, escreve o plano antes do mercado e revê o dia quando acabares.'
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

  const guia = {
    passos: [],
    i: -1,

    /** Chave por conta: cada aluno vê o guia uma vez, em qualquer navegador onde entre pela primeira vez. */
    chave() { return 'guia:' + (st.chave || 'db'); },

    /** Abre sozinho na primeira entrada de um aluno ou trader. */
    talvez() {
      const s = st.root.sessao || {};
      if (s.papel !== 'aluno' || s.bloqueado) return;
      if (KA.Store.get(this.chave())) return;
      if (!u.$('#boasVindas')) KA.boasVindas.mostrar(() => this.abrir());
    },

    abrir() {
      const menu = KA.app.menu().filter((m) => ZONAS[m.id]);
      this.passos = [{ id: null, boasVindas: true }]
        .concat(menu.map((m) => Object.assign({ id: m.id, nome: m.nome, icone: m.icone }, ZONAS[m.id],
          st.eTrader(st.db) ? TRADER[m.id] || {} : {})))
        .concat([{ id: null, fim: true }]);
      this.i = 0;
      this.desenhar();
    },

    fechar(visto) {
      if (visto !== false) KA.Store.set(this.chave(), { visto: u.hoje() });
      const el = u.$('#guia');
      if (el) el.remove();
      u.$$('.guia-alvo').forEach((n) => n.classList.remove('guia-alvo'));
      document.removeEventListener('keydown', this._teclas);
      this.i = -1;
    },

    ir(delta) {
      this.i = u.clamp(this.i + delta, 0, this.passos.length - 1);
      this.desenhar();
    },

    desenhar() {
      const p = this.passos[this.i];
      if (!p) return;
      const total = this.passos.length - 2;           // sem boas-vindas e fim
      let el = u.$('#guia');
      if (!el) {
        el = document.createElement('div');
        el.id = 'guia';
        el.addEventListener('click', (e) => {
          if (e.target.closest('[data-g-seg]')) this.ir(1);
          else if (e.target.closest('[data-g-ant]')) this.ir(-1);
          else if (e.target.closest('[data-g-sair]')) this.fechar();
          else if (e.target.closest('[data-g-ir]')) { const id = e.target.closest('[data-g-ir]').dataset.gIr; this.fechar(); KA.app.ir(id); }
        });
        document.body.appendChild(el);
        this._teclas = (e) => {
          if (e.key === 'Escape') this.fechar();
          else if (e.key === 'ArrowRight') this.ir(1);
          else if (e.key === 'ArrowLeft') this.ir(-1);
        };
        document.addEventListener('keydown', this._teclas);
      }

      // A secção de que se fala abre por trás do cartão, e o menu marca-a.
      u.$$('.guia-alvo').forEach((n) => n.classList.remove('guia-alvo'));
      if (p.id) {
        if (KA.app.atual !== p.id) KA.app.ir(p.id);
        let nav = u.$(`#navlist .nav[data-ir="${p.id}"]`);
        /* No menu de cima, o que não cabe está dentro de Mais ou do teu nome. */
        if (nav && !nav.offsetHeight) nav = nav.classList.contains('da-conta') ? u.$('#railfoot .eu') : u.$('#navlist [data-mais]');
        if (nav) nav.classList.add('guia-alvo');
      }

      const nome = (st.db.perfil && st.db.perfil.nome || '').trim().split(/\s+/)[0];
      const trader = st.eTrader(st.db);
      el.className = p.id ? 'guia-cartao' : 'guia-centro';

      if (p.boasVindas) {
        el.innerHTML = `<div class="guia-in" role="dialog" aria-modal="true" aria-labelledby="gTit">
          <img src="${u.esc(KA.marca.logo() || 'assets/logo.png')}" alt="" class="guia-logo">
          <span class="tag ${trader ? 'b' : ''}">Kunanga Terminal · ${trader ? 'Trader' : 'Estudante'}</span>
          <h3 id="gTit" class="mt-3">${nome ? `Olá, ${u.esc(nome)}.` : `Olá.`} Este é o teu terminal.</h3>
          <p>${trader
            ? `É aqui que registas cada operação da tua conta, testas os teus modelos e vês, em números, onde está a tua vantagem e quanto risco estás a correr.`
            : `Na ${u.esc(KA.marca.nome())}, é aqui que registas o que praticas, que o teu mentor acompanha o teu progresso e que os teus próprios números te dizem onde melhorar.`}</p>
          <ol class="guia-ciclo">
            ${trader ? `
            <li><b>Opera</b><span>com o plano escrito</span></li>
            <li><b>Documenta</b><span>cada operação no journal</span></li>
            <li><b>Testa</b><span>antes de mudar o modelo</span></li>
            <li><b>Mede</b><span>a conta e o risco</span></li>` : `
            <li><b>Pratica</b><span>e regista o dia</span></li>
            <li><b>Documenta</b><span>cada operação no journal</span></li>
            <li><b>Testa</b><span>os modelos em backtesting</span></li>
            <li><b>Revê</b><span>a análise e o plano da semana</span></li>`}
          </ol>
          <p class="small">São ${total} zonas, um minuto no total. Podes rever este guia quando quiseres: está no menu.</p>
          <div class="row mt-4">
            <button class="btn pri" data-g-seg autofocus>Começar a visita</button>
            <button class="btn ghost" data-g-sair>Agora não</button>
          </div>
        </div>`;
      } else if (p.fim) {
        el.innerHTML = `<div class="guia-in" role="dialog" aria-modal="true" aria-labelledby="gTit">
          <h3 id="gTit">Estás pronto.</h3>
          <p>${trader
            ? 'Começa por criar a tua conta em Contas e ligá-la ao terminal (MT5, MT4, cTrader ou NinjaTrader). As operações começam a entrar e a Análise fica pronta. Se preferires, importa o histórico no journal.'
            : 'O primeiro passo é sempre o mesmo: regista o dia de hoje no Dashboard e, quando operares, a operação no journal. Com uma semana de registos, a Análise começa a falar contigo.'}</p>
          <div class="row mt-4">
            ${trader && KA.app.menu().some((m) => m.id === 'contas') ? '<button class="btn pri" data-g-ir="contas">Criar e ligar a conta</button>' : ''}
            <button class="btn ${trader ? '' : 'pri'}" data-g-ir="${KA.app.menu().some((m) => m.id === 'journal') ? 'journal' : 'dashboard'}">Abrir o journal</button>
            <button class="btn" data-g-ir="dashboard">Ir para o Dashboard</button>
            <button class="btn ghost" data-g-ant>Voltar</button>
          </div>
        </div>`;
      } else {
        el.innerHTML = `<div class="guia-in" role="dialog" aria-labelledby="gTit">
          <div class="guia-topo">
            <span class="guia-ico">${u.icon(p.icone, 16)}</span>
            <span class="guia-passo">${this.i} de ${total}</span>
            <button class="guia-x" data-g-sair aria-label="Fechar o guia">${u.icon('x', 14)}</button>
          </div>
          <h3 id="gTit">${u.esc(p.titulo)}</h3>
          <p>${u.esc(p.serve)}</p>
          ${p.fazes && p.fazes.length ? `<ul class="guia-lista">${p.fazes.map((f) => `<li>${u.esc(f)}</li>`).join('')}</ul>` : ''}
          ${p.dica ? `<p class="guia-dica">${u.esc(p.dica)}</p>` : ''}
          <div class="guia-prog" aria-hidden="true">${this.passos.slice(1, -1).map((_, k) =>
            `<i class="${k + 1 < this.i ? 'feito' : k + 1 === this.i ? 'agora' : ''}"></i>`).join('')}</div>
          <div class="row mt-3">
            <button class="btn ghost sm" data-g-ant>Anterior</button>
            <span class="push"></span>
            <button class="btn pri sm" data-g-seg>${this.i === total ? 'Terminar' : 'Seguinte'}</button>
          </div>
        </div>`;
      }
      const foco = el.querySelector('[data-g-seg]');
      if (foco) foco.focus({ preventScroll: true });
    }
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-guia]')) guia.abrir();
  });

  KA.guia = guia;
})(window.KA = window.KA || {});
