# Site fechado do Quasar Studio (Cloudflare, plano grátis)
- `index.js` entrega `/entrar/` a todos e o resto só a quem tem o cookie de acesso, conferido no servidor. O cookie nasce em `POST /sessao`, depois que o Supabase confirma o login e que o cadastro está ativo.
- `montar.mjs` junta em `publico/` só o que o site usa.
- Instalar: Actions, "Filmes: conferir ou instalar", opção `site`.
- Trocar de endereço: o site e o login usam o endereço em que estiverem. Falta incluir o endereço novo em dois lugares: `ORIGENS` em `servidor-filmes/wrangler.jsonc` e `SITES` na função `clientes` do Supabase.
