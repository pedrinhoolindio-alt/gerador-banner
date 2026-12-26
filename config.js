// TODOS os sites que o gerador usa ficam aqui. Para trocar uma fonte, mude só este arquivo.
// A lista comentada (preço, limite e direitos) está em fontes.md
// Estilo dos nomes que já vem escolhido: 0 Do modelo, 1 Inclinada, 2 Faixas, 3 Metálica, 4 Gigante, 5 Desgastada, 6 Dourada
const NOME_PADRAO = 1;
const SITES = {
  jogos:    'https://site.api.espn.com/apis/site/v2/sports/soccer/',   // jogos, escudos, artilheiros
  noticias: 'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/news?lang=pt&region=br&limit=15',
  recortes: 'https://www.thesportsdb.com/api/v1/json/123/',            // fotos sem fundo ("123" é a chave grátis)
  retratos: 'https://a.espncdn.com/i/headshots/',                      // NBA e UFC: foto recortada
  corpo:    'https://r2.thesportsdb.com/images/media/player/render/',   // fotos de corpo inteiro (lista em fotos.js)
  recortesPorMinuto: 27,                                              // o plano grátis aceita 30
  filmes:   '',                                                       // endereço do intermediário (servidor-filmes), que lê o catálogo do Quasar Play. Vazio: mostra os exemplos
  ponte:    'https://wsrv.nl/?output=webp&q=92&url=',                // entrega recortes e escudos no mesmo tamanho, com um quarto do peso; se falhar, a imagem abre direto do site dela
  estadio:  'img/estadio.webp',   // foto de Mario Klassen, no Unsplash
  // fundos: imagens do Pedro, em cinza. forca (0 a 1) segura os mais carregados; sobe tira um pedaço do alto; luz abaixo de 1 clareia
  fundos: [{nome:'Rede do gol',url:'fundos/rede.webp',luz:.95},{nome:'Faixas',url:'fundos/faixas.webp'},{nome:'Pinceladas',url:'fundos/pinceladas.webp',forca:.85},{nome:'Concreto',url:'fundos/concreto.webp',luz:.95},{nome:'Estádio à noite',url:'fundos/estadio-noite.webp',luz:.68,sobe:.06},{nome:'Torcida',url:'fundos/torcida.webp',luz:.62,sobe:.24},{nome:'Túnel',url:'fundos/tunel.webp',luz:.8},{nome:'Gramado',url:'fundos/gramado.webp',luz:.66,sobe:.16},{nome:'Estádio do alto',url:'fundos/estadio-alto.webp',luz:.72,sobe:.17},{nome:'Estádio com gol',url:'fundos/estadio-gol.webp',luz:.62,sobe:.2},
    // em cores: a imagem mantém a cor dela; as cores dos times entram como luz. tinge: quanto as luzes azuis e vermelhas da imagem vão para o tom do time
    {nome:'Mosaico',url:'fundos/cor-mosaico.webp',cor:true,y:.05,tinge:.9,chaoY:.66,luz:'#9fc0ff'},{nome:'Gramado de perto',url:'fundos/cor-gramado.webp',cor:true,y:.0,tinge:.9,chaoY:.50,luz:'#ffe2ae'},{nome:'Fogos no estádio',url:'fundos/cor-fogos.webp',cor:true,y:.12,tinge:.7,chaoY:.9,luz:'#ffc88a'},{nome:'Chuva',url:'fundos/cor-chuva.webp',cor:true,y:.0,tinge:.9,chaoY:.53,reflexo:.8,luz:'#cfe2ff'},{nome:'Túnel em cores',url:'fundos/cor-tunel.webp',cor:true,y:.10,tinge:1,chaoY:.6,reflexo:1,luz:'#cfe0ff'},{nome:'Torcida em festa',url:'fundos/cor-torcida.webp',cor:true,base:.72,y:.6,tinge:.8,chaoY:.45,luz:'#ffd9c2'},{nome:'Pôr do sol',url:'fundos/cor-por-do-sol.webp',cor:true,y:.0,tinge:0,chaoY:.56,luz:'#ffb45e'},{nome:'Noite de decisão',url:'fundos/cor-noite.webp',cor:true,y:.10,tinge:.45,chaoY:.56,luz:'#ffe3a0'}],
  // efeitos: imagens do Pedro, cinza sobre preto. noLugar troca um efeito desenhado; topo prende em cima; claro puxa para o branco
  efeitos: [{nome:'Fumaça',url:'efeitos/fumaca.webp',claro:.1,forca:.25},{nome:'Faíscas',url:'efeitos/faiscas.webp',claro:.35},{nome:'Poeira',url:'efeitos/poeira.webp',claro:.2,forca:.8},{nome:'Papel picado',url:'efeitos/papel-picado.webp',claro:.45},{nome:'Refletores',url:'efeitos/refletores.webp',noLugar:'Reflexo de luz',topo:true,claro:.4},{nome:'Raios',url:'efeitos/raios.webp',claro:.5}],
  recorteIA:{ biblioteca:'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1', modelo:'Xenova/modnet' },
};
// Campeonatos acompanhados, na ordem em que aparecem
const CAMPEONATOS = [['bra.1','Brasileirão Série A'],['bra.supercopa_do_brazil','Supercopa Rei'],['bra.copa_do_brazil','Copa do Brasil'],['conmebol.libertadores','Libertadores'],['conmebol.sudamericana','Sul-Americana'],['conmebol.recopa','Recopa'],['bra.2','Brasileirão Série B'],['bra.camp.paulista','Paulistão'],['bra.camp.carioca','Carioca'],['bra.camp.gaucho','Gauchão'],['bra.camp.mineiro','Mineiro'],['bra.copa_do_nordeste','Copa do Nordeste'],
  ['fifa.world','Copa do Mundo'],['fifa.cwc','Mundial de Clubes'],['fifa.friendly','Amistosos'],['uefa.champions','Champions League'],['eng.1','Premier League'],['esp.1','La Liga'],['ita.1','Serie A Italiana'],['ger.1','Bundesliga'],['fra.1','Ligue 1'],['por.1','Liga Portugal'],['uefa.europa','Europa League'],['eng.fa','FA Cup'],['eng.league_cup','Copa da Liga Inglesa'],['esp.copa_del_rey','Copa do Rei'],['ita.coppa_italia','Copa da Itália'],['arg.1','Argentino'],['ksa.1','Saudi Pro League'],['usa.1','MLS']];
// Nome de busca quando o apelido traz outra pessoa
const NOMES_DE_BUSCA = { 'pedro|flamengo':'Pedro Guilherme' };
