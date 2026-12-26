// Filmes e séries pelo catálogo TMDB. O site fala só com o nosso intermediário (servidor-filmes), que guarda a chave.
// Enquanto SITES.filmes estiver vazio, a seção mostra os títulos de exemplo.
const Catalogo=(()=>{
  const GENEROS=[['acao','Ação'],['comedia','Comédia'],['drama','Drama'],['terror','Terror'],['suspense','Suspense'],['ficcao','Ficção científica'],['aventura','Aventura'],['animacao','Animação'],['familia','Família'],['romance','Romance'],['crime','Crime'],['documentario','Documentário']];
  const NOME={28:'Ação',12:'Aventura',16:'Animação',35:'Comédia',80:'Crime',99:'Documentário',18:'Drama',10751:'Família',14:'Fantasia',36:'História',27:'Terror',10402:'Música',9648:'Mistério',10749:'Romance',878:'Ficção científica',10770:'Filme para TV',53:'Suspense',10752:'Guerra',37:'Faroeste',10759:'Ação e aventura',10762:'Infantil',10763:'Notícias',10764:'Reality',10765:'Ficção e fantasia',10766:'Novela',10767:'Entrevista',10768:'Guerra e política'};
  const AVISO='This product uses the TMDB API but is not endorsed or certified by TMDB.'; // frase exigida pelo TMDB, sem mudar
  const imagem=(p,t)=>p?`${SITES.imagensFilmes}${t}${p}`:null, vistos=new Map();
  const cat={itens:[],estado:'',filtro:'Em alta',busca:''}; let vez=0;
  const ligado=()=>!!SITES.filmes;
  async function pegar(rota){ if(vistos.has(rota)) return vistos.get(rota); const r=await fetch(SITES.filmes.replace(/\/?$/,'/')+rota); if(!r.ok) throw new Error(r.status); const j=(await r.json()).itens; vistos.set(rota,j); if(vistos.size>60) vistos.delete(vistos.keys().next().value); return j; }
  const nota=(n,v)=>n&&v>=10?n.toFixed(1).replace('.',','):'';
  function item(r){ const serie=r.tipo==='serie', gen=(r.generos||[]).map(g=>NOME[g]).filter(Boolean), f={id:r.id,tmdb:true,titulo:r.titulo,tipo:serie?'Série':'Filme',genero:gen[0]||'',ano:(r.data||'').slice(0,4),dur:'',sinopse:r.sinopse||'',nota:nota(r.nota,r.votos),cartaz:imagem(r.cartaz,'w780'),cartazMini:imagem(r.cartaz,'w185'),fundo:imagem(r.fundo,'w1280'),limpo:null};
    const it={id:`f_${r.tipo}_${r.id}`,v:0,tipo:'filme',f,nome:f.titulo,comp:f.tipo,sin:f.sinopse,d:{f,nomes:NOME_PADRAO,cor:null,modelo:f.fundo?'arte':'cartaz'}};
    Object.defineProperties(it,{resumo:{get:()=>[f.genero,f.ano,f.nota&&'nota '+f.nota].filter(Boolean).join(', ')},dados:{get:()=>[['Ano',f.ano],['Gênero',f.genero],[serie?'Temporadas':'Duração',serie?f.dur.replace(/ temporadas?/,''):f.dur],['Nota no TMDB',f.nota]].filter(x=>x[1])}});
    // duração, temporadas e a arte sem letras só vêm na consulta de um título: buscamos quando ele é aberto
    let feito=null; it.completar=()=>feito||(feito=pegar(`titulo/${r.tipo}/${r.id}`).then(x=>{ const m=x.minutos, h=m/60|0; f.dur=serie?(x.temporadas?`${x.temporadas} ${x.temporadas===1?'temporada':'temporadas'}`:''):m?(h?`${h}h${String(m%60).padStart(2,'0')}`:`${m} min`):''; f.limpo=imagem(x.cartazLimpo,'original'); if(x.fundoLimpo) f.fundo=imagem(x.fundoLimpo,'w1280'); if(!f.sinopse) it.sin=f.sinopse=x.sinopse||''; it.v++; return true; }).catch(()=>{ feito=null; return false; }));
    return it; }
  async function buscar(filtro,busca,avisar){ const v=++vez; Object.assign(cat,{filtro:busca?null:filtro,busca:busca||'',itens:[],estado:'buscando'}); avisar(); const g=GENEROS.find(x=>x[1]===filtro), rota=busca?'busca?q='+encodeURIComponent(busca):filtro==='Lançamentos'?'lancamentos':g?'genero/'+g[0]:'alta';
    try{ const l=await pegar(rota); if(v!==vez) return; cat.itens=l.map(item); cat.estado=l.length?'pronto':'vazio'; }catch(e){ if(v!==vez) return; cat.estado='erro'; } avisar(); }
  const texto=()=>({buscando:'Buscando os títulos',erro:'Não consegui abrir o catálogo agora. Toque de novo em uma opção.',vazio:cat.busca?`Nada encontrado para “${cat.busca}”.`:'Nada por aqui agora. Tente outra opção.'}[cat.estado]||(cat.busca?`Resultado para “${cat.busca}”. Toque em um título e o banner sai pronto.`:'Toque em um título e o banner sai pronto.'));
  return {ligado,cat,buscar,texto,AVISO,filtros:()=>['Em alta','Lançamentos',...GENEROS.map(g=>g[1])]};
})();
