// Filmes e séries pelo catálogo do Quasar Play. O site fala só com o nosso intermediário (servidor-filmes), que guarda o acesso da lista.
// Enquanto SITES.filmes estiver vazio, a seção mostra os títulos de exemplo.
const Catalogo=(()=>{
  const NOVAS=/lan[çc]amento|novidade|estreia|cinema|rec[eé]m|2026/i;
  const GENEROS=[['Ação',/a[çc][ãa]o/i],['Comédia',/com[eé]dia/i],['Drama',/drama/i],['Terror',/terror|horror/i],['Suspense',/suspense|mist[eé]rio/i],['Ficção científica',/fic[çc][ãa]o|sci.?fi/i],['Aventura',/aventura/i],['Animação',/anima[çc]|desenho/i],['Anime',/anime/i],['Família',/fam[ií]lia|infantil|kids/i],['Romance',/romance/i],['Crime',/crime|policial/i],['Guerra',/guerra/i],['Faroeste',/faroeste|western/i],['Novela',/novela/i],['Documentário',/document[aá]rio/i],['Nacional',/naciona(l|is)|brasileir/i]];
  const TOPO=30, sem=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(), vistos=new Map(), prontos=new Map(), base=()=>SITES.filmes.replace(/\/?$/,'/');
  const cat={itens:[],estado:'',filtro:'Novidades',busca:'',andando:false}; let vez=0, categorias=[];
  const ligado=()=>!!SITES.filmes;
  // imagem guardada no servidor da lista passa pelo intermediário; as outras vêm no tamanho certo pela ponte
  const imagem=(u,w)=>!u?null:u.startsWith('lista:')?base()+'imagem?c='+encodeURIComponent(u.slice(6)):`https://wsrv.nl/?output=jpg&q=88&we&w=${w}&url=${encodeURIComponent(u.replace(/^https?:\/\//,m=>m==='https://'?'ssl:':''))}`;
  function pegar(rota){ if(!vistos.has(rota)) vistos.set(rota,fetch(base()+rota).then(async r=>{ if(!r.ok){ try{ cat.por=(await r.json()).por||'erro '+r.status; }catch(e){ cat.por='erro '+r.status; } throw new Error(r.status); } return r.json(); }).then(j=>j.itens).catch(e=>{ vistos.delete(rota); throw e; })); return vistos.get(rota); }
  const virgula=n=>n?n.toFixed(1).replace('.',','):'', tempo=m=>m?(m>=60?`${m/60|0}h${String(m%60).padStart(2,'0')}`:`${m} min`):'';
  function item(r){ const id=`f_${r.tipo}_${r.id}`; if(prontos.has(id)) return prontos.get(id); const serie=r.tipo==='serie', f={id:r.id,real:true,titulo:r.titulo,tipo:serie?'Série':'Filme',genero:r.genero||'',ano:r.ano||'',dur:'',sinopse:'',nota:virgula(r.nota),cartaz:imagem(r.cartaz,780),cartazMini:imagem(r.cartaz,185),fundo:null,limpo:null};
    const it={id,v:0,tipo:'filme',f,nome:f.titulo,comp:f.tipo,sin:'',d:{f,nomes:NOME_PADRAO,cor:null,modelo:f.cartaz?'cartaz':'arte'}};
    Object.defineProperties(it,{resumo:{get:()=>[f.genero,f.ano,f.nota&&'nota '+f.nota].filter(Boolean).join(', ')},dados:{get:()=>[['Ano',f.ano],['Gênero',f.genero],[serie?'Temporadas':'Duração',serie?f.dur.replace(/ temporadas?/,''):f.dur],['Nota',f.nota]].filter(x=>x[1])}});
    // sinopse, duração e a arte larga só vêm na consulta de um título: buscamos quando ele é aberto
    let feito=null; it.completar=()=>feito||(feito=pegar(`titulo/${r.tipo}/${r.id}`).then(x=>{ f.dur=serie?(x.temporadas?`${x.temporadas} ${x.temporadas===1?'temporada':'temporadas'}`:''):tempo(x.minutos); it.sin=f.sinopse=x.sinopse||''; f.genero=x.genero||f.genero; f.ano=f.ano||x.ano; f.nota=virgula(x.nota)||f.nota; if(!f.cartaz){ f.cartaz=imagem(x.cartaz,780); f.cartazMini=imagem(x.cartaz,185); } f.fundo=imagem(x.fundo,1600); if(f.fundo&&!it.mexeu) it.d.modelo='arte'; it.v++; return true; }).catch(()=>{ feito=null; if(!it._tentou){ it._tentou=true; return dorme(2500).then(it.completar); } return false; }));
    prontos.set(id,it); return it; }
  // em Novidades, os títulos deste ano e do passado vêm antes, e filme e série se alternam
  const recente=r=>+r.ano>=new Date().getFullYear()-1?1:0;
  const juntar=(ls,n=TOPO,novas)=>{ const t=new Set(), l=ls.flat().sort((a,b)=>(novas?recente(b)-recente(a):0)||b.entrou-a.entrou).filter(r=>{ const k=r.tipo+sem(r.titulo); return !t.has(k)&&t.add(k); }), f=l.filter(r=>r.tipo!=='serie'), s=l.filter(r=>r.tipo==='serie'), o=[]; while((f.length||s.length)&&o.length<n){ o.push(...f.splice(0,2),...s.splice(0,1)); } return o.slice(0,n).map(item); };
  const abrir=c=>pegar(`categoria/${c.tipo}/${c.id}`), dos=re=>['filme','serie'].flatMap(t=>categorias.filter(c=>c.tipo===t&&re.test(c.nome)).slice(0,3));
  async function buscar(filtro,busca,avisar){ const v=++vez, valendo=()=>v===vez; Object.assign(cat,{filtro:busca?null:filtro,busca:busca||'',itens:[],estado:'buscando',andando:false}); avisar();
    try{ categorias=await pegar('categorias'); if(!valendo()) return;
      if(busca) return await procurar(busca,valendo,avisar);
      const g=GENEROS.find(x=>x[0]===filtro); const cs=g?dos(g[1]):['filme','serie'].flatMap(t=>{ const n=dos(NOVAS).filter(c=>c.tipo===t); return n.length?n:categorias.filter(c=>c.tipo===t).slice(0,2); });
      const ls=await Promise.allSettled(cs.map(abrir)); if(!valendo()) return; const ok=ls.filter(l=>l.status==='fulfilled').map(l=>l.value); if(cs.length&&!ok.length) throw new Error('lista'); cat.itens=juntar(ok,TOPO,!g); cat.estado=cat.itens.length?'pronto':'vazio';
    }catch(e){ if(!valendo()) return; cat.estado='erro'; } avisar(); }
  // a busca percorre as categorias, uma por vez e com pausa enquanto há um título aberto, e mostra o que já achou
  async function procurar(q,valendo,avisar){ const alvo=sem(q), fila=[...categorias], achados=[]; let falhas=0; cat.andando=true;
    const um=async()=>{ while(fila.length&&valendo()&&achados.length<60){ while(est.tela!=='fila'&&valendo()) await dorme(400); if(!valendo()) return; const c=fila.shift(); let l=[]; try{ l=await abrir(c); }catch(e){ falhas++; } if(!valendo()) return; const novos=l.filter(r=>sem(r.titulo).includes(alvo)); if(novos.length){ achados.push(...novos); const antes=cat.itens.length; cat.itens=juntar([achados],24); cat.estado='pronto'; if(cat.itens.length!==antes) avisar(); } } };
    await um(); if(!valendo()) return; cat.andando=false; if(!cat.itens.length) cat.estado=falhas&&falhas===categorias.length?'erro':'vazio'; avisar(); }
  const texto=()=>({buscando:'Buscando os títulos',erro:`Não consegui abrir o catálogo agora${cat.por?` (${cat.por})`:''}. Toque de novo em uma opção.`,vazio:cat.busca?`Nada encontrado para “${cat.busca}”.`:'Nada por aqui agora. Tente outra opção.'}[cat.estado]||(cat.busca?`Resultado para “${cat.busca}”. ${cat.andando?'Procurando mais.':'Toque em um título e o banner sai pronto.'}`:'Toque em um título e o banner sai pronto.'));
  return {ligado,cat,buscar,texto,filtros:()=>['Novidades',...GENEROS.filter(g=>!categorias.length||categorias.some(c=>g[1].test(c.nome))).map(g=>g[0])]};
})();
