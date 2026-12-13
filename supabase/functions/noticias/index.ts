// Calendário económico da semana, para o painel do terminal.
//
// O feed semanal da Forex Factory (nfs.faireconomy.media) não deixa o browser
// lê-lo de outro site (não manda cabeçalhos CORS), por isso passa por aqui.
// Guarda a resposta em memória durante 30 minutos: o feed pede poucos pedidos
// e todos os traders veem a mesma semana. Se o feed falhar, devolve a última
// cópia boa que tiver.
//
// Publicada sem verificação de JWT (verify_jwt = false): os eventos são
// públicos e a página da demonstração também os mostra. Não lê nem escreve
// na base de dados.
//
// GET → { semana: [{ titulo, moeda, data, impacto, previsao, anterior }], em }
//   data em ISO com fuso; impacto 'High' | 'Medium' (os de impacto baixo e os
//   feriados ficam de fora).

const FEED = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const VALIDADE = 30 * 60 * 1000;

const ORIGENS = [
  'https://terminal.kunangacourse.com',
  'https://kunanga-terminal.pages.dev',
  'https://kunanga-terminal.kukulatech.workers.dev',
  'http://localhost:5517', 'http://127.0.0.1:8788',
];
const corsPara = (req: Request) => {
  const o = req.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGENS.includes(o) ? o : ORIGENS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Vary': 'Origin',
  };
};

type Evento = { titulo: string; moeda: string; data: string; impacto: string; previsao: string; anterior: string };
let guardado: { em: number; semana: Evento[] } | null = null;

async function buscar(): Promise<Evento[]> {
  const r = await fetch(FEED, { headers: { 'User-Agent': 'kunanga-terminal' } });
  if (!r.ok) throw new Error('feed ' + r.status);
  const lista = await r.json();
  if (!Array.isArray(lista)) throw new Error('feed sem lista');
  return lista
    .filter((e) => e && (e.impact === 'High' || e.impact === 'Medium') && typeof e.date === 'string')
    .map((e) => ({
      titulo: String(e.title || '').slice(0, 120),
      moeda: String(e.country || '').slice(0, 5),
      data: e.date,
      impacto: e.impact,
      previsao: String(e.forecast || '').slice(0, 20),
      anterior: String(e.previous || '').slice(0, 20),
    }));
}

Deno.serve(async (req) => {
  const cors = corsPara(req);
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'GET') return new Response(JSON.stringify({ erro: 'Só GET.' }), { status: 405, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (!guardado || Date.now() - guardado.em > VALIDADE) {
    try {
      guardado = { em: Date.now(), semana: await buscar() };
    } catch (_) {
      if (!guardado) {
        return new Response(JSON.stringify({ erro: 'O calendário não está disponível agora.' }),
          { status: 503, headers: { ...cors, 'Content-Type': 'application/json' } });
      }
    }
  }
  return new Response(JSON.stringify({ semana: guardado.semana, em: new Date(guardado.em).toISOString() }), {
    headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=900' },
  });
});
