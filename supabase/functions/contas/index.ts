// Contas dos alunos — só o servidor pode criar, mudar e apagar contas no Auth.
//
// Quem chama tem de ser mentor ativo da academia indicada. As senhas
// temporárias nascem aqui, com o gerador do sistema, e são devolvidas uma
// única vez ao mentor; nunca ficam guardadas em lado nenhum além do Auth.
//
// Ações (POST, JSON):
//   criar-aluno  { academia_id, aluno_id, username, nome }  → { senha }
//   nova-senha   { academia_id, aluno_id }                  → { senha }
//   suspender    { academia_id, aluno_id, ativo }           → { ok }
//   apagar-aluno { academia_id, aluno_id }                  → { ok }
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

/** O email interno de um aluno. O terminal deriva o mesmo em core/sessao.js. */
export const emailInterno = (username: string, academiaId: string) =>
  `${username}.${academiaId.replace(/-/g, '').slice(0, 12)}@alunos.kunanga.app`;

/** 12 caracteres legíveis, em três blocos: "k7Pm-x3Qa-9Rtw". */
function gerarSenha() {
  const l = 'abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRTUVWXY2345679';
  const v = crypto.getRandomValues(new Uint32Array(12));
  const s = Array.from(v, (x) => l[x % l.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

const USERNAME = /^[a-z0-9]+(\.[a-z0-9]+)*$/;
const ALUNO_ID = /^[a-z0-9]{4,40}$/;

async function membroAluno(academiaId: string, alunoId: string) {
  const { data } = await admin.from('membros').select('user_id, username')
    .eq('academia_id', academiaId).eq('aluno_id', alunoId).eq('papel', 'aluno').maybeSingle();
  return data;
}

/** Registo de auditoria: quem fez o quê a que aluno. Nunca leva senhas. */
const auditar = (academia: string, ator: string, acao: string, alvo: string, detalhes: Record<string, unknown> = {}) =>
  admin.rpc('kd_registar_auditoria', { p_academia: academia, p_ator: ator, p_acao: acao, p_alvo: alvo, p_detalhes: detalhes });

/** O nível de autenticação da sessão (aal1 = só senha, aal2 = senha e segundo fator). */
function nivel(jwt: string) {
  try {
    const b = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(b + '==='.slice((b.length + 3) % 4))).aal || 'aal1';
  } catch { return 'aal1'; }
}

Deno.serve(async (req) => {
  CORS = corsPara(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return erro('Método não suportado.', 405);

  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: { user } } = await admin.auth.getUser(jwt);
  if (!user) return erro('Sessão inválida. Volta a entrar.', 401);

  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return erro('Pedido inválido.'); }
  const acao = String(corpo.acao || '');
  const academiaId = String(corpo.academia_id || '');
  const alunoId = String(corpo.aluno_id || '');

  const { data: eu } = await admin.from('membros').select('papel, ativo')
    .eq('academia_id', academiaId).eq('user_id', user.id).maybeSingle();
  if (!eu || eu.papel !== 'mentor' || !eu.ativo) return erro('Só o mentor desta academia pode fazer isto.', 403);
  // Mentor com segundo fator ativo: estas ações exigem a sessão confirmada com ele.
  const temFator = (user.factors || []).some((f) => f.status === 'verified');
  if (temFator && nivel(jwt) !== 'aal2') return erro('Confirma o código do segundo fator para fazer isto.', 403);
  if (!ALUNO_ID.test(alunoId)) return erro('Identificador de aluno inválido.');

  if (acao === 'criar-aluno') {
    const username = String(corpo.username || '').toLowerCase();
    if (!USERNAME.test(username) || username.length > 40) return erro('Utilizador inválido: só letras, números e pontos.');
    if (await membroAluno(academiaId, alunoId)) return erro('Este aluno já tem conta.', 409);

    const senha = gerarSenha();
    const { data: criado, error } = await admin.auth.admin.createUser({
      email: emailInterno(username, academiaId),
      password: senha,
      email_confirm: true,
      user_metadata: { academia_id: academiaId, aluno_id: alunoId, username, nome: String(corpo.nome || '') },
    });
    if (error || !criado.user) {
      return erro(/already/i.test(error?.message || '') ? 'Esse utilizador já existe nesta academia.' : 'Não foi possível criar a conta.', 409);
    }
    const { error: e2 } = await admin.from('membros').insert({
      academia_id: academiaId, user_id: criado.user.id, papel: 'aluno', aluno_id: alunoId, username,
    });
    if (e2) {
      await admin.auth.admin.deleteUser(criado.user.id);
      return erro('Não foi possível registar o aluno na academia.', 409);
    }
    await auditar(academiaId, user.id, 'contas.criar_aluno', alunoId, { username });
    return resposta({ senha, username });
  }

  const membro = await membroAluno(academiaId, alunoId);
  if (!membro) return erro('Este aluno ainda não tem conta.', 404);

  if (acao === 'nova-senha') {
    // Quem se registou com o próprio email recupera a senha por email. O mentor
    // não fica a saber a senha de uma conta que não criou.
    const { data: alvo } = await admin.auth.admin.getUserById(membro.user_id);
    if (alvo?.user?.email && !alvo.user.email.endsWith('@alunos.kunanga.app')) {
      return erro('Este trader entra com o próprio email. Pede-lhe para usar "Esqueci-me da senha" no ecrã de entrada.', 409);
    }
    const senha = gerarSenha();
    const { error } = await admin.auth.admin.updateUserById(membro.user_id, { password: senha });
    if (error) return erro('Não foi possível mudar a senha.', 500);
    // Uma senha nova fecha as sessões abertas noutros aparelhos.
    await admin.rpc('kd_terminar_sessoes', { p_user: membro.user_id });
    await auditar(academiaId, user.id, 'contas.nova_senha', alunoId);
    return resposta({ senha, username: membro.username });
  }

  if (acao === 'suspender') {
    const ativo = corpo.ativo === true;
    await admin.from('membros').update({ ativo })
      .eq('academia_id', academiaId).eq('user_id', membro.user_id);
    const { error } = await admin.auth.admin.updateUserById(membro.user_id, { ban_duration: ativo ? 'none' : '876000h' });
    if (error) return erro('Não foi possível mudar o estado da conta.', 500);
    if (!ativo) await admin.rpc('kd_terminar_sessoes', { p_user: membro.user_id });
    await auditar(academiaId, user.id, ativo ? 'contas.reativar' : 'contas.suspender', alunoId);
    return resposta({ ok: true });
  }

  if (acao === 'apagar-aluno') {
    await admin.from('kunanga_docs').delete()
      .eq('academia_id', academiaId).in('chave', [`aluno:${alunoId}`, `mentor:${alunoId}`]);
    const pasta = `${academiaId}/${alunoId}`;
    for (const balde of ['capturas', 'comprovativos']) {
      const { data: ficheiros } = await admin.storage.from(balde).list(pasta, { limit: 1000 });
      if (ficheiros && ficheiros.length) {
        await admin.storage.from(balde).remove(ficheiros.map((f) => `${pasta}/${f.name}`));
      }
    }
    const { error } = await admin.auth.admin.deleteUser(membro.user_id);   // a linha em membros vai em cascata
    if (error) return erro('Os dados foram apagados, mas a conta não.', 500);
    await auditar(academiaId, user.id, 'contas.apagar_aluno', alunoId);
    return resposta({ ok: true });
  }

  return erro('Ação desconhecida.');
});
