# Mosaico dobrado do Início

- `mosaico.js` + `mosaico.css`: o desenho e o movimento, sem dependências. É o que entra no gerador.
- `index.html`: demonstração (estádio atrás, folha se abre, painel sai e abre a seção, Voltar).
- `img/`: cópias de `secoes/` do repositório e do estádio aceso.

## Como juntar ao gerador
```js
const m = QuasarMosaico(document.getElementById('mosaico'), {
  secoes: [{id,nome,nota,img,imgPe,pos,posPe,foco,focoPe}],   // nome aceita quebra de linha; foco = [x, y, altura] em frações da foto
  aoComecar(id){}, aoAbrir(id){}, aoVoltar(id){},             // aoAbrir chega quando o painel já cobre quase tudo (72% do caminho)
  titulo:(pe,W,H)=>({x,y,corpo}) });                          // onde o nome do painel para, já como título da seção
await m.prontas(); m.desdobrar();   // chegada depois do login
m.voltar();                          // botão Voltar e o voltar do celular
```
- Regras de foto: não espelhar lutador nem enterrada; a imagem do túnel é só do login.
- O painel aberto fica como fundo da seção. Se o gerador já tem o próprio fundo, esconda `#mosaico` depois de `aoAbrir` e mostre antes de `voltar()`.
- "7 banners prontos" em Futebol é `nota`: passar o número real do dia.
- Ligar o botão voltar do celular ao `history` para `m.voltar()`.
- `prefers-reduced-motion`: só um esmaecer. Setas do teclado e do controle da TV andam pelos painéis.
- Quadro parado para conferência: `?ver=nba&t=0.42` ou `?ver=folha&t=0.5`.
- Não testado em aparelho real, só no Chrome de computador em tamanho de celular.
