-- As funções que as regras usam saem da API: só as regras precisam delas.
-- (As regras guardam a função pelo identificador, por isso continuam a funcionar.)
-- kd_criar_academia fica exposta de propósito: é assim que um mentor novo cria a sua.
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

alter function public.kd_e_membro(uuid) set schema privado;
alter function public.kd_e_mentor(uuid) set schema privado;
alter function public.kd_meu_aluno(uuid) set schema privado;
alter function public.kd_academia_do_caminho(text) set schema privado;
