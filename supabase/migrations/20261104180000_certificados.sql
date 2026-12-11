-- Fase 2 · C — certificados que qualquer pessoa pode confirmar.
--
-- O certificado continua a nascer na ficha do aluno; esta tabela é o registo
-- público mínimo. Ninguém a lista: confirma-se um código de cada vez, pela RPC
-- `kd_verificar_certificado`, que devolve só o que vem impresso no papel.

create table public.certificados (
  codigo      text primary key,
  academia_id uuid not null references public.academias(id) on delete cascade,
  aluno_id    text not null,
  aluno_nome  text not null,
  curso       text not null,
  horas       int,
  temas       int,
  emitido_em  date not null,
  revogado    boolean not null default false,
  criado_em   timestamptz not null default now()
);
alter table public.certificados enable row level security;

create policy "certificados: mentor lê" on public.certificados
  for select to authenticated using (privado.kd_e_mentor(academia_id));
create policy "certificados: mentor emite" on public.certificados
  for insert to authenticated with check (privado.kd_e_mentor(academia_id));
create policy "certificados: mentor corrige" on public.certificados
  for update to authenticated using (privado.kd_e_mentor(academia_id)) with check (privado.kd_e_mentor(academia_id));

create or replace function public.kd_verificar_certificado(p_codigo text) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'codigo', c.codigo, 'aluno', c.aluno_nome, 'curso', c.curso, 'horas', c.horas, 'temas', c.temas,
    'emitido_em', c.emitido_em, 'valido', not c.revogado,
    'academia', coalesce(nullif(a.marca ->> 'nome', ''), a.nome))
  from public.certificados c join public.academias a on a.id = c.academia_id
  where c.codigo = upper(trim(p_codigo));
$$;
revoke execute on function public.kd_verificar_certificado(text) from public;
grant execute on function public.kd_verificar_certificado(text) to anon, authenticated;
