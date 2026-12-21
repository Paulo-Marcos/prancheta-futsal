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

-- As concessões do storage são largas de propósito, como no Supabase: lá quem nega é só
-- a política.
create schema storage authorization migrador;
create table storage.buckets (
  id text primary key,
  name text not null unique,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text,
  unique (bucket_id, name)
);
alter table storage.buckets owner to migrador;
alter table storage.objects owner to migrador;
alter table storage.buckets enable row level security;
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant all on storage.buckets, storage.objects to anon, authenticated, service_role;
