/* ==========================================================================
   CONSENTIMENTO — o banner de cookies, e o que só carrega com autorização.

   O terminal não usa cookies de publicidade nem de estatística. Guarda no
   navegador só o necessário para funcionar (a sessão, os registos e as
   preferências), e isso não precisa de autorização.

   O que precisa: os pedidos a serviços de terceiros, que ficam a saber o
   endereço IP de quem visita. São dois, e só carregam depois de "Aceitar":
     · os tipos de letra do Google Fonts (terminal e páginas públicas);
     · as animações GSAP, do cdnjs (página de apresentação).
   Quem recusa vê tudo na mesma, com a letra do sistema e sem animações.

   Usado em três sítios: o terminal (embutido pelo build.mjs), a página de
   apresentação (embutido pelo conhecer/gerar.mjs) e as páginas legais.
   ========================================================================== */
(function () {
  'use strict';

  var CHAVE = 'kt-consentimento';
  var VERSAO = 1;
  var FONTES = 'https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap';
  var PRIVACIDADE = '/privacidade/#cookies';
  var espera = [];

  function ler() {
    try {
      var v = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      return v && v.versao === VERSAO ? v.escolha : null;
    } catch (e) { return null; }
  }
  function gravar(escolha) {
    try {
      localStorage.setItem(CHAVE, JSON.stringify({ escolha: escolha, versao: VERSAO, data: new Date().toISOString().slice(0, 10) }));
    } catch (e) { /* navegação privada: a escolha vale só para esta visita */ }
  }

  function carregarFontes() {
    if (document.getElementById('kt-fontes')) return;
    var l = document.createElement('link');
    l.id = 'kt-fontes'; l.rel = 'stylesheet'; l.href = FONTES;
    document.head.appendChild(l);
  }

  /** Carrega um script de terceiros e chama `depois` quando estiver pronto.
      Com `integridade` (SRI), o browser recusa o ficheiro se o CDN o mudar. */
  function script(src, depois, integridade) {
    var s = document.createElement('script');
    s.src = src; s.async = false;
    if (integridade) { s.integrity = integridade; s.crossOrigin = 'anonymous'; }
    if (depois) s.onload = depois;
    document.head.appendChild(s);
  }

  var ESTILO = '\
#kt-cookies{position:fixed;left:16px;bottom:16px;z-index:2147483000;max-width:420px;padding:18px 18px 16px;border-radius:14px;\
background:var(--panel,#0E1528);color:var(--ink,#F3F5FA);border:1px solid var(--edge,var(--line,rgba(255,255,255,.14)));\
box-shadow:0 24px 60px -20px rgba(0,0,0,.6);font:14px/1.55 var(--sans,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif)}\
#kt-cookies b{display:block;font-size:15px;margin-bottom:6px}\
#kt-cookies p{margin:0;color:var(--mute,rgba(226,232,245,.75))}\
#kt-cookies a{color:inherit;text-decoration:underline;text-underline-offset:2px}\
#kt-cookies .kt-c-botoes{display:flex;gap:10px;margin-top:14px}\
#kt-cookies button{flex:1;padding:10px 14px;border-radius:9px;font:600 14px/1 inherit;font-family:inherit;cursor:pointer;\
border:1px solid var(--edge,var(--line,rgba(255,255,255,.18)));background:transparent;color:inherit}\
#kt-cookies button:hover{border-color:currentColor}\
#kt-cookies button:focus-visible{outline:2px solid var(--brand,#0A62E4);outline-offset:2px}\
@media (max-width:520px){#kt-cookies{left:12px;right:12px;bottom:12px;max-width:none}}';

  function fechar() { var b = document.getElementById('kt-cookies'); if (b) b.remove(); }

  function mostrar() {
    if (document.getElementById('kt-cookies')) return;
    if (!document.getElementById('kt-cookies-estilo')) {
      var st = document.createElement('style'); st.id = 'kt-cookies-estilo'; st.textContent = ESTILO;
      document.head.appendChild(st);
    }
    var b = document.createElement('div');
    b.id = 'kt-cookies';
    b.setAttribute('role', 'dialog');
    b.setAttribute('aria-labelledby', 'kt-c-tit');
    b.innerHTML = '<b id="kt-c-tit">Cookies e privacidade</b>'
      + '<p>Guardamos no teu navegador só o necessário para o terminal funcionar: a sessão e as preferências. '
      + 'Se aceitares, carregamos também os tipos de letra do Google Fonts e as animações do cdnjs. Esses serviços ficam a saber o teu endereço IP. '
      + '<a href="' + PRIVACIDADE + '">Política de Privacidade</a></p>'
      + '<div class="kt-c-botoes"><button type="button" data-kt-c="recusado">Recusar</button>'
      + '<button type="button" data-kt-c="aceite">Aceitar</button></div>';
    b.addEventListener('click', function (e) {
      var alvo = e.target.closest('[data-kt-c]');
      if (alvo) api.escolher(alvo.getAttribute('data-kt-c'));
    });
    document.body.appendChild(b);
  }

  var api = {
    /** 'aceite', 'recusado' ou null (ainda não escolheu). */
    estado: ler,
    /** Corre `fn` quando houver autorização para serviços de terceiros: já, ou quando a pessoa aceitar. */
    comAutorizacao: function (fn) { if (ler() === 'aceite') fn(); else espera.push(fn); },
    script: script,
    escolher: function (escolha) {
      gravar(escolha);
      fechar();
      if (escolha === 'aceite') { carregarFontes(); espera.splice(0).forEach(function (f) { f(); }); }
      else if (document.getElementById('kt-fontes')) location.reload();   // retirar o que já estava carregado
    },
    /** Volta a mostrar o banner (ligação "Preferências de cookies"). */
    abrir: mostrar
  };
  window.KTConsentimento = api;

  if (ler() === 'aceite') carregarFontes();
  var arrancar = function () { if (!ler()) mostrar(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar);
  else arrancar();

  /* Qualquer ligação com data-cookies reabre a escolha. */
  document.addEventListener('click', function (e) {
    var l = e.target.closest && e.target.closest('[data-cookies]');
    if (l) { e.preventDefault(); mostrar(); }
  });
})();
