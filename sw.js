/* ==========================================================================
   SERVICE WORKER — o terminal instalável, que abre sem internet.

   Rede primeiro, cache como rede de segurança: quem tem ligação recebe
   sempre a versão publicada; quem não tem abre a última que guardou.

   VERSAO é carimbada pelo build (node build.mjs) com o hash do index.html,
   por isso cada publicação apaga a cache antiga sozinha — não é preciso
   mudar nada à mão. Os pedidos à base de dados (outra origem) nunca passam
   por aqui.
   ========================================================================== */
const VERSAO = 'kunanga-5d21415cd9dc';
const ESSENCIAIS = ['./', './index.html', './manifest.json', './icones/icon-192.png', './icones/icon-512.png', './fontes/instrument-sans.woff2', './fontes/inter.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ESSENCIAIS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then((c) => c.put(e.request, copia)); }
        return r;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
