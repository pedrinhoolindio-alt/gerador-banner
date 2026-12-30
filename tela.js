// Tela nova. O nome do sistema fica só aqui: troque nesta linha e muda em todo lugar. Ele nunca entra no banner do cliente.
const NOME_DO_SISTEMA='Quasar Studio';
const SELO=document.documentElement.dataset.v?'?v='+document.documentElement.dataset.v:'';
const $=id=>document.getElementById(id), B=document.body, el=(t,p={},...f)=>{ const e=document.createElement(t); for(const [k,v] of Object.entries(p)) k==='style'?Object.assign(e.style,v):k in e?e[k]=v:e.setAttribute(k,v); e.append(...f.filter(x=>x!=null)); return e; };
const calmo=matchMedia('(prefers-reduced-motion:reduce)').matches, TEMPO=calmo?0:360, dorme=ms=>new Promise(r=>setTimeout(r,ms)), quadro=()=>new Promise(r=>requestAnimationFrame(()=>r()));
document.title=NOME_DO_SISTEMA; $('sistema').firstElementChild.alt=NOME_DO_SISTEMA; // a logo fica em logo/horizontal.svg

// ---------- seções ----------
// foto: imagem da seção. fx: ponto da imagem que nunca sai do corte. lado: onde fica o texto.
const SECOES=[
  {id:'inicio',nome:'Início',titulo:'Início',sub:'',lado:'centro',fx:'50%',fy:'50%'},
  {id:'futebol',nome:'Futebol',titulo:'Futebol',sub:'',lado:'esq',fx:'76%',fy:'18%'},
  {id:'filmes',nome:'Filmes e séries',titulo:'Filmes e séries',sub:'Exemplos com títulos inventados, para mostrar como fica.',lado:'esq',fx:'66%',fy:'22%'},
  {id:'eventos',nome:'Eventos e Reality',titulo:'Eventos e Reality',sub:'Chamadas de estreia, paredão, votação, eliminação, prova do líder e festa com vídeo e áudio.',lado:'esq',fx:'50%',fy:'24%'},
  {id:'noticias',nome:'Notícias',titulo:'Notícias',sub:'Esportes, BBB, A Fazenda e Realities — somente fontes oficiais.',lado:'esq',fx:'50%',fy:'24%'},
  {id:'nba',nome:'NBA',titulo:'NBA',sub:'',lado:'dir',fx:'32%',fy:'12%'},
  {id:'lutas',nome:'Lutas',titulo:'Lutas',sub:'',lado:'dir',fx:'36%',fy:'12%'},
  {id:'marca',nome:'Minha marca',lado:'centro',fx:'50%',fy:'30%'},
  {id:'banners',nome:'Meus banners',lado:'centro',fx:'50%',fy:'40%'} ];
const FORMATOS=[['feed','Feed',.8],['story','Story',.5625],['quadrado','Quadrado',1]], razao=f=>FORMATOS.find(x=>x[0]===f)[2];

// ---------- fila de trabalho: no máximo um desenho por ajudante, nunca durante o deslize ----------
let ocupado=0, rodando=0; const trabalhos=[], fazendo=new Map();
const folga=ms=>{ ocupado=Math.max(ocupado,performance.now()+ms); };
function trabalho(chave,f,pressa=0){ const v=trabalhos.find(t=>t.chave===chave); if(v){ v.pressa=Math.max(v.pressa,pressa); return v.p; } if(fazendo.has(chave)) return fazendo.get(chave); let ok; const p=new Promise(r=>ok=r); trabalhos.push({chave,f,pressa,ok,p}); girar(); return p; }
function girar(){ while(rodando<Math.max(1,ajudantes.length)&&rodando<trabalhos.length+fazendo.size) turno(); }
async function turno(){ rodando++; while(trabalhos.length){ const e=ocupado-performance.now(); if(e>0){ await dorme(e); continue; } trabalhos.sort((a,b)=>b.pressa-a.pressa); const t=trabalhos.shift(); fazendo.set(t.chave,t.p); let r=null; try{ r=await t.f(); }catch(x){ console.warn(t.chave,x); } fazendo.delete(t.chave); t.ok(r); await quadro(); await dorme(0); } rodando--; }
const abrir=src=>new Promise(r=>{ const i=new Image; i.onload=()=>r(i); i.onerror=()=>r(null); i.src=src; });
// o desenho acontece fora da tela principal, em até dois ajudantes; se o navegador recusar, acontece aqui mesmo.
// O prazo é longo porque, em rede lenta, o ajudante ainda está baixando as letras: desenhar na tela principal travaria tudo
const ajudantes=[], esperas={}; let numPedido=0;
const novoAjudante=()=>new Promise(r=>{ try{ const w=new Worker('desenhista.js'+SELO); w.fila=0; w.ultimo=''; const t=setTimeout(()=>r(null),30000); w.onerror=()=>{ clearTimeout(t); r(null); }; w.onmessage=e=>{ if(e.data.pronto){ clearTimeout(t); ajudantes.push(w); mandarMarca(w); girar(); return r(w); } const f=esperas[e.data.n]; delete esperas[e.data.n]; f&&f(e.data.r); }; }catch(e){ r(null); } });
const ajudanteOk=novoAjudante(); ajudanteOk.then(w=>{ if(w&&(navigator.hardwareConcurrency||2)>=4&&(navigator.deviceMemory||4)>=4) novoAjudante(); });
// quem desenhou o jogo por último ainda tem a base dele pronta
const escolher=p=>{ const livre=ajudantes.reduce((a,b)=>b.fila<a.fila?b:a), dele=ajudantes.find(w=>w.ultimo===p.chave); return dele&&dele.fila<=livre.fila?dele:livre; };
async function pintar(p){ await ajudanteOk; if(!ajudantes.length) return atender(p); const n=++numPedido, w=escolher(p); w.fila++; w.ultimo=p.chave; const b=await new Promise(r=>{ esperas[n]=r; w.postMessage({n,p}); }); w.fila--; return b||atender(p).catch(x=>{ console.warn('desenho',x); return null; }); }
const aquecer=urls=>ajudanteOk.then(w=>w&&w.postMessage({aquecer:urls.filter(Boolean)}));
const urlDe=async p=>{ const r=await Aparelho.ou(p,()=>pintar(p)); if(!r||!r.blob) return null; const u=URL.createObjectURL(r.blob); if(r.zonas) ZONAS_DE[u]=r; return u; }, ZONAS_DE={}; // onde a logo e o telefone ficaram em cada imagem
const mandarMarca=so=>(so?[so]:ajudantes).forEach(w=>w.postMessage({marca:{logo:cliente.logoUrl,telefone:cliente.telefone,redes:cliente.redes,lugares:cliente.lugares,livre:cliente.livre}}));
let PE=false;
// o que está escondido atrás do banner não recebe foco nem é lido
new MutationObserver(()=>{ const f=document.body.dataset.tela==='fila'; ['fila','topo','noticias'].forEach(k=>$(k).inert=!f); $('painel').inert=document.body.dataset.tela!=='painel'; }).observe(document.body,{attributes:true,attributeFilter:['data-tela']});

// ---------- o que entra em cada fila ----------
const extrasDoDia=()=>extras.filter(i=>i.jogo.data.slice(0,10)===dia.iso);
const filaDe={ inicio:()=>[...extrasDoDia(),...(dia.lista?[dia.itens[0],dia.lista,...dia.itens.slice(1,9)]:[])], futebol:()=>[...extrasDoDia(),...(dia.lista?[dia.itens[0],dia.lista,...dia.itens.slice(1)]:[])], filmes:()=>Catalogo.ligado()?Catalogo.cat.itens:filmes, eventos:()=>{ const f=(Eventos.FILTROS.find(x=>x[1]===est.filtro.eventos)||['todos'])[0]; return Eventos.itens(f); }, nba:()=>nba.lista?[nba.itens[0],nba.lista,...nba.itens.slice(1)]:[], lutas:()=>luta.itens };
const AGENDA={futebol:dia,inicio:dia,nba,lutas:luta}, aberta=()=>AGENDA[est.sec];
const campeonatos=()=>[...new Set([...extrasDoDia(),...dia.itens].map(i=>i.comp))];
const filtrosDe={ futebol:()=>{ const c=campeonatos(); return [...(c.length>1?['Todos',...c]:['Jogos']),'Notícias']; }, filmes:()=>Catalogo.ligado()?Catalogo.filtros():['Em alta',...new Set(filmes.map(i=>i.f.genero))], eventos:()=>Eventos.FILTROS.map(x=>x[1]), noticias:()=>['Todas','Esportes','BBB','A Fazenda','Realities'] };

// ---------- imagens prontas (guardadas) ----------
const pronto={}, ordem=[], versao=it=>`${it.id}|${it.v}|${it.pagina||0}|${cliente.v||0}`;
const emMov=it=>est.modo==='movimento'&&!!it&&(it.tipo==='jogo'||it.tipo==='filme'||it.tipo==='evento');
const pedido=(it,o)=>({tipo:it.tipo,d:it.d,chave:`${it.id}|${it.v}`,pagina:it.pagina||0,...o}), preNome=(it,k)=>{ const c=((it.jogo||{})[k]||{}).completo||'', n=it.d[k].nome||''; return c.toLowerCase().endsWith(n.toLowerCase())?c.slice(0,c.length-n.length).trim():''; }, pedidoMov=(it,o)=>it.tipo==='filme'||it.tipo==='evento'?pedido(it,o):pedido(it,{d:{...it.d,modelo:'chegada',...(it.esporte?{esporte:it.esporte,pre:['casa','fora'].map(k=>preNome(it,k))}:{})},chave:`${it.id}|${it.v}|mov`,...o}), pedidoVisto=(it,o)=>emMov(it)?pedidoMov(it,o):pedido(it,o);
const capa=(it,p=0)=>pedir(`capa|${versao(it)}`,()=>urlDe(pedido(it,{formato:'feed',menor:[720,900],q:.88})),p,it);
const pecaChave=(it,f)=>`peca|${versao(it)}|${f}${emMov(it)?'|mov':''}`, peca=(it,f,p=5)=>{ const m=emMov(it); return pedir(pecaChave(it,f),()=>urlDe((m?pedidoMov:pedido)(it,{formato:f,q:.95})),p,it); };
// primeira prévia: o mesmo banner em 2/3 do tamanho aparece logo, e o de tamanho cheio (o que se baixa) entra por cima assim que fica pronto
const previa=async(it,f,p)=>{ const m=emMov(it); if(it.tipo!=='jogo'||!m&&it.d.modelo!=='chegada'||pronto[pecaChave(it,f)]) return null; if(!m&&f==='feed') return capa(it,p); return pedir(`previa|${versao(it)}|${f}${m?'|mov':''}`,()=>pronto[pecaChave(it,f)]||urlDe((m?pedidoMov:pedido)(it,{formato:f,menor:f==='story'?[720,1280]:f==='feed'?[720,900]:[720,720],q:.88})),p,it); };
const cenaChave=it=>`cena|${it.id}|${it.tipo==='jogo'?[it.d.fundo,it.d.fundoMeu?1:0,it.d.casa.foto,it.d.fora.foto,it.d.casa.cor,it.d.fora.cor,it.d.colorido,it.d.luzTimes]:it.f?[it.f.limpo,it.f.fundo]:''}|${PE}`;
const cena=(it,p=3)=>it.tipo==='lista'?Promise.resolve(null):pedir(cenaChave(it),()=>PE&&p===5&&emFoco()&&emFoco()!==it?null:urlDe(pedido(it,{cena:PE?'pe':'larga',dir:!!it.esporte,q:.85})),p,it);
const vale=(k,it)=>k.startsWith('cena')?k===cenaChave(it):k.startsWith('mini')||k.includes(`|${versao(it)}`);
function guardarImagem(k,u){ pronto[k]=u; ordem.push(k); while(ordem.length>90){ const v=ordem.shift(), x=pronto[v]; delete pronto[v]; delete ZONAS_DE[x]; if(x) setTimeout(()=>URL.revokeObjectURL(x),4000); } }
// se o banner mudou enquanto esperava na fila, não vale mais a pena desenhar a versão velha
function pedir(k,f,p,it){ if(pronto[k]) return Promise.resolve(pronto[k]); return trabalho(k,async()=>{ if(pronto[k]) return pronto[k]; if(it&&!vale(k,it)) return null; const u=await f(); if(u) guardarImagem(k,u); return u; },p); }

// ---------- fundo da tela ----------
let vistaAtual=null, pedidoCena=0, indo=null; const camadas=[el('img',{alt:''}),el('img',{alt:''})]; $('cenas').append(...camadas);
async function mostrarCena(src,fx='50%',fy='30%',larga=false,passagem=false){ if(!src||(indo&&indo.src===src&&indo.v===pedidoCena)) return; const v=++pedidoCena; if(vistaAtual===src) return; indo={src,v}; const i=new Image; i.src=src; try{ await i.decode(); }catch(e){ return; } if(v!==pedidoCena) return; const sai=camadas.find(c=>c.classList.contains('vista')), entra=camadas.find(c=>c!==sai); entra.src=src; entra.classList.toggle('larga',larga); entra.style.setProperty('--fx',fx); entra.style.setProperty('--fy',fy); try{ await entra.decode(); }catch(e){} if(v!==pedidoCena) return; entra.style.transition=''; if(passagem&&!calmo){ $('veu').animate([{opacity:0},{opacity:.86,offset:.42},{opacity:.86,offset:.5},{opacity:0}],{duration:480,easing:'ease-in-out'}); await dorme(200); if(v!==pedidoCena) return; entra.style.transition='opacity .04s,transform .6s var(--curva)'; } vistaAtual=src; $('cenas').append(entra); entra.getBoundingClientRect(); entra.classList.add('vista'); folga(420); if(sai){ clearTimeout(sai._t); sai._t=setTimeout(()=>{ if(sai!==camadas.find(c=>c.src===vistaAtual)) sai.classList.remove('vista'); },calmo?20:440); } }
const fotoSec=s=>leve(`secoes/${s.id}${PE?'-pe':''}.webp`);
const cenaDaSecao=async passagem=>{ const s=sec(), f=await fotoSec(s); if(s!==sec()) return; return mostrarCena(new URL(f,location.href).href,PE?'50%':s.id==='lutas'&&L.W/L.H<1.55?'92%':s.fx,PE?'30%':s.fy,false,passagem); };
async function cenaDoItem(it){ if(it.tipo==='lista'){ const w=++pedidoCena, f=SECOES.find(x=>x.id===(it.esporte||'futebol')), foto=await fotoSec(f); if(w!==pedidoCena) return; return mostrarCena(new URL(foto,location.href).href,PE?'50%':f.fx,PE?'30%':f.fy); } const v=++pedidoCena, u=await cena(it,5); if(v===pedidoCena&&u) mostrarCena(u,'50%',PE?'20%':'16%',!PE); }

// ---------- medidas: tudo sai da altura e da largura úteis da janela ----------
let L={};
// linhas a mais no pé do banner aberto: o contador de vídeos e o botão Pedir trailer, que fica no lugar de Baixar. O banner encolhe para dar lugar a elas
const alturaExtra=(ag,hb)=>['cotaSimples','pedirTrailerBtn'].reduce((a,id)=>{ const e=$(id); return e&&!e.hidden?a+(id==='pedirTrailerBtn'?56-hb:44+ag):a; },0), acertarAcoes=()=>{ if(L.W&&alturaExtra(L.ag,L.hb)!==L.extra) medir(); };
function medir(){ const W=innerWidth,H=innerHeight, pe=W/H<.92; if(pe!==PE){ PE=pe; vistaAtual=null; } const u=Math.max(4.6,Math.min(H/100,W/(pe?56:150),11)), m=pe?Math.max(18,W*.05):Math.max(24,W*.045), curta=!pe&&H<600, ht=pe?Math.max(84,u*9.6+16):Math.max(48,Math.min(72,u*8)); B.classList.toggle('pe',pe); B.classList.toggle('curta',curta);
  const ch=pe?Math.min(H*.25,W*.52,330):Math.min(H*.255,270), cw=ch*.8, bt=pe?Math.max(64,H*.085):Math.max(50,u*8.4), hb=pe?50:curta?42:Math.max(46,Math.min(56,u*6)), hf=pe?42:curta?36:Math.max(40,Math.min(48,u*5)), ag=pe?10:Math.max(8,u*1.2), ab=pe?Math.max(16,H*.024):Math.max(16,u*3.4);
  L.extra=alturaExtra(ag,hb); const ha=(pe?hf+hb+ag:hf*2+hb+ag*2)+L.extra; let col,ph,px,py;
  if(pe){ col=W-2*m; ph=Math.min((H-ha-ab)*.62,(W-2*m)*1.25,760); }
  else { const topo=Math.max(18,u*3); ph=Math.min(H-ha-ab-topo-u*2.4,(W*.30)/.8,820); col=Math.max(ph*.8,curta?250:270); }
  L={W,H,u,m,ht,ch,cw,bt,hb,hf,ag,ab,ha,col,ph,curta,pt:H*(H<700?.40:.45)}; const s=B.style, p=(k,v)=>s.setProperty('--'+k,typeof v==='number'?v+'px':v);
  p('u',u); p('m',m); p('ht',ht); p('ch',ch); p('cw',cw); p('bt',bt); p('hb',hb); p('hf',hf); p('ag',ag); p('ab',ab); p('col',col); p('pt',L.pt);
  L.pw=pe?W:W-col-2*m; p('pw',L.pw); p('tw',pe?W-2*m:L.pw-m-u*3); p('op',pe?Math.max(76,Math.min(W*.42,(H-L.pt-ab-hb-182-u*3)*.8)):Math.max(96,Math.min(170,u*15))); p('ty',pe?0:ht+u*1.2); L.ty=pe?0:ht+u*1.2; medirTitulo(); posicionarPeca(false); desenharTrilho(); planoDasTelas(); marcarSecao(); }
function medirTitulo(){ const h=$('titulo').offsetHeight; B.style.setProperty('--th',h+'px'); const y=PE?L.H-L.ab-L.ha-h-Math.max(12,L.u*2.4):L.H-L.ab-h-L.u*1; B.style.setProperty('--td',Math.max(0,y-L.ty)+'px'); L.yTitulo=y; if(PE&&est.item) L.phPe=Math.min(L.ph,y-L.ht*.62-14); }
// onde o banner grande mora, por formato
function lugarPeca(tela=est.tela,f=est.formato){ const r=razao(f); if(PE){ const topo=58, alt=tela==='painel'?L.pt-topo-16:Math.max(150,L.yTitulo-topo-18), h=Math.min(alt,(L.W-2*L.m)/r,820), w=h*r; return {x:(L.W-w)/2,y:topo+(alt-h)/2,w,h}; }
  const teto=Math.max(18,L.u*3), livre=L.H-L.ha-L.ab-teto-L.u*2.4, h=Math.min(livre,L.col/r,820), w=h*r; return {x:L.W-L.m-L.col+(L.col-w)/2,y:teto+(livre-h)/2,w,h}; }
function posicionarPeca(anima=true){ const p=$('peca'); if(est.tela==='fila') return; if(!anima) p.style.transition='none'; colocar(lugarPeca()); if(!anima){ p.getBoundingClientRect(); p.style.transition=''; } }
// a peça tem tamanho fixo e só muda por transform
function colocar(r){ const p=$('peca'), bw=L.bw||(L.bw=400), f=razao(est.formato), bh=bw/f; p.style.width=bw+'px'; p.style.height=bh+'px'; p.style.transform=`translate3d(${r.x}px,${r.y}px,0) scale(${r.w/bw},${r.h/bh})`; Movimento.lugar(r); }

// ---------- estado ----------
const est={sec:'inicio',tela:'fila',foco:0,item:null,formato:guarda.ler('formato','feed'),filtro:{},tocou:false,aba:'',modo:'imagem'}, sec=()=>SECOES.find(s=>s.id===est.sec);
if(!FORMATOS.some(f=>f[0]===est.formato)) est.formato='feed';
const linha=()=>{ const l=filaDe[est.sec]?filaDe[est.sec]():[], f=est.filtro[est.sec]; if(!f||(est.sec==='filmes'&&Catalogo.ligado())||est.sec==='eventos'||['Todos','Jogos','Em alta','Notícias'].includes(f)) return l; return l.filter(i=>i.comp===f||(i.f&&i.f.genero===f)); };

// ---------- topo ----------
const barra=el('i'); SECOES.forEach((s,i)=>$('secoes').append(el('button',{textContent:s.nome,id:'s_'+s.id,onclick:e=>{ if(e.detail) e.currentTarget.blur(); irPara(s.id); }}))); $('secoes').append(barra);
function marcarSecao(){ SECOES.forEach(s=>s.id===est.sec?$('s_'+s.id).setAttribute('aria-current','page'):$('s_'+s.id).removeAttribute('aria-current')); const b=$('s_'+est.sec); barra.style.transform=`translateX(${b.offsetLeft}px) scaleX(${b.offsetWidth/100})`; const n=$('secoes'); if(n.scrollWidth>n.clientWidth) n.scrollTo({left:b.offsetLeft-n.clientWidth/2+b.offsetWidth/2,behavior:calmo?'auto':'smooth'}); }

let trocando=0;
async function irPara(id,sentido){ if(id===est.sec&&est.tela==='fila') return; if(id==='inicio') return Inicio.voltar(); if(est.sec==='inicio') return Inicio.abrir(id); if(est.tela!=='fila') voltarPara('fila',true); parar(); const de=SECOES.findIndex(s=>s.id===est.sec), pa=SECOES.findIndex(s=>s.id===id), v=++trocando; B.style.setProperty('--sentido',(sentido??Math.sign(pa-de))||1); est.sec=id; est.foco=0; est.tocou=false; marcarSecao(); folga(700); cenaDaSecao(true); B.classList.remove('entrando'); B.classList.add('saindo'); await dorme(calmo?0:165); if(v!==trocando) return;
  montarSecao(); B.classList.add('entrando'); B.classList.remove('saindo'); B.offsetWidth; await quadro(); B.classList.remove('entrando'); adiantar(); }
const DIAS=()=>[['Hoje',Fontes.hoje()],['Amanhã',somarDias(Fontes.hoje(),1)]];
function subtitulo(){ const hj=AGENDA.inicio; if(est.sec==='inicio'&&hj.estado!=='buscando'&&!hj.itens.length) return hj.estado==='erro'?'Não consegui buscar os jogos agora. Confira a internet e abra de novo.':'Nenhum jogo hoje nos campeonatos acompanhados. Em Futebol dá para ver outro dia ou montar um confronto.'; if(est.sec==='filmes'&&Catalogo.ligado()) return Catalogo.texto(); if(est.sec==='eventos'&&typeof Eventos!=='undefined') return Eventos.textoSub(); if(est.sec==='lutas') return luta.estado==='erro'?'Não consegui buscar as lutas agora. Toque no evento de novo.':luta.estado==='vazio'?'As lutas deste evento ainda não saíram.':luta.itens.length?`${luta.evento.nome}${luta.evento.luta?', '+luta.evento.luta:''}. ${luta.itens.length} lutas, da principal para a primeira.`:'Buscando os próximos eventos do UFC'; if(!['futebol','nba'].includes(est.sec)) return sec().sub||''; const dia=AGENDA[est.sec], n=dia.itens.length, q=comoDia(dia.iso||Fontes.hoje()); return dia.estado==='buscando'?`Buscando os jogos de ${q}`:dia.estado==='erro'?'Não consegui buscar os jogos agora. Confira a internet e toque no dia de novo.':n?`${n} ${n===1?'jogo':'jogos'} ${/^(hoje|amanhã)$/.test(q)?q:'em '+q}`:`Nenhum jogo ${/^(hoje|amanhã)$/.test(q)?q:'em '+q}${est.sec==='nba'?'':' nos campeonatos acompanhados'}.`; }
const ficha=(texto,marcada,f,extra={})=>el('button',{className:'ficha',textContent:texto,'aria-pressed':String(!!marcada),onclick:f,...extra});
function montarFiltros(){ const s=est.sec, fs=filtrosDe[s]?filtrosDe[s]():[]; if(!fs.includes(est.filtro[s])) est.filtro[s]=fs[0]; const lendo=s==='noticias'||(s==='futebol'&&est.filtro.futebol==='Notícias')||(s==='eventos'&&est.filtro.eventos==='Notícias'); B.classList.toggle('lendo',lendo); if(lendo) pintarNoticias(s); $('filtros').hidden=!fs.length;
  if(s==='filmes'&&Catalogo.ligado()) return filtrosDoCatalogo(fs);
  const trocar=f=>{ est.filtro[s]=f; est.foco=0; montarFiltros(); montarTrilho(true); };
  if(s==='lutas'){ $('filtros').hidden=!luta.eventos.length; $('filtros').replaceChildren(...luta.eventos.map(e=>ficha(`${e.nome.replace('UFC Fight Night','Fight Night')}, ${new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'numeric',month:'short'}).format(new Date(e.data)).replace('.','').replace(' de ',' ')}`,e===luta.evento,()=>abrirLutas(e)))); return; }
  if(s==='nba') $('filtros').hidden=!!Fontes.pronto; const D=AGENDA[s], abre=iso=>s==='nba'?abrirNBA(iso):abrirDia(iso);
  const dias=['futebol','nba'].includes(s)&&!Fontes.pronto?[...DIAS().map(([n,iso])=>ficha(n,D.iso===iso,()=>abre(iso))),(()=>{ const outro=!DIAS().some(x=>x[1]===D.iso), i=el('input',{type:'date',value:D.iso,'aria-label':'Escolher outro dia'}); i.onchange=()=>i.value&&abre(i.value); return el('label',{className:'ficha data','aria-pressed':String(outro)},outro&&D.iso?dataLonga(D.iso+'T12:00:00Z'):'Outro dia',i); })(),...(s==='nba'?[]:[el('i',{className:'risco'})])]:[];
  $('filtros').replaceChildren(...dias,...fs.map(f=>ficha(f,est.filtro[s]===f,()=>trocar(f))),...(s==='futebol'&&!Fontes.pronto?[el('i',{className:'risco'}),ficha('Montar confronto',false,abrirMontagem)]:[])); }
// catálogo: a caixa de busca e os gêneros. A caixa é sempre a mesma, para não perder o que a pessoa está digitando
const caixaBusca=el('input',{type:'search',className:'ficha busca',placeholder:'Buscar título','aria-label':'Buscar filme ou série',maxLength:80,enterKeyHint:'search'}); let relogioBusca;
const irBuscar=()=>{ clearTimeout(relogioBusca); const q=caixaBusca.value.trim(); if(q.length>1&&q!==Catalogo.cat.busca) abrirFilmes('',q); else if(!q&&Catalogo.cat.busca) abrirFilmes('Novidades'); }; caixaBusca.oninput=()=>{ clearTimeout(relogioBusca); relogioBusca=setTimeout(irBuscar,550); };
// o Enter busca e para aqui: sem isto ele também abria o título marcado na fila
caixaBusca.onkeydown=e=>{ if(e.key==='Enter'||e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); caixaBusca.blur(); if(e.key==='Enter') irBuscar(); } };
// as categorias: no computador quebram em mais linhas e aparecem todas; onde só rolam de lado, a ponta some aos poucos e uma seta diz que tem mais
const maisFiltros=[-1,1].map(d=>{ const n=d<0?'Ver as categorias anteriores':'Ver mais categorias', b=el('button',{className:'maisFiltros '+(d<0?'esq':'dir'),'aria-label':n,title:n,hidden:true,onclick:()=>$('filtros').scrollBy({left:d*$('filtros').clientWidth*.7,behavior:calmo?'auto':'smooth'})}); b.innerHTML=`<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${d<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`; return b; });
$('cabeca').append(...maisFiltros);
function pontasDosFiltros(){ const x=$('filtros'), resta=x.scrollWidth-x.clientWidth-x.scrollLeft, a=!x.hidden&&x.scrollLeft>6, b=!x.hidden&&resta>6; maisFiltros[0].hidden=!a; maisFiltros[1].hidden=!b; x.classList.toggle('temAntes',a); x.classList.toggle('temDepois',b); }
$('filtros').addEventListener('scroll',pontasDosFiltros,{passive:true}); new ResizeObserver(pontasDosFiltros).observe($('filtros')); new MutationObserver(()=>{ const x=$('filtros'), m=x.querySelector('[aria-pressed=true]'); if(m&&x.scrollWidth>x.clientWidth+6){ const r=m.getBoundingClientRect(), c=x.getBoundingClientRect(); if(r.left<c.left+44) x.scrollLeft-=c.left+44-r.left; else if(r.right>c.right-30) x.scrollLeft+=r.right-c.right+44; } pontasDosFiltros(); }).observe($('filtros'),{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed','hidden']});
function filtrosDoCatalogo(fs){ const x=$('filtros'); if(x.firstChild!==caixaBusca||x.children.length!==fs.length+1) x.replaceChildren(caixaBusca,...fs.map(f=>ficha(f,false,()=>{ caixaBusca.value=''; abrirFilmes(f); }))); [...x.children].slice(1).forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===Catalogo.cat.filtro))); }
function abrirFilmes(f,busca){ if(est.sec==='filmes'){ est.foco=0; est.tocou=false; } return Catalogo.buscar(f,busca,()=>{ if(est.sec!=='filmes'||est.tela!=='fila') return; porSubtitulo(); montarFiltros(); montarTrilho(true); if(linha().length) adiantar(); else cenaDaSecao(); }); }
function porSubtitulo(){ $('subSec').replaceChildren(subtitulo(),...(est.sec==='filmes'&&Catalogo.cat.capas?[' ',el('button',{id:'credito',textContent:'Capas: TMDB',onclick:()=>abrirFolha('Créditos',el('p',{textContent:'As capas e as imagens de filmes e séries vêm do TMDB (The Movie Database). Este produto não é endossado nem certificado pelo TMDB.'}),el('a',{href:'https://www.themoviedb.org',target:'_blank',rel:'noopener',textContent:'Abrir o TMDB'}))})]:[])); }
function montarSecao(){ const s=sec(); B.dataset.sec=s.id; B.dataset.lado=s.lado; $('nomeSec').textContent=s.titulo||s.nome; porSubtitulo(); $('breveNome').textContent=s.titulo||''; $('breveTexto').textContent=s.sub||''; montarFiltros(); montarTrilho(); telasDaSecao(); if(s.id==='filmes'&&Catalogo.ligado()&&(!Catalogo.cat.estado||Catalogo.cat.estado==='erro')) abrirFilmes('Novidades'); if((s.id==='eventos'||s.id==='noticias')&&(!Eventos.estado.status||Eventos.estado.status==='erro')) Eventos.carregar(()=>{ if(est.sec==='noticias') pintarNoticias('noticias'); else aoChegar('eventos')(); }); if(s.id==='nba'&&(!nba.estado||nba.estado==='erro')) abrirNBA(nba.iso||Fontes.hoje()); if(s.id==='lutas'&&(!luta.estado||luta.estado==='erro')) abrirLutas(); }
const aoChegar=id=>()=>{ if(est.sec!==id||est.tela!=='fila') return; porSubtitulo(); montarFiltros(); montarTrilho(true); if(linha().length) adiantar(); else cenaDaSecao(); };
function abrirNBA(iso){ est.foco=0; est.tocou=false; buscarDia(iso,aoChegar('nba'),nba); }
function abrirLutas(e){ est.foco=0; est.tocou=false; buscarLutas(e,aoChegar('lutas')); }
// a fila muda sozinha quando os jogos chegam, sem tirar a pessoa de onde está
function abrirDia(iso){ est.filtro.futebol=null; est.foco=0; buscarDia(iso,()=>{ Inicio.contar(); if(!['inicio','futebol'].includes(est.sec)||est.tela!=='fila') return; $('subSec').textContent=subtitulo(); montarFiltros(); montarTrilho(true); if(linha().length) adiantar(); else { parar(); cenaDaSecao(); } }); }

// ---------- fila de banners ----------
function montarTrilho(anima){ const t=$('trilho'), l=linha(); if(est.foco>=l.length) est.foco=0; const vazias=!l.length&&(['futebol','nba','lutas'].includes(est.sec)&&aberta().estado==='buscando'||est.sec==='filmes'&&Catalogo.cat.estado==='buscando'||est.sec==='eventos'&&Eventos.estado.status==='buscando')?6:0; t.replaceChildren(...l.map((it,i)=>{ const im=el('img',{alt:''}), b=el('button',{className:'capa',role:'option',title:'','aria-label':`${it.nome}. ${it.resumo}`,onclick:()=>{ if(arrastou) return; parar(); if(est.foco!==i) focar(i,true); abrirItem(it); }},im); b._img=im; b._it=it; vestirVazia(b,it); if(it.tipo==='jogo'||it.tipo==='evento') b.append(el('span',{className:'temVideo',textContent:'Vídeo'})); return b; }),...Array.from({length:vazias},()=>el('span',{className:'capa vaga'}))); if(anima) [...t.children].forEach((b,i)=>{ b.animate&&!calmo&&b.animate([{opacity:0},{opacity:1}],{duration:260,delay:i*24,fill:'backwards'}); }); desenharTrilho(true,est.tocou); vestirCapas(); }
// enquanto o banner é desenhado, a capa já mostra as cores e os escudos
function vestirVazia(b,it){ if(it.tipo==='jogo'){ const {casa,fora}=it.d; b.style.background=`linear-gradient(115deg,${casa.cor} 49.6%,${fora.cor} 50.4%)`; b.prepend(el('span',{className:'espera'},...[casa,fora].map(t=>t.escudo?el('img',{crossOrigin:'anonymous',src:ponte(t.escudo,320),alt:'',className:'ok',onerror(){ this.onerror=null; this.removeAttribute('crossorigin'); this.src=t.escudo; }}):null))); } else { b.style.background=`linear-gradient(160deg,${it.d.cor||'#24466e'},#0c131c 72%)`; b.prepend(el('span',{className:'nome',textContent:it.nome})); } }
// primeiro as capas à vista, depois as outras. Enquanto a foto não chega, a capa mostra as cores e os escudos; se ela demorar mais de 6 segundos, sai o Duelo de escudos
const ESPERA=6000; let relogioCapas; const esperaFoto=it=>it.tipo==='jogo'&&it.buscando&&performance.now()-(it.desde||(it.desde=performance.now()))<ESPERA;
const vezDaCapa=i=>{ const d=Math.abs(i-est.foco), vista=Math.max(2,Math.ceil(L.W/passo())); return d<vista?8-d/vista:4-Math.min(3,d*.1); };
// filmes: a capa aparece na fila assim que chega, e o banner pronto entra por cima. Vêm duas por vez, da mais perto do foco para fora, e param enquanto há um título aberto:
// trinta de uma vez, em internet lenta, atrasavam justamente as que estão na tela
let postersIndo=0; const temPoster=it=>it.tipo==='filme'&&!!it.f.cartazMeio;
function porPosters(){ if(est.tela!=='fila') return; const bs=[...$('trilho').children]; while(postersIndo<2){ let b=null, melhor=9; bs.forEach((x,i)=>{ const d=Math.abs(i-est.foco); if(x._it&&temPoster(x._it)&&!x._poster&&d<melhor){ melhor=d; b=x; } }); if(!b) return; postersIndo++; const it=b._it, im=el('img',{className:'poster',crossOrigin:'anonymous',alt:''}); let fim; b._poster=new Promise(r=>fim=r); const acabou=ok=>{ if(!fim) return; if(ok) im.classList.add('ok'); fim(); fim=null; postersIndo--; pintarCapa(b); porPosters(); };
  im.onload=()=>acabou(true); im.onerror=()=>{ if(/tmdb/.test(im.src)&&!im._outra){ im._outra=true; im.src=ponte(it.f.cartazMeio); } else acabou(false); }; im.src=it.f.cartazMeio; b.insertBefore(im,b._img); } }
function pintarCapa(b){ const i=[...$('trilho').children].indexOf(b); if(i>=0) capa(b._it,vezDaCapa(i)).then(async u=>{ if(!u||b._img.src===u) return; const n=new Image; n.src=u; try{ await n.decode(); }catch(e){} b._img.src=u; b._img.classList.add('ok'); }); }
function vestirCapas(){ clearTimeout(relogioCapas); const bs=[...$('trilho').children].filter(b=>b._it); if(bs.some(b=>esperaFoto(b._it))) relogioCapas=setTimeout(()=>est.tela==='fila'&&vestirCapas(),ESPERA/3); bs.forEach(b=>!esperaFoto(b._it)&&(!temPoster(b._it)||pronto[`capa|${versao(b._it)}`]||b._poster)&&(b._poster||Promise.resolve()).then(()=>pintarCapa(b))); porPosters(); }
const passo=()=>L.cw+Math.max(10,L.u*1.5), CRESCE=1.24; let puxao=0, arrastou=false;
// onde a fila está. Passar o mouse só marca o banner: a fila não sai do lugar, senão outro banner entra embaixo do mouse parado e ela corre sozinha até o fim.
// Quem anda com a fila é o dedo, o arrasto, a seta e o teclado
let rolo=0; const maxRolo=()=>Math.max(0,$('trilho').children.length*passo()+L.cw*(CRESCE-1)-(L.W-2*L.m)), aVista=i=>{ const x=i*passo()-rolo; return x>-2&&x+L.cw*CRESCE<L.W-L.m; }, cabem=()=>Math.max(1,Math.floor((L.W-2*L.m-L.cw*(CRESCE-1))/passo()));
function desenharTrilho(seco,fica){ const t=$('trilho'), g=passo(), extra=L.cw*(CRESCE-1), n=t.children.length; if(!n){ rolo=0; setas(); $('legenda').replaceChildren(); return; } const max=maxRolo(), alvo=Math.min(est.foco*g,max), x=rolo=fica&&Math.abs(est.foco*g-rolo)<L.W?Math.min(rolo,max):alvo; setas(); if(seco) t.style.transition='none'; t.style.transform=`translate3d(${L.m-x+puxao}px,0,0)`; [...t.children].forEach((b,i)=>{ b.style.transform=`translate3d(${i*g+(i>est.foco?extra:0)}px,0,0) scale(${i===est.foco?CRESCE:1})`; b.setAttribute('aria-selected',String(i===est.foco)); b.tabIndex=i===est.foco?0:-1; }); if(seco){ t.getBoundingClientRect(); t.style.transition=''; } const it=linha()[est.foco]; $('legenda').replaceChildren(...(it?[el('b',{textContent:it.nome}),el('span',{textContent:it.resumo})]:[])); }
let relogioFoco; function focar(i,leve){ const l=linha(); if(!l.length) return; i=Math.max(0,Math.min(l.length-1,i)); if(!leve) parar(); if(i===est.foco&&est.tocou){ if(!leve) desenharTrilho(); return; } est.foco=i; est.tocou=true; folga(300); desenharTrilho(false,leve); porPosters(); clearTimeout(relogioFoco); relogioFoco=setTimeout(()=>{ if(esperaFoto(l[i])) return; cenaDoItem(l[i]); if(!PE) return peca(l[i],est.formato,4.5); /* no celular o banner grande só é adiantado quando a pessoa para nele */ relogioFoco=setTimeout(()=>{ if(emFoco()===l[i]) peca(l[i],est.formato,4.5); },900); },PE?220:90); }
emFoco=()=>est.tela!=='fila'?est.item:linha()[est.foco];
// o mouse marca o banner só quando ele se mexe de verdade
{ let ux=-1,uy=-1; $('trilho').addEventListener('pointermove',e=>{ if(e.pointerType!=='mouse'||e.buttons||est.tela!=='fila'||e.clientX===ux&&e.clientY===uy) return; ux=e.clientX; uy=e.clientY; const t=$('trilho'), b=e.target.closest('.capa'), i=b&&b._it?[...t.children].indexOf(b):-1; if(i===t._i) return; clearTimeout(t._h); t._i=i; if(i>=0) t._h=setTimeout(()=>{ if(est.tela==='fila'&&t.children[i]===b) focar(i,true); },110); }); $('janela').addEventListener('pointerleave',()=>{ const t=$('trilho'); clearTimeout(t._h); t._i=-1; }); }
// setas nas pontas, para quem está no computador
const pontas=[['filaAntes','Ver os anteriores','M15 5l-7 7 7 7',-1],['filaDepois','Ver os próximos','M9 5l7 7-7 7',1]].map(([id,n,d,s])=>{ const b=el('button',{id,className:'ponta','aria-label':n,title:n,hidden:true,onclick:()=>{ const g=passo(); focar(s>0?Math.floor(rolo/g+.01)+cabem():Math.ceil(rolo/g-.01)-cabem()); }}); b.innerHTML=`<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`; b.addEventListener('pointerdown',e=>e.stopPropagation()); return b; }); $('janela').append(...pontas);
function setas(){ if(typeof pontas==='undefined') return; pontas[0].hidden=rolo<2; pontas[1].hidden=rolo>maxRolo()-2; }

// arrastar com o dedo ou o mouse
{ let x0=0,y0=0,id=null,t0=0; const j=$('janela'); j.addEventListener('pointerdown',e=>{ if(est.tela!=='fila') return; id=e.pointerId; x0=e.clientX; y0=e.clientY; t0=performance.now(); arrastou=false; });
  addEventListener('pointermove',e=>{ if(e.pointerId!==id) return; const d=e.clientX-x0; if(!arrastou&&Math.abs(d)<8) return; if(!arrastou){ arrastou=true; parar(); $('trilho').style.transition='none'; } puxao=d; $('trilho').style.transform=`translate3d(${L.m-rolo+d}px,0,0)`; });
  const fim=e=>{ if(e.pointerId!==id) return; id=null; if(!arrastou) return; $('trilho').style.transition=''; const d=puxao, v=d/(performance.now()-t0), n=Math.round((-d-v*140)/passo())||(Math.abs(d)>40?-Math.sign(d):0); puxao=0; if(n) focar(Math.round(rolo/passo())+n); else desenharTrilho(false,true); setTimeout(()=>arrastou=false,60); }; addEventListener('pointerup',fim); addEventListener('pointercancel',fim); }

// ---------- abrir, personalizar, voltar ----------
const capaAtual=()=>[...$('trilho').children].find(b=>b._it===est.item);
const caixa=e=>{ const r=e.getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height}; };
let vezPeca=0;
async function abrirItem(it,origem){ parar(); est.item=it; est.tocou=true; if(it.tipo==='evento'&&typeof Movimento!=='undefined'&&Movimento.temModos(it)&&Movimento.existe) est.modo='movimento'; folga(520); preencher(it); soltarAlcas(); const p=$('peca'), c=origem||capaAtual(), de=c?caixa(c):null, meu=++vezPeca; const visivel=est.tela!=='fila'; est.tela='detalhe';
  const u=it.tipo==='salvo'?it.capa||it.url:pronto[pecaChave(it,est.formato)]||pronto[`capa|${versao(it)}`]; Movimento.sair(); Movimento.marcar(); p.src=u||'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; $('giro').classList.toggle('vista',!u); p.alt=`Banner ${it.nome}`; p.classList.toggle('desenhando',!u);
  B.classList.toggle('salvo',it.tipo==='salvo'); $('ajustar').textContent=it.tipo==='salvo'?'Apagar':'Personalizar'; medirTitulo(); if(de&&!visivel){ p.style.transition='none'; const f=razao(est.formato), h=de.h,w=h*f; colocar({x:de.x+(de.w-w)/2,y:de.y,w,h}); p.style.opacity=1; p.getBoundingClientRect(); p.style.transition=''; c.classList.add('oculta'); }
  B.dataset.tela='detalhe'; p.style.opacity=1; Movimento.atualizarCotaPill(); colocar(lugarPeca()); posicionarGiro(); mostrarPaginas(); if(it.tipo==='salvo') return Movimento.salvo(it); if(it.completar) it.completar().then(ok=>{ if(ok&&!it._cheio){ it._cheio=true; avisarMudanca(it); } }); if(it.tipo==='filme'&&it.completar&&!it._cheio){ capa(it,9.5); const g=it.d.modelo==='cartaz'?it.f.cartaz:it.f.fundo; await Promise.all([Promise.race([it.completar(),dorme(1500)]),g&&Promise.race([fetch(g).then(r=>r.blob()).catch(()=>0),dorme(6000)])]); if(meu!==vezPeca) return; } mostrarPrevia(it,9.5,()=>meu===vezPeca); cenaDoItem(it); const n=await peca(it,est.formato,9); if(meu===vezPeca&&n){ p.classList.remove('desenhando'); $('giro').classList.remove('vista'); await trocarPeca(n); porAlcas(); Movimento.preparar(); } if(emMov(it)) return; const outros=()=>FORMATOS.forEach(f=>f[0]!==est.formato&&peca(it,f[0],1)); if(!PE) return outros(); setTimeout(()=>{ if(meu===vezPeca&&est.item===it&&est.tela==='detalhe'&&!emMov(it)) outros(); },4000); }
async function mostrarPrevia(it,pressa,vale){ const f=est.formato, serve=()=>vale()&&est.item===it&&est.formato===f&&!pronto[pecaChave(it,f)], u=await previa(it,f,pressa); if(!u||!serve()) return; const p=$('peca'); if(p.src!==u){ const i=new Image; i.src=u; try{ await i.decode(); }catch(e){} if(!serve()) return; p.src=u; } p.classList.remove('desenhando'); }
async function trocarPeca(u){ const p=$('peca'); if(p.src===u) return; const i=new Image; i.src=u; try{ await i.decode(); }catch(e){} p.src=u; p.decode&&await p.decode().catch(()=>0); }
function preencher(it){ $('dComp').replaceChildren(...[it.compLogo?el('img',{src:it.compLogo,alt:''}):null,it.comp+(it.tipo==='filme'&&!it.f.real?' de exemplo':'')].filter(Boolean)); $('dNome').textContent=it.nome; $('dSin').textContent=PE&&it.tipo==='filme'?'':it.sin||''; /* no celular a sinopse já está inteira no banner, logo acima */ $('dDados').replaceChildren(...it.dados.filter((d,i)=>!(PE||L.curta)||i<3).map(([k,v])=>el('div',{},el('dt',{textContent:k}),el('dd',{textContent:v})))); }
function personalizar(){ if(est.item.tipo==='salvo') return apagarSalvo(est.item); if(est.tela==='painel') return voltarPara('detalhe'); soltarAlcas(); est.tela='painel'; Movimento.sair(); folga(480); medirTitulo(); montarPainel(); $('opcoes').getBoundingClientRect(); B.dataset.tela='painel'; $('painel').setAttribute('aria-hidden','false'); $('ajustar').textContent='Pronto'; colocar(lugarPeca()); mostrarPaginas(); porAlcas(); }
function voltarPara(t,seco){ if(t==='fila') setTimeout(porPosters,450); folga(420); soltarAlcas(); fecharMenu(); if(t==='detalhe'){ est.tela='detalhe'; B.dataset.tela='detalhe'; $('painel').setAttribute('aria-hidden','true'); $('ajustar').textContent='Personalizar'; medirTitulo(); colocar(lugarPeca()); mostrarPaginas(); porAlcas(); Movimento.preparar(); return; }
  Movimento.sair(); const it=est.item, c=capaAtual(), p=$('peca'), v=++vezPeca; est.tela='fila'; B.dataset.tela='fila'; mostrarPaginas(); if(it.tipo==='jogo'||it.tipo==='lista') $('subSec').textContent=subtitulo(); $('painel').setAttribute('aria-hidden','true'); vestirCapas();
  if(c&&!seco&&!B.classList.contains('lendo')){ const h=L.ch*CRESCE, w=h*razao(est.formato), x=L.m-rolo+est.foco*passo(); colocar({x:x+(L.cw*CRESCE-w)/2,y:L.H-L.bt-h,w,h}); setTimeout(()=>{ if(v!==vezPeca) return; c.classList.remove('oculta'); p.style.opacity=0; },TEMPO*.92); } else { p.style.opacity=0; [...$('trilho').children].forEach(b=>b.classList.remove('oculta')); }
  setTimeout(()=>{ if(v===vezPeca) [...$('trilho').children].forEach(b=>b.classList.remove('oculta')); },TEMPO+60); }
const voltar=()=>est.tela==='painel'?voltarPara('detalhe'):est.tela==='detalhe'?voltarPara('fila'):est.sec!=='inicio'?Inicio.voltar():0, voltarUm=voltar;
$('voltar').onclick=voltar; $('ajustar').onclick=personalizar;

// formatos
const pino=el('i'); $('formatos').append(...FORMATOS.map(([k,n])=>el('button',{textContent:n,id:'f_'+k,onclick:()=>porFormato(k)})),pino);
function marcarFormato(){ FORMATOS.forEach(([k],i)=>{ $('f_'+k).setAttribute('aria-pressed',String(k===est.formato)); if(k===est.formato) pino.style.transform=`translateX(${i*100}%)`; }); }
async function porFormato(f){ if(f===est.formato||est.item.tipo==='salvo') return; soltarAlcas(); Movimento.sair(); if(est.item.pagina>=paginasDe(est.item,f).length) est.item.pagina=0; const p=$('peca'), it=est.item, v=++vezPeca; est.formato=f; guarda.gravar('formato',f); marcarFormato(); const antes=previa(it,f,9.5), cheia=peca(it,f,9), u=await antes||await cheia; if(v!==vezPeca||!u) return; const i=new Image; i.src=u; try{ await i.decode(); }catch(e){} if(v!==vezPeca) return; const de=caixa(p); p.src=u; if(!calmo){ p.style.transition='none'; colocar({x:de.x,y:de.y,w:de.w,h:de.h}); p.getBoundingClientRect(); p.style.transition=''; } folga(400); colocar(lugarPeca()); mostrarPaginas(); const n=await cheia; if(v!==vezPeca||!n) return; await trocarPeca(n); porAlcas(); Movimento.preparar(); }

// enquanto a imagem nova não chega, a antiga escurece e aparece um sinal de que está trocando
let vezDes=0, depois=null; async function redesenhar(){ const it=est.item,v=++vezDes,p=$('peca'); soltarAlcas(); Movimento.sair(); p.classList.add('desenhando'); $('giro').classList.add('vista'); posicionarGiro(); mostrarPrevia(it,10.5,()=>v===vezDes); const u=await peca(it,est.formato,10); if(v!==vezDes) return; p.classList.remove('desenhando'); $('giro').classList.remove('vista'); if(est.item===it&&u) await trocarPeca(u); const d=depois; depois=null; if(est.item===it&&est.tela!=='fila'){ mostrarPaginas(); porAlcas(); Movimento.preparar(); if(d) setTimeout(()=>{ if(v===vezDes) d(); else depois=depois||d; },700); } }
const posicionarGiro=()=>{ const r=lugarPeca(); $('giro').style.transform=`translate3d(${r.x+r.w/2}px,${r.y+r.h/2}px,0)`; };
// o Jogos do dia com muitos jogos sai em mais de uma imagem
function mostrarPaginas(){ const it=est.item, n=it&&est.tela!=='fila'&&it.tipo==='lista'?paginasDe(it).length:1, g=$('paginas'); g.hidden=n<2; if(n<2) return; const r=lugarPeca(); g.style.transform=`translate3d(${r.x+r.w/2}px,${r.y+r.h-58}px,0) translateX(-50%)`; $('pagTexto').textContent=`${(it.pagina||0)+1} de ${n}`; }
const virar=n=>{ const it=est.item, t=paginasDe(it).length; it.pagina=((it.pagina||0)+n+t)%t; redesenhar(); }; $('pagAntes').onclick=()=>virar(-1); $('pagDepois').onclick=()=>virar(1);
// quando as fotos de um jogo chegam, a capa e o banner aberto trocam sozinhos
aoMudar.push(it=>{ vestirCapas(); if(est.item===it&&est.tela!=='fila'){ preencher(it); medirTitulo(); colocar(lugarPeca()); redesenhar(); cenaDoItem(it); if(est.tela==='painel') montarPainel(); } else if(est.tela==='fila'&&est.tocou&&linha()[est.foco]===it){ cenaDoItem(it); peca(it,est.formato,4.5); } });

// o que pode esperar (notícias, imagens das outras seções, cenas) só começa depois das capas à vista
const aposCapas=async()=>{ const t=performance.now(); for(;;){ await dorme(400); const bs=[...$('trilho').children].slice(0,3), l=performance.now()-t; if(l>15000||(l>1500&&aberta()&&aberta().estado!=='buscando'&&bs.every(b=>!b._it||b._img.classList.contains('ok')))) return; } };

// ---------- notícias (só na seleção lá em cima, sem mosaico de notícia) ----------
let noticiasFut=[];
const fmtHoraNot=q=>{ try{ return new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}).format(new Date(q)); }catch{ return ''; } };
function pintarNoticias(secId=est.sec){
  const evs=(typeof Eventos!=='undefined'?Eventos.noticias():[]).map(n=>({...n,cat:n.programa||'Realities'}));
  const futs=(noticiasFut||[]).map(n=>({...n,cat:'Esportes',fonte:n.fonte||'ESPN Brasil'}));
  let lista=[];
  if(secId==='eventos') lista=evs;
  else if(secId==='futebol') lista=futs;
  else {
    const f=est.filtro.noticias||'Todas';
    if(f==='Esportes') lista=futs;
    else if(f==='BBB'||f==='A Fazenda') lista=evs.filter(n=>n.programa===f);
    else if(f==='Realities') lista=evs;
    else lista=[...evs,...futs].sort((a,b)=>String(b.quando||'').localeCompare(String(a.quando||'')));
  }
  $('noticias').replaceChildren(...(lista.length?lista.slice(0,20).map(n=>el('a',{href:n.link,target:'_blank',rel:'noopener'},n.titulo,el('small',{textContent:`${n.cat?n.cat+' · ':''}${n.fonte||'Fonte oficial'}, ${fmtHoraNot(n.quando)}`})))
    :[el('p',{textContent:'Atualizando notícias oficiais (ESPN, gshow, Record e PlayPlus)...'})]));
}
aposCapas().then(()=>Fontes.noticias()).then(ns=>{ noticiasFut=ns||[]; if(est.sec==='noticias'||(est.sec==='futebol'&&est.filtro.futebol==='Notícias')) pintarNoticias(est.sec); }).catch(()=>{ if(est.sec==='futebol'&&est.filtro.futebol==='Notícias') $('noticias').replaceChildren(el('p',{textContent:'Não consegui abrir as notícias agora.'})); });

const parar=()=>0;

// ---------- teclado, roda do mouse e dedo ----------
addEventListener('keydown',e=>{ if(B.classList.contains('folha')){ if(e.key==='Escape') fecharFolha(); return; } if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&e.key!=='Escape') return; const k=e.key, i=SECOES.findIndex(s=>s.id===est.sec); if(est.sec==='inicio'&&est.tela==='fila'){ if(k==='Escape'&&Inicio.amostra) Inicio.fecharAmostra(); else if(k.startsWith('Arrow')&&document.activeElement===B){ const p=document.querySelector('.mz-painel'); p&&p.focus({preventScroll:true}); } return; } if(k==='Escape'||k==='Backspace'){ e.preventDefault(); return voltar(); } if(est.tela!=='fila') return; if(k.startsWith('Arrow')&&document.activeElement!==B) document.activeElement.blur(); if(k==='ArrowRight'){ e.preventDefault(); porTecla(1); } else if(k==='ArrowLeft'){ e.preventDefault(); porTecla(-1); } else if(k==='ArrowDown'||k==='PageDown'){ e.preventDefault(); if(SECOES[i+1]) irPara(SECOES[i+1].id); } else if(k==='ArrowUp'||k==='PageUp'){ e.preventDefault(); if(SECOES[i-1]) irPara(SECOES[i-1].id); } else if(k==='Enter'&&(document.activeElement===B||document.activeElement.classList.contains('capa'))){ e.preventDefault(); const it=linha()[est.foco]; if(it) abrirItem(it); } });
// pelo teclado a fila desliza com o marcado, como antes; se o mouse marcou outro no meio dela, só anda quando o próximo não está à vista
function porTecla(d){ const i=est.foco+d; focar(i,Math.abs(rolo-Math.min(est.foco*passo(),maxRolo()))>2&&aVista(i)); }
let trava=0; addEventListener('wheel',e=>{ if(est.tela!=='fila'||est.sec==='inicio'||B.classList.contains('folha')||e.ctrlKey) return; const n=performance.now(); if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){ if(n<trava||Math.abs(e.deltaX)<12) return; trava=n+230; return focar(Math.round(rolo/passo())+Math.sign(e.deltaX)); } if(n<trava||Math.abs(e.deltaY)<14) return; const s=SECOES[SECOES.findIndex(s=>s.id===est.sec)+Math.sign(e.deltaY)]; if(s){ trava=n+640; irPara(s.id); } },{passive:true});
{ let y0,x0; addEventListener('touchstart',e=>{ y0=e.touches[0].clientY; x0=e.touches[0].clientX; },{passive:true}); addEventListener('touchend',e=>{ if(est.tela!=='fila'||est.sec==='inicio'||B.classList.contains('folha')||y0==null||/INPUT/.test(document.activeElement.tagName)) return; const d=e.changedTouches[0].clientY-y0, dx=e.changedTouches[0].clientX-x0; y0=null; if(Math.abs(d)<70||Math.abs(d)<Math.abs(dx)*1.6) return; const s=SECOES[SECOES.findIndex(s=>s.id===est.sec)+(d<0?1:-1)]; if(s) irPara(s.id); },{passive:true}); }
let relogioTam; addEventListener('resize',()=>{ const p=PE; medir(); if(p!==PE){ clearTimeout(relogioTam); relogioTam=setTimeout(()=>{ if(est.item) preencher(est.item); medir(); est.tela!=='fila'||est.tocou&&linha().length?cenaDoItem(est.item&&est.tela!=='fila'?est.item:linha()[est.foco]):cenaDaSecao(); },120); } });

