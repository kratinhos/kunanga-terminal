-- Material de estudo inicial: os ebooks do pacote inicial, em PDF.
--
-- Balde privado, em <academia>/<livro>.pdf (inicial-1, merda-1…). O mentor envia e troca os
-- ficheiros na página Academia. Abrem-nos os alunos com acesso; as contas de
-- trader, que vêm do registo público, ficam de fora.

-- Aluno da academia com acesso em dia, e que a ficha do mentor não diz ser trader.
-- A ficha (mentor:<id>) só o mentor e o servidor a escrevem.
create or replace function privado.kd_e_estudante(acad uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.kd_meu_aluno(acad) is not null
     and not exists (select 1 from public.kunanga_docs d
                      where d.academia_id = acad
                        and d.chave = 'mentor:' || privado.kd_meu_aluno(acad)
                        and d.valor ->> 'tipo' = 'trader');
$$;
revoke execute on function privado.kd_e_estudante(uuid) from public, anon;
grant execute on function privado.kd_e_estudante(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materiais', 'materiais', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "materiais: ler" on storage.objects
  for select to authenticated using (
    bucket_id = 'materiais' and (
      privado.kd_e_mentor(privado.kd_academia_do_caminho(name))
      or privado.kd_e_estudante(privado.kd_academia_do_caminho(name))));
create policy "materiais: subir" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'materiais' and privado.kd_e_mentor(privado.kd_academia_do_caminho(name)));
create policy "materiais: substituir" on storage.objects
  for update to authenticated using (
    bucket_id = 'materiais' and privado.kd_e_mentor(privado.kd_academia_do_caminho(name)));
