-- Ligação automática à conta MetaTrader 5.
--
-- O aluno gera no terminal um código de ligação e cola-o no Expert Advisor
-- (mt5/KunangaTerminal.mq5). O EA manda cada operação fechada para a Edge
-- Function `conta`, que confere o código e grava a operação aqui.
--
-- Estas operações são o lado da corretora: o aluno lê-as, mas não as escreve
-- nem as apaga — só a função, com a chave de serviço, escreve. É isso que
-- permite comparar o journal (o que o aluno diz que fez) com a conta (o que
-- a corretora executou).
--
-- Do código só se guarda o sha256: quem lê a base não consegue ligar um EA.

create table public.contas_ligadas (
  academia_id     uuid not null references public.academias(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  aluno_id        text not null,
  token_hash      text not null unique,
  conta           text,          -- número da conta na corretora
  servidor        text,
  corretora       text,
  moeda           text,
  tipo            text,          -- real | demo | concurso
  criado_em       timestamptz not null default now(),
  ultimo_contacto timestamptz,
  primary key (academia_id, user_id)
);
alter table public.contas_ligadas enable row level security;
-- Sem políticas: só as funções abaixo (e a Edge Function) lhe tocam.

create table public.conta_operacoes (
  academia_id   uuid not null references public.academias(id) on delete cascade,
  aluno_id      text not null,
  conta         text not null,
  ticket        text not null,     -- o id da posição no MT5
  ativo         text not null,
  direcao       text not null check (direcao in ('Compra', 'Venda')),
  volume        numeric not null,
  abertura      timestamptz not null,
  fecho         timestamptz not null,
  preco_entrada numeric not null,
  preco_saida   numeric not null,
  sl_inicial    numeric,           -- o stop com que a posição abriu (null = sem stop)
  sl_final      numeric,           -- o stop no momento do fecho
  tp            numeric,
  lucro         numeric not null,  -- lucro + swap + comissões, na moeda da conta
  comissao      numeric,
  swap          numeric,
  mfe           numeric,           -- o máximo a favor, em preço
  mae           numeric,           -- o máximo contra, em preço
  tipo_conta    text,
  recebida_em   timestamptz not null default now(),
  primary key (academia_id, aluno_id, conta, ticket)
);
create index conta_operacoes_fecho on public.conta_operacoes (academia_id, aluno_id, fecho desc);
alter table public.conta_operacoes enable row level security;

create policy "conta: o aluno lê as suas; o mentor lê a turma" on public.conta_operacoes
  for select to authenticated using (
    aluno_id = privado.kd_aluno_id(academia_id) or privado.kd_e_mentor(academia_id));

-- Gera (ou substitui) o código de ligação do aluno com sessão. Devolve-o uma
-- única vez; um código novo desliga o EA que tinha o antigo.
create or replace function public.kd_ligar_conta(p_academia uuid) returns text
  language plpgsql security definer set search_path = '' as $$
declare
  aluno text := privado.kd_meu_aluno(p_academia);
  codigo text;
begin
  if aluno is null then raise exception 'Só um aluno com acesso pode ligar uma conta.'; end if;
  codigo := 'kt_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.contas_ligadas (academia_id, user_id, aluno_id, token_hash)
  values (p_academia, (select auth.uid()), aluno, encode(sha256(convert_to(codigo, 'UTF8')), 'hex'))
  on conflict (academia_id, user_id) do update
    set token_hash = excluded.token_hash, aluno_id = excluded.aluno_id, criado_em = now(), ultimo_contacto = null;
  return codigo;
end;
$$;

create or replace function public.kd_desligar_conta(p_academia uuid) returns void
  language sql security definer set search_path = '' as $$
  delete from public.contas_ligadas where academia_id = p_academia and user_id = (select auth.uid());
$$;

-- O estado da ligação (sem o código). Com p_aluno, o mentor vê a de um aluno.
create or replace function public.kd_estado_conta(p_academia uuid, p_aluno text default null) returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
declare
  alvo text := coalesce(p_aluno, privado.kd_aluno_id(p_academia));
begin
  if alvo is null then return null; end if;
  if p_aluno is not null and not privado.kd_e_mentor(p_academia)
     and p_aluno is distinct from privado.kd_aluno_id(p_academia) then
    raise exception 'Sem permissão.';
  end if;
  return (select jsonb_build_object('conta', c.conta, 'servidor', c.servidor, 'corretora', c.corretora,
            'moeda', c.moeda, 'tipo', c.tipo, 'criado_em', c.criado_em, 'ultimo_contacto', c.ultimo_contacto)
            from public.contas_ligadas c where c.academia_id = p_academia and c.aluno_id = alvo limit 1);
end;
$$;

revoke execute on function public.kd_ligar_conta(uuid), public.kd_desligar_conta(uuid),
  public.kd_estado_conta(uuid, text) from public, anon;
grant execute on function public.kd_ligar_conta(uuid), public.kd_desligar_conta(uuid),
  public.kd_estado_conta(uuid, text) to authenticated;
revoke all on public.contas_ligadas from anon, authenticated;
revoke insert, update, delete on public.conta_operacoes from anon, authenticated;
