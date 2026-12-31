# Quasar Studio

Gerador de banners de jogos. Abre com os jogos do dia e o banner de cada um já pronto, em Story, Feed e Quadrado. O banner é montado em camadas, com foto real dos destaques, escudos, data e horário.

| Arquivo | Para que serve |
|---|---|
| `index.html`, `tela.css` e `tela.js` | A tela: seções, fila de capas, deslize e movimento |
| `painel.js` | Personalizar e baixar |
| `marca.js` | Minha marca, Meus banners, montar confronto e arrastar a logo |
| `itens.js` | A lista do dia, as fotos e as escolhas de cada banner |
| `desenho.js` e `desenhista.js` | Desenho dos banners fora da tela principal, para nada travar |
| `config.js` | Nome, sites usados, campeonatos, fundos e efeitos |
| `banner.js` | Modelo Confronto, encaixe dos jogadores e lugar da logo |
| `modelo-classico.js` e `modelo-duelo.js` | Modelos Clássico e Duelo de escudos |
| `modelo-lista.js` e `modelo-neon.js` | Os dois estilos do Jogos do dia |
| `modelo-filme.js` e `filmes.js` | Modelo de filme e série, com títulos inventados de exemplo |
| `energia.js` e `efeitos.js` | Corte de energia e os outros efeitos |
| `estilos-nome.js`, `estilo-texto.js` e `letras/` | Estilos dos textos e as letras de licença aberta |
| `fontes.js` e `fotos.js` | Busca jogos, destaques, fotos, escudos e notícias |
| `recorte.js` | Tira o fundo da foto enviada |
| `secoes/`, `fundos/` e `efeitos/` | Imagens |

A pasta `worker` é da versão antiga, que gerava o banner por IA. A página nova não usa.

| `lyric-studio.js` e `lyric-studio.css` | Lyric Studio: importação de áudio, transcrição local com Whisper, sincronização por frase/palavra, preview e exportação de projeto/legenda/MP4. |
| `lyric-renderer.js` | Renderizador cinematográfico H.264 + AAC com WebCodecs e montagem MP4 pelo `Mp4.montar`, usando fundos de imagem/vídeo e formatos 16:9, 9:16 e 1:1. |
