/* ==========================================================================
   VISTA: SEMANAL. A semana por dias, o foco que se trazia e o balanço.

   É o terceiro separador do journal. As contas vivem em core/semana.js; os
   dias abrem na janela do diário (ui/diario-ui.js).
     data-balanco="segunda"   abre o balanço dessa semana
     data-semana="segunda"    mostra essa semana na página
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, di = KA.diario, dui = KA.diarioUi, sem = KA.semana;
  const PRIMEIRAS = 6, PASSO = 12;
  let seg = null, mostradas = PRIMEIRAS;

  const cor = (v) => (v >= 0 ? 'win' : 'loss');
  const lado = (titulo, corpo, nota) => `<section class="di-cartao di-lado"><div class="di-cab"><h4>${titulo}</h4></div>${corpo}${nota ? `<small>${nota}</small>` : ''}</section>`;

  /* --- Os dias ---------------------------------------------------------------- */
  function dias(x) {
    const max = Math.max(0, ...x.lista.map((d) => d.r)), min = Math.min(0, ...x.lista.map((d) => d.r)), total = (max - min) || 1, h = u.hoje();
    /* A linha de zero fica à mesma altura em todos, com espaço para o que se ganhou e para o que se perdeu. */
    const zero = max || min ? max / total * 100 : 100;
    return `<div class="se-dias" style="--zero:${zero.toFixed(1)}%">${x.lista.map((d, i) => {
      const futuro = d.data > h, ops = d.trades.length, alto = Math.abs(d.r) / total * 100;
      const diz = [dui.porExtenso(d.data), futuro ? 'ainda não chegou' : ops ? u.plural(ops, 'operação', 'operações') : 'sem operações', d.plano && 'com plano', d.revisao && 'revisto'].filter(Boolean).join(', ');
      return `<button ${futuro && !d.plano ? 'disabled' : `data-dia-diario="${d.data}"`} class="${d.data === h ? 'hoje' : ''}" aria-label="${u.esc(diz)}" style="--i:${i}">
        <span class="se-nome">${u.esc(dui.semana(d.data).slice(0, 3))} <small>${Number(d.data.slice(8))}</small></span>
        <span class="se-col" aria-hidden="true">${d.fechadas && d.r ? `<i class="${d.r > 0 ? 'win' : 'loss'}" style="height:${Math.max(3, alto).toFixed(1)}%"></i>` : ''}</span>
        ${d.fechadas ? `<b class="${cor(d.r)}" data-priv>${u.R(d.r)}</b>` : `<b class="di-nada">${d.parado ? 'sem operar' : futuro ? '' : ops ? 'por fechar' : '·'}</b>`}
        <span class="di-marcas">${[[d.plano, 'sol'], [!!d.revisao, 'lua']].map(([on, ic]) => `<i class="${on ? 'on' : ''}">${u.icon(ic, 13)}</i>`).join('')}</span></button>`;
    }).join('')}</div>`;
  }

  /* --- O foco ----------------------------------------------------------------- */
  function foco(x, passada) {
    const antes = sem.mover(x.seg, -1), escrito = sem.balanco(antes), feito = x.balanco && x.balanco.foco;
    if (x.foco) {
      return `<div class="se-foco"><span class="se-alvo">${u.icon('target', 18)}</span><div><small>${x.atual ? 'O foco desta semana' : 'O foco que levavas'}</small><p>${u.esc(x.foco)}</p></div>
        ${feito ? `<span class="tag ${{ sim: 'g', parte: 'w', nao: 'r' }[feito]}">${sem.nome('foco', feito)}</span>` : ''}</div>`;
    }
    if (!x.atual || !dui.meu()) return '';
    if (!escrito && !sem.comAlgo(passada)) return '<div class="di-linha"><span>O foco de uma semana escreve-se no balanço da anterior. O teu primeiro sai do balanço desta.</span></div>';
    return `<div class="di-linha"><span>${escrito ? 'No balanço da semana passada não ficou nenhum foco.' : 'A semana passada ficou sem balanço, e é de lá que sai o foco desta.'}</span>
      <button class="btn sm" data-balanco="${antes}">${escrito ? 'Escrever o foco' : 'Fazer esse balanço'}</button></div>`;
  }

  function numeros(x) {
    const c = (nome, valor, nota, priv) => `<div><dt>${nome}</dt><dd ${priv ? 'data-priv' : ''}>${valor}</dd><small>${nota}</small></div>`;
    return `<dl class="se-nums">
      ${c('Acerto', x.n ? `${Math.round(x.acerto)}%` : '–', x.n ? `${x.ganhos} de ${u.plural(x.n, 'operação', 'operações')}` : 'sem operações fechadas')}
      ${c('Média', x.n ? u.R(x.media) : '–', 'por operação', true)}
      ${c('Dias planeados', `${x.planeados} <i>de ${x.uteis}</i>`, 'antes do mercado')}
      ${c('Dias revistos', `${x.revistos} <i>de ${x.uteis}</i>`, 'depois do mercado')}</dl>`;
  }

  function balanco(x) {
    const b = x.balanco, meu = dui.meu();
    if (b) {
      const linhas = [['repetir', 'Para repetir'], ['parar', 'Para deixar de fazer'], ['proximo', 'O foco da semana seguinte']].filter(([c]) => b[c]);
      return `<div class="di-bloco"><div class="di-cab"><h4>O balanço</h4>${meu ? `<button class="lig" data-balanco="${x.seg}">Editar</button>` : ''}</div>
        <div class="di-tags"><span class="tag ${{ bem: 'g', mal: 'r' }[b.nota] || ''}">Trabalhei: ${sem.nome('nota', b.nota).toLowerCase()}</span></div>
        ${linhas.length ? `<dl class="di-plano">${linhas.map(([c, n]) => `<div><dt>${n}</dt><dd>${u.esc(b[c])}</dd></div>`).join('')}</dl>` : ''}</div>`;
    }
    if (!meu) return '<div class="di-linha"><span>Esta semana não tem balanço escrito.</span></div>';
    return `<button class="di-rever" data-balanco="${x.seg}">${u.icon('lua', 20)}<span><b>Fazer o balanço da semana</b><small>${x.foco ? 'Dois toques' : 'Um toque'} e três linhas curtas.</small></span>${dui.SETA}</button>`;
  }

  function cartao(x, dd) {
    const antes = sem.juntar(sem.mover(x.seg, -1), dd);
    return `<section class="di-cartao di-hoje se-cartao">
      <header class="di-topo">
        <div><span class="eyebrow">${x.atual ? 'Esta semana' : 'Semana que passou'}</span>
          <h3 class="di-data" tabindex="-1">${sem.porExtenso(x.seg)}</h3>
          <p>${antes.n ? `A semana anterior acabou em <span data-priv>${u.R(antes.r)}</span>.` : 'A semana anterior não teve operações fechadas.'}</p></div>
        <div class="di-valor"><span class="eyebrow">${x.atual ? 'Até agora' : 'Resultado'}</span>
          <b class="${x.n ? cor(x.r) : ''}" data-priv data-conta>${u.R(x.r)}</b>
          <p>${x.n ? `${u.plural(x.n, 'fechada')} · ${x.ganhos} com ganho` : 'nenhuma operação fechada'}</p></div>
      </header>
      <div class="se-barra"><span class="di-nav"><button data-acao="semana:-1" aria-label="Semana anterior">${u.icon('atras', 17)}</button><button data-acao="semana:1" aria-label="Semana seguinte" ${x.atual ? 'disabled' : ''}>${u.icon('atras', 17)}</button></span>
        ${x.atual ? '' : '<button class="lig" data-acao="semana:0">Voltar a esta semana</button>'}</div>
      ${dias(x)}${foco(x, antes)}${numeros(x)}${balanco(x)}</section>`;
  }

  /* --- As outras semanas ------------------------------------------------------- */
  function outras(dd) {
    const l = sem.anteriores(sem.de(), dd), vistas = l.slice(0, mostradas), faltam = l.length - vistas.length;
    if (!l.length) return '<div class="di-vazio"><b>Ainda não há semanas anteriores</b><p>Na próxima segunda-feira, esta passa para aqui.</p></div>';
    return `<ul class="di-lista se-lista">${vistas.map((s) => {
      const x = sem.juntar(s, dd), b = x.balanco, texto = b && (b.parar || b.repetir || b.proximo);
      return `<li><button data-semana="${s}" ${s === seg ? 'aria-current="true"' : ''}><span class="num">${sem.porExtenso(s)}</span>
        <span class="di-frase">${texto ? u.esc(texto) : `<em>${b ? 'Balanço sem notas' : 'Sem balanço'}</em>`}</span><small>${x.n ? u.plural(x.n, 'operação', 'operações') : ''}</small>
        <span class="di-marcas"><i class="${b ? 'on' : ''}" role="img" aria-label="${b ? 'Com balanço' : 'Sem balanço'}" title="${b ? 'Com balanço' : 'Sem balanço'}">${u.icon('lua', 14)}</i></span>
        ${x.n ? `<b class="${cor(x.r)}" data-priv>${u.R(x.r)}</b>` : '<b class="di-nada">sem fecho</b>'}</button></li>`;
    }).join('')}</ul>${faltam ? `<div class="mais-linhas"><button class="btn ghost sm" data-acao="mais">Mostrar mais ${Math.min(PASSO, faltam)}</button></div>` : ''}`;
  }

  function coluna(x, dd) {
    const oito = Array.from({ length: 8 }, (_, i) => sem.juntar(sem.mover(sem.de(), i - 7), dd));
    const feitos = oito.filter((y) => y.balanco).length;
    const grafico = KA.charts.colunas(oito.map((y) => ({ rotulo: y.seg.slice(8) + '/' + y.seg.slice(5, 7), valor: Math.round(y.r * 100) / 100, hoje: y.seg === x.seg,
      texto: `${sem.porExtenso(y.seg)}: ${y.n ? `${u.R(y.r)} em ${u.plural(y.n, 'operação', 'operações')}` : 'sem operações'}` })), 'Resultado das últimas oito semanas, em R');
    const quebras = x.quebras.length ? `<ul class="se-quebras">${x.quebras.map((q) => `<li><span>${u.esc(q.nome)}</span><b>${q.vezes === 1 ? '1 dia' : q.vezes + ' dias'}</b></li>`).join('')}</ul>`
      : `<p>${x.revistos ? 'Nenhuma, nos dias que foram revistos.' : 'Aparecem aqui quando os dias da semana forem revistos.'}</p>`;
    const licoes = x.licoes.length ? `<ul class="se-licoes">${x.licoes.map((l) => `<li><button data-dia-diario="${l.data}"><small>${u.esc(dui.curto(l.data))}</small>${u.esc(l.texto)}</button></li>`).join('')}</ul>`
      : '<p>Nenhuma lição escrita nesta semana.</p>';
    return lado('Oito semanas', grafico, `${u.plural(feitos, 'balanço feito', 'balanços feitos')} nas últimas oito. A data é a da segunda-feira.`)
      + lado('Regras quebradas', quebras) + lado('Lições da semana', licoes);
  }

  function pagina() {
    const dd = di.dias(), x = sem.juntar(seg, dd);
    return `<div class="di se"><div class="di-esq">${cartao(x, dd)}
        <section class="di-antes"><div class="di-cab"><h3>Semanas anteriores</h3></div><div id="seAntes">${outras(dd)}</div></section></div>
      <aside class="di-dir">${coluna(x, dd)}</aside></div>`;
  }

  /** Outra semana, na mesma página. O foco fica onde se carregou, ou no título quando a lista sai do ecrã. */
  function mostrar(nova, foca) {
    const sentido = nova > seg ? 1 : -1;
    seg = nova;
    u.$('#view .se').outerHTML = pagina();
    KA.movimento.mes(u.$('#view .se-dias'), sentido);
    KA.movimento.mes(u.$('#view .di-topo'), sentido);
    if (!KA.movimento.calmo()) KA.movimento.desenhar(u.$('#view .di-dir'));
    const alvo = u.$(foca);
    (alvo && !alvo.disabled ? alvo : u.$('#view .se .di-data')).focus({ preventScroll: true });
  }

  /* --- O balanço --------------------------------------------------------------- */
  function escrever(s) {
    const x = sem.juntar(s, di.dias()), chave = 'semana:' + s, rascunho = di.rascunhos.ler(chave), e = Object.assign(sem.novo(s), rascunho);
    let mudou = !!rascunho, folha = null;
    const $ = (q) => folha.querySelector(q), $$ = (q) => [...folha.querySelectorAll(q)];
    const toque = (c, titulo, nota) => `<section class="rg-cartao"><h4 id="sb-${c}">${titulo}</h4>${nota ? `<p class="small se-nota">${nota}</p>` : ''}
      <div class="seg cheio" role="group" aria-labelledby="sb-${c}">${sem.PERGUNTAS[c].map(([v, t]) => `<button type="button" data-c="${c}" data-v="${v}">${t}</button>`).join('')}</div></section>`;
    const linha = (c, rotulo, exemplo) => `<div class="fgroup"><label for="sb-t-${c}">${rotulo}</label><input id="sb-t-${c}" data-t="${c}" class="inp" maxlength="180" autocomplete="off" placeholder="${exemplo}"></div>`;
    const pintar = () => {
      $$('button[data-c]').forEach((b) => { const on = e[b.dataset.c] === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      $('[data-estado]').textContent = mudou ? 'Rascunho guardado neste aparelho' : '';
      $('[data-sair]').textContent = mudou ? 'Continuar depois' : 'Cancelar';
    };
    const limpar = () => { $('[data-erro]').textContent = ''; $$('.mal').forEach((y) => y.classList.remove('mal')); };
    const mexeu = () => { mudou = true; di.rascunhos.guardar(chave, e); limpar(); pintar(); };

    ui.modal({
      titulo: 'Balanço da semana', olho: 'Semanal', sub: sem.porExtenso(s), classe: 'registo diario', foco: '[data-c]',
      corpo: `<div class="di-janela">
        <section class="rg-cartao di-resumo"><div><b class="${x.n ? cor(x.r) : ''}" data-priv>${x.n ? u.R(x.r) : 'Sem fechos'}</b><p>${x.n ? `${u.plural(x.n, 'operação', 'operações')} · ${Math.round(x.acerto)}% de acerto` : 'Nenhuma operação fechada'}</p></div>
          ${x.quebras.length ? `<p class="di-regra"><small>A regra que mais quebraste</small>${u.esc(x.quebras[0].nome)}</p>` : ''}</section>
        ${x.foco ? toque('foco', 'Cumpriste o foco?', u.esc(x.foco)) : ''}
        ${toque('nota', 'Como trabalhaste esta semana?', 'Pelo que fizeste, seja qual for o resultado.')}
        <section class="rg-cartao"><h4>Três linhas<span>opcional</span></h4>
          ${linha('repetir', 'Para repetir', 'Só operei na minha janela')}
          ${linha('parar', 'Para deixar de fazer', 'Voltar a entrar logo a seguir a uma perda')}
          ${linha('proximo', 'O foco da semana seguinte', 'Uma coisa só, fácil de ver se cumpriste')}</section></div>`,
      rodape: `<button type="button" class="btn pri" data-guardar>Guardar balanço</button><button type="button" class="btn ghost" data-sair data-fechar></button>
        <span class="err" data-erro role="alert"></span><span class="rg-estado" data-estado></span>`,
      aoMontar: (m) => {
        folha = m.querySelector('.sheet');
        $$('[data-t]').forEach((y) => { y.value = e[y.dataset.t]; });
        pintar();
        KA.movimento.cartoes(folha);
        folha.addEventListener('input', (ev) => { const c = ev.target.dataset.t; if (c) { e[c] = ev.target.value; mexeu(); } });
        folha.addEventListener('click', (ev) => {
          const b = ev.target.closest('button[data-c]');
          if (b) { e[b.dataset.c] = b.dataset.v; mexeu(); return; }
          if (!ev.target.closest('[data-guardar]')) return;
          const mal = sem.validar(e, s);
          limpar();
          if (mal) {
            const alvo = $(`[data-c="${mal.campo}"]`);
            $('[data-erro]').textContent = mal.texto;
            alvo.parentElement.classList.add('mal');
            alvo.focus();
            return;
          }
          sem.guardar(e, s);
          di.rascunhos.apagar(chave);
          ui.fechar();
          KA.app.render(true);
          u.toast('Balanço guardado.');
        });
      }
    });
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-balanco], [data-semana]');
    if (!b) return;
    if (b.dataset.balanco) { escrever(b.dataset.balanco); return; }
    mostrar(b.dataset.semana, '#view .se .di-data');
    u.$('#main').scrollTo({ top: 0, behavior: KA.movimento.calmo() ? 'auto' : 'smooth' });
  });

  KA.views.semanal = {
    titulo: 'Semanal',
    seccao: 'journal',
    sub: () => u.plural(KA.dia.lista().filter((d) => d.semana).length, 'balanço escrito', 'balanços escritos'),
    abas: () => KA.views.journal.abas(),
    acoes() {
      if (!dui.meu()) return '';
      return `<button class="btn pri" data-balanco="${sem.de()}">${u.icon('lua')}${sem.balanco(sem.de()) ? 'Editar o balanço' : 'Fazer o balanço'}</button>`;
    },
    render() {
      if (KA.app._entrada || !seg) { seg = sem.de(); mostradas = PRIMEIRAS; }
      return pagina();
    },
    acao(nome) {
      const [a, v] = nome.split(':');
      if (a === 'semana') {
        const nova = v === '0' ? sem.de() : sem.mover(seg, Number(v));
        if (nova <= sem.de()) mostrar(nova, v === '0' ? '#view .se .di-data' : `#view [data-acao="${nome}"]`);
      } else if (a === 'mais') {
        const antes = mostradas;
        mostradas += PASSO;
        u.$('#seAntes').innerHTML = outras(di.dias());
        const novas = u.$$('#seAntes [data-semana]').slice(antes);
        if (!KA.movimento.calmo()) KA.movimento.cascata(novas, 0);
        if (novas[0]) novas[0].focus({ preventScroll: true });
      }
    }
  };
})(window.KA = window.KA || {});