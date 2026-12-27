-- Limite por dia das gravações. Rode depois de narracoes.sql. Só troca o miolo de uma função e acrescenta outra; não mexe em dado nenhum.
-- A fala de um jogo e o final com o nome da empresa (até 60 letras) contam separados. O dia vira à meia-noite de Fortaleza.
create or replace function public.narracoes_de_hoje(p_curta boolean, p_menos text default '') returns int
language sql stable security invoker set search_path='' as $$
  select count(*)::int from public.narracoes where pedida_em>=date_trunc('day', now() at time zone 'America/Fortaleza') at time zone 'America/Fortaleza'
    and (estado<>'falhou' or creditos is not null) and (letras<=60)=p_curta and chave<>p_menos;
$$;
create or replace function public.reservar_narracao(p_chave text, p_cliente uuid, p_voz text, p_texto text, p_teto int) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare n public.narracoes; feitas int;
begin
  perform pg_advisory_xact_lock(hashtext('narracoes'));
  select * into n from public.narracoes where chave=p_chave;
  if n.estado='pronta' then return jsonb_build_object('estado','pronta','arquivo',n.arquivo,'tempos',n.tempos,'creditos',n.creditos); end if;
  if n.estado='fazendo' and n.pedida_em>now()-interval '200 seconds' then return jsonb_build_object('estado','fazendo'); end if; -- mais que o tempo máximo de um pedido, para dois nunca correrem juntos
  if n.estado='falhou' and n.pedida_em>now()-interval '5 seconds' then return jsonb_build_object('estado','fazendo'); end if;
  feitas := public.narracoes_de_hoje(length(p_texto)<=60, p_chave);
  if feitas>=p_teto then return jsonb_build_object('estado','teto','feitas',feitas); end if;
  insert into public.narracoes(chave,cliente,voz,texto,letras) values (p_chave,p_cliente,p_voz,p_texto,length(p_texto))
    on conflict (chave) do update set estado='fazendo', erro=null, pedida_em=now(), cliente=excluded.cliente;
  return jsonb_build_object('estado','nova','feitas',feitas+1);
end $$;
revoke all on function public.narracoes_de_hoje(boolean,text), public.reservar_narracao(text,uuid,text,text,int) from public, anon, authenticated;
grant execute on function public.narracoes_de_hoje(boolean,text), public.reservar_narracao(text,uuid,text,text,int) to service_role;
