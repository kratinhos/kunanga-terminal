-- Fase 1 — contas reais e regras de acesso.
--
-- Aditiva: acrescenta academias, membros, as funções que as regras usam e as
-- regras novas. A política aberta antiga ("academia", using true) só sai na
-- migração seguinte, quando o cliente novo já estiver publicado — até lá as
-- duas convivem, e o terminal antigo continua a funcionar.

-- 0. Cópia de segurança, fechada à API.
create table if not exists public.kunanga_docs_backup_20261104 as
  select * from public.kunanga_docs;
alter table public.kunanga_docs_backup_20261104 enable row level security;
revoke all on public.kunanga_docs_backup_20261104 from anon, authenticated;

-- 1. Academias e quem pertence a cada uma.
create table public.academias (
  id        uuid primary key default gen_random_uuid(),
  nome      text not null,
  criado_em timestamptz not null default now()
);

create table public.membros (
  academia_id uuid not null references public.academias(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  papel       text not null check (papel in ('mentor', 'aluno')),
  aluno_id    text,                 -- o id do aluno no terminal (aluno:<id>, mentor:<id>)
  username    text,
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now(),
  primary key (academia_id, user_id),
  unique (academia_id, username),
  unique (academia_id, aluno_id),
  check (papel = 'mentor' or aluno_id is not null)
);
create index membros_user on public.membros(user_id);

alter table public.academias enable row level security;
alter table public.membros enable row level security;

-- 2. Cada documento passa a pertencer a uma academia pelo id. A coluna antiga
--    `academia` (texto) recebe o mesmo id em texto, para a chave primária
--    (academia, chave) continuar única sem a mudar.
alter table public.kunanga_docs
  add column academia_id uuid references public.academias(id) on delete cascade;
create unique index kunanga_docs_academia_id_chave on public.kunanga_docs(academia_id, chave);

-- 3. Funções que as regras usam. security definer para lerem `membros` sem
--    recursão nas regras de `membros`; search_path vazio contra sequestro.
create or replace function public.kd_e_membro(acad uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m
                 where m.academia_id = acad and m.user_id = (select auth.uid()) and m.ativo);
$$;

create or replace function public.kd_e_mentor(acad uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m
                 where m.academia_id = acad and m.user_id = (select auth.uid())
                   and m.papel = 'mentor' and m.ativo);
$$;

create or replace function public.kd_meu_aluno(acad uuid) returns text
  language sql stable security definer set search_path = '' as $$
  select m.aluno_id from public.membros m
   where m.academia_id = acad and m.user_id = (select auth.uid())
     and m.papel = 'aluno' and m.ativo
   limit 1;
$$;

-- A primeira pasta de um caminho do Storage, como uuid (null se não for).
create or replace function public.kd_academia_do_caminho(nome text) returns uuid
  language plpgsql immutable set search_path = '' as $$
begin
  return (storage.foldername(nome))[1]::uuid;
exception when others then
  return null;
end;
$$;

revoke execute on function public.kd_e_membro(uuid), public.kd_e_mentor(uuid),
  public.kd_meu_aluno(uuid), public.kd_academia_do_caminho(text) from public, anon;
grant execute on function public.kd_e_membro(uuid), public.kd_e_mentor(uuid),
  public.kd_meu_aluno(uuid), public.kd_academia_do_caminho(text) to authenticated;

-- 4. Regras. Só para utilizadores autenticados; o anon não tem nenhuma.
create policy "membro lê a sua academia" on public.academias
  for select to authenticated using (public.kd_e_membro(id));

create policy "cada um lê-se; o mentor lê a turma" on public.membros
  for select to authenticated
  using (user_id = (select auth.uid()) or public.kd_e_mentor(academia_id));

create policy "ler documentos" on public.kunanga_docs
  for select to authenticated using (
    academia_id is not null and (
      public.kd_e_mentor(academia_id)
      or (chave = 'academia' and public.kd_e_membro(academia_id))
      or chave = 'aluno:'  || public.kd_meu_aluno(academia_id)
      or chave = 'mentor:' || public.kd_meu_aluno(academia_id)
    ));

create policy "criar documentos" on public.kunanga_docs
  for insert to authenticated with check (
    academia_id is not null and academia = academia_id::text and (
      (public.kd_e_mentor(academia_id) and (chave = 'academia' or chave like 'mentor:%'))
      or chave = 'aluno:' || public.kd_meu_aluno(academia_id)
    ));

create policy "atualizar documentos" on public.kunanga_docs
  for update to authenticated
  using (
    academia_id is not null and (
      (public.kd_e_mentor(academia_id) and (chave = 'academia' or chave like 'mentor:%'))
      or chave = 'aluno:' || public.kd_meu_aluno(academia_id)
    ))
  with check (
    academia_id is not null and academia = academia_id::text and (
      (public.kd_e_mentor(academia_id) and (chave = 'academia' or chave like 'mentor:%'))
      or chave = 'aluno:' || public.kd_meu_aluno(academia_id)
    ));

create policy "apagar documentos" on public.kunanga_docs
  for delete to authenticated using (public.kd_e_mentor(academia_id));

-- 5. Capturas de ecrã: privadas, em <academia_id>/<aluno_id>/<ficheiro>.
insert into storage.buckets (id, name, public)
values ('capturas', 'capturas', false)
on conflict (id) do update set public = false;

create policy "capturas: ler" on storage.objects
  for select to authenticated using (
    bucket_id = 'capturas' and (
      public.kd_e_mentor(public.kd_academia_do_caminho(name))
      or (storage.foldername(name))[2] = public.kd_meu_aluno(public.kd_academia_do_caminho(name))
    ));

create policy "capturas: subir" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'capturas'
    and (storage.foldername(name))[2] = public.kd_meu_aluno(public.kd_academia_do_caminho(name)));

create policy "capturas: substituir" on storage.objects
  for update to authenticated using (
    bucket_id = 'capturas'
    and (storage.foldername(name))[2] = public.kd_meu_aluno(public.kd_academia_do_caminho(name)));

-- 6. Uma academia nova: quem a cria fica como mentor dela.
create or replace function public.kd_criar_academia(nome text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare
  novo uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'É preciso ter sessão iniciada.';
  end if;
  insert into public.academias (nome) values (trim(nome)) returning id into novo;
  insert into public.membros (academia_id, user_id, papel) values (novo, (select auth.uid()), 'mentor');
  return novo;
end;
$$;
revoke execute on function public.kd_criar_academia(text) from public, anon;
grant execute on function public.kd_criar_academia(text) to authenticated;
