-- Quasar Studio: o revendedor cadastra outros revendedores. Só acrescenta. Rode depois de planos.sql, painel.sql e limites.sql, e antes de crm-integracao.sql.
-- As três funções deste primeiro bloco são as mesmas de pagamentos.sql, palavra por palavra: os dois arquivos podem rodar em qualquer ordem.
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

-- Um nível só: quem foi cadastrado por um revendedor vende para clientes, mas não cadastra outros revendedores.
create or replace function private.pode_sub(c public.clientes) returns boolean language sql stable set search_path to '' as $$ select coalesce(case when c.papel = 'dono' then private.vale(c) else c.de is null and private.pode_revender(c) end, false) $$;

-- liga ou desliga a revenda de um cadastro. Ninguém muda o próprio, e o revendedor só mexe nos cadastros dele
create or replace function public.marcar_revendedor(quem uuid, alvo uuid, v boolean) returns boolean language plpgsql security definer set search_path to '' as $$
declare eu public.clientes; c public.clientes; begin
  if v is null or quem is null or quem = alvo then raise exception 'pedido' using errcode = 'P0001'; end if;
  select * into eu from public.clientes where id = quem for share; if not found or not private.pode_sub(eu) then raise exception 'proibido' using errcode = 'P0001'; end if;
  select * into c from public.clientes where id = alvo for update; if not found or c.papel = 'dono' or (eu.papel <> 'dono' and c.de is distinct from quem) then raise exception 'nao_achei' using errcode = 'P0001'; end if;
  if v and c.de is not null and exists (select 1 from public.clientes where id = c.de and de is not null) then raise exception 'um_nivel' using errcode = 'P0001'; end if;
  if not v and eu.papel <> 'dono' and c.creditos > 0 then raise exception 'tem_credito' using errcode = 'P0001'; end if;
  if not v and eu.papel <> 'dono' and exists (select 1 from public.clientes where de = alvo) then raise exception 'tem_clientes' using errcode = 'P0001'; end if;
  update public.clientes set revendedor = v where id = alvo; return v; end $$;

-- créditos passam do revendedor para o sub-revendedor (q > 0) ou voltam (q < 0). A soma dos dois saldos nunca muda, e nenhum fica negativo.
-- trava primeiro quem paga e depois quem recebe, na mesma ordem de dar_plano
create or replace function public.transferir_creditos(quem uuid, alvo uuid, q integer) returns jsonb language plpgsql security definer set search_path to '' as $$
declare eu public.clientes; c public.clientes; meu integer; dele integer; begin
  if q is null or q = 0 or abs(q) > 10000 or quem is null or alvo is null or quem = alvo then raise exception 'pedido' using errcode = 'P0001'; end if;
  select * into eu from public.clientes where id = quem for update; if not found or eu.papel = 'dono' or not private.pode_sub(eu) then raise exception 'proibido' using errcode = 'P0001'; end if;
  select * into c from public.clientes where id = alvo for update; if not found or c.papel = 'dono' or not c.revendedor or c.de is distinct from quem then raise exception 'nao_achei' using errcode = 'P0001'; end if;
  if eu.creditos - q < 0 or c.creditos + q < 0 then raise exception 'sem_credito' using errcode = 'P0001'; end if;
  update public.clientes set creditos = creditos - q where id = quem returning creditos into meu; update public.clientes set creditos = creditos + q where id = alvo returning creditos into dele;
  insert into public.extrato(conta, tipo, creditos, saldo, cliente, por) values (quem, case when q > 0 then 'retirada' else 'entrada' end, -q, meu, alvo, quem), (alvo, case when q > 0 then 'entrada' else 'retirada' end, q, dele, quem, quem);
  return jsonb_build_object('eu_creditos', meu, 'alvo_creditos', dele); end $$;

-- o cadastro novo numa operação só: plano ou teste, revenda e créditos iniciais. Se faltar crédito para qualquer parte, nada é gasto
create or replace function public.abrir_conta(quem uuid, alvo uuid, p text, m integer, rev boolean, cred integer, mesmo boolean) returns void language plpgsql security definer set search_path to '' as $$ begin
  if coalesce(cred, 0) < 0 then raise exception 'pedido' using errcode = 'P0001'; end if;
  if rev then perform public.marcar_revendedor(quem, alvo, true); end if; -- antes do plano: quem gasta aqui o último crédito ainda podia marcar
  if p = 'teste' then perform public.dar_teste(quem, alvo, coalesce(mesmo, false)); else perform public.dar_plano(quem, alvo, p, m); end if;
  if rev and cred > 0 then
    if exists (select 1 from public.clientes where id = quem and papel = 'dono') then perform public.mexer_creditos(quem, alvo, cred); else perform public.transferir_creditos(quem, alvo, cred); end if; end if; end $$;

-- o que o revendedor vê do extrato de um sub-revendedor: só o que passou entre os dois, sem o nome dos clientes dele
create or replace function public.extrato_entre(quem uuid, alvo uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('em', em, 'tipo', tipo, 'creditos', creditos, 'saldo', saldo) order by id desc), '[]'::jsonb)
  from (select * from public.extrato where conta = alvo and tipo in ('entrada', 'retirada') and cliente = quem order by id desc limit 100) x $$;

-- a lista do Painel, igual à de limites.sql, e mais o aviso de que esta pessoa pode ter sub-revendedores
create or replace function public.painel_de(quem uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  with eu as (select * from public.clientes where id = quem)
  select jsonb_build_object('eu', (select jsonb_build_object('papel', papel, 'revendedor', revendedor, 'creditos', creditos) from eu), 'regras', (select jsonb_object_agg(chave, valor) from public.regras where chave <> 'precos') || jsonb_build_object('sub_revenda', coalesce((select private.pode_sub(c) from public.clientes c where c.id = quem), false)),
    'clientes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'email', c.email, 'fone', c.fone, 'papel', c.papel, 'ativo', c.ativo, 'criado_em', c.criado_em, 'ultimo_acesso', u.last_sign_in_at, 'senha_criada', coalesce(u.encrypted_password, '') <> '',
        'link_ate', (select max(v.vence_em) from public.convites v where v.cliente = c.id and v.usado_em is null and v.vence_em > now()), 'revendedor', c.revendedor, 'de', case when (select papel from eu) = 'dono' then (select d.nome from public.clientes d where d.id = c.de) end,
        'plano', c.plano, 'vence_em', c.vence_em, 'creditos', c.creditos, 'teste_videos', c.teste_videos, 'cota', private.cota(c), 'clientes', (select count(*) from public.clientes k where k.de = c.id)) order by c.nome)
      from public.clientes c join auth.users u on u.id = c.id where c.papel <> 'dono' and ((select papel from eu) = 'dono' or c.de = quem)), '[]'::jsonb)) $$;

revoke all on function private.pode_sub(public.clientes), private.pode_revender(public.clientes) from public, anon, authenticated;
revoke all on function public.marcar_revendedor(uuid, uuid, boolean), public.transferir_creditos(uuid, uuid, integer), public.abrir_conta(uuid, uuid, text, integer, boolean, integer, boolean), public.extrato_entre(uuid, uuid), public.pode_revender(uuid) from public, anon, authenticated;
grant execute on function public.marcar_revendedor(uuid, uuid, boolean), public.transferir_creditos(uuid, uuid, integer), public.abrir_conta(uuid, uuid, text, integer, boolean, integer, boolean), public.extrato_entre(uuid, uuid), public.pode_revender(uuid) to service_role;
