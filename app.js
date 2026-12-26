const $=id=>document.getElementById(id), ler=(k,p)=>{ try{ return JSON.parse(localStorage.getItem('gb2m_'+k))??p; }catch(e){ return p; } }, gravar=(k,v)=>{ try{ localStorage.setItem('gb2m_'+k,JSON.stringify(v)); }catch(e){} };
let d=null, atual=null, formato='story', vez=0, estadio=null, fontesOk=null, cards=[];
const el=(t,p={},...f)=>{ const e=Object.assign(document.createElement(t),p); e.append(...f); return e; };

function preparar(){ fontesOk=fontesOk||Promise.all(['900 expanded 60px Archivo','600 expanded 40px Archivo','500 expanded 40px Archivo','700 40px Archivo',...Banner.LETRAS].map(f=>document.fonts.load(f,'AÇ7').catch(()=>0)));
  estadio=estadio||Fontes.imagem((window.PRONTO||{}).estadio||SITES.estadio);
  return Promise.all([fontesOk,estadio]); }
SITES.efeitos.forEach(o=>Banner.novoEfeito(o.nome,null,o));
SITES.fundos.forEach(o=>Banner.novoFundo(o.nome,null,o));
// Fundos e efeitos em imagem abrem só quando pedidos, para a página carregar rápido
async function porFundo(e,n){ e.fundo=n%Banner.FUNDOS.length; const x=Banner.fundoExtra(e.fundo); if(x&&!x.img) x.img=await Fontes.imagem(x.o.url); return Banner.FUNDOS[e.fundo]; }
const EFEITO_PADRAO=Math.max(0,Banner.EFEITOS.findIndex(e=>e.energia)); // escolha do Pedro em 26/12: Corte de energia em todos, desde o começo
async function porEfeito(e,n){ e.efeito=n%Banner.EFEITOS.length; const f=Banner.EFEITOS[e.efeito]; if(f.url&&!f.pronto){ const i=await Fontes.imagem(f.url); if(i) Banner.novoEfeito(f.nome,i,f.opcoes); } return f.nome; }
// tela de ajuste: a base (sem a marca) fica guardada, e a marca entra por cima
let baseAj=null, marcaAj=null; const comBase=()=>{ const v=$('cv'); v.width=baseAj.width; v.height=baseAj.height; const x=v.getContext('2d'); x.drawImage(baseAj,0,0); return x; };
const pintar=()=>{ if(!d) return; baseAj=baseAj||document.createElement('canvas'); d.cliente=visao(d); marcaAj=Banner.util.semMarca(()=>Banner.desenhar(baseAj,d,formato)); marcar1(); };
const marcar1=()=>{ if(!d||!marcaAj) return; d.cliente=visao(d); const l=marcaAj.desenhar(comBase()); porAlcas($('palco'),{d,W:baseAj.width,H:baseAj.height,l,marca:marcaAj,semMarca:async()=>{ comBase(); },refazer:async()=>marcar1()}); };
let quadro=0; const repintar=()=>{ cancelAnimationFrame(quadro); quadro=requestAnimationFrame(pintar); };
const cliente={logo:null,telefone:'',redes:{},lugares:{},livre:false,faixa:false,patroc:[]}; // um só para todos os banners
// o lugar da logo e do telefone é guardado por tipo de banner
const TIPO_BANNER={confronto:'todos os confrontos',duelo:'todos os Duelos de escudos',lista:'todos os Jogos do dia'}, tipoDe=e=>e.grupos?'lista':TIPO_BANNER[e.modelo]?e.modelo:'confronto';
const visao=e=>{ const g=cliente.lugares[tipoDe(e)]||{}, l={}; for(const k in g) l[k]={...g[k],livre:cliente.livre}; return {...cliente,lugar:l}; };
const opcoesDeCor={colorido:ler('colorido',false)}; // fundo escuro ou colorido: vale para todos
const respiro=()=>new Promise(r=>setTimeout(r,0));

// ---------- a lista já sai com os banners prontos ----------
async function abrirDia(iso){
  const v=++vez; cards=[]; $('data').value=iso; $('lista').replaceChildren(); $('avisoJogos').textContent='Buscando os jogos';
  try{ const js=await Fontes.jogos(iso); if(v!==vez) return;
    $('avisoJogos').textContent=js.length?`${js.length} ${js.length===1?'jogo':'jogos'}`:'Nenhum jogo nos campeonatos acompanhados nesta data. Escolha outro dia ou monte o confronto abaixo.';
    $('lista').append(...js.map(j=>novoCard(j).no));
    if(js.length) abrirLista(js,iso,v);
    const todos=cards.filter(c=>!c.lista), c=[...todos], f=[...todos]; await Promise.all([0,1,2].map(async()=>{ while(c.length&&v===vez){ const x=proximo(c); try{ await montar(x,v); }catch(e){ x.st.textContent='Não consegui montar este banner.'; } } }));
    await Promise.all([0,1,2,3].map(async()=>{ while(f.length&&v===vez) await fotografar(proximo(f),v); }));
  }catch(e){ if(v===vez) $('avisoJogos').textContent='Não consegui buscar os jogos agora. Confira a internet e toque no dia de novo.'; }
}
// espaço escuro, já no tamanho do formato, enquanto o banner não fica pronto
const vaga=c=>{ const F=Banner.FORMATOS[formato]; c.img.width=F.w; c.img.height=F.h; c.img.src=`data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='${F.w}' height='${F.h}'/>`; };
// monta antes os jogos que estão na tela
const proximo=l=>l.splice(Math.max(0,l.findIndex(c=>{ const r=c.no.getBoundingClientRect(); return r.bottom>0&&r.top<innerHeight*1.3; })),1)[0];
function novoCard(j){
  const c={jogo:j,d:null,pronto:false}; c.img=el('img',{alt:`${j.casa.nome} x ${j.fora.nome}`}); vaga(c); c.st=el('p',{className:'st',textContent:'Na fila'});
  const b=(t,f,cl='')=>{ const x=el('button',{textContent:t,disabled:true,className:cl}); x.onclick=e=>{ if(!cl) c.mexeu=true; return f(e); }; return x; };
  const av=t=>{ if(t) c.st.textContent=t; else situacao(c); };
  c.bts=[b('Outro fundo',async()=>{ await porFundo(c.d,c.d.fundo+1); mostrar(c); }),b('Outro modelo',async()=>{ trocarModelo(c.d); await fundoDoDuelo(c.d); await mostrar(c); situacao(c); }),b('Outro efeito',async()=>{ await porEfeito(c.d,c.d.efeito+1); mostrar(c); }),b('Estilo do nome',()=>{ c.d.nomes=(c.d.nomes+1)%Banner.NOMES.length; mostrar(c); }),b('Baixar',()=>baixar(c.d,[formato],av),'cheio'),b('Os 3 formatos',()=>baixar(c.d,Object.keys(Banner.FORMATOS),av)),b('Ajustar',()=>abrirAjuste(c))];
  c.palco=el('div',{className:'palcoCard'},c.img); c.fotos=el('div',{className:'trocaFotos',hidden:true}); c.no=el('article',{className:'card'},el('h3',{textContent:j.comp}),c.palco,c.st,c.fotos,el('div',{className:'fila'},...c.bts)); cards.push(c); return c;
}
// o Duelo pede um estádio atrás: no fundo comum, abre o Estádio à noite
const fundoDoDuelo=async e=>{ if(e.modelo==='duelo'&&!e.fundo) await porFundo(e,Banner.FUNDOS.indexOf('Estádio à noite')); };
const trocarModelo=e=>{ const l=Banner.modelosPara(e), i=l.findIndex(m=>m.id===e.modelo); e.modelo=l[(i+1)%l.length].id; return Banner.MODELOS.find(m=>m.id===e.modelo).nome; };
let tmp=document.createElement('canvas');
async function mostrar(c,soMarca){ if(c.d) try{ await pintarCard(c,soMarca); }catch(e){ tmp=document.createElement('canvas'); if(c.d.efeito){ c.d.efeito=0; return mostrar(c); } c.st.textContent='Não consegui desenhar este banner. Toque em Ajustar e troque a foto.'; } }
const daLista=e=>e.modelo==='faixas'?Banner.lista:Banner.neon, paginas=(e,f)=>daLista(e).paginas(e.grupos,f);
const desenho=(cv,e,f,p=0)=>{ e.cliente=visao(e); return e.grupos?daLista(e).desenhar(cv,e,f,p):Banner.desenhar(cv,e,f); };
const camada=document.createElement('canvas'), paraFoto=cv=>new Promise(r=>cv.toBlob(r,'image/jpeg',.92)), trocarUrl=(c,k,b)=>{ const a=c[k]; c[k]=URL.createObjectURL(b); if(a) setTimeout(()=>URL.revokeObjectURL(a),4e3); return c[k]; };
// só na lista o desenho muda conforme a logo está ou não no topo; nos outros, a base é a mesma
const chaveBase=c=>[formato,c.pag||0,c.lista&&(!!cliente.logo&&!((((cliente.lugares.lista||{}).logo)||{}).x!=null))].join();
// Desenha a base uma vez e põe a marca por cima. soMarca: aproveita a base guardada, sem redesenhar o banner
async function pintarCard(c,soMarca){ if(c.lista) c.pag=Math.min(c.pag,Math.max(0,paginas(c.d,formato).length-1)); const ch=chaveBase(c), n=c.vezP=(c.vezP||0)+1; let p;
  if(soMarca) await c.baseP; if(soMarca&&c.base&&c.chave===ch&&c.marca){ const i=new Image(); i.src=c.base; try{ await i.decode(); p=document.createElement('canvas'); p.width=i.naturalWidth; p.height=i.naturalHeight; p.getContext('2d').drawImage(i,0,0); }catch(e){ p=null; } if(n!==c.vezP) return; }
  if(!p){ c.marca=Banner.util.semMarca(()=>desenho(tmp,c.d,formato,c.pag)); c.tam=[tmp.width,tmp.height]; c.chave=ch; p=document.createElement('canvas'); p.width=720; p.height=Math.round(tmp.height*720/tmp.width); const x=p.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(tmp,0,0,p.width,p.height); const m=p; if(c.base){ URL.revokeObjectURL(c.base); c.base=null; } c.baseP=paraFoto(m).then(b=>{ if(n===c.vezB) trocarUrl(c,'base',b); }); c.vezB=n; }
  const [W,H]=c.tam; c.d.cliente=visao(c.d); camada.width=W; camada.height=H; const l=c.marca.desenhar(camada.getContext('2d')), t=document.createElement('canvas'); t.width=p.width; t.height=p.height; const x=t.getContext('2d'); x.drawImage(p,0,0); x.imageSmoothingQuality='high'; x.drawImage(camada,0,0,t.width,t.height);
  const f=await paraFoto(t); if(n!==c.vezP) return; const u=trocarUrl(c,'url',f); c.img.width=p.width; c.img.height=p.height; await porFigura(c.img,u);
  porAlcas(c.palco,{d:c.d,W,H,l,marca:c.marca,semMarca:async()=>{ await c.baseP; if(c.base) await porFigura(c.img,c.base); },refazer:()=>mostrar(c,true)}); }
const porFigura=async(img,u)=>{ const i=new Image(); i.src=u; try{ await i.decode(); }catch(e){} img.src=u; };
// ---------- Jogos do dia: um banner só com a lista, por campeonato ----------
// a cor mais viva e presente na logo do cliente; logo cinza, preta ou branca não decide nada
function corDaLogo(i){ if(!i) return null; try{ const n=60, c=el('canvas',{width:n,height:n}), x=c.getContext('2d'); x.drawImage(i,0,0,n,n); const p=x.getImageData(0,0,n,n).data, g={}; let cheios=0; for(let k=0;k<p.length;k+=4){ if(p[k+3]<150) continue; cheios++; const [r,q,b]=[p[k],p[k+1],p[k+2]], M=Math.max(r,q,b), D=M-Math.min(r,q,b); if(D<70||D/M<.45) continue; const h=((M===r?((q-b)/D+6)%6:M===q?(b-r)/D+2:(r-q)/D+4)*2)|0, o=g[h]=g[h]||[0,0,0,0,0], w=D/255; o[0]+=w; o[1]++; [r,q,b].forEach((a,u)=>o[u+2]+=a*w); }
  const o=Object.values(g).sort((a,b)=>b[0]-a[0])[0]; return o&&o[1]>cheios*.02?'#'+o.slice(2).map(a=>Math.round(a/o[0]).toString(16).padStart(2,'0')).join(''):null; }catch(e){ return null; } }
const miniatura=i=>{ if(!i) return null; const k=Math.min(1,240/Math.max(i.naturalWidth,i.naturalHeight)), c=el('canvas',{width:Math.round(i.naturalWidth*k),height:Math.round(i.naturalHeight*k)}), x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(i,0,0,c.width,c.height); return c; }; // são muitos escudos: guarda só o tamanho usado
async function abrirLista(js,iso,v){
  const fora=new Set(ler('campFora',[])), canais=ler('canais',{}), itens=[...js].sort((a,b)=>new Date(a.data)-new Date(b.data)).map(j=>{ const t=x=>({nome:x.nome,cor:x.cor,img:null}); return {id:j.id,comp:j.comp,logoUrl:j.compLogo,urls:[j.casa.escudo,j.fora.escudo],casa:t(j.casa),fora:t(j.fora),hora:Fontes.quando(j.data).split(' ').pop(),ord:+new Date(j.data),canal:canais[j.id]||'',sim:!fora.has(j.comp)}; });
  const comps=[...new Set(js.map(j=>j.comp))], logos={}, c={lista:true,pag:0,d:{grupos:[],data:new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'}).format(new Date(iso+'T12:00:00Z')),modelo:ler('modeloLista','neon'),cor:'#19e35a',fundo:0,efeito:EFEITO_PADRAO,nomes:NOME_PADRAO,cliente,colorido:opcoesDeCor.colorido}};
  const agrupar=()=>{ c.d.grupos=comps.map(k=>({comp:k,logo:logos[k]||null,itens:itens.filter(i=>i.comp===k&&i.sim)})).filter(g=>g.itens.length); }, ver=async()=>{ agrupar(); vazio(); await mostrar(c); situacao(c); };
  const vazio=()=>{ const n=c.d.grupos.length>0; c.bts.forEach(b=>b.disabled=!n); };
  const b=(t,f,cl='')=>{ const x=el('button',{textContent:t,className:cl,disabled:true}); x.onclick=f; return x; }, av=t=>{ if(t) c.st.textContent=t; else situacao(c); };
  c.img=el('img',{alt:'Jogos do dia'}); vaga(c); c.st=el('p',{className:'st',textContent:'Montando a lista'});
  const passar=n=>()=>{ const t=paginas(c.d,formato).length; c.pag=(c.pag+n+t)%t; mostrar(c); situacao(c); };
  c.vira=el('div',{className:'fila vira',hidden:true},b('Imagem anterior',passar(-1)),b('Próxima imagem',passar(1)));
  c.bts=[...c.vira.children,b('Outro modelo',()=>{ c.d.modelo=c.d.modelo==='faixas'?'neon':'faixas'; gravar('modeloLista',c.d.modelo); c.pag=0; mostrar(c); situacao(c); }),b('Outro fundo',async()=>{ await porFundo(c.d,c.d.fundo+1); mostrar(c); }),b('Outro efeito',async()=>{ await porEfeito(c.d,c.d.efeito+1); mostrar(c); }),b('Estilo da letra',()=>{ c.d.nomes=(c.d.nomes+1)%Banner.NOMES.length; mostrar(c); }),b('Baixar',()=>baixar(c.d,[formato],av),'cheio'),b('Os 3 formatos',()=>baixar(c.d,Object.keys(Banner.FORMATOS),av))];
  // cores à vista: as prontas, a da logo e uma livre. Fica salva para os próximos dias
  const livre=el('input',{type:'color',ariaLabel:'Escolher outra cor'}), bolas=[...Banner.neon.CORES.map(([n,v])=>[n,v,v]),['Cor da logo','logo','']].map(([n,v,css])=>{ const x=el('button',{className:'cor',title:n,ariaLabel:v==='logo'?n:'Cor '+n.toLowerCase()}); x.dataset.v=v; if(css) x.style.background=css; else x.append(el('span',{textContent:'Logo'})); x.onclick=()=>porCor(v); return x; }), outra=el('label',{className:'cor outra',title:'Outra cor'},livre,el('span',{textContent:'+'}));
  const segunda=[['Uma cor só','',''],...Banner.neon.CORES.map(([n,v])=>[n,v,v])].map(([n,v,css])=>{ const x=el('button',{className:'cor',title:n,ariaLabel:v?'Segunda cor '+n.toLowerCase():n}); x.dataset.v=v; if(css) x.style.background=css; else x.append(el('span',{textContent:'1'})); x.onclick=()=>{ gravar('corLista2',v); c.aplicarCor(); mostrar(c); }; return x; });
  c.cores2=el('div',{},el('p',{className:'sub',textContent:'Segunda cor, para o degradê'}),el('div',{className:'cores'},...segunda)); c.cores=el('div',{className:'cores'},...bolas,outra); c.cores.setAttribute('role','group'); c.cores.setAttribute('aria-label','Cor do banner');
  c.aplicarCor=()=>{ const s=ler('corLista',null), dl=corDaLogo(cliente.logo), v=s==='logo'?dl:s; c.d.cor=v||dl||'#19e35a'; c.d.acento=v||dl||null; const s2=ler('corLista2',''); c.d.cor2=s2||c.d.cor; c.cores2.hidden=!c.d.colorido; segunda.forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v===s2))); livre.value=c.d.cor; bolas.forEach(x=>{ const eh=x.dataset.v, l=eh==='logo'; if(l){ x.hidden=!dl; if(dl) x.style.background=dl; } x.setAttribute('aria-pressed',String(l?(!!dl&&(s==='logo'||!s)):s?s===eh:!dl&&eh==='#19e35a')); }); outra.classList.toggle('sim',!!s&&s!=='logo'&&!Banner.neon.CORES.some(x=>x[1]===s)); };
  const porCor=v=>{ gravar('corLista',v); c.aplicarCor(); mostrar(c); }; let q=0; livre.oninput=()=>{ clearTimeout(q); q=setTimeout(()=>porCor(livre.value),120); }; c.aplicarCor();
  const escolha=el('details',{className:'escolha'},el('summary',{textContent:'Escolher os jogos e os canais'}),...comps.map(k=>{ const seus=itens.filter(i=>i.comp===k), cx=el('input',{type:'checkbox'}), filhos=seus.map(i=>{ const f=el('input',{type:'checkbox',checked:i.sim}); f.onchange=()=>{ i.sim=f.checked; marca(); ver(); }; const tv=el('input',{type:'text',value:i.canal,placeholder:'Canal',maxLength:40,ariaLabel:`Canal de ${i.casa.nome} x ${i.fora.nome}`}); let w=0; tv.oninput=()=>{ i.canal=tv.value.trim(); i.canal?canais[i.id]=i.canal:delete canais[i.id]; gravar('canais',Object.fromEntries(Object.entries(canais).slice(-200))); clearTimeout(w); w=setTimeout(ver,400); };
      return {i,f,no:el('div',{className:'jogo'},el('label',{className:'marca'},f,`${i.hora}  ${i.casa.nome} x ${i.fora.nome}`),tv)}; });
    const marca=()=>{ const n=seus.filter(i=>i.sim).length; cx.checked=n===seus.length; cx.indeterminate=n>0&&n<seus.length; }; marca();
    cx.onchange=()=>{ filhos.forEach(({i,f})=>{ i.sim=f.checked=cx.checked; }); cx.checked?fora.delete(k):fora.add(k); gravar('campFora',[...fora]); ver(); };
    return el('div',{},el('label',{className:'marca forte'},cx,k),...filhos.map(x=>x.no)); }));
  c.palco=el('div',{className:'palcoCard'},c.img); c.no=el('article',{className:'card'},el('h3',{textContent:'Jogos do dia'}),c.palco,c.st,c.cores,c.cores2,c.vira,el('div',{className:'fila'},...c.bts.slice(2)),escolha); $('lista').prepend(c.no); cards.unshift(c);
  const [[,est]]=await Promise.all([preparar(),porFundo(c.d,Banner.FUNDOS.indexOf('Faixas'))]); if(v!==vez) return; c.d.estadio=est; await ver();
  const f=[...comps.map(k=>async()=>{ logos[k]=miniatura(await Fontes.imagem(js.find(j=>j.comp===k).compLogo)); }),...itens.flatMap(i=>[['casa',0],['fora',1]].map(([k,n])=>async()=>{ i[k].img=miniatura(await Fontes.imagem(i.urls[n])); }))], tot=f.length;
  await Promise.all([0,1,2,3,4,5].map(async()=>{ while(f.length&&v===vez) await f.shift()().catch(()=>0); if(v===vez&&f.length===0) return; })); if(v===vez) await ver();
}
async function montar(c,v){
  const j=c.jogo; c.st.textContent='Montando';
  const lado=t=>({time:t,nome:t.nome,cor:t.cor,escudo:null,foto:null,jogador:'',opcoes:[],ajuste:{zoom:1,x:0,y:0}});
  const n={casa:lado(j.casa),fora:lado(j.fora),comp:j.comp,compLogo:null,quando:Fontes.quando(j.data),local:j.local||'',canais:j.canais||(j.local?[j.local]:[]),canaisTexto:(j.canais||[]).join(', '),cliente,destaque:ler('cor','#d3121a'),fundo:0,efeito:EFEITO_PADRAO,nomes:NOME_PADRAO,modelo:'confronto',colorido:opcoesDeCor.colorido};
  coresDiferentes(n);
  const [[,est],e1,e2,cl]=await Promise.all([preparar(),Fontes.imagem(j.casa.escudo),Fontes.imagem(j.fora.escudo),Fontes.imagem(j.compLogo)]);
  Object.assign(n,{estadio:est,compLogo:cl}); n.casa.escudo=e1; n.fora.escudo=e2;
  // os escudos saem na hora; quando as fotos chegam, o banner troca sozinho, a não ser que a pessoa já tenha mexido nele
  n.modelo='duelo'; await fundoDoDuelo(n); c.d=n; c.mexeu=false; await respiro(); await mostrar(c); c.bts.forEach(b=>b.disabled=false); c.buscando=true; situacao(c);
}
async function fotografar(c,v){ const n=c.d; if(!n) return; await Promise.all(['casa','fora'].map(k=>n[k].foto?0:destaque(n[k],true))); if(v!==vez) return; c.buscando=false;
  if(n.casa.foto&&n.fora.foto&&!c.mexeu){ n.modelo='confronto'; n.fundo=0; await mostrar(c); } painelFotos(c); situacao(c);
}
function situacao(c){ if(c.lista){ const g=c.d.grupos, n=g.reduce((s,x)=>s+x.itens.length,0), t=paginas(c.d,formato).length; c.vira.hidden=t<2; c.st.textContent=n?`${n} ${n===1?'jogo':'jogos'} em ${g.length} ${g.length===1?'campeonato':'campeonatos'}${t>1?`. Imagem ${c.pag+1} de ${t}`:''}`:'Marque pelo menos um jogo.'; return; } if(c.buscando){ c.st.textContent='Buscando as fotos dos jogadores'; return; } const f=['casa','fora'].filter(k=>!c.d[k].foto).map(k=>c.d[k].nome); c.st.textContent=f.length?(c.d.modelo==='duelo'?`Duelo de escudos, porque falta foto de ${f.join(' e ')}. Para usar jogador, toque em Ajustar e envie uma.`:`Sem foto recortada: ${f.join(' e ')}. Toque em Ajustar para enviar uma.`):c.d.modelo==='duelo'?'Duelo de escudos, sem jogador':`${c.d.casa.jogador} e ${c.d.fora.jogador}`; }
// rapido: para no primeiro destaque com recorte. Senão, junta até 5 opções para trocar.
async function destaque(L,rapido){
  const tentar=async ds=>{ for(const p of ds){ if(rapido?L.foto:L.opcoes.length>=5) return; if(L.opcoes.some(o=>o.nome===p.nome)) continue;
    let r=null; try{ r=await Fontes.recorte(p.nome,L.time.completo,p.inteiro); }catch(e){ return; } if(!r) continue; L.opcoes.push({nome:p.nome,foto:r.foto});
    if(!L.foto){ const i=await Fontes.imagem(r.foto); if(i){ L.foto=i; L.jogador=p.nome; L.fotoAtual=r.foto; } } } };
  try{ await tentar(await Fontes.destaques(L.time,3,rapido)); if(!L.foto||!rapido) await tentar(await Fontes.destaques(L.time,rapido?4:7)); }catch(e){} // na lista, até 4 nomes: a chave grátis tem limite por minuto
}
// ---------- outra foto: o elenco inteiro, com os destaques antes, e os três tipos de foto ----------
const TIPOS=[['pose','Pose'],['frente','Frente a frente'],['festa','Comemoração']];
const doCatalogo=L=>{ if(Fontes.pronto) return []; const n=L.time.completo, k=Object.keys(FOTOS_CORPO).find(c=>Fontes.mesmoClube(n,c)); return k?FOTOS_CORPO[k].map(([nome,a,t='',rosto])=>({nome,foto:SITES.corpo+a+'.png',t,rosto})):[]; };
const fotosDoTipo=(L,lado,t)=>doCatalogo(L).filter(o=>t==='frente'?o.t.includes(lado==='casa'?'d':'e'):t==='festa'?o.t.includes('f'):!o.t);
const tiposPara=d=>TIPOS.filter(([t])=>t==='pose'||['casa','fora'].every(k=>fotosDoTipo(d[k],k,t).length));
async function porFoto(L,o){ const i=await Fontes.imagem(o.foto); if(!i) return false; if(o.rosto) Banner.marcarRosto(i,o.rosto); L.foto=i; L.jogador=o.nome; L.fotoAtual=o.foto; L.ajuste={zoom:1,x:0,y:0}; return true; }
// a próxima foto do time: primeiro as que já temos, depois o resto do elenco, um nome por vez
async function proximaFoto(c,k){ const L=c.d[k], t=c.d.tipoFoto||'pose', ja=L.fotoAtual;
  if(t!=='pose'){ const l=fotosDoTipo(L,k,t); let p=l.findIndex(o=>o.foto===ja); for(let n=0;n<l.length;n++){ p=(p+1)%l.length; if(await porFoto(L,l[p])) return l.length>1; } return false; }
  if(!L.somou){ L.somou=true; fotosDoTipo(L,k,'pose').forEach(o=>{ if(!L.opcoes.some(x=>x.foto===o.foto)) L.opcoes.push(o); }); }
  let p=L.opcoes.findIndex(o=>o.foto===ja); while(p+1<L.opcoes.length){ p++; if(await porFoto(L,L.opcoes[p])) return true; }
  if(!L.elenco) try{ L.elenco=await Fontes.destaques(L.time,40); }catch(e){ L.elenco=[]; }
  while(L.elenco.length){ const e=L.elenco.shift(); if(L.opcoes.some(o=>o.nome===e.nome)) continue; let r=null; try{ r=await Fontes.recorte(e.nome,L.time.completo,e.inteiro); }catch(x){ L.elenco.unshift(e); break; } if(!r) continue; const o={nome:e.nome,foto:r.foto}; L.opcoes.push(o); if(await porFoto(L,o)) return true; }
  for(const o of L.opcoes) if(o.foto!==ja&&await porFoto(L,o)) return true; return false; }
function painelFotos(c){ const d=c.d, ts=tiposPara(d), usar=async f=>{ if(c.trocando) return; c.trocando=true; c.mexeu=true; c.fotos.setAttribute('aria-busy','true'); try{ await f(); }finally{ c.trocando=false; c.fotos.removeAttribute('aria-busy'); } };
  const depois=async()=>{ if(d.casa.foto&&d.fora.foto&&d.modelo==='duelo'){ d.modelo='confronto'; } await mostrar(c); situacao(c); painelFotos(c); };
  const tipos=ts.length>1?el('div',{className:'fila tipos'},...ts.map(([t,n])=>{ const b=el('button',{textContent:n}); b.setAttribute('aria-pressed',String((d.tipoFoto||'pose')===t)); b.onclick=()=>usar(async()=>{ if((d.tipoFoto||'pose')===t) return; c.st.textContent='Trocando as fotos'; const antes=['casa','fora'].map(k=>({...d[k]})); d.tipoFoto=t; const ok=await Promise.all(['casa','fora'].map(async k=>{ const L=d[k], o=t==='pose'?L.opcoes[0]:null; if(t==='pose') return o?porFoto(L,o):true; L.fotoAtual=null; return (await proximaFoto(c,k),!!L.fotoAtual); })); if(!ok.every(Boolean)){ d.tipoFoto='pose'; ['casa','fora'].forEach((k,i)=>Object.assign(d[k],antes[i])); c.st.textContent='Essas fotos não abriram agora. Voltei para a pose.'; painelFotos(c); return; } await depois(); }); return b; })):null;
  const outra=k=>{ const b=el('button',{textContent:`Outra foto: ${d[k].nome}`}); b.onclick=()=>usar(async()=>{ c.st.textContent=`Buscando outra foto de ${d[k].nome}`; const ok=await proximaFoto(c,k); await depois(); if(!ok) c.st.textContent=`Não achei outra foto de ${d[k].nome}.`; }); return b; };
  c.fotos.replaceChildren(...[tipos,el('div',{className:'fila duas'},outra('casa'),outra('fora'))].filter(Boolean)); c.fotos.hidden=false; }
function coresDiferentes(d){ const n=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)), a=n(d.casa.cor), b=n(d.fora.cor);
  if(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<70) d.fora.cor=Math.max(...b)<70?'#c9ced6':'#1c1c1c'; }

// ---------- tela de ajuste (opcional) ----------
async function abrirAjuste(c){ atual=c; d=c.d; posicao=scrollY; $('telaJogos').hidden=true; $('telaBanner').hidden=false; scrollTo(0,0); $('aviso').textContent=''; preencher(); pintar();
  for(const k of ['casa','fora']) destaque(d[k],false).then(()=>{ if(atual===c){ opcoes(k); if(d[k].foto) repintar(); } }); }
let posicao=0; $('voltar').onclick=()=>{ const c=atual; atual=null; mover(null); $('telaBanner').hidden=true; $('telaJogos').hidden=false; if(c){ mostrar(c); situacao(c); } scrollTo(0,posicao); };
const listar=()=>{ [['fundo',Banner.FUNDOS],['efeito',Banner.EFEITOS.map(e=>e.nome)],['nomes',Banner.NOMES.map(e=>e.nome)]].forEach(([k,l])=>{ $(k).replaceChildren(...l.map((t,i)=>el('option',{value:i,textContent:t}))); $(k).value=d[k]; }); };
$('nomes').onchange=()=>{ d.nomes=+$('nomes').value; pintar(); };
$('efeito').onchange=async()=>{ await porEfeito(d,+$('efeito').value); pintar(); };
$('meuEfeito').onchange=async()=>{ const f=$('meuEfeito').files[0]; if(!f) return; const i=await Fontes.imagem(URL.createObjectURL(f)); if(!i){ $('aviso').textContent='Essa imagem não abriu.'; return; } Banner.novoEfeito('Meu efeito',i); d.efeito=Banner.EFEITOS.findIndex(e=>e.nome==='Meu efeito'); listar(); $('aviso').textContent='Efeito aplicado.'; pintar(); };
$('meuFundo').onchange=async()=>{ const f=$('meuFundo').files[0]; if(!f) return; const i=await Fontes.imagem(URL.createObjectURL(f)); if(!i){ $('aviso').textContent='Essa imagem não abriu.'; return; } d.fundo=Banner.novoFundo('Meu fundo',i); listar(); $('aviso').textContent='Fundo aplicado.'; pintar(); };
$('modelo').onclick=async()=>{ $('aviso').textContent=`Modelo ${trocarModelo(d)}`; await fundoDoDuelo(d); listar(); pintar(); };
$('fundo').onchange=async()=>{ await porFundo(d,+$('fundo').value); pintar(); };
// ---------- ajustes opcionais ----------
function preencher(){ listar(); $('tQuando').value=d.quando; $('tCasa').value=d.casa.nome; $('tFora').value=d.fora.nome; $('tCanais').value=d.canaisTexto||''; $('tCor').value=d.destaque; ['casa','fora'].forEach(montarLado); mover(null); }
const liga=(id,f)=>$(id).addEventListener('input',e=>{ f(e.target.value); repintar(); });
liga('tQuando',v=>d.quando=v); liga('tCasa',v=>d.casa.nome=v); liga('tFora',v=>d.fora.nome=v); liga('tCor',v=>{ d.destaque=v; gravar('cor',v); });
liga('tCanais',v=>{ d.canaisTexto=v; const c=v.split(',').map(t=>t.trim()).filter(Boolean); d.canais=c.length?c:(d.local?[d.local]:[]); });

// ---------- arrastar a logo e o telefone: o lugar vale para o tipo de banner, nos três formatos e em todos os dias ----------
// Enquanto o dedo arrasta, só a marca anda, numa camada por cima. O banner não é redesenhado.
const guardarLugar=()=>{ gravar('lugares',cliente.lugares); gravar('livre',cliente.livre); avisoMarca(); };
function avisoMarca(){ const n=Object.values(cliente.lugares).some(g=>Object.keys(g||{}).length); $('mPadrao').hidden=!n; $('mLivre').checked=cliente.livre; const t=!!cliente.logo||!!cliente.telefone; $('mAjustes').hidden=!t; $('dicaMarca').hidden=!t||n; }
function porAlcas(palco,o){ if(!palco||palco._preso||palco._arrasta) return; palco.querySelectorAll('.alca').forEach(a=>a.remove()); const {l,W,H}=o, tipo=tipoDe(o.d), m=W*.03, todas=[];
  // recorta a logo e o telefone da camada da marca, com folga para a sombra
  const fantasmas=()=>{ camada.width=W; camada.height=H; const x=camada.getContext('2d'), z=o.marca.desenhar(x); todas.forEach(({a,t})=>{ const r=z[t]; if(!r) return; const f=Math.min(r.w,r.h)*.5, v=document.createElement('canvas'); v.width=Math.ceil(r.w+f*2); v.height=Math.ceil(r.h+f*2); v.getContext('2d').drawImage(camada,-(r.x-f),-(r.y-f)); v.className='fantasma'; v.style.cssText=`left:${-f/r.w*100}%;top:${-f/r.h*100}%;width:${100+f*200/r.w}%;height:${100+f*200/r.h}%`; a.prepend(v); }); };
  for(const t of ['logo','telefone']){ const r=l[t]; if(!r||!cliente[t]) continue; const a=el('div',{className:'alca',tabIndex:0}); a.setAttribute('role','button'); a.setAttribute('aria-label',`Mover ${t==='logo'?'a logo':'o telefone'}. Arraste, ou use as setas do teclado`); a.dataset.t=t; todas.push({a,t});
    const por=q=>{ a.style.left=q.x/W*100+'%'; a.style.top=q.y/H*100+'%'; a.style.width=q.w/W*100+'%'; a.style.height=q.h/H*100+'%'; }; let q={...r}, ini=null, modo='', quadro=0, guias=[]; por(q); const canto=el('i'); a.append(canto); palco.append(a);
    const prender=()=>{ q.w=Math.max(W*.07,Math.min(W*.94,q.w)); q.h=q.w*r.h/r.w; if(q.h>H*.30){ q.h=H*.30; q.w=q.h*r.w/r.h; } q.x=Math.max(m,Math.min(W-m-q.w,q.x)); q.y=Math.max(m,Math.min(H-m-q.h,q.y)); };
    // encaixa no meio, nas bordas e na linha de onde saiu
    const encaixar=()=>{ const g=[], f=W*.022, perto=(v,l2)=>l2.find(z=>Math.abs(z-v)<f), x=perto(q.x,[m,(W-q.w)/2,W-m-q.w]), y=perto(q.y,[m,ini.q.y,H-m-q.h]); if(x!=null){ q.x=x; if(Math.abs(x-(W-q.w)/2)<1) g.push(['v',50]); } if(y!=null){ q.y=y; if(y===ini.q.y) g.push(['h',(y+q.h/2)/H*100]); } guias.forEach(n=>n.remove()); guias=g.map(([c,p])=>{ const n=el('b',{className:'guia '+c}); n.style[c==='v'?'left':'top']=p+'%'; palco.append(n); return n; }); };
    const soltar=()=>{ prender(); const g=cliente.lugares[tipo]=cliente.lugares[tipo]||{}, ant=g[t]||{}, fx=(q.x-m)/Math.max(1,W-2*m-q.w), fy=(q.y-m)/Math.max(1,H-2*m-q.h); g[t]={x:Math.max(0,Math.min(1,fx)),y:Math.max(0,Math.min(1,fy)),...(t==='logo'?{w:q.w/W}:{k:(ant.k||1)*(q.w/r.w)})}; guardarLugar(); };
    const comecar=()=>{ palco._arrasta=true; a.classList.add('move'); palco.classList.add('movendo'); fantasmas(); o.semMarca(); };
    const acabar=async()=>{ guias.forEach(n=>n.remove()); palco._arrasta=false; await o.refazer(); palco.classList.remove('movendo'); recado(palco,tipo); refazerMarcas(tipo,palco); };
    a.onpointerdown=e=>{ if(e.button) return; e.preventDefault(); a.setPointerCapture(e.pointerId); palco._preso=true; refaz++; ini={x:e.clientX,y:e.clientY,q:{...q},k:W/palco.getBoundingClientRect().width}; modo=e.target===canto?'tamanho':'lugar'; a.focus({preventScroll:true}); };
    a.onpointermove=e=>{ if(!ini) return; const dx=(e.clientX-ini.x)*ini.k, dy=(e.clientY-ini.y)*ini.k; if(!palco._arrasta){ if(Math.hypot(dx,dy)<W*.008) return; comecar(); }
      q=modo==='tamanho'?{...ini.q,w:ini.q.w+Math.max(dx,dy*r.w/r.h)}:{...ini.q,x:ini.q.x+dx,y:ini.q.y+dy}; if(!quadro) quadro=requestAnimationFrame(()=>{ quadro=0; if(!ini) return; prender(); if(modo==='lugar') encaixar(); por(q); }); };
    a.onpointerup=a.onpointercancel=e=>{ if(!ini) return; cancelAnimationFrame(quadro); quadro=0; prender(); if(palco._arrasta&&modo==='lugar') encaixar(); por(q); ini=null; palco._preso=false; if(!palco._arrasta) return; if(e.type==='pointercancel') q={...r}; else soltar(); acabar(); };
    a.onkeydown=e=>{ const s={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]; if(!s) return; e.preventDefault(); q.x+=s[0]*W*.02; q.y+=s[1]*W*.02; soltar(); Promise.resolve(o.refazer()).then(()=>{ const n=palco.querySelector(`.alca[data-t=${t}]`); if(n) n.focus({preventScroll:true}); clearTimeout(espera); espera=setTimeout(()=>refazerMarcas(tipo,palco),500); }); }; } }
function recado(palco,tipo){ const f=Object.values(Banner.util.lugares()).some(x=>x.perto), v=palco.querySelector('.recado')||palco.appendChild(el('p',{className:'recado'})), b=el('button',{textContent:'Voltar ao lugar padrão'}); b.onclick=()=>{ v.remove(); delete cliente.lugares[tipo]; guardarLugar(); refazerMarcas(tipo); }; v.setAttribute('role','status'); v.replaceChildren(f?'Encostei no espaço livre mais próximo, para não cobrir nada. ':`Vale para ${TIPO_BANNER[tipo]}. `,b); clearTimeout(palco._r); palco._r=setTimeout(()=>v.remove(),6000); }
const mudarTamanho=k=>{ for(const t in TIPO_BANNER){ const g=cliente.lugares[t]=cliente.lugares[t]||{}, p=g.logo||{}; g.logo=p.x!=null?{...p,w:Math.max(.07,Math.min(.94,p.w*k))}:{k:Math.max(.4,Math.min(1.45,(p.k||1)*k))}; } guardarLugar(); refazerMarcas(); };
// ---------- logo e telefone do cliente: salva uma vez, vale para todos ----------
let refaz=0; const refazerTodos=async()=>{ const v=++refaz; if(atual) pintar(); for(const c of cards.filter(c=>c.d)){ if(v!==refaz) return; await mostrar(c); await respiro(); } };
// troca só a marca nos banners prontos, começando pelos que estão na tela
const refazerMarcas=async(tipo,menos)=>{ const v=++refaz, naTela=c=>{ const b=c.no.getBoundingClientRect(); return b.bottom>0&&b.top<innerHeight?0:1; }; if(atual&&menos!==$('palco')) marcar1(); for(const c of cards.filter(c=>c.d&&c.palco!==menos&&(!tipo||tipoDe(c.d)===tipo)).map(c=>[naTela(c),c]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])){ if(v!==refaz) return; await mostrar(c,true); await respiro(); } };
let espera; $('cTel').addEventListener('input',()=>{ cliente.telefone=$('cTel').value.trim(); avisoMarca(); gravar('telefone',cliente.telefone); clearTimeout(espera); espera=setTimeout(refazerTodos,500); });
const NOMES_REDES=['instagram','youtube','tiktok','facebook']; NOMES_REDES.forEach(n=>$('r_'+n).addEventListener('input',()=>{ cliente.redes[n]=$('r_'+n).value.trim(); gravar('redes',cliente.redes); clearTimeout(espera); espera=setTimeout(refazerTodos,500); }));
$('cLogo').onchange=async()=>{ const f=$('cLogo').files[0]; if(!f) return; const u=URL.createObjectURL(f), i=await Fontes.imagem(u); if(!i){ $('cAviso').textContent='Essa imagem não abriu. Use PNG ou JPG.'; return; }
  const k=Math.min(1,900/Math.max(i.naturalWidth,i.naturalHeight)), v=el('canvas',{width:Math.round(i.naturalWidth*k),height:Math.round(i.naturalHeight*k)}); v.getContext('2d').drawImage(i,0,0,v.width,v.height); const s=v.toDataURL('image/png'); gravar('logo',s); await porLogo(s); cards.filter(c=>c.lista).forEach(c=>c.aplicarCor()); refazerTodos(); };
$('mMenor').onclick=()=>mudarTamanho(.88); $('mMaior').onclick=()=>mudarTamanho(1.14);
$('mPadrao').onclick=()=>{ cliente.lugares={}; guardarLugar(); refazerMarcas(); };
$('mLivre').onchange=()=>{ cliente.livre=$('mLivre').checked; guardarLugar(); refazerMarcas(); };
async function porLogo(s){ cliente.logoUrl=s||''; cliente.logo=s?await Fontes.imagem(s):null; avisoMarca(); $('cPrevia').replaceChildren(...(cliente.logo?[el('img',{src:s,alt:'Sua logo'})]:[])); $('cTirar').hidden=!cliente.logo; $('cAviso').textContent=''; }
$('cTirar').onclick=async()=>{ gravar('logo',null); $('cLogo').value=''; await porLogo(null); cards.filter(c=>c.lista).forEach(c=>c.aplicarCor()); refazerTodos(); };

// ---------- patrocinadores: as logos entram uma vez, ficam salvas, e a faixa só aparece quando ligada ----------
let patrocinios=ler('patroc',[]); const MAX_PATROC=8;
async function porPatroc(){ cliente.patroc=(await Promise.all(patrocinios.map(s=>Fontes.imagem(s)))).filter(Boolean); $('pLista').replaceChildren(...patrocinios.map((s,i)=>{ const x=el('button',{className:'tirar',textContent:'Tirar',ariaLabel:`Tirar o patrocinador ${i+1}`}); x.onclick=async()=>{ patrocinios.splice(i,1); gravar('patroc',patrocinios); await porPatroc(); refazerTodos(); }; return el('li',{},el('img',{src:s,alt:`Patrocinador ${i+1}`}),x); })); $('pLigar').checked=cliente.faixa; }
$('pLigar').onchange=()=>{ cliente.faixa=$('pLigar').checked; gravar('faixa',cliente.faixa); $('pAviso').textContent=cliente.faixa&&!patrocinios.length?'Envie pelo menos uma logo para a faixa aparecer.':''; refazerTodos(); };
$('pLogos').onchange=async()=>{ const fs=[...$('pLogos').files]; let ruins=0, sobra=0; for(const f of fs){ if(patrocinios.length>=MAX_PATROC){ sobra++; continue; } const u=URL.createObjectURL(f), i=await Fontes.imagem(u); URL.revokeObjectURL(u); if(!i){ ruins++; continue; } const k=Math.min(1,420/Math.max(i.naturalWidth,i.naturalHeight)), v=el('canvas',{width:Math.max(1,Math.round(i.naturalWidth*k)),height:Math.max(1,Math.round(i.naturalHeight*k))}); v.getContext('2d').drawImage(i,0,0,v.width,v.height); patrocinios.push(v.toDataURL('image/png')); }
  $('pLogos').value=''; gravar('patroc',patrocinios); if(patrocinios.length){ cliente.faixa=true; gravar('faixa',true); } await porPatroc(); $('pAviso').textContent=[ruins?`${ruins} ${ruins===1?'imagem não abriu':'imagens não abriram'}. Use PNG ou JPG.`:'',sobra?`A faixa aceita até ${MAX_PATROC} logos; ${sobra} ${sobra===1?'ficou':'ficaram'} de fora.`:''].filter(Boolean).join(' '); refazerTodos(); };

// ---------- notícias ----------
async function abrirNoticias(){ try{ const ns=await Fontes.noticias(); $('noticias').replaceChildren(...ns.slice(0,12).map(n=>el('li',{},el('a',{href:n.link,target:'_blank',rel:'noopener',textContent:n.titulo}),el('span',{textContent:`${n.fonte}, ${new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(n.quando))}`})))); if(!ns.length) throw 0; }
  catch(e){ $('noticias').replaceChildren(el('li',{textContent:'As notícias não abriram agora. Recarregue a página para tentar de novo.'})); } }

function montarLado(k){ const cx=$(k==='casa'?'ladoCasa':'ladoFora'), L=d[k];
  const arq=el('input',{type:'file',accept:'image/*'}); arq.onchange=async()=>{ const f=arq.files[0]; if(!f) return; try{ L.foto=await Recorte.tirarFundo(f,t=>$('aviso').textContent=t); L.jogador='sua foto'; $('aviso').textContent='Foto trocada.'; pintar(); }catch(e){ $('aviso').textContent='Não consegui tirar o fundo dessa foto. Tente uma com o jogador inteiro e bem iluminado, ou um PNG já recortado.'; } };
  const esc=el('input',{type:'file',accept:'image/*'}); esc.onchange=async()=>{ if(esc.files[0]){ L.escudo=await Fontes.imagem(URL.createObjectURL(esc.files[0])); pintar(); } };
  const busca=el('input',{placeholder:'Nome do jogador',enterKeyHint:'search'}); busca.onchange=async()=>{ if(!busca.value.trim()) return; $('aviso').textContent='Procurando'; let r=null; try{ r=await Fontes.recorte(busca.value.trim(),L.time.completo); }catch(e){}
    if(!r){ $('aviso').textContent=`Não achei recorte de ${busca.value} no ${L.nome}.`; return; } L.opcoes.unshift({nome:r.nome,foto:r.foto}); await usar(k,L.opcoes[0]); };
  const cor=el('input',{type:'color',value:L.cor}); cor.oninput=()=>{ L.cor=cor.value; repintar(); };
  const zoom=el('input',{type:'range',min:.6,max:1.8,step:.01,value:L.ajuste.zoom}); zoom.oninput=()=>{ L.ajuste.zoom=+zoom.value; repintar(); }; L.zoomEl=zoom;
  const mv=el('button',{textContent:'Mover com o dedo'}); mv.dataset.k=k; mv.className='mv'; mv.setAttribute('aria-pressed','false'); mv.onclick=()=>mover(mv.getAttribute('aria-pressed')==='true'?null:k);
  cx.replaceChildren(el('h2',{textContent:L.time.nome}),el('div',{className:'fotos',id:'op_'+k}),el('label',{textContent:'Outro jogador do time'},busca),el('label',{textContent:Fontes.pronto?'Enviar foto já sem fundo (PNG)':'Enviar foto (o fundo sai sozinho)'},arq),el('label',{textContent:'Tamanho'},zoom),el('div',{className:'fila'},mv),el('div',{className:'dois'},el('label',{textContent:'Cor do time'},cor),el('label',{textContent:'Trocar escudo'},esc))); opcoes(k); }
function opcoes(k){ const c=$('op_'+k); if(!c||!d) return; c.replaceChildren(...d[k].opcoes.map(o=>{ const b=el('button',{},el('img',{src:o.foto,alt:''}),o.nome); b.setAttribute('aria-pressed',String(o.nome===d[k].jogador)); b.onclick=()=>usar(k,o); return b; })); }
async function usar(k,o){ $('aviso').textContent='Trocando a foto'; const i=await Fontes.imagem(o.foto); if(!i){ $('aviso').textContent='Essa foto não abriu.'; return; } const L=d[k]; L.foto=i; L.jogador=o.nome; L.fotoAtual=o.foto; L.ajuste={zoom:1,x:0,y:0}; L.zoomEl.value=1; $('aviso').textContent=`Agora com ${o.nome}.`; opcoes(k); pintar(); }
let movendo=null; function mover(k){ movendo=k; $('palco').classList.toggle('mover',!!k); document.querySelectorAll('.mv').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.k===k))); if(k) $('palco').scrollIntoView({behavior:'smooth',block:'start'}); }
const dedos=new Map(); $('cv').addEventListener('pointerdown',e=>{ if(movendo){ dedos.set(e.pointerId,[e.clientX,e.clientY]); $('cv').setPointerCapture(e.pointerId); } });
$('cv').addEventListener('pointermove',e=>{ if(!movendo||!dedos.has(e.pointerId)) return; const a=d[movendo].ajuste, r=$('cv').getBoundingClientRect(), dist=()=>{ const [p,q]=[...dedos.values()]; return Math.hypot(p[0]-q[0],p[1]-q[1]); }, antes=dedos.size>1?dist():0, p=dedos.get(e.pointerId);
  if(dedos.size===1){ a.x+=(e.clientX-p[0])/r.width*100; a.y+=(e.clientY-p[1])/r.height*100; } dedos.set(e.pointerId,[e.clientX,e.clientY]); if(antes){ a.zoom=Math.min(1.8,Math.max(.6,a.zoom*dist()/antes)); d[movendo].zoomEl.value=a.zoom; } repintar(); });
['pointerup','pointercancel'].forEach(t=>$('cv').addEventListener(t,e=>dedos.delete(e.pointerId)));

// ---------- salvar ----------
const png=(e,f,p=0)=>new Promise(ok=>{ const c=document.createElement('canvas'); desenho(c,e,f,p); c.toBlob(b=>ok(new File([b],`${Fontes.limpa(e.grupos?'jogos do dia '+e.data:e.casa.nome+' x '+e.fora.nome).replace(/ /g,'-')}-${f}${e.grupos&&paginas(e,f).length>1?'-'+(p+1):''}.png`,{type:'image/png'})),'image/png'); });
// No site normal o arquivo desce direto; dentro do Claude, quem salva é o próprio aplicativo
const guardarNoClaude=window.claude&&window.claude.use?window.claude.use('downloads').catch(()=>null):null;
async function salvar(f){ const g=guardarNoClaude&&await guardarNoClaude; if(g) return g.save({filename:f.name,data:f});
  const a=el('a',{href:URL.createObjectURL(f),download:f.name}); document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),6e4); }
async function baixar(e,fs,av=()=>{}){ const todas=fs.flatMap(f=>e.grupos?paginas(e,f).map((_,p)=>[f,p]):[[f,0]]); for(const [f,p] of todas){ av('Preparando a imagem'); try{ await salvar(await png(e,f,p)); av(''); }catch(x){ av(x&&x.code==='declined'?'':'A imagem não foi salva. Tente de novo.'); return; } if(todas.length>1) await new Promise(r=>setTimeout(r,700)); } }
const avisoAjuste=t=>$('aviso').textContent=t; $('baixar').onclick=()=>baixar(d,[formato],avisoAjuste); $('baixar3').onclick=()=>baixar(d,Object.keys(Banner.FORMATOS),avisoAjuste);
if(navigator.canShare&&navigator.canShare({files:[new File(['a'],'a.png',{type:'image/png'})]})){ $('enviar').hidden=false; $('enviar').onclick=async()=>{ try{ await navigator.share({files:[await png(d,formato)]}); }catch(e){} }; }

document.querySelectorAll('.formatos').forEach(n=>n.onclick=async e=>{ const f=e.target.dataset.f; if(!f) return; formato=f; document.querySelectorAll('.formatos button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.f===f)));
  if(atual) pintar(); cards.filter(c=>!c.d).forEach(vaga); for(const c of cards.filter(c=>c.d)){ if(formato!==f) return; await mostrar(c); if(c.lista) situacao(c); await respiro(); } });
const verTom=()=>document.querySelectorAll('.tons button').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.c==='1')===opcoesDeCor.colorido)));
document.querySelectorAll('.tons').forEach(n=>n.onclick=e=>{ const v=e.target.dataset.c; if(!v) return; opcoesDeCor.colorido=v==='1'; gravar('colorido',opcoesDeCor.colorido); verTom(); cards.filter(c=>c.d).forEach(c=>{ c.d.colorido=opcoesDeCor.colorido; if(c.lista) c.aplicarCor(); }); refazerTodos(); }); verTom();
const somar=n=>{ const t=new Date(Fontes.hoje()+'T12:00:00Z'); t.setUTCDate(t.getUTCDate()+n); return t.toISOString().slice(0,10); };
const marcar=n=>document.querySelectorAll('#dias button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.d===String(n))));
document.querySelectorAll('#dias button').forEach(b=>b.onclick=()=>{ marcar(b.dataset.d); abrirDia(somar(+b.dataset.d)); });
$('data').onchange=()=>{ if($('data').value){ marcar(''); abrirDia($('data').value); } };

// ---------- montar à mão ----------
let mTimes=[]; async function carregarTimes(){ const v=$('liga').value; try{ mTimes=await Fontes.times(v); }catch(e){ mTimes=[]; } if(v!==$('liga').value) return;
  ['mCasa','mFora'].forEach((id,n)=>{ $(id).replaceChildren(...mTimes.map((t,i)=>el('option',{value:i,textContent:t.completo}))); $(id).selectedIndex=Math.min(n,mTimes.length-1); }); }
$('liga').append(...Fontes.LIGAS.map(([v,t])=>el('option',{value:v,textContent:t}))); $('liga').onchange=carregarTimes; $('mao').ontoggle=()=>{ if($('mao').open&&!mTimes.length) carregarTimes(); };
$('mGerar').onclick=async()=>{ const c=mTimes[$('mCasa').value], f=mTimes[$('mFora').value]; if(!c||!f) return; const s=$('liga').value;
  const jogo={comp:Fontes.LIGAS.find(l=>l[0]===s)[1],compLogo:await Fontes.logoLiga(s),data:`${$('mData').value||Fontes.hoje()}T${$('mHora').value||'16:00'}:00-03:00`,casa:c,fora:f};
  const k=novoCard(jogo); $('lista').prepend(k.no); k.no.scrollIntoView(); const v=vez; montar(k,v).then(()=>fotografar(k,v)); };

$('mData').value=Fontes.hoje(); if(Fontes.pronto){ $('dias').hidden=$('mao').hidden=true; $('previa').hidden=false; }
(async()=>{ cliente.telefone=$('cTel').value=ler('telefone',''); cliente.redes=ler('redes',{}); { const v=ler('lugar',null); cliente.lugares=ler('lugares',null)||(v?{confronto:v,duelo:v}:{}); for(const g of Object.values(cliente.lugares)) delete g.livre; cliente.livre=ler('livre',!!(v&&v.livre)); } cliente.faixa=ler('faixa',false); await porPatroc(); avisoMarca(); NOMES_REDES.forEach(n=>$('r_'+n).value=cliente.redes[n]||''); const l=ler('logo',null); if(l) await porLogo(l); const q=new URLSearchParams(location.search), dia=/^\d{4}-\d\d-\d\d$/.test(q.get('dia')||'')?q.get('dia'):Fontes.hoje(); cliente.guia=q.has('guia'); // ?dia=AAAA-MM-DD abre outra data; ?guia mostra o lugar da logo e do telefone
  if(dia!==Fontes.hoje()) marcar(''); preparar(); abrirNoticias(); abrirDia(dia); })();
