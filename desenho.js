// O que desenha os banners e as cenas. Roda num ajudante separado (desenhista.js), para a tela nunca travar, e também na própria página se o navegador não aceitar o ajudante.
// Cada pedido leva tudo o que o banner precisa, em texto: nomes, cores e endereços das imagens.
const NO_AJUDANTE=typeof window==='undefined', novaTela=(w=1,h=1)=>{ const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w)); c.height=Math.max(1,Math.round(h)); return c; };
const paraBlob=(cv,q=.86,tipo='image/jpeg')=>cv.convertToBlob?cv.convertToBlob({type:tipo,quality:q}):new Promise(r=>cv.toBlob(r,tipo,q));

// ---------- imagens: uma vez só cada uma ----------
const recurso=new Map(), ponte=(u,w)=>SITES.ponte+encodeURIComponent(u.replace(/^https?:\/\//,''))+(w?`&w=${w}&we`:''), PEQUENO='#w=320', deFora=u=>/^https?:/.test(u)&&!u.startsWith(self.location.origin);
const direto=NO_AJUDANTE?u=>fetch(u).then(r=>r.ok?r.blob():null).then(b=>b&&createImageBitmap(b)).catch(()=>null):u=>new Promise(r=>{ const i=new Image; if(deFora(u)) i.crossOrigin='anonymous'; i.onload=()=>r(i); i.onerror=()=>r(null); i.src=u; });
// os fundos e as cenas têm uma cópia em AVIF, com metade do peso; navegador que não abre AVIF fica com o WebP
const abreAvif=(async()=>{ try{ const b=await (await fetch('data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAIQAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAKW1kYXQSAAoIGAA2iAhoNCAyExxHh4Xd0000wsAAAJA1jjx+h5A=')).blob(); return !!(await createImageBitmap(b)); }catch(e){ return false; } })();
const leve=async u=>/(^|\/)(fundos|secoes|img)\/[\w-]+\.webp$/.test(u)&&!/logo-/.test(u)&&await abreAvif?u.replace(/webp$/,'avif'):u;
const ate=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(r,ms,null))]);
// de fora: primeiro a cópia leve, e se ela demorar ou falhar, a original. Sem o cors=1 o navegador pode devolver a cópia guardada sem permissão de uso no desenho
async function abrirImagem(u){ const [limpo,w]=u.split('#w='); if(w) u=limpo; if(!deFora(u)){ const l=await leve(u); return (await direto(l))||(l!==u?direto(u):null); } if(u.startsWith(SITES.ponte.split('?')[0])) return direto(u); if(u.startsWith('https://image.tmdb.org/')) return (await ate(direto(u),3500))||direto(ponte(u)); return (await ate(direto(ponte(u,w)),8000))||direto(u+(u.includes('?')?'&':'?')+'cors=1'); }
function img(u){ if(!u) return Promise.resolve(null); let p=recurso.get(u); if(p){ recurso.delete(u); recurso.set(u,p); return p; } p=abrirImagem(u); recurso.set(u,p); p.then(i=>{ if(!i) recurso.delete(u); }); if(recurso.size>120) recurso.delete(recurso.keys().next().value); return p; }

// ---------- fundos e efeitos ----------
const EF_ENERGIA=Math.max(0,Banner.EFEITOS.findIndex(e=>e.energia)); // escolha do Pedro em 26/12: Corte de energia em todos
SITES.efeitos.forEach(o=>Banner.novoEfeito(o.nome,null,o)); SITES.fundos.forEach(o=>Banner.novoFundo(o.nome,null,o)); Object.entries(Cenarios.LISTA).forEach(([k,c])=>Banner.novoFundo(c.nome,null,{...c.o,cena:k}));
let meuF=null, meuE=null;
async function porFundo(d){ if(d.fundoMeu){ if(meuF!==d.fundoMeu){ const i=await img(d.fundoMeu); if(i) Banner.novoFundo('Meu fundo',i); meuF=d.fundoMeu; } return Math.max(0,Banner.FUNDOS.indexOf('Meu fundo')); } const n=Math.max(0,Banner.FUNDOS.indexOf(d.fundo)), x=Banner.fundoExtra(n); if(x&&!x.img) x.img=x.o.cena?Cenarios.pintar(x.o.cena):await img(x.o.url); return n; }
async function porEfeito(d){ if(d.efeitoMeu){ if(meuE!==d.efeitoMeu){ const i=await img(d.efeitoMeu); if(i) Banner.novoEfeito('Meu efeito',i); meuE=d.efeitoMeu; } return Math.max(0,Banner.EFEITOS.findIndex(e=>e.nome==='Meu efeito')); } const n=d.efeito==null?EF_ENERGIA:Math.max(0,Banner.EFEITOS.findIndex(e=>e.nome===d.efeito)), f=Banner.EFEITOS[n]; if(f.url&&!f.pronto){ const i=await img(f.url); if(i) Banner.novoEfeito(f.nome,i,f.opcoes); } return n; }

// ---------- marca do cliente: uma só para todos; o lugar é guardado por tipo de banner ----------
const cliente={logo:null,logoUrl:null,telefone:'',redes:{},lugares:{},livre:false}, tipoDe=p=>p.tipo==='jogo'?(p.d.modelo==='duelo'||p.d.modelo==='chegada'?p.d.modelo:'confronto'):p.tipo;
const visao=p=>{ const g=cliente.lugares[tipoDe(p)]||{}, l={}; for(const k in g) l[k]={...g[k],livre:cliente.livre}; return {logo:cliente.logo,telefone:cliente.telefone,redes:cliente.redes,lugar:l}; };
async function porMarca(m){ Object.assign(cliente,{telefone:m.telefone||'',redes:m.redes||{},lugares:m.lugares||{},livre:!!m.livre}); if(cliente.logoUrl!==(m.logo||null)){ cliente.logoUrl=m.logo||null; cliente.logo=m.logo?await direto(m.logo):null; } }

const MOTOR={ jogo:Banner, lista:p=>p.d.modelo==='faixas'?Banner.lista:Banner.neon };
// a cor mais viva e presente na logo do cliente; logo cinza, preta ou branca não decide nada
function corDaLogo(i){ if(!i) return null; if(i._cor!==undefined) return i._cor; let r=null; try{ const n=60, c=novaTela(n,n), x=c.getContext('2d'); x.drawImage(i,0,0,n,n); const p=x.getImageData(0,0,n,n).data, g={}; let cheios=0; for(let k=0;k<p.length;k+=4){ if(p[k+3]<150) continue; cheios++; const [r,q,b]=[p[k],p[k+1],p[k+2]], M=Math.max(r,q,b), D=M-Math.min(r,q,b); if(D<70||D/M<.45) continue; const h=((M===r?((q-b)/D+6)%6:M===q?(b-r)/D+2:(r-q)/D+4)*2)|0, o=g[h]=g[h]||[0,0,0,0,0], w=D/255; o[0]+=w; o[1]++; [r,q,b].forEach((a,u)=>o[u+2]+=a*w); }
  const o=Object.values(g).sort((a,b)=>b[0]-a[0])[0]; r=o&&o[1]>cheios*.02?'#'+o.slice(2).map(a=>Math.round(a/o[0]).toString(16).padStart(2,'0')).join(''):null; }catch(e){} return i._cor=r; }
// filme do catálogo: a arte vem do catálogo do Quasar Play. Sem imagem nenhuma, entra a luz do projetor na cor do gênero. O exemplo é desenhado no código.
async function artesDoFilme(d,cena,menor){ const f=d.f; if(!f.real) return {...f,...d,arte:(W,H)=>Filmes.arte(f,W,H,.5)}; const m=d.modelo==='cartaz'&&!cena, [limpo,larga,mini]=await Promise.all([m?null:img(f.limpo),img(m&&f.fundoMini||(cena||menor)&&f.fundoMeio||f.fundo) /* atrás do cartaz ela só aparece desfocada */,img(f.cartazMini)]), cartaz=m||(!limpo&&!larga)?await img((menor||cena)&&f.cartazMeio||f.cartaz):null, fundo=larga;
  return {...f,...d,falta:!!(f.cartaz&&(m||(!limpo&&!larga))&&!cartaz),cor:d.cor||corDaLogo(mini)||Filmes.corDoGenero(f.genero),modelo:cartaz?'cartaz':'arte',cartazImg:cartaz,largaImg:m?null:fundo||limpo,arte:(W,H)=>{ const cv=novaTela(W,H), i=(W<H*1.05&&limpo)||fundo||limpo; if(i) cobrir(cv.getContext('2d'),i,W,H,i===fundo?.35:.22); else if(cartaz) borrar(cv.getContext('2d'),cartaz,W,H); else return Filmes.sala(f,W,H); return cv; }}; }
const ladoDe=i=>[i.naturalWidth||i.width,i.naturalHeight||i.height];
function cobrir(c,i,W,H,fy=.3){ const [a,b]=ladoDe(i), k=Math.max(W/a,H/b), w=a*k, h=b*k; c.imageSmoothingQuality='high'; c.drawImage(i,(W-w)/2,(H-h)*fy,w,h); }
function borrar(c,i,W,H){ const n=novaTela(26,26*H/W), x=n.getContext('2d'); cobrir(x,i,n.width,n.height,.3); c.imageSmoothingQuality='high'; c.drawImage(n,-W*.04,-H*.04,W*1.08,H*1.08); }
async function montar(p){ const d=p.d; if(p.tipo==='filme') return {...await artesDoFilme(d,false,p.menor),efeito:d.efeito?await porEfeito(d):EF_ENERGIA};
  if(p.tipo==='evento'){ const [imagemImg,logoImg]=await Promise.all([img(d.imagemUrl),img(d.logoUrl)]); return {...d,imagemImg,logoImg,falta:false}; }
  const [fundo,efeito]=await Promise.all([porFundo(d),porEfeito(d)]), x=Banner.fundoExtra(fundo), estadio=x&&x.img?null:await img(SITES.estadio), comum={...d,fundo,efeito,estadio};
  if(p.tipo==='lista'){ comum.falta=!!(x&&!x.img); const mini=async u=>{ const m=await miniDe(u); if(u&&!m) comum.falta=true; return m; }; comum.grupos=await Promise.all(d.grupos.map(async g=>({comp:g.comp,logo:await mini(g.logo),itens:await Promise.all(g.itens.map(async i=>({...i,casa:{...i.casa,img:await mini(i.casa.escudo)},fora:{...i.fora,img:await mini(i.fora.escudo)}})))}))); return comum; }
  let falta=!!(x&&!x.img); // alguma imagem não abriu: o banner sai, mas não fica guardado no aparelho
  // escudo ao lado do nome cabe em 320 pontos; só o Duelo de escudos usa o tamanho cheio
  const menor=u=>u&&deFora(u)&&d.modelo!=='duelo'&&!(d.modelo==='chegada'&&p.video)?u+PEQUENO:u, lado=async L=>{ const [foto,escudo]=await Promise.all([img(L.foto),img(L.foto?menor(L.escudo):L.escudo)]); if((L.foto&&!foto)||(L.escudo&&!escudo)) falta=true; if(foto&&L.rosto) Banner.marcarRosto(foto,L.rosto); const corpo=foto&&L.corpo&&d.modelo==='chegada'?await img(L.corpo):null; return {corpo,nome:L.nome,cor:L.cor,foto,escudo,ajuste:{zoom:L.zoom||1,x:L.x||0,y:L.y||0}}; };
  const chega=d.modelo==='chegada', [casa,fora,compLogo,taca,fumaca,assinatura]=await Promise.all([lado(d.casa),lado(d.fora),img(chega?d.compLogo:menor(d.compLogo)),chega?img(d.taca):null,chega?img('efeitos/fumaca.webp'):null,chega&&p.video&&d.fala&&d.assinatura?img(d.assinatura):null]); return {...comum,casa,fora,compLogo,taca,fumaca,assinatura,falta}; }
// são muitos escudos na lista: guarda só o tamanho usado
const minis=new Map(); async function miniDe(u){ if(!u) return null; if(minis.has(u)) return minis.get(u); const i=await img(deFora(u)?u+PEQUENO:u); if(!i) return null; const A=i.naturalWidth||i.width,B=i.naturalHeight||i.height,k=Math.min(1,240/Math.max(A,B)),c=novaTela(A*k,B*k),x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(i,0,0,c.width,c.height); minis.set(u,c); return c; }

// ---------- banner: a base (sem a marca) fica guardada, e a marca entra por cima ----------
const bases=[]; // as três últimas: trocar a logo de lugar não redesenha o banner
async function base(p){ const chave=p.chave&&[p.chave,p.tipo==='filme'&&p.menor?'m':'',p.formato,p.pagina||0,p.tipo==='lista'?!!cliente.logo&&!(((cliente.lugares.lista||{}).logo||{}).x!=null):!!(cliente.logo||cliente.telefone)].join('|'); let b=chave&&bases.find(x=>x.chave===chave); if(b) return b;
  const d=await montar(p); d.cliente=visao(p); const cv=novaTela(), marca=Banner.util.semMarca(()=>p.tipo==='evento'?Banner.evento.desenhar(cv,d,p.formato):p.tipo==='filme'?Banner.filme.desenhar(cv,d,p.formato):p.tipo==='lista'?MOTOR.lista(p).desenhar(cv,d,p.formato,p.pagina||0):d.modelo==='chegada'?Chegada.parado(cv,d,p.formato):Banner.desenhar(cv,d,p.formato)); b={chave,cv,d,falta:d.falta}; b.marca=marca; if(chave){ bases.push(b); if(bases.length>3) bases.shift(); } return b; }
// o desenho da marca olha para d.cliente na hora: aqui ele recebe a marca de agora
const comMarca=(b,p,x)=>{ b.d.cliente&&Object.assign(b.d.cliente,visao(p)); return b.marca?b.marca.desenhar(x):{}; };

// Cena de tela cheia de cada jogo ou filme, sem texto
// Lutas e NBA: a foto vai só até o peito. Os dois ficam no alto e se apagam antes do título da tela, para o texto cair em fundo limpo.
async function desenharCena(p){ const pe=p.cena==='pe', [W,H]=pe?[860,1420]:[2080,1000]; if(p.tipo==='filme') return (await artesDoFilme(p.d,true)).arte(W,H); if(p.tipo==='evento'){ const d=await montar(p), cv=novaTela(W,H); Banner.evento.palco(cv.getContext('2d'),W,H,d.cor||'#ff2d78',d.cor2||'#ffbe2e',d.imagemImg); return cv; } const U=Banner.util, d=await montar(p), cv=novaTela(W,H), c=cv.getContext('2d');
  const F={w:W,h:H,cabeca:pe?{topo:H*.20,alt:H*.165}:{topo:H*.13,alt:H*.235},xE:W*(pe?.30:.415),xD:W*(pe?.70:.615),some:pe?[H*.60,H*.80]:[H*.86,H*1.06],comp:{y:0,h:0},teto:.42,arq:[H*.5,H*.4]}; for(const k of ['casa','fora']) d[k].ajuste={zoom:1,x:0,y:0}; if(d.luzTimes!=null) d.luzTimes=Math.max(d.luzTimes,.45);
  if(['casa','fora'].some(k=>d[k].foto&&U.corpoDe(d[k].foto)<2.2)) Object.assign(F,pe?{cabeca:{topo:H*.115,alt:H*.165},some:[H*.32,H*.405],rostoMax:H*.175}:{cabeca:{topo:H*.12,alt:H*.25},some:[H*.38,H*.52],rostoMax:H*.255,...(p.dir?{xE:W*.40,xD:W*.575}:{})});
  const Fc=U.semEsticar(F,d); U.comecar(); U.fundo(c,F,d); if(d.casa.foto&&d.fora.foto){ U.cenaNoJogador(d); U.jogador(c,Fc,d.casa,'E'); U.jogador(c,Fc,d.fora,'D'); } else [['casa',F.xE],['fora',F.xD]].forEach(([k,x])=>d[k].escudo&&U.caber(c,d[k].escudo,x,H*(pe?.36:.40),W*(pe?.36:.17),W*(pe?.36:.17))); U.granulado(c,W,H); cv.falta=d.falta; return cv; }

// pedido: {tipo, d, chave, formato, pagina} e o que quer de volta: cena, menor:[w,h], q, imagem (tipo do arquivo) ou partes (base, logo e telefone soltos, para arrastar)
async function atender(p){ if(p.tipo==='monitor'||p.tipo==='letreiro') return Monitores.atender(p); if(p.cena){ const cv=await desenharCena(p); return {blob:await paraBlob(cv,p.q),falta:cv.falta}; } // capa e miniatura do Túnel: desenha direto no tamanho menor, em vez de desenhar grande e encolher
  const e=p.menor&&p.tipo==='jogo'&&p.d.modelo==='chegada'&&Banner.FORMATOS['capa-'+p.formato]?2/3:1; if(e<1) p={...p,formato:'capa-'+p.formato};
  const b=await base(p), W=b.cv.width, H=b.cv.height;
  if(p.partes){ const cam=novaTela(W,H), x=cam.getContext('2d'), z=comMarca(b,p,x), soltas={}; for(const t of ['logo','telefone']){ const r=z[t]; if(!r) continue; const f=Math.min(r.w,r.h)*.5, v=novaTela(r.w+f*2,r.h+f*2); v.getContext('2d').drawImage(cam,-(r.x-f),-(r.y-f)); soltas[t]={f,blob:await paraBlob(v,1,'image/png')}; } return {blob:await paraBlob(b.cv,.9),soltas}; }
  const s=p.menor||[W,H], k=novaTela(...s), c=k.getContext('2d'); c.imageSmoothingQuality='high'; c.drawImage(b.cv,0,0,...s); let zonas={}; if(p.menor){ const cam=novaTela(W,H); zonas=comMarca(b,p,cam.getContext('2d')); c.drawImage(cam,0,0,...s); } else zonas=comMarca(b,p,c);
  const zs={}; for(const t of ['logo','telefone']) if(zonas[t]){ const {x,y,w,h,perto}=zonas[t]; zs[t]={x:x/e,y:y/e,w:w/e,h:h/e,perto:!!perto}; } return {blob:await paraBlob(k,p.q,p.imagem),zonas:zs,W:Math.round(W/e),H:Math.round(H/e),falta:b.falta}; }
