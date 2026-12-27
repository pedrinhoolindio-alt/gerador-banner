-- Narração para os clientes: o dono grava no login dele a fala de cada jogo e o final com o nome de cada empresa; o cliente só ouve o que já está gravado.
create table if not exists public.narracoes_jogos (
  jogo text not null, voz text not null, chave text not null references public.narracoes(chave) on delete cascade,
  texto text not null, campos jsonb not null default '{}', gravada_em timestamptz not null default now(), primary key (jogo, voz)
);
create table if not exists public.narracoes_empresas (
  cliente uuid primary key references public.clientes(id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 40), fala text check (char_length(fala) <= 40), pedida_em timestamptz not null default now()
);
alter table public.narracoes_jogos enable row level security; alter table public.narracoes_empresas enable row level security;   -- sem regra nenhuma: só o servidor lê e grava
revoke all on public.narracoes_jogos, public.narracoes_empresas from anon, authenticated;
grant select, insert, update, delete on public.narracoes_jogos, public.narracoes_empresas to service_role;
