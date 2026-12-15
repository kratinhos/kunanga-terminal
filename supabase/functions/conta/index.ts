// Conta MT5 — recebe as operações fechadas que o Expert Advisor envia.
//
// O EA não tem sessão: identifica-se com o código de ligação que o aluno gerou
// no terminal (cabeçalho X-Kunanga-Token). Aqui só se compara o sha256 desse
// código com o guardado em contas_ligadas. Publicada sem verificação de JWT
// (verify_jwt = false), porque o MetaTrader não tem como obter um.
//
// POST { conta, servidor, corretora, moeda, tipo, plataforma?, saldo?, capital?, lidoEm?, versao?, ops: [ … ] }
//   → { ok, recebidas, ignoradas, motivos }
// Com ops vazio serve de sinal de vida: atualiza o último contacto e o estado da conta.
// Os campos com ? vêm dos robôs novos; os antigos continuam a funcionar sem eles.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const resposta = (corpo: unknown, estado = 200) =>
  new Response(JSON.stringify(corpo), { status: estado, headers: { 'Content-Type': 'application/json' } });
const erro = (texto: string, estado = 400) => resposta({ erro: texto }, estado);

async function sha256(texto: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
}

/** O terminal já é gratuito nesta academia? (a mesma regra de privado.kd_gratuito) */
async function gratuito(academiaId: string) {
  const { data: d } = await admin.rpc('kd_planos_publicos', { p_academia: academiaId });
  return !!d?.gratuito;
}

const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : null);
const txt = (v: unknown, max = 60) => (typeof v === 'string' ? v.slice(0, max) : null);
const data = (v: unknown) => {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return isNaN(t) ? null : new Date(t).toISOString();
};
const MAX_OPS = 500;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return erro('Método não suportado.', 405);

  const token = req.headers.get('X-Kunanga-Token') || '';
  if (!/^kt_[0-9a-f]{64}$/.test(token)) return erro('Código de ligação inválido.', 401);

  const { data: lig } = await admin.from('contas_ligadas')
    .select('academia_id, user_id, aluno_id').eq('token_hash', await sha256(token)).maybeSingle();
  if (!lig) return erro('Código de ligação desconhecido ou substituído. Gera um novo no terminal.', 401);

  const { data: membro } = await admin.from('membros').select('ativo, acesso_ate, cobranca_mensal')
    .eq('academia_id', lig.academia_id).eq('user_id', lig.user_id).eq('papel', 'aluno').maybeSingle();
  if (!membro || !membro.ativo) return erro('Esta conta do terminal está suspensa.', 403);
  // O mesmo corte do terminal: sem acesso em dia, o robô deixa de enviar.
  if (membro.acesso_ate && membro.acesso_ate < new Date().toISOString().slice(0, 10)
    && !(membro.cobranca_mensal == null && await gratuito(lig.academia_id))) {
    return erro('O acesso ao terminal expirou. Renova o plano para voltar a receber as operações.', 403);
  }
  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return erro('Pedido inválido.'); }

  const conta = txt(String(corpo.conta ?? ''), 30);
  if (!conta) return erro('Falta o número da conta.');
  const tipo = ['real', 'demo', 'concurso'].includes(String(corpo.tipo)) ? String(corpo.tipo) : null;

  // O limite é por conta: com um só limite por aluno, quem liga dez contas de mesa ao mesmo
  // código esgotava-o só com os sinais de vida (12 por hora cada). 240 por hora e por conta
  // dão folga a um histórico grande em lotes; o teto do aluno trava um robô descontrolado.
  const { data: cabeConta } = await admin.rpc('kd_limite', { p_chave: `conta:${lig.user_id}:${conta}`, p_max: 240, p_janela_seg: 3600 });
  const { data: cabeAluno } = cabeConta === false ? { data: false }
    : await admin.rpc('kd_limite', { p_chave: 'conta:' + lig.user_id, p_max: 3000, p_janela_seg: 3600 });
  if (cabeConta === false || cabeAluno === false) return erro('Demasiados envios nesta hora. O robô tenta outra vez mais tarde.', 429);

  const servidor = txt(corpo.servidor, 80), corretora = txt(corpo.corretora, 80), moeda = txt(corpo.moeda, 10);
  const plataforma = txt(corpo.plataforma, 20) || (servidor === 'NinjaTrader' ? 'NinjaTrader' : null);

  // A linha antiga (uma por aluno) fica para os navegadores que ainda a leem.
  const { error: eLig } = await admin.from('contas_ligadas').update({
    conta, servidor, corretora, moeda, tipo, ultimo_contacto: new Date().toISOString(),
  }).eq('academia_id', lig.academia_id).eq('user_id', lig.user_id);
  if (eLig) console.error('conta: contacto', eLig.code);

  // O estado desta conta, à parte das outras. Um envio atrasado não apaga um mais recente.
  const { error: eEst } = await admin.rpc('kd_gravar_estado_conta', {
    p_academia: lig.academia_id, p_aluno: lig.aluno_id, p_conta: conta, p_plataforma: plataforma,
    p_servidor: servidor, p_corretora: corretora, p_moeda: moeda, p_tipo: tipo,
    p_saldo: num(corpo.saldo), p_capital: num(corpo.capital), p_lido_em: data(corpo.lidoEm), p_versao: txt(corpo.versao, 20),
  });
  if (eEst) console.error('conta: estado da conta', eEst.code);

  const ops = Array.isArray(corpo.ops) ? corpo.ops.slice(0, MAX_OPS) : [];
  const linhas = [];
  const motivos: string[] = [];
  const agora = Date.now();
  for (const o of ops as Record<string, unknown>[]) {
    const linha = {
      academia_id: lig.academia_id, aluno_id: lig.aluno_id, conta,
      ticket: txt(String(o.ticket ?? ''), 30),
      ativo: txt(o.ativo, 30),
      direcao: o.direcao === 'Compra' || o.direcao === 'Venda' ? o.direcao : null,
      volume: num(o.volume),
      abertura: data(o.abertura), fecho: data(o.fecho),
      preco_entrada: num(o.precoEntrada), preco_saida: num(o.precoSaida),
      sl_inicial: num(o.slInicial) || null, sl_final: num(o.slFinal) || null, tp: num(o.tp) || null,
      lucro: num(o.lucro), comissao: num(o.comissao), swap: num(o.swap),
      mfe: num(o.mfe), mae: num(o.mae), tipo_conta: tipo,
      recebida_em: new Date().toISOString(),
    };
    if (!linha.ticket || !linha.ativo || !linha.direcao || linha.volume == null || !linha.abertura
      || !linha.fecho || linha.preco_entrada == null || linha.preco_saida == null || linha.lucro == null) {
      motivos.push(`${linha.ticket || '?'}: faltam dados`);
      continue;
    }
    // Uma hora impossível estraga o dia de trading: fecho antes da abertura, ou no futuro.
    if (Date.parse(linha.fecho) < Date.parse(linha.abertura) || Date.parse(linha.fecho) > agora + 10 * 60000) {
      motivos.push(`${linha.ticket}: hora de fecho impossível`);
      continue;
    }
    linhas.push(linha);
  }

  if (linhas.length) {
    const { error } = await admin.from('conta_operacoes')
      .upsert(linhas, { onConflict: 'academia_id,aluno_id,conta,ticket' });
    if (error) {
      console.error('conta: gravar operações', error.code);
      return erro('Não consegui gravar as operações. Tenta de novo daqui a pouco.', 500);
    }
  }
  if (motivos.length) console.warn('conta: posições ignoradas', motivos.length);
  return resposta({ ok: true, recebidas: linhas.length, ignoradas: ops.length - linhas.length, motivos: motivos.slice(0, 5) });
});
