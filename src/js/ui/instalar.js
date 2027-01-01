/* ==========================================================================
   INSTALAR — o terminal como aplicação no telemóvel.

   O terminal já é instalável (manifest.json e sw.js). Isto só convida:

   · Android, e Chrome ou Edge no computador: o navegador avisa que a
     instalação é possível (evento beforeinstallprompt). Guardamo-lo e
     mostramos o nosso botão "Instalar"; o toque abre a janela do sistema.
   · iPhone e iPad: o Safari não tem esse aviso. Mostramos o caminho:
     botão Partilhar → "Adicionar ao ecrã principal".

   No telemóvel aparece um convite em baixo, alguns segundos depois de
   abrir, uma vez; "Agora não" esconde-o durante duas semanas. Há sempre o
   botão "Instalar aplicação" na barra lateral enquanto for possível.
   Já instalado (aberto como aplicação), nada disto aparece.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const CHAVE = 'instalar-adiado';
  const PAUSA_DIAS = 14;

  let aviso = null;   // o evento beforeinstallprompt, quando o navegador o dá

  const instalado = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const eIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const eTelemovel = () => window.matchMedia('(max-width: 820px)').matches || navigator.maxTouchPoints > 1;
  const adiado = () => {
    const d = KA.Store.get(CHAVE);
    return d && (Date.now() - d) < PAUSA_DIAS * 86400000;
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    aviso = e;
    instalar.pintar();
    instalar.talvez();
  });
  window.addEventListener('appinstalled', () => {
    aviso = null;
    instalar.fecharConvite();
    instalar.pintar();
    u.toast('Kunanga Terminal instalado. Abre-o a partir do ecrã principal.');
  });

  const instalar = {
    /** É possível convidar a instalar neste navegador? */
    possivel() { return !instalado() && (!!aviso || eIOS()); },

    /** O botão da barra lateral e o do ecrã de entrada aparecem ou desaparecem. */
    pintar() {
      u.$$('[data-instalar]').forEach((b) => { b.hidden = !this.possivel(); });
    },

    /** No telemóvel, o convite em baixo, uma vez, alguns segundos depois de abrir. */
    talvez() {
      if (this._agendado || !this.possivel() || !eTelemovel() || adiado()) return;
      this._agendado = true;
      /* Não por cima da visita guiada nem de uma janela aberta: espera que fechem. */
      const tentar = (n) => {
        const ocupado = KA.guia.aDecorrer() || document.querySelector('.modal.on, #modal.on, .scrim.on, #resumoMes, #anoNovo');
        if (ocupado && n < 30) { setTimeout(() => tentar(n + 1), 4000); return; }
        if (this.possivel() && !adiado()) this.convite();
      };
      setTimeout(() => tentar(0), 4000);
    },

    /** Instalar já (Android/Chrome) ou mostrar o caminho (iPhone). */
    async pedir() {
      if (aviso) {
        const e = aviso;
        aviso = null;
        e.prompt();
        try { await e.userChoice; } catch (err) { /* o utilizador fechou */ }
        this.fecharConvite();
        this.pintar();
        return;
      }
      if (eIOS()) this.convite(true);
    },

    convite(soPassos) {
      this.fecharConvite();
      const ios = eIOS() && !aviso;
      const el = document.createElement('div');
      el.className = 'instalar-convite';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', 'Instalar o Kunanga Terminal');
      el.innerHTML = `
        <img src="icones/icon-192.png" alt="" width="44" height="44">
        <div class="ic-txt">
          <b>Instala o Kunanga Terminal</b>
          ${ios
            ? `<ol class="ic-passos">
                 <li>Toca em <span class="ic-ico" aria-label="Partilhar">${ICONE_PARTILHAR}</span> <b>Partilhar</b>, na barra do Safari.</li>
                 <li>Escolhe <b>Adicionar ao ecrã principal</b>.</li>
                 <li>Toca em <b>Adicionar</b>.</li>
               </ol>`
            : '<span>Abre num toque a partir do ecrã principal, em ecrã inteiro, como uma aplicação.</span>'}
        </div>
        <div class="ic-acoes">
          ${ios ? '' : '<button class="btn sm pri" data-ic-instalar>Instalar</button>'}
          <button class="btn sm ghost" data-ic-fechar>${ios && soPassos ? 'Fechar' : 'Agora não'}</button>
        </div>`;
      document.body.appendChild(el);
      requestAnimationFrame(() => el.classList.add('on'));
      /* O convite que aparece sozinho sai ao fim de 5 s, para não tapar os botões do ecrã
         (como o de entrar). Se a pessoa lhe tocar, fica até ela decidir. Quem carregou em
         "Instalar aplicação" pediu os passos: esse fica até ser fechado. */
      if (!soPassos) {
        const sair = setTimeout(() => {
          el.classList.remove('on');
          setTimeout(() => el.remove(), 400);
        }, 5000);
        el.addEventListener('pointerdown', () => clearTimeout(sair), { once: true });
      }
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-ic-instalar]')) this.pedir();
        if (e.target.closest('[data-ic-fechar]')) { KA.Store.set(CHAVE, Date.now()); this.fecharConvite(); }
      });
    },

    fecharConvite() {
      u.$$('.instalar-convite').forEach((el) => el.remove());
    },

    ligar() {
      document.addEventListener('click', (e) => {
        if (e.target.closest('[data-instalar]')) this.pedir();
      });
      this.pintar();
    }
  };

  /* O ícone de partilha do iOS: um quadrado aberto com uma seta para cima. */
  const ICONE_PARTILHAR = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';

  KA.instalar = instalar;
  instalar.ligar();
})(window.KA = window.KA || {});
