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
async function porEfeito(e,n){ e.efeito=n%Banner.EFEITOS.length; const f=Banner.EFEITOS[e.efeito]; if(f.url&&!f.pronto){ const i=await Fontes.imagem(f.url); if(i) Banner.novoEfeito(f.nome,i,f.opcoes); } return f.nome; }
const pintar=()=>{ if(d) Banner.desenhar($('cv'),d,formato); };
let quadro=0; const repintar=()=>{ cancelAnimationFrame(quadro); quadro=requestAnimationFrame(pintar); };
const cliente={logo:null,telefone:'',redes:{}}; // um só para todos os banners
const respiro=()=>new Promise(r=>setTimeout(r,0));

// ---------- a lista já sai com os banners prontos ----------
async function abrirDia(iso){
  const v=++vez; cards=[]; $('data').value=iso; $('lista').replaceChildren(); $('avisoJogos').textContent='Buscando os jogos';
  try{ const js=await Fontes.jogos(iso); if(v!==vez) return;
    $('avisoJogos').textContent=js.length?`${js.length} ${js.length===1?'jogo':'jogos'}`:'Nenhum jogo nos campeonatos acompanhados nesta data. Escolha outro dia ou monte o confronto abaixo.';
    $('lista').append(...js.map(j=>novoCard(j).no));
    if(js.length) abrirLista(js,iso,v);
    const c=cards.filter(c=>!c.lista); await Promise.all([0,1,2,3].map(async()=>{ while(c.length&&v===vez) await montar(proximo(c),v); }));
  }catch(e){ if(v===vez) $('avisoJogos').textContent='Não consegui buscar os jogos agora. Confira a internet e toque no dia de novo.'; }
}
// espaço escuro, já no tamanho do formato, enquanto o banner não fica pronto
const vaga=c=>{ const F=Banner.FORMATOS[formato]; c.img.width=F.w; c.img.height=F.h; c.img.src=`data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='${F.w}' height='${F.h}'/>`; };
// monta antes os jogos que estão na tela
const proximo=l=>l.splice(Math.max(0,l.findIndex(c=>{ const r=c.no.getBoundingClientRect(); return r.bottom>0&&r.top<innerHeight*1.3; })),1)[0];
function novoCard(j){
  const c={jogo:j,d:null,pronto:false}; c.img=el('img',{alt:`${j.casa.nome} x ${j.fora.nome}`}); vaga(c); c.st=el('p',{className:'st',textContent:'Na fila'});
  const b=(t,f,cl='')=>{ const x=el('button',{textContent:t,disabled:true,className:cl}); x.onclick=f; return x; };
  const av=t=>{ if(t) c.st.textContent=t; else situacao(c); };
  c.bts=[b('Outro fundo',async()=>{ await porFundo(c.d,c.d.fundo+1); mostrar(c); }),b('Outro modelo',()=>{ trocarModelo(c.d); mostrar(c); }),b('Outro efeito',async()=>{ await porEfeito(c.d,c.d.efeito+1); mostrar(c); }),b('Estilo do nome',()=>{ c.d.nomes=(c.d.nomes+1)%Banner.NOMES.length; mostrar(c); }),b('Baixar',()=>baixar(c.d,[formato],av),'cheio'),b('Os 3 formatos',()=>baixar(c.d,Object.keys(Banner.FORMATOS),av)),b('Ajustar',()=>abrirAjuste(c))];
  c.no=el('article',{className:'card'},el('h3',{textContent:j.comp}),c.img,c.st,el('div',{className:'fila'},...c.bts)); cards.push(c); return c;
}
const trocarModelo=e=>{ const l=Banner.modelosPara(e), i=l.findIndex(m=>m.id===e.modelo); e.modelo=l[(i+1)%l.length].id; return Banner.MODELOS.find(m=>m.id===e.modelo).nome; };
let tmp=document.createElement('canvas');
async function mostrar(c){ if(c.d) try{ await pintarCard(c); }catch(e){ tmp=document.createElement('canvas'); if(c.d.efeito){ c.d.efeito=0; return mostrar(c); } c.st.textContent='Não consegui desenhar este banner. Toque em Ajustar e troque a foto.'; } }
const daLista=e=>e.modelo==='faixas'?Banner.lista:Banner.neon, paginas=(e,f)=>daLista(e).paginas(e.grupos,f);
const desenho=(cv,e,f,p=0)=>e.grupos?daLista(e).desenhar(cv,e,f,p):Banner.desenhar(cv,e,f);
async function pintarCard(c){ if(c.lista) c.pag=Math.min(c.pag,Math.max(0,paginas(c.d,formato).length-1)); desenho(tmp,c.d,formato,c.pag); const p=document.createElement('canvas'), k=720/tmp.width; p.width=720; p.height=Math.round(tmp.height*k); const x=p.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(tmp,0,0,p.width,p.height);
  const u=URL.createObjectURL(await new Promise(r=>p.toBlob(r,'image/jpeg',.9))), a=c.url; c.img.width=p.width; c.img.height=p.height; c.img.src=u; c.url=u; if(a) setTimeout(()=>URL.revokeObjectURL(a),3e3); }
// ---------- Jogos do dia: um banner só com a lista, por campeonato ----------
// a cor mais viva e presente na logo do cliente; logo cinza, preta ou branca não decide nada
function corDaLogo(i){ if(!i) return null; try{ const n=60, c=el('canvas',{width:n,height:n}), x=c.getContext('2d'); x.drawImage(i,0,0,n,n); const p=x.getImageData(0,0,n,n).data, g={}; for(let k=0;k<p.length;k+=4){ if(p[k+3]<150) continue; const v=[p[k],p[k+1],p[k+2]], M=Math.max(...v), m=Math.min(...v); if(M-m<60) continue; const id=v.map(a=>a>>5).join(), o=g[id]=g[id]||[0,0,0,0,0]; o[0]+=(M-m)/255; o[1]++; v.forEach((a,q)=>o[q+2]+=a); }
  const o=Object.values(g).sort((a,b)=>b[0]-a[0])[0]; return o&&o[1]>25?'#'+o.slice(2).map(a=>Math.round(a/o[1]).toString(16).padStart(2,'0')).join(''):null; }catch(e){ return null; } }
const miniatura=i=>{ if(!i) return null; const k=Math.min(1,240/Math.max(i.naturalWidth,i.naturalHeight)), c=el('canvas',{width:Math.round(i.naturalWidth*k),height:Math.round(i.naturalHeight*k)}), x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(i,0,0,c.width,c.height); return c; }; // são muitos escudos: guarda só o tamanho usado
async function abrirLista(js,iso,v){
  const fora=new Set(ler('campFora',[])), canais=ler('canais',{}), itens=[...js].sort((a,b)=>new Date(a.data)-new Date(b.data)).map(j=>{ const t=x=>({nome:x.nome,cor:x.cor,img:null}); return {id:j.id,comp:j.comp,logoUrl:j.compLogo,urls:[j.casa.escudo,j.fora.escudo],casa:t(j.casa),fora:t(j.fora),hora:Fontes.quando(j.data).split(' ').pop(),ord:+new Date(j.data),canal:canais[j.id]||'',sim:!fora.has(j.comp)}; });
  const comps=[...new Set(js.map(j=>j.comp))], logos={}, c={lista:true,pag:0,d:{grupos:[],data:new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'}).format(new Date(iso+'T12:00:00Z')),modelo:ler('modeloLista','neon'),cor:ler('corLista',null)||corDaLogo(cliente.logo)||'#19e35a',fundo:0,efeito:0,nomes:NOME_PADRAO,cliente}};
  const agrupar=()=>{ c.d.grupos=comps.map(k=>({comp:k,logo:logos[k]||null,itens:itens.filter(i=>i.comp===k&&i.sim)})).filter(g=>g.itens.length); }, ver=async()=>{ agrupar(); vazio(); await mostrar(c); situacao(c); };
  const vazio=()=>{ const n=c.d.grupos.length>0; c.bts.forEach(b=>b.disabled=!n); };
  const b=(t,f,cl='')=>{ const x=el('button',{textContent:t,className:cl,disabled:true}); x.onclick=f; return x; }, av=t=>{ if(t) c.st.textContent=t; else situacao(c); };
  c.img=el('img',{alt:'Jogos do dia'}); vaga(c); c.st=el('p',{className:'st',textContent:'Montando a lista'});
  const passar=n=>()=>{ const t=paginas(c.d,formato).length; c.pag=(c.pag+n+t)%t; mostrar(c); situacao(c); };
  c.vira=el('div',{className:'fila vira',hidden:true},b('Imagem anterior',passar(-1)),b('Próxima imagem',passar(1)));
  c.bts=[...c.vira.children,b('Outro modelo',()=>{ c.d.modelo=c.d.modelo==='faixas'?'neon':'faixas'; gravar('modeloLista',c.d.modelo); c.pag=0; mostrar(c); situacao(c); }),b('Outra cor',()=>{ const l=Banner.neon.CORES.map(x=>x[1]); porCor(l[(l.indexOf(c.d.cor)+1)%l.length]); mostrar(c); }),b('Outro fundo',async()=>{ await porFundo(c.d,c.d.fundo+1); mostrar(c); }),b('Outro efeito',async()=>{ await porEfeito(c.d,c.d.efeito+1); mostrar(c); }),b('Estilo da letra',()=>{ c.d.nomes=(c.d.nomes+1)%Banner.NOMES.length; mostrar(c); }),b('Baixar',()=>baixar(c.d,[formato],av),'cheio'),b('Os 3 formatos',()=>baixar(c.d,Object.keys(Banner.FORMATOS),av))];
  const cor=el('input',{type:'color',value:c.d.cor}); let q=0; const porCor=v=>{ c.d.cor=cor.value=v; gravar('corLista',v); }; cor.oninput=()=>{ porCor(cor.value); clearTimeout(q); q=setTimeout(()=>mostrar(c),200); };
  const escolha=el('details',{className:'escolha'},el('summary',{textContent:'Escolher os jogos e os canais'}),el('label',{textContent:'Cor do banner'},cor),...comps.map(k=>{ const seus=itens.filter(i=>i.comp===k), cx=el('input',{type:'checkbox'}), filhos=seus.map(i=>{ const f=el('input',{type:'checkbox',checked:i.sim}); f.onchange=()=>{ i.sim=f.checked; marca(); ver(); }; const tv=el('input',{type:'text',value:i.canal,placeholder:'Canal',maxLength:40,ariaLabel:`Canal de ${i.casa.nome} x ${i.fora.nome}`}); let w=0; tv.oninput=()=>{ i.canal=tv.value.trim(); i.canal?canais[i.id]=i.canal:delete canais[i.id]; gravar('canais',Object.fromEntries(Object.entries(canais).slice(-200))); clearTimeout(w); w=setTimeout(ver,400); };
      return {i,f,no:el('div',{className:'jogo'},el('label',{className:'marca'},f,`${i.hora}  ${i.casa.nome} x ${i.fora.nome}`),tv)}; });
    const marca=()=>{ const n=seus.filter(i=>i.sim).length; cx.checked=n===seus.length; cx.indeterminate=n>0&&n<seus.length; }; marca();
    cx.onchange=()=>{ filhos.forEach(({i,f})=>{ i.sim=f.checked=cx.checked; }); cx.checked?fora.delete(k):fora.add(k); gravar('campFora',[...fora]); ver(); };
    return el('div',{},el('label',{className:'marca forte'},cx,k),...filhos.map(x=>x.no)); }));
  c.no=el('article',{className:'card'},el('h3',{textContent:'Jogos do dia'}),c.img,c.st,c.vira,el('div',{className:'fila'},...c.bts.slice(2)),escolha); $('lista').prepend(c.no); cards.unshift(c);
  const [[,est]]=await Promise.all([preparar(),porFundo(c.d,Banner.FUNDOS.indexOf('Faixas'))]); if(v!==vez) return; c.d.estadio=est; await ver();
  const f=[...comps.map(k=>async()=>{ logos[k]=miniatura(await Fontes.imagem(js.find(j=>j.comp===k).compLogo)); }),...itens.flatMap(i=>[['casa',0],['fora',1]].map(([k,n])=>async()=>{ i[k].img=miniatura(await Fontes.imagem(i.urls[n])); }))], tot=f.length;
  await Promise.all([0,1,2,3,4,5].map(async()=>{ while(f.length&&v===vez) await f.shift()().catch(()=>0); if(v===vez&&f.length===0) return; })); if(v===vez) await ver();
}
async function montar(c,v){
  const j=c.jogo; c.st.textContent='Buscando as fotos';
  const lado=t=>({time:t,nome:t.nome,cor:t.cor,escudo:null,foto:null,jogador:'',opcoes:[],ajuste:{zoom:1,x:0,y:0}});
  const n={casa:lado(j.casa),fora:lado(j.fora),comp:j.comp,compLogo:null,quando:Fontes.quando(j.data),local:j.local||'',canais:j.canais||(j.local?[j.local]:[]),canaisTexto:(j.canais||[]).join(', '),cliente,destaque:ler('cor','#d3121a'),fundo:0,efeito:0,nomes:NOME_PADRAO,modelo:'confronto'};
  coresDiferentes(n);
  const [[,est],e1,e2,cl]=await Promise.all([preparar(),Fontes.imagem(j.casa.escudo),Fontes.imagem(j.fora.escudo),Fontes.imagem(j.compLogo)]);
  Object.assign(n,{estadio:est,compLogo:cl}); n.casa.escudo=e1; n.fora.escudo=e2;
  await Promise.all(['casa','fora'].map(k=>destaque(n[k],true))); if(v!==vez) return;
  c.d=n; await respiro(); await mostrar(c); c.bts.forEach(b=>b.disabled=false); situacao(c);
}
function situacao(c){ if(c.lista){ const g=c.d.grupos, n=g.reduce((s,x)=>s+x.itens.length,0), t=paginas(c.d,formato).length; c.vira.hidden=t<2; c.st.textContent=n?`${n} ${n===1?'jogo':'jogos'} em ${g.length} ${g.length===1?'campeonato':'campeonatos'}${t>1?`. Imagem ${c.pag+1} de ${t}`:''}`:'Marque pelo menos um jogo.'; return; } const f=['casa','fora'].filter(k=>!c.d[k].foto).map(k=>c.d[k].nome); c.st.textContent=f.length?`Sem foto recortada: ${f.join(' e ')}. Toque em Ajustar para enviar uma.`:`${c.d.casa.jogador} e ${c.d.fora.jogador}`; }
// rapido: para no primeiro destaque com recorte. Senão, junta até 5 opções para trocar.
async function destaque(L,rapido){
  const tentar=async ds=>{ for(const p of ds){ if(rapido?L.foto:L.opcoes.length>=5) return; if(L.opcoes.some(o=>o.nome===p.nome)) continue;
    let r=null; try{ r=await Fontes.recorte(p.nome,L.time.completo,p.inteiro); }catch(e){ return; } if(!r) continue; L.opcoes.push({nome:p.nome,foto:r.foto});
    if(!L.foto){ const i=await Fontes.imagem(r.foto); if(i){ L.foto=i; L.jogador=p.nome; } } } };
  try{ await tentar(await Fontes.destaques(L.time,3,rapido)); if(!L.foto||!rapido) await tentar(await Fontes.destaques(L.time,rapido?4:7)); }catch(e){} // na lista, até 4 nomes: a chave grátis tem limite por minuto
}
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
$('modelo').onclick=()=>{ $('aviso').textContent=`Modelo ${trocarModelo(d)}`; pintar(); };
$('fundo').onchange=async()=>{ await porFundo(d,+$('fundo').value); pintar(); };
// ---------- ajustes opcionais ----------
function preencher(){ listar(); $('tQuando').value=d.quando; $('tCasa').value=d.casa.nome; $('tFora').value=d.fora.nome; $('tCanais').value=d.canaisTexto||''; $('tCor').value=d.destaque; ['casa','fora'].forEach(montarLado); mover(null); }
const liga=(id,f)=>$(id).addEventListener('input',e=>{ f(e.target.value); repintar(); });
liga('tQuando',v=>d.quando=v); liga('tCasa',v=>d.casa.nome=v); liga('tFora',v=>d.fora.nome=v); liga('tCor',v=>{ d.destaque=v; gravar('cor',v); });
liga('tCanais',v=>{ d.canaisTexto=v; const c=v.split(',').map(t=>t.trim()).filter(Boolean); d.canais=c.length?c:(d.local?[d.local]:[]); });

// ---------- logo e telefone do cliente: salva uma vez, vale para todos ----------
let refaz=0; const refazerTodos=async()=>{ const v=++refaz; for(const c of cards.filter(c=>c.d)){ if(v!==refaz) return; await mostrar(c); await respiro(); } };
let espera; $('cTel').addEventListener('input',()=>{ cliente.telefone=$('cTel').value.trim(); gravar('telefone',cliente.telefone); clearTimeout(espera); espera=setTimeout(refazerTodos,500); });
const NOMES_REDES=['instagram','youtube','tiktok','facebook']; NOMES_REDES.forEach(n=>$('r_'+n).addEventListener('input',()=>{ cliente.redes[n]=$('r_'+n).value.trim(); gravar('redes',cliente.redes); clearTimeout(espera); espera=setTimeout(refazerTodos,500); }));
$('cLogo').onchange=async()=>{ const f=$('cLogo').files[0]; if(!f) return; const u=URL.createObjectURL(f), i=await Fontes.imagem(u); if(!i){ $('cAviso').textContent='Essa imagem não abriu. Use PNG ou JPG.'; return; }
  const k=Math.min(1,900/Math.max(i.naturalWidth,i.naturalHeight)), v=el('canvas',{width:Math.round(i.naturalWidth*k),height:Math.round(i.naturalHeight*k)}); v.getContext('2d').drawImage(i,0,0,v.width,v.height); const s=v.toDataURL('image/png'); gravar('logo',s); await porLogo(s); const cl=!ler('corLista',null)&&corDaLogo(cliente.logo); if(cl) cards.filter(c=>c.lista).forEach(c=>c.d.cor=cl); refazerTodos(); };
async function porLogo(s){ cliente.logo=s?await Fontes.imagem(s):null; $('cPrevia').replaceChildren(...(cliente.logo?[el('img',{src:s,alt:'Sua logo'})]:[])); $('cTirar').hidden=!cliente.logo; $('cAviso').textContent=''; }
$('cTirar').onclick=async()=>{ gravar('logo',null); $('cLogo').value=''; await porLogo(null); refazerTodos(); };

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
async function usar(k,o){ $('aviso').textContent='Trocando a foto'; const i=await Fontes.imagem(o.foto); if(!i){ $('aviso').textContent='Essa foto não abriu.'; return; } const L=d[k]; L.foto=i; L.jogador=o.nome; L.ajuste={zoom:1,x:0,y:0}; L.zoomEl.value=1; $('aviso').textContent=`Agora com ${o.nome}.`; opcoes(k); pintar(); }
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
  const k=novoCard(jogo); $('lista').prepend(k.no); k.no.scrollIntoView(); montar(k,vez); };

$('mData').value=Fontes.hoje(); if(Fontes.pronto){ $('dias').hidden=$('mao').hidden=true; $('previa').hidden=false; }
(async()=>{ cliente.telefone=$('cTel').value=ler('telefone',''); cliente.redes=ler('redes',{}); NOMES_REDES.forEach(n=>$('r_'+n).value=cliente.redes[n]||''); const l=ler('logo',null); if(l) await porLogo(l); const q=new URLSearchParams(location.search), dia=/^\d{4}-\d\d-\d\d$/.test(q.get('dia')||'')?q.get('dia'):Fontes.hoje(); cliente.guia=q.has('guia'); // ?dia=AAAA-MM-DD abre outra data; ?guia mostra o lugar da logo e do telefone
  if(dia!==Fontes.hoje()) marcar(''); preparar(); abrirNoticias(); abrirDia(dia); })();
