# Intermediário de filmes e séries

O site é público, então a chave do TMDB não pode ficar nele. Este pequeno servidor (Cloudflare Workers) guarda a chave como segredo e responde só o que o site precisa: em alta, lançamentos, gêneros, busca e um título.

- A chave é o segredo `TMDB_TOKEN` (o "token de leitura da API"). Nunca escreva a chave em arquivo do repositório.
- `ORIGENS` diz quais sites podem usar. `LIMITE` permite 60 consultas por minuto por pessoa.
- As respostas ficam guardadas de 1 a 24 horas, para gastar poucas consultas.
- **Ainda não foi instalado.** Depois de instalar, o endereço dele vai em `SITES.filmes`, no `config.js`. Vazio, o site mostra os títulos de exemplo.
- O TMDB exige o aviso e a logo oficial em Créditos. O aviso já está em `catalogo.js`; a logo entra em `img/tmdb.svg`, baixada da página oficial, sem mudanças.
- Uso em produto vendido precisa de licença comercial do TMDB.
