-- Fase 1 — fecha a base de dados e passa a academia existente para o modelo novo.
-- Corre depois de o terminal novo estar publicado (o antigo deixa de sincronizar).

-- 1. Sai a política aberta: a partir daqui só valem as regras por conta.
drop policy if exists "academia" on public.kunanga_docs;

-- 2. A academia que já existia ganha um id, e os seus documentos passam a ser dela.
--    As outras duas (só com o documento da academia, sem alunos) ficam sem id:
--    invisíveis para toda a gente, e guardadas na cópia de segurança.
do $$
declare
  nova uuid;
begin
  if exists (select 1 from public.kunanga_docs where academia = 'Kunanga academy test' and academia_id is null) then
    insert into public.academias (nome) values ('Kunanga academy test') returning id into nova;
    update public.kunanga_docs set academia_id = nova, academia = nova::text
     where academia = 'Kunanga academy test';
  end if;
end $$;

-- 3. Nada que sirva para entrar continua nos documentos.
update public.kunanga_docs set valor = valor - 'senhaSal' - 'senhaHash' - 'senha' - 'codigo'
 where chave like 'mentor:%' or chave like 'aluno:%';
update public.kunanga_docs set valor = jsonb_set(valor, '{mentor}', (valor -> 'mentor') - 'chave' - 'codigo')
 where chave = 'academia' and valor ? 'mentor';

-- 4. O mentor da academia existente fica ligado a ela quando criar a conta,
--    seja qual for o caminho (registo no terminal ou convite). Sai assim que
--    tiver servido — ver a migração seguinte.
create or replace function public.kd_convite_mentor() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  -- Na cópia pública o email real do mentor foi trocado por este exemplo.
  if lower(new.email) = 'email-do-mentor@exemplo.com' then
    insert into public.membros (academia_id, user_id, papel)
    select a.id, new.id, 'mentor' from public.academias a where a.nome = 'Kunanga academy test'
    on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.kd_convite_mentor() from public, anon, authenticated;

create trigger kd_convite_mentor after insert on auth.users
  for each row execute function public.kd_convite_mentor();
