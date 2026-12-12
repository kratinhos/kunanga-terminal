// Registo público de traders.
//
// Um visitante cria a sua conta de trader com nome, email e senha. Se a
// academia tiver o registo aberto (academias.pagamento.registo_aberto), a
// conta nasce já em período de teste (os dias da academia, 14 por omissão):
// entra logo e usa o terminal completo. No fim do teste, sem plano pago, o
// acesso fica em pausa pelas regras que já existem (membros.acesso_ate).
//
// Os estudantes não se registam aqui: o mentor inscreve-os.
//
// Publicada sem verificação de JWT (verify_jwt = false): quem se regista
// ainda não tem sessão. As defesas são as daqui: validação, um campo isco
// para robôs, um limite de pedidos por IP (5 por hora) e por academia (30 por
// hora) e, se a variável TURNSTILE_SECRET existir, o captcha gratuito da Cloudflare.
//
// O email tem de ser confirmado: a conta nasce por confirmar e o Supabase
// envia o link (pelo SMTP configurado em Auth). O link abre o terminal já com
// sessão. Se o email não puder sair, a conta é desfeita e a pessoa tenta mais
// tarde: uma conta nunca fica confirmada sem o dono do email a confirmar.
//
// POST { academia_id, nome, email, senha, website?, captcha? }
//   → { ok, teste_ate, gratuito, confirmar: true | false }
//
// Com o terminal gratuito (academias.pagamento.gratuito_desde já passou), a
// conta nasce sem período de teste nem data de fim.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

/* Só o terminal pode chamar esta função a partir de um browser. */
const ORIGENS = [
  'https://terminal.kunangacourse.com',
  'https://kunanga-terminal.pages.dev',
  'https://kunangaterminal.netlify.app',
  'https://kunanga-terminal.kukulatech.workers.dev',
  'http://localhost:5517', 'http://127.0.0.1:8788',
];
let CORS: Record<string, string> = {};
const corsPara = (req: Request) => {
  const o = req.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGENS.includes(o) ? o : ORIGENS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
};
const resposta = (corpo: unknown, estado = 200) =>
  new Response(JSON.stringify(corpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });
const erro = (texto: string, estado = 400) => resposta({ erro: texto }, estado);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID = /^[0-9a-f-]{36}$/i;
const LIMITE_HORA = 30;
/* Para onde o link de confirmação leva: só para o terminal (nunca para um site qualquer). */
const DESTINOS = ['https://kunangaterminal.netlify.app', 'https://terminal.kunangacourse.com', 'https://kunanga-terminal.pages.dev',
  'https://kunanga-terminal.kukulatech.workers.dev', 'http://localhost:5517'];

function idAleatorio(n: number) {
  const l = 'abcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => l[x % l.length]).join('');
}

/** "Maria.Silva+trade@gmail.com" → "maria.silva" (o formato que o terminal aceita). */
function baseUtilizador(email: string) {
  const s = email.split('@')[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\+.*$/, '').replace(/[^a-z0-9.]/g, '.').replace(/\.+/g, '.').replace(/^\.|\.$/g, '');
  return (s || 'trader').slice(0, 30);
}

async function sha256(texto: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
}

async function captchaValido(token: unknown, ip: string) {
  const segredo = Deno.env.get('TURNSTILE_SECRET');
  if (!segredo) return true;
  if (typeof token !== 'string' || !token) return false;
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', body: new URLSearchParams({ secret: segredo, response: token, remoteip: ip }),
  });
  return !!(await r.json()).success;
}

Deno.serve(async (req) => {
  CORS = corsPara(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return erro('Método não suportado.', 405);

  // Limite por IP antes de tudo: 5 tentativas por hora. O IP vai resumido (hash), nunca em claro.
  const ipPedido = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const { data: cabe } = await admin.rpc('kd_limite', { p_chave: 'registo:' + (await sha256('kunanga|' + ipPedido)), p_max: 5, p_janela_seg: 3600 });
  if (cabe === false) return erro('Muitas tentativas a partir desta ligação. Tenta daqui a uma hora.', 429);

  let c: Record<string, unknown>;
  try { c = await req.json(); } catch { return erro('Pedido inválido.'); }

  // O campo isco: invisível para pessoas, preenchido pelos robôs.
  if (c.website) return resposta({ ok: true });

  const academiaId = String(c.academia_id || '');
  const nome = String(c.nome || '').trim().replace(/\s+/g, ' ');
  const email = String(c.email || '').trim().toLowerCase();
  const senha = String(c.senha || '');
  if (!UUID.test(academiaId)) return erro('Academia inválida.');
  if (nome.length < 2 || nome.length > 60) return erro('Escreve o teu nome (2 a 60 letras).');
  if (!EMAIL.test(email) || email.length > 120) return erro('Esse email não parece válido.');
  if (senha.length < 8 || senha.length > 72) return erro('A senha tem de ter pelo menos 8 caracteres.');
  if (/^(.)\1+$/.test(senha) || /^(12345678|password|senha123)/i.test(senha)) return erro('Escolhe uma senha menos fácil de adivinhar.');
  // A versão dos Termos e da Política de Privacidade que a pessoa aceitou (a data de cada versão).
  const termos = String(c.termos || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(termos)) return erro('Para criar a conta, aceita os Termos de Uso e a Política de Privacidade.');

  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  if (!(await captchaValido(c.captcha, ip))) return erro('Confirma que não és um robô e tenta de novo.', 403);

  const { data: acad } = await admin.from('academias').select('id, pagamento').eq('id', academiaId).maybeSingle();
  if (!acad) return erro('Academia não encontrada.', 404);
  const pag = (acad.pagamento || {}) as Record<string, unknown>;
  if (pag.registo_aberto !== true) return erro('O registo de novos traders está fechado nesta academia. Fala com a academia.', 403);
  const dias = Math.min(90, Math.max(1, Number(pag.teste_dias) || 14));
  const { data: publico } = await admin.rpc('kd_planos_publicos', { p_academia: academiaId });
  const gratuito = !!publico?.gratuito;

  // Limite de registos por hora, para um robô não encher a academia.
  const umaHora = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from('kunanga_docs').select('chave', { count: 'exact', head: true })
    .eq('academia_id', academiaId).like('chave', 'mentor:%').eq('valor->>origem', 'registo').gte('atualizado', umaHora);
  if ((count || 0) >= LIMITE_HORA) return erro('Muitos registos nesta hora. Tenta daqui a pouco.', 429);

  // Utilizador livre nesta academia
  let username = baseUtilizador(email);
  for (let i = 0; i < 5; i++) {
    const { data: usado } = await admin.from('membros').select('user_id').eq('academia_id', academiaId).eq('username', username).maybeSingle();
    if (!usado) break;
    username = `${baseUtilizador(email).slice(0, 24)}.${idAleatorio(4)}`;
  }

  const alunoId = idAleatorio(13);
  const { data: criado, error: eUser } = await admin.auth.admin.createUser({
    email, password: senha, email_confirm: false,
    user_metadata: { academia_id: academiaId, aluno_id: alunoId, username, nome, origem: 'registo',
      termos: { versao: termos, aceites_em: new Date().toISOString() } },
  });
  if (eUser || !criado?.user) {
    const msg = String(eUser?.message || '');
    if (/already|registered|exists/i.test(msg)) return erro('Já existe uma conta com este email. Entra com ele, ou recupera a senha.', 409);
    return erro('Não foi possível criar a conta. Tenta de novo.', 500);
  }

  const hoje = new Date();
  const fim = gratuito ? null : new Date(hoje.getTime() + dias * 86400_000).toISOString().slice(0, 10);
  const desfazer = async () => { await admin.auth.admin.deleteUser(criado.user.id); };

  const { error: eMembro } = await admin.from('membros').insert({
    academia_id: academiaId, user_id: criado.user.id, papel: 'aluno', aluno_id: alunoId, username,
    ativo: true, teste_ate: fim, acesso_ate: fim,
  });
  if (eMembro) { await desfazer(); return erro('Não foi possível criar a conta. Tenta de novo.', 500); }

  /* A ficha que o mentor veria: perfil de trader, sem pacote. É ela que diz
     ao terminal do trader que ele é trader, e põe-no na lista do mentor. */
  const { error: eDoc } = await admin.from('kunanga_docs').upsert({
    academia: academiaId, academia_id: academiaId, chave: 'mentor:' + alunoId, atualizado: hoje.toISOString(),
    valor: {
      nome, tipo: 'trader', username, ativo: true, origem: 'registo', registadoEm: hoje.toISOString().slice(0, 10),
      termos: { versao: termos, aceitesEm: hoje.toISOString() },
      notas: [], matricula: {}, certificados: [], materiais: [], tarefas: [],
      notificacoes: [{ id: idAleatorio(8), data: hoje.toISOString().slice(0, 10), tipo: 'ok', lida: false,
        texto: `Bem-vindo ao Kunanga Terminal. ${gratuito ? 'É gratuito e tens tudo incluído.' : `Tens ${dias} dias com tudo incluído.`} Começa por registar a tua primeira operação no Trading Journal.` }],
    },
  }, { onConflict: 'academia,chave' });
  if (eDoc) {
    await admin.from('membros').delete().eq('academia_id', academiaId).eq('user_id', criado.user.id);
    await desfazer();
    return erro('Não foi possível criar a conta. Tenta de novo.', 500);
  }

  // O email de confirmação, com o link de volta ao terminal de onde a pessoa se registou.
  const origem = req.headers.get('origin') || '';
  const destino = (DESTINOS.includes(origem) ? origem : DESTINOS[0]) + '/';
  const { error: eEmail } = await admin.auth.resend({ type: 'signup', email, options: { emailRedirectTo: destino } });
  if (eEmail) {
    // Sem email não há confirmação: desfaz a conta em vez de a deixar confirmada sem prova.
    await admin.from('kunanga_docs').delete().eq('academia_id', academiaId).eq('chave', 'mentor:' + alunoId);
    await admin.from('membros').delete().eq('academia_id', academiaId).eq('user_id', criado.user.id);
    await desfazer();
    return erro('Não conseguimos enviar o email de confirmação agora. Tenta daqui a alguns minutos.', 503);
  }
  return resposta({ ok: true, teste_ate: fim, gratuito, username, confirmar: true });
});
