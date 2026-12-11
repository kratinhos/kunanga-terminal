-- Fase 2 · B — mensalidades: faturas, comprovativos e acesso que acaba quando não se paga.
--
-- Quem tem cobrança mensal (membros.cobranca_mensal) recebe uma fatura por mês.
-- O acesso vai até membros.acesso_ate: cada mensalidade confirmada empurra-o
-- para a data em que vence a seguinte. Passada essa data sem pagamento, as
-- regras deixam de entregar os documentos ao aluno — o bloqueio é do servidor.
-- As faturas continuam visíveis, para ele conseguir pagar e mandar o comprovativo.

alter table public.membros
  add column acesso_ate      date,             -- null = sem limite
  add column cobranca_mensal numeric(12, 2);   -- null = sem cobrança mensal

-- O aluno com sessão, nesta academia, esteja ou não com o acesso em dia.
create or replace function privado.kd_aluno_id(acad uuid) returns text
  language sql stable security definer set search_path = '' as $$
  select m.aluno_id from public.membros m
   where m.academia_id = acad and m.user_id = (select auth.uid()) and m.papel = 'aluno'
   limit 1;
$$;
revoke execute on function privado.kd_aluno_id(uuid) from public, anon;
grant execute on function privado.kd_aluno_id(uuid) to authenticated;

-- O aluno com acesso: ativo e com o acesso em dia.
create or replace function privado.kd_meu_aluno(acad uuid) returns text
  language sql stable security definer set search_path = '' as $$
  select m.aluno_id from public.membros m
   where m.academia_id = acad and m.user_id = (select auth.uid())
     and m.papel = 'aluno' and m.ativo
     and (m.acesso_ate is null or m.acesso_ate >= current_date)
   limit 1;
$$;

-- O documento comum da academia passa a exigir acesso em dia (antes bastava ser membro).
drop policy "ler documentos" on public.kunanga_docs;
create policy "ler documentos" on public.kunanga_docs
  for select to authenticated using (
    academia_id is not null and (
      privado.kd_e_mentor(academia_id)
      or (chave = 'academia' and privado.kd_meu_aluno(academia_id) is not null)
      or chave = 'aluno:'  || privado.kd_meu_aluno(academia_id)
      or chave = 'mentor:' || privado.kd_meu_aluno(academia_id)
    ));

create table public.faturas (
  id             uuid primary key default gen_random_uuid(),
  academia_id    uuid not null references public.academias(id) on delete cascade,
  aluno_id       text not null,
  periodo        date not null check (extract(day from periodo) = 1),
  descricao      text not null,
  valor          numeric(12, 2) not null check (valor >= 0),
  moeda          text not null default 'AOA',
  referencia     text not null unique,
  vence          date not null,
  estado         text not null default 'pendente'
                 check (estado in ('pendente', 'em_analise', 'paga', 'rejeitada', 'anulada')),
  comprovativo   text,
  nota_mentor    text,
  pago_em        timestamptz,
  confirmado_por uuid references auth.users(id) on delete set null,
  criado_em      timestamptz not null default now(),
  unique (academia_id, aluno_id, periodo)
);
create index faturas_aluno on public.faturas(academia_id, aluno_id);
alter table public.faturas enable row level security;

-- Ler: o mentor a academia toda; o aluno as suas (mesmo suspenso). Escrever: só pelas RPCs.
create policy "faturas: mentor" on public.faturas
  for select to authenticated using (privado.kd_e_mentor(academia_id));
create policy "faturas: as minhas" on public.faturas
  for select to authenticated using (aluno_id = privado.kd_aluno_id(academia_id));

-- A tolerância da academia, em dias (5 se não estiver definida).
create or replace function privado.kd_tolerancia(acad uuid) returns int
  language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(a.pagamento ->> 'tolerancia_dias', '')::int, 5) from public.academias a where a.id = acad;
$$;

-- Uma referência curta e legível para o descritivo da transferência.
create or replace function privado.kd_nova_referencia(periodo date) returns text
  language sql volatile set search_path = '' as $$
  select 'KA-' || to_char(periodo, 'YYMM') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
$$;

create or replace function privado.kd_exigir_mentor(acad uuid) returns void
  language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.kd_e_mentor(acad) then
    raise exception 'Só o mentor desta academia pode fazer isto.' using errcode = '42501';
  end if;
end;
$$;

grant execute on function privado.kd_tolerancia(uuid), privado.kd_nova_referencia(date),
  privado.kd_exigir_mentor(uuid) to authenticated;

-- Cria as mensalidades que faltam para um mês. Correr duas vezes não duplica.
create or replace function public.kd_gerar_mensalidades(p_academia uuid, p_periodo date) returns int
  language plpgsql security definer set search_path = '' as $$
declare
  per date := date_trunc('month', p_periodo)::date;
  tol int;
  n int;
begin
  perform privado.kd_exigir_mentor(p_academia);
  tol := privado.kd_tolerancia(p_academia);
  insert into public.faturas (academia_id, aluno_id, periodo, descricao, valor, moeda, referencia, vence)
  select p_academia, m.aluno_id, per, 'Mensalidade ' || to_char(per, 'MM/YYYY'), m.cobranca_mensal,
         coalesce(nullif(a.pagamento ->> 'moeda', ''), 'AOA'), privado.kd_nova_referencia(per),
         greatest(per + tol, current_date + tol)
    from public.membros m join public.academias a on a.id = m.academia_id
   where m.academia_id = p_academia and m.papel = 'aluno' and m.ativo and m.cobranca_mensal is not null
  on conflict (academia_id, aluno_id, periodo) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Liga (valor) ou desliga (null) a cobrança mensal de um aluno.
create or replace function public.kd_ligar_cobranca(p_academia uuid, p_aluno text, p_valor numeric) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  tol int;
  per date := date_trunc('month', current_date)::date;
begin
  perform privado.kd_exigir_mentor(p_academia);
  if p_valor is null then
    update public.membros set cobranca_mensal = null, acesso_ate = null
     where academia_id = p_academia and aluno_id = p_aluno and papel = 'aluno';
    return;
  end if;
  if p_valor < 0 then raise exception 'O valor não pode ser negativo.'; end if;
  tol := privado.kd_tolerancia(p_academia);
  update public.membros
     set cobranca_mensal = p_valor,
         acesso_ate = coalesce(acesso_ate, current_date + tol)   -- quem começa agora tem a tolerância para pagar
   where academia_id = p_academia and aluno_id = p_aluno and papel = 'aluno';
  if not found then raise exception 'Este aluno ainda não tem conta na nuvem.'; end if;
  insert into public.faturas (academia_id, aluno_id, periodo, descricao, valor, moeda, referencia, vence)
  select p_academia, p_aluno, per, 'Mensalidade ' || to_char(per, 'MM/YYYY'), p_valor,
         coalesce(nullif(a.pagamento ->> 'moeda', ''), 'AOA'), privado.kd_nova_referencia(per), current_date + tol
    from public.academias a where a.id = p_academia
  on conflict (academia_id, aluno_id, periodo) do nothing;
end;
$$;

-- O aluno entrega o comprovativo de uma fatura sua.
create or replace function public.kd_enviar_comprovativo(p_fatura uuid, p_caminho text) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  f public.faturas;
begin
  select * into f from public.faturas where id = p_fatura;
  if f.id is null or f.aluno_id is distinct from privado.kd_aluno_id(f.academia_id) then
    raise exception 'Fatura não encontrada.' using errcode = '42501';
  end if;
  if f.estado not in ('pendente', 'rejeitada') then
    raise exception 'Esta fatura já não aceita comprovativos.';
  end if;
  if p_caminho not like f.academia_id::text || '/' || f.aluno_id || '/%' then
    raise exception 'Comprovativo inválido.';
  end if;
  update public.faturas set comprovativo = p_caminho, estado = 'em_analise', nota_mentor = null where id = p_fatura;
end;
$$;

-- O mentor confirma: a fatura fica paga e o acesso vai até à próxima data de vencimento.
create or replace function public.kd_confirmar_pagamento(p_fatura uuid) returns date
  language plpgsql security definer set search_path = '' as $$
declare
  f public.faturas;
  ate date;
begin
  select * into f from public.faturas where id = p_fatura;
  if f.id is null then raise exception 'Fatura não encontrada.'; end if;
  perform privado.kd_exigir_mentor(f.academia_id);
  if f.estado in ('paga', 'anulada') then raise exception 'Esta fatura já está %.', f.estado; end if;
  update public.faturas set estado = 'paga', pago_em = now(), confirmado_por = (select auth.uid()) where id = p_fatura;
  update public.membros
     set acesso_ate = greatest(coalesce(acesso_ate, current_date),
                               (f.periodo + interval '1 month')::date + privado.kd_tolerancia(f.academia_id))
   where academia_id = f.academia_id and aluno_id = f.aluno_id and papel = 'aluno'
  returning acesso_ate into ate;
  return ate;
end;
$$;

create or replace function public.kd_rejeitar_pagamento(p_fatura uuid, p_nota text) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  f public.faturas;
begin
  select * into f from public.faturas where id = p_fatura;
  if f.id is null then raise exception 'Fatura não encontrada.'; end if;
  perform privado.kd_exigir_mentor(f.academia_id);
  if f.estado <> 'em_analise' then raise exception 'Só se rejeita um comprovativo em análise.'; end if;
  update public.faturas set estado = 'rejeitada', nota_mentor = nullif(trim(p_nota), '') where id = p_fatura;
end;
$$;

create or replace function public.kd_anular_fatura(p_fatura uuid) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  f public.faturas;
begin
  select * into f from public.faturas where id = p_fatura;
  if f.id is null then raise exception 'Fatura não encontrada.'; end if;
  perform privado.kd_exigir_mentor(f.academia_id);
  if f.estado = 'paga' then raise exception 'Uma fatura paga não se anula.'; end if;
  update public.faturas set estado = 'anulada' where id = p_fatura;
end;
$$;

revoke execute on function public.kd_gerar_mensalidades(uuid, date), public.kd_ligar_cobranca(uuid, text, numeric),
  public.kd_enviar_comprovativo(uuid, text), public.kd_confirmar_pagamento(uuid),
  public.kd_rejeitar_pagamento(uuid, text), public.kd_anular_fatura(uuid) from public, anon;
grant execute on function public.kd_gerar_mensalidades(uuid, date), public.kd_ligar_cobranca(uuid, text, numeric),
  public.kd_enviar_comprovativo(uuid, text), public.kd_confirmar_pagamento(uuid),
  public.kd_rejeitar_pagamento(uuid, text), public.kd_anular_fatura(uuid) to authenticated;

-- Comprovativos: privados, em <academia>/<aluno>/<fatura>.<ext>. O aluno sobe os seus
-- (mesmo suspenso — é assim que volta a ter acesso); o mentor lê os da academia.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovativos', 'comprovativos', false, 5242880,
        array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "comprovativos: ler" on storage.objects
  for select to authenticated using (
    bucket_id = 'comprovativos' and (
      privado.kd_e_mentor(privado.kd_academia_do_caminho(name))
      or (storage.foldername(name))[2] = privado.kd_aluno_id(privado.kd_academia_do_caminho(name))));
create policy "comprovativos: subir" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'comprovativos'
    and (storage.foldername(name))[2] = privado.kd_aluno_id(privado.kd_academia_do_caminho(name)));
create policy "comprovativos: substituir" on storage.objects
  for update to authenticated using (
    bucket_id = 'comprovativos'
    and (storage.foldername(name))[2] = privado.kd_aluno_id(privado.kd_academia_do_caminho(name)));
