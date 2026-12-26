# Intermediário de filmes e séries

Fica entre o site e o catálogo do Quasar Play. O acesso da lista mora em segredos e nunca vai para o navegador, para o código nem para o registro.

1. No repositório, em Settings > Secrets and variables > Actions, criar `LISTA_ENDERECO`, `LISTA_USUARIO` e `LISTA_SENHA`.
2. Em Actions, rodar "Filmes: conferir ou instalar" com a opção `conferir`: mostra só contagens e em que site as imagens estão.
3. Rodar de novo com `instalar`. O endereço que aparecer no fim vai em `SITES.filmes`, no `config.js`.

Imagem hospedada no TMDB só sai para quem entrou com o login de dono. O servidor pergunta ao Supabase quem é a pessoa (`ehDono`, em `index.js`); para qualquer outra, o campo vai vazio e o banner usa a arte sem capa.
