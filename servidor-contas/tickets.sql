-- Quasar Studio: Suporte interno por Tickets de Atendimento dentro do aplicativo.
-- Clientes e revendedores abrem e acompanham os próprios tickets com número de protocolo;
-- Pedro (dono) enxerga e responde todos os tickets na aba Tickets do Painel Admin.
-- Rode depois de planos.sql, painel.sql e revenda-segura.sql.

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  cliente uuid not null references public.clientes(id) on delete cascade,
  revendedor uuid references public.clientes(id),
  categoria text not null check (categoria in ('duvida','tecnico','video','plano','revenda','outro')),
  assunto text not null check (length(trim(assunto)) between 3 and 120),
  status text not null default 'aberto' check (status in ('aberto','em_atendimento','aguardando_cliente','resolvido')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  resolvido_em timestamptz
);

create index if not exists tickets_cliente_idx on public.tickets(cliente, atualizado_em desc);
create index if not exists tickets_status_idx on public.tickets(status, atualizado_em desc);

create table if not exists public.ticket_mensagens (
  id bigint generated always as identity primary key,
  ticket uuid not null references public.tickets(id) on delete cascade,
  autor uuid not null references public.clientes(id),
  papel_autor text not null check (papel_autor in ('cliente','dono')),
  mensagem text not null check (length(trim(mensagem)) between 1 and 2000),
  criado_em timestamptz not null default now()
);

create index if not exists ticket_mensagens_ticket_idx on public.ticket_mensagens(ticket, id asc);

alter table public.tickets enable row level security;
alter table public.ticket_mensagens enable row level security;
revoke all on table public.tickets, public.ticket_mensagens from public, anon, authenticated;

-- 1) Abrir novo ticket (qualquer cliente/revendedor ativo; máximo de 5 tickets em aberto simultâneos)
create or replace function public.abrir_ticket(quem uuid, cat text, ass text, msg text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  c public.clientes;
  t public.tickets;
  abertos integer;
  a_limpo text := left(trim(coalesce(ass, '')), 120);
  m_limpa text := left(trim(coalesce(msg, '')), 2000);
begin
  if cat is null or cat not in ('duvida','tecnico','video','plano','revenda','outro') then
    raise exception 'pedido' using errcode = 'P0001';
  end if;
  if length(a_limpo) < 3 or length(m_limpa) < 1 then
    raise exception 'pedido' using errcode = 'P0001';
  end if;

  select * into c from public.clientes where id = quem;
  if not found or not c.ativo then raise exception 'proibido' using errcode = 'P0001'; end if;

  if c.papel <> 'dono' then
    select count(*) into abertos from public.tickets where cliente = quem and status <> 'resolvido';
    if abertos >= 5 then raise exception 'limite_tickets' using errcode = 'P0001'; end if;
  end if;

  insert into public.tickets (cliente, revendedor, categoria, assunto, status)
  values (quem, c.de, cat, a_limpo, 'aberto')
  returning * into t;

  insert into public.ticket_mensagens (ticket, autor, papel_autor, mensagem)
  values (t.id, quem, case when c.papel = 'dono' then 'dono' else 'cliente' end, m_limpa);

  return jsonb_build_object(
    'id', t.id,
    'numero', t.numero,
    'protocolo', 'QS-' || t.numero,
    'categoria', t.categoria,
    'assunto', t.assunto,
    'status', t.status,
    'criado_em', t.criado_em
  );
end $$;

-- 2) Listar tickets (dono vê todos; cliente/revendedor vê apenas os próprios)
create or replace function public.listar_tickets(quem uuid, filtro_status text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  eu public.clientes;
begin
  select * into eu from public.clientes where id = quem;
  if not found or not eu.ativo then raise exception 'proibido' using errcode = 'P0001'; end if;
  if filtro_status is not null and filtro_status <> '' and filtro_status not in ('aberto','em_atendimento','aguardando_cliente','resolvido') then
    raise exception 'pedido' using errcode = 'P0001';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', t.id,
      'numero', t.numero,
      'protocolo', 'QS-' || t.numero,
      'categoria', t.categoria,
      'assunto', t.assunto,
      'status', t.status,
      'criado_em', t.criado_em,
      'atualizado_em', t.atualizado_em,
      'resolvido_em', t.resolvido_em,
      'cliente_id', t.cliente,
      'cliente_nome', c.nome,
      'cliente_email', c.email,
      'cliente_plano', c.plano,
      'cliente_revendedor', c.revendedor and c.de is null,
      'revendedor_nome', r.nome,
      'total_mensagens', (select count(*) from public.ticket_mensagens m where m.ticket = t.id),
      'ultima_mensagem', (select m.mensagem from public.ticket_mensagens m where m.ticket = t.id order by m.id desc limit 1),
      'ultimo_autor', (select m.papel_autor from public.ticket_mensagens m where m.ticket = t.id order by m.id desc limit 1)
    ) order by (t.status = 'resolvido') asc, t.atualizado_em desc)
    from public.tickets t
    join public.clientes c on c.id = t.cliente
    left join public.clientes r on r.id = t.revendedor
    where (eu.papel = 'dono' or t.cliente = quem)
      and (coalesce(filtro_status, '') = '' or t.status = filtro_status)
  ), '[]'::jsonb);
end $$;

-- 3) Ver ticket + mensagens (dono vê qualquer ticket; cliente/revendedor vê apenas o próprio)
create or replace function public.ver_ticket(quem uuid, tid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  eu public.clientes;
  t public.tickets;
  c public.clientes;
  rev_nome text;
begin
  select * into eu from public.clientes where id = quem;
  if not found or not eu.ativo then raise exception 'proibido' using errcode = 'P0001'; end if;
  select * into t from public.tickets where id = tid;
  if not found or (eu.papel <> 'dono' and t.cliente <> quem) then raise exception 'nao_achei' using errcode = 'P0001'; end if;
  select * into c from public.clientes where id = t.cliente;
  if t.revendedor is not null then select nome into rev_nome from public.clientes where id = t.revendedor; end if;

  return jsonb_build_object(
    'ticket', jsonb_build_object(
      'id', t.id,
      'numero', t.numero,
      'protocolo', 'QS-' || t.numero,
      'categoria', t.categoria,
      'assunto', t.assunto,
      'status', t.status,
      'criado_em', t.criado_em,
      'atualizado_em', t.atualizado_em,
      'resolvido_em', t.resolvido_em,
      'cliente_id', t.cliente,
      'cliente_nome', c.nome,
      'cliente_email', c.email,
      'cliente_plano', c.plano,
      'revendedor_nome', rev_nome
    ),
    'mensagens', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'papel', m.papel_autor,
        'autor_nome', a.nome,
        'mensagem', m.mensagem,
        'criado_em', m.criado_em
      ) order by m.id asc)
      from public.ticket_mensagens m
      join public.clientes a on a.id = m.autor
      where m.ticket = t.id
    ), '[]'::jsonb)
  );
end $$;

-- 4) Responder a um ticket (atualiza status automaticamente conforme quem responde)
create or replace function public.responder_ticket(quem uuid, tid uuid, msg text, novo_status text default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  eu public.clientes;
  t public.tickets;
  m_limpa text := left(trim(coalesce(msg, '')), 2000);
  prox_status text;
begin
  if length(m_limpa) < 1 then raise exception 'pedido' using errcode = 'P0001'; end if;
  select * into eu from public.clientes where id = quem;
  if not found or not eu.ativo then raise exception 'proibido' using errcode = 'P0001'; end if;
  select * into t from public.tickets where id = tid for update;
  if not found or (eu.papel <> 'dono' and t.cliente <> quem) then raise exception 'nao_achei' using errcode = 'P0001'; end if;

  if eu.papel = 'dono' then
    if novo_status is not null and novo_status not in ('aberto','em_atendimento','aguardando_cliente','resolvido') then
      raise exception 'pedido' using errcode = 'P0001';
    end if;
    prox_status := coalesce(novo_status, 'aguardando_cliente');
  else
    prox_status := 'aberto';
  end if;

  insert into public.ticket_mensagens (ticket, autor, papel_autor, mensagem)
  values (t.id, quem, case when eu.papel = 'dono' then 'dono' else 'cliente' end, m_limpa);

  update public.tickets
  set status = prox_status,
      atualizado_em = now(),
      resolvido_em = case when prox_status = 'resolvido' then coalesce(resolvido_em, now()) else null end
  where id = t.id;

  return jsonb_build_object('ok', true, 'id', t.id, 'protocolo', 'QS-' || t.numero, 'status', prox_status);
end $$;

-- 5) Alterar status do ticket (dono muda para qualquer status; cliente pode marcar o próprio como resolvido)
create or replace function public.mudar_status_ticket(quem uuid, tid uuid, novo_status text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  eu public.clientes;
  t public.tickets;
begin
  if novo_status is null or novo_status not in ('aberto','em_atendimento','aguardando_cliente','resolvido') then
    raise exception 'pedido' using errcode = 'P0001';
  end if;
  select * into eu from public.clientes where id = quem;
  if not found or not eu.ativo then raise exception 'proibido' using errcode = 'P0001'; end if;
  select * into t from public.tickets where id = tid for update;
  if not found or (eu.papel <> 'dono' and t.cliente <> quem) then raise exception 'nao_achei' using errcode = 'P0001'; end if;
  if eu.papel <> 'dono' and novo_status not in ('resolvido','aberto') then
    raise exception 'proibido' using errcode = 'P0001';
  end if;

  update public.tickets
  set status = novo_status,
      atualizado_em = now(),
      resolvido_em = case when novo_status = 'resolvido' then coalesce(resolvido_em, now()) else null end
  where id = t.id;

  return jsonb_build_object('ok', true, 'id', t.id, 'protocolo', 'QS-' || t.numero, 'status', novo_status);
end $$;

revoke all on function
  public.abrir_ticket(uuid, text, text, text),
  public.listar_tickets(uuid, text),
  public.ver_ticket(uuid, uuid),
  public.responder_ticket(uuid, uuid, text, text),
  public.mudar_status_ticket(uuid, uuid, text)
from public, anon, authenticated;

grant execute on function
  public.abrir_ticket(uuid, text, text, text),
  public.listar_tickets(uuid, text),
  public.ver_ticket(uuid, uuid),
  public.responder_ticket(uuid, uuid, text, text),
  public.mudar_status_ticket(uuid, uuid, text)
to service_role;
