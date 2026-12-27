-- Quasar Studio: Fase 1 da integração com CRM + Mercado Pago + Sub-revenda.
-- Seguro para rodar em banco já existente (somente acrescenta / atualiza funções).
-- Rode depois de planos.sql, painel.sql, limites.sql e sub-revenda.sql.

-- 1) Teste grátis de 3 dias (mantendo 1 token de vídeo narrado) + preços oficiais (P1 29,90 / P2 49,90 / P3 69,90) + crédito de revenda a R$ 10,00
insert into public.regras (chave, valor) values
  ('teste_dias', '3'),
  ('teste_narrados', '1'),
  ('precos', '{"imagem":{"1":29.90,"3":81.00,"6":153.00,"12":288.00},"video":{"1":49.90,"3":134.70,"6":254.40,"12":479.00},"narracao":{"1":69.90,"3":188.70,"6":356.40,"12":671.00}}'),
  ('preco_credito_centavos', '1000'),
  ('pacotes_creditos', '[{"creditos":5,"centavos":5000},{"creditos":10,"centavos":10000},{"creditos":20,"centavos":20000},{"creditos":50,"centavos":50000}]')
on conflict (chave) do update
  set valor = excluded.valor;

-- 2) Validação de e-mail por código OTP de 6 dígitos antes de liberar o teste grátis pelo CRM
create table if not exists public.verificacoes_email (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  email_norm text not null,
  fone text not null,
  codigo_hash text not null,
  tentativas smallint not null default 0,
  expira_em timestamptz not null,
  usado_em timestamptz,
  criado_em timestamptz not null default now()
);
create index if not exists verificacoes_email_lookup on public.verificacoes_email (email_norm, fone, criado_em desc);
alter table public.verificacoes_email enable row level security;
revoke all on public.verificacoes_email from anon, authenticated;
grant select, insert, update, delete on public.verificacoes_email to service_role;

-- 3) A transferência de créditos entre revendedor e sub-revendedor está em sub-revenda.sql, que precisa rodar antes deste arquivo

-- 4) Consulta unificada para o CRM (busca por e-mail ou telefone normalizado)
create or replace function public.buscar_cliente_crm(e text default null, f text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  en text := case when coalesce(trim(e), '') <> '' then private.correio(e) else null end;
  fn text := case when coalesce(trim(f), '') <> '' then private.fone(f) else null end;
  c public.clientes;
  u_acesso timestamptz;
  u_senha boolean;
  u_link timestamptz;
  dono_nome text;
begin
  if en is null and fn is null then
    return jsonb_build_object('encontrado', false, 'ja_testou', false);
  end if;

  select * into c
  from public.clientes
  where papel <> 'dono'
    and (
      (en is not null and private.correio(email) = en)
      or (fn is not null and private.fone(fone) = fn)
    )
  order by (en is not null and private.correio(email) = en) desc, criado_em desc
  limit 1;

  if not found then
    return jsonb_build_object(
      'encontrado', false,
      'ja_testou', public.ja_testou(coalesce(e, ''), coalesce(f, ''))
    );
  end if;

  select last_sign_in_at, coalesce(encrypted_password, '') <> ''
  into u_acesso, u_senha
  from auth.users
  where id = c.id;

  select max(v.vence_em) into u_link
  from public.convites v
  where v.cliente = c.id and v.usado_em is null and v.vence_em > now();

  if c.de is not null then
    select nome into dono_nome from public.clientes where id = c.de;
  end if;

  return jsonb_build_object(
    'encontrado', true,
    'ja_testou', true,
    'cliente', jsonb_build_object(
      'id', c.id,
      'nome', c.nome,
      'email', c.email,
      'fone', c.fone,
      'ativo', c.ativo,
      'revendedor', c.revendedor,
      'eh_direto', c.de is null,
      'revendedor_pai', dono_nome,
      'plano', c.plano,
      'vence_em', c.vence_em,
      'creditos', c.creditos,
      'teste_videos', c.teste_videos,
      'senha_criada', coalesce(u_senha, false),
      'ultimo_acesso', u_acesso,
      'link_ate', u_link,
      'situacao', case
        when not c.ativo then 'bloqueado'
        when c.vence_em is not null and c.vence_em <= now() then 'vencido'
        when c.plano = 'teste' then 'teste'
        else 'ativo'
      end
    )
  );
end;
$$;

-- 5) Lista clientes DIRETOS (de is null) elegíveis para disparos automáticos de vencimento/recuperação no CRM
-- Clientes de revendedores ficam de fora porque cada revendedor cobra da sua própria forma.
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
    'revendedor', c.revendedor,
    'vence_em', c.vence_em,
    'teste_videos', c.teste_videos,
    'dias_restantes', ceil(extract(epoch from (c.vence_em - now())) / 86400.0)::integer
  ) order by c.vence_em asc), '[]'::jsonb)
  from public.clientes c
  where c.papel <> 'dono'
    and c.de is null
    and c.ativo
    and c.vence_em is not null
    and c.vence_em >= now() - interval '14 days'
    and c.vence_em <= now() + interval '3 days';
$$;

revoke all on function public.buscar_cliente_crm(text, text), public.clientes_para_aviso() from public, anon, authenticated;
grant execute on function public.buscar_cliente_crm(text, text), public.clientes_para_aviso() to service_role;
