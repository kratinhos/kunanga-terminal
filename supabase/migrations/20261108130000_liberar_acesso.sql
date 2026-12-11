-- O mentor liberta o acesso de um trader suspenso, e os planos públicos
-- dizem qual está em promoção.
--
-- Quando o teste ou o plano acaba sem pagamento, o acesso fica cortado pelo
-- servidor (membros.acesso_ate, nas regras de leitura). Só volta quando o
-- mentor intervém: confirma um pagamento, ativa um plano, ou liberta o
-- acesso por uns dias (ou sem limite) com kd_liberar_acesso.

create or replace function public.kd_liberar_acesso(p_academia uuid, p_aluno text, p_dias int default null) returns date
  language plpgsql security definer set search_path = '' as $$
declare
  ate date;
begin
  perform privado.kd_exigir_mentor(p_academia);
  if p_dias is not null and (p_dias < 1 or p_dias > 366) then raise exception 'Entre 1 e 366 dias.'; end if;
  update public.membros
     set acesso_ate = case when p_dias is null then null else current_date + p_dias end,
         teste_ate = null, ativo = true
   where academia_id = p_academia and aluno_id = p_aluno and papel = 'aluno'
  returning acesso_ate into ate;
  if not found then raise exception 'Este aluno ainda não tem conta na nuvem.'; end if;
  return ate;
end;
$$;
revoke execute on function public.kd_liberar_acesso(uuid, text, int) from public, anon;
grant execute on function public.kd_liberar_acesso(uuid, text, int) to authenticated;

create or replace function public.kd_planos_publicos(p_academia uuid) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'registo_aberto', coalesce((a.pagamento ->> 'registo_aberto')::boolean, false),
    'teste_dias', coalesce(nullif(a.pagamento ->> 'teste_dias', '')::int, 14),
    'moeda', coalesce(nullif(a.pagamento ->> 'moeda', ''), 'AOA'),
    'planos', coalesce(a.pagamento -> 'planos', '{}'::jsonb),
    'promo', nullif(a.pagamento ->> 'promo', ''))
  from public.academias a where a.id = p_academia;
$$;
