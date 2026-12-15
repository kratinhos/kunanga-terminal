/* ==========================================================================
   VISTA: CALENDÁRIO. O resultado das contas ligadas, dia a dia.

   É o quarto separador do journal. As contas vivem em core/calendario.js; os
   dados são as posições fechadas que o robô da conta manda (KA.conta.ops()).
     data-cp-dia="AAAA-MM-DD"   abre o detalhe desse dia
     data-cp-mes="AAAA-MM"      mostra esse mês
     data-acao="mes:-1|1|0"     o mês anterior, o seguinte ou o atual
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state, cal = KA.calendario;
  const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const UNIDADES = { lotes: ['lote', 'lotes'], contratos: ['contrato', 'contratos'], volume: ['de volume', 'de volume'] };

  /* O que a página guarda entre desenhos. */
  let ano = null, mes = null;
  const filtro = { conta: '', mesa: '', tipo: '', moeda: '' };
  const historico = {};        // 'aluno|ano' → posições que vieram da base para esse ano
  const aPedir = new Set();
  let ultimaAtualizacao = 0;

  const cor = (v) => (v > 0 ? 'win' : v < 0 ? 'loss' : '');

  /** Um valor em dinheiro na moeda das contas: com sinal, e com cêntimos abaixo de 100. */
  function dinheiro(n, moeda, sinal) {
    const v = Math.abs(n || 0), casas = v < 100 && v !== Math.round(v) ? 2 : 0;
    const txt = u.fmt(v, casas), s = n < 0 ? '−' : sinal && n > 0 ? '+' : '';
    switch (moeda) {
      case 'USD': return `${s}$${txt}`;
      case 'GBP': return `${s}£${txt}`;
      case 'BRL': return `${s}R$ ${txt}`;
      case 'EUR': return `${s}${txt} €`;
      case 'AOA': return `${s}${txt} Kz`;
      default: return `${s}${txt} ${moeda || ''}`.trim();
    }
  }
  /* Abaixo de 0,1% mostra-se mais uma casa: numa conta de 100 000, 3 de lucro não é "0,00%". */
  const pct = (p) => (p == null ? '' : `${p > 0 ? '+' : p < 0 ? '−' : ''}${u.fmt(Math.abs(p), p && Math.abs(p) < .1 ? 3 : 2)}%`);
  const volume = (vol) => Object.keys(vol).map((k) => `${u.fmt(vol[k], vol[k] % 1 ? 2 : 0)} ${UNIDADES[k][vol[k] === 1 ? 0 : 1]}`).join(' · ');
  const maiuscula = (s) => s.replace(/^./, (c) => c.toUpperCase());
  const nomeMes = (a, m) => `${MESES[m]} de ${a}`;
  const diaLongo = (iso) => {
    const d = new Date(iso + 'T12:00:00');
    return `${['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'][d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
  };
  /** A hora do fecho no relógio em que se conta o dia. */
  function hora(fecho, fuso) {
    const d = new Date(fecho);
    if (fuso === 'ny') return new Intl.DateTimeFormat('pt-PT', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' }).format(d);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  /* --- Os dados ---------------------------------------------------------------- */
  const alunoId = () => (KA.conta && KA.conta.alunoId()) || '';

  /** As posições: as deste aparelho e as que vieram da base para anos mais antigos. */
  function posicoes() {
    const locais = KA.conta ? KA.conta.ops() : [];
    const extra = Object.keys(historico).filter((k) => k.startsWith(alunoId() + '|')).flatMap((k) => historico[k]);
    return cal.unicas(extra.concat(locais));
  }

  /**
   * Um ano mais antigo do que as posições guardadas neste aparelho vem da base,
   * quando a ligação sabe ir buscar um intervalo. Uma vez por ano e por aluno.
   */
  function pedirAno(a, locais) {
    if (!KA.conta || typeof KA.conta.opsEntre !== 'function' || st.eDemo()) return false;
    const chave = `${alunoId()}|${a}`;
    if (historico[chave] || aPedir.has(chave)) return aPedir.has(chave);
    /* Só faz falta quando o ano começa antes da posição mais antiga que este aparelho tem. */
    const maisAntiga = locais.reduce((m, o) => (o.fecho < m ? o.fecho : m), '9999');
    if (locais.length && `${a}-01-01` < maisAntiga.slice(0, 10)) {
      aPedir.add(chave);
      Promise.resolve(KA.conta.opsEntre(`${a}-01-01T00:00:00Z`, `${a + 1}-01-01T00:00:00Z`))
        .then((l) => { historico[chave] = Array.isArray(l) ? l : []; })
        .catch(() => { historico[chave] = []; u.toast('Não consegui trazer o histórico desse ano. Tenta de novo daqui a pouco.'); })
        .finally(() => { aPedir.delete(chave); if (KA.app.atual === 'calendario') KA.app.render(true); });
      return true;
    }
    return false;
  }

  /** Vai buscar as posições novas ao entrar, no máximo uma vez por minuto. */
  function atualizar() {
    if (st.eDemo() || !KA.nuvem || !KA.nuvem.ativa() || !KA.conta || Date.now() - ultimaAtualizacao < 60e3) return;
    ultimaAtualizacao = Date.now();
    KA.conta.atualizar().then(() => { if (KA.app.atual === 'calendario') KA.app.render(true); }).catch(() => {});
  }

  /** Tudo o que a página precisa, já filtrado e somado. */
  function dados() {
    const todas = posicoes(), fuso = cal.fuso();
    const moedaPadrao = (KA.aparencia && KA.aparencia.atual && KA.aparencia.atual.moeda) || 'USD';
    const info = cal.contas(todas, st.db, moedaPadrao);
    const opc = cal.opcoes(info);
    ['conta', 'mesa', 'tipo'].forEach((k) => {
      const validos = k === 'conta' ? opc.contas.map((c) => c[0]) : opc[k === 'mesa' ? 'mesas' : 'tipos'];
      if (filtro[k] && !validos.includes(filtro[k])) filtro[k] = '';
    });
    const semMoeda = cal.filtrar(todas, info, { conta: filtro.conta, mesa: filtro.mesa, tipo: filtro.tipo });
    const moedas = [...new Set(semMoeda.map((o) => (info[String(o.conta).replace(/\s/g, '')] || {}).moeda).filter(Boolean))].sort();
    if (!moedas.includes(filtro.moeda)) filtro.moeda = cal.moedaPrincipal(semMoeda, info) || moedaPadrao;
    const ops = cal.filtrar(semMoeda, info, { moeda: filtro.moeda });
    return { todas, info, opc, moedas, ops, fuso, moeda: filtro.moeda, dias: cal.dias(ops, info, fuso) };
  }

  /* --- As partes da página ------------------------------------------------------ */
  function seletor(id, rotulo, valor, opcoes, todos) {
    if (opcoes.length < 2 && !valor) return '';
    return `<label class="cp-filtro"><span class="sr-only">${rotulo}</span><select data-cp-filtro="${id}" aria-label="${rotulo}">
      ${todos ? `<option value="">${todos}</option>` : ''}${opcoes.map(([v, t]) => `<option value="${u.esc(v)}"${v === valor ? ' selected' : ''}>${u.esc(t)}</option>`).join('')}</select></label>`;
  }

  function filtros(x) {
    const par = (l) => l.map((v) => [v, v]);
    return `<div class="cp-filtros" role="group" aria-label="Filtros do calendário">
      ${seletor('conta', 'Conta', filtro.conta, x.opc.contas, 'Todas as contas')}
      ${seletor('mesa', 'Mesa', filtro.mesa, par(x.opc.mesas), 'Todas as mesas')}
      ${seletor('tipo', 'Tipo de conta', filtro.tipo, par(x.opc.tipos), 'Todos os tipos')}
      ${x.moedas.length > 1 ? seletor('moeda', 'Moeda', filtro.moeda, par(x.moedas), '') : ''}
      <label class="cp-filtro cp-fuso"><span>O dia acaba</span><select data-cp-filtro="fuso" aria-label="Quando acaba o dia de trading">
        ${Object.keys(cal.FUSOS).map((k) => `<option value="${k}"${k === x.fuso ? ' selected' : ''}>${cal.FUSOS[k]}</option>`).join('')}</select></label>
    </div>`;
  }

  function topo(x, r, antes, carregando) {
    const hoje = u.hoje(), atual = hoje.slice(0, 7) === `${ano}-${String(mes + 1).padStart(2, '0')}`;
    const seg = cal.segunda(hoje), semana = cal.resumo(cal.entre(x.dias, seg, hoje));
    const nomeAntes = maiuscula(MESES[anterior()[1]]);
    const comparar = antes.dias
      ? `${nomeAntes} acabou em <b class="${cor(antes.liquido)}" data-priv>${dinheiro(antes.liquido, x.moeda, true)}</b>`
      : `${nomeAntes} não teve posições fechadas`;
    return `<section class="di-cartao cp-topo">
      <header class="di-topo">
        <div><span class="eyebrow">${atual ? 'Este mês' : 'Mês que passou'}</span>
          <h3 class="di-data cp-mes-nome" tabindex="-1">${maiuscula(nomeMes(ano, mes))}</h3>
          <p>${comparar}.${carregando ? ' <span class="cp-carrega">A trazer o histórico deste ano…</span>' : ''}</p></div>
        <div class="di-valor"><span class="eyebrow">${r.dias ? 'Resultado do mês' : 'Sem posições fechadas'}</span>
          <b class="${cor(r.liquido)}" data-priv>${dinheiro(r.liquido, x.moeda, true)}</b>
          <p>${r.dias ? `<span class="win" data-priv>${dinheiro(r.somaGanhos, x.moeda)}</span> ganhos · <span class="loss" data-priv>${dinheiro(r.somaPerdas, x.moeda)}</span> perdas` : 'nenhuma posição fechou neste mês'}</p>
          ${atual && semana.dias ? `<p>Esta semana: <b class="${cor(semana.liquido)}" data-priv>${dinheiro(semana.liquido, x.moeda, true)}</b> em ${u.plural(semana.dias, 'dia', 'dias')}</p>` : ''}</div>
      </header>
      <div class="se-barra cp-barra"><span class="di-nav"><button data-acao="mes:-1" aria-label="Mês anterior">${u.icon('atras', 17)}</button><button data-acao="mes:1" aria-label="Mês seguinte" ${atual ? 'disabled' : ''}>${u.icon('atras', 17)}</button></span>
        ${atual ? '' : '<button class="lig" data-acao="mes:0">Voltar a este mês</button>'}</div>
      ${numeros(r, x.moeda)}</section>`;
  }

  function numeros(r, moeda) {
    const c = (nome, valor, nota, classe, priv) => `<div><dt>${nome}</dt><dd class="${classe || ''}" ${priv ? 'data-priv' : ''}>${valor}</dd><small>${nota}</small></div>`;
    const dia = (d) => (d ? `<button class="lig" data-cp-dia="${d.data}">${d.data.slice(8, 10).replace(/^0/, '')} ${MESES[+d.data.slice(5, 7) - 1].slice(0, 3)}</button>` : '');
    return `<dl class="se-nums cp-nums">
      ${c('Dias positivos', `${r.diasPositivos} <i>de ${r.dias}</i>`, r.diasNegativos ? `${u.plural(r.diasNegativos, 'dia negativo', 'dias negativos')}` : r.dias ? 'nenhum dia negativo' : 'sem dias operados')}
      ${c('Melhor dia', r.melhor ? dinheiro(r.melhor.net, moeda, true) : '–', dia(r.melhor) || 'sem dias operados', r.melhor ? cor(r.melhor.net) : '', true)}
      ${c('Pior dia', r.pior ? dinheiro(r.pior.net, moeda, true) : '–', dia(r.pior) || 'sem dias operados', r.pior ? cor(r.pior.net) : '', true)}
      ${c('Média por dia', r.media == null ? '–' : dinheiro(r.media, moeda, true), 'nos dias com posições', r.media == null ? '' : cor(r.media), true)}
      ${c('Acerto', r.acerto == null ? '–' : `${Math.round(r.acerto)}%`, r.n ? `${r.ganhos} de ${u.plural(r.n, 'posição', 'posições')}` : 'sem posições')}</dl>`;
  }

  function celula(iso, x) {
    if (!iso) return '<div class="cp-dia fora" aria-hidden="true"></div>';
    const d = x.dias[iso], hoje = u.hoje(), dow = new Date(iso + 'T12:00:00').getDay();
    const classes = ['cp-dia', dow === 0 || dow === 6 ? 'fds' : '', iso === hoje ? 'hoje' : '', iso > hoje ? 'futuro' : ''];
    const n = Number(iso.slice(8));
    if (!d) return `<div class="${classes.join(' ')} vazio"><span class="cp-n">${n}</span></div>`;
    classes.push(d.net > 0 ? 'ganho' : d.net < 0 ? 'perda' : 'zero');
    const diz = `${diaLongo(iso)}: ${dinheiro(d.net, x.moeda, true)}, ${u.plural(d.n, 'posição', 'posições')}`;
    return `<button class="${classes.filter(Boolean).join(' ')}" data-cp-dia="${iso}" aria-label="${u.esc(diz)}">
      <span class="cp-n">${n}</span>
      <b data-priv>${dinheiro(d.net, x.moeda, true)}</b>
      <small><span>${u.plural(d.n, 'posição', 'posições')}</span>${d.pct != null ? `<span data-priv>${pct(d.pct)}</span>` : ''}</small></button>`;
  }

  function grelha(x) {
    const semanas = cal.grelha(ano, mes);
    return `<section class="cp-cal" aria-label="Calendário de ${nomeMes(ano, mes)}">
      <div class="cp-cab" aria-hidden="true">${SEMANA.map((s, i) => `<span class="${i > 4 ? 'fds' : ''}">${s}</span>`).join('')}<span>Semana</span></div>
      ${semanas.map((s, i) => {
        const dias = s.filter(Boolean), r = cal.resumo(dias.map((d) => x.dias[d]).filter(Boolean));
        return `<div class="cp-linha">${s.map((iso) => celula(iso, x)).join('')}
          <div class="cp-sem ${r.dias ? cor(r.liquido) : ''}"><small>Semana ${i + 1}</small>
            ${r.dias ? `<b data-priv>${dinheiro(r.liquido, x.moeda, true)}</b><small>${u.plural(r.dias, 'dia', 'dias')}</small>` : '<b class="di-nada">–</b>'}</div></div>`;
      }).join('')}</section>`;
  }

  function anoInteiro(x) {
    const l = cal.meses(x.dias, ano), r = cal.resumo(cal.entre(x.dias, `${ano}-01-01`, `${ano}-12-31`));
    const max = Math.max(1, ...l.map((m) => Math.abs(m.liquido))), hoje = u.hoje();
    const positivos = l.filter((m) => m.dias && m.liquido > 0).length, operados = l.filter((m) => m.dias).length;
    return `<section class="di-cartao cp-ano"><div class="di-cab"><h3>${ano}</h3>
        <span class="cp-ano-total">${r.dias ? `<b class="${cor(r.liquido)}" data-priv>${dinheiro(r.liquido, x.moeda, true)}</b> · ${positivos} de ${operados} ${operados === 1 ? 'mês' : 'meses'} com lucro` : 'sem posições neste ano'}</span></div>
      <div class="cp-meses">${l.map((m) => {
        const futuro = `${ano}-${String(m.mes + 1).padStart(2, '0')}` > hoje.slice(0, 7), alto = Math.abs(m.liquido) / max * 100;
        const diz = `${nomeMes(ano, m.mes)}: ${m.dias ? `${dinheiro(m.liquido, x.moeda, true)} em ${u.plural(m.dias, 'dia', 'dias')}` : 'sem posições'}`;
        return `<button data-cp-mes="${ano}-${m.mes}" ${futuro ? 'disabled' : ''} class="${m.mes === mes ? 'on' : ''}" aria-label="${u.esc(diz)}" title="${u.esc(diz)}">
          <span class="cp-col" aria-hidden="true">${m.dias && m.liquido ? `<i class="${cor(m.liquido)}" style="height:${Math.max(4, alto).toFixed(1)}%"></i>` : ''}</span>
          <small>${MESES[m.mes].slice(0, 3)}</small></button>`;
      }).join('')}</div></section>`;
  }

  function vazio() {
    return `<section class="di-cartao cp-vazio">${ui.vazio({
      titulo: 'Ainda não chegou nenhuma posição das tuas contas',
      texto: 'Liga uma conta MT5, cTrader ou NinjaTrader. Cada posição que fechar aparece aqui, no dia em que fechou, com o resultado já depois de comissões e swap.',
      acao: '<button class="btn pri" data-ir="ligar">Ligar uma conta</button>'
    })}</section>`;
  }

  function anterior() { return mes === 0 ? [ano - 1, 11] : [ano, mes - 1]; }

  function pagina() {
    const x = dados();
    if (!x.todas.length) return `<div class="cp">${vazio()}</div>`;
    const carregando = pedirAno(ano, KA.conta.ops()) || (mes === 0 && pedirAno(ano - 1, KA.conta.ops()));
    const [de, ate] = cal.limites(ano, mes), r = cal.resumo(cal.entre(x.dias, de, ate));
    const [aa, ma] = anterior(), [de2, ate2] = cal.limites(aa, ma), antes = cal.resumo(cal.entre(x.dias, de2, ate2));
    return `<div class="cp">${topo(x, r, antes, carregando)}${filtros(x)}${grelha(x)}${anoInteiro(x)}
      <p class="cp-fonte">Posições fechadas que o robô das contas enviou. O resultado de cada uma já inclui comissões, taxas e swap; o saldo da conta não entra nestas contas.</p></div>`;
  }

  /* --- O detalhe do dia ------------------------------------------------------------ */
  function detalhe(iso) {
    const x = dados(), d = x.dias[iso];
    if (!d) return;
    const m = x.moeda, varias = d.contas.length > 1;
    const linhaConta = (c, i) => `<tr><td><b>${u.esc(c.nome)}</b>${c.mesa ? `<small>${u.esc(c.mesa)}</small>` : ''}
        ${varias && i === 0 ? '<span class="tag g">melhor</span>' : ''}${varias && i === d.contas.length - 1 ? '<span class="tag r">pior</span>' : ''}</td>
      <td class="num">${c.n}</td><td class="num">${Math.round(c.ganhos / c.n * 100)}%</td>
      <td class="num ${cor(c.net)}" data-priv>${dinheiro(c.net, m, true)}</td><td class="num" data-priv>${c.pct == null ? '–' : pct(c.pct)}</td></tr>`;
    const linhaOp = (o) => {
      const c = x.info[String(o.conta).replace(/\s/g, '')] || {};
      return `<tr><td class="num">${hora(o.fecho, x.fuso)}</td><td>${u.esc(o.ativo)}<small>${u.esc(c.nome || '')}</small></td>
        <td><span class="${o.direcao === 'Compra' ? 'win' : 'loss'}">${o.direcao === 'Compra' ? 'Compra' : 'Venda'}</span></td>
        <td class="num">${u.fmt(+o.volume, +o.volume % 1 ? 2 : 0)}</td><td class="num ${cor(+o.lucro)}" data-priv>${dinheiro(+o.lucro, m, true)}</td></tr>`;
    };
    const s = (rotulo, valor, classe, priv) => `<div><dt>${rotulo}</dt><dd class="${classe || ''}" ${priv ? 'data-priv' : ''}>${valor}</dd></div>`;
    ui.modal({
      titulo: maiuscula(diaLongo(iso)), olho: 'Calendário', classe: 'cp-janela',
      sub: `${u.plural(d.n, 'posição fechada', 'posições fechadas')}${varias ? ` em ${d.contas.length} contas` : ` em ${d.contas[0].nome}`}`,
      corpo: `<section class="rg-cartao cp-j-topo"><div><b class="${cor(d.net)}" data-priv>${dinheiro(d.net, m, true)}</b>
          <p>${d.ganhos} com ganho · ${d.perdas} com perda · ${Math.round(d.ganhos / d.n * 100)}% de acerto${d.pct != null ? ` · <span data-priv>${pct(d.pct)}</span> do saldo inicial` : ''}</p></div></section>
        <dl class="cp-j-nums">
          ${s('Ganhos', dinheiro(d.somaGanhos, m), 'win', true)}
          ${s('Perdas', dinheiro(d.somaPerdas, m), 'loss', true)}
          ${s('Maior recuo no dia', d.recuo ? dinheiro(-d.recuo, m) : 'nenhum', d.recuo ? 'loss' : '', true)}
          ${Object.keys(d.volume).length ? s('Volume', volume(d.volume)) : ''}
          ${d.custos ? s('Comissões e taxas', dinheiro(d.comissao, m), '', true) + s('Swap', dinheiro(d.swap, m), '', true) : ''}
          ${varias ? s('Melhor conta', `${u.esc(d.contas[0].nome)} <small data-priv>${dinheiro(d.contas[0].net, m, true)}</small>`)
            + s('Pior conta', `${u.esc(d.contas[d.contas.length - 1].nome)} <small data-priv>${dinheiro(d.contas[d.contas.length - 1].net, m, true)}</small>`) : ''}</dl>
        <p class="small cp-nota">O recuo é a maior descida do resultado já fechado ao longo do dia, de um ponto alto para um ponto baixo. Não inclui posições abertas.</p>
        <section class="cp-j-bloco"><h4>Por conta</h4><div class="tablewrap"><table class="cp-tabela">
          <thead><tr><th>Conta</th><th class="num">Posições</th><th class="num">Acerto</th><th class="num">Resultado</th><th class="num">% do saldo</th></tr></thead>
          <tbody>${d.contas.map(linhaConta).join('')}</tbody></table></div></section>
        <section class="cp-j-bloco"><h4>Posições <small>hora ${x.fuso === 'ny' ? 'de Nova Iorque' : 'deste aparelho'}</small></h4><div class="tablewrap"><table class="cp-tabela">
          <thead><tr><th class="num">Fecho</th><th>Ativo</th><th>Direção</th><th class="num">Tamanho</th><th class="num">Resultado</th></tr></thead>
          <tbody>${d.ops.map(linhaOp).join('')}</tbody></table></div></section>`
    });
  }

  /* --- A dica ao passar por um dia ------------------------------------------------------ */
  function dica(el, alvo) {
    let caixa = el.querySelector('.cp-dica');
    if (!alvo) { if (caixa) caixa.classList.remove('on'); return; }
    const x = dados(), d = x.dias[alvo.dataset.cpDia];
    if (!d) return;
    if (!caixa) { caixa = document.createElement('div'); caixa.className = 'cp-dica'; caixa.setAttribute('role', 'tooltip'); el.querySelector('.cp').appendChild(caixa); }
    const contas = d.contas.slice(0, 3).map((c) => `<li><span>${u.esc(c.nome)}</span><b class="${cor(c.net)}" data-priv>${dinheiro(c.net, x.moeda, true)}</b></li>`).join('');
    caixa.innerHTML = `<b>${maiuscula(diaLongo(d.data))}</b>
      <p>${d.ganhos} com ganho · ${d.perdas} com perda${d.recuo ? ` · recuo <span data-priv>${dinheiro(-d.recuo, x.moeda)}</span>` : ''}</p>
      <ul>${contas}</ul>${d.contas.length > 3 ? `<small>e mais ${u.plural(d.contas.length - 3, 'conta', 'contas')}</small>` : ''}`;
    const base = el.querySelector('.cp').getBoundingClientRect(), r = alvo.getBoundingClientRect();
    caixa.classList.add('on');
    const w = caixa.offsetWidth, h = caixa.offsetHeight;
    let left = r.left - base.left + r.width / 2 - w / 2;
    left = Math.max(0, Math.min(left, base.width - w));
    const cima = r.top - base.top - h - 8;
    caixa.style.left = left + 'px';
    caixa.style.top = (cima > 0 ? cima : r.bottom - base.top + 8) + 'px';
  }

  /** Outro mês, na mesma página. */
  function mostrar(a, m) {
    const sentido = a * 12 + m > ano * 12 + mes ? 1 : -1;
    ano = a; mes = m;
    const velho = u.$('#view .cp');
    if (!velho) return;
    velho.outerHTML = pagina();
    KA.movimento.mes(u.$('#view .cp-cal'), sentido);
    KA.movimento.mes(u.$('#view .cp-topo .di-topo'), sentido);
    const t = u.$('#view .cp-mes-nome');
    if (t) t.focus({ preventScroll: true });
  }

  KA.views.calendario = {
    titulo: 'Calendário',
    seccao: 'journal',
    sub: () => {
      const n = KA.conta ? cal.unicas(KA.conta.ops()).length : 0;
      return n ? `${u.plural(n, 'posição fechada', 'posições fechadas')} das contas ligadas` : 'Resultado das contas ligadas, dia a dia';
    },
    abas: () => KA.views.journal.abas(),
    render() {
      if (KA.app._entrada || ano == null) {
        const h = new Date();
        ano = h.getFullYear(); mes = h.getMonth();
        atualizar();
      }
      return pagina();
    },
    montar(el) {
      el.addEventListener('change', (ev) => {
        const s = ev.target.closest('[data-cp-filtro]');
        if (!s) return;
        if (s.dataset.cpFiltro === 'fuso') cal.definirFuso(s.value); else filtro[s.dataset.cpFiltro] = s.value;
        KA.app.render(true);
      });
      el.addEventListener('click', (ev) => {
        const d = ev.target.closest('[data-cp-dia]');
        if (d) { dica(el, null); detalhe(d.dataset.cpDia); return; }
        const m = ev.target.closest('[data-cp-mes]');
        if (m) { const [a, mm] = m.dataset.cpMes.split('-').map(Number); if (a !== ano || mm !== mes) mostrar(a, mm); }
      });
      const sobre = (ev) => { const b = ev.target.closest && ev.target.closest('.cp-cal [data-cp-dia]'); dica(el, b || null); };
      el.addEventListener('pointerover', (ev) => { if (ev.pointerType === 'mouse') sobre(ev); });
      el.addEventListener('pointerleave', () => dica(el, null));
      el.addEventListener('focusin', sobre);
      el.addEventListener('focusout', () => dica(el, null));
    },
    acao(nome) {
      const [a, v] = nome.split(':');
      if (a !== 'mes') return;
      const h = new Date();
      if (v === '0') { mostrar(h.getFullYear(), h.getMonth()); return; }
      const alvo = ano * 12 + mes + Number(v);
      if (alvo > h.getFullYear() * 12 + h.getMonth()) return;
      mostrar(Math.floor(alvo / 12), alvo % 12);
    }
  };
})(window.KA = window.KA || {});
