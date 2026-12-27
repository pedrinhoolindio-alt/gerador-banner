-- Escolha de Pedro em 27/12/2026: teste grátis de 3 dias e plano Imagem mensal a R$ 29,90. Rode depois de planos.sql.
-- Muda só as duas regras. Quem já está num teste tem a data gravada na própria conta e continua com os 7 dias.
-- Os pacotes de 3, 6 e 12 meses e os outros planos ficam como estão.
update public.regras set valor = '3' where chave = 'teste_dias';
update public.regras set valor = jsonb_set(valor, '{imagem,1}', '29.90') where chave = 'precos';
