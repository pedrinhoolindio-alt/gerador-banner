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
  filmes:   'https://quasar-filmes.pedrinhoolindio.workers.dev',                                                       // endereço do intermediário (servidor-filmes), que lê o catálogo do Quasar Play. Vazio: mostra os exemplos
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
// Taça e logo por competição, da TheSportsDB (mesma fonte e mesma regra das fotos). A logo daqui só entra quando a ESPN não traz.
const TACAS=Object.fromEntries(Object.entries({'bra.1':['q0dwum1798257643','lywv7t1766787179'],'bra.2':['s6a14o1778446984','iiz0gf1778446845'],'bra.supercopa_do_brazil':['njtts41766658508','m2uv5q1795669528'],'bra.copa_do_brazil':['jv27c41776553182','h38dax1582151151'],'conmebol.libertadores':['oev42h1696615691','9shr931685425181'],'conmebol.sudamericana':['rt0th41696615897','9yynq01685425243'],'conmebol.recopa':['xzn8a51770217465','86om5c1754314543'],'bra.camp.paulista':['sqrjs41766572007','pcbk2y1766571900'],'bra.camp.carioca':['p60li21767221324','fzawrz1796336259'],'bra.camp.gaucho':['o20jcl1768490869','9v3mpn1756639595'],'bra.camp.mineiro':['k3tlaz1766566938','2h59wg1766566878'],'fifa.world':['mmyv4f1724782185','e7er5g1696521789'],'fifa.cwc':['j4j1kb1750014290','yesbil1731546197'],'uefa.champions':['31y13d1747884950','facv1u1742998896'],'eng.1':['9a6kw51689108793','gasy9d1737743125'],'esp.1':['vc2z6q1684416521','ja4it51687628717'],'ita.1':['83l94y1684416466','67q3q21679951383'],'uefa.europa':['czo8tz1747884321','mlsr7d1718774547'],'eng.fa':['a7r8r71777395539','vk7isd1598802862'],'eng.league_cup':['e7m3po1709025137','x1va771565372556'],'esp.copa_del_rey':['7cu9n51798263547','2ikh3a1671782958'],'ger.1':['0o56hs1684416407','teqh1b1679952008'],'por.1':['3v5npc1726462062','3tgdke1782689102'],'fra.1':['z3itnw1798264266','9f7z9d1742983155'],'ita.coppa_italia':['6pewpq1701383911','hrm1vo1692679408'],'ksa.1':['tkaj2z1747536256','w67i621701772123'],'usa.1':['k50lm81684415987','dqo6r91549878326'],'arg.1':['9sj4611777273081','rk9xhx1768238251']})
  .map(([k,[t,l]])=>[k,{taca:t&&`https://r2.thesportsdb.com/images/media/league/trophy/${t}.png`,logo:l&&`https://r2.thesportsdb.com/images/media/league/badge/${l}.png`}]));

// Grito de gol no fim do vídeo. Só ligar quando houver som com licença para uso comercial: gere as trilhas com ferramentas/sons.py --grito e guarde em sons/
self.GRITO_DE_GOL=false;
// Som no vídeo. Enquanto não houver som definitivo, com licença, o vídeo sai mudo e o botão de som nem aparece
self.SOM_NO_VIDEO=false;
// Jeitos de narração na prévia do vídeo: pasta das falas (jeito-jogo.mp3 e jeito-luta.mp3). Vazio esconde a escolha. O vídeo baixado continua mudo.
self.FALAS=null;
