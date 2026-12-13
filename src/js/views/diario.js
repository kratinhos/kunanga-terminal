/* ==========================================================================
   VISTA: DIÁRIO. Cada dia com o plano, as operações e a revisão.

   É a segunda metade do journal: abre-se pelos separadores do cabeçalho e não
   tem linha própria no menu. As contas vivem em core/diario.js e a janela da
   revisão e dos dias passados em ui/diario-ui.js.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state, di = KA.diario, dui = KA.diarioUi;
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const MODO = 'diario-modo', PRIMEIROS = 9, PASSO = 18;

  let deslocMes = 0, mostrados = PRIMEIROS;

  const horas = (d) => [d.getHours(), d.getMinutes()].map((x) => String(x).padStart(2, '0')).join(':');

  /** Uma linha sobre o mercado, na hora de quem lê. */
  function mercado() {
    const m = di.mercado();
    if (m.fimDeSemana) {
      const dia = u.iso(m.abre);
      return `Fim de semana. Os futuros voltam a abrir ${dia === u.hoje() ? 'hoje' : dui.semana(dia)} às ${horas(m.abre)}.`;
    }
    return m.janela ? `Janela de agora: ${m.janela}.` : 'Pausa diária dos futuros, das 17h às 18h em Nova Iorque.';
  }

  /* --- O dia de hoje -------------------------------------------------------- */
  function hoje(dias) {
    const h = u.hoje(), x = di.dia(h), alvo = di.paraPlanear(), doAlvo = alvo === h ? x : di.dia(alvo), meu = dui.meu();
    const quando = alvo === h ? 'hoje' : dui.semana(alvo);
    const plano = doAlvo.plano
      ? `<div class="di-bloco"><div class="di-cab"><h4>${alvo === h ? 'O plano' : `O plano de ${quando}`}</h4>${meu ? `<button class="lig" data-plano="${alvo}">Editar</button>` : ''}</div>${dui.plano(doAlvo.d)}</div>`
      : !meu ? `<div class="di-linha"><span>Sem plano escrito para ${quando}.</span></div>`
      : `<div class="di-linha"><span>${alvo === h ? 'Ainda não há plano para hoje.' : `${di.fds(h) ? 'Hoje não há sessão.' : 'O dia de hoje está revisto.'} Podes já deixar escrito o plano de ${quando}.`}</span>
          <button class="btn sm" data-plano="${alvo}">${u.icon('plus', 14)}Escrever o plano</button></div>`;
    const operacoes = x.trades.length ? dui.operacoes(x)
      : x.parado ? `<div class="di-linha"><span>${meu ? 'Hoje não operaste' : 'Hoje sem operar'}: ${u.esc(KA.dia.como(x.parado.como).toLowerCase())}.</span><button class="lig" data-dia-ver="${h}">Abrir</button></div>`
        : !meu ? '<div class="di-linha"><span>Nenhuma operação registada hoje.</span></div>'
          : `<div class="di-linha"><span>As operações que registares hoje aparecem aqui.</span><button class="btn sm" data-registo="operacao">${u.icon('plus', 14)}Registar operação</button></div>`;
    return `<section class="di-cartao di-hoje">
      <header class="di-topo">
        <div><span class="eyebrow">Hoje · ${u.esc(dui.semana(h))}</span>
          <h3 class="di-data">${dui.diaMes(h)}</h3>
          <p>${u.esc(mercado())}</p></div>
        <div class="di-valor"><span class="eyebrow">Hoje até agora</span>
          <b class="${x.fechadas ? (x.r >= 0 ? 'win' : 'loss') : ''}" data-priv data-conta>${u.R(x.r)}</b>
          <p>${x.trades.length ? dui.resumo(x) : 'nenhuma operação ainda'}</p></div>
      </header>
      ${dui.caminho(x)}
      ${plano}
      <div class="di-bloco"><div class="di-cab"><h4>Operações</h4>${x.trades.length && meu ? '<button class="lig" data-registo="operacao">Registar outra</button>' : ''}</div>${operacoes}</div>
      ${x.revisao ? `<div class="di-bloco"><div class="di-cab"><h4>A revisão</h4>${meu ? `<button class="lig" data-rever="${h}">Editar</button>` : ''}</div>${dui.revisao(x.revisao)}</div>`
        : meu ? `<button class="di-rever" data-rever="${h}">${u.icon('lua', 20)}<span><b>Rever o dia</b><small>Quatro toques e três linhas curtas.</small></span>${dui.SETA}</button>` : ''}
    </section>`;
  }

  /* --- Os dias anteriores --------------------------------------------------- */
  const modo = () => (KA.Store.get(MODO) === 'lista' ? 'lista' : 'cartoes');

  /** A frase que melhor lembra o dia: a lição, o que mudavas, ou a regra que tinhas. */
  const frase = (x) => (x.revisao && (x.revisao.licao || x.revisao.mudar || x.revisao.bem)) || (x.parado && (x.parado.nota || KA.dia.como(x.parado.como))) || x.d.regra || '';
  const marcas = (x) => `<span class="di-marcas">${[[x.plano, 'sol', 'Com plano', 'Sem plano'], [!!x.revisao, 'lua', 'Revisto', 'Por rever']]
    .map(([on, ic, sim, nao]) => `<i class="${on ? 'on' : ''}" role="img" aria-label="${on ? sim : nao}" title="${on ? sim : nao}">${u.icon(ic, 14)}</i>`).join('')}</span>`;
  const valor = (x) => (x.fechadas ? `<b class="${x.r >= 0 ? 'win' : 'loss'}" data-priv>${u.R(x.r)}</b>` : `<b class="di-nada">${x.parado ? 'sem operar' : 'sem fecho'}</b>`);

  const passados = (dias) => [...dias.values()].filter((x) => x.data < u.hoje()).sort((a, b) => b.data.localeCompare(a.data));

  function listaPassados(dias) {
    const l = passados(dias);
    if (!l.length) {
      return `<div class="di-vazio"><b>Ainda não há dias anteriores</b><p>Cada dia com plano, operações ou revisão fica guardado aqui.</p></div>`;
    }
    const vistos = l.slice(0, mostrados), faltam = l.length - vistos.length;
    const corpo = modo() === 'lista'
      ? `<ul class="di-lista">${vistos.map((x) => `<li><button data-dia-diario="${x.data}"><span class="num">${u.esc(dui.curto(x.data))}</span>
          <span class="di-frase">${u.esc(frase(x)) || '<em>Por rever</em>'}</span><small>${x.trades.length ? u.plural(x.trades.length, 'operação', 'operações') : ''}</small>${marcas(x)}${valor(x)}</button></li>`).join('')}</ul>`
      : `<div class="di-grelha">${vistos.map((x) => `<button class="di-dia" data-dia-diario="${x.data}">
          <span class="di-dia-t"><small>${u.esc(dui.curto(x.data))}</small>${valor(x)}</span>
          <span class="di-frase">${u.esc(frase(x)) || '<em>Por rever</em>'}</span>
          <span class="di-dia-p"><small>${x.trades.length ? u.plural(x.trades.length, 'operação', 'operações') : 'Sem operações'}</small>${marcas(x)}</span></button>`).join('')}</div>`;
    return corpo + (faltam ? `<div class="mais-linhas"><button class="btn ghost sm" data-acao="mais">Mostrar mais ${Math.min(PASSO, faltam)}</button></div>` : '');
  }

  /* --- A coluna do lado ----------------------------------------------------- */
  const lado = (titulo, corpo, o) => `<section class="di-cartao di-lado ${(o && o.classe) || ''}" ${(o && o.attr) || ''}>
    ${titulo ? `<div class="di-cab"><h4>${titulo}</h4>${(o && o.acoes) || ''}</div>` : ''}${corpo}</section>`;

  function sequencia(dias) {
    const s = di.sequencia(dias);
    return lado('', `<div class="di-seq"><b data-conta>${s.n}</b><span>${s.n === 1 ? 'dia seguido' : 'dias seguidos'}<br>de diário</span></div>
      <div class="ab-dias" role="img" aria-label="${s.ultimos.filter((x) => x.on).length} dos últimos 14 dias úteis com diário">${s.ultimos.map((x, i) => `<i class="${x.on ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</div>
      <small>Últimos 14 dias úteis. O fim de semana não quebra a sequência.</small>`);
  }

  function calendario(dias) {
    const b = new Date();
    b.setDate(1); b.setMonth(b.getMonth() + deslocMes);
    const ano = b.getFullYear(), mes = b.getMonth(), h = u.hoje(), alvo = di.paraPlanear();
    const casa = (c) => {
      if (!c) return '<i></i>';
      const x = c.x, abre = !!x || c.data <= h || (dui.meu() && c.data === alvo);
      const tom = !x ? '' : x.fechadas ? (x.r >= 0 ? 'bom' : 'mau') : 'tem';
      const diz = [dui.porExtenso(c.data), x && x.trades.length && u.plural(x.trades.length, 'operação', 'operações'), x && x.plano && 'com plano', x && x.revisao && 'revisto'].filter(Boolean).join(', ');
      const faz = c.data > h ? (x ? `data-dia-diario="${c.data}"` : `data-plano="${c.data}"`) : `data-dia-diario="${c.data}"`;
      return `<button ${abre ? faz : 'disabled'} class="${tom}${c.data === h ? ' hoje' : ''}" aria-label="${u.esc(diz)}" title="${u.esc(diz)}">${c.n}${x && x.revisao ? '<u></u>' : ''}</button>`;
    };
    return lado(`${MESES[mes]} <small>${ano}</small>`, `<div class="di-mes"><div class="di-sem" aria-hidden="true">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x) => `<span>${x}</span>`).join('')}</div>
        <div class="di-casas">${di.mes(ano, mes, dias).map(casa).join('')}</div></div>
      <small>Toca num dia para o abrir. O ponto marca os dias revistos.</small>`, {
      attr: 'id="diCal"',
      acoes: `<span class="di-nav"><button data-acao="mes:-1" aria-label="Mês anterior">${u.icon('atras', 15)}</button><button data-acao="mes:1" aria-label="Mês seguinte" ${deslocMes >= 0 ? 'disabled' : ''}>${u.icon('atras', 15)}</button></span>`
    });
  }

  function semana(dias) {
    const l = di.semana(dias), h = u.hoje(), foco = KA.semana.foco(KA.semana.de(h));
    const trac = (on, nome) => `<i class="${on ? 'on' : ''}" title="${nome}"></i>`;
    return lado('Esta semana', `<div class="di-semana">${l.map((x) => `<div class="${x.data === h ? 'hoje' : ''}" role="img" aria-label="${u.esc([dui.semana(x.data), x.plano ? 'planeado' : 'sem plano', x.trades.length ? 'operado' : 'sem operações', x.revisao ? 'revisto' : 'por rever'].join(', '))}">
        <span>${u.esc(dui.semana(x.data).slice(0, 3))}</span>${trac(x.plano, 'Planeado')}${trac(x.trades.length > 0, 'Operado')}${trac(!!x.revisao, 'Revisto')}
        <b class="${x.fechadas ? (x.r >= 0 ? 'win' : 'loss') : ''}" data-priv>${x.fechadas ? u.fmt(x.r, 1).replace(/^-/, '−') : '·'}</b></div>`).join('')}</div>
      ${foco ? `<p class="di-foco"><small>O foco</small>${u.esc(foco)}</p>` : ''}
      <small>De cima para baixo: planeado, operado e revisto. O número é o resultado, em R.</small>`, { acoes: '<button class="lig" data-ir="semanal">Abrir</button>' });
  }

  function dizem(dias) {
    const d = di.dizem(dias), l = d.lista.slice(0, 3), max = Math.max(...l.flatMap((p) => p.lados.map((x) => Math.abs(x.media))), .01);
    const teus = dui.meu();
    return lado(teus ? 'O que os teus dias dizem' : 'O que os dias dizem', l.length ? `<div class="di-dizem">${l.map((p) => `<div>${p.lados.map((x) => `<p><span>${x.rotulo} <small>${u.plural(x.n, 'dia')}</small></span><b class="${x.media >= 0 ? 'win' : 'loss'}" data-priv>${u.R(x.media)}</b>
        <span class="bar ${x.media >= 0 ? 'win' : 'loss'}" data-priv><i style="width:${(Math.abs(x.media) / max * 100).toFixed(0)}%"></i></span></p>`).join('')}</div>`).join('')}</div>
        <small>Resultado médio dos dias com operações. Com poucos dias, lê isto como uma pista.</small>`
      : !teus ? '<p>Ainda não há dias revistos que cheguem para comparar.</p>'
        : `<p>Quando houver dias para comparar, aparece aqui quanto muda o teu dia médio com e sem plano, com a cabeça calma ou agitada, e quando quebras uma regra.</p>
        <small>São precisos ${di.MINIMO} dias de cada lado. Já tens ${u.plural(d.revistos, 'dia operado e revisto', 'dias operados e revistos')}.</small>`);
  }

  function licao(dias) {
    const x = di.licao(dias);
    return lado(dui.meu() ? 'Uma lição tua' : 'Uma lição escrita', x ? `<blockquote>${u.esc(x.revisao.licao)}</blockquote>
        <button class="lig" data-dia-diario="${x.data}">${u.dataLonga(x.data)}</button>`
      : `<p>${dui.meu() ? 'A lição que escreveres na revisão volta aqui noutro dia, uma de cada vez.' : 'Ainda não há lições escritas nas revisões.'}</p>`, { classe: 'di-licao' });
  }

  KA.views.diario = {
    titulo: 'Diário',
    seccao: 'journal',
    sub: () => u.plural([...di.dias().values()].filter(di.escrito).length, 'dia escrito', 'dias escritos'),
    abas: () => KA.views.journal.abas(),
    acoes() {
      if (!dui.meu()) return '';
      const alvo = di.paraPlanear(), quando = alvo === u.hoje() ? 'hoje' : dui.semana(alvo);
      return `<button class="btn" data-registo="operacao">${u.icon('plus')}Nova operação</button>
        <button class="btn pri" data-plano="${alvo}">${u.icon('sol')}${KA.dia.temPlano(KA.dia.de(alvo)) ? 'Plano de' : 'Planear'} ${quando}</button>`;
    },

    render() {
      if (KA.app._entrada) { deslocMes = 0; mostrados = PRIMEIROS; }
      const dias = di.dias(), m = modo();
      return `<div class="di">
        <div class="di-esq">
          ${hoje(dias)}
          <section class="di-antes"><div class="di-cab"><h3>Dias anteriores</h3>
            <div class="seg" role="group" aria-label="Como ver os dias">${[['cartoes', 'Cartões'], ['lista', 'Lista']].map(([v, t]) => `<button data-acao="modo:${v}" class="${m === v ? 'on' : ''}" aria-pressed="${m === v}">${t}</button>`).join('')}</div></div>
            <div id="diAntes">${listaPassados(dias)}</div></section>
        </div>
        <aside class="di-dir">${sequencia(dias)}${calendario(dias)}${semana(dias)}${dizem(dias)}${licao(dias)}</aside>
      </div>`;
    },

    acao(nome) {
      const [a, v] = nome.split(':'), dias = di.dias();
      if (a === 'mes') {
        deslocMes = Math.min(0, deslocMes + Number(v));
        u.$('#diCal').outerHTML = calendario(dias);
        KA.movimento.mes(u.$('#diCal .di-casas'), Number(v));
        const b = u.$(`#diCal [data-acao="${nome}"]`);
        (b.disabled ? u.$('#diCal [data-acao="mes:-1"]') : b).focus({ preventScroll: true });
      } else if (a === 'modo') {
        KA.Store.set(MODO, v);
        u.$$('.di-antes .seg button').forEach((b) => { const on = b.dataset.acao === nome; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
        u.$('#diAntes').innerHTML = listaPassados(dias);
        KA.movimento.trocar(u.$('#diAntes'));
      } else if (a === 'mais') {
        const antes = mostrados;
        mostrados += PASSO;
        u.$('#diAntes').innerHTML = listaPassados(dias);
        const novos = u.$$('#diAntes [data-dia-diario]').slice(antes);
        if (!KA.movimento.calmo()) KA.movimento.cascata(novos, 0);
        if (novos[0]) novos[0].focus({ preventScroll: true });
      }
    }
  };
})(window.KA = window.KA || {});
