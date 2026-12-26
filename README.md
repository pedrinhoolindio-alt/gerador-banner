# Gerador de Banner: Jogos do Dia

Abre com os jogos do dia e o banner de cada um já pronto, em Story, Feed e Quadrado. O banner é montado em camadas, com foto real dos destaques, escudos, data e horário.

Acesse: https://pedrinhoolindio-alt.github.io/gerador-banner/

| Arquivo | Para que serve |
|---|---|
| `config.js` | Sites usados, campeonatos, fundos e efeitos extras |
| `banner.js` | Desenho do banner, encaixe dos jogadores e fundos |
| `modelo-classico.js` | Modelo com fumaça e placa VS |
| `efeitos.js` | Efeitos na frente dos jogadores |
| `fundos/` e `efeitos/` | Imagens em cinza, pintadas com a cor de cada time |
| `estilos-nome.js` e `letras/` | Estilos dos nomes dos times e as letras de licença aberta |
| `modelo-lista.js` | Banner Jogos do dia: a lista por campeonato, sem jogadores |
| `fontes.js` | Busca jogos, destaques, fotos, escudos e notícias |
| `recorte.js` | Tira o fundo da foto enviada |
| `app.js` e `index.html` | A página |

A pasta `worker` é da versão antiga, que gerava o banner por IA. A página nova não usa.
