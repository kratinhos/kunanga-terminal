// Entrega as calculadoras em /ferramentas/<nome>/. Têm repositório e publicação
// próprios (Worker kunanga-risk-calculator); aqui só se vai buscar a resposta.
// O índice /ferramentas/ e tudo o resto são os ficheiros do terminal.
// Serve o Worker (wrangler.jsonc) e o Pages (o build copia-o para publicar/_worker.js).
const ORIGEM = 'https://kunanga-risk-calculator.kukulatech.workers.dev';
/** Os ficheiros de todas as calculadoras (scripts, estilos, imagens) estão nesta pasta. */
const PASTA = '/ferramentas/calculadora-de-risco/';
const PAGINA = /^\/ferramentas\/[a-z0-9-]+\/$/;

const SEGURANCA = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
};

const FALHA = `<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>A calculadora não abriu</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:17px/1.5 system-ui,sans-serif;color-scheme:light dark}main{padding:24px;max-width:40ch}</style>
<main><h1>A calculadora não abriu</h1><p>O servidor dela não respondeu. Tenta outra vez dentro de um minuto.</p><p><a href="">Tentar outra vez</a> ou <a href="/conhecer/">ir para o Kunanga Terminal</a></p></main></html>`;

async function calculadora(request, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  // Só segue o que serve para a cache: a sessão do terminal não sai daqui.
  const headers = {};
  for (const h of ['accept', 'if-none-match', 'if-modified-since']) if (request.headers.has(h)) headers[h] = request.headers.get(h);
  let r = null;
  try { r = await fetch(ORIGEM + url.pathname + url.search, { method: request.method, headers }); } catch { /* sem resposta: cai na página de falha */ }
  if (!r || r.status >= 500) {
    return new Response(FALHA, { status: 503, headers: { ...SEGURANCA, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Retry-After': '60' } });
  }
  const saida = new Response(r.body, r);
  saida.headers.delete('X-Robots-Tag');
  for (const [nome, valor] of Object.entries(SEGURANCA)) saida.headers.set(nome, valor);
  return saida;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (PAGINA.test(`${url.pathname}/`)) return Response.redirect(`${url.origin}${url.pathname}/${url.search}`, 301);
    const pagina = PAGINA.test(url.pathname);
    if (!pagina && !url.pathname.startsWith(PASTA)) return env.ASSETS.fetch(request);
    const r = await calculadora(request, url);
    // Uma calculadora que não existe mostra a página 404 do terminal.
    return pagina && r.status === 404 ? env.ASSETS.fetch(request) : r;
  }
};
