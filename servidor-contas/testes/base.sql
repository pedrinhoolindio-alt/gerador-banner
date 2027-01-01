-- O mínimo do Supabase para os testes rodarem num Postgres vazio, na própria máquina. Nunca rode no banco de verdade.
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema private;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, last_sign_in_at timestamptz, encrypted_password text, raw_app_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
create table public.clientes (id uuid primary key default gen_random_uuid(), nome text not null, email text not null unique, papel text not null default 'cliente', ativo boolean not null default true, criado_em timestamptz not null default now());
create table public.convites (resumo text primary key, cliente uuid not null references public.clientes(id), usado_em timestamptz, vence_em timestamptz not null default now() + interval '7 days');
