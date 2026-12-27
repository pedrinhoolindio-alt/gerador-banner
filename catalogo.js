// Filmes e séries pelo catálogo do Quasar Play. O site fala só com o nosso intermediário (servidor-filmes), que guarda o acesso da lista.
// Enquanto SITES.filmes estiver vazio, a seção mostra os títulos de exemplo.
const Catalogo=(()=>{
  const NOVAS=/lan[çc]amento|novidade|estreia|cinema|rec[eé]m|2026/i;
  const GENEROS=[['Ação',/(^|[^a-zà-ú])a[çc][ãa]o/i],['Comédia',/com[eé]dia/i],['Drama',/drama/i],['Terror',/terror|horror/i],['Suspense',/suspense|mist[eé]rio/i],['Ficção científica',/fic[çc][ãa]o|sci.?fi/i],['Aventura',/aventura/i],['Animação',/anima[çc]|desenho/i],['Anime',/anime/i],['Família',/fam[ií]lia|infantil|kids/i],['Romance',/romance/i],['Crime',/crime|policial/i],['Guerra',/guerra/i],['Faroeste',/faroeste|western/i],['Novela',/novela/i],['Documentário',/document[aá]rio/i],['Nacional',/naciona(l|is)|brasileir/i]];
  const TOPO=30, sem=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(), vistos=new Map(), prontos=new Map(), base=()=>SITES.filmes.replace(/\/?$/,'/');
  const cat={itens:[],estado:'',filtro:'Novidades',busca:'',andando:false}; let vez=0, categorias=[];
  const ligado=()=>!!SITES.filmes;
  // imagem guardada no servidor da lista passa pelo intermediário; as outras vêm no tamanho certo pela ponte
  // do TMDB, pedimos o arquivo no tamanho mais perto do que vai ser usado
  // capa pequena (na fila) e fundo da tela vêm direto do TMDB, que já tem esses tamanhos prontos; pela ponte só passam as grandes, do banner final
  const imagem=(u,w)=>!u?null:u.startsWith('tmdb:/')&&[300,342,1280].includes(w)?`https://image.tmdb.org/t/p/w${w}${u.slice(5)}`:tamanho(u.startsWith('tmdb:/')?`https://image.tmdb.org/t/p/original${u.slice(5)}`:u.replace(/^fora:/,''),w), tamanho=(u,w)=>u.startsWith('lista:')?base()+'imagem?c='+encodeURIComponent(u.slice(6)):`https://wsrv.nl/?output=${w>500?'webp':'jpg'}&q=88&we&w=${w}&url=${encodeURIComponent(u.replace(/^https?:\/\//,m=>m==='https://'?'ssl:':''))}`;
  // quem entrou com um login ativo manda o passe, e o servidor decide se as capas vêm. O que já veio fica guardado no aparelho, para a busca não baixar tudo de novo
  const A=window.QuasarAcesso, CAIXA='quasar-filmes'; let liberado=null;
  const ehLiberado=()=>liberado||(liberado=(async()=>{ if(!A||!A.temSessao()) return false; for(let i=0;i<150&&!window.quasarCliente;i++) await dorme(100); return !!window.quasarCliente&&window.quasarCliente.ativo!==false; })());
  const HORA=36e5, idade=rota=>rota.startsWith('titulo')?72*HORA:rota==='categorias'?12*HORA:24*HORA, ficha=(d,rota)=>new URL(`guardado-filmes/${d?'d':'p'}7/${rota}`,location.href).href;
  async function doAparelho(k,vale){ try{ const r=await (await caches.open(CAIXA)).match(k); const i=r?Date.now()-r.headers.get('x-quando'):1/0; return i<vale?Object.assign(await r.json(),{idade:i}):null; }catch(e){ return null; } }
  const noAparelho=async(k,j)=>{ try{ await (await caches.open(CAIXA)).put(k,new Response(JSON.stringify(j),{headers:{'x-quando':String(Date.now())}})); }catch(e){} };
  // no máximo três categorias por vez, para não cansar o servidor da lista. Abrir um título não espera a vez
  let abertas=0; const espera=[], vaga=async()=>{ if(abertas>=3) await new Promise(f=>espera.push(f)); else abertas++; }, soltar=()=>{ const f=espera.shift(); f?f():abertas--; };
  // lista de ontem aparece na hora, e a de hoje é buscada por trás, para a próxima abertura
  async function trazer(rota,fresco){ const d=await ehLiberado(), k=ficha(d,rota); let j=await doAparelho(k,fresco?72*HORA:idade(rota)); if(j&&fresco&&j.idade>3*HORA) setTimeout(()=>buscarNoServidor(rota,d,k).catch(()=>0),4000);
    if(!j) j=await buscarNoServidor(rota,d,k); if(j.capas) cat.capas=true; return j.itens; }
  async function buscarNoServidor(rota,d,k){ let j; { let h={}; if(d) try{ h={Authorization:'Bearer '+await A.passe()}; }catch(e){} const lista=rota.startsWith('categoria/'); if(lista) await vaga(); try{ const ir=()=>fetch(base()+rota+'?v=7',{headers:h}); let r; try{ r=await ir(); }catch(e){ await dorme(900); try{ r=await ir(); }catch(e){ cat.por='sem resposta'; throw e; } } if(!r.ok){ try{ cat.por=(await r.json()).por||'erro '+r.status; }catch(e){ cat.por='erro '+r.status; } throw new Error(r.status); } j=await r.json(); }finally{ if(lista) soltar(); } if(!d||j.capas) noAparelho(k,j); } return j; }
  function pegar(rota,fresco){ if(!vistos.has(rota)) vistos.set(rota,trazer(rota,fresco).catch(e=>{ vistos.delete(rota); throw e; })); return vistos.get(rota); }
  const virgula=n=>n?n.toFixed(1).replace('.',','):'', tempo=m=>m?(m>=60?`${m/60|0}h${String(m%60).padStart(2,'0')}`:`${m} min`):'';
  // o catálogo manda até 320 letras na lista e 900 ao abrir o título. Quando o texto vem cortado, ele termina na última frase completa, nunca no meio de uma palavra
  const textoInteiro=(t,teto)=>{ t=(t||'').replace(/\*\*|__/g,'').replace(/\s+/g,' ').trim(); if(t.length<teto-6||/[.!?"”)…]$/.test(t)) return t; const n=Math.max(...['. ','! ','? '].map(p=>t.lastIndexOf(p))); return n>teto*.3?t.slice(0,n+1):t.replace(/[ ,;:]+\S*$/,'')+'…'; };
  function item(r){ const id=`f_${r.tipo}_${r.id}`; if(prontos.has(id)) return prontos.get(id); const serie=r.tipo==='serie', f={id:r.id,real:true,titulo:r.titulo,tipo:serie?'Série':'Filme',genero:r.genero||'',ano:r.ano||'',dur:'',nota:virgula(r.nota),sinopse:textoInteiro(r.sinopse,320),cartaz:imagem(r.cartaz,1200),cartazMeio:imagem(r.cartaz,342),cartazMini:imagem(r.cartaz,342),fundo:imagem(r.fundo,1600),fundoMeio:imagem(r.fundo,1280),fundoMini:imagem(r.fundo,300),limpo:null};
    const it={id,v:0,tipo:'filme',f,nome:f.titulo,comp:f.tipo,sin:f.sinopse,d:{f,nomes:NOME_PADRAO,cor:null,modelo:f.cartaz?'cartaz':'arte'}};
    Object.defineProperties(it,{resumo:{get:()=>[f.genero,f.ano,f.nota&&'nota '+f.nota].filter(Boolean).join(', ')},dados:{get:()=>[['Ano',f.ano],['Gênero',f.genero],[serie?'Temporadas':'Duração',serie?f.dur.replace(/ temporadas?/,''):f.dur],['Nota',f.nota]].filter(x=>x[1])}});
    // sinopse, duração e a arte larga só vêm na consulta de um título: buscamos quando ele é aberto
    let feito=null; it.completar=()=>feito||(feito=pegar(`titulo/${r.tipo}/${r.id}`).then(x=>{ f.dur=serie?(x.temporadas?`${x.temporadas} ${x.temporadas===1?'temporada':'temporadas'}`:''):tempo(x.minutos); it.sin=f.sinopse=textoInteiro(x.sinopse,900)||f.sinopse; f.genero=x.genero||f.genero; f.ano=f.ano||x.ano; f.nota=virgula(x.nota)||f.nota; if(x.original) f.original=x.original; if(x.youtube) f.youtube=x.youtube; if(!f.cartaz&&x.cartaz){ f.cartaz=imagem(x.cartaz,1200); f.cartazMeio=f.cartazMini=imagem(x.cartaz,342); if(!it.mexeu) it.d.modelo='cartaz'; } f.fundo=imagem(x.fundo,1600)||f.fundo; f.fundoMeio=imagem(x.fundo,1280)||f.fundoMeio; f.fundoMini=imagem(x.fundo,300)||f.fundoMini; it.v++; return true; }).catch(()=>{ feito=null; if(!it._tentou){ it._tentou=true; return dorme(2500).then(it.completar); } return false; }));
    prontos.set(id,it); return it; }
  // fora da busca, vêm antes os títulos deste ano e do passado com nota boa e já firmada (nota quase 10 costuma ter poucos votos), e filme e série se alternam
  const recente=r=>+r.ano>=new Date().getFullYear()-1?(r.nota>=6.2&&r.nota<=8.9?2:1):0;
  const juntar=(ls,n=TOPO,novas)=>{ const t=new Set(), l=ls.flat().sort((a,b)=>(novas?recente(b)-recente(a):0)||b.entrou-a.entrou).filter(r=>{ const k=r.tipo+(sem(r.titulo).replace(/[^\p{L}\p{N}]+/gu,'')||r.titulo); return !t.has(k)&&t.add(k); }), f=l.filter(r=>r.tipo!=='serie'), s=l.filter(r=>r.tipo==='serie'), o=[]; while((f.length||s.length)&&o.length<n){ o.push(...f.splice(0,2),...s.splice(0,1)); } return o.slice(0,n).map(item); };
  // as linhas vêm quase cruas do servidor: limpamos só as que vão aparecer
  let limpar=null; const limpador=()=>limpar||(limpar=import('./servidor-filmes/limpar.js').catch(e=>{ limpar=null; throw e; }));
  const abrir=async(c,fresco,quais)=>{ const [l,{abrirLinha}]=await Promise.all([pegar(`categoria/${c.tipo}/${c.id}`,fresco===true),limpador()]); return (quais?l.filter(quais):[...l].sort((a,b)=>b[3]-a[3]).slice(0,160)).map(x=>abrirLinha(x,c.tipo)).filter(r=>r.titulo); }, dos=re=>['filme','serie'].flatMap(t=>categorias.filter(c=>c.tipo===t&&re.test(c.nome)).slice(0,3));
  async function buscar(filtro,busca,avisar){ const v=++vez, valendo=()=>v===vez; Object.assign(cat,{filtro:busca?null:filtro,busca:busca||'',itens:[],estado:'buscando',andando:false}); avisar();
    try{ categorias=await pegar('categorias'); if(!valendo()) return;
      if(busca) return await procurar(busca,valendo,avisar);
      const g=GENEROS.find(x=>x[0]===filtro); const cs=g?dos(g[1]):['filme','serie'].flatMap(t=>{ const n=dos(NOVAS).filter(c=>c.tipo===t); return n.length?n:categorias.filter(c=>c.tipo===t).slice(0,2); });
      const ls=await Promise.allSettled(cs.map(c=>abrir(c,!g))); if(!valendo()) return; const ok=ls.filter(l=>l.status==='fulfilled').map(l=>l.value); if(cs.length&&!ok.length) throw new Error('lista'); cat.itens=juntar(ok,TOPO,true); cat.estado=cat.itens.length?'pronto':'vazio';
    }catch(e){ if(!valendo()) return; cat.estado='erro'; } avisar(); }
  // a busca percorre as categorias, com pausa enquanto há um título aberto, e mostra o que já achou. As que já estão no aparelho passam na hora
  async function procurar(q,valendo,avisar){ const alvo=sem(q), fila=[...categorias], achados=[]; let falhas=0; cat.andando=true; cat.total=fila.length; cat.feitas=0;
    const um=async()=>{ while(fila.length&&valendo()&&achados.length<60){ while(est.tela!=='fila'&&valendo()) await dorme(400); if(!valendo()) return; const c=fila.shift(); let l=[]; try{ l=await abrir(c,false,x=>sem(x[1]).includes(alvo)); }catch(e){ falhas++; } if(!valendo()) return; cat.feitas++; if(cat.feitas%4===0) porSubtitulo(); const novos=l; if(novos.length){ achados.push(...novos); const antes=cat.itens.length; cat.itens=juntar([achados],24); cat.estado='pronto'; if(cat.itens.length!==antes) avisar(); } } };
    await Promise.all([um(),um(),um()]); if(!valendo()) return; cat.andando=false; if(!cat.itens.length) cat.estado=falhas&&falhas===categorias.length?'erro':'vazio'; avisar(); }
  const texto=()=>({buscando:cat.busca&&cat.total?`Procurando “${cat.busca}” no catálogo: ${Math.round(cat.feitas/cat.total*100)}%`:'Buscando os títulos',erro:`Não consegui abrir o catálogo agora${cat.por?` (${cat.por})`:''}. Toque de novo em uma opção.`,vazio:cat.busca?`Nada encontrado para “${cat.busca}”.`:'Nada por aqui agora. Tente outra opção.'}[cat.estado]||(cat.busca?`Resultado para “${cat.busca}”. ${cat.andando?`Procurando mais: ${Math.round(cat.feitas/cat.total*100)}%.`:'Toque em um título e o banner sai pronto.'}`:'Toque em um título e o banner sai pronto.'));
  const esquecer=()=>caches.delete(CAIXA).catch(()=>0);
  // O trailer do catálogo é reproduzido pelo player oficial do YouTube em trailer-banner.js. Não baixar pelo antigo servidor /clip.
  const trailerUrl=()=>'';
  return {esquecer,ligado,cat,buscar,texto,trailerUrl,filtros:()=>['Novidades',...GENEROS.filter(g=>!categorias.length||categorias.some(c=>g[1].test(c.nome))).map(g=>g[0])]};
})();
