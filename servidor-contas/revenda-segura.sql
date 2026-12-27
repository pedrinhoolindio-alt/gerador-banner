-- Quasar Studio: Regras de segurança de revenda, política de uso v1.0, mensalidade obrigatória,
-- proibição de sub-revenda e auto-uso, e créditos separados por plano (P1 Imagem / P2 Vídeo / P3 Narração).
-- Rode depois de planos.sql, painel.sql, limites.sql, crm-integracao.sql, sub-revenda.sql e pagamentos.sql.

-- 1) Colunas de revenda segura, política de uso, validade e saldos por plano em public.clientes
alter table public.clientes
  add column if not exists politica_versao text,
  add column if not exists politica_aceita_em timestamptz,
  add column if not exists politica_aceite_fone text,
  add column if not exists planos_revenda text[] not null default array['imagem']::text[],
  add column if not exists creditos_imagem integer not null default 0 check (creditos_imagem >= 0),
  add column if not exists creditos_video integer not null default 0 check (creditos_video >= 0),
  add column if not exists creditos_narracao integer not null default 0 check (creditos_narracao >= 0),
  add column if not exists creditos_valem_ate timestamptz,
  add column if not exists limite_creditos_mes integer check (limite_creditos_mes is null or limite_creditos_mes >= 0);

-- Migra saldos legados para creditos_imagem (mantendo creditos = soma dos 3 saldos)
update public.clientes
set creditos_imagem = creditos
where creditos > 0 and (creditos_imagem + creditos_video + creditos_narracao) = 0;

-- 2) Regras configuráveis (versão da política, validade dos créditos e preços por plano P1/P2/P3)
insert into public.regras (chave, valor) values
  ('politica_revenda_versao', '"1.0"'),
  ('creditos_validade_dias', '90'),
  ('creditos_minimo_compra', '10'),
  ('precos_creditos_centavos', '{"imagem":1000,"video":1500,"narracao":2000}')
on conflict (chave) do nothing;

-- 3) Permite registrar plano (imagem|video|narracao) também nas cobranças de créditos
do $$
declare con record;
begin
  for con in
    select conname from pg_constraint
    where conrelid = 'public.cobrancas'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%tipo = ''creditos''%plano is null%'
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
      politica_aceite_fone = coalesce(nullif(private.fone(fone), ''), c.fone)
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
declare c public.clientes; s_p integer; s_tot integer; val_dias integer; nova_val timestamptz; begin
  if p not in ('imagem','video','narracao') or q is null or q = 0 or abs(q) > 10000 or (quem is null and (q < 0 or r is null)) then
    raise exception 'pedido' using errcode = 'P0001';
  end if;
  if quem is not null and not exists (select 1 from public.clientes where id = quem and papel = 'dono' and ativo) then
    raise exception 'proibido' using errcode = 'P0001';
  end if;
  if r is not null and exists (select 1 from public.extrato where ref = r) then
    select * into c from public.clientes where id = alvo;
    return jsonb_build_object('creditos', c.creditos, 'creditos_por_plano', jsonb_build_object('imagem', c.creditos_imagem, 'video', c.creditos_video, 'narracao', c.creditos_narracao));
  end if;
  select * into c from public.clientes where id = alvo for update;
  if not found or not c.revendedor or c.de is not null then raise exception 'nao_revendedor' using errcode = 'P0001'; end if;
  val_dias := coalesce((private.regra('creditos_validade_dias') #>> '{}')::integer, 90);
  nova_val := case when q > 0 then greatest(coalesce(c.creditos_valem_ate, now()), now()) + make_interval(days => val_dias) else c.creditos_valem_ate end;

  if p = 'imagem' then
    if c.creditos_imagem + q < 0 then raise exception 'sem_credito' using errcode = 'P0001'; end if;
    update public.clientes set creditos_imagem = creditos_imagem + q, creditos = creditos_imagem + q + creditos_video + creditos_narracao, creditos_valem_ate = nova_val where id = alvo returning creditos_imagem, creditos into s_p, s_tot;
  elsif p = 'video' then
    if c.creditos_video + q < 0 then raise exception 'sem_credito' using errcode = 'P0001'; end if;
    update public.clientes set creditos_video = creditos_video + q, creditos = creditos_imagem + creditos_video + q + creditos_narracao, creditos_valem_ate = nova_val where id = alvo returning creditos_video, creditos into s_p, s_tot;
  else
    if c.creditos_narracao + q < 0 then raise exception 'sem_credito' using errcode = 'P0001'; end if;
    update public.clientes set creditos_narracao = creditos_narracao + q, creditos = creditos_imagem + creditos_video + creditos_narracao + q, creditos_valem_ate = nova_val where id = alvo returning creditos_narracao, creditos into s_p, s_tot;
  end if;

  insert into public.extrato(conta, tipo, creditos, saldo, plano, por, ref)
  values (alvo, case when q > 0 then 'entrada' else 'retirada' end, q, s_tot, p, quem, r);

  select * into c from public.clientes where id = alvo;
  return jsonb_build_object('creditos', s_tot, 'saldo_plano', s_p, 'creditos_valem_ate', c.creditos_valem_ate,
    'creditos_por_plano', jsonb_build_object('imagem', c.creditos_imagem, 'video', c.creditos_video, 'narracao', c.creditos_narracao));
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
    -- Anti-duplicidade: impede ativar outro cadastro com mesmo e-mail/telefone já ativo em plano pago
    if exists (
      select 1 from public.clientes o
      where o.id <> c.id and o.ativo and o.plano <> 'teste' and (o.vence_em is null or o.vence_em > now())
        and (private.correio(o.email) = private.correio(c.email)
          or (c.fone is not null and o.fone is not null and private.fone(o.fone) = private.fone(c.fone)))
    ) then
      raise exception 'duplicado' using errcode = 'P0001';
    end if;
    -- Plano precisa estar liberado para o revendedor e créditos dentro da validade
    if not (p = any(eu.planos_revenda)) then raise exception 'plano_nao_liberado' using errcode = 'P0001'; end if;
    if eu.creditos_valem_ate is not null and eu.creditos_valem_ate <= now() then raise exception 'credito_vencido' using errcode = 'P0001'; end if;

    custo := coalesce((private.regra('creditos_por_mes') ->> p)::integer, 1) * m;
    if p = 'imagem' then
      update public.clientes set creditos_imagem = creditos_imagem - custo, creditos = (creditos_imagem - custo) + creditos_video + creditos_narracao where id = quem and creditos_imagem >= custo returning creditos into resta;
    elsif p = 'video' then
      update public.clientes set creditos_video = creditos_video - custo, creditos = creditos_imagem + (creditos_video - custo) + creditos_narracao where id = quem and creditos_video >= custo returning creditos into resta;
    else
      update public.clientes set creditos_narracao = creditos_narracao - custo, creditos = creditos_imagem + creditos_video + (creditos_narracao - custo) where id = quem and creditos_narracao >= custo returning creditos into resta;
    end if;
    if not found then raise exception 'sem_credito' using errcode = 'P0001'; end if;
  elsif quem is null and coalesce(m, 0) < 1 then
    raise exception 'pedido' using errcode = 'P0001';
  end if;

  if quem is null then
    select jsonb_object_agg(k, v -> '1') into peso from jsonb_each(private.regra('precos')) as x(k, v);
  elsif eu.papel <> 'dono' then
    peso := coalesce(private.regra('precos_creditos_centavos'), '{"imagem":1000,"video":1500,"narracao":2000}'::jsonb);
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

-- 9b) Chargeback / estorno de compra de créditos: cancela créditos correspondentes (idempotente) e avisa Pedro
create or replace function public.devolver_pagamento(cob uuid, mp text, como text, valor integer) returns void language plpgsql security definer set search_path to '' as $$
declare b public.cobrancas; c public.clientes; p_cred text; estorno_ref text := 'estorno:mp:' || mp; retirar integer := 0; novo_total integer; begin
  if como is null or como not in ('devolucao','devolucao_parcial','contestacao') then raise exception 'pedido' using errcode = 'P0001'; end if;
  select * into b from public.cobrancas where id = cob for update;
  if not found then return; end if;
  if como <> 'devolucao_parcial' then
    update public.pagamentos set devolvido_em = coalesce(devolvido_em, now()) where id = 'mp:' || mp;
  end if;
  select * into c from public.clientes where id = b.cliente for update;
  if found and como in ('devolucao','contestacao') and b.tipo = 'creditos' and coalesce(b.creditos, 0) > 0
     and not exists (select 1 from public.extrato where ref = estorno_ref) then
    p_cred := coalesce(b.plano, 'imagem');
    if p_cred = 'imagem' then
      retirar := least(c.creditos_imagem, b.creditos);
      update public.clientes set creditos_imagem = creditos_imagem - retirar, creditos = (creditos_imagem - retirar) + creditos_video + creditos_narracao where id = c.id returning creditos into novo_total;
    elsif p_cred = 'video' then
      retirar := least(c.creditos_video, b.creditos);
      update public.clientes set creditos_video = creditos_video - retirar, creditos = creditos_imagem + (creditos_video - retirar) + creditos_narracao where id = c.id returning creditos into novo_total;
    else
      retirar := least(c.creditos_narracao, b.creditos);
      update public.clientes set creditos_narracao = creditos_narracao - retirar, creditos = creditos_imagem + creditos_video + (creditos_narracao - retirar) where id = c.id returning creditos into novo_total;
    end if;
    insert into public.extrato(conta, tipo, creditos, saldo, plano, ref)
    values (c.id, 'retirada', -retirar, novo_total, p_cred, estorno_ref);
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
    'plano', c.plano, 'vence_em', c.vence_em, 'creditos', c.creditos,
    'creditos_por_plano', jsonb_build_object('imagem', c.creditos_imagem, 'video', c.creditos_video, 'narracao', c.creditos_narracao),
    'creditos_valem_ate', c.creditos_valem_ate,
    'planos_revenda', c.planos_revenda,
    'mensalidade_em_dia', private.mensalidade_em_dia(c),
    'politica_aceita', private.politica_em_dia(c),
    'politica_versao', c.politica_versao,
    'teste_videos', c.teste_videos, 'senha_criada', coalesce(u_senha, false),
    'ultimo_acesso', u_acesso, 'link_ate', u_link,
    'situacao', case when not c.ativo then 'bloqueado' when c.vence_em is not null and c.vence_em <= now() then 'vencido' when c.plano = 'teste' then 'teste' else 'ativo' end));
end $$;

create or replace function public.painel_de(quem uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  with eu as (select * from public.clientes where id = quem)
  select jsonb_build_object(
    'eu', (select jsonb_build_object('papel', papel, 'revendedor', revendedor and de is null, 'creditos', creditos,
      'creditos_por_plano', jsonb_build_object('imagem', creditos_imagem, 'video', creditos_video, 'narracao', creditos_narracao),
      'creditos_valem_ate', creditos_valem_ate, 'planos_revenda', planos_revenda,
      'mensalidade_em_dia', private.mensalidade_em_dia(eu), 'politica_aceita', private.politica_em_dia(eu)) from eu),
    'regras', (select jsonb_object_agg(chave, valor) from public.regras where chave <> 'precos') || jsonb_build_object('sub_revenda', false),
    'clientes', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'nome', c.nome, 'email', c.email, 'fone', c.fone, 'papel', c.papel, 'ativo', c.ativo,
      'criado_em', c.criado_em, 'ultimo_acesso', u.last_sign_in_at, 'senha_criada', coalesce(u.encrypted_password, '') <> '',
      'link_ate', (select max(v.vence_em) from public.convites v where v.cliente = c.id and v.usado_em is null and v.vence_em > now()),
      'revendedor', c.revendedor and c.de is null,
      'de', case when (select papel from eu) = 'dono' then (select d.nome from public.clientes d where d.id = c.de) end,
      'plano', c.plano, 'vence_em', c.vence_em, 'creditos', c.creditos,
      'creditos_por_plano', jsonb_build_object('imagem', c.creditos_imagem, 'video', c.creditos_video, 'narracao', c.creditos_narracao),
      'creditos_valem_ate', c.creditos_valem_ate, 'planos_revenda', c.planos_revenda,
      'politica_aceita', private.politica_em_dia(c), 'politica_versao', c.politica_versao,
      'limite_creditos_mes', c.limite_creditos_mes,
      'teste_videos', c.teste_videos, 'cota', private.cota(c),
      'clientes', (select count(*) from public.clientes k where k.de = c.id)) order by c.nome)
      from public.clientes c join auth.users u on u.id = c.id
      where c.papel <> 'dono' and ((select papel from eu) = 'dono' or c.de = quem)), '[]'::jsonb))
$$;

create or replace function public.clientes_para_aviso()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'nome', c.nome,
    'email', c.email,
    'fone', c.fone,
    'plano', c.plano,
    'revendedor', c.revendedor and c.de is null,
    'vence_em', c.vence_em,
    'teste_videos', c.teste_videos,
    'dias_restantes', case when c.vence_em is not null then ceil(extract(epoch from (c.vence_em - now())) / 86400.0)::integer end,
    'mensalidade_em_dia', private.mensalidade_em_dia(c),
    'creditos', c.creditos,
    'creditos_por_plano', jsonb_build_object('imagem', c.creditos_imagem, 'video', c.creditos_video, 'narracao', c.creditos_narracao),
    'creditos_valem_ate', c.creditos_valem_ate,
    'dias_creditos', case when c.creditos_valem_ate is not null then ceil(extract(epoch from (c.creditos_valem_ate - now())) / 86400.0)::integer end
  ) order by coalesce(c.vence_em, c.creditos_valem_ate) asc), '[]'::jsonb)
  from public.clientes c
  where c.papel <> 'dono'
    and c.de is null
    and c.ativo
    and (
      (c.vence_em is not null and c.vence_em >= now() - interval '14 days' and c.vence_em <= now() + interval '3 days')
      or (c.revendedor and c.creditos > 0 and c.creditos_valem_ate is not null and c.creditos_valem_ate >= now() - interval '7 days' and c.creditos_valem_ate <= now() + interval '31 days')
      or (c.revendedor and c.creditos > 0 and c.creditos <= 2)
    );
$$;

revoke all on function private.mensalidade_em_dia(public.clientes), private.politica_em_dia(public.clientes), private.pode_revender(public.clientes), private.pode_sub(public.clientes) from public, anon, authenticated;
revoke all on function public.registrar_aceite_politica(uuid, text, text), public.configurar_revendedor(uuid, uuid, text[], integer), public.mexer_creditos_plano(uuid, uuid, text, integer, text), public.clientes_para_aviso() from public, anon, authenticated;
grant execute on function public.registrar_aceite_politica(uuid, text, text), public.configurar_revendedor(uuid, uuid, text[], integer), public.mexer_creditos_plano(uuid, uuid, text, integer, text), public.clientes_para_aviso() to service_role;
