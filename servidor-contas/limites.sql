-- Quasar Studio: limite de vídeos por mês em cada plano. Só acrescenta. Rode depois de planos.sql e painel.sql.
-- conta um vídeo por jogo no mês: baixar o mesmo jogo em Story, Feed e Quadrado, ou baixar de novo, não gasta outro. Pedro (dono) não tem limite
insert into public.regras values ('videos_mes','{"teste":30,"video":30,"narracao":60}'), ('narrados_mes','30') on conflict do nothing;
create table if not exists public.videos_feitos (cliente uuid not null references public.clientes(id) on delete cascade, mes date not null, item text not null check (char_length(item) <= 80), narrado boolean not null default false, em timestamptz not null default now(), primary key (cliente, mes, item));
alter table public.videos_feitos enable row level security; revoke all on public.videos_feitos from anon, authenticated;

create or replace function private.mes_de_hoje() returns date language sql stable set search_path to '' as $$ select date_trunc('month', now() at time zone 'America/Fortaleza')::date $$;
-- quanto a pessoa já usou e quanto tem. limite null: sem limite; limite_narrados null: a narração segue outra regra (o teste)
create or replace function private.cota(c public.clientes) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('usados', count(v.*), 'narrados', count(v.*) filter (where v.narrado), 'limite', case when c.papel <> 'dono' then coalesce((private.regra('videos_mes') ->> c.plano)::integer, 0) end,
    'limite_narrados', case when c.papel <> 'dono' and c.plano = 'narracao' then (private.regra('narrados_mes'))::text::integer end, 'volta', (private.mes_de_hoje() + interval '1 month')::date)
  from public.videos_feitos v where v.cliente = c.id and v.mes = private.mes_de_hoje() $$;

-- chamadas pela própria pessoa, com o passe dela
create or replace function public.minha_cota() returns jsonb language sql stable security definer set search_path to '' as $$ select private.cota(c) from public.clientes c where c.id = (select auth.uid()) $$;
create or replace function public.usar_video(p_item text, p_narrado boolean default false) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.clientes; q jsonb; v public.videos_feitos; m date := private.mes_de_hoje(); ja boolean; begin
  select * into c from public.clientes where id = (select auth.uid()) for update; if not found or not private.vale(c) then return jsonb_build_object('ok', false, 'motivo', 'acesso'); end if;
  if c.papel = 'dono' then return jsonb_build_object('ok', true); end if;
  if coalesce(p_item, '') !~ '^[\w.:-]{2,80}$' then return jsonb_build_object('ok', false, 'motivo', 'pedido'); end if;
  select * into v from public.videos_feitos where cliente = c.id and mes = m and item = p_item; ja := found; q := private.cota(c);
  if not ja and (q ->> 'usados')::integer >= (q ->> 'limite')::integer then return q || '{"ok":false,"motivo":"videos"}'; end if;
  if coalesce(p_narrado, false) and not (ja and v.narrado) and (q ->> 'narrados')::integer >= (q ->> 'limite_narrados')::integer then return q || '{"ok":false,"motivo":"narrados"}'; end if;
  insert into public.videos_feitos(cliente, mes, item, narrado) values (c.id, m, p_item, coalesce(p_narrado, false)) on conflict (cliente, mes, item) do update set narrado = public.videos_feitos.narrado or excluded.narrado;
  return private.cota(c) || '{"ok":true}'; end $$;
revoke all on function public.minha_cota(), public.usar_video(text, boolean) from public, anon; grant execute on function public.minha_cota(), public.usar_video(text, boolean) to authenticated;

-- Pedro muda os limites no Painel. Vale na hora, para todos os clientes do plano
create or replace function public.mudar_limites(quem uuid, video integer, narracao integer, narrados integer) returns jsonb language plpgsql security definer set search_path to '' as $$ begin
  if not exists (select 1 from public.clientes where id = quem and papel = 'dono' and ativo) then raise exception 'proibido' using errcode = 'P0001'; end if;
  if video is null or narracao is null or narrados is null or least(video, narracao, narrados) < 0 or greatest(video, narracao, narrados) > 9999 or narrados > narracao then raise exception 'pedido' using errcode = 'P0001'; end if;
  update public.regras set valor = jsonb_build_object('teste', video, 'video', video, 'narracao', narracao) where chave = 'videos_mes'; update public.regras set valor = to_jsonb(narrados) where chave = 'narrados_mes';
  return jsonb_build_object('videos_mes', private.regra('videos_mes'), 'narrados_mes', private.regra('narrados_mes')); end $$;
revoke all on function public.mudar_limites(uuid, integer, integer, integer) from public, anon, authenticated; grant execute on function public.mudar_limites(uuid, integer, integer, integer) to service_role;
revoke all on function private.mes_de_hoje(), private.cota(public.clientes) from public, anon, authenticated;

-- a lista do Painel, agora com o uso do mês
create or replace function public.painel_de(quem uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  with eu as (select * from public.clientes where id = quem)
  select jsonb_build_object('eu', (select jsonb_build_object('papel', papel, 'revendedor', revendedor, 'creditos', creditos) from eu), 'regras', (select jsonb_object_agg(chave, valor) from public.regras where chave <> 'precos'),
    'clientes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'email', c.email, 'fone', c.fone, 'papel', c.papel, 'ativo', c.ativo, 'criado_em', c.criado_em, 'ultimo_acesso', u.last_sign_in_at, 'senha_criada', coalesce(u.encrypted_password, '') <> '',
        'link_ate', (select max(v.vence_em) from public.convites v where v.cliente = c.id and v.usado_em is null and v.vence_em > now()), 'revendedor', c.revendedor, 'de', case when (select papel from eu) = 'dono' then (select d.nome from public.clientes d where d.id = c.de) end,
        'plano', c.plano, 'vence_em', c.vence_em, 'creditos', c.creditos, 'teste_videos', c.teste_videos, 'cota', private.cota(c), 'clientes', (select count(*) from public.clientes k where k.de = c.id)) order by c.nome)
      from public.clientes c join auth.users u on u.id = c.id where c.papel <> 'dono' and ((select papel from eu) = 'dono' or c.de = quem)), '[]'::jsonb)) $$;
