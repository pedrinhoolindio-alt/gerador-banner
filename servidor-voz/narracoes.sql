-- Narração feita na hora: cada fala gerada fica guardada, para a mesma fala nunca ser paga duas vezes. Só acrescenta; não mexe em nada que já existe.
create table if not exists public.narracoes (
  id uuid primary key default gen_random_uuid(),
  chave text not null unique,                       -- resumo de voz + texto + ajustes
  cliente uuid references public.clientes(id) on delete set null,
  voz text not null, texto text not null, letras int not null,
  estado text not null default 'fazendo' check (estado in ('fazendo','pronta','falhou')),
  creditos numeric, tempos jsonb, arquivo text, erro text,
  pedida_em timestamptz not null default now(), pronta_em timestamptz
);
create index if not exists narracoes_dia on public.narracoes (pedida_em);
alter table public.narracoes enable row level security;             -- sem regra nenhuma: só o servidor lê e grava
revoke all on public.narracoes from anon, authenticated;
grant select,insert,update on public.narracoes to service_role;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('narracoes','narracoes',false,3145728,array['audio/mpeg']) on conflict (id) do nothing;

-- Reserva a vez de gerar. Devolve a que já existe, ou uma nova, ou diz que o teto do dia acabou. Uma por vez, para dois cliques não gerarem duas.
create or replace function public.reservar_narracao(p_chave text, p_cliente uuid, p_voz text, p_texto text, p_teto int) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare n public.narracoes; feitas int; dia timestamptz := date_trunc('day', now() at time zone 'America/Fortaleza') at time zone 'America/Fortaleza';
begin
  perform pg_advisory_xact_lock(hashtext('narracoes'));
  select * into n from public.narracoes where chave=p_chave;
  if n.estado='pronta' then return jsonb_build_object('estado','pronta','arquivo',n.arquivo,'tempos',n.tempos,'creditos',n.creditos); end if;
  if n.estado='fazendo' and n.pedida_em>now()-interval '90 seconds' then return jsonb_build_object('estado','fazendo'); end if;
  if n.estado='falhou' and n.pedida_em>now()-interval '5 seconds' then return jsonb_build_object('estado','fazendo'); end if;
  select count(*) into feitas from public.narracoes where pedida_em>=dia and (estado<>'falhou' or creditos is not null) and chave<>p_chave;
  if feitas>=p_teto then return jsonb_build_object('estado','teto','feitas',feitas); end if;
  insert into public.narracoes(chave,cliente,voz,texto,letras) values (p_chave,p_cliente,p_voz,p_texto,length(p_texto))
    on conflict (chave) do update set estado='fazendo', erro=null, pedida_em=now(), cliente=excluded.cliente;
  return jsonb_build_object('estado','nova','feitas',feitas+1);
end $$;
revoke all on function public.reservar_narracao(text,uuid,text,text,int) from public, anon, authenticated;
grant execute on function public.reservar_narracao(text,uuid,text,text,int) to service_role;
