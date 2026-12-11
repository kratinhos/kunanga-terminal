-- O convite automático do mentor da academia existente já serviu: a conta
-- foi criada e ficou ligada. Daqui em diante, um mentor novo cria a sua
-- academia pelo terminal (kd_criar_academia).
drop trigger if exists kd_convite_mentor on auth.users;
drop function if exists public.kd_convite_mentor();
