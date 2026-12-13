/* ==========================================================================
   VISTA: MESAS. As mesas proprietárias e as corretoras que o terminal acompanha.

   Abre-se pelo separador das Contas. A lista vem de conhecer/parceiros.json,
   a mesma da página inicial: com afiliação, o cartão leva a cor da mesa e, se
   já os houver, o código e o link; sem ela, carregar no cartão cria a conta.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state, ct = KA.contasTrading;
  const PLATAFORMA = { mt5: 'MT5', mt4: 'MT4', ctrader: 'cTrader', ninjatrader: 'NinjaTrader', tradovate: 'Tradovate', tradingview: 'TradingView', csv: 'Importar ficheiro' };
  const FORA = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';

  const limpo = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  /** As contas que a pessoa já tem nesta mesa, pelo que escreveu na corretora ou no nome. */
  const contasDe = (m) => ct.lista().filter((c) => limpo(c.corretora + ' ' + c.nome).includes(limpo(m.nome)));
  const porNome = (nome) => [...KA.parceiros.mesas, ...KA.parceiros.corretoras].find((m) => m.nome === nome);

  const simbolo = (m) => (m.logo ? `<img class="ms-logo" src="/conhecer/img/parceiros/${u.esc(m.logo)}" alt="" width="56" height="56">`
    : `<span class="ms-logo ms-letra" aria-hidden="true">${u.esc(m.nome.charAt(0))}</span>`);
  const plataformas = (m) => `<span class="ms-plats">${m.plataformas.map((p) =>
    `<img src="/conhecer/img/blocos/${p}.webp" alt="${PLATAFORMA[p]}" title="${PLATAFORMA[p]}" width="22" height="22">`).join('')}</span>`;
  const tens = (m) => { const n = contasDe(m).length; return n ? `Já tens ${u.plural(n, 'conta')}` : ''; };

  function comCodigo(m) {
    const a = m.afiliado, ja = tens(m);
    const codigo = a.brevemente ? `<p class="ms-codigo"><i></i><span>Brevemente</span></p>`
      : a.codigo ? `<button type="button" class="ms-codigo" data-codigo="${u.esc(a.codigo)}" aria-label="Copiar o código ${u.esc(a.codigo)} da ${u.esc(m.nome)}">
        <i></i><span>Código <b>${u.esc(a.codigo)}</b>${a.desconto ? ` · menos ${u.esc(a.desconto)}` : ''}</span><em>Copiar</em></button>` : plataformas(m);
    return `<article class="ms-cartao ms-afil" style="--cor:${u.esc(a.cor)}">
      <span class="ms-laco">${m.parceira ? 'Parceira' : 'Afiliada'}</span>
      ${simbolo(m)}
      <h4>${u.esc(m.nome)}</h4>
      ${codigo}
      <div class="ms-acoes">${a.link ? `<a class="btn sm" href="${u.esc(a.link)}" target="_blank" rel="sponsored noopener">Abrir conta na mesa${FORA}</a>` : ''}
        <button type="button" class="btn sm ghost" data-mesa="${u.esc(m.nome)}">${ja || 'Já tenho conta'}</button></div>
    </article>`;
  }

  const semCodigo = (m) => `<button type="button" class="ms-cartao" data-mesa="${u.esc(m.nome)}">
      ${simbolo(m)}<b>${u.esc(m.nome)}</b>${plataformas(m)}<small>${tens(m) || 'Juntar a minha conta'}</small></button>`;

  KA.views.mesas = {
    titulo: 'Mesas',
    seccao: 'contas',
    sub: () => `${KA.parceiros.mesas.length} mesas e ${KA.parceiros.corretoras.length} corretoras`,
    abas: () => KA.views.contas.abas(),
    acoes: () => `<button class="btn pri" data-acao="nova">${u.icon('plus')}Nova conta</button>`,

    render() {
      const l = KA.parceiros.mesas, afil = l.filter((m) => m.afiliado), outras = l.filter((m) => !m.afiliado);
      return `<div class="ms">
        <header class="ms-cab"><span>${u.icon('edificio', 20)}</span>
          <h3>Acompanha a tua avaliação</h3>
          <p>Escolhe a mesa, junta a conta e as regras, e o terminal mostra o que falta para passar e quanto ainda podes perder.</p></header>
        <div class="ms-grelha ms-duas" data-passo="65">${afil.map(comCodigo).join('')}</div>
        <p class="ms-nota">Os botões «Abrir conta na mesa» são links de afiliado: a Kunanga Academy recebe uma comissão se comprares por eles. Os descontos mudam, confirma o valor antes de pagar. Uma avaliação é paga e podes perdê-la.</p>
        <h3 class="ms-sub">Outras mesas</h3>
        <div class="ms-grelha ms-tres" data-passo="65">${outras.map(semCodigo).join('')}</div>
        <h3 class="ms-sub">Corretoras</h3>
        <div class="ms-grelha ms-tres">${KA.parceiros.corretoras.map(semCodigo).join('')}</div>
        <p class="ms-nota">A tua não está aqui? <button class="lig" data-acao="nova">Cria a conta à mão</button>. Os ícones pequenos são as plataformas que o terminal sabe ler. Os nomes e os símbolos pertencem a cada empresa, e estar nesta página não quer dizer que haja parceria.</p>
      </div>`;
    },

    montar(el) {
      el.addEventListener('click', (e) => {
        const c = e.target.closest('[data-codigo]'), b = e.target.closest('[data-mesa]');
        if (c) return this.copiar(c);
        if (!b) return;
        const m = porNome(b.dataset.mesa);
        if (contasDe(m).length) return KA.app.ir('contas');
        KA.views.contas.editarConta(null, { corretora: m.nome, plataforma: ct.PLATAFORMAS.find((p) => p.toLowerCase() === m.plataformas[0]) || 'Outra', tipo: KA.parceiros.mesas.includes(m) ? 'Avaliação' : 'Real' });
      });
    },

    async copiar(b) {
      const diz = b.querySelector('em');
      try { await navigator.clipboard.writeText(b.dataset.codigo); } catch { u.toast(`O código é ${b.dataset.codigo}.`); return; }
      diz.textContent = 'Copiado';
      KA.movimento.trocar(diz);
      u.toast(`Código ${b.dataset.codigo} copiado.`);
      setTimeout(() => { if (diz.isConnected) diz.textContent = 'Copiar'; }, 2000);
    },

    acao(nome) { if (nome === 'nova') KA.views.contas.editarConta(null); }
  };
})(window.KA = window.KA || {});