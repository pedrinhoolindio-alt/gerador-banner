// TODOS os sites que o gerador usa ficam aqui. Para trocar uma fonte, mude só este arquivo.
// A lista comentada (preço, limite e direitos) está em fontes.md
const SITES = {
  jogos:    'https://site.api.espn.com/apis/site/v2/sports/soccer/',   // jogos, escudos, artilheiros
  noticias: 'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/news?lang=pt&region=br&limit=15',
  recortes: 'https://www.thesportsdb.com/api/v1/json/123/',            // fotos sem fundo ("123" é a chave grátis)
  recortesPorMinuto: 27,                                              // o plano grátis aceita 30
  ponte:    'https://wsrv.nl/?output=png&url=',                       // só quando a imagem não abre direto
  estadio:  'https://images.unsplash.com/photo-1489944440615-453fc2b6a9a9?w=1900&q=80&fm=jpg', // foto de Mario Klassen
  fundosExtras: [],                                                   // pack de fundos: { nome:'Gramado', url:'fundos/gramado.jpg' }
  // efeitos: imagens do Pedro, cinza sobre preto. noLugar troca um efeito desenhado; topo prende em cima; claro puxa para o branco
  efeitos: [{nome:'Fumaça',url:'efeitos/fumaca.webp',claro:.1,forca:.25},{nome:'Faíscas',url:'efeitos/faiscas.webp',claro:.35},{nome:'Poeira',url:'efeitos/poeira.webp',claro:.2,forca:.8},{nome:'Papel picado',url:'efeitos/papel-picado.webp',claro:.45},{nome:'Refletores',url:'efeitos/refletores.webp',noLugar:'Reflexo de luz',topo:true,claro:.4},{nome:'Raios',url:'efeitos/raios.webp',claro:.5}],
  recorteIA:{ biblioteca:'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1', modelo:'Xenova/modnet' },
};
// Campeonatos acompanhados, na ordem em que aparecem
const CAMPEONATOS = [['bra.1','Brasileirão Série A'],['bra.supercopa_do_brazil','Supercopa Rei'],['bra.copa_do_brazil','Copa do Brasil'],['conmebol.libertadores','Libertadores'],['conmebol.sudamericana','Sul-Americana'],['conmebol.recopa','Recopa'],['bra.2','Brasileirão Série B'],['bra.camp.paulista','Paulistão'],['bra.camp.carioca','Carioca'],['bra.camp.gaucho','Gauchão'],['bra.camp.mineiro','Mineiro'],['bra.copa_do_nordeste','Copa do Nordeste'],
  ['fifa.world','Copa do Mundo'],['fifa.cwc','Mundial de Clubes'],['fifa.friendly','Amistosos'],['uefa.champions','Champions League'],['eng.1','Premier League'],['esp.1','La Liga'],['ita.1','Serie A Italiana'],['ger.1','Bundesliga'],['fra.1','Ligue 1'],['por.1','Liga Portugal'],['uefa.europa','Europa League'],['eng.fa','FA Cup'],['eng.league_cup','Copa da Liga Inglesa'],['esp.copa_del_rey','Copa do Rei'],['ita.coppa_italia','Copa da Itália'],['arg.1','Argentino'],['ksa.1','Saudi Pro League'],['usa.1','MLS']];
// Nome de busca quando o apelido traz outra pessoa
const NOMES_DE_BUSCA = { 'pedro|flamengo':'Pedro Guilherme' };
