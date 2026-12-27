-- O administrativo do Painel, só do dono: pagamentos recebidos, nota da pesquisa e os números do mês. Só acrescenta. Rode depois de planos.sql e de servidor-voz/narracoes.sql.
-- pagamento confirmado no Mercado Pago. O número dele só entra uma vez; valor é o que o cliente pagou, antes da taxa
create table if not exists public.pagamentos (
  id text primary key, origem text not null check (origem in ('venda','renovacao','mudanca','credito')), cliente uuid references public.clientes(id) on delete set null,
  plano text check (plano in ('imagem','video','narracao')), meses integer, creditos integer, centavos integer not null check (centavos > 0), pago_em timestamptz not null, devolvido_em timestamptz, criado_em timestamptz not null default now()
);
create index if not exists pagamentos_quando on public.pagamentos(pago_em); create index if not exists pagamentos_cliente on public.pagamentos(cliente);
-- pesquisa de satisfação: uma nota por atendimento; o motivo pode chegar depois
create table if not exists public.notas (
  atendimento text primary key, nota smallint not null check (nota between 0 and 10), motivo text check (char_length(motivo) <= 1000), fone text, cliente uuid references public.clientes(id) on delete set null, em timestamptz not null default now()
);
create index if not exists notas_quando on public.notas(em); create index if not exists notas_cliente on public.notas(cliente);
alter table public.pagamentos enable row level security; alter table public.notas enable row level security;
revoke all on public.pagamentos, public.notas from anon, authenticated; grant select, insert, update on public.pagamentos, public.notas to service_role;

-- tudo o que a aba Resumo mostra. mes: qualquer dia do mês pedido; o mês começa e termina na hora de Fortaleza
create or replace function public.resumo_do_dono(quem uuid, mes date default null) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare m date := date_trunc('month', coalesce(mes, (now() at time zone 'America/Fortaleza')::date))::date; ini timestamptz; fim timestamptz; begin
  if not exists (select 1 from public.clientes where id = quem and papel = 'dono' and ativo) then raise exception 'proibido' using errcode = 'P0001'; end if;
  ini := m::timestamp at time zone 'America/Fortaleza'; fim := (m + interval '1 month') at time zone 'America/Fortaleza';
  return jsonb_build_object('mes', m, 'agora', date_trunc('month', now() at time zone 'America/Fortaleza')::date,
    'clientes', (select jsonb_build_object('pagos', count(*) filter (where s = 'pago'), 'teste', count(*) filter (where s = 'teste'), 'vencidos', count(*) filter (where s = 'vencido'), 'bloqueados', count(*) filter (where s = 'bloqueado'),
        'imagem', count(*) filter (where s = 'pago' and plano = 'imagem'), 'video', count(*) filter (where s = 'pago' and plano = 'video'), 'narracao', count(*) filter (where s = 'pago' and plano = 'narracao'),
        'gratis_usado', count(*) filter (where s = 'teste' and teste_videos > 0))
      from (select plano, teste_videos, case when not ativo then 'bloqueado' when vence_em <= now() then 'vencido' when plano = 'teste' then 'teste' else 'pago' end s from public.clientes where papel <> 'dono' and not revendedor) x),
    'vencendo', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'plano', plano, 'vence_em', vence_em, 'revendedor', revendedor, 'de', dele) order by vence_em)
      from (select c.id, c.nome, c.plano, c.vence_em, c.revendedor, d.nome dele from public.clientes c left join public.clientes d on d.id = c.de where c.papel <> 'dono' and c.ativo and c.vence_em > now() and c.vence_em <= now() + interval '7 days' order by c.vence_em limit 12) x), '[]'::jsonb),
    'vendas', (select jsonb_build_object('centavos', coalesce(sum(centavos), 0), 'quantas', count(*), 'novas', count(*) filter (where origem = 'venda'), 'renovacoes', count(*) filter (where origem = 'renovacao'), 'mudancas', count(*) filter (where origem = 'mudanca'), 'creditos', count(*) filter (where origem = 'credito'))
      from public.pagamentos where devolvido_em is null and pago_em >= ini and pago_em < fim),
    'por_plano', coalesce((select jsonb_object_agg(k, jsonb_build_object('quantas', n, 'centavos', c)) from (select case when origem = 'credito' then 'creditos' else plano end k, count(*) n, sum(centavos) c from public.pagamentos where devolvido_em is null and pago_em >= ini and pago_em < fim group by 1) x where k is not null), '{}'::jsonb),
    'ja_vendeu', exists (select 1 from public.pagamentos),
    'liberados', coalesce((select jsonb_object_agg(plano, n) from (select plano, count(*) n from public.extrato where tipo in ('plano', 'uso', 'teste') and plano is not null and em >= ini and em < fim group by plano) x), '{}'::jsonb),
    'revenda', (select jsonb_build_object('quantos', count(*) filter (where c.revendedor), 'ativos', count(*) filter (where revendedor and private.vale(c)), 'saldo', coalesce(sum(creditos) filter (where revendedor), 0), 'clientes', count(*) filter (where c.de is not null)) from public.clientes c where papel <> 'dono')
      || (select jsonb_build_object('postos', coalesce(sum(creditos) filter (where tipo in ('entrada', 'retirada')), 0), 'usados', coalesce(-sum(creditos) filter (where tipo = 'uso'), 0)) from public.extrato where em >= ini and em < fim),
    'nps', (select jsonb_build_object('respostas', count(*), 'bons', count(*) filter (where nota >= 9), 'neutros', count(*) filter (where nota between 7 and 8), 'ruins', count(*) filter (where nota <= 6)) from public.notas where em >= ini and em < fim),
    'notas', coalesce((select jsonb_agg(jsonb_build_object('nota', nota, 'motivo', motivo, 'nome', nome, 'em', em) order by em desc) from (select n.nota, n.motivo, n.em, c.nome from public.notas n left join public.clientes c on c.id = n.cliente where n.em >= ini and n.em < fim order by n.em desc limit 8) x), '[]'::jsonb),
    'voz', (select jsonb_build_object('falas', count(*), 'creditos', coalesce(sum(creditos), 0)) from public.narracoes where estado = 'pronta' and pronta_em >= ini and pronta_em < fim)); end $$;
revoke all on function public.resumo_do_dono(uuid, date) from public, anon, authenticated; grant execute on function public.resumo_do_dono(uuid, date) to service_role;
