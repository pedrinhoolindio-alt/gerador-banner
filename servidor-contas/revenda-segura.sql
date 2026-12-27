-- Quasar Studio: Regras de segurança de revenda, política de uso v1.0, mensalidade obrigatória,
-- proibição de sub-revenda e auto-uso, e créditos separados por plano (P1 Imagem / P2 Vídeo / P3 Narração).
-- Rode depois de planos.sql, painel.sql, limites.sql, crm-integracao.sql, sub-revenda.sql e pagamentos.sql.

-- 1) Colunas de revenda segura, política de uso, validade e saldos por plano em public.clientes
alter table public.clientes
  add column if not exists politica_versao text,
  add column if not exists politica_aceita_em timestamptz,
  add column if not exists politica_aceite_fone text,
  add column if not exists planos_revenda text[] not null default array['imagem']::text[],
  add column if not exists limite_creditos_mes integer check (limite_creditos_mes is null or limite_creditos_mes >= 0);

-- 2) Regras configuráveis (versão da política, validade dos créditos e preços por plano P1/P2/P3)
insert into public.regras (chave, valor) values
  ('politica_revenda_versao', '"1.0"'),
  ('creditos_validade_dias', '90'),
  ('creditos_minimo_compra', '10'),
  ('precos_creditos_centavos', '{"imagem":1000,"video":1500,"narracao":2500}')
on conflict (chave) do nothing;

-- 2b) Créditos em lotes: cada compra tem a própria validade. Comprar de novo não renova o que já foi comprado, e o lote mais antigo é gasto primeiro.
-- clientes.creditos continua sendo o total; o saldo por plano e a validade saem sempre dos lotes, então crédito vencido nunca aparece como saldo.
create table if not exists public.lotes_credito (
  id bigint generated always as identity primary key, conta uuid not null references public.clientes(id) on delete cascade,
  plano text not null check (plano in ('imagem','video','narracao')),
  comprados integer not null check (comprados > 0), resta integer not null check (resta >= 0 and resta <= comprados), vencidos integer not null default 0,
  vale_ate timestamptz not null, ref text unique, criado_em timestamptz not null default now()
);
create index if not exists lotes_credito_conta on public.lotes_credito(conta, plano, vale_ate) where resta > 0;
create index if not exists lotes_credito_vencer on public.lotes_credito(vale_ate) where resta > 0;
alter table public.lotes_credito enable row level security;
revoke all on public.lotes_credito from anon, authenticated;

-- Saldo de antes desta regra vira um lote de P1 Imagem, com a validade contada a partir de hoje. Rodar de novo não repete
insert into public.lotes_credito(conta, plano, comprados, resta, vale_ate, ref)
select c.id, 'imagem', c.creditos, c.creditos, now() + make_interval(days => coalesce((select (valor #>> '{}')::integer from public.regras where chave = 'creditos_validade_dias'), 90)), 'antigo:' || c.id
from public.clientes c where c.creditos > 0 and not exists (select 1 from public.lotes_credito l where l.conta = c.id)
on conflict (ref) do nothing;

create or replace function private.saldos(quem uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('creditos', coalesce(sum(resta), 0),
    'creditos_por_plano', jsonb_build_object('imagem', coalesce(sum(resta) filter (where plano = 'imagem'), 0), 'video', coalesce(sum(resta) filter (where plano = 'video'), 0), 'narracao', coalesce(sum(resta) filter (where plano = 'narracao'), 0)),
    'creditos_valem_ate', min(vale_ate), 'creditos_vencendo', coalesce(sum(resta) filter (where vale_ate = primeiro), 0))
  from (select l.*, min(vale_ate) over () primeiro from public.lotes_credito l where l.conta = quem and l.resta > 0 and l.vale_ate > now()) x
$$;

-- Dá baixa no que venceu e refaz o total. Quem chama já segurou a linha do cliente
create or replace function private.acertar_creditos(quem uuid) returns integer language plpgsql security definer set search_path to '' as $$
declare l record; total integer; begin
  select coalesce(sum(resta), 0) into total from public.lotes_credito where conta = quem;
  for l in select * from public.lotes_credito where conta = quem and resta > 0 and vale_ate <= now() order by vale_ate, id for update loop
    total := total - l.resta;
    update public.lotes_credito set vencidos = l.resta, resta = 0 where id = l.id;
    insert into public.extrato(conta, tipo, creditos, saldo, plano, ref) values (quem, 'retirada', -l.resta, total, l.plano, 'vencido:' || l.id);
  end loop;
  update public.clientes set creditos = total where id = quem and creditos is distinct from total;
  return total;
end $$;

-- Gasta q créditos do plano, do lote que vence primeiro para o último. Devolve o total que sobrou na conta
create or replace function private.gastar_creditos(quem uuid, p text, q integer) returns integer language plpgsql security definer set search_path to '' as $$
declare l record; falta integer := q; tem integer; begin
  perform private.acertar_creditos(quem);
  select coalesce(sum(resta), 0) into tem from public.lotes_credito where conta = quem and plano = p;
  if tem < q then
    if tem = 0 and (select vencidos > 0 from public.lotes_credito where conta = quem and plano = p order by vale_ate desc, id desc limit 1) then raise exception 'credito_vencido' using errcode = 'P0001'; end if;
    raise exception 'sem_credito' using errcode = 'P0001';
  end if;
  for l in select * from public.lotes_credito where conta = quem and plano = p and resta > 0 order by vale_ate, id for update loop
    exit when falta = 0;
    update public.lotes_credito set resta = resta - least(l.resta, falta) where id = l.id;
    falta := falta - least(l.resta, falta);
  end loop;
  return private.acertar_creditos(quem);
end $$;

-- 3) Permite registrar plano (imagem|video|narracao) também nas cobranças de créditos.
-- O Postgres guarda a regra antiga como "plano IS NULL", por isso a busca não diferencia maiúsculas
do $$
declare con record;
begin
  for con in
    select conname from pg_constraint
    where conrelid = 'public.cobrancas'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%creditos%plano is null%'
  loop
    execute format('alter table public.cobrancas drop constraint %I', con.conname);
  end loop;
end $$;

alter table public.cobrancas drop constraint if exists cobrancas_tipo_plano_check;
alter table public.cobrancas add constraint cobrancas_tipo_plano_check check (
  (tipo = 'plano' and plano is not null and meses in (1,3,6,12) and creditos is null)
  or (tipo = 'creditos' and creditos > 0 and coalesce(plano, 'imagem') in ('imagem','video','narracao') and meses is null)
);

-- 4) Regras centrais de elegibilidade:
-- - Somente Pedro cadastra revendedor (c.de is null). Conta com revendedor=true e de is not null é inválida.
-- - Mensalidade paga e em dia habilita compra de tokens e novas ativações.
-- - Aceite da versão vigente da Política de Uso é obrigatório.
create or replace function private.mensalidade_em_dia(c public.clientes) returns boolean language sql stable set search_path to '' as $$
  select c.ativo and c.plano <> 'teste' and (c.vence_em is null or c.vence_em > now())
$$;

create or replace function private.politica_em_dia(c public.clientes) returns boolean language sql stable set search_path to '' as $$
  select c.politica_aceita_em is not null
    and c.politica_versao is not null
    and c.politica_versao = coalesce(private.regra('politica_revenda_versao') #>> '{}', '1.0')
$$;

create or replace function private.pode_revender(c public.clientes) returns boolean language sql stable set search_path to '' as $$
  select c.revendedor and c.de is null and private.mensalidade_em_dia(c) and private.politica_em_dia(c)
$$;

create or replace function public.pode_revender(quem uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce((select private.pode_revender(c) from public.clientes c where c.id = quem), false)
$$;

-- Sub-revenda desativada por decisão do Pedro (27/12): somente o dono cadastra revendedores
create or replace function private.pode_sub(c public.clientes) returns boolean language sql stable set search_path to '' as $$
  select coalesce(c.papel = 'dono' and private.vale(c), false)
$$;

create or replace function public.marcar_revendedor(quem uuid, alvo uuid, v boolean) returns boolean language plpgsql security definer set search_path to '' as $$
declare eu public.clientes; c public.clientes; begin
  if v is null or quem is null or quem = alvo then raise exception 'pedido' using errcode = 'P0001'; end if;
  select * into eu from public.clientes where id = quem for share;
  if not found or eu.papel <> 'dono' or not private.vale(eu) then raise exception 'so_dono_revenda' using errcode = 'P0001'; end if;
  select * into c from public.clientes where id = alvo for update;
  if not found or c.papel = 'dono' then raise exception 'nao_achei' using errcode = 'P0001'; end if;
  if v and c.de is not null then raise exception 'so_dono_revenda' using errcode = 'P0001'; end if;
  update public.clientes set revendedor = v where id = alvo;
  return v;
end $$;

create or replace function public.transferir_creditos(quem uuid, alvo uuid, q integer) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  raise exception 'so_dono_revenda' using errcode = 'P0001';
end $$;

-- 5) Registro auditável de aceite da Política de Uso pelo WhatsApp/CRM
create or replace function public.registrar_aceite_politica(alvo uuid, versao text, fone text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.clientes; v text := coalesce(nullif(trim(versao), ''), private.regra('politica_revenda_versao') #>> '{}', '1.0'); agora timestamptz := now(); begin
  select * into c from public.clientes where id = alvo for update;
  if not found or c.papel = 'dono' then raise exception 'nao_achei' using errcode = 'P0001'; end if;
  if not c.revendedor or c.de is not null then raise exception 'nao_revendedor' using errcode = 'P0001'; end if;
  update public.clientes
  set politica_versao = v,
      politica_aceita_em = agora,
      politica_aceite_fone = coalesce(nullif(private.fone(registrar_aceite_politica.fone), ''), c.fone)
  where id = alvo;
  return jsonb_build_object('id', alvo, 'politica_versao', v, 'politica_aceita_em', agora);
end $$;

-- 6) Dono configura quais planos de revenda (P1/P2/P3) e teto mensal cada revendedor pode usar
create or replace function public.configurar_revendedor(quem uuid, alvo uuid, planos text[], limite integer default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare eu public.clientes; c public.clientes; limpos text[]; begin
  select * into eu from public.clientes where id = quem;
  if not found or eu.papel <> 'dono' or not private.vale(eu) then raise exception 'proibido' using errcode = 'P0001'; end if;
  select * into c from public.clientes where id = alvo for update;
  if not found or not c.revendedor or c.de is not null then raise exception 'nao_achei' using errcode = 'P0001'; end if;
  select coalesce(array_agg(distinct x), array['imagem']::text[]) into limpos
  from unnest(coalesce(planos, array['imagem']::text[])) as x
  where x in ('imagem','video','narracao');
  if limite is not null and (limite < 0 or limite > 100000) then raise exception 'pedido' using errcode = 'P0001'; end if;
  update public.clientes set planos_revenda = limpos, limite_creditos_mes = limite where id = alvo;
  return jsonb_build_object('planos_revenda', limpos, 'limite_creditos_mes', limite);
end $$;

-- 7) Movimentação de créditos por plano (compra aprovada, adição do dono ou estorno/clawback)
create or replace function public.mexer_creditos_plano(quem uuid, alvo uuid, p text, q integer, r text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.clientes; total integer; begin
  if p is null or p not in ('imagem','video','narracao') or q is null or q = 0 or abs(q) > 10000 or (quem is null and (q < 0 or r is null)) then
    raise exception 'pedido' using errcode = 'P0001';
  end if;
  if quem is not null and not exists (select 1 from public.clientes where id = quem and papel = 'dono' and ativo) then
    raise exception 'proibido' using errcode = 'P0001';
  end if;
  select * into c from public.clientes where id = alvo for update;
  if r is not null and exists (select 1 from public.extrato where ref = r) then return private.saldos(alvo); end if;
  if c.id is null or not c.revendedor or c.de is not null then raise exception 'nao_revendedor' using errcode = 'P0001'; end if;

  if q > 0 then
    insert into public.lotes_credito(conta, plano, comprados, resta, vale_ate, ref)
    values (alvo, p, q, q, now() + make_interval(days => coalesce((private.regra('creditos_validade_dias') #>> '{}')::integer, 90)), r);
    total := private.acertar_creditos(alvo);
  else
    total := private.gastar_creditos(alvo, p, -q);
  end if;
  insert into public.extrato(conta, tipo, creditos, saldo, plano, por, ref)
  values (alvo, case when q > 0 then 'entrada' else 'retirada' end, q, total, p, quem, r);
  return private.saldos(alvo);
end $$;

-- Mantém mexer_creditos(uuid, uuid, integer, text) compatível, delegando para P1 Imagem
create or replace function public.mexer_creditos(quem uuid, alvo uuid, q integer, r text default null) returns integer language plpgsql security definer set search_path to '' as $$
declare res jsonb; begin
  res := public.mexer_creditos_plano(quem, alvo, 'imagem', q, r);
  return (res ->> 'creditos')::integer;
end $$;

-- 8) dar_plano: mensalidade + política obrigatórias, proibido auto-uso, anti-duplicidade e débito do saldo do plano correto
create or replace function public.dar_plano(quem uuid, alvo uuid, p text, m integer, r text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare eu public.clientes; c public.clientes; custo integer := 0; resta integer; ate timestamptz; peso jsonb; begin
  if p not in ('imagem','video','narracao') or (m is not null and m not in (0,1,3,6,12)) then raise exception 'pedido' using errcode = 'P0001'; end if;
  if r is not null and exists (select 1 from public.extrato where ref = r) then return jsonb_build_object('repetido', true); end if;
  if quem is not null then
    select * into eu from public.clientes where id = quem for update;
    if not found or not eu.ativo then raise exception 'proibido' using errcode = 'P0001'; end if;
    if eu.papel = 'dono' then
      if not private.vale(eu) then raise exception 'proibido' using errcode = 'P0001'; end if;
    else
      if not eu.revendedor or eu.de is not null then raise exception 'nao_revendedor' using errcode = 'P0001'; end if;
      if not private.mensalidade_em_dia(eu) then raise exception 'mensalidade_vencida' using errcode = 'P0001'; end if;
      if not private.politica_em_dia(eu) then raise exception 'sem_aceite_politica' using errcode = 'P0001'; end if;
    end if;
  end if;

  select * into c from public.clientes where id = alvo for update;
  if not found or c.papel = 'dono' then raise exception 'nao_achei' using errcode = 'P0001'; end if;

  if quem is not null and eu.papel <> 'dono' then
    if c.de is distinct from quem then raise exception 'nao_achei' using errcode = 'P0001'; end if;
    if coalesce(m, 0) < 1 then raise exception 'pedido' using errcode = 'P0001'; end if;
    -- Proibido auto-uso (mesma conta, outro revendedor, mesmo e-mail ou mesmo telefone do revendedor)
    if alvo = quem or c.revendedor
       or private.correio(c.email) = private.correio(eu.email)
       or (eu.fone is not null and c.fone is not null and private.fone(c.fone) = private.fone(eu.fone)) then
      raise exception 'auto_uso' using errcode = 'P0001';
    end if;
    -- Duas ativações da mesma pessoa ao mesmo tempo: a segunda espera a primeira terminar e então enxerga o cadastro dela
    perform pg_advisory_xact_lock(hashtextextended(k, 0)) from (
      select distinct x k from unnest(array['email:' || private.correio(c.email), 'fone:' || private.fone(c.fone)]) x where x is not null order by 1) t;
    -- Anti-duplicidade: impede ativar outro cadastro com mesmo e-mail/telefone já ativo em plano pago
    if exists (
      select 1 from public.clientes o
      where o.id <> c.id and o.ativo and o.plano <> 'teste' and (o.vence_em is null or o.vence_em > now())
        and (private.correio(o.email) = private.correio(c.email)
          or (c.fone is not null and o.fone is not null and private.fone(o.fone) = private.fone(c.fone)))
    ) then
      raise exception 'duplicado' using errcode = 'P0001';
    end if;
    -- Plano precisa estar liberado para o revendedor; crédito vencido não é gasto
    if not (p = any(eu.planos_revenda)) then raise exception 'plano_nao_liberado' using errcode = 'P0001'; end if;

    custo := coalesce((private.regra('creditos_por_mes') ->> p)::integer, 1) * m;
    resta := private.gastar_creditos(quem, p, custo);
  elsif quem is null and coalesce(m, 0) < 1 then
    raise exception 'pedido' using errcode = 'P0001';
  end if;

  if quem is null then
    select jsonb_object_agg(k, v -> '1') into peso from jsonb_each(private.regra('precos')) as x(k, v);
  elsif eu.papel <> 'dono' then
    peso := private.regra('precos_creditos_centavos');
  end if;

  ate := case when m is null then null when m = 0 then case when c.plano = 'teste' then null else c.vence_em end
    else now() + (case when c.plano <> 'teste' and c.vence_em > now() then (c.vence_em - now()) * coalesce(least(1, (peso ->> c.plano)::numeric / nullif((peso ->> p)::numeric, 0)), 1)::double precision else interval '0' end) + make_interval(months => m) end;
  update public.clientes set plano = p, vence_em = ate where id = alvo;
  insert into public.extrato(conta, tipo, creditos, saldo, cliente, plano, meses, por, ref)
  values (case when custo > 0 or (quem is not null and eu.papel <> 'dono') then quem else alvo end,
          case when quem is not null and eu.papel <> 'dono' then 'uso' else 'plano' end,
          -custo, resta, alvo, p, m, quem, r);
  return jsonb_build_object('plano', p, 'vence_em', ate, 'creditos', resta);
end $$;

-- 9) abrir_cobranca & receber_pagamento: trava de revendedor cadastrado pelo Pedro, mensalidade ativa, aceite da política e plano liberado
create or replace function public.abrir_cobranca(alvo uuid, t text, p text default null, m integer default null, q integer default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.clientes; b public.cobrancas; preco numeric; p_cred text; usados_mes integer; begin
  select * into c from public.clientes where id = alvo for update;
  if not found or c.papel = 'dono' then raise exception 'nao_achei' using errcode = 'P0001'; end if;
  if c.de is not null then raise exception 'cliente_revendedor' using errcode = 'P0001'; end if;
  if not c.ativo then raise exception 'bloqueado' using errcode = 'P0001'; end if;

  if t = 'plano' then
    if p is null or p not in ('imagem','video','narracao') or m is null or m not in (1,3,6,12) then raise exception 'pedido' using errcode = 'P0001'; end if;
    if c.vence_em is null then raise exception 'sem_vencimento' using errcode = 'P0001'; end if;
    preco := round((private.regra('precos') -> p ->> m::text)::numeric * 100); q := null;
  elsif t = 'creditos' then
    if not c.revendedor or c.de is not null then raise exception 'nao_revendedor' using errcode = 'P0001'; end if;
    if not private.mensalidade_em_dia(c) then raise exception 'mensalidade_vencida' using errcode = 'P0001'; end if;
    if not private.politica_em_dia(c) then raise exception 'sem_aceite_politica' using errcode = 'P0001'; end if;
    p_cred := coalesce(nullif(p, ''), 'imagem');
    if p_cred not in ('imagem','video','narracao') or q is null or q not between 1 and 100 then raise exception 'pedido' using errcode = 'P0001'; end if;
    if q < greatest(1, coalesce((private.regra('creditos_minimo_compra') #>> '{}')::integer, 10)) then raise exception 'minimo_creditos' using errcode = 'P0001'; end if;
    if not (p_cred = any(c.planos_revenda)) then raise exception 'plano_nao_liberado' using errcode = 'P0001'; end if;
    if c.limite_creditos_mes is not null then
      select coalesce(sum(creditos), 0) into usados_mes from public.extrato
      where conta = alvo and tipo = 'entrada' and em >= date_trunc('month', now() at time zone 'America/Fortaleza') at time zone 'America/Fortaleza';
      if usados_mes + q > c.limite_creditos_mes then raise exception 'limite_mensal' using errcode = 'P0001'; end if;
    end if;
    preco := coalesce(
      round((private.regra('precos_creditos_centavos') ->> p_cred)::numeric),
      case when p_cred = 'imagem' then round((private.regra('preco_credito_centavos') #>> '{}')::numeric) end
    ) * q;
    p := p_cred; m := null;
  else
    raise exception 'pedido' using errcode = 'P0001';
  end if;

  if coalesce(preco, 0) <= 0 then raise exception 'sem_preco' using errcode = 'P0001'; end if;
  select * into b from public.cobrancas where cliente = alvo and tipo = t and plano is not distinct from p and meses is not distinct from m and creditos is not distinct from q
    and centavos = preco and estado = 'aberta' and expira_em > now() + interval '10 minutes' order by criado_em desc limit 1;
  if not found then
    insert into public.cobrancas(cliente, tipo, plano, meses, creditos, centavos, expira_em)
    values (alvo, t, p, m, q, preco::integer, date_trunc('second', now()) + interval '24 hours') returning * into b;
  end if;
  return jsonb_build_object('id', b.id, 'centavos', b.centavos, 'tipo', b.tipo, 'plano', b.plano, 'meses', b.meses, 'creditos', b.creditos, 'expira_em', b.expira_em, 'pix', b.pix, 'nome', c.nome, 'email', c.email);
end $$;

create or replace function public.receber_pagamento(cob uuid, mp text, valor integer, moeda text, em timestamptz) returns jsonb language plpgsql security definer set search_path to '' as $$
declare b public.cobrancas; c public.clientes; r text := 'mp:' || mp; feito jsonb; saldo integer; origem text; p_cred text; begin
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
    -- Nunca auto-promove cliente comum a revendedor; só revendedor cadastrado pelo Pedro
    if not c.revendedor or c.de is not null then
      update public.cobrancas set estado = 'conferir', mp_id = mp where id = cob;
      perform private.avisar_dono('sem_cadastro', mp, c, valor);
      return jsonb_build_object('situacao', 'conferir', 'motivo', 'nao_revendedor');
    end if;
    origem := 'credito';
    p_cred := coalesce(b.plano, 'imagem');
    feito := public.mexer_creditos_plano(null, c.id, p_cred, b.creditos, r);
    saldo := (feito ->> 'creditos')::integer;
  end if;

  insert into public.pagamentos(id, origem, cliente, plano, meses, creditos, centavos, pago_em)
  values (r, origem, c.id, b.plano, b.meses, b.creditos, valor, em);
  update public.cobrancas set estado = 'paga', mp_id = mp, paga_em = em where id = cob;
  if not c.ativo then perform private.avisar_dono('pagou_bloqueado', mp, c, valor); end if;
  perform private.avisar('pago:' || mp, jsonb_strip_nulls(jsonb_build_object(
    'evento', 'pagamento_aprovado', 'app', 'quasar-studio', 'tipo', b.tipo, 'origem', origem, 'pagamento_id', mp,
    'cliente_id', c.id, 'nome', c.nome, 'email', c.email, 'fone', c.fone,
    'plano', b.plano, 'meses', b.meses, 'vence_em', feito -> 'vence_em',
    'creditos', b.creditos, 'saldo', saldo, 'valor_centavos', valor)));
  return jsonb_strip_nulls(jsonb_build_object('situacao', 'liberado', 'tipo', b.tipo, 'vence_em', feito -> 'vence_em', 'saldo', saldo));
end $$;

-- 9b) Devolução ou contestação de compra de créditos: tira só o que aquele pagamento colocou, uma vez só, e avisa Pedro.
-- Pagamento em dobro ou com valor errado nunca virou crédito (não tem lote), então a devolução dele não tira nada
create or replace function public.devolver_pagamento(cob uuid, mp text, como text, valor integer) returns void language plpgsql security definer set search_path to '' as $$
declare b public.cobrancas; c public.clientes; l public.lotes_credito; x record; ref_estorno text := 'estorno:mp:' || mp; falta integer; tirou integer := 0; total integer; begin
  if como is null or como not in ('devolucao','devolucao_parcial','contestacao') then raise exception 'pedido' using errcode = 'P0001'; end if;
  select * into b from public.cobrancas where id = cob for update;
  if not found then return; end if;
  if como <> 'devolucao_parcial' then
    update public.pagamentos set devolvido_em = coalesce(devolvido_em, now()) where id = 'mp:' || mp;
  end if;
  select * into c from public.clientes where id = b.cliente for update;
  if found and como in ('devolucao','contestacao') and not exists (select 1 from public.extrato where ref = ref_estorno) then
    perform private.acertar_creditos(c.id);
    select * into l from public.lotes_credito where ref = 'mp:' || mp and conta = c.id;
    if found then
      -- primeiro o lote daquela compra; se ele já gastou parte, o resto sai dos outros lotes do mesmo plano
      falta := l.comprados - l.vencidos;
      for x in select id, resta from public.lotes_credito where conta = c.id and plano = l.plano and resta > 0 order by (id = l.id) desc, vale_ate, id for update loop
        exit when falta = 0;
        update public.lotes_credito set resta = resta - least(x.resta, falta) where id = x.id;
        tirou := tirou + least(x.resta, falta); falta := falta - least(x.resta, falta);
      end loop;
      total := private.acertar_creditos(c.id);
      insert into public.extrato(conta, tipo, creditos, saldo, plano, ref) values (c.id, 'retirada', -tirou, total, l.plano, ref_estorno);
    end if;
  end if;
  perform private.avisar_dono(como, mp, c, valor);
end $$;

-- 10) Atualiza buscar_cliente_crm e painel_de com os novos campos de revenda segura
create or replace function public.buscar_cliente_crm(e text default null, f text default null)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  en text := case when coalesce(trim(e), '') <> '' then private.correio(e) else null end;
  fn text := case when coalesce(trim(f), '') <> '' then private.fone(f) else null end;
  c public.clientes; u_acesso timestamptz; u_senha boolean; u_link timestamptz; dono_nome text;
begin
  if en is null and fn is null then return jsonb_build_object('encontrado', false, 'ja_testou', false); end if;
  select * into c from public.clientes
  where papel <> 'dono' and ((en is not null and private.correio(email) = en) or (fn is not null and private.fone(fone) = fn))
  order by (en is not null and private.correio(email) = en) desc, criado_em desc limit 1;
  if not found then return jsonb_build_object('encontrado', false, 'ja_testou', public.ja_testou(coalesce(e, ''), coalesce(f, ''))); end if;

  select last_sign_in_at, coalesce(encrypted_password, '') <> '' into u_acesso, u_senha from auth.users where id = c.id;
  select max(v.vence_em) into u_link from public.convites v where v.cliente = c.id and v.usado_em is null and v.vence_em > now();
  if c.de is not null then select nome into dono_nome from public.clientes where id = c.de; end if;

  return jsonb_build_object('encontrado', true, 'ja_testou', true, 'cliente', jsonb_build_object(
    'id', c.id, 'nome', c.nome, 'email', c.email, 'fone', c.fone, 'ativo', c.ativo,
    'revendedor', c.revendedor and c.de is null,
    'eh_direto', c.de is null, 'revendedor_pai', dono_nome,
    'plano', c.plano, 'vence_em', c.vence_em,
    'planos_revenda', c.planos_revenda,
    'mensalidade_em_dia', private.mensalidade_em_dia(c),
    'politica_aceita', private.politica_em_dia(c),
    'politica_versao', c.politica_versao,
    'teste_videos', c.teste_videos, 'senha_criada', coalesce(u_senha, false),
    'ultimo_acesso', u_acesso, 'link_ate', u_link,
    'situacao', case when not c.ativo then 'bloqueado' when c.vence_em is not null and c.vence_em <= now() then 'vencido' when c.plano = 'teste' then 'teste' else 'ativo' end) || private.saldos(c.id));
end $$;

create or replace function public.painel_de(quem uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  with eu as (select * from public.clientes where id = quem)
  select jsonb_build_object(
    'eu', (select jsonb_build_object('papel', papel, 'revendedor', revendedor and de is null,
      'planos_revenda', planos_revenda,
      'mensalidade_em_dia', private.mensalidade_em_dia(eu), 'politica_aceita', private.politica_em_dia(eu)) || private.saldos(id) from eu),
    'regras', (select jsonb_object_agg(chave, valor) from public.regras where chave <> 'precos') || jsonb_build_object('sub_revenda', false),
    'clientes', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'nome', c.nome, 'email', c.email, 'fone', c.fone, 'papel', c.papel, 'ativo', c.ativo,
      'criado_em', c.criado_em, 'ultimo_acesso', u.last_sign_in_at, 'senha_criada', coalesce(u.encrypted_password, '') <> '',
      'link_ate', (select max(v.vence_em) from public.convites v where v.cliente = c.id and v.usado_em is null and v.vence_em > now()),
      'revendedor', c.revendedor and c.de is null,
      'de', case when (select papel from eu) = 'dono' then (select d.nome from public.clientes d where d.id = c.de) end,
      'plano', c.plano, 'vence_em', c.vence_em, 'planos_revenda', c.planos_revenda,
      'politica_aceita', private.politica_em_dia(c), 'politica_versao', c.politica_versao,
      'limite_creditos_mes', c.limite_creditos_mes,
      'teste_videos', c.teste_videos, 'cota', private.cota(c),
      'clientes', (select count(*) from public.clientes k where k.de = c.id)) || private.saldos(c.id) order by c.nome)
      from public.clientes c join auth.users u on u.id = c.id
      where c.papel <> 'dono' and ((select papel from eu) = 'dono' or c.de = quem)), '[]'::jsonb))
$$;

-- Quem precisa de aviso hoje. Antes de listar, dá baixa nos créditos que venceram
create or replace function public.clientes_para_aviso() returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid; r jsonb; begin
  for v in select distinct conta from public.lotes_credito where resta > 0 and vale_ate <= now() order by 1 loop
    perform 1 from public.clientes where id = v for update;
    perform private.acertar_creditos(v);
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'nome', c.nome, 'email', c.email, 'fone', c.fone, 'plano', c.plano, 'revendedor', c.revendedor and c.de is null,
    'vence_em', c.vence_em, 'teste_videos', c.teste_videos,
    'dias_restantes', case when c.vence_em is not null then ceil(extract(epoch from (c.vence_em - now())) / 86400.0)::integer end,
    'mensalidade_em_dia', private.mensalidade_em_dia(c),
    'dias_creditos', case when s.valem is not null then ceil(extract(epoch from (s.valem - now())) / 86400.0)::integer end,
    'creditos_vencidos', coalesce(e.quantos, 0), 'creditos_vencidos_em', e.quando
  ) || s.saldo order by coalesce(c.vence_em, s.valem)), '[]'::jsonb) into r
  from public.clientes c
  cross join lateral (select x.saldo, (x.saldo ->> 'creditos')::integer total, (x.saldo ->> 'creditos_valem_ate')::timestamptz valem from (select private.saldos(c.id) saldo) x) s
  cross join lateral (select sum(l.vencidos) quantos, max(l.vale_ate) quando from public.lotes_credito l where l.conta = c.id and l.vencidos > 0 and l.vale_ate > now() - interval '3 days') e
  where c.papel <> 'dono' and c.de is null and c.ativo
    and ((c.vence_em is not null and c.vence_em >= now() - interval '14 days' and c.vence_em <= now() + interval '3 days')
      or (c.revendedor and (e.quantos > 0 or s.valem <= now() + interval '31 days' or s.total between 1 and 2)));
  return r;
end $$;

revoke all on function private.mensalidade_em_dia(public.clientes), private.politica_em_dia(public.clientes), private.pode_revender(public.clientes), private.pode_sub(public.clientes), private.saldos(uuid), private.acertar_creditos(uuid), private.gastar_creditos(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.registrar_aceite_politica(uuid, text, text), public.configurar_revendedor(uuid, uuid, text[], integer), public.mexer_creditos_plano(uuid, uuid, text, integer, text), public.clientes_para_aviso() from public, anon, authenticated;
grant execute on function public.registrar_aceite_politica(uuid, text, text), public.configurar_revendedor(uuid, uuid, text[], integer), public.mexer_creditos_plano(uuid, uuid, text, integer, text), public.clientes_para_aviso() to service_role;
