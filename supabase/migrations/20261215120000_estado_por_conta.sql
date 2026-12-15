-- O estado de cada conta de trading ligada, e não só o da última que enviou.
--
-- Até aqui contas_ligadas tinha uma linha por aluno, e cada envio do robô
-- escrevia nela o número, a corretora, a moeda e a hora do contacto. Com várias
-- contas ligadas ao mesmo código (vários MT5, ou várias contas no NinjaTrader),
-- essa linha passava de conta em conta a cada envio: o terminal mostrava a
-- moeda e a corretora da última que tinha falado, e um robô parado não se
-- notava enquanto outro continuasse a enviar.
--
-- conta_estados guarda uma linha por conta. O robô novo manda também o saldo,
-- o capital (com as posições abertas) e a hora a que leu esses valores; um
-- envio que chegue atrasado nunca substitui um mais recente.
--
-- Também se acrescenta o índice que torna barato o pedido "o que mudou desde"
-- que o navegador faz de minuto a minuto.
--
-- Não se altera nem apaga nenhuma linha existente. Para voltar atrás: apagar
-- conta_estados e kd_gravar_estado_conta e correr outra vez a kd_estado_conta
-- de 20261106120000_ligacao_mt5.sql.

-- Cópia das duas tabelas da ligação, tal como estavam, num esquema que a API não expõe.
create table if not exists privado.copia_20261215_contas_ligadas as table public.contas_ligadas;
create table if not exists privado.copia_20261215_conta_operacoes as table public.conta_operacoes;
revoke all on privado.copia_20261215_contas_ligadas, privado.copia_20261215_conta_operacoes
  from public, anon, authenticated;

create table if not exists public.conta_estados (
  academia_id     uuid not null references public.academias(id) on delete cascade,
  aluno_id        text not null,
  conta           text not null,
  plataforma      text,
  servidor        text,
  corretora       text,
  moeda           text,
  tipo            text,              -- real | demo | concurso
  saldo           numeric,           -- saldo da conta, sem as posições abertas
  capital         numeric,           -- saldo com o resultado das posições abertas
  lido_em         timestamptz,       -- quando o robô leu o saldo e o capital
  versao          text,              -- a versão do robô
  ultimo_contacto timestamptz not null default now(),
  primary key (academia_id, aluno_id, conta)
);
alter table public.conta_estados enable row level security;
-- Sem políticas de escrita: só a Edge Function `conta` (chave de serviço) escreve.
create policy "estado: o aluno lê o seu; o mentor lê a turma" on public.conta_estados
  for select to authenticated using (
    aluno_id = privado.kd_aluno_id(academia_id) or privado.kd_e_mentor(academia_id));
revoke all on public.conta_estados from anon;
revoke insert, update, delete, truncate, trigger, references on public.conta_estados from authenticated;

create index if not exists conta_operacoes_recebida
  on public.conta_operacoes (academia_id, aluno_id, recebida_em);

-- Grava o estado de uma conta, mas só se for mais recente do que o guardado.
-- Sem lido_em (robô antigo) conta a hora de chegada; uma hora no futuro conta como agora.
create or replace function public.kd_gravar_estado_conta(
  p_academia uuid, p_aluno text, p_conta text, p_plataforma text, p_servidor text, p_corretora text,
  p_moeda text, p_tipo text, p_saldo numeric, p_capital numeric, p_lido_em timestamptz, p_versao text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  insert into public.conta_estados as e (academia_id, aluno_id, conta, plataforma, servidor, corretora, moeda, tipo,
    saldo, capital, lido_em, versao, ultimo_contacto)
  values (p_academia, p_aluno, p_conta, p_plataforma, p_servidor, p_corretora, p_moeda, p_tipo,
    -- A hora vem do relógio do computador do trader: nunca à frente da do servidor,
    -- senão um relógio adiantado travava as atualizações seguintes.
    p_saldo, p_capital, least(coalesce(p_lido_em, now()), now()), p_versao, now())
  on conflict (academia_id, aluno_id, conta) do update set
    plataforma = coalesce(excluded.plataforma, e.plataforma),
    servidor   = coalesce(excluded.servidor, e.servidor),
    corretora  = coalesce(excluded.corretora, e.corretora),
    moeda      = coalesce(excluded.moeda, e.moeda),
    tipo       = coalesce(excluded.tipo, e.tipo),
    saldo      = coalesce(excluded.saldo, e.saldo),
    capital    = coalesce(excluded.capital, e.capital),
    lido_em    = excluded.lido_em,
    versao     = coalesce(excluded.versao, e.versao),
    ultimo_contacto = now()
  where e.lido_em is null or excluded.lido_em >= e.lido_em;
  get diagnostics n = row_count;
  -- Um envio atrasado não muda os valores, mas a conta deu sinal de vida.
  if n = 0 then
    update public.conta_estados set ultimo_contacto = now()
     where academia_id = p_academia and aluno_id = p_aluno and conta = p_conta;
  end if;
  return n > 0;
end;
$$;
revoke all on function public.kd_gravar_estado_conta(uuid, text, text, text, text, text, text, text, numeric, numeric, timestamptz, text)
  from public, anon, authenticated;
grant execute on function public.kd_gravar_estado_conta(uuid, text, text, text, text, text, text, text, numeric, numeric, timestamptz, text)
  to service_role;

-- O estado da ligação, agora com a lista das contas. Os campos de antes ficam
-- (são os da conta que falou por último), para os navegadores antigos.
create or replace function public.kd_estado_conta(p_academia uuid, p_aluno text default null) returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
declare
  alvo text := coalesce(p_aluno, privado.kd_aluno_id(p_academia));
  base jsonb;
  lista jsonb;
begin
  if alvo is null then return null; end if;
  if p_aluno is not null and not privado.kd_e_mentor(p_academia)
     and p_aluno is distinct from privado.kd_aluno_id(p_academia) then
    raise exception 'Sem permissão.';
  end if;
  select jsonb_build_object('conta', c.conta, 'servidor', c.servidor, 'corretora', c.corretora,
           'moeda', c.moeda, 'tipo', c.tipo, 'criado_em', c.criado_em, 'ultimo_contacto', c.ultimo_contacto)
    into base
    from public.contas_ligadas c where c.academia_id = p_academia and c.aluno_id = alvo limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('conta', e.conta, 'plataforma', e.plataforma, 'servidor', e.servidor,
           'corretora', e.corretora, 'moeda', e.moeda, 'tipo', e.tipo, 'saldo', e.saldo, 'capital', e.capital,
           'lido_em', e.lido_em, 'versao', e.versao, 'ultimo_contacto', e.ultimo_contacto)
           order by e.ultimo_contacto desc), '[]'::jsonb)
    into lista
    from public.conta_estados e where e.academia_id = p_academia and e.aluno_id = alvo;
  -- Desligada (sem código), não há estado, como antes; as posições recebidas ficam.
  if base is null then return null; end if;
  return base || jsonb_build_object('contas', lista);
end;
$$;
revoke execute on function public.kd_estado_conta(uuid, text) from public, anon;
grant execute on function public.kd_estado_conta(uuid, text) to authenticated;
