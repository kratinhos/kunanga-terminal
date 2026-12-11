-- Período de teste e planos (mensal, trimestral, anual).
--
-- Um trader pode começar com um período de teste: a conta é a de sempre, com
-- utilizador e senha, mas o acesso vai só até membros.teste_ate. Passada essa
-- data sem plano pago, o acesso fica suspenso pela regra que já existe
-- (acesso_ate) — os dados ficam todos guardados.
--
-- Os preços dos planos vivem em academias.pagamento.planos
-- ({ "mensal": 15000, "trimestral": 40000, "anual": 150000 }) e a duração do
-- teste em academias.pagamento.teste_dias (14 por omissão).
--
-- O trader escolhe um plano e recebe uma fatura com referência; paga e envia
-- o comprovativo como numa mensalidade. Quando o mentor confirma, o teste
-- acaba e o acesso estende-se pelos meses do plano. É a mesma conta: nada
-- se perde na passagem.

alter table public.membros
  add column teste_ate date,          -- fim do período de teste (null = não está em teste)
  add column plano     text check (plano in ('mensal', 'trimestral', 'anual'));

alter table public.faturas
  add column meses int not null default 1 check (meses between 1 and 12),
  add column plano text check (plano in ('mensal', 'trimestral', 'anual'));

create or replace function privado.kd_meses_plano(p text) returns int
  language sql immutable set search_path = '' as $$
  select case p when 'mensal' then 1 when 'trimestral' then 3 when 'anual' then 12 end;
$$;

-- O mentor põe um aluno (normalmente um trader) em período de teste.
create or replace function public.kd_iniciar_teste(p_academia uuid, p_aluno text, p_dias int default null) returns date
  language plpgsql security definer set search_path = '' as $$
declare
  dias int;
  fim date;
begin
  perform privado.kd_exigir_mentor(p_academia);
  select coalesce(p_dias, nullif(a.pagamento ->> 'teste_dias', '')::int, 14) into dias
    from public.academias a where a.id = p_academia;
  if dias < 1 or dias > 90 then raise exception 'O teste tem de durar entre 1 e 90 dias.'; end if;
  fim := current_date + dias;
  update public.membros set teste_ate = fim, acesso_ate = fim, plano = null, cobranca_mensal = null
   where academia_id = p_academia and aluno_id = p_aluno and papel = 'aluno';
  if not found then raise exception 'Este trader ainda não tem conta na nuvem. Cria primeiro o acesso.'; end if;
  return fim;
end;
$$;

-- O mentor ativa um plano à mão (pagou fora do terminal) ou tira do teste.
-- Com p_plano null, o aluno sai do teste sem limite de acesso.
create or replace function public.kd_ativar_plano(p_academia uuid, p_aluno text, p_plano text) returns date
  language plpgsql security definer set search_path = '' as $$
declare
  ate date;
begin
  perform privado.kd_exigir_mentor(p_academia);
  if p_plano is not null and privado.kd_meses_plano(p_plano) is null then raise exception 'Plano desconhecido.'; end if;
  update public.membros
     set teste_ate = null, plano = p_plano,
         acesso_ate = case when p_plano is null then null
                           else (greatest(coalesce(acesso_ate, current_date), current_date)
                                 + make_interval(months => privado.kd_meses_plano(p_plano)))::date end
   where academia_id = p_academia and aluno_id = p_aluno and papel = 'aluno'
  returning acesso_ate into ate;
  if not found then raise exception 'Este aluno ainda não tem conta na nuvem.'; end if;
  return ate;
end;
$$;

-- O próprio trader escolhe um plano: cria (ou troca) a fatura em aberto.
-- Funciona também com o acesso suspenso — é assim que volta.
create or replace function public.kd_escolher_plano(p_academia uuid, p_plano text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare
  aluno text := privado.kd_aluno_id(p_academia);
  v_meses int := privado.kd_meses_plano(p_plano);
  preco numeric;
  v_moeda text;
  tol int;
  per date;
  f public.faturas;
  nome text := case p_plano when 'mensal' then 'Plano mensal' when 'trimestral' then 'Plano trimestral' else 'Plano anual' end;
begin
  if aluno is null then raise exception 'Só um trader da academia pode escolher um plano.' using errcode = '42501'; end if;
  if v_meses is null then raise exception 'Plano desconhecido.'; end if;
  select nullif(a.pagamento -> 'planos' ->> p_plano, '')::numeric, coalesce(nullif(a.pagamento ->> 'moeda', ''), 'AOA')
    into preco, v_moeda from public.academias a where a.id = p_academia;
  if preco is null or preco <= 0 then raise exception 'A academia ainda não definiu o preço deste plano.'; end if;
  tol := privado.kd_tolerancia(p_academia);

  -- Uma fatura de plano por aluno em aberto: troca o plano se ainda não foi paga.
  select * into f from public.faturas
   where academia_id = p_academia and aluno_id = aluno and plano is not null and estado in ('pendente', 'rejeitada', 'em_analise')
   order by criado_em desc limit 1;
  if f.id is not null then
    if f.estado = 'em_analise' then raise exception 'Já enviaste um comprovativo. Espera que o mentor o confirme.'; end if;
    update public.faturas set plano = p_plano, meses = v_meses, valor = preco, moeda = v_moeda, descricao = nome,
           vence = current_date + tol, nota_mentor = null, estado = 'pendente'
     where id = f.id;
    return f.id;
  end if;

  per := date_trunc('month', greatest(current_date, coalesce(
           (select m.acesso_ate from public.membros m where m.academia_id = p_academia and m.aluno_id = aluno and m.papel = 'aluno'),
           current_date)))::date;
  -- O período é a chave única do mês; se já houver fatura nesse mês, passa ao seguinte.
  while exists (select 1 from public.faturas where academia_id = p_academia and aluno_id = aluno and periodo = per) loop
    per := (per + interval '1 month')::date;
  end loop;
  insert into public.faturas (academia_id, aluno_id, periodo, descricao, valor, moeda, referencia, vence, meses, plano)
  values (p_academia, aluno, per, nome, preco, v_moeda, privado.kd_nova_referencia(per), current_date + tol, v_meses, p_plano)
  returning id into f.id;
  return f.id;
end;
$$;

-- Confirmar um pagamento: as faturas de plano tiram do teste e estendem o
-- acesso pelos meses do plano; as mensalidades continuam como antes.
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
  if f.plano is not null then
    update public.membros
       set teste_ate = null, plano = f.plano,
           acesso_ate = (greatest(coalesce(acesso_ate, current_date), current_date) + make_interval(months => f.meses))::date
     where academia_id = f.academia_id and aluno_id = f.aluno_id and papel = 'aluno'
    returning acesso_ate into ate;
  else
    update public.membros
       set acesso_ate = greatest(coalesce(acesso_ate, current_date),
                                 (f.periodo + interval '1 month')::date + privado.kd_tolerancia(f.academia_id))
     where academia_id = f.academia_id and aluno_id = f.aluno_id and papel = 'aluno'
    returning acesso_ate into ate;
  end if;
  return ate;
end;
$$;

grant execute on function privado.kd_meses_plano(text) to authenticated;
revoke execute on function public.kd_iniciar_teste(uuid, text, int), public.kd_ativar_plano(uuid, text, text),
  public.kd_escolher_plano(uuid, text) from public, anon;
grant execute on function public.kd_iniciar_teste(uuid, text, int), public.kd_ativar_plano(uuid, text, text),
  public.kd_escolher_plano(uuid, text) to authenticated;
