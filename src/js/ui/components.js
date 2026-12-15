/* ==========================================================================
   COMPONENTS — fábricas de HTML e o controlador do modal.
   Qualquer vista compõe o seu ecrã com estas peças.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const ui = {};

  /* --- Peças --------------------------------------------------------------*/

  /**
   * Marca de explicação. O aluno não tem de saber o que é um "profit factor" —
   * a definição fica ao lado do número, a um toque de distância.
   */
  ui.info = (texto) => texto
    ? `<button type="button" class="info" data-dica="${u.esc(texto)}" aria-label="${u.esc(texto)}">
         <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
           <circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.6" r=".9" fill="currentColor"/>
         </svg></button>`
    : '';

  /**
   * Cartão de indicador. Um número domina o cartão; o rótulo e a nota ficam
   * discretos à volta. `destaque` dá-lhe o tamanho maior.
   */
  ui.kpi = ({ rotulo, valor, sufixo, nota, icone, cor, dica, destaque }) => `
    <article class="kpi${destaque ? ' destaque' : ''}">
      <div class="lbl">${icone ? u.icon(icone) : ''}${u.esc(rotulo)}${ui.info(dica)}</div>
      <div class="val ${cor || ''}">${valor}${sufixo ? `<small>${u.esc(sufixo)}</small>` : ''}</div>
      ${nota ? `<div class="dlt">${nota}</div>` : ''}
    </article>`;

  /** Número solto com rótulo e explicação — usado nas faixas de estatísticas. */
  ui.stat = ({ rotulo, valor, cor, dica }) => `
    <div class="stat">
      <div class="k">${u.esc(rotulo)}${ui.info(dica)}</div>
      <div class="v ${cor || ''}">${valor}</div>
    </div>`;

  /** Painel com cabeçalho. */
  ui.panel = ({ titulo, meta, corpo, acoes, flush }) => `
    <section class="panel">
      <div class="phead">
        <h3>${u.esc(titulo)}</h3>
        ${meta ? `<span class="meta">${meta}</span>` : ''}
        ${acoes ? `<div class="row push">${acoes}</div>` : ''}
      </div>
      <div class="pbody${flush ? ' flush' : ''}">${corpo}</div>
    </section>`;

  /** Meta com barra de progresso. */
  ui.meta = ({ nome, feito, alvo, pct, done, unidade }) => `
    <div class="goal ${done ? 'done' : ''}">
      <div class="top">
        <b>${u.esc(nome)}</b>
        <span class="n">${u.fmt(feito, 0)} / ${u.fmt(alvo, 0)}${unidade ? ' ' + u.esc(unidade) : ''}</span>
      </div>
      <span class="bar ${done ? 'win' : ''}"><i style="width:${pct.toFixed(1)}%"></i></span>
    </div>`;

  /** Ecrã vazio com ação. */
  ui.vazio = ({ titulo, texto, acao }) => `
    <div class="empty">
      ${KA.pensador ? KA.pensador.html('pequeno') : u.icon('empty')}
      <h4>${u.esc(titulo)}</h4>
      <p>${u.esc(texto)}</p>
      ${acao || ''}
    </div>`;

  ui.etiquetaR = (r) => `<span class="rpill ${r >= 0 ? 'p' : 'n'}">${u.R(r)}</span>`;

  ui.ativo = (codigo) => `<span class="symb"><i>${u.esc(codigo)}</i></span>`;

  ui.tagPagamento = (estado) => {
    const cls = estado === 'Pago' ? 'g' : estado === 'Parcial' ? 'w' : estado === 'Isento' ? 'b' : 'r';
    return `<span class="tag ${cls}">${u.esc(estado || 'Pendente')}</span>`;
  };

  ui.estadoTag = (estado) => {
    const cls = estado === 'Lido' ? 'g' : estado === 'Em progresso' ? 'w' : '';
    return `<span class="tag ${cls}">${u.esc(estado)}</span>`;
  };

  /** Campo de captura de ecrã, com pré-visualização. */
  ui.campoImagem = (id, valor) => `
    <div class="fgroup">
      <label for="${id}-file">Captura de ecrã</label>
      <input type="file" id="${id}-file" accept="image/*" class="sr-only">
      <div id="${id}-alvo">${valor ? ui.preview(id, valor) : `
        <label class="zone" for="${id}-file">
          ${u.icon('image')}<span style="display:block;margin-top:6px">Escolher imagem do gráfico</span>
        </label>`}</div>
    </div>`;

  ui.preview = (id, src) => `
    <div class="shot">
      ${KA.imagens ? KA.imagens.tag(src, "Captura de ecrã do gráfico") : `<img src="${u.src(src)}" alt="">`}
      <button type="button" data-limpar="${id}">Remover</button>
    </div>`;

  /** Liga o campo de imagem ao estado de um formulário. */
  ui.ligarImagem = (id, dados, campo) => {
    const input = u.$('#' + id + '-file');
    const alvo = u.$('#' + id + '-alvo');
    if (!input) return;
    input.addEventListener('change', async () => {
      try {
        const dataUrl = await u.lerImagem(input.files[0]);
        dados[campo] = KA.imagens ? await KA.imagens.guardar(dataUrl) : dataUrl;
        alvo.innerHTML = ui.preview(id, dados[campo]);
        if (KA.imagens) KA.imagens.pintar(alvo);
      } catch (e) { u.toast(e.message); }
    });
    alvo.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-limpar]');
      if (!b) return;
      dados[campo] = null;
      input.value = '';
      alvo.innerHTML = `<label class="zone" for="${id}-file">${u.icon('image')}
        <span style="display:block;margin-top:6px">Escolher imagem do gráfico</span></label>`;
    });
  };

  ui.opcoes = (lista, selecionado) => lista
    .map((o) => `<option value="${u.esc(o)}"${o === selecionado ? ' selected' : ''}>${u.esc(o)}</option>`).join('');

  /* --- Modal --------------------------------------------------------------*/
  let aoFechar = null, quemAbriu = null;

  ui.modal = ({ titulo, sub, corpo, rodape, aoMontar, classe, olho, acoes, foco, aoFechar: depois }) => {
    const m = u.$('#modal');
    aoFechar = depois || null;
    if (!m.classList.contains('on')) quemAbriu = document.activeElement;
    m.innerHTML = `
      <div class="sheet ${classe || ''}" role="dialog" aria-modal="true" aria-label="${u.esc(titulo)}">
        <div class="shead">
          <div>${olho ? `<span class="eyebrow">${u.esc(olho)}</span>` : ''}<h3>${u.esc(titulo)}</h3>${sub ? `<p>${u.esc(sub)}</p>` : ''}</div>
          ${acoes || ''}
          <button class="x" data-fechar aria-label="Fechar">${u.icon('x', 15)}</button>
        </div>
        <div class="sbody">${corpo}</div>
        ${rodape ? `<div class="sfoot">${rodape}</div>` : ''}
      </div>`;
    m.classList.add('on');
    document.body.style.overflow = 'hidden';
    if (aoMontar) aoMontar(m);
    if (KA.imagens) KA.imagens.pintar(m);
    /* `foco`: numa janela de botões, o primeiro campo pode estar no fim e puxava a página para lá. */
    const primeiro = m.querySelector(foco || 'input, select, textarea');
    if (primeiro) primeiro.focus();
  };

  ui.fechar = () => {
    const m = u.$('#modal'), folha = m.querySelector('.sheet'), topo = m.scrollTop;
    const aberta = m.classList.contains('on');
    m.classList.remove('on');
    if (aberta) KA.movimento.fecharJanela(folha, topo);
    m.innerHTML = '';
    document.body.style.overflow = '';
    /* Quem usa o teclado volta ao botão que abriu a janela. */
    if (aberta && quemAbriu && quemAbriu !== document.body && quemAbriu.isConnected) quemAbriu.focus({ preventScroll: true });
    quemAbriu = null;
    if (aoFechar) { const f = aoFechar; aoFechar = null; f(); }
  };

  /**
   * Confirmação. Por omissão é destrutiva ("Apagar"); `opcoes` muda o botão
   * e o texto para confirmações que não apagam nada.
   */
  ui.confirmar = (titulo, texto, aoConfirmar, opcoes) => {
    const o = Object.assign({ botao: 'Apagar', classe: 'danger', corpo: 'Esta ação não pode ser desfeita.', manter: 'Manter' }, opcoes);
    ui.modal({
      titulo, sub: texto,
      corpo: `<p class="small">${u.esc(o.corpo)}</p>`,
      rodape: `<button class="btn ${o.classe}" data-sim>${u.esc(o.botao)}</button>
               <button class="btn ghost" data-fechar>${u.esc(o.manter)}</button>`,
      aoMontar: (m) => m.querySelector('[data-sim]').addEventListener('click', () => {
        ui.fechar(); aoConfirmar();
      })
    });
  };

  /* Fecho por clique fora, botão ou Escape. */
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-fechar]') || e.target.id === 'modal') ui.fechar();
  });
  document.addEventListener('keydown', (e) => {
    const m = u.$('#modal');
    if (!m.classList.contains('on')) return;
    if (e.key === 'Escape') ui.fechar();
    /* Com uma janela aberta, o Tab anda só dentro dela. */
    if (e.key === 'Tab') {
      const l = u.$$('a[href], button, input, select, textarea, [tabindex="0"]', m).filter((x) => !x.disabled && !x.closest('[inert]') && x.getClientRects().length);
      const fim = e.shiftKey ? l[0] : l[l.length - 1];
      if (l.length && (document.activeElement === fim || !m.contains(document.activeElement))) {
        e.preventDefault();
        (e.shiftKey ? l[l.length - 1] : l[0]).focus();
      }
    }
  });

  KA.ui = ui;
})(window.KA = window.KA || {});
