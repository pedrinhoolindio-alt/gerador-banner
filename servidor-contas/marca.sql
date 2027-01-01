-- Quasar Studio: logo, telefone, nome da empresa, redes e lugar da logo guardados na conta, para valer em qualquer aparelho.
-- Só acrescenta: uma tabela, três funções, um balde fechado e três regras. Rode depois de planos.sql. Pode rodar de novo.
create table if not exists public.marcas (
  cliente uuid primary key references public.clientes(id) on delete cascade,
  dados jsonb not null default '{}'::jsonb check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 6000),
  logo text check (logo ~ '^[0-9a-f]{16}$'), -- marca da versão da imagem; null: sem logo
  mudou_em timestamptz not null default now()
);
-- ninguém lê nem escreve na tabela direto: só pelas funções abaixo, que trabalham sempre na linha de quem está dentro
alter table public.marcas enable row level security;
revoke all on table public.marcas from public, anon, authenticated;

create or replace function public.minha_marca() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('dados', m.dados, 'logo', m.logo, 'mudou_em', m.mudou_em)
  from public.marcas m join public.clientes c on c.id = m.cliente
  where m.cliente = (select auth.uid()) and private.vale(c) $$;

-- so_se_vazia: a marca que já estava no aparelho sobe na primeira entrada, sem passar por cima da que houver na conta
create or replace function public.guardar_marca(p_dados jsonb, p_logo text default null, so_se_vazia boolean default false) returns jsonb language plpgsql security definer set search_path to '' as $$
declare eu uuid := (select auth.uid()); limpo jsonb; begin
  if not exists (select 1 from public.clientes c where c.id = eu and private.vale(c)) then raise exception 'proibido' using errcode = 'P0001'; end if;
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' or octet_length(p_dados::text) > 6000 or (p_logo is not null and p_logo !~ '^[0-9a-f]{16}$') then raise exception 'pedido' using errcode = 'P0001'; end if;
  limpo := jsonb_strip_nulls(jsonb_build_object(
    'telefone', left(p_dados ->> 'telefone', 40), 'empresa', left(p_dados ->> 'empresa', 40),
    'redes', case when jsonb_typeof(p_dados -> 'redes') = 'object' then p_dados -> 'redes' end,
    'lugares', case when jsonb_typeof(p_dados -> 'lugares') = 'object' then p_dados -> 'lugares' end,
    'livre', case when jsonb_typeof(p_dados -> 'livre') = 'boolean' then p_dados -> 'livre' end));
  if so_se_vazia then insert into public.marcas(cliente, dados, logo) values (eu, limpo, p_logo) on conflict (cliente) do nothing;
  else insert into public.marcas(cliente, dados, logo) values (eu, limpo, p_logo) on conflict (cliente) do update set dados = excluded.dados, logo = excluded.logo, mudou_em = now(); end if;
  return public.minha_marca(); end $$;

-- a imagem de cada um tem um lugar só: <id da conta>/logo
create or replace function public.minha_logo(nome text) returns boolean language sql stable security definer set search_path to '' as $$
  select nome = (select auth.uid())::text || '/logo' and exists (select 1 from public.clientes c where c.id = (select auth.uid()) and private.vale(c)) $$;

revoke all on function public.minha_marca(), public.guardar_marca(jsonb, text, boolean), public.minha_logo(text) from public, anon;
grant execute on function public.minha_marca(), public.guardar_marca(jsonb, text, boolean), public.minha_logo(text) to authenticated;

do $$ begin if to_regclass('storage.objects') is not null then
  insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values ('marcas', 'marcas', false, 2097152, array['image/png', 'image/webp', 'image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
  drop policy if exists "marca: ver a minha" on storage.objects; drop policy if exists "marca: enviar a minha" on storage.objects; drop policy if exists "marca: trocar a minha" on storage.objects;
  create policy "marca: ver a minha" on storage.objects for select to authenticated using (bucket_id = 'marcas' and public.minha_logo(name));
  create policy "marca: enviar a minha" on storage.objects for insert to authenticated with check (bucket_id = 'marcas' and public.minha_logo(name));
  create policy "marca: trocar a minha" on storage.objects for update to authenticated using (bucket_id = 'marcas' and public.minha_logo(name)) with check (bucket_id = 'marcas' and public.minha_logo(name));
end if; end $$;

-- Para voltar atrás: drop policy das três regras em storage.objects; drop function minha_logo, guardar_marca, minha_marca; drop table public.marcas. O balde vazio se apaga pelo painel do Supabase.
