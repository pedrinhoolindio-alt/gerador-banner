-- Quasar Studio: cotas de trailers/vídeos (Plano 2 = 30/mês, Plano 3 = 60/mês) + pacote extra de 10 créditos por R$ 9,90 no Pix.
-- Migração aditiva: rode depois de planos.sql, painel.sql e limites.sql.

alter table public.clientes add column if not exists videos_extras integer not null default 0 check (videos_extras >= 0);

insert into public.regras(chave, valor) values
  ('videos_mes', '{"teste":30,"video":30,"narracao":60}'::jsonb),
  ('pacote_videos_extra', '{"quantidade":10,"centavos":990}'::jsonb)
on conflict (chave) do update set valor = excluded.valor;

-- Retorna uso mensal + créditos extras + total restante simples para exibir na tela do cliente
create or replace function private.cota(c public.clientes) returns jsonb language sql stable security definer set search_path to '' as $$
  with u as (
    select count(*) as usados, count(*) filter (where narrado) as narrados
    from public.videos_feitos where cliente = c.id and mes = private.mes_de_hoje()
  ), lim as (
    select
      case when c.papel <> 'dono' then coalesce((private.regra('videos_mes') ->> c.plano)::integer, 0) end as limite,
      case when c.papel <> 'dono' and c.plano = 'narracao' then (private.regra('narrados_mes'))::text::integer end as limite_narrados,
      coalesce(c.videos_extras, 0) as extras
  )
  select jsonb_build_object(
    'usados', u.usados,
    'narrados', u.narrados,
    'limite', lim.limite,
    'limite_narrados', lim.limite_narrados,
    'extras', lim.extras,
    'restam', case when lim.limite is null then null else greatest(0, lim.limite - u.usados) + lim.extras end,
    'pacote_extra', private.regra('pacote_videos_extra'),
    'volta', (private.mes_de_hoje() + interval '1 month')::date
  ) from u, lim $$;

-- Consome primeiro a cota mensal; se zerar e o cliente tiver pacote extra (videos_extras > 0), desconta 1 crédito extra automaticamente
create or replace function public.usar_video(p_item text, p_narrado boolean default false) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.clientes; q jsonb; v public.videos_feitos; m date := private.mes_de_hoje(); ja boolean; begin
  select * into c from public.clientes where id = (select auth.uid()) for update;
  if not found or not private.vale(c) then return jsonb_build_object('ok', false, 'motivo', 'acesso'); end if;
  if c.papel = 'dono' then return jsonb_build_object('ok', true); end if;
  if coalesce(p_item, '') !~ '^[\w.:-]{2,80}$' then return jsonb_build_object('ok', false, 'motivo', 'pedido'); end if;

  select * into v from public.videos_feitos where cliente = c.id and mes = m and item = p_item;
  ja := found;
  q := private.cota(c);

  if not ja and (q ->> 'usados')::integer >= (q ->> 'limite')::integer then
    if coalesce(c.videos_extras, 0) > 0 then
      update public.clientes set videos_extras = videos_extras - 1 where id = c.id returning * into c;
    else
      return q || '{"ok":false,"motivo":"videos"}';
    end if;
  end if;

  if coalesce(p_narrado, false) and not (ja and v.narrado) and (q ->> 'narrados')::integer >= (q ->> 'limite_narrados')::integer then
    return q || '{"ok":false,"motivo":"narrados"}';
  end if;

  insert into public.videos_feitos(cliente, mes, item, narrado)
  values (c.id, m, p_item, coalesce(p_narrado, false))
  on conflict (cliente, mes, item) do update set narrado = public.videos_feitos.narrado or excluded.narrado;

  return private.cota(c) || '{"ok":true}';
end $$;

-- Adiciona créditos extras de vídeo/trailer (ex.: +10 após Pix de R$ 9,90)
create or replace function public.adicionar_videos_extras(quem uuid, alvo uuid, quantos integer default 10) returns jsonb language plpgsql security definer set search_path to '' as $$
declare novo integer; begin
  if quem is not null and not exists (select 1 from public.clientes where id = quem and papel = 'dono' and ativo) then
    raise exception 'proibido' using errcode = 'P0001';
  end if;
  if quantos is null or quantos < 1 or quantos > 500 then
    raise exception 'pedido' using errcode = 'P0001';
  end if;
  update public.clientes set videos_extras = coalesce(videos_extras, 0) + quantos where id = alvo returning videos_extras into novo;
  if not found then raise exception 'nao_encontrado' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'videos_extras', novo);
end $$;

revoke all on function public.adicionar_videos_extras(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.adicionar_videos_extras(uuid, uuid, integer) to service_role;
