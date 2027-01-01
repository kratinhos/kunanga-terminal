/* ==========================================================================
   AVISOS: o cartão flutuante com as ofertas de prop firms.

   Os avisos criam-se no painel do serviço Kunanga Alertas (repositório
   kunanga-alertas). O código do cartão é uma cópia servida por este site,
   em avisos-cartao.js: a sessão está no localStorage, por isso nenhum script
   de outro domínio entra aqui, e a CSP só autoriza o serviço em connect-src.

   O serviço recebe um identificador aleatório deste navegador e o que a
   pessoa fez com cada aviso. Não recebe o nome, o email nem dados da conta.
   ========================================================================== */
(function (KA) {
  'use strict';

  const CHAVE = 'avisos:ofertas';
  const SERVICO = 'https://kunanga-alertas.kukulatech.workers.dev';
  const PLATAFORMA = { platform: 'terminal', key: 'kn_pub_3b3fafc7904850921f02d728be38fd02' };   // pública
  /* O serviço só responde a este endereço. */
  const SITIO = 'terminal.kunangacourse.com';
  /* O cartão já se desvia dos menus e das barras fixas. */
  const NAO_TAPAR = ['.chartwrap', '#colContas', '#colDia', 'iframe', '[role="dialog"]', '#toast'];

  let aceso = false, pedido = null;

  function querer() {
    try { return localStorage.getItem(CHAVE) !== '0'; } catch (e) { return true; }
  }

  function codigo() {
    return pedido || (pedido = new Promise((feito, erro) => {
      const s = document.createElement('script');
      s.src = '/avisos-cartao.js';
      s.onload = feito;
      s.onerror = () => { pedido = null; erro(new Error('avisos-cartao.js')); };
      document.head.appendChild(s);
    }));
  }

  /** Chamado quando a pessoa entra. Sem serviço ou sem rede, o terminal segue sem avisos. */
  function ligar() {
    if (aceso || !querer() || location.hostname !== SITIO) return;
    aceso = true;
    codigo().then(() => {
      if (aceso) window.KunangaAlerts.init({ endpoint: SERVICO, ...PLATAFORMA, avoid: NAO_TAPAR });
    }).catch(() => { aceso = false; });
  }

  /** Chamado quando a sessão acaba. */
  function desligar() {
    aceso = false;
    if (window.KunangaAlerts) window.KunangaAlerts.destroy();
  }

  function escolher(sim) {
    try { if (sim) localStorage.removeItem(CHAVE); else localStorage.setItem(CHAVE, '0'); } catch (e) { /* vale só nesta visita */ }
    if (sim) ligar(); else desligar();
  }

  KA.avisos = { querer, ligar, desligar, escolher };
})(window.KA = window.KA || {});
