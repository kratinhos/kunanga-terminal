/* ==========================================================================
   MARCA — o nome, as cores e o logotipo de cada academia.

   O terminal é o mesmo para todas as academias; o que muda é isto. Vem da
   tabela `academias` pela RPC pública `kd_marca` (só nome, slogan, cores e
   logotipo — nunca os dados de pagamento), e fica guardado neste navegador
   para o ecrã de entrada aparecer já com a marca, mesmo sem rede.

   Sem marca definida, vale a da Kunanga, que é a que vem no ficheiro.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const ORIGEM = { nome: 'Kunanga Academy', slogan: '', cor: '', cor2: '', logo: '' };
  const HEX = /^#[0-9a-f]{6}$/i;


  const marca = {
    _m: Object.assign({}, ORIGEM),
    _logoOrigem: null,

    nome() { return this._m.nome || ORIGEM.nome; },
    slogan() { return this._m.slogan || ''; },
    /** O logotipo da academia, ou o da Kunanga que vem no ficheiro. */
    logo() { return this._m.logo || this._logoOrigem || ''; },

    /** Lê a marca guardada e aplica-a já; depois atualiza-a da nuvem. */
    carregar() {
      const img = document.getElementById('logoMarca');
      if (img && !this._logoOrigem) this._logoOrigem = img.getAttribute('src');
      const id = KA.nuvem.academiaId();
      this.definir(id ? KA.Store.get('marca:' + id) : null);
      if (id) this.atualizar(id);
    },

    async atualizar(id) {
      try {
        const r = await fetch(`${KA.sessao.NUVEM.url}/rest/v1/rpc/kd_marca`, {
          method: 'POST',
          headers: { apikey: KA.sessao.NUVEM.chave, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_academia: id })
        });
        if (!r.ok) return;
        const m = await r.json();
        if (!m) return;
        KA.Store.set('marca:' + id, m);
        /* O nome guardado na configuração da nuvem ("Ligado a …") acompanha
           a marca: quando a academia muda de nome, muda aqui também. */
        if (m.nome && KA.nuvem.cfg && KA.nuvem.cfg.academiaId === id && KA.nuvem.cfg.academiaNome !== m.nome) {
          KA.nuvem.guardarConfig({ academiaNome: m.nome });
        }
        this.definir(m);
      } catch (e) { /* sem rede: fica a guardada */ }
    },

    /** Aplica uma marca (ou a de origem, com null). */
    definir(m) {
      this._m = Object.assign({}, ORIGEM, m || {});
      this.aplicar();
    },

    aplicar() {
      const raiz = document.documentElement.style;
      const { cor, cor2 } = this._m;
      /* Só as duas cores da academia vão para o <html>. Os tokens da marca
         (--brand, --brand-lt, o degradê…) derivam delas em tokens.css, e cada
         tema deriva-os à sua maneira. Escrever aqui --brand-lt diretamente,
         como antes, passava por cima do tema claro: o ciano do logo acabava
         como cor de texto sobre branco, a 1,6:1. */
      const marcaVars = ['--marca-cor', '--marca-cor2'];
      ['--brand', '--brand-deep', '--brand-lt', '--brand-grad', '--brand-soft', '--brand-line']
        .forEach((v) => raiz.removeProperty(v));
      if (HEX.test(cor || '')) {
        raiz.setProperty('--marca-cor', cor);
        raiz.setProperty('--marca-cor2', HEX.test(cor2 || '') ? cor2 : cor);
      } else {
        marcaVars.forEach((v) => raiz.removeProperty(v));
      }
      document.title = `${this.nome()} · Kunanga Terminal`;
      u.$$('[data-marca-nome]').forEach((el) => { el.textContent = this.nome(); });
      /* A frase da academia chega da nuvem depois de o ecrã de entrada estar
         desenhado: sem isto ficava a frase por omissão até à visita seguinte. */
      if (this.slogan()) u.$$('[data-marca-slogan]').forEach((el) => { el.textContent = this.slogan(); });
      const logo = this.logo();
      if (logo) u.$$('img[data-marca-logo], #logoMarca').forEach((el) => { el.src = logo; });
    }
  };

  KA.marca = marca;
})(window.KA = window.KA || {});
