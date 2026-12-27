-- Quasar Studio: cobranças do Mercado Pago e fila de avisos. Só acrescenta. Rode depois de planos.sql, painel.sql, limites.sql e crm-integracao.sql.
-- A cobrança nasce aqui, com o preço da tabela "regras". O pagamento só libera se bater com ela, e tudo acontece numa operação só: ou libera, registra e põe o aviso na fila, ou nada muda.
create table if not exists public.cobrancas (
  id uuid primary key default gen_random_uuid(), cliente uuid references public.clientes(id) on delete set null,
  tipo text not null check (tipo in ('plano','creditos')), plano text check (plano in ('imagem','video','narracao')), meses integer, creditos integer,
  centavos integer not null check (centavos > 0),
  estado text not null default 'aberta' check (estado in ('aberta','paga','vencida','cancelada','conferir')), -- conferir: chegou algo que não bate, Pedro decide
  mp_id text unique, pix jsonb, expira_em timestamptz not null, conferida_em timestamptz, paga_em timestamptz, criado_em timestamptz not null default now(),
  check ((tipo = 'plano' and plano is not null and meses in (1,3,6,12) and creditos is null) or (tipo = 'creditos' and creditos > 0 and plano is null and meses is null))
);
create index if not exists cobrancas_cliente on public.cobrancas(cliente, criado_em desc);
create index if not exists cobrancas_abertas on public.cobrancas(conferida_em nulls first) where estado = 'aberta';
-- o que o CRM precisa saber. Fica na fila até ele confirmar que recebeu
create table if not exists public.avisos (
  id bigint generated always as identity primary key, chave text not null unique, evento jsonb not null,
  tentativas integer not null default 0, proxima_em timestamptz not null default now(), entregue_em timestamptz, criado_em timestamptz not null default now()
);
create index if not exists avisos_fila on public.avisos(proxima_em) where entregue_em is null;
alter table public.cobrancas enable row level security; alter table public.avisos enable row level security;
revoke all on public.cobrancas, public.avisos from anon, authenticated;

create or replace function private.avisar(k text, e jsonb) returns void language sql security definer set search_path to '' as $$
  insert into public.avisos(chave, evento) values (k, e) on conflict (chave) do nothing $$;
-- aviso para Pedro resolver
create or replace function private.avisar_dono(motivo text, mp text, c public.clientes, valor integer) returns void language sql security definer set search_path to '' as $$
  select private.avisar('dono:' || motivo || ':' || mp, jsonb_build_object('evento', 'aviso_dono', 'app', 'quasar-studio', 'motivo', motivo, 'pagamento_id', mp, 'cliente_id', c.id, 'nome', c.nome, 'fone', c.fone, 'valor_centavos', valor)) $$;

-- Abre a cobrança com o preço de hoje. O mesmo pedido, com o Pix anterior ainda valendo, devolve a mesma cobrança
create or replace function public.abrir_cobranca(alvo uuid, t text, p text default null, m integer default null, q integer default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.clientes; b public.cobrancas; preco numeric; begin
  select * into c from public.clientes where id = alvo for update;
  if not found or c.papel = 'dono' then raise exception 'nao_achei' using errcode = 'P0001'; end if;
  if c.de is not null then raise exception 'cliente_revendedor' using errcode = 'P0001'; end if;
  if not c.ativo then raise exception 'bloqueado' using errcode = 'P0001'; end if;
  if t = 'plano' then
    if p is null or p not in ('imagem','video','narracao') or m is null or m not in (1,3,6,12) then raise exception 'pedido' using errcode = 'P0001'; end if;
    if c.vence_em is null then raise exception 'sem_vencimento' using errcode = 'P0001'; end if; -- já tem acesso sem prazo: cobrar só encurtaria
    preco := round((private.regra('precos') -> p ->> m::text)::numeric * 100); q := null;
  elsif t = 'creditos' then
    if q is null or q not between 1 and 100 then raise exception 'pedido' using errcode = 'P0001'; end if;
    preco := round((private.regra('preco_credito_centavos') #>> '{}')::numeric) * q; p := null; m := null;
  else raise exception 'pedido' using errcode = 'P0001'; end if;
  if coalesce(preco, 0) <= 0 then raise exception 'sem_preco' using errcode = 'P0001'; end if;
  select * into b from public.cobrancas where cliente = alvo and tipo = t and plano is not distinct from p and meses is not distinct from m and creditos is not distinct from q
    and centavos = preco and estado = 'aberta' and expira_em > now() + interval '10 minutes' order by criado_em desc limit 1;
  if not found then insert into public.cobrancas(cliente, tipo, plano, meses, creditos, centavos, expira_em) values (alvo, t, p, m, q, preco::integer, date_trunc('second', now()) + interval '24 hours') returning * into b; end if;
  return jsonb_build_object('id', b.id, 'centavos', b.centavos, 'tipo', b.tipo, 'plano', b.plano, 'meses', b.meses, 'creditos', b.creditos, 'expira_em', b.expira_em, 'pix', b.pix, 'nome', c.nome, 'email', c.email); end $$;

create or replace function public.guardar_pix(cob uuid, mp text, dados jsonb) returns boolean language plpgsql security definer set search_path to '' as $$ begin
  update public.cobrancas set mp_id = mp, pix = dados where id = cob and (mp_id is null or mp_id = mp); return found; end $$;
-- o Mercado Pago recusou, cancelou ou deixou vencer. Só fecha o que ainda está aberto
create or replace function public.encerrar_cobranca(cob uuid, como text) returns boolean language plpgsql security definer set search_path to '' as $$ begin
  if como is null or como not in ('vencida','cancelada') then raise exception 'pedido' using errcode = 'P0001'; end if;
  update public.cobrancas set estado = como where id = cob and estado = 'aberta'; return found; end $$;

-- Pagamento aprovado, já consultado no Mercado Pago
create or replace function public.receber_pagamento(cob uuid, mp text, valor integer, moeda text, em timestamptz) returns jsonb language plpgsql security definer set search_path to '' as $$
declare b public.cobrancas; c public.clientes; r text := 'mp:' || mp; feito jsonb; saldo integer; origem text; begin
  if coalesce(mp, '') !~ '^\d{1,30}$' or valor is null or em is null then raise exception 'pedido' using errcode = 'P0001'; end if;
  select * into b from public.cobrancas where id = cob for update;
  if not found then return jsonb_build_object('situacao', 'desconhecida'); end if;
  if exists (select 1 from public.pagamentos where id = r) then return jsonb_build_object('situacao', 'repetido'); end if;
  select * into c from public.clientes where id = b.cliente for update;
  if b.estado = 'paga' then perform private.avisar_dono('pagamento_em_dobro', mp, c, valor); return jsonb_build_object('situacao', 'conferir', 'motivo', 'pagamento_em_dobro'); end if;
  if valor <> b.centavos or moeda is distinct from 'BRL' or (b.mp_id is not null and b.mp_id <> mp) then
    update public.cobrancas set estado = 'conferir' where id = cob; perform private.avisar_dono('valor_diferente', mp, c, valor); return jsonb_build_object('situacao', 'conferir', 'motivo', 'valor_diferente'); end if;
  if c.id is null or c.papel = 'dono' or c.de is not null then
    update public.cobrancas set estado = 'conferir', mp_id = mp where id = cob; perform private.avisar_dono('sem_cadastro', mp, c, valor); return jsonb_build_object('situacao', 'conferir', 'motivo', 'sem_cadastro'); end if;
  if b.tipo = 'plano' then
    origem := case when not exists (select 1 from public.pagamentos x where x.cliente = c.id and x.plano is not null) then 'venda' when c.plano = b.plano then 'renovacao' else 'mudanca' end;
    feito := public.dar_plano(null, c.id, b.plano, b.meses, r);
  else
    origem := 'credito'; update public.clientes set revendedor = true where id = c.id and not revendedor; saldo := public.mexer_creditos(null, c.id, b.creditos, r);
  end if;
  insert into public.pagamentos(id, origem, cliente, plano, meses, creditos, centavos, pago_em) values (r, origem, c.id, b.plano, b.meses, b.creditos, valor, em);
  update public.cobrancas set estado = 'paga', mp_id = mp, paga_em = em where id = cob;
  if not c.ativo then perform private.avisar_dono('pagou_bloqueado', mp, c, valor); end if; -- foi bloqueado depois de gerar o Pix: o pagamento vale, e desbloquear é com Pedro
  perform private.avisar('pago:' || mp, jsonb_strip_nulls(jsonb_build_object('evento', 'pagamento_aprovado', 'app', 'quasar-studio', 'tipo', b.tipo, 'origem', origem, 'pagamento_id', mp, 'cliente_id', c.id, 'nome', c.nome, 'email', c.email, 'fone', c.fone,
    'plano', b.plano, 'meses', b.meses, 'vence_em', feito -> 'vence_em', 'creditos', b.creditos, 'saldo', saldo, 'valor_centavos', valor)));
  return jsonb_strip_nulls(jsonb_build_object('situacao', 'liberado', 'tipo', b.tipo, 'vence_em', feito -> 'vence_em', 'saldo', saldo)); end $$;

-- Dinheiro devolvido ou contestado: marca e avisa Pedro. Não tira o acesso sozinho
create or replace function public.devolver_pagamento(cob uuid, mp text, como text, valor integer) returns void language plpgsql security definer set search_path to '' as $$
declare c public.clientes; begin
  if como is null or como not in ('devolucao','devolucao_parcial','contestacao') then raise exception 'pedido' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.cobrancas where id = cob) then return; end if;
  if como <> 'devolucao_parcial' then update public.pagamentos set devolvido_em = coalesce(devolvido_em, now()) where id = 'mp:' || mp; end if;
  select k.* into c from public.clientes k join public.cobrancas b on b.cliente = k.id where b.id = cob;
  perform private.avisar_dono(como, mp, c, valor); end $$;

-- Cobranças abertas para perguntar ao Mercado Pago, as menos conferidas primeiro. alvo: só as de um cliente ("já paguei")
create or replace function public.cobrancas_a_conferir(alvo uuid default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r jsonb; begin
  update public.cobrancas set estado = 'vencida' where estado = 'aberta' and mp_id is null and expira_em < now() - interval '1 day';
  with x as (update public.cobrancas set conferida_em = now() where id in (select id from public.cobrancas where estado = 'aberta' and mp_id is not null and (alvo is null or cliente = alvo) order by conferida_em nulls first, criado_em limit 20 for update skip locked) returning id, mp_id)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'mp_id', mp_id)), '[]'::jsonb) into r from x; return r; end $$;
create or replace function public.situacao_da_cobranca(alvo uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce((select jsonb_build_object('situacao', estado, 'tipo', tipo, 'plano', plano, 'meses', meses, 'creditos', creditos, 'valor_centavos', centavos, 'expira_em', expira_em, 'paga_em', paga_em)
    from public.cobrancas where cliente = alvo order by criado_em desc limit 1), '{"situacao":"nenhuma"}'::jsonb) $$;

-- Fila de avisos: cada retirada já marca a próxima tentativa (1, 2, 4... minutos, até 6 horas). Se a entrega cair no meio, ela volta sozinha
create or replace function public.pegar_avisos(n integer default 10) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r jsonb; begin
  with x as (update public.avisos set tentativas = tentativas + 1, proxima_em = now() + least(interval '6 hours', interval '1 minute' * power(2, least(tentativas, 9)))
    where id in (select id from public.avisos where entregue_em is null and proxima_em <= now() order by proxima_em limit least(greatest(n, 1), 50) for update skip locked) returning id, evento)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'evento', evento) order by id), '[]'::jsonb) into r from x; return r; end $$;
create or replace function public.aviso_entregue(aviso bigint) returns void language sql security definer set search_path to '' as $$ update public.avisos set entregue_em = now() where id = aviso and entregue_em is null $$;

-- Quem tem crédito comprado pode usar: o revendedor com saldo ativa clientes mesmo com o próprio plano vencido. O gerador dele continua seguindo o plano
create or replace function private.pode_revender(c public.clientes) returns boolean language sql stable set search_path to '' as $$ select c.ativo and c.revendedor and (c.creditos > 0 or c.vence_em is null or c.vence_em > now()) $$;
create or replace function public.pode_revender(quem uuid) returns boolean language sql stable security definer set search_path to '' as $$ select coalesce((select private.pode_revender(c) from public.clientes c where c.id = quem), false) $$;
-- igual à de planos.sql, só com a regra acima no lugar da antiga
create or replace function public.dar_plano(quem uuid, alvo uuid, p text, m integer, r text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare eu public.clientes; c public.clientes; custo integer := 0; resta integer; ate timestamptz; peso jsonb; begin
  if p not in ('imagem','video','narracao') or (m is not null and m not in (0,1,3,6,12)) then raise exception 'pedido' using errcode = 'P0001'; end if;
  if r is not null and exists (select 1 from public.extrato where ref = r) then return jsonb_build_object('repetido', true); end if;
  if quem is not null then select * into eu from public.clientes where id = quem for update; if not coalesce(case when eu.papel = 'dono' then private.vale(eu) else private.pode_revender(eu) end, false) then raise exception 'proibido' using errcode = 'P0001'; end if; end if;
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

revoke all on function public.abrir_cobranca(uuid,text,text,integer,integer), public.guardar_pix(uuid,text,jsonb), public.encerrar_cobranca(uuid,text), public.receber_pagamento(uuid,text,integer,text,timestamptz), public.devolver_pagamento(uuid,text,text,integer), public.cobrancas_a_conferir(uuid), public.situacao_da_cobranca(uuid), public.pegar_avisos(integer), public.aviso_entregue(bigint), public.pode_revender(uuid), public.dar_plano(uuid,uuid,text,integer,text) from public, anon, authenticated;
grant execute on function public.abrir_cobranca(uuid,text,text,integer,integer), public.guardar_pix(uuid,text,jsonb), public.encerrar_cobranca(uuid,text), public.receber_pagamento(uuid,text,integer,text,timestamptz), public.devolver_pagamento(uuid,text,text,integer), public.cobrancas_a_conferir(uuid), public.situacao_da_cobranca(uuid), public.pegar_avisos(integer), public.aviso_entregue(bigint), public.pode_revender(uuid), public.dar_plano(uuid,uuid,text,integer,text) to service_role;
revoke all on function private.avisar(text,jsonb), private.avisar_dono(text,text,public.clientes,integer), private.pode_revender(public.clientes) from public, anon, authenticated;
