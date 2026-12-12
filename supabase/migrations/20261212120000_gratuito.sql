-- Terminal gratuito a partir de uma data.
--
-- academias.pagamento.gratuito_desde ('AAAA-MM-DD') marca o dia em que o
-- terminal deixa de ter planos e período de teste. Sem essa chave nada muda:
-- cada academia decide por si.
--
-- A mensalidade de um curso (membros.cobranca_mensal) é outra coisa e continua
-- a valer: só fica livre quem não tem mensalidade ligada.

-- O dia conta-se pela hora de Luanda, não pela UTC do servidor.
create or replace function privado.kd_gratuito(acad uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select nullif(a.pagamento ->> 'gratuito_desde', '')::date
                            <= (now() at time zone 'Africa/Luanda')::date
                     from public.academias a where a.id = acad), false);
$$;

create or replace function privado.kd_meu_aluno(acad uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.aluno_id from public.membros m
   where m.academia_id = acad and m.user_id = (select auth.uid())
     and m.papel = 'aluno' and m.ativo
     and (m.acesso_ate is null or m.acesso_ate >= current_date
          or (m.cobranca_mensal is null and privado.kd_gratuito(acad)))
   limit 1;
$$;

-- Planos: nenhum depois da data; antes dela, só o mensal, para ninguém pagar
-- três meses ou um ano de uma coisa que vai ser grátis.
create or replace function privado.kd_travar_planos() returns trigger
language plpgsql security definer set search_path = '' as $$
declare desde date;
begin
  if new.plano is null then return new; end if;
  select nullif(a.pagamento ->> 'gratuito_desde', '')::date into desde from public.academias a where a.id = new.academia_id;
  if desde is null then return new; end if;
  if privado.kd_gratuito(new.academia_id) then
    raise exception 'O terminal é gratuito. Não precisas de plano.';
  end if;
  if coalesce(new.meses, 1) > 1 then
    raise exception 'O terminal fica gratuito a %. Até lá só há o plano mensal.', to_char(desde, 'DD/MM/YYYY');
  end if;
  return new;
end; $$;
drop trigger if exists travar_planos on public.faturas;
create trigger travar_planos before insert or update of plano on public.faturas
  for each row execute function privado.kd_travar_planos();

-- A página pública (landing e registo) sabe se já é grátis, ou quando vai ser.
create or replace function public.kd_planos_publicos(p_academia uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'registo_aberto', coalesce((a.pagamento ->> 'registo_aberto')::boolean, false),
    'teste_dias', coalesce(nullif(a.pagamento ->> 'teste_dias', '')::int, 14),
    'moeda', coalesce(nullif(a.pagamento ->> 'moeda', ''), 'AOA'),
    'planos', coalesce(a.pagamento -> 'planos', '{}'::jsonb),
    'promo', nullif(a.pagamento ->> 'promo', ''),
    'gratuito_desde', nullif(a.pagamento ->> 'gratuito_desde', ''),
    'gratuito', privado.kd_gratuito(a.id))
  from public.academias a where a.id = p_academia;
$$;

-- Guardar a página Academia num terminal antigo não apaga a data.
create or replace function public.kd_guardar_academia(p_academia uuid, p_marca jsonb, p_pagamento jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.kd_e_mentor(p_academia) then
    raise exception 'Só o mentor desta academia pode mudar isto.' using errcode = '42501';
  end if;
  update public.academias set
    marca     = coalesce(p_marca, marca),
    pagamento = case
      when p_pagamento is null then pagamento
      when p_pagamento ? 'gratuito_desde' then p_pagamento
      else p_pagamento || jsonb_strip_nulls(jsonb_build_object('gratuito_desde', pagamento -> 'gratuito_desde'))
    end,
    nome      = coalesce(nullif(trim(p_marca ->> 'nome'), ''), nome)
  where id = p_academia;
end; $$;
