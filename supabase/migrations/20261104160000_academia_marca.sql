-- Fase 2 · A — a marca de cada academia e os dados para os alunos pagarem.

alter table public.academias
  add column marca     jsonb not null default '{}'::jsonb,   -- { nome, slogan, cor, cor2, logo }
  add column pagamento jsonb not null default '{}'::jsonb;   -- { iban, titular, banco, express, moeda, tolerancia_dias, instrucoes }

-- O ecrã de entrada mostra a marca antes de haver sessão: só o que é público.
-- Os dados de pagamento nunca saem por aqui (os membros leem-nos pela tabela).
create or replace function public.kd_marca(p_academia uuid) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'nome',   coalesce(nullif(a.marca ->> 'nome', ''), a.nome),
    'slogan', a.marca ->> 'slogan',
    'cor',    a.marca ->> 'cor',
    'cor2',   a.marca ->> 'cor2',
    'logo',   a.marca ->> 'logo')
  from public.academias a where a.id = p_academia;
$$;
revoke execute on function public.kd_marca(uuid) from public;
grant execute on function public.kd_marca(uuid) to anon, authenticated;

-- Só o mentor muda a marca e os dados de pagamento da sua academia.
create or replace function public.kd_guardar_academia(p_academia uuid, p_marca jsonb, p_pagamento jsonb) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if not privado.kd_e_mentor(p_academia) then
    raise exception 'Só o mentor desta academia pode mudar isto.' using errcode = '42501';
  end if;
  update public.academias set
    marca     = coalesce(p_marca, marca),
    pagamento = coalesce(p_pagamento, pagamento),
    nome      = coalesce(nullif(trim(p_marca ->> 'nome'), ''), nome)
  where id = p_academia;
end;
$$;
revoke execute on function public.kd_guardar_academia(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.kd_guardar_academia(uuid, jsonb, jsonb) to authenticated;

-- Logotipos: públicos por natureza; só o mentor escreve na pasta da sua academia.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marcas', 'marcas', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- (A leitura pública é pelo endereço /public; esta regra só serve à substituição.)
create policy "marcas: ler" on storage.objects
  for select to authenticated using (
    bucket_id = 'marcas' and privado.kd_e_mentor(privado.kd_academia_do_caminho(name)));
create policy "marcas: subir" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'marcas' and privado.kd_e_mentor(privado.kd_academia_do_caminho(name)));
create policy "marcas: substituir" on storage.objects
  for update to authenticated using (
    bucket_id = 'marcas' and privado.kd_e_mentor(privado.kd_academia_do_caminho(name)));
