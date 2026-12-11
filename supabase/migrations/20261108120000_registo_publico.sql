-- Registo público de traders e os planos à vista na landing page.
--
-- Um trader pode criar a sua própria conta (Edge Function `registo`), com o
-- período de teste da academia, se a academia tiver o registo aberto
-- (academias.pagamento.registo_aberto = true). Os estudantes continuam a
-- ser inscritos só pelo mentor.
--
-- kd_planos_publicos devolve o que qualquer visitante pode ver: se o
-- registo está aberto, os dias de teste, a moeda e os preços dos planos.
-- Nunca o IBAN nem os outros dados de pagamento.

create or replace function public.kd_planos_publicos(p_academia uuid) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'registo_aberto', coalesce((a.pagamento ->> 'registo_aberto')::boolean, false),
    'teste_dias', coalesce(nullif(a.pagamento ->> 'teste_dias', '')::int, 14),
    'moeda', coalesce(nullif(a.pagamento ->> 'moeda', ''), 'AOA'),
    'planos', coalesce(a.pagamento -> 'planos', '{}'::jsonb))
  from public.academias a where a.id = p_academia;
$$;
revoke execute on function public.kd_planos_publicos(uuid) from public;
grant execute on function public.kd_planos_publicos(uuid) to anon, authenticated;
