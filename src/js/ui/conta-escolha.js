/* ==========================================================================
   ESCOLHA DE CONTA — o mesmo seletor no registo manual, na importação de
   ficheiros e na ligação MT5. Tem sempre a opção de acrescentar uma conta
   ali mesmo, sem sair do formulário.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, ct = KA.contasTrading;
  const NOVA = '__nova';

  const opcoes = (valor) => ct.lista().map((c) =>
    `<option value="${u.esc(c.id)}"${c.id === valor ? ' selected' : ''}>${u.esc(c.nome)}${c.tipo ? ' · ' + u.esc(c.tipo) : ''}</option>`).join('');

  KA.contaEscolha = {
    /**
     * @param {string} p      prefixo dos ids (um por formulário)
     * @param {string} valor  a conta escolhida
     * @param {object} [o]    { rotulo, semConta: texto da opção vazia }
     */
    html(p, valor, o) {
      const op = o || {};
      return `<div class="fgroup conta-escolha" data-conta-escolha="${p}">
        <label for="${p}Conta">${u.esc(op.rotulo || 'Conta')}</label>
        <select id="${p}Conta" class="inp">
          <option value="">${u.esc(op.semConta || 'Sem conta')}</option>
          ${opcoes(valor)}
          <option value="${NOVA}">+ Adicionar conta…</option>
        </select>
        <div class="conta-nova" id="${p}Nova" hidden>
          <div class="two">
            <div class="fgroup"><label for="${p}NNome">Nome da conta</label>
              <input id="${p}NNome" class="inp" placeholder="FTMO 100k, XM real…" autocomplete="off"></div>
            <div class="fgroup"><label for="${p}NTipo">Tipo</label>
              <select id="${p}NTipo" class="inp">${ui.opcoes(ct.TIPOS, 'Real')}</select></div>
          </div>
          <div class="two">
            <div class="fgroup"><label for="${p}NCorretora">Corretora ou mesa</label>
              <input id="${p}NCorretora" class="inp" placeholder="opcional" autocomplete="off"></div>
            <div class="fgroup"><label for="${p}NNumero">Número da conta</label>
              <input id="${p}NNumero" class="inp num" placeholder="opcional" inputmode="numeric" autocomplete="off"></div>
          </div>
          <div class="row"><button type="button" class="btn sm pri" data-conta-criar>Adicionar conta</button>
            <button type="button" class="btn sm ghost" data-conta-cancelar>Cancelar</button>
            <span class="msg" id="${p}NErro" data-tom="erro" aria-live="polite"></span></div>
        </div>
      </div>`;
    },

    /** Liga o seletor: mostra o mini-formulário e cria a conta. aoMudar(id) é chamado com a conta escolhida. */
    ligar(raiz, p, aoMudar) {
      const sel = u.$('#' + p + 'Conta', raiz), caixa = u.$('#' + p + 'Nova', raiz);
      if (!sel) return;
      let anterior = sel.value;
      sel.addEventListener('change', () => {
        if (sel.value === NOVA) { caixa.hidden = false; u.$('#' + p + 'NNome', raiz).focus(); return; }
        caixa.hidden = true; anterior = sel.value;
        if (aoMudar) aoMudar(sel.value);
      });
      caixa.addEventListener('click', (e) => {
        if (e.target.closest('[data-conta-cancelar]')) { caixa.hidden = true; sel.value = anterior; return; }
        if (!e.target.closest('[data-conta-criar]')) return;
        const v = (s) => u.$('#' + p + s, raiz).value;
        try {
          const c = ct.nova({ nome: v('NNome'), tipo: v('NTipo'), corretora: v('NCorretora'), numero: v('NNumero') });
          KA.state.guardar();
          sel.innerHTML = `<option value="">Sem conta</option>${opcoes(c.id)}<option value="${NOVA}">+ Adicionar conta…</option>`;
          sel.value = c.id; anterior = c.id;
          caixa.hidden = true;
          ['NNome', 'NCorretora', 'NNumero'].forEach((s) => { u.$('#' + p + s, raiz).value = ''; });
          u.toast(`Conta "${c.nome}" adicionada.`);
          if (aoMudar) aoMudar(c.id);
        } catch (err) { u.$('#' + p + 'NErro', raiz).textContent = err.message; }
      });
    },

    valor(raiz, p) {
      const sel = u.$('#' + p + 'Conta', raiz);
      return sel && sel.value !== NOVA ? sel.value : '';
    }
  };
})(window.KA = window.KA || {});
