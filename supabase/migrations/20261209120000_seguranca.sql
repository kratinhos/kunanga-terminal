-- Reforço de segurança (auditoria de 9 de dezembro de 2026).
--
-- 1. Registo de auditoria das operações administrativas (sem senhas nem tokens).
-- 2. Limites de pedidos por chave (IP, token) para as Edge Functions públicas.
-- 3. Permissões mínimas: o anon não toca em tabelas; ninguém faz TRUNCATE pela API.
-- 4. Capturas de ecrã: só imagens, até 5 MB.
-- 5. Cada pessoa cria no máximo 3 academias.
-- 6. Mentor com segundo fator (TOTP) ativo só tem poderes de mentor numa sessão aal2.

-- ---- 1. Auditoria ----------------------------------------------------------------
create table if not exists privado.auditoria (
  id          bigserial primary key,
  em          timestamptz not null default now(),
  academia_id uuid,
  ator        uuid,                 -- quem fez (null = sistema / Edge Function sem utilizador)
  acao        text not null,        -- ex.: membros.acesso, faturas.estado, contas.nova_senha
  alvo        text,                 -- aluno_id, id da fatura, código do certificado
  detalhes    jsonb not null default '{}'::jsonb
);
create index if not exists auditoria_academia_em on privado.auditoria (academia_id, em desc);
alter table privado.auditoria enable row level security;
revoke all on privado.auditoria from public, anon, authenticated;

create or replace function privado.kd_auditar(p_academia uuid, p_acao text, p_alvo text, p_detalhes jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into privado.auditoria (academia_id, ator, acao, alvo, detalhes)
  values (p_academia, (select auth.uid()), p_acao, p_alvo, coalesce(p_detalhes, '{}'::jsonb));
$$;
revoke all on function privado.kd_auditar(uuid, text, text, jsonb) from public, anon, authenticated;

-- Membros: quem entra, sai, muda de papel, de acesso ou de plano.
create or replace function privado.kd_auditar_membros() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d jsonb := '{}'::jsonb;
begin
  if tg_op = 'INSERT' then
    perform privado.kd_auditar(new.academia_id, 'membros.criado', coalesce(new.aluno_id, new.papel),
      jsonb_build_object('papel', new.papel, 'acesso_ate', new.acesso_ate, 'teste_ate', new.teste_ate));
    return new;
  elsif tg_op = 'DELETE' then
    perform privado.kd_auditar(old.academia_id, 'membros.apagado', coalesce(old.aluno_id, old.papel),
      jsonb_build_object('papel', old.papel));
    return old;
  end if;
  if new.papel is distinct from old.papel then d := d || jsonb_build_object('papel', jsonb_build_array(old.papel, new.papel)); end if;
  if new.ativo is distinct from old.ativo then d := d || jsonb_build_object('ativo', jsonb_build_array(old.ativo, new.ativo)); end if;
  if new.acesso_ate is distinct from old.acesso_ate then d := d || jsonb_build_object('acesso_ate', jsonb_build_array(old.acesso_ate, new.acesso_ate)); end if;
  if new.teste_ate is distinct from old.teste_ate then d := d || jsonb_build_object('teste_ate', jsonb_build_array(old.teste_ate, new.teste_ate)); end if;
  if new.plano is distinct from old.plano then d := d || jsonb_build_object('plano', jsonb_build_array(old.plano, new.plano)); end if;
  if new.cobranca_mensal is distinct from old.cobranca_mensal then d := d || jsonb_build_object('cobranca_mensal', jsonb_build_array(old.cobranca_mensal, new.cobranca_mensal)); end if;
  if d <> '{}'::jsonb then
    perform privado.kd_auditar(new.academia_id, 'membros.alterado', coalesce(new.aluno_id, new.papel), d);
  end if;
  return new;
end; $$;
drop trigger if exists auditar_membros on public.membros;
create trigger auditar_membros after insert or update or delete on public.membros
  for each row execute function privado.kd_auditar_membros();

-- Faturas: cada mudança de estado (paga, rejeitada, anulada…).
create or replace function privado.kd_auditar_faturas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform privado.kd_auditar(new.academia_id, 'faturas.criada', new.id::text,
      jsonb_build_object('aluno', new.aluno_id, 'valor', new.valor, 'plano', new.plano));
  elsif new.estado is distinct from old.estado then
    perform privado.kd_auditar(new.academia_id, 'faturas.estado', new.id::text,
      jsonb_build_object('aluno', new.aluno_id, 'de', old.estado, 'para', new.estado));
  end if;
  return new;
end; $$;
drop trigger if exists auditar_faturas on public.faturas;
create trigger auditar_faturas after insert or update on public.faturas
  for each row execute function privado.kd_auditar_faturas();

-- Certificados: emissão e revogação.
create or replace function privado.kd_auditar_certificados() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform privado.kd_auditar(new.academia_id, 'certificados.emitido', new.codigo, '{}'::jsonb);
  elsif new.revogado is distinct from old.revogado then
    perform privado.kd_auditar(new.academia_id, 'certificados.revogado', new.codigo,
      jsonb_build_object('revogado', new.revogado));
  end if;
  return new;
end; $$;
drop trigger if exists auditar_certificados on public.certificados;
create trigger auditar_certificados after insert or update on public.certificados
  for each row execute function privado.kd_auditar_certificados();

-- Ligação do robô MT5/MT4/cTrader: novo código ou conta desligada (o hash do código nunca vai para o registo).
create or replace function privado.kd_auditar_contas_ligadas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    perform privado.kd_auditar(old.academia_id, 'robo.desligado', old.aluno_id, '{}'::jsonb);
    return old;
  elsif tg_op = 'INSERT' or new.token_hash is distinct from old.token_hash then
    perform privado.kd_auditar(new.academia_id, 'robo.novo_codigo', new.aluno_id, '{}'::jsonb);
  end if;
  return new;
end; $$;
drop trigger if exists auditar_contas_ligadas on public.contas_ligadas;
create trigger auditar_contas_ligadas after insert or update or delete on public.contas_ligadas
  for each row execute function privado.kd_auditar_contas_ligadas();

-- As Edge Functions (service_role) registam o que fazem no Auth: senhas novas, contas criadas e apagadas.
create or replace function public.kd_registar_auditoria(p_academia uuid, p_ator uuid, p_acao text, p_alvo text, p_detalhes jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into privado.auditoria (academia_id, ator, acao, alvo, detalhes)
  values (p_academia, p_ator, left(p_acao, 60), left(p_alvo, 80), coalesce(p_detalhes, '{}'::jsonb));
$$;
revoke all on function public.kd_registar_auditoria(uuid, uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.kd_registar_auditoria(uuid, uuid, text, text, jsonb) to service_role;

-- O mentor lê o registo da sua academia (as últimas N entradas).
create or replace function public.kd_auditoria(p_academia uuid, p_limite int default 200)
returns table (em timestamptz, ator uuid, acao text, alvo text, detalhes jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.kd_exigir_mentor(p_academia);
  return query select a.em, a.ator, a.acao, a.alvo, a.detalhes from privado.auditoria a
   where a.academia_id = p_academia
   order by a.em desc limit least(greatest(coalesce(p_limite, 200), 1), 1000);
end; $$;
revoke all on function public.kd_auditoria(uuid, int) from public, anon;
grant execute on function public.kd_auditoria(uuid, int) to authenticated;

-- Fecha todas as sessões de uma conta (senha nova, conta suspensa, incidente).
-- Os refresh tokens vão com as sessões, por isso nenhum aparelho volta a entrar sem a senha.
create or replace function public.kd_terminar_sessoes(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = p_user;
$$;
revoke all on function public.kd_terminar_sessoes(uuid) from public, anon, authenticated;
grant execute on function public.kd_terminar_sessoes(uuid) to service_role;

-- ---- 2. Limites de pedidos -----------------------------------------------------
create table if not exists privado.limites (
  chave text not null,
  em    timestamptz not null default now()
);
create index if not exists limites_chave_em on privado.limites (chave, em);
alter table privado.limites enable row level security;
revoke all on privado.limites from public, anon, authenticated;

-- true se ainda cabe; regista o pedido. A chave já vem resumida (hash do IP), nunca o IP em claro.
create or replace function public.kd_limite(p_chave text, p_max int, p_janela_seg int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from privado.limites where em < now() - interval '1 day';
  select count(*) into n from privado.limites
   where chave = p_chave and em > now() - make_interval(secs => p_janela_seg);
  if n >= p_max then return false; end if;
  insert into privado.limites (chave) values (left(p_chave, 120));
  return true;
end; $$;
revoke all on function public.kd_limite(text, int, int) from public, anon, authenticated;
grant execute on function public.kd_limite(text, int, int) to service_role;

-- ---- 3. Permissões mínimas ------------------------------------------------------
-- O anon (sem sessão) só usa as funções públicas (marca, planos, certificados).
revoke all on public.academias, public.certificados, public.conta_operacoes, public.faturas,
              public.kunanga_docs, public.membros from anon;
-- TRUNCATE, TRIGGER e REFERENCES não fazem falta a ninguém pela API (e o RLS não trava o TRUNCATE).
revoke truncate, trigger, references on public.academias, public.certificados, public.conta_operacoes,
              public.faturas, public.kunanga_docs, public.membros from authenticated;

-- ---- 4. Capturas: só imagens, até 5 MB --------------------------------------------
update storage.buckets
   set file_size_limit = 5242880, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
 where id = 'capturas';

-- ---- 5. No máximo 3 academias por pessoa ------------------------------------------
create or replace function public.kd_criar_academia(nome text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  novo uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'É preciso ter sessão iniciada.';
  end if;
  if (select count(*) from public.membros m where m.user_id = (select auth.uid()) and m.papel = 'mentor') >= 3 then
    raise exception 'Já criaste o número máximo de academias (3).' using errcode = '42501';
  end if;
  if length(trim(coalesce(nome, ''))) not between 2 and 80 then
    raise exception 'O nome da academia tem de ter entre 2 e 80 letras.';
  end if;
  insert into public.academias (nome) values (trim(nome)) returning id into novo;
  insert into public.membros (academia_id, user_id, papel) values (novo, (select auth.uid()), 'mentor');
  return novo;
end; $$;

-- ---- 6. Segundo fator do mentor ----------------------------------------------------
-- Quem ativou o TOTP tem de entrar com ele (aal2) para mexer na academia.
-- Quem ainda não o ativou continua como estava.
create or replace function privado.kd_mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f
                      where f.user_id = (select auth.uid()) and f.status = 'verified');
$$;

create or replace function privado.kd_e_mentor(acad uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m
                 where m.academia_id = acad and m.user_id = (select auth.uid())
                   and m.papel = 'mentor' and m.ativo)
     and privado.kd_mfa_ok();
$$;
