/* ==========================================================================
   VISTA — DASHBOARD
   O ecrã de abertura: ritmo, indicadores, evolução e registo do dia.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  /* Mês visível no calendário: 0 = atual, -1 = anterior. */
  let deslocMes = 0;

  /** Mensagem escrita a partir da atividade real, não do calendário. */
  function mensagem(m) {
    if (m.trades === 0 && m.sessoes === 0)
      return 'O terminal começa vazio de propósito. Regista a primeira operação e a primeira sessão de backtesting. Tudo o resto sai daí.';
    if (m.streakEstudo >= 14)
      return `É este o ritmo que separa quem estuda de quem apenas assiste. Mantém o tamanho da posição estável enquanto a sequência cresce.`;
    if (m.streakJournal === 0 && m.trades > 0)
      return 'Há operações registadas, mas o journal parou. Documenta as operações desta semana enquanto ainda te lembras do contexto de cada entrada.';
    if (m.meta >= 80)
      return 'Excelente consistência esta semana. Mantém o ritmo e documenta todas as operações.';
    if (m.consistencia >= 60)
      return `Tiveste atividade em ${m.consistencia}% dos últimos 30 dias. Falta pouco para a rotina deixar de exigir esforço.`;
    return 'A semana ainda tem margem. Uma sessão de backtesting e dois registos aproximam-te da meta.';
  }

  /** Agrupa a atividade das últimas `n` semanas. O R vem de `ops` (as mesmas
   *  operações do resultado total), para a curva acabar no número do cartão. */
  function semanas(n = 10, ops = st.fechadas()) {
    const out = [];
    const hoje = new Date();
    const offSeg = (hoje.getDay() + 6) % 7;
    const segundaAtual = new Date(hoje.getTime() - offSeg * 864e5);
    for (let i = n - 1; i >= 0; i--) {
      const ini = new Date(segundaAtual.getTime() - i * 7 * 864e5);
      const fim = new Date(ini.getTime() + 6 * 864e5);
      const a = u.iso(ini), b = u.iso(fim);
      const dentro = (d) => d >= a && d <= b;
      out.push({
        rotulo: u.dataCurta(a).replace(' ', '\u00A0'),
        horas: u.soma(st.db.dias.filter((d) => dentro(d.data)), (d) => d.horas),
        r: u.soma(ops.filter((t) => dentro(t.data)), (t) => t.r || 0),
        trades: st.db.trades.filter((t) => dentro(t.data)).length
      });
    }
    return out;
  }

  /** Assinatura visual: 84 dias de atividade em faixas diagonais. */
  function faixa() {
    let html = '';
    for (let i = 83; i >= 0; i--) {
      const data = u.diasAtras(i);
      const a = st.atividade(data);
      const nivel = !a.ativo ? 0 : (a.horas >= 3 || a.trades >= 2) ? 3 : (a.horas >= 2 || a.trades >= 1) ? 2 : 1;
      const desc = a.ativo
        ? `${u.dataCurta(data)}: ${a.horas}h, ${a.trades} operações`
        : `${u.dataCurta(data)}: sem registo`;
      html += `<i data-l="${nivel}" title="${u.esc(desc)}"></i>`;
    }
    return html;
  }

  /** Sem operações, o topo do painel diz por onde começar, conforme a ficha do registo. */
  function comecar() {
    const onde = ((st.db.perfil || {}).ficha || {}).plataforma;
    const liga = ['MT5', 'MT4', 'cTrader', 'NinjaTrader'].includes(onde);
    const importa = ['Tradovate', 'TradingView'].includes(onde);
    const [titulo, texto, botao, ir] = liga
      ? [`Liga o teu ${onde} ao journal.`, 'Cria a conta de trading, instala o robô e as operações fechadas passam a entrar sozinhas.', `Ligar o ${onde}`, 'contas']
      : importa
        ? [`Traz o teu histórico do ${onde}.`, 'Exporta o ficheiro na plataforma e importa-o no journal. As operações entram todas de uma vez.', 'Importar histórico', 'journal']
        : ['Regista a primeira operação.', 'O painel enche-se com os teus números: resultado, taxa de acerto e a curva da conta.', 'Abrir o journal', 'journal'];
    return `<section class="abertura ab-inicio">
      <h3>${u.esc(titulo)}</h3>
      <p class="ab-msg">${u.esc(texto)}</p>
      <div class="row"><button class="btn pri" data-ir="${ir}">${u.esc(botao)}</button>
        <button class="btn ghost" data-acao="checkin">Registar o dia</button></div>
    </section>`;
  }

  /** O topo do painel: o resultado em grande e os três números que o explicam. */
  function abertura(m, res, nv) {
    if (!res.n) return comecar();
    const ganhos = res.lista.filter((t) => (t.r || 0) > 0), perdas = res.lista.filter((t) => (t.r || 0) < 0);
    const acerto = Math.round(ganhos.length / res.n * 100);
    const g = u.media(ganhos, (t) => t.r), p = Math.abs(u.media(perdas, (t) => t.r));
    const maior = Math.max(g, p) || 1, C = 2 * Math.PI * 30;
    const dias = Array.from({ length: 14 }, (_, i) => st.atividade(u.diasAtras(13 - i)).ativo);
    return `<section class="abertura">
      <p class="ab-rot">Resultado acumulado${ui.info('Soma de todas as operações em múltiplos de risco (R). 1R é o que arriscas por operação. Pensar em R, e não em kwanzas, mantém a cabeça no processo.'
        + (res.fonte === 'conta' ? ' Com a conta ligada, usa os números que a conta confirmou, os mesmos da Análise e das Contas.' : ''))}</p>
      <div class="ab-num ${res.rTotal >= 0 ? 'win' : 'loss'}" data-conta>${u.R(res.rTotal)}</div>
      <p class="ab-sub">${u.plural(res.n, 'operação', 'operações')} · ${u.R(res.expectativa)} por operação${res.fonte === 'conta' ? ' · pela conta' : ''} · nível ${u.esc(nv.nome)}</p>
      <p class="ab-msg">${u.esc(mensagem(m))}</p>
    </section>
    <div class="ab-tres">
      <article class="ab-cartao"><h3>Taxa de acerto${ui.info('Percentagem de operações fechadas com resultado positivo. Sozinha não diz se ganhas: lê-a com o ganho e a perda médios.')}</h3>
        <div class="ab-linha"><svg class="ab-anel" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="30" fill="none" stroke="var(--panel-3)" stroke-width="8"/>
            <circle cx="38" cy="38" r="30" fill="none" stroke="var(--brand-lt)" stroke-width="8" stroke-linecap="round"
              stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - acerto / 100)).toFixed(1)}" transform="rotate(-90 38 38)"/></svg>
          <div><div class="val" data-conta>${acerto}%</div><p>${ganhos.length} de ${res.n} com ganho</p></div></div></article>
      <article class="ab-cartao"><h3>Ganho e perda médios${ui.info('Quanto ganhas, em média, quando ganhas, e quanto perdes quando perdes. Perdas acima de 1R querem dizer que o stop não foi respeitado.')}</h3>
        <div class="ab-barras">
          <div><span class="bar win"><i style="width:${(g / maior * 100).toFixed(1)}%"></i></span><b>${u.R(g)}</b></div>
          <div><span class="bar loss"><i style="width:${(p / maior * 100).toFixed(1)}%"></i></span><b>${u.R(-p)}</b></div></div></article>
      <article class="ab-cartao"><h3>Prática${ui.info('Dias seguidos com estudo, backtesting ou operações. As faixas são os últimos 14 dias.')}</h3>
        <div class="ab-linha"><div><div class="val" data-conta>${m.streakEstudo}</div><p>${m.streakEstudo === 1 ? 'dia seguido' : 'dias seguidos'}</p></div>
          <div class="ab-dias" aria-hidden="true">${dias.map((d, i) => `<i class="${d ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</div></div></article>
    </div>`;
  }

  KA.views.dashboard = {
    titulo: 'Dashboard',
    sub: () => 'Onde estás hoje, em números que tu próprio registaste.',
    acoes: () => `<button class="btn pri" data-acao="checkin">${u.icon('check')}Registar o dia</button>`,

    render() {
      const m = st.metricas();
      const res = st.resultado();
      const nv = st.nivel();

      const kpis = [
        { rotulo: 'Dias seguidos a operar', valor: m.streakJournal, icone: 'journal',
          dica: 'Dias seguidos com pelo menos uma operação no journal. Mede o hábito de operar e registar; os dias de prática, no topo, contam também o estudo e o backtesting. Um sábado ou domingo sem operações não quebra a sequência; com operações (cripto, por exemplo) conta.',
          nota: m.streakJournal ? 'fim de semana sem operar não quebra'
            : m.ultimaOperacao ? `última operação a ${u.dataCurta(m.ultimaOperacao)}` : 'nenhuma operação ainda' },
        { rotulo: 'Sessões de backtesting', valor: m.sessoes, icone: 'backtest',
          dica: 'Cada sessão é um bloco de repetições da mesma estratégia, testada sem dinheiro real.',
          nota: `${st.estatSessoes().operacoes} operações simuladas` },
        { rotulo: 'Horas de prática', valor: u.fmt(m.horas, 0), sufixo: 'h', icone: 'clock',
          dica: 'Tempo de trabalho deliberado: estudo, backtesting, revisão. Ver o mercado passar não conta.',
          nota: `${u.fmt(m.semana.horas, 0)}h esta semana` }
      ].map(ui.kpi).join('');

      const recado = st.notaFixada();
      const notifs = (st.db.notificacoes || []).slice(0, 5);
      const porLer = KA.acesso.porLer(st.db);

      return `
      ${recado ? `<div class="recado mb-3">
        <span class="eyebrow">Recado do mentor</span>
        <p>${u.esc(recado.texto)}</p>
        <div class="am">${u.esc(recado.autor)} · ${u.dataCurta(recado.data)}</div>
      </div>` : ''}

      ${notifs.length ? `<section class="panel mb-3">
        <div class="phead"><h3>Notificações</h3>
          ${porLer ? `<span class="tag b">${porLer} por ler</span>` : ''}
          <button class="btn sm ghost push" data-acao="lidas">Marcar como lidas</button></div>
        <div class="pbody">
          <ol class="timeline">${notifs.map((n) => `<li>
            <span class="td num">${u.dataCurta(n.data)}</span>
            <span class="${n.lida ? 'muted' : ''}">${u.esc(n.texto)}</span>
          </li>`).join('')}</ol>
        </div>
      </section>` : ''}

      ${(() => {
        const tf = KA.programa.tarefas(st.db);
        if (!tf.dadas) return '';
        const linha = (t, feita) => `<div class="tarefa ${feita ? 'feita' : (t.prazo && t.prazo < u.hoje() ? 'atrasada' : '')}">
          <div class="row">
            <b>${u.esc(t.titulo)}</b>
            ${feita
              ? `<span class="tag g push">Feita ${u.dataCurta(feita.data)}</span>`
              : `<span class="tag ${t.prazo && t.prazo < u.hoje() ? 'r' : 'w'} push">
                  ${t.prazo ? (t.prazo < u.hoje() ? 'Atrasada · ' : 'Até ') + u.dataCurta(t.prazo) : 'Sem prazo'}</span>`}
          </div>
          ${t.descricao ? `<span class="small">${u.esc(t.descricao)}</span>` : ''}
          <div class="row mt-3">
            ${feita
              ? `<button class="btn sm ghost" data-acao="reabrir:${t.id}">Ainda não terminei</button>`
              : `<button class="btn sm pri" data-acao="concluir:${t.id}">${u.icon('check')}Marcar como feita</button>`}
          </div>
        </div>`;

        return `<section class="panel mb-3">
          <div class="phead"><h3>Tarefas do mentor</h3>
            <span class="tag ${tf.atrasadas.length ? 'r' : tf.porFazer.length ? 'w' : 'g'}">
              ${tf.concluidas} de ${tf.dadas} feitas</span>
            ${tf.atrasadas.length ? `<span class="tag r">${tf.atrasadas.length} fora de prazo</span>` : ''}
          </div>
          <div class="pbody">
            <span class="bar ${tf.pct === 100 ? 'win' : ''}"><i style="width:${tf.pct.toFixed(1)}%"></i></span>
            <div class="tarefas mt-4">
              ${tf.porFazer.map((t) => linha(t, null)).join('')}
              ${tf.feitas.slice(0, 3).map((t) => linha(t, KA.programa.feita(st.db, t.id))).join('')}
            </div>
          </div>
        </section>`;
      })()}

      ${abertura(m, res, nv)}

      <div class="kpis k3 mt-4">${kpis}</div>

      <section class="panel mt-4">
        <div class="phead"><h3>Trader Diagnostics</h3><span class="tag b">15 perguntas</span></div>
        <div class="pbody row">
          <p class="small">Avalia a tua técnica, gestão de risco, psicologia e processo. Recebes a nota de cada pilar,
            a dificuldade que mais pesa nos teus resultados e um plano de quatro semanas.</p>
          <a class="btn sm pri push" href="https://www.kunangacourse.com/diagnostico" target="_blank" rel="noopener">Fazer o diagnóstico</a>
        </div>
      </section>

      <div class="grid g-main mt-4">
        ${(() => {
          const sem = semanas(10, res.lista);
          // A curva parte do que já estava acumulado antes destas semanas,
          // para acabar exatamente no total do cartão (e não num número mais pequeno).
          const naJanela = u.soma(sem, (x) => x.r);
          let acc = res.rTotal - naJanela;
          const curva = sem.map((x) => { acc += x.r; return { rotulo: x.rotulo, valor: acc }; });
          return ui.panel({
            titulo: 'Resultado acumulado',
            meta: `${u.R(res.rTotal)} · ${u.R(naJanela)} nas últimas ${sem.length} semanas`,
            corpo: KA.charts.area(curva, {
              cor: res.rTotal >= 0 ? null : getComputedStyle(document.documentElement).getPropertyValue('--loss').trim(),
              legenda: 'R acumulado por semana',
              formato: (v) => u.fmt(v, 0) + 'R'
            }) + `<p class="small mt-3">Em múltiplos de risco. A forma da curva diz mais do que o número no fim.
              Uma subida com quedas fundas é frágil, mesmo que acabe em positivo.</p>`
          });
        })()}
        ${ui.panel({
          titulo: 'Meta desta semana',
          corpo: KA.charts.anel(m.meta, 'Média das três metas') + `
            <div class="mt-4">
              ${ui.meta({ nome: 'Horas de prática', feito: m.semana.horas, alvo: st.db.metas.horasSemana,
                          pct: u.clamp(m.semana.horas / st.db.metas.horasSemana * 100, 0, 100),
                          done: m.semana.horas >= st.db.metas.horasSemana, unidade: 'h' })}
              ${ui.meta({ nome: 'Operações', feito: m.semana.trades, alvo: st.db.metas.tradesSemana,
                          pct: u.clamp(m.semana.trades / st.db.metas.tradesSemana * 100, 0, 100),
                          done: m.semana.trades >= st.db.metas.tradesSemana })}
              ${ui.meta({ nome: 'Sessões de backtesting', feito: m.semana.sessoes, alvo: st.db.metas.sessoesSemana,
                          pct: u.clamp(m.semana.sessoes / st.db.metas.sessoesSemana * 100, 0, 100),
                          done: m.semana.sessoes >= st.db.metas.sessoesSemana })}
            </div>`
        })}
      </div>

      <div class="mt-4">
        ${(() => {
          const base = new Date();
          base.setDate(1);
          base.setMonth(base.getMonth() + deslocMes);
          const ano = base.getFullYear(), mes = base.getMonth();
          const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
                         'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
          let horasMes = 0, opsMes = 0, diasAtivos = 0;

          const grelha = KA.charts.calendario(ano, mes, (iso) => {
            const a = st.atividade(iso);
            if (iso <= u.hoje()) { horasMes += a.horas; opsMes += a.trades; if (a.ativo) diasAtivos++; }
            if (!a.ativo) return { intensidade: 0, texto: `${u.dataCurta(iso)}: sem registo` };
            const n = (a.horas >= 3 || a.trades >= 2) ? 3 : (a.horas >= 2 || a.trades >= 1) ? 2 : 1;
            return {
              intensidade: n,
              valor: a.horas ? a.horas + 'h' : '',
              texto: `${u.dataCurta(iso)}: ${a.horas}h de prática, ${a.trades} operações, ${a.sessoes} sessões`
            };
          });

          return ui.panel({
            titulo: 'Calendário de prática',
            acoes: `<div class="cal-nav">
              <button class="btn sm ghost" data-acao="mes:-1">←</button>
              <b>${MESES[mes]} ${ano}</b>
              <button class="btn sm ghost" data-acao="mes:1" ${deslocMes >= 0 ? 'disabled' : ''}>→</button>
            </div>`,
            corpo: grelha + `<div class="row mt-4">
              <span class="small">${diasAtivos} dias ativos · ${u.fmt(horasMes, 0)}h · ${opsMes} operações</span>
              <span class="ribbon-scale cal-escala push">menos
                <i class="n0"></i><i class="n1"></i><i class="n2"></i><i class="n3"></i> mais</span>
            </div>`
          });
        })()}
      </div>

      <div class="mt-4">
        ${ui.panel({
          titulo: 'Consistência dos últimos 84 dias',
          meta: `${m.consistencia}% dos últimos 30 dias`,
          corpo: `<div class="ribbon">${faixa()}</div>
            <div class="row mt-3">
              <span class="small">Cada faixa é um dia. Passa o rato para ver o registo.</span>
              <span class="ribbon-scale push">
                menos <i data-l="0"></i><i data-l="1"></i><i data-l="2"></i><i data-l="3"></i> mais
              </span>
            </div>`
        })}
      </div>`;
    },

    /** O aluno fecha uma tarefa e pode deixar uma nota ao mentor. */
    concluir(id) {
      const t = (st.db.tarefas || []).find((x) => x.id === id);
      if (!t) return;
      ui.modal({
        titulo: 'Marcar como feita',
        sub: t.titulo,
        corpo: `${t.descricao ? `<p class="mb-3">${u.esc(t.descricao)}</p>` : ''}
          <div class="fgroup" style="margin-bottom:0"><label for="tcNota">Queres dizer alguma coisa ao mentor?</label>
            <textarea id="tcNota" class="inp" placeholder="O que aprendeste, o que ficou por perceber. Opcional."></textarea></div>`,
        rodape: `<button class="btn pri" data-sim>${u.icon('check')}Concluir</button>
                 <button class="btn ghost" data-fechar>Ainda não</button>`,
        aoMontar: (m) => m.querySelector('[data-sim]').addEventListener('click', () => {
          KA.programa.concluirTarefa(st.db, id, u.$('#tcNota', m).value.trim());
          ui.fechar(); KA.app.render(true);
          u.toast(KA.nuvem.ativa() ? 'Tarefa concluída. Sincroniza para o mentor ver.' : 'Tarefa concluída.');
        })
      });
    },

    /* --- Registo do dia --------------------------------------------------- */
    acao(nome) {
      if (nome.indexOf('mes:') === 0) {
        deslocMes = Math.min(0, deslocMes + (+nome.split(':')[1]));
        KA.app.render(true);
        return;
      }
      if (nome.indexOf('concluir:') === 0) return this.concluir(nome.split(':')[1]);
      if (nome.indexOf('reabrir:') === 0) {
        KA.programa.reabrirTarefa(st.db, nome.split(':')[1]);
        KA.app.render(true);
        return;
      }
      if (nome === 'lidas') {
        KA.acesso.marcarLidas(st.db);
        KA.app.render(true);
        return;
      }
      if (nome !== 'checkin') return;
      const hoje = u.hoje();
      const atual = st.horasDe(hoje);
      let escolhido = atual || 2;

      ui.modal({
        titulo: 'Registar o dia',
        sub: u.dataLonga(hoje),
        corpo: `
          <div class="fgroup">
            <span class="flabel">Horas de prática hoje</span>
            <div class="checkin"><div class="hours" id="horas">
              ${[1, 2, 3, 4, 5, 6, 8].map((h) =>
                `<button type="button" data-h="${h}" class="${h === escolhido ? 'on' : ''}">${h}h</button>`).join('')}
            </div></div>
          </div>
          <p class="small">Conta o que fizeste de propósito: estudo, backtesting, revisão do journal, tempo de gráfico com plano. Não conta ver o mercado a passar.</p>`,
        rodape: `<button class="btn pri" data-guardar>Guardar registo</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 ${atual ? `<span class="small push">Registado hoje: ${atual}h</span>` : ''}`,
        aoMontar: (m) => {
          m.querySelector('#horas').addEventListener('click', (e) => {
            const b = e.target.closest('[data-h]');
            if (!b) return;
            escolhido = +b.dataset.h;
            u.$$('#horas button', m).forEach((x) => x.classList.toggle('on', x === b));
          });
          m.querySelector('[data-guardar]').addEventListener('click', () => {
            st.marcarDia(hoje, escolhido);
            ui.fechar();
            KA.app.render();
            u.toast(`Dia registado: ${escolhido}h de prática.`);
          });
        }
      });
    }
  };
})(window.KA = window.KA || {});
