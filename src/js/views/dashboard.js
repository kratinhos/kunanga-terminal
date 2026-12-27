/* ==========================================================================
   VISTA — DASHBOARD
   O ecrã de abertura: ritmo, indicadores, evolução e registo do dia.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  /* Mês visível no calendário: 0 = atual, -1 = anterior. */
  let deslocMes = 0;
  /* Notícias: só as de impacto forte, ou também as médias. */
  let soFortes = false;

  /** O calendário da semana, por dia, com o que já passou apagado. */
  function pintarNoticias(el) {
    const corpo = el.querySelector('[data-nt-corpo]'), prox = el.querySelector('[data-nt-prox]');
    if (!corpo) return;
    KA.noticias.carregar().then((x) => {
      if (!corpo.isConnected) return;
      if (!x) { corpo.innerHTML = '<p class="small">O calendário não está disponível agora. Tenta mais tarde.</p>'; return; }
      const s = KA.noticias.porDia(x.semana, new Date(), soFortes ? 'High' : null);
      if (prox) prox.innerHTML = s.proximo ? `Próxima forte: <b>${u.esc(s.proximo.moeda)} ${u.esc(s.proximo.titulo)}</b>, ${u.dataCurta(s.dias.find((d) => d.eventos.includes(s.proximo)).data)} às ${s.proximo.hora}` : '';
      if (!s.total) { corpo.innerHTML = '<p class="small">Sem notícias destas para o resto da semana.</p>'; return; }
      const hoje = u.hoje();
      corpo.innerHTML = `<div class="nt-dias">${s.dias.map((d) => `<div class="nt-dia${d.data === hoje ? ' hoje' : ''}${d.data < hoje ? ' foi' : ''}">
          <h4>${d.data === hoje ? 'Hoje' : u.esc(u.dataLonga(d.data).replace(/ de \d{4}$/, ''))}</h4>
          <ul>${d.eventos.map((e) => `<li class="${e.passou ? 'passou' : ''}${e.proximo ? ' proximo' : ''}">
            <span class="nt-hora num">${e.hora}</span>
            <i class="nt-imp ${e.impacto === 'High' ? 'forte' : 'media'}" title="Impacto ${e.impacto === 'High' ? 'forte' : 'médio'}"></i>
            <span class="nt-moeda">${u.esc(e.moeda)}</span>
            <span class="nt-tit">${u.esc(e.titulo)}</span>
            <span class="nt-num small">${e.previsao ? `prev. ${u.esc(e.previsao)}` : ''}${e.previsao && e.anterior ? ' · ' : ''}${e.anterior ? `ant. ${u.esc(e.anterior)}` : ''}</span>
          </li>`).join('')}</ul></div>`).join('')}</div>
        <p class="small mt-3">Horas deste aparelho. Fonte: calendário da Forex Factory.</p>`;
    });
  }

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

  /** O que os últimos 30 dias dizem, e se é mais ou menos do que antes deles. */
  function trinta(rec, valor, formato, passo, unidade) {
    const { dentro, antes } = rec, v = valor(dentro), a = valor(antes);
    if (dentro.n < 3 || v == null) return `<p class="ab-30">30 dias: ${dentro.n ? u.plural(dentro.n, 'operação', 'operações') : 'sem operações'}</p>`;
    if (antes.n < 3 || a == null) return `<p class="ab-30">30 dias: <b>${formato(v)}</b></p>`;
    const d = v - a, igual = Math.abs(d) < passo;
    return `<p class="ab-30">30 dias: <b>${formato(v)}</b>
      <span class="${igual ? '' : d > 0 ? 'win' : 'loss'}" title="Comparado com as operações anteriores">${igual ? 'igual a antes'
        : `${d > 0 ? '↑' : '↓'} ${u.fmt(Math.abs(d), unidade ? 0 : 2)}${unidade || ''}`}</span></p>`;
  }

  /** O topo do painel: o resultado em grande e os três números que o explicam. */
  function abertura(res, nv) {
    if (!res.n) return comecar();
    const rec = KA.insights.recente(res.lista), T = rec.total;
    const maior = Math.max(T.ganho, T.perda) || 1, C = 2 * Math.PI * 30, acerto = Math.round(T.acerto);
    const temColunas = KA.colunas.existe(), temAnalise = KA.app.menu().some((x) => x.id === 'analise');
    const vezes = (v) => (v == null ? '—' : u.fmt(v, 2));
    return `<section class="abertura">
      <p class="ab-rot">Resultado acumulado${ui.info('Soma de todas as operações em múltiplos de risco (R). 1R é o que arriscas por operação. Pensar em R, e não em kwanzas, mantém a cabeça no processo.'
        + (res.fonte === 'conta' ? ' Com a conta ligada, usa os números que a conta confirmou, os mesmos da Análise e das Contas.' : ''))}</p>
      <div class="ab-num ${res.rTotal >= 0 ? 'win' : 'loss'}" data-conta data-priv>${u.R(res.rTotal)}</div>
      <p class="ab-sub"><b class="win">${T.ganhos}</b> com ganho · <b class="loss">${T.perdas}</b> com perda${res.fonte === 'conta' ? ' · pela conta' : ''} · nível ${u.esc(nv.nome)}${temColunas
        ? ` · <button class="lig" data-plano>${KA.dia.temPlano(KA.dia.de()) ? 'Ver o plano de hoje' : 'Escrever o plano de hoje'}</button>` : ''}</p>
    </section>
    <div class="ab-barra"><h3>Desempenho</h3>${temAnalise ? '<button class="lig" data-ir="analise">Análise completa</button>' : ''}
      <button class="lig" data-acao="cartao">Partilhar resultado</button>
      <button class="btn sm ghost push" data-oculto data-oculto-rot>${KA.colunas.rotuloOculto()}</button></div>
    <div class="ab-tres">
      <article class="ab-cartao"><h3>Ganho por perda${ui.info('Quantas vezes o ganho médio é maior do que a perda média. O fator de lucro divide tudo o que ganhaste por tudo o que perdeste: acima de 1, o conjunto dá lucro.')}</h3>
        <div class="ab-linha"><div><div class="val" data-conta>${vezes(T.rr)}</div><p>ganho médio a dividir pela perda média</p></div></div>
        <div class="ab-pe"><span>Fator de lucro <b>${vezes(T.fator)}</b></span>${trinta(rec, (x) => x.rr, (v) => u.fmt(v, 2), .01)}</div></article>
      <article class="ab-cartao"><h3>Taxa de acerto${ui.info('Percentagem de operações fechadas com resultado positivo. Sozinha não diz se ganhas: lê-a com o ganho e a perda médios.')}</h3>
        <div class="ab-linha"><svg class="ab-anel" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="30" fill="none" stroke="var(--panel-3)" stroke-width="8"/>
            <circle cx="38" cy="38" r="30" fill="none" stroke="var(--brand-lt)" stroke-width="8" stroke-linecap="round"
              stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - acerto / 100)).toFixed(1)}" transform="rotate(-90 38 38)"/></svg>
          <div><div class="val" data-conta>${acerto}%</div><p>${T.ganhos} de ${res.n} com ganho</p></div></div>
        <div class="ab-pe"><span>${u.plural(res.n, 'operação', 'operações')}</span>${trinta(rec, (x) => x.acerto, (v) => Math.round(v) + '%', .5, ' pontos')}</div></article>
      <article class="ab-cartao"><h3>Ganho e perda médios${ui.info('Quanto ganhas, em média, quando ganhas, e quanto perdes quando perdes. Perdas acima de 1R querem dizer que o stop não foi respeitado.')}</h3>
        <div class="ab-barras">
          <div><span class="bar win"><i style="width:${(T.ganho / maior * 100).toFixed(1)}%"></i></span><b data-priv>${u.R(T.ganho)}</b></div>
          <div><span class="bar loss"><i style="width:${(T.perda / maior * 100).toFixed(1)}%"></i></span><b data-priv>${u.R(-T.perda)}</b></div></div>
        <div class="ab-pe"><span><b data-priv>${u.R(res.expectativa)}</b> por operação</span></div></article>
    </div>
    ${indicadores(res)}`;
  }

  /** Os indicadores de quem avalia um modelo, numa fila. Os mesmos da Análise. */
  function indicadores(res) {
    const av = KA.insights.avancadas(res.lista), ind = av.ind;
    if (ind.n < 2) return '';
    const n2 = (v) => (v == null || !isFinite(v) ? '—' : u.fmt(v, 2));
    const tom = (v, bom, mau) => (v == null ? '' : v >= bom ? 'win' : v < mau ? 'loss' : '');
    const cel = (rotulo, valor, dica, cor) => `<div class="ab-ind-c"><span>${rotulo}${ui.info(dica)}</span><b class="${cor || ''}" data-priv>${valor}</b></div>`;
    return `<section class="ab-ind mt-4" aria-label="Indicadores">
      ${cel('Expectativa', u.R(ind.expectativa), 'O que rende, em média, cada operação fechada, em R.', tom(ind.expectativa, 0.0001, 0))}
      ${cel('Fator de lucro', n2(ind.fatorLucro), 'Tudo o que ganhaste a dividir por tudo o que perdeste. Acima de 1 o conjunto dá lucro; acima de 1,5 é sólido.', tom(ind.fatorLucro, 1.5, 1))}
      ${cel('Desvio padrão', n2(ind.desvio) + 'R', 'Quanto os resultados variam à volta da média. Quanto menor, mais previsível é o modelo.')}
      ${cel('Sharpe', n2(av.sharpe), 'Expectativa a dividir pelo desvio padrão, por operação. Acima de 0,2 já é um modelo de qualidade.', tom(av.sharpe, 0.2, 0))}
      ${cel('Sortino', n2(av.sortino), 'Como o Sharpe, mas só conta a variação das perdas. Os ganhos grandes não puxam o número para baixo.', tom(av.sortino, 0.3, 0))}
      ${cel('Z-score', av.z ? n2(av.z.z) : '—', 'Teste de sequências. Negativo: ganhos e perdas vêm em séries. Positivo: alternam. Só tem peso com confiança acima de 95%' + (av.z ? `; aqui é ${u.fmt(av.z.probabilidade, 1)}%.` : '.'))}
      ${cel('SQN', n2(ind.sqn), 'System Quality Number: a expectativa a dividir pela variação, ajustada ao número de operações. Abaixo de 1,6 a vantagem ainda se confunde com o acaso; acima de 2 é consistente.', tom(ind.sqn, 2, 1.6))}
      ${cel('Drawdown máximo', ind.maxDD ? '−' + u.fmt(ind.maxDD, 2) + 'R' : '0R', 'O maior recuo da curva, do pico ao fundo seguinte, em R.', ind.maxDD >= 6 ? 'loss' : '')}
      ${cel('Fator de recuperação', n2(av.fatorRecuperacao), 'Resultado total a dividir pelo drawdown máximo. Acima de 3, o modelo recupera bem dos recuos.', tom(av.fatorRecuperacao, 3, 0))}
    </section>`;
  }

  /** O setup que mais rende e o hábito que mais custa, lado a lado. */
  function habitos(res) {
    if (!res.n) return '';
    const h = KA.habitos;
    const s = h.melhorSetup(res.lista);
    const c = h.habitoCaro(res.lista, KA.acesso.checklist(st.db), KA.EMOCOES);
    const total = u.soma(res.lista.filter((t) => !t.aberta), (t) => t.r || 0);
    const valor = (x, cls) => `<div class="ab-hab-val ${cls}" data-priv>${u.R(x.r)}${x.usd != null ? `<span>${u.usd(x.usd)}</span>` : ''}</div>`;
    const ROT = { checklist: 'Critério da checklist por cumprir', plano: 'Plano', emocao: 'Emoção à entrada' };
    return `<div class="ab-dois mt-4">
      <article class="ab-cartao ab-hab bom"><h3><i class="ab-hab-ic">${u.icon('trofeu', 15)}</i>O teu melhor setup${ui.info(`O modelo com mais R somado, entre os que têm pelo menos ${h.MIN_SETUP} operações fechadas.`)}</h3>
        ${s ? `<div><p class="ab-hab-rot">Modelo</p><p class="ab-hab-nome">${u.esc(s.nome)}</p></div>${valor(s, 'win')}
        <div class="ab-pe"><span>${u.plural(s.n, 'operação', 'operações')} · <b>${Math.round(s.acerto)}%</b> de acerto</span><button class="lig" data-ir="modelos">Ver os modelos</button></div>`
          : `<p class="ab-hab-nome">Ainda nenhum à frente</p><p class="ab-hab-vazio">Aparece quando um modelo tiver ${h.MIN_SETUP} operações fechadas e estiver no positivo.</p>`}</article>
      <article class="ab-cartao ab-hab mau"><h3><i class="ab-hab-ic">${u.icon('flame', 15)}</i>O hábito que mais custa${ui.info(`Entre o que marcas em cada operação (a checklist, o plano e a emoção à entrada), o grupo com o pior resultado somado, com pelo menos ${h.MIN_HABITO} operações.`)}</h3>
        ${c ? `<div><p class="ab-hab-rot">${ROT[c.tipo]}</p><p class="ab-hab-nome">${u.esc(c.nome)}</p></div>${valor(c, 'loss')}
        <div class="ab-pe"><span>${u.plural(c.n, 'operação', 'operações')} · sem elas estarias em <b data-priv>${u.R(total - c.r)}</b></span></div>`
          : `<p class="ab-hab-nome">Nenhum no negativo</p><p class="ab-hab-vazio">Quando o mesmo erro se repetir em ${h.MIN_HABITO} operações e custar dinheiro, aparece aqui quanto custou.</p>`}</article>
    </div>`;
  }

  /** A curva, a semana e a nota, lado a lado. */
  function resumo(m, res) {
    if (!res.n) return '';
    const sem = semanas(10, res.lista);
    // A curva parte do que já estava acumulado antes destas semanas,
    // para acabar exatamente no total do topo (e não num número mais pequeno).
    const naJanela = u.soma(sem, (x) => x.r);
    let acc = res.rTotal - naJanela;
    const curva = sem.map((x) => { acc += x.r; return { rotulo: x.rotulo, valor: acc }; });

    const hoje = new Date(), seg = (hoje.getDay() + 6) % 7;
    const dias = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((rotulo, i) => {
      const data = u.diasAtras(seg - i), ops = res.lista.filter((t) => t.data === data), valor = u.soma(ops, (t) => t.r || 0);
      return { rotulo, valor: Math.round(valor * 100) / 100, ops, hoje: i === seg,
        texto: `${u.dataCurta(data)}: ${ops.length ? `${u.R(valor)} em ${u.plural(ops.length, 'operação', 'operações')}` : i > seg ? 'ainda não chegou' : 'sem operações'}` };
    });
    const daSemana = dias.flatMap((d) => d.ops), ganhas = daSemana.filter((t) => (t.r || 0) > 0).length;
    const pratica = Array.from({ length: 14 }, (_, i) => st.atividade(u.diasAtras(13 - i)).ativo);

    /* Três blocos lado a lado só onde cabem (a mesma conta do css/moldura.css). */
    const vista = u.$('#view'), folga = vista ? parseFloat(getComputedStyle(vista).paddingLeft) * 2 : 0;
    const espaco = (vista && vista.clientWidth || 728) - folga;
    const largura = Math.round(espaco > 780 ? (espaco - 56) * 1.3 / 3.3 : espaco);

    const s = KA.score.calcular(res.lista);
    const medidos = s.partes.filter((p) => p.valor != null);
    return `<div class="ab-fila mt-4">
      <section class="ab-bloco ab-curva"><div class="ab-cab"><h3>Evolução</h3><span><b data-priv class="${naJanela >= 0 ? 'win' : 'loss'}">${u.R(naJanela)}</b> em ${sem.length} semanas</span></div>
        ${KA.charts.area(curva, { altura: 230, largura, privado: true, legenda: 'R acumulado por semana', formato: (v) => u.fmt(v, 0) + 'R',
          cor: res.rTotal >= 0 ? null : getComputedStyle(document.documentElement).getPropertyValue('--loss').trim() })}</section>
      <section class="ab-bloco"><div class="ab-cab"><h3>Esta semana</h3><span>${daSemana.length ? `${u.plural(daSemana.length, 'operação', 'operações')} · ${Math.round(ganhas / daSemana.length * 100)}% de acerto` : 'sem operações ainda'}</span></div>
        ${KA.charts.colunas(dias, 'Resultado por dia desta semana, em R')}
        <div class="ab-pratica"><span><b>${m.streakEstudo}</b> ${m.streakEstudo === 1 ? 'dia seguido' : 'dias seguidos'} de prática</span>
          <div class="ab-dias" aria-hidden="true">${pratica.map((d, i) => `<i class="${d ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</div></div></section>
      <section class="ab-bloco ab-score"><div class="ab-cab"><h3>Nota Kunanga${ui.info('Junta cinco eixos com o mesmo peso: acerto (65% dá 100), fator de lucro (2,5 dá 100), R médio por operação (+0,75R dá 100), consistência (dias no positivo entre os dias em que operaste) e disciplina (checklist e plano). Um eixo sem dados fica de fora.')}</h3>
          <span>${s.valor == null ? `faltam ${u.plural(s.falta, 'operação', 'operações')}` : `<b>${s.valor}</b> de 100 · ${s.letra}`}</span></div>
        ${KA.charts.radar(medidos.map((p) => ({ rotulo: p.nome === 'Fator de lucro' ? 'Fator' : p.nome, valor: p.valor, dica: p.leitura })), 'Nota Kunanga')}
        <p class="ab-fraco">${s.fraco ? `Ponto mais fraco: <b>${u.esc(s.fraco.nome.toLowerCase())}</b>, ${s.fraco.valor}. ${u.esc(s.fraco.leitura)}.`
          : `A nota aparece com ${KA.score.MINIMO} operações fechadas.`}</p></section>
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

      ${KA.materialUi.painel()}
      ${KA.resumoMes.faixa()}
      ${abertura(res, nv)}
      ${resumo(m, res)}
      ${habitos(res)}
      <p class="ab-msg">${u.esc(mensagem(m))}</p>

      <section class="panel mt-4 noticias" id="noticias">
        <div class="phead"><h3>Notícias da semana</h3>
          <span class="nt-prox small" data-nt-prox></span>
          <div class="seg push" role="group" aria-label="Que notícias mostrar">
            <button class="${soFortes ? '' : 'on'}" data-acao="nt:todas">Fortes e médias</button>
            <button class="${soFortes ? 'on' : ''}" data-acao="nt:fortes">Só fortes</button></div></div>
        <div class="pbody" data-nt-corpo><p class="small">A carregar o calendário…</p></div>
      </section>

      ${notifs.length ? `<section class="panel mt-4">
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

        return `<section class="panel mt-4">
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


      <div class="kpis k3 mt-4">${kpis}</div>

      <div class="grid g-main mt-4">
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
              ${KA.resumoMes.botao(`${ano}-${String(mes + 1).padStart(2, '0')}`)}
              <span class="ribbon-scale cal-escala push">menos
                <i class="n0"></i><i class="n1"></i><i class="n2"></i><i class="n3"></i> mais</span>
            </div>`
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
      </div>

      <section class="panel mt-4">
        <div class="phead"><h3>Trader Diagnostics</h3><span class="tag b">15 perguntas</span></div>
        <div class="pbody row">
          <p class="small">Avalia a tua técnica, gestão de risco, psicologia e processo. Recebes a nota de cada pilar,
            a dificuldade que mais pesa nos teus resultados e um plano de quatro semanas.</p>
          <a class="btn sm pri push" href="https://www.kunangacourse.com/diagnostico" target="_blank" rel="noopener">Fazer o diagnóstico</a>
        </div>
      </section>`;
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
    montar(el) { pintarNoticias(el); },

    acao(nome) {
      if (nome === 'cartao') return KA.cartao.abrir(st.resultado().lista);
      if (nome === 'nt:todas' || nome === 'nt:fortes') {
        soFortes = nome === 'nt:fortes';
        const el = u.$('#noticias');
        if (el) {
          u.$$('.seg button', el).forEach((b) => b.classList.toggle('on', b.dataset.acao === nome));
          pintarNoticias(el);
        }
        return;
      }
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
