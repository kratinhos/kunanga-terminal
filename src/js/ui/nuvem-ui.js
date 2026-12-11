/* ==========================================================================
   UI DA NUVEM — configurar a ligação e sincronizar.
   Um botão só, no topo, visível para os dois papéis.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui;

  const nuvemUI = {
    /** Botão de estado, desenhado no cabeçalho. */
    botao() {
      const n = KA.nuvem;
      const cls = { desligado: 'por-ligar', pronto: 'on', 'a-sincronizar': 'a-sync', erro: 'erro' }[n.estado] || '';
      const titulo = {
        desligado: 'Demonstração, sem nuvem',
        pronto: n.ultimaSync ? 'Sincronizado às ' + n.ultimaSync.slice(11, 16) : 'Ligado. Sincronizar agora',
        'a-sincronizar': 'A sincronizar…',
        erro: 'Erro: ' + n.ultimoErro
      }[n.estado];
      return `<button class="btn ghost nuvem-btn ${cls}" data-nuvem title="${u.esc(titulo)}"
        aria-label="${u.esc(titulo)}">${u.icon('nuvem', 15)}</button>`;
    },

    abrir() {
      const n = KA.nuvem;
      if (KA.state.eDemo()) {
        u.toast('Na demonstração nada sai deste navegador. Entra com a conta da tua academia para sincronizar.');
        return;
      }
      if (!n.ativa()) { u.toast('A sessão terminou. Volta a entrar.'); return; }
      this.sincronizar();
    },

    async sincronizar() {
      const n = KA.nuvem;
      u.toast('A sincronizar…');
      if (KA.Auth.papel()) KA.app.render(true); else KA.login.mostrar();
      try {
        const r = await n.sincronizar();
        if (KA.Auth.papel()) KA.app.render(true); else KA.login.mostrar();
        ui.modal({
          titulo: 'Sincronizado',
          sub: `${r.enviados} documento(s) enviados`,
          corpo: r.mudancas.length
            ? `<ul class="lista-mudancas">${r.mudancas.map((x) => `<li>${u.esc(x)}</li>`).join('')}</ul>`
            : '<p class="small">Nada de novo do outro lado.</p>',
          rodape: `<button class="btn pri" data-fechar>Fechar</button>
                   <button class="btn ghost push" data-config>Definições da ligação</button>`,
          aoMontar: (m) => m.querySelector('[data-config]').addEventListener('click', () => {
            ui.fechar(); this.configurar();
          })
        });
      } catch (e) {
        if (KA.Auth.papel()) KA.app.render(true); else KA.login.mostrar();
        ui.modal({
          titulo: 'Não foi possível sincronizar',
          sub: e.message,
          corpo: `<p class="small">Verifica a ligação à internet. O que registaste continua guardado
            neste navegador e sobe na próxima sincronização. Se a sessão terminou, sai e volta a entrar.</p>`,
          rodape: `<button class="btn" data-config>Ver a ligação</button>
                   <button class="btn ghost" data-fechar>Fechar</button>`,
          aoMontar: (m) => m.querySelector('[data-config]').addEventListener('click', () => {
            ui.fechar(); this.configurar();
          })
        });
      }
    },

    /** A ligação desta conta: a academia, o link para os alunos e a sessão. */
    configurar() {
      const n = KA.nuvem;
      const eu = KA.sessao.utilizador();
      const link = n.linkLigacao();
      ui.modal({
        titulo: 'Ligação à academia',
        sub: (n.cfg && n.cfg.academiaNome) || 'Academia',
        corpo: `
          <div class="dl">
            <div><dt>Conta</dt><dd>${u.esc(eu ? eu.email : '—')}</dd></div>
            <div><dt>Última sincronização</dt><dd>${n.ultimaSync ? u.dataCurta(n.ultimaSync.slice(0, 10)) + ' ' + n.ultimaSync.slice(11, 16) : '—'}</dd></div>
          </div>
          ${KA.Auth.eMentor() && link ? `
          <div class="fgroup mt-4">
            <span class="flabel">Link para os alunos ligarem o terminal</span>
            <input class="inp num" id="nLink" readonly value="${u.esc(link)}">
            <span class="small">Vai em cada mensagem de credenciais. Abri-lo uma vez basta.</span>
          </div>` : ''}
          <p class="small mt-3">Os dados ficam numa base de dados com regras por conta: cada aluno
            só recebe o que é dele, e o mentor só vê a sua academia.</p>`,
        rodape: `<button class="btn pri" data-fechar>Fechar</button>
                 ${KA.Auth.eMentor() && link ? '<button class="btn" data-copiar-link>Copiar link</button>' : ''}
                 <button class="btn ghost push" data-sair>Sair da conta</button>`,
        aoMontar: (m) => {
          const c = m.querySelector('[data-copiar-link]');
          if (c) c.addEventListener('click', () => {
            if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => u.toast('Link copiado.'));
            else { u.$('#nLink', m).select(); u.toast('Seleciona e copia com Ctrl+C.'); }
          });
          m.querySelector('[data-sair]').addEventListener('click', () => ui.fechar());
        }
      });
    }
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-nuvem]')) nuvemUI.abrir();
  });

  KA.nuvemUI = nuvemUI;
})(window.KA = window.KA || {});
