-- O mínimo do Supabase para aplicar as migrações reais fora dele. As definições de
-- auth.uid() e das concessões imitam as do projeto hospedado.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

-- No Supabase quem migra não é superusuário. Usar um aqui esconderia falta de permissão
-- dentro das funções "security definer".
create role migrador nologin;
do $$ begin execute format('grant create on database %I to migrador', current_database()); end $$;

create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb
);
create function auth.uid() returns uuid language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role, migrador;
grant select, delete, references, trigger on auth.users to migrador;
