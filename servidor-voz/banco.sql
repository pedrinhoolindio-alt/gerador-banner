-- Quasar Studio: pacotes (teste 7 dias, estático, vídeo sem narração, vídeo com narração) e catálogo de vozes.
-- Cole este arquivo uma vez no SQL Editor do Supabase e clique em Run.

-- 1. Plano, validade do teste de 7 dias e saldo de créditos de narração na tabela de clientes
alter table public.clientes
  add column if not exists plano text not null default 'video',
  add column if not exists teste_ate timestamptz,
  add column if not exists creditos_voz integer not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'clientes_plano_valido'
  ) then
    alter table public.clientes
      add constraint clientes_plano_valido
      check (plano in ('teste', 'estatico', 'video', 'audio'));
  end if;
end $$;

-- 2. Catálogo de vozes (somente o dono cadastra e ativa; clientes apenas escolhem as ativas)
create table if not exists public.vozes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  eleven_id text not null,
  descricao text not null default '',
  categoria text not null default 'geral',
  stability real not null default 0.45,
  similarity real not null default 0.80,
  style real not null default 0.35,
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

alter table public.vozes enable row level security;

-- 3. Histórico de uso de narração (para o dono acompanhar o consumo)
create table if not exists public.uso_voz (
  id bigserial primary key,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  voz_id uuid references public.vozes(id) on delete set null,
  tipo text not null default 'jogo',
  caracteres integer not null default 0,
  criado_em timestamptz not null default now()
);

alter table public.uso_voz enable row level security;

-- 4. Débito atômico de 1 crédito (impede clique duplo de gastar menos créditos do que deveria)
create or replace function public.consumir_credito_voz(p_cliente uuid)
returns table(ok boolean, motivo text, creditos integer, ilimitado boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cli record;
  v_novo integer;
begin
  select id, papel, ativo, plano, teste_ate, creditos_voz
    into v_cli
    from public.clientes
   where id = p_cliente
   for update;

  if not found or v_cli.ativo is not true then
    return query select false, 'bloqueado'::text, 0, false;
    return;
  end if;

  if v_cli.papel = 'dono' then
    return query select true, 'dono'::text, v_cli.creditos_voz, true;
    return;
  end if;

  if v_cli.teste_ate is not null and v_cli.teste_ate <= now() then
    return query select false, 'teste_vencido'::text, v_cli.creditos_voz, false;
    return;
  end if;

  if v_cli.plano = 'estatico' then
    return query select false, 'sem_plano'::text, v_cli.creditos_voz, false;
    return;
  end if;

  if v_cli.creditos_voz <= 0 then
    return query select false, 'sem_creditos'::text, 0, false;
    return;
  end if;

  update public.clientes
     set creditos_voz = creditos_voz - 1
   where id = p_cliente
     and creditos_voz > 0
  returning creditos_voz into v_novo;

  if v_novo is null then
    return query select false, 'sem_creditos'::text, 0, false;
    return;
  end if;

  return query select true, 'ok'::text, v_novo, false;
end;
$$;

-- 5. Estorno automático se a ElevenLabs falhar
create or replace function public.devolver_credito_voz(p_cliente uuid)
returns integer
language sql
security definer
set search_path = public
as $$
  update public.clientes
     set creditos_voz = creditos_voz + 1
   where id = p_cliente
  returning creditos_voz;
$$;

-- 6. Ajuste de pacote de créditos pelo dono (ex.: +5, +10, +30)
create or replace function public.ajustar_creditos_voz(p_cliente uuid, p_delta integer)
returns integer
language sql
security definer
set search_path = public
as $$
  update public.clientes
     set creditos_voz = greatest(0, creditos_voz + p_delta)
   where id = p_cliente
  returning creditos_voz;
$$;

-- Somente o servidor (service_role) pode executar essas funções
revoke all on function public.consumir_credito_voz(uuid) from public, anon, authenticated;
revoke all on function public.devolver_credito_voz(uuid) from public, anon, authenticated;
revoke all on function public.ajustar_creditos_voz(uuid, integer) from public, anon, authenticated;
grant execute on function public.consumir_credito_voz(uuid) to service_role;
grant execute on function public.devolver_credito_voz(uuid) to service_role;
grant execute on function public.ajustar_creditos_voz(uuid, integer) to service_role;
