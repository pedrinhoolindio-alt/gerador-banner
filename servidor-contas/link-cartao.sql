-- Quasar Studio: a mesma cobrança paga por Pix ou por cartão (Pedro, 01/01). Só acrescenta. Rode depois de venda-whatsapp.sql.
-- O link do cartão mora em cobrancas.pix (link_cartao, preferencia). O pagamento do cartão tem número próprio no Mercado Pago, então ele passa a valer
-- só nas cobranças que têm esse link; valor, moeda e liberação única continuam iguais. Cartão recusado não fecha a cobrança: o Pix segue aberto.

-- igual à de revenda-segura.sql, só com a exceção do link
create or replace function public.receber_pagamento(cob uuid, mp text, valor integer, moeda text, em timestamptz) returns jsonb language plpgsql security definer set search_path to '' as $$
declare b public.cobrancas; c public.clientes; r text := 'mp:' || mp; feito jsonb; saldo integer; origem text; p_cred text; begin
  if coalesce(mp, '') !~ '^\d{1,30}$' or valor is null or em is null then raise exception 'pedido' using errcode = 'P0001'; end if;
  select * into b from public.cobrancas where id = cob for update;
  if not found then return jsonb_build_object('situacao', 'desconhecida'); end if;
  if exists (select 1 from public.pagamentos where id = r) then return jsonb_build_object('situacao', 'repetido'); end if;
  select * into c from public.clientes where id = b.cliente for update;
  if b.estado = 'paga' then perform private.avisar_dono('pagamento_em_dobro', mp, c, valor); return jsonb_build_object('situacao', 'conferir', 'motivo', 'pagamento_em_dobro'); end if;
  if valor <> b.centavos or moeda is distinct from 'BRL' or (b.mp_id is not null and b.mp_id <> mp and not coalesce(b.pix ? 'link_cartao', false)) then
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

-- cartao: o CRM também procura pagamentos pela referência da cobrança. Cartão em análise quando o prazo acabou é conferido por mais 3 dias
create or replace function public.cobrancas_a_conferir(alvo uuid default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r jsonb; begin
  update public.cobrancas set estado = 'vencida' where estado = 'aberta' and mp_id is null and expira_em < now() - interval '1 day';
  with x as (update public.cobrancas set conferida_em = now() where id in (select id from public.cobrancas where (estado = 'aberta' or (estado = 'vencida' and pix ? 'link_cartao' and expira_em > now() - interval '3 days')) and mp_id is not null and (alvo is null or cliente = alvo) order by conferida_em nulls first, criado_em limit 20 for update skip locked) returning id, mp_id, coalesce(pix ? 'link_cartao', false) as cartao)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'mp_id', mp_id, 'cartao', cartao)), '[]'::jsonb) into r from x; return r; end $$;
create or replace function public.cobrancas_do_robo(f text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r jsonb; fo text := private.fone(f); begin
  if coalesce(trim(f), '') = '' then return public.cobrancas_a_conferir(null); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'mp_id', x.mp_id, 'cartao', x.cartao)), '[]'::jsonb) into r from (select b.id, b.mp_id, coalesce(b.pix ? 'link_cartao', false) as cartao from public.cobrancas b left join public.clientes c on c.id = b.cliente
    where b.estado = 'aberta' and b.mp_id is not null and (private.fone(c.fone) = fo or b.novo ->> 'fone' = fo) order by b.criado_em desc limit 5) x;
  return r; end $$;

-- Uma tentativa de cartão recusada ou cancelada não encerra nada; só o Pix da própria cobrança encerra
create or replace function public.encerrar_cobranca(cob uuid, como text, mp text) returns boolean language plpgsql security definer set search_path to '' as $$ begin
  if exists (select 1 from public.cobrancas where id = cob and mp_id is distinct from mp and pix ? 'link_cartao') then return false; end if;
  return public.encerrar_cobranca(cob, como); end $$;
revoke all on function public.encerrar_cobranca(uuid,text,text) from public, anon, authenticated;
grant execute on function public.encerrar_cobranca(uuid,text,text) to service_role;
