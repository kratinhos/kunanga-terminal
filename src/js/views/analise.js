/* ==========================================================================
   VISTA — ANÁLISE
   Lê o que o motor de regras encontrou nos dados do estudante e apresenta-o
   como diagnóstico, descobertas e um plano de três ações para a semana.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  const TOM = {
    risco: { classe: 'bad',  rotulo: 'Corrigir já', tag: 'r' },
    aviso: { classe: 'warn', rotulo: 'A vigiar',    tag: 'w' },
    ok:    { classe: 'ok',   rotulo: 'A funcionar', tag: 'g' }
  };

  /* --- Estatísticas avançadas -------------------------------------------- */
  let abaAtual = 'resumo';
  /* Com a conta MT5 ligada: calcular com os números da conta ou só com o journal. */
  let fonte = 'conta';
  /* A conta a analisar ('' = todas; '-' = operações sem conta). */
  let contaFiltro = '';

  const pct = (v) => (v == null || !isFinite(v) ? '—' : u.fmt(v, 0) + '%');
  const n2 = (v) => (v == null || !isFinite(v) ? '—' : u.fmt(v, 2));
  /* Dinheiro com separador de milhares sempre: o pt-PT só agrupa a partir de
     cinco algarismos, e "3861" ao lado de "13 317" lê-se mal numa coluna.
     Acima de 100, sem cêntimos — num extrato de conta não acrescentam nada. */
  const dinheiro = (v) => {
    if (v == null) return '—';
    const a = Math.abs(v), d = a >= 100 ? 0 : 2;
    return (v < 0 ? '−' : v > 0 ? '+' : '') + a.toLocaleString('pt-PT',
      { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }) + ' USD';
  };
  const minutos = (v) => (v == null ? '—' : v >= 60 ? `${Math.floor(v / 60)}h ${String(Math.round(v % 60)).padStart(2, '0')}m` : `${Math.round(v)} min`);
  const corR = (v) => (v > 0.005 ? 'win' : v < -0.005 ? 'loss' : '');

  /** Uma linha rótulo · valor, com a explicação no ícone. */
  const linha = (rotulo, valor, dica, cor) => `<div class="av-l">
      <span class="av-k">${u.esc(rotulo)}${ui.info(dica)}</span>
      <span class="av-v num ${cor || ''}">${valor}</span></div>`;

  /** Tabela de um recorte: grupo, operações, acerto, R médio e total. */
  function tabelaGrupos(linhas, cabeca, nota) {
    if (!linhas.length) return '<p class="small">Ainda não há operações com este dado registado.</p>';
    const max = Math.max(0.01, ...linhas.map((l) => Math.abs(l.rTotal)));
    return `<div class="tablewrap"><table class="av-t">
      <thead><tr><th>${u.esc(cabeca)}</th><th class="num">Operações</th><th class="num">Acerto</th>
        <th class="num">R médio</th><th class="num">R total</th><th class="av-barc"></th></tr></thead>
      <tbody>${linhas.map((l) => `<tr>
        <td>${u.esc(l.nome)}</td><td class="num">${l.n}</td><td class="num">${pct(l.winRate)}</td>
        <td class="num ${corR(l.mediaR)}">${u.R(l.mediaR)}</td><td class="num ${corR(l.rTotal)}">${u.R(l.rTotal)}</td>
        <td class="av-barc"><span class="av-bar ${l.rTotal < 0 ? 'neg' : ''}"><i style="width:${(Math.abs(l.rTotal) / max * 100).toFixed(1)}%"></i></span></td>
      </tr>`).join('')}</tbody></table></div>
      ${nota ? `<p class="small mt-3">${nota}</p>` : ''}`;
  }

  /** Resultado mês a mês, em R e em dinheiro — o extrato do trader. */
  function porMesHtml(meses) {
    if (!meses.length) return '<p class="small">Ainda não há meses fechados.</p>';
    const NOMES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    const max = Math.max(0.01, ...meses.map((m) => Math.abs(m.rTotal)));
    return `<div class="tablewrap"><table class="av-t">
      <thead><tr><th>Mês</th><th class="num">Operações</th><th class="num">Acerto</th><th class="num">R total</th>
        <th class="num">Dinheiro</th><th class="num">Drawdown no mês</th><th class="av-barc"></th></tr></thead>
      <tbody>${meses.map((m) => `<tr>
        <td>${NOMES[+m.mes.slice(5, 7) - 1]} ${m.mes.slice(0, 4)}</td>
        <td class="num">${m.n}</td><td class="num">${pct(m.winRate)}</td>
        <td class="num ${corR(m.rTotal)}">${u.R(m.rTotal)}</td>
        <td class="num ${corR(m.usd)}">${m.usd == null ? '—' : dinheiro(m.usd)}</td>
        <td class="num">${m.maxDD ? '−' + u.fmt(m.maxDD, 1) + 'R' : '—'}</td>
        <td class="av-barc"><span class="av-bar ${m.rTotal < 0 ? 'neg' : ''}"><i style="width:${(Math.abs(m.rTotal) / max * 100).toFixed(1)}%"></i></span></td>
      </tr>`).join('')}</tbody></table></div>
      <p class="small mt-3">Um mês negativo não é um problema; dois seguidos com o drawdown a crescer são. É aqui que se vê se a conta aguenta uma avaliação de mesa proprietária.</p>`;
  }

  /**
   * O estudante e o trader veem a mesma execução, com objetivos diferentes.
   * O estudante está a aprender a operar: vê o que mede o processo, em R.
   * O trader opera a conta: vê também a parte comercial — dinheiro,
   * crescimento da conta, Kelly, resultado por mês e risco de ruína.
   */
  function avancadasHtml(av, trader) {
    const ind = av.ind;
    if (ind.n < 2) return '';
    const lado = (l) => (l.n ? `${l.ganhas} de ${l.n} · ${pct(l.ganhas / l.n * 100)}` : '—');
    const quando = (x) => (x ? ` <small>${u.dataCurta(x.data)}</small>` : '');

    const resumo = `<div class="av-g${trader ? '' : ' dois'}">
      <div>
        ${linha('Operações', String(ind.n), 'Operações fechadas usadas em todos os cálculos desta secção.')}
        ${linha('Compras ganhas', lado(av.compras), 'Quantas das compras fecharam com resultado positivo.')}
        ${linha('Vendas ganhas', lado(av.vendas), 'Quantas das vendas fecharam com resultado positivo.')}
        ${linha('Melhor operação', u.R(av.melhor ? av.melhor.r : 0) + quando(av.melhor), 'O maior ganho em R e o dia em que aconteceu.', 'win')}
        ${linha('Pior operação', u.R(av.pior ? av.pior.r : 0) + quando(av.pior), 'A maior perda em R. Se passar de −1R, o stop não foi respeitado.', av.pior && av.pior.r < -1.1 ? 'loss' : '')}
        ${linha('Duração média', minutos(av.duracao.media), 'Quanto tempo uma operação fica aberta, em média.')}
      </div>
      <div>
        ${linha('Desvio padrão', n2(ind.desvio) + 'R', 'Quanto os resultados variam à volta da média. Quanto menor, mais previsível é o modelo e mais seguro é aumentar o risco.')}
        ${linha('Sharpe por operação', n2(av.sharpe), 'Expectativa a dividir pelo desvio padrão: o retorno por cada unidade de variação. Acima de 0,2 por operação já é um modelo de qualidade.', av.sharpe > 0.2 ? 'win' : av.sharpe < 0 ? 'loss' : '')}
        ${linha('Z-score', av.z ? `${n2(av.z.z)} <small>(${u.fmt(av.z.probabilidade, 1)}%)</small>` : '—', 'Teste de sequências. Negativo: os resultados vêm em séries (ganho atrás de ganho, perda atrás de perda). Positivo: alternam. Entre parênteses, a confiança de que isso não é acaso. Só conta acima de 95%.')}
        ${linha('Fator de recuperação', n2(av.fatorRecuperacao), 'Resultado total a dividir pelo drawdown máximo. Diz quantas vezes o modelo já recuperou o seu pior recuo. Acima de 3, recupera bem dos recuos.', av.fatorRecuperacao >= 3 ? 'win' : '')}
        ${trader ? linha('Kelly', av.kelly == null ? '—' : pct(av.kelly), 'A fração teórica da conta que maximiza o crescimento, com a tua taxa de acerto e o teu payoff. É um teto, nunca um alvo: os profissionais usam um quarto disto, ou menos.', av.kelly < 0 ? 'loss' : '') : ''}
        ${linha('Duração ganhas · perdidas', `${minutos(av.duracao.ganhas)} · ${minutos(av.duracao.perdidas)}`, 'Se as perdas duram muito mais do que os ganhos, estás a esperar que a perda volte.')}
      </div>
      ${trader ? `<div>
        ${linha('Risco médio', av.riscoMedio == null ? '—' : u.fmt(av.riscoMedio, 2) + '%', 'A percentagem da conta arriscada por operação, nas operações em que a registaste.')}
        ${linha('AHPR', av.ahpr == null ? '—' : u.fmt(av.ahpr, 2) + '%', 'Retorno médio por operação, em % da conta (média aritmética). Precisa do risco registado em cada operação.', corR(av.ahpr))}
        ${linha('GHPR', av.ghpr == null ? '—' : u.fmt(av.ghpr, 2) + '%', 'Retorno médio por operação com juro composto (média geométrica). É o que a conta cresce de facto; fica sempre abaixo do AHPR.', corR(av.ghpr))}
        ${av.usd ? `
          ${linha('Resultado em dinheiro', dinheiro(av.usd.total), `Soma do resultado em dinheiro das ${av.usd.n} operações que o têm.`, corR(av.usd.total))}
          ${linha('Expectativa em dinheiro', dinheiro(av.usd.expectativa), 'O que rende, em média, cada operação em dinheiro.', corR(av.usd.expectativa))}
          ${linha('Ganho · perda médios', `${dinheiro(av.usd.ganhoMedio)} · ${dinheiro(av.usd.perdaMedia)}`, 'Ganho médio e perda média em dinheiro.')}
        ` : linha('Resultado em dinheiro', '—', 'Regista o resultado em dinheiro no journal para ver estes números.')}
      </div>` : ''}
    </div>`;

    const ruina = av.ruina ? `
      <p class="small">Simulação de ${u.fmt(av.ruina.simulacoes, 0)} percursos de ${av.ruina.operacoes} operações, sorteados dos teus
        próprios resultados, com ${u.fmt(av.ruina.riscoPct, 2)}% de risco por operação${av.riscoMedio ? '' : ' (não registaste o risco: usámos 1%)'}.
        Cada linha é a probabilidade de, em algum momento, a conta estar essa percentagem abaixo do pico.</p>
      <div class="distr mt-4">${av.ruina.niveis.map((nv) => `
        <div class="distr-l ${nv.prob >= 10 ? 'neg' : ''}">
          <span class="distr-k">Perder ${nv.perda}%</span>
          <span class="distr-b"><i style="width:${Math.max(nv.prob, nv.prob ? 1 : 0).toFixed(1)}%"></i></span>
          <span class="distr-n num" style="min-width:52px">${u.fmt(nv.prob, nv.prob && nv.prob < 1 ? 1 : 0)}%</span>
        </div>`).join('')}</div>
      <p class="small mt-3">Numa conta financiada, o limite costuma estar entre 5% e 10%. Se a linha dos 10% passa de 5%,
        reduz o risco por operação antes de fazer a avaliação.</p>`
      : '<p class="small">Faltam operações: a simulação precisa de pelo menos 10 resultados.</p>';

    const abas = [
      ['resumo', 'Resumo', resumo],
      ['hora', 'Por hora', tabelaGrupos(av.porHora, 'Hora de entrada', 'A hora a que a operação foi aberta. Uma hora com R médio negativo e amostra grande é um corte fácil.')],
      ['dia', 'Por dia', tabelaGrupos(av.porDia, 'Dia da semana')],
      ['duracao', 'Duração', tabelaGrupos(av.duracao.faixas, 'Tempo em posição', 'Quanto tempo a operação ficou aberta. Compara com o plano do modelo: se as que duram mais rendem menos, define um tempo máximo.')],
      ['ativo', 'Ativos', tabelaGrupos(av.porAtivo, 'Ativo')]
    ];
    if (trader) {
      abas.splice(1, 0, ['mes', 'Por mês', porMesHtml(av.porMes)]);
      abas.push(['ruina', 'Risco de ruína', ruina]);
    }
    if (!abas.some(([k]) => k === abaAtual)) abaAtual = 'resumo';

    return `<section class="panel mt-4 abas-caixa">
      <div class="phead"><h3>${trader ? 'Estatísticas da conta' : 'Estatísticas avançadas'}</h3>
        <span class="tag ${trader ? 'b' : ''}">${trader ? 'Trader' : 'Estudante'}</span>
        <span class="meta">${ind.n} operações${trader ? '' : ' · em R'}</span></div>
      <div class="abas" role="tablist">
        ${abas.map(([k, nome]) => `<button type="button" role="tab" data-aba="${k}"
          class="${k === abaAtual ? 'on' : ''}" aria-selected="${k === abaAtual}">${nome}</button>`).join('')}
      </div>
      <div class="pbody">
        ${abas.map(([k, , corpo]) => `<div data-painel="${k}" role="tabpanel" ${k === abaAtual ? '' : 'hidden'}>${corpo}</div>`).join('')}
      </div>
    </section>`;
  }

  function cartao(d) {
    const t = TOM[d.tom];
    return `<article class="find ${t.classe}">
      <div class="ft"><span class="dot"></span>${u.esc(d.titulo)}
        <span class="tag ${t.tag} push">${t.rotulo}</span></div>
      <p>${u.esc(d.texto)}</p>
      <div class="sug"><span class="eyebrow">O que fazer</span><p>${u.esc(d.sugestao)}</p></div>
      <div class="am">${d.daConta ? 'Comparação com a conta · ' : ''}Baseado em ${d.amostra} operações</div>
    </article>`;
  }

  KA.views.analise = {
    titulo: 'Análise',
    sub: () => 'O que os teus próprios registos dizem sobre a tua execução.',

    render() {
      const conc = KA.conta.conciliacao();
      const comConta = !!conc && fonte === 'conta';
      if (contaFiltro && contaFiltro !== '-' && !KA.contasTrading.porId(contaFiltro)) contaFiltro = '';
      const lista = KA.contasTrading.filtrar(comConta ? KA.conta.paraAnalise() : st.fechadas(), contaFiltro);
      const contas = KA.contasTrading.lista();
      const seletorContas = contas.length ? `<div class="filters mb-3" role="group" aria-label="Conta a analisar">
          <span class="small">Conta</span>
          ${[['', 'Todas'], ...contas.map((c) => [c.id, c.nome]), ['-', 'Sem conta']].map(([id, nome]) =>
            `<button class="chip ${contaFiltro === id ? 'on' : ''}" data-conta-filtro="${u.esc(id)}">${u.esc(nome)}</button>`).join('')}
        </div>` : '';
      const achadosConta = conc ? KA.conciliar.achados(conc).map((x) => Object.assign(x, { daConta: true })) : [];
      const a = KA.insights.analisar(lista, achadosConta);
      const n = a.nota;

      if (!st.db.trades.length) {
        return ui.vazio({
          titulo: 'Ainda não há o que analisar',
          texto: 'A análise nasce das operações que registas. Documenta algumas entradas e volta aqui.',
          acao: `<button class="btn pri" data-ir="journal">Ir para o journal</button>`
        });
      }

      const cabecalho = `
        <section class="verdict">
          <div class="grade g-${n.letra.toLowerCase()}">${n.letra}</div>
          <div class="vtxt">
            <div class="eyebrow">Nota de processo · ${n.valor} em 100</div>
            <p>Esta nota mede <b>como operas</b>, não quanto ganhas. ${st.eTrader(st.db) ? 'Um trader' : 'Um estudante'} pode ter um mês positivo
            com processo mau, e costuma devolver esse ganho no mês seguinte.</p>
            <div class="parts">
              ${n.partes.map((p) => `
                <div class="part">
                  <div class="row"><span class="small">${u.esc(p.nome)}</span>
                    <span class="num small push">${u.fmt(p.valor, 0)}%</span></div>
                  <span class="bar"><i style="width:${u.clamp(p.valor, 0, 100).toFixed(1)}%"></i></span>
                </div>`).join('')}
            </div>
          </div>
        </section>`;

      const ind = a.indicadores;
      const f2 = (v) => (v == null || !isFinite(v) ? '—' : u.fmt(v, 2));
      const indicadores = `
        <section class="panel mt-4">
          <div class="phead"><h3>Indicadores de desempenho</h3>
            <span class="meta">${ind.n} operações fechadas · em R</span></div>
          <div class="pbody">
            <div class="stats ind">
              ${[
                { rotulo: 'Expectativa', valor: u.R(ind.expectativa), cor: ind.expectativa >= 0 ? 'win' : 'loss',
                  dica: 'Quanto rende, em média, cada operação, em múltiplos do risco. É o número que diz se o teu modelo ganha dinheiro a longo prazo.' },
                { rotulo: 'Fator de lucro', valor: f2(ind.fatorLucro),
                  cor: ind.fatorLucro == null ? '' : ind.fatorLucro >= 1.5 ? 'win' : ind.fatorLucro < 1 ? 'loss' : '',
                  dica: 'Tudo o que ganhaste a dividir por tudo o que perdeste. Abaixo de 1 perde dinheiro; acima de 1,5 é sólido.' },
                { rotulo: 'Taxa de acerto', valor: `${u.fmt(ind.winRate, 0)}%`,
                  cor: ind.breakEven != null && ind.winRate < ind.breakEven ? 'loss' : '',
                  dica: `Percentagem de operações com resultado positivo.${ind.breakEven != null ? ` Com o teu payoff, empatas a ${u.fmt(ind.breakEven, 0)}%, que é o mínimo de que precisas.` : ''}` },
                { rotulo: 'Payoff', valor: ind.payoff == null ? '—' : `${f2(ind.payoff)} : 1`,
                  dica: 'Ganho médio a dividir pela perda média. Um payoff alto permite ganhar dinheiro mesmo a acertar menos de metade das vezes.' },
                { rotulo: 'Drawdown máximo', valor: `−${u.fmt(ind.maxDD, 1)}R`, cor: ind.maxDD >= 6 ? 'loss' : '',
                  dica: 'O maior recuo da curva desde um pico até ao fundo seguinte. Diz quanto tens de aguentar sem mudar de modelo.' },
                { rotulo: 'Drawdown atual', valor: ind.ddAtual > 0.005 ? `−${u.fmt(ind.ddAtual, 1)}R` : 'No pico',
                  cor: ind.ddAtual >= 3 ? 'loss' : ind.ddAtual > 0.005 ? '' : 'win',
                  dica: 'Quanto estás abaixo do último pico da curva neste momento.' },
                { rotulo: 'SQN', valor: ind.sqn == null ? '—' : `${f2(ind.sqn)} <small>${u.esc(KA.insights.leituraSqn(ind.sqn))}</small>`,
                  cor: ind.sqn != null && ind.sqn >= 2 ? 'win' : ind.sqn != null && ind.sqn < 0 ? 'loss' : '',
                  dica: 'System Quality Number: a expectativa a dividir pela variação dos resultados, ajustada à amostra. Abaixo de 1,6 a vantagem ainda se confunde com o acaso; acima de 2 é consistente.' },
                { rotulo: 'Pior sequência', valor: `${ind.maxSeqPerdas} <small>perdas</small>`, cor: ind.maxSeqPerdas >= 5 ? 'loss' : '',
                  dica: `A maior série de perdas seguidas. A melhor série de ganhos foi de ${ind.maxSeqGanhos}. Serve para decidir, com a cabeça fria, quando parar o dia.` },
                { rotulo: 'Perdas acima de 1R', valor: String(ind.alemDoStop), cor: ind.alemDoStop ? 'loss' : 'win',
                  dica: 'Operações que perderam mais do que o risco planeado, por stop afastado ou ausente. O número certo é zero.' },
                { rotulo: 'Maior ganho · perda', valor: `${u.R(ind.maiorGanho)} <small>·</small> ${u.R(ind.maiorPerda)}`,
                  dica: 'Os extremos da amostra. Se um único ganho explica a maior parte do resultado, o modelo depende de sorte.' }
              ].map(ui.stat).join('')}
            </div>
          </div>
        </section>

        <div class="grid g-main mt-4">
          ${ui.panel({
            titulo: 'Curva em R, operação a operação',
            meta: `${u.R(ind.rTotal)} no total`,
            corpo: ind.n >= 2 ? KA.charts.area(
              (() => { let acc = 0; return ind.serie.map((r, i) => ({ rotulo: '#' + (i + 1), valor: (acc += r) })); })(),
              { legenda: 'R acumulado por operação', formato: (v) => u.fmt(v, 0) + 'R',
                cor: ind.rTotal >= 0 ? null : KA.charts.cor('--loss') })
              + `<p class="small mt-3">Cada ponto é uma operação fechada, pela ordem em que aconteceu. Os recuos
                 da curva são o drawdown. A profundidade deles diz mais sobre o risco do que o número final.</p>`
              : '<p class="small">Faltam operações para desenhar a curva.</p>'
          })}
          ${ui.panel({
            titulo: 'Distribuição dos resultados',
            corpo: (() => {
              const max = Math.max(1, ...ind.faixas.map((f) => f.n));
              return `<div class="distr">${ind.faixas.map((f) => `
                <div class="distr-l${f.negativa ? ' neg' : ''}">
                  <span class="distr-k">${f.nome}</span>
                  <span class="distr-b"><i style="width:${(f.n / max * 100).toFixed(1)}%"></i></span>
                  <span class="distr-n num">${f.n}</span>
                </div>`).join('')}</div>
                <p class="small mt-3">Num modelo saudável, as perdas ficam juntas perto de −1R e os ganhos espalham-se para a
                direita. Barras abaixo de −1R são stops que não foram respeitados.</p>`;
            })()
          })}
        </div>`;

      const plano = `
        <ol class="plano">
          ${a.plano.map((p) => `<li><b>${u.esc(p.titulo)}</b><span>${u.esc(p.acao)}</span></li>`).join('')}
        </ol>`;

      const aviso = a.suficiente ? '' : `
        <div class="nota-amostra">
          Tens ${a.amostraTotal} operações registadas. Abaixo de 12, os padrões que aparecem aqui
          podem ser apenas acaso. Lê-os como hipóteses para testar em backtesting.
        </div>`;

      return `
        ${seletorContas}
        ${cabecalho}
        ${aviso}
        ${indicadores}
        ${KA.contaUi.analiseHtml(conc, comConta ? 'conta' : 'journal')}
        ${avancadasHtml(KA.insights.avancadas(lista), st.eTrader(st.db))}
        <div class="grid g-main mt-4">
          <div>
            <div class="eyebrow mb-3">Descobertas · ${a.descobertas.length}</div>
            <div class="finds">${a.descobertas.map(cartao).join('')
              || '<p class="small">Ainda não há amostra suficiente em nenhum recorte. Continua a registar.</p>'}</div>
          </div>
          <div>
            ${ui.panel({ titulo: 'Plano para esta semana', corpo: plano })}
            <div class="mt-4">${ui.panel({
              titulo: 'Como isto é calculado',
              corpo: `<p class="small">Cada descoberta compara grupos das tuas operações e só aparece quando
                existe amostra mínima nos dois lados. Nenhuma conclusão vem de fora: tudo sai do que registaste
                no journal: modelo, janela, checklist, estado à entrada e resultado.</p>
                <p class="small mt-3">Quanto mais completo for o registo, mais o terminal consegue ver.
                Operações sem modelo ou sem checklist ficam de fora de metade das regras.</p>`
            })}</div>
          </div>
        </div>`;
    },

    montar(el) {
      KA.contaUi.talvezAtualizar();
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ir]');
        if (b) KA.app.ir(b.dataset.ir);
        const cf = e.target.closest('[data-conta-filtro]');
        if (cf) { contaFiltro = cf.dataset.contaFiltro; KA.app.render(true); return; }
        const f = e.target.closest('[data-fonte]');
        if (f && f.dataset.fonte !== fonte) { fonte = f.dataset.fonte; KA.app.render(true); return; }
        // Separadores das estatísticas avançadas: troca sem redesenhar a vista.
        const aba = e.target.closest('[data-aba]');
        if (aba) {
          abaAtual = aba.dataset.aba;
          const caixa = aba.closest('.abas-caixa');
          caixa.querySelectorAll('[data-aba]').forEach((x) => {
            const on = x === aba;
            x.classList.toggle('on', on);
            x.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          caixa.querySelectorAll('[data-painel]').forEach((p) => {
            const abre = p.dataset.painel === abaAtual;
            if (abre && p.hidden) { p.hidden = false; KA.movimento.trocar(p); } else p.hidden = !abre;
          });
        }
      });
    }
  };
})(window.KA = window.KA || {});
