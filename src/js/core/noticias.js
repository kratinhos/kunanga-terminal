/* ==========================================================================
   NOTÍCIAS: o calendário económico do TradingView, no painel.

   É a janela que o TradingView oferece para pôr noutros sites, com a marca
   deles à vista (é a condição de uso). Corre num iframe: nenhum script deles
   entra no terminal, e a CSP só autoriza esse endereço em frame-src.

   Ao abrir, o TradingView recebe o endereço IP da pessoa e pode guardar um
   cookie seu (num teste a 27 de dezembro de 2026 guardou o `sp`). Por isso o
   calendário só carrega depois de a pessoa o pedir, e a escolha fica
   guardada neste navegador até o desligar.
   ========================================================================== */
(function (KA) {
  'use strict';

  const CHAVE = 'noticias:tradingview';
  const JANELA = 'https://www.tradingview-widget.com/embed-widget/events/';
  /* As economias das moedas que os alunos negoceiam. */
  const PAISES = 'us,eu,de,fr,gb,jp,ch,ca,au,nz,cn';

  let nestaVisita = false;   // navegação privada: a escolha vale só para esta visita

  function ligado() {
    try { return nestaVisita || localStorage.getItem(CHAVE) === '1'; } catch (e) { return nestaVisita; }
  }
  function ligar() {
    nestaVisita = true;
    try { localStorage.setItem(CHAVE, '1'); } catch (e) { /* fica nesta visita */ }
  }
  function desligar() {
    nestaVisita = false;
    try { localStorage.removeItem(CHAVE); } catch (e) { /* nada guardado */ }
  }

  /** O endereço da janela. Abre só com as notícias fortes ('1'); o filtro do próprio
      TradingView só sabe mostrar as fortes ou todas, e está dentro da janela. */
  function endereco({ claro = false } = {}) {
    const opcoes = {
      colorTheme: claro ? 'light' : 'dark', isTransparent: true, width: '100%', height: '100%',
      importanceFilter: '1', countryFilter: PAISES
    };
    return `${JANELA}?locale=br#${encodeURIComponent(JSON.stringify(opcoes))}`;
  }

  KA.noticias = { ligado, ligar, desligar, endereco };
})(window.KA = window.KA || {});
