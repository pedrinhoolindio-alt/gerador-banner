-- Quasar Studio: planos, teste de 3 dias, revendedor e créditos. Só acrescenta: quem já tinha conta fica no plano completo, sem vencimento.
alter table public.clientes
  add column if not exists revendedor boolean not null default false,
  add column if not exists de uuid references public.clientes(id),
  add column if not exists plano text not null default 'narracao' check (plano in ('teste','imagem','video','narracao')),
  add column if not exists vence_em timestamptz,
  add column if not exists creditos integer not null default 0 check (creditos >= 0),
  add column if not exists fone text check (char_length(fone) <= 20),
  add column if not exists teste_videos integer not null default 0,
  add column if not exists teste_som_ate timestamptz;
create index if not exists clientes_de on public.clientes(de) where de is not null;

-- o que Pedro pode querer mudar fica aqui, num lugar só: dias do teste, quantos vídeos com narração ele dá, preços, e quantos créditos cada plano gasta por mês
create table if not exists public.regras (chave text primary key, valor jsonb not null);
alter table public.regras enable row level security;
revoke all on public.regras from anon, authenticated;
insert into public.regras values ('teste_dias','3'), ('teste_narrados','1'), ('creditos_por_mes','{"imagem":1,"video":1,"narracao":1}'),
  ('precos','{"imagem":{"1":29.90,"3":81.00,"6":153.00,"12":288.00},"video":{"1":49.90,"3":134.70,"6":254.40,"12":479.00},"narracao":{"1":69.90,"3":188.70,"6":356.40,"12":671.00}}') on conflict do nothing;

-- tudo o que mexe em crédito ou plano deixa uma linha. ref: número do pagamento, que só vale uma vez
create table if not exists public.extrato (id bigint generated always as identity primary key, conta uuid not null references public.clientes(id), tipo text not null check (tipo in ('entrada','retirada','uso','plano','teste')),
  creditos integer not null default 0, saldo integer, cliente uuid references public.clientes(id), plano text, meses integer, por uuid references public.clientes(id), ref text unique, em timestamptz not null default now());
create index if not exists extrato_conta on public.extrato(conta, id desc);
create index if not exists extrato_cliente on public.extrato(cliente) where cliente is not null;
create index if not exists extrato_por on public.extrato(por) where por is not null;
alter table public.extrato enable row level security;
revoke all on public.extrato from anon, authenticated;

create or replace function private.regra(k text) returns jsonb language sql stable security definer set search_path to '' as $$ select valor from public.regras where chave = k $$;
create or replace function private.vale(c public.clientes) returns boolean language sql stable set search_path to '' as $$ select c.ativo and (c.vence_em is null or c.vence_em > now()) $$;

-- libera, renova ou troca o plano. meses null: sem vencimento (só Pedro). meses 0: troca o plano e mantém a data (só Pedro).
-- quem null: pagamento reconhecido. Revendedor paga em créditos, na mesma operação: ou acontece tudo, ou nada
create or replace function public.dar_plano(quem uuid, alvo uuid, p text, m integer, r text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare eu public.clientes; c public.clientes; custo integer := 0; resta integer; ate timestamptz; peso jsonb; begin
  if p not in ('imagem','video','narracao') or (m is not null and m not in (0,1,3,6,12)) then raise exception 'pedido' using errcode = 'P0001'; end if;
  if r is not null and exists (select 1 from public.extrato where ref = r) then return jsonb_build_object('repetido', true); end if;
  if quem is not null then select * into eu from public.clientes where id = quem for update; if not private.vale(eu) or not (eu.papel = 'dono' or eu.revendedor) then raise exception 'proibido' using errcode = 'P0001'; end if; end if;
  select * into c from public.clientes where id = alvo for update; if not found or c.papel = 'dono' then raise exception 'nao_achei' using errcode = 'P0001'; end if;
  if quem is not null and eu.papel <> 'dono' then
    if c.de is distinct from quem then raise exception 'nao_achei' using errcode = 'P0001'; end if; if coalesce(m, 0) < 1 then raise exception 'pedido' using errcode = 'P0001'; end if;
    custo := coalesce((private.regra('creditos_por_mes') ->> p)::integer, 1) * m;
    update public.clientes set creditos = creditos - custo where id = quem and creditos >= custo returning creditos into resta; if not found then raise exception 'sem_credito' using errcode = 'P0001'; end if;
  elsif quem is null and coalesce(m, 0) < 1 then raise exception 'pedido' using errcode = 'P0001'; end if;
  -- o tempo que resta continua valendo; subindo para um plano mais caro, ele encolhe na mesma proporção, para ninguém comprar um ano do barato e virar o caro
  if quem is null then select jsonb_object_agg(k, v -> '1') into peso from jsonb_each(private.regra('precos')) as x(k, v); elsif eu.papel <> 'dono' then peso := private.regra('creditos_por_mes'); end if;
  ate := case when m is null then null when m = 0 then case when c.plano = 'teste' then null else c.vence_em end
    else now() + (case when c.plano <> 'teste' and c.vence_em > now() then (c.vence_em - now()) * coalesce(least(1, (peso ->> c.plano)::numeric / nullif((peso ->> p)::numeric, 0)), 1)::double precision else interval '0' end) + make_interval(months => m) end;
  update public.clientes set plano = p, vence_em = ate where id = alvo;
  insert into public.extrato(conta, tipo, creditos, saldo, cliente, plano, meses, por, ref) values (case when custo > 0 or (quem is not null and eu.papel <> 'dono') then quem else alvo end, case when quem is not null and eu.papel <> 'dono' then 'uso' else 'plano' end, -custo, resta, alvo, p, m, quem, r);
  return jsonb_build_object('plano', p, 'vence_em', ate, 'creditos', resta); end $$;

-- põe ou tira créditos de um revendedor. quem null: pagamento reconhecido
create or replace function public.mexer_creditos(quem uuid, alvo uuid, q integer, r text default null) returns integer language plpgsql security definer set search_path to '' as $$
declare s integer; begin
  if q = 0 or abs(q) > 10000 or (quem is null and (q < 0 or r is null)) then raise exception 'pedido' using errcode = 'P0001'; end if;
  if quem is not null and not exists (select 1 from public.clientes where id = quem and papel = 'dono' and ativo) then raise exception 'proibido' using errcode = 'P0001'; end if;
  if r is not null and exists (select 1 from public.extrato where ref = r) then return (select creditos from public.clientes where id = alvo); end if;
  update public.clientes set creditos = creditos + q where id = alvo and revendedor and creditos + q >= 0 returning creditos into s; if not found then raise exception 'sem_credito' using errcode = 'P0001'; end if;
  insert into public.extrato(conta, tipo, creditos, saldo, por, ref) values (alvo, case when q > 0 then 'entrada' else 'retirada' end, q, s, quem, r); return s; end $$;

-- quem já testou, por e-mail e por telefone, sempre escritos do mesmo jeito: 55, DDD e nono dígito; no Gmail, ponto e +algo não fazem outra pessoa
create or replace function private.fone(t text) returns text language sql immutable set search_path to '' as $$
  select case when length(d) = 10 and substr(d, 3, 1) ~ '[6-9]' then substr(d, 1, 2) || '9' || substr(d, 3) else nullif(d, '') end
  from (select case when length(x) in (12, 13) and left(x, 2) = '55' then substr(x, 3) else ltrim(x, '0') end d from (select regexp_replace(coalesce(t, ''), '\D', '', 'g') x) a) b $$;
create or replace function private.correio(t text) returns text language sql immutable set search_path to '' as $$
  select case when dominio in ('gmail.com', 'googlemail.com') then replace(split_part(nome, '+', 1), '.', '') || '@gmail.com' else split_part(nome, '+', 1) || '@' || dominio end
  from (select split_part(e, '@', 1) nome, split_part(e, '@', 2) dominio from (select lower(trim(coalesce(t, ''))) e) a) b $$;
create table if not exists public.testes (id bigint generated always as identity primary key, email text, fone text, cliente uuid references public.clientes(id), em timestamptz not null default now());
create index if not exists testes_email on public.testes(email); create index if not exists testes_fone on public.testes(fone); create index if not exists testes_cliente on public.testes(cliente);
alter table public.testes enable row level security; revoke all on public.testes from anon, authenticated;
create or replace function public.ja_testou(e text, f text) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.testes where email = private.correio(e) or fone = private.fone(f)) $$;

-- começa o teste. Quem já testou, com este e-mail ou este telefone, só ganha outro pela mão de Pedro
create or replace function public.dar_teste(quem uuid, alvo uuid, mesmo boolean default false) returns timestamptz language plpgsql security definer set search_path to '' as $$
declare ate timestamptz := now() + make_interval(days => (private.regra('teste_dias'))::text::integer); c public.clientes; dono boolean; begin
  dono := exists (select 1 from public.clientes where id = quem and papel = 'dono' and ativo);
  perform pg_advisory_xact_lock(2613); select * into c from public.clientes where id = alvo and papel <> 'dono' for update; if not found or (quem is not null and not dono and c.de is distinct from quem) then raise exception 'nao_achei' using errcode = 'P0001'; end if;
  if not (dono and mesmo) and (public.ja_testou(c.email, c.fone) or exists (select 1 from public.extrato where cliente = alvo and tipo in ('uso', 'plano'))) then raise exception 'ja_testou' using errcode = 'P0001'; end if;
  update public.clientes set plano = 'teste', vence_em = ate, teste_videos = 0, teste_som_ate = null where id = alvo;
  insert into public.testes(email, fone, cliente) values (private.correio(c.email), private.fone(c.fone), alvo);
  insert into public.extrato(conta, tipo, cliente, plano, por) values (alvo, 'teste', alvo, 'teste', quem); return ate; end $$;

-- o que o Painel mostra: Pedro vê todos, o revendedor só os clientes dele
create or replace function public.painel_de(quem uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  with eu as (select * from public.clientes where id = quem)
  select jsonb_build_object('eu', (select jsonb_build_object('papel', papel, 'revendedor', revendedor, 'creditos', creditos) from eu), 'regras', (select jsonb_object_agg(chave, valor) from public.regras where chave <> 'precos'),
    'clientes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'email', c.email, 'fone', c.fone, 'papel', c.papel, 'ativo', c.ativo, 'criado_em', c.criado_em, 'ultimo_acesso', u.last_sign_in_at, 'senha_criada', coalesce(u.encrypted_password, '') <> '',
        'link_ate', (select max(v.vence_em) from public.convites v where v.cliente = c.id and v.usado_em is null and v.vence_em > now()), 'revendedor', c.revendedor, 'de', case when (select papel from eu) = 'dono' then (select d.nome from public.clientes d where d.id = c.de) end,
        'plano', c.plano, 'vence_em', c.vence_em, 'creditos', c.creditos, 'teste_videos', c.teste_videos, 'clientes', (select count(*) from public.clientes k where k.de = c.id)) order by c.nome)
      from public.clientes c join auth.users u on u.id = c.id where c.papel <> 'dono' and ((select papel from eu) = 'dono' or c.de = quem)), '[]'::jsonb)) $$;
create or replace function public.extrato_de(alvo uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('em', em, 'tipo', tipo, 'creditos', creditos, 'saldo', saldo, 'cliente', nome, 'plano', plano, 'meses', meses, 'pagamento', pago) order by id desc), '[]'::jsonb)
  from (select e.*, c.nome, e.ref is not null as pago from public.extrato e left join public.clientes c on c.id = e.cliente where e.conta = alvo order by e.id desc limit 100) x $$;

revoke all on function public.dar_plano(uuid,uuid,text,integer,text), public.mexer_creditos(uuid,uuid,integer,text), public.dar_teste(uuid,uuid,boolean), public.ja_testou(text,text), public.painel_de(uuid), public.extrato_de(uuid) from public, anon, authenticated;
grant execute on function public.dar_plano(uuid,uuid,text,integer,text), public.mexer_creditos(uuid,uuid,integer,text), public.dar_teste(uuid,uuid,boolean), public.ja_testou(text,text), public.painel_de(uuid), public.extrato_de(uuid) to service_role;
revoke all on function private.regra(text), private.vale(public.clientes), private.fone(text), private.correio(text) from public, anon, authenticated;

-- chamadas pela própria pessoa, com o passe dela. No teste, imagem e vídeo com o som da torcida são livres; com narração, só o que a regra teste_narrados dá.
-- o vídeo com narração do teste é gasto antes de o som sair daqui, e a pessoa tem 15 minutos para o vídeo ficar pronto, mesmo que a internet caia no meio
create or replace function public.posso_som(narracao boolean) returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce((select private.vale(c) and (c.papel = 'dono' or c.plano = 'narracao' or (c.plano in ('video', 'teste') and not narracao) or (c.plano = 'teste' and c.teste_som_ate > now())) from public.clientes c where c.id = (select auth.uid())), false) $$;
create or replace function public.usar_narrado() returns boolean language plpgsql security definer set search_path to '' as $$
declare c public.clientes; begin select * into c from public.clientes where id = (select auth.uid()) for update; if not found or not private.vale(c) then return false; end if;
  if c.papel = 'dono' or c.plano = 'narracao' then return true; end if; if c.plano <> 'teste' then return false; end if; if c.teste_som_ate > now() then return true; end if;
  update public.clientes set teste_videos = teste_videos + 1, teste_som_ate = now() + interval '15 minutes' where id = c.id and teste_videos < (private.regra('teste_narrados'))::text::integer; return found; end $$;
revoke all on function public.posso_som(boolean), public.usar_narrado() from public, anon; grant execute on function public.posso_som(boolean), public.usar_narrado() to authenticated;
-- os sons do vídeo (balde fechado "voz"): cada plano ouve só o que tem
do $$ begin if to_regclass('storage.objects') is not null then
  drop policy if exists "som so para quem esta ativo" on storage.objects; drop policy if exists "som do plano" on storage.objects;
  create policy "som do plano" on storage.objects for select to authenticated using (bucket_id = 'voz' and public.posso_som(name not like '%-torcida.aac'));
end if; end $$;
