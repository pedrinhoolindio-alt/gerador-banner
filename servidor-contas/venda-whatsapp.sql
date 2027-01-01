-- Quasar Studio: compra pelo robô do WhatsApp (Pedro, 01/01). Só acrescenta. Rode depois de revenda-segura.sql.
-- Quem ainda não tem conta também paga: a cobrança guarda nome, e-mail e telefone, e a conta só nasce quando o pagamento é confirmado.
-- O preço, a liberação, a trava de pagamento repetido e a fila de avisos continuam os de pagamentos.sql e revenda-segura.sql.
alter table public.cobrancas add column if not exists novo jsonb, add column if not exists conversa text;
create index if not exists cobrancas_novo on public.cobrancas((novo ->> 'fone')) where cliente is null;

-- Até quando o acesso iria, se o pagamento caísse agora. É a mesma conta de dar_plano: o tempo que resta soma; indo para um plano mais caro, ele entra na proporção do preço
create or replace function public.previsao_plano(alvo uuid, p text, m integer) returns timestamptz language plpgsql stable security definer set search_path to '' as $$
declare c public.clientes; antes numeric; novo numeric; begin
  if p is null or p not in ('imagem','video','narracao') or m is null or m not in (1,3,6,12) then raise exception 'pedido' using errcode = 'P0001'; end if;
  select * into c from public.clientes where id = alvo;
  antes := (private.regra('precos') -> c.plano ->> '1')::numeric; novo := (private.regra('precos') -> p ->> '1')::numeric;
  return now() + (case when c.plano <> 'teste' and c.vence_em > now() then (c.vence_em - now()) * coalesce(least(1, antes / nullif(novo, 0)), 1)::double precision else interval '0' end) + make_interval(months => m);
end $$;

-- Existe um login com este e-mail, mesmo sem cadastro: quem compra precisa usar outro, para nunca ficar com o acesso de outra pessoa
create or replace function public.login_existe(e text) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from auth.users where private.correio(email) = private.correio(e)) $$;

-- Cobrança de quem ainda não tem conta. O mesmo pedido, com o Pix anterior valendo, devolve a mesma cobrança
create or replace function public.abrir_cobranca_nova(n text, e text, f text, p text, m integer) returns jsonb language plpgsql security definer set search_path to '' as $$
declare b public.cobrancas; preco numeric; em text := lower(trim(e)); fo text := private.fone(f); begin
  if coalesce(trim(n), '') = '' or em !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or length(em) > 254 or coalesce(fo, '') !~ '^[1-9]\d{9,10}$' then raise exception 'pedido' using errcode = 'P0001'; end if;
  if p is null or p not in ('imagem','video','narracao') or m is null or m not in (1,3,6,12) then raise exception 'pedido' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('compra:' || fo, 0));
  if exists (select 1 from public.clientes where private.fone(fone) = fo) then raise exception 'ja_cadastrado' using errcode = 'P0001'; end if;
  if exists (select 1 from public.clientes where private.correio(email) = private.correio(em)) or public.login_existe(em) then raise exception 'email_em_uso' using errcode = 'P0001'; end if;
  preco := round((private.regra('precos') -> p ->> m::text)::numeric * 100);
  if coalesce(preco, 0) <= 0 then raise exception 'sem_preco' using errcode = 'P0001'; end if;
  select * into b from public.cobrancas where cliente is null and novo ->> 'fone' = fo and novo ->> 'email' = em and tipo = 'plano' and plano = p and meses = m
    and centavos = preco and estado = 'aberta' and expira_em > now() + interval '10 minutes' order by criado_em desc limit 1;
  if not found then insert into public.cobrancas(tipo, plano, meses, centavos, expira_em, novo) values ('plano', p, m, preco::integer, date_trunc('second', now()) + interval '24 hours', jsonb_build_object('nome', left(trim(n), 80), 'email', em, 'fone', fo)) returning * into b; end if;
  return jsonb_build_object('id', b.id, 'centavos', b.centavos, 'tipo', b.tipo, 'plano', b.plano, 'meses', b.meses, 'creditos', null, 'expira_em', b.expira_em, 'pix', b.pix, 'nome', b.novo ->> 'nome', 'email', em); end $$;

-- Só um de cada vez abre a conta de uma cobrança paga. Se cair no meio, outra tentativa pode pegar depois de 1 minuto
create or replace function public.reservar_conta_nova(cob uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r jsonb; begin
  update public.cobrancas set conferida_em = now() where id = cob and cliente is null and novo is not null and (novo ->> 'abrindo' is null or (novo ->> 'abrindo')::timestamptz < now() - interval '1 minute') returning novo into r;
  if r is null then return null; end if;
  update public.cobrancas set novo = novo || jsonb_build_object('abrindo', now()) where id = cob; return r; end $$;
create or replace function public.ligar_conta_nova(cob uuid, conta uuid) returns boolean language plpgsql security definer set search_path to '' as $$ begin
  update public.cobrancas set cliente = conta where id = cob and cliente is null; return found; end $$;

-- O login que esta mesma cobrança abriu, se caiu antes de virar cadastro. O de qualquer outra pessoa não serve, mesmo com o mesmo e-mail
create or replace function public.usuario_da_cobranca(cob uuid) returns uuid language sql stable security definer set search_path to '' as $$
  select u.id from auth.users u join public.cobrancas b on b.id = cob where lower(u.email) = b.novo ->> 'email' and u.raw_app_meta_data ->> 'cobranca' = cob::text and not exists (select 1 from public.clientes c where c.id = u.id) $$;

-- As cobranças abertas que o Mercado Pago precisa responder. fo: só as de um telefone ("já paguei")
create or replace function public.cobrancas_do_robo(f text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r jsonb; fo text := private.fone(f); begin
  if coalesce(trim(f), '') = '' then return public.cobrancas_a_conferir(null); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'mp_id', x.mp_id)), '[]'::jsonb) into r from (select b.id, b.mp_id from public.cobrancas b left join public.clientes c on c.id = b.cliente
    where b.estado = 'aberta' and b.mp_id is not null and (private.fone(c.fone) = fo or b.novo ->> 'fone' = fo) order by b.criado_em desc limit 5) x;
  return r; end $$;

revoke all on function public.previsao_plano(uuid,text,integer), public.abrir_cobranca_nova(text,text,text,text,integer), public.reservar_conta_nova(uuid), public.ligar_conta_nova(uuid,uuid), public.usuario_da_cobranca(uuid), public.login_existe(text), public.cobrancas_do_robo(text) from public, anon, authenticated;
grant execute on function public.previsao_plano(uuid,text,integer), public.abrir_cobranca_nova(text,text,text,text,integer), public.reservar_conta_nova(uuid), public.ligar_conta_nova(uuid,uuid), public.usuario_da_cobranca(uuid), public.login_existe(text), public.cobrancas_do_robo(text) to service_role;
