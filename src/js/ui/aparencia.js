/* ==========================================================================
   APARÊNCIA — o fundo, o tipo e o tamanho de letra e a moeda das contas.

   Como o tema, fica neste aparelho e aplica-se com atributos no <html>
   (data-fundo, data-letra, data-tamanho). A moeda só muda o símbolo com que
   os valores aparecem: são os da corretora, sem conversão.
   ========================================================================== */
(function (KA) {
  'use strict';

  const CHAVE = 'aparencia';
  const OPCOES = {
    fundo: [['liso', 'Liso'], ['pontos', 'Pontos'], ['grelha', 'Grelha'], ['luz', 'Luz']],
    letra: [['geist', 'Geist'], ['inter', 'Inter'], ['instrument', 'Instrument Sans'], ['sistema', 'Do aparelho'], ['mono', 'Monoespaçada']],
    tamanho: [['pequeno', 'Pequeno'], ['normal', 'Normal'], ['grande', 'Grande']],
    moeda: [['USD', 'Dólar ($)'], ['EUR', 'Euro (€)'], ['GBP', 'Libra (£)'], ['AOA', 'Kwanza (Kz)'], ['BRL', 'Real (R$)']]
  };
  const PADRAO = { fundo: 'liso', letra: 'geist', tamanho: 'normal', moeda: 'USD' };
  const valido = (campo, v) => (OPCOES[campo] || []).some(([x]) => x === v);

  const aparencia = {
    OPCOES,
    atual: Object.assign({}, PADRAO),

    iniciar() {
      const g = KA.Store.get(CHAVE) || {};
      this.atual = Object.assign({}, PADRAO);
      Object.keys(PADRAO).forEach((c) => { if (valido(c, g[c])) this.atual[c] = g[c]; });
      this.aplicar();
    },

    aplicar() {
      const h = document.documentElement;
      ['fundo', 'letra', 'tamanho'].forEach((c) => {
        if (this.atual[c] === PADRAO[c]) h.removeAttribute('data-' + c);
        else h.setAttribute('data-' + c, this.atual[c]);
      });
    },

    mudar(campo, valor) {
      if (!valido(campo, valor)) return;
      this.atual[campo] = valor;
      KA.Store.set(CHAVE, this.atual);
      this.aplicar();
      // Os gráficos e os valores em dinheiro foram desenhados com o que havia antes.
      if (KA.app && KA.app.atual && KA.views[KA.app.atual]) KA.app.render(true);
    },

    /** Um valor em dinheiro com o símbolo da moeda escolhida, sem casas decimais. */
    dinheiro(n, fmt) {
      const v = fmt(Math.abs(n || 0), 0), s = n < 0 ? '−' : '';
      switch (this.atual.moeda) {
        case 'EUR': return `${s}${v} €`;
        case 'GBP': return `${s}£${v}`;
        case 'AOA': return `${s}${v} Kz`;
        case 'BRL': return `${s}R$ ${v}`;
        default: return `${s}$${v}`;
      }
    }
  };

  KA.aparencia = aparencia;
})(window.KA = window.KA || {});
