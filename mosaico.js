/* Quasar Studio: mosaico dobrado do Início.
   Uma folha com vincos inclinados, um painel por seção. O painel tocado sai da folha, cresce até a tela e abre a seção.
   Cada painel é um botão do tamanho da tela, recortado; a dobra é uma matriz por painel, então a foto nunca estica.

   const m = QuasarMosaico(elemento, {secoes, aoAbrir(id), aoComecar(id), aoVoltar(id)});
   secoes: [{id, nome, nota, img, imgPe, pos:'50% 30%', posPe, foco:[x,y,altura], focoPe}]  foco em frações da foto: centro e quanto da altura aparece
   selo: {img, prop:[largura,altura] do desenho dentro da imagem quadrada, canto, cantoPe}  marca oficial que identifica a seção, em 'esq' ou 'dir', no alto do painel, ou em 'nome', logo acima dele
   m.desdobrar()  a folha se abre (chegada)      m.voltar()  a seção volta para o lugar dela
   m.abrir(id)    abre sem toque                 m.medir()   refaz as medidas
   m.dobrar(f)    dobra a folha um pouco, para quando algo sobe por cima dela
   folgaBase(pe,W,H)  quantos pixels do pé da tela ficam livres para outra peça */
(function(){
'use strict';
const SVG='http://www.w3.org/2000/svg', lim=(v,a,b)=>v<a?a:v>b?b:v, mix=(a,b,t)=>a+(b-a)*t;
const sai=t=>1-Math.pow(1-t,3.4), vaiVem=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
// matriz que leva o quadrado unitário a quatro cantos (topo-esq, topo-dir, base-dir, base-esq)
function doQuadrado(q){ const [x0,y0]=q[0],[x1,y1]=q[1],[x2,y2]=q[2],[x3,y3]=q[3], sx=x0-x1+x2-x3, sy=y0-y1+y2-y3, dx1=x1-x2, dx2=x3-x2, dy1=y1-y2, dy2=y3-y2, d=dx1*dy2-dx2*dy1||1e-9, g=(sx*dy2-dx2*sy)/d, h=(dx1*sy-sx*dy1)/d;
  return [x1-x0+g*x1,x3-x0+h*x3,x0,y1-y0+g*y1,y3-y0+h*y3,y0,g,h,1]; }
const inversa=m=>{ const [a,b,c,d,e,f,g,h,i]=m; return [e*i-f*h,c*h-b*i,b*f-c*e,f*g-d*i,a*i-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d]; };
const vezes=(a,b)=>{ const r=[]; for(let i=0;i<3;i++) for(let j=0;j<3;j++) r.push(a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j]); return r; };
// com a folha quase fechada um painel pode ficar dobrado sobre si mesmo, e aí não existe matriz que sirva: ele saía como um borrão atravessando a tela.
// Nesses instantes os cantos chegam só o necessário para perto de um paralelogramo.
function firme(q){ const bom=q=>{ const m=doQuadrado(q), w=[1,1+m[6],1+m[6]+m[7],1+m[7]], a=Math.min(...w), vira=[0,1,2,3].every(k=>{ const [x,y]=q[k], [r,s]=q[(k+1)%4], [o,p]=q[(k+3)%4]; return (r-x)*(p-y)-(s-y)*(o-x)>4; }); return vira&&a>0&&Math.max(...w)/a<9; }; if(bom(q)) return q;
  const e=i=>[0,1,2,3].map(k=>q[k][i]), [c,u,v]=[[1,1,1,1],[-1,1,1,-1],[-1,-1,1,1]].map(s=>[0,1].map(i=>e(i).reduce((t,x,k)=>t+x*s[k],0)/4)), _=u[0]<2&&(u[0]=2,u[1]=lim(u[1],-2,2)), p=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[0,1].map(i=>c[i]+a*u[i]+b*v[i])); let a=0,b=1; for(let n=0;n<9;n++){ const m=(a+b)/2; if(bom(q.map((x,k)=>[mix(x[0],p[k][0],m),mix(x[1],p[k][1],m)]))) b=m; else a=m; } return q.map((x,k)=>[mix(x[0],p[k][0],b),mix(x[1],p[k][1],b)]); }
// a conta é acertada pelo meio do painel, não pelo canto da tela, que pode ficar atrás do olho
function matriz(de,para){ const m=vezes(doQuadrado(firme(para)),inversa(doQuadrado(de))), k=4/de.reduce((s,a)=>s+m[6]*a[0]+m[7]*a[1]+m[8],0), n=m.map(v=>+(v*k).toFixed(8)); return `matrix3d(${n[0]},${n[3]},0,${n[6]},${n[1]},${n[4]},0,${n[7]},0,0,1,0,${n[2]},${n[5]},0,${n[8]})`; }

window.QuasarMosaico=function(raiz,op){
  const S=op.secoes, calmo=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  let adiar=!!op.adiar,W=1,H=1,pe=false,C=2,R=3,D=1000,A=20,P=[],flat=[],aberto=-1,ocupado=false,volta=null,mouse=null,onda=0,quadro=0,base=0;
  raiz.classList.add('mosaico'); raiz.innerHTML='';
  const vincos=document.createElementNS(SVG,'svg'); vincos.setAttribute('class','mz-vincos'); vincos.setAttribute('aria-hidden','true');
  const vinco=document.createElementNS(SVG,'path'), contorno=document.createElementNS(SVG,'path'); vinco.setAttribute('class','mz-vinco'); contorno.setAttribute('class','mz-contorno'); vincos.append(vinco);
  const frente=vincos.cloneNode(false); frente.append(contorno); frente.style.zIndex=12; contorno.style.opacity=0;
  S.forEach((s,i)=>{ const b=document.createElement('button'); b.type='button'; b.className='mz-painel'; b.dataset.id=s.id;
    b.innerHTML='<img alt="" decoding="async" draggable="false"><span class="mz-dobra"></span><span class="mz-sombra"></span><span class="mz-veu"></span><span class="mz-nome"></span>';
    const [img,dobra,sombra,veu,nome]=b.children; nome.textContent=s.nome; if(s.nota){ const n=document.createElement('small'); n.className='mz-nota'; n.textContent=s.nota; nome.append(n); }
    let selo=null; if(s.selo){ selo=new Image(); selo.className='mz-selo'; selo.alt=''; selo.decoding='async'; selo.draggable=false; selo.onerror=()=>{ selo.remove(); P[i].selo=null; }; selo.src=s.selo.img; b.append(selo); }
    P.push({s,i,b,img,dobra,sombra,veu,nome,selo,realce:0,alvo:0}); raiz.append(b);
    const acende=v=>()=>{ P[i].alvo=v; mover(); };
    b.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse') acende(1)(); }); b.addEventListener('pointerdown',acende(1)); ['pointerleave','pointercancel','blur'].forEach(e=>b.addEventListener(e,acende(0)));
    b.addEventListener('focus',()=>{ if(b.matches(':focus-visible')) acende(1)(); });
    b.addEventListener('click',async()=>{ if(op.espera) await op.espera(); abrir(s.id); });
    b.firstChild.addEventListener('error',e=>{ const i=e.target; if(/\.avif$/.test(i.src)) i.src=i.src.replace(/avif$/,'webp'); }); }); // navegador que não abre AVIF fica com o WebP
  raiz.append(vincos,frente);

  // ---------- a folha: malha de vincos, em pé 2 x 3 e deitada 3 x 2 ----------
  function medir(){ const r=raiz.getBoundingClientRect(); W=r.width||innerWidth; H=r.height||innerHeight; const antes=pe; pe=W/H<.92; C=pe?2:3; R=Math.ceil(S.length/C); D=Math.max(W,H)*1.5; A=pe?W*.075:W*.028;
    const ix=pe?W*.052:W*.021, iy=pe?H*.017:H*.026, mx=ix+A*.5+8, my=iy+A*.6+8, xs=pe?[0,.5,1]:[0,.335,.665,1], ys=pe?[0,.352,.672,1]:[0,.51,1]; flat=[];
    for(let j=0;j<=R;j++) for(let i=0;i<=C;i++){ const x=i===0?-mx:i===C?W+mx:W*xs[i], y=j===0?-my:j===R?H+my:H*ys[j]; flat.push([x+(j%2?ix:-ix),y+(i%2?-iy:iy)]); }
    for(const p of P){ const i=p.i%C, j=(p.i/C)|0, v=(a,b)=>b*(C+1)+a; p.v=[v(i,j),v(i+1,j),v(i+1,j+1),v(i,j+1)]; p.par=(i+j)%2; p.col=i; p.lin=j;
      const f=(pe&&p.s.imgPe)?p.s.imgPe:p.s.img; if(p.src!==f){ p.src=f; const q=pe?p.s.miniPe||p.s.mini:p.s.mini; if(q){ p.img.style.background=`#060b14 url(${q}) 0 0/100% 100%`; } if(!q||!adiar) p.img.src=f; } p.pos=(pe?p.s.posPe:p.s.pos)||'50% 30%'; recorte(p); }
    if(aberto<0) descanso(); else cheio(P[aberto]); if(antes!==pe&&op.aoMudar) op.aoMudar(pe); }
  // que pedaço da foto (na escala da tela cheia) aparece dentro do painel
  function recorte(p){ const q=p.v.map(k=>flat[k]), x0=Math.min(...q.map(a=>a[0])), x1=Math.max(...q.map(a=>a[0])), y0=Math.min(...q.map(a=>a[1])), y1=Math.max(...q.map(a=>a[1])), bw=x1-x0, bh=y1-y0;
    const nw=p.img.naturalWidth||(pe?640:1536), nh=p.img.naturalHeight||1024, k=Math.max(W/nw,H/nh), [ox,oy]=p.pos.split(' ').map(t=>parseFloat(t)/100), dx=(W-nw*k)*ox, dy=(H-nh*k)*oy;
    const [fx,fy,fh]=(pe?p.s.focoPe:p.s.foco)||[.5,.4,.8], iw=nw*k, ih=nh*k, esc=Math.max(bh/(fh*ih),bw/iw,bh/ih), uw=bw/esc, uh=bh/esc, vx=(Math.max(x0,0)+Math.min(x1,W))/2-x0, vy=(Math.max(y0,0)+Math.min(y1,H))/2-y0, ux=lim(dx+fx*iw-vx/esc,dx,dx+iw-uw), uy=lim(dy+fy*ih-vy/esc,dy,dy+ih-uh);
    const im=p.img.style; im.left=dx+'px'; im.top=dy+'px'; im.width=iw+'px'; im.height=ih+'px';
    p.uv=q.map(a=>[ux+(a[0]-x0)/esc,uy+(a[1]-y0)/esc]); p.esc=esc; p.caixa=[x0,y0,bw,bh]; p.uvo=[ux,uy]; p.centro=[(x0+x1)/2,(y0+y1)/2];
    const px=v=>v.toFixed(1)+'px', cx=v=>ux+uw*v+W*.2, cy=v=>uy+uh*v+H*.2;
    p.dobra.style.background=`linear-gradient(to bottom,rgba(2,5,11,0) ${px(cy(.46))},rgba(2,5,11,.5) ${px(cy(.76))},rgba(2,5,11,.86) ${px(cy(.97))}),`+(p.par?`linear-gradient(97deg,rgba(168,208,255,.17) ${px(cx(0))},rgba(168,208,255,0) ${px(cx(.32))},rgba(2,5,11,0) ${px(cx(.62))},rgba(2,5,11,.46) ${px(cx(1))})`:`linear-gradient(83deg,rgba(2,5,11,.42) ${px(cx(0))},rgba(2,5,11,0) ${px(cx(.36))},rgba(168,208,255,0) ${px(cx(.7))},rgba(168,208,255,.17) ${px(cx(1))})`);
    // nome: no canto de baixo do painel; aberto, vira o título da seção
    const folga=pe?Math.max(14,W*.04):Math.max(20,W*.016), esq=Math.max(q[0][0],q[3][0],0)+folga, dir=Math.min(q[1][0],q[2][0],W)-folga*.6, pes=Math.min(q[2][1],q[3][1],H-(p.lin===R-1&&op.folgaBase?op.folgaBase(pe,W,H):0))-folga*(p.lin===R-1?1.5:1.1);
    const n=p.nome, corpo=pe?lim(W*.092,28,54):lim(Math.min(W*.032,H*.062),26,92), t=op.titulo?op.titulo(pe,W,H):{x:pe?W*.05:W*.045,y:H*.5,corpo:pe?lim(W*.17,52,104):lim(Math.min(W*.07,H*.14),56,190)};
    n.style.fontSize=t.corpo+'px'; n.style.width='auto'; n.style.maxWidth=(dir-esq)/corpo*t.corpo+'px'; const h=n.offsetHeight; const nn=n.querySelector('.mz-nota'), hn=nn?nn.offsetHeight+t.corpo*.17:0, e=corpo/t.corpo/esc;
    p.nomeDe=[ux+(esq-x0)/esc,uy+(pes-y0)/esc-h*e,e]; p.nomePara=[t.x,t.y-(h-hn),1]; p.nota=nn;
    // selo: no canto livre do alto do painel; quando o painel cresce, acompanha o nome ou fica no mesmo ponto da foto, sem passar por cima do jogador
    if(p.selo){ const [pw,ph]=p.s.selo.prop, alto=pe?lim(H*.078,48,84):lim(H*.135,58,132), lado=alto/ph, sobra=lado*(1-pw)/2, topo=(pe?p.s.selo.cantoPe:p.s.selo.canto)==='nome'?pes-h*e*esc-folga*.7-alto:Math.max(q[0][1],q[1][1],0)+folga*(pe?.9:1.5), dirS=Math.min(q[1][0],q[2][0],W)-folga, sx=(pe?p.s.selo.cantoPe:p.s.selo.canto)==='dir'?dirS-lado+sobra:esq-sobra, sy=topo-lado*(1-ph)/2;
      p.selo.style.width=p.selo.style.height=lado+'px'; const z=t.corpo*1.25/alto; p.seloDe=[ux+(sx-x0)/esc,uy+(sy-y0)/esc,1/esc]; p.seloPara=(pe?p.s.selo.cantoPe:p.s.selo.canto)==='nome'?[t.x-sobra*z,t.y-(h-hn)-t.corpo*1.45-lado*z*(1-ph)/2,z]:p.seloDe; } }

  // ---------- celular: a folha é feita de cartas ----------
  // Cada painel é uma tela inteira recortada: seis deles, redesenhados a cada quadro, engasgavam o celular. Em pé, o que se vê é uma carta do tamanho do painel, desenhada uma vez, que só muda de lugar e de luz.
  // O painel de verdade fica vazio por baixo, para o toque, e só se veste quando é ele que cresce até a tela.
  let fixas=null, arestas=null, refaz=0; const cartaDe=p=>fixas&&p.carta;
  function vestir(){ if(!pe||calmo()||aberto>=0||ocupado) return; const caixa=document.createElement('div'); caixa.className='mz-cartas mz-fixas'; caixa.setAttribute('aria-hidden','true'); const cs=P.map(p=>carta(p)); caixa.append(...cs.map(c=>c.el)); if(!arestas){ arestas=[0,1,2,3].map(()=>{ const a=document.createElement('i'); a.className='mz-aresta'; return a; }); raiz.append(...arestas); }
    const velha=fixas; fixas=caixa; P.forEach((p,i)=>{ p.carta=cs[i]; p.b.classList.add('mz-oco'); }); vincos.style.display=frente.style.display='none'; raiz.append(caixa); if(velha) velha.remove(); }
  function despir(){ if(!fixas) return; fixas.remove(); fixas=null; P.forEach(p=>{ p.carta=null; p.b.classList.remove('mz-oco','mz-solto'); }); arestas.forEach(a=>a.style.opacity=0); vincos.style.display=frente.style.display=''; }
  const vestirJa=()=>{ cancelAnimationFrame(refaz); refaz=requestAnimationFrame(()=>{ if(aberto<0&&!ocupado){ vestir(); folha(base); } }); };
  // a borda dourada: quatro traços que só se movem
  function borda(q,o){ arestas.forEach((a,k)=>{ if(o>.002){ const [x,y]=q[k], [r,s]=q[(k+1)%4], l=Math.hypot(r-x,s-y)||1, c=(r-x)/l, z=(s-y)/l, e=(l+3)/100; a.style.transform=`matrix(${c*e},${z*e},${-z},${c},${x-c*1.5+z*1.5},${y-z*1.5-c*1.5})`; } a.style.opacity=o.toFixed(3); }); }
  function porCarta(p,para,sombra,dobra,frente,fio=1){ const c=p.carta; c.el.style.transform=matriz(c.q,para); c.luzes.style.opacity=(1-sombra).toFixed(3); c.dobra.style.opacity=dobra; c.fio.style.opacity=Math.round(fio*4)/4; c.el.style.zIndex=frente?2:1; }

  // ---------- desenho ----------
  const proj=v=>{ const k=D/(D-v[2]); return [W/2+(v[0]-W/2)*k,H/2+(v[1]-H/2)*k]; };
  // vértice da folha: f=0 aberta em repouso, f=1 fechada como sanfona
  function vertice(k,f){ const [x,y]=flat[k], i=k%(C+1), j=(k/(C+1))|0, s=(i%2?1:-1)*.62+(j%2?.38:-.38), kx=1-f*.93, ky=1-f*.34, on=mouse&&onda?Math.exp(-((x-mouse[0])**2+(y-mouse[1])**2)/(W*W*.03))*onda:0;
    return [W/2+(x-W/2)*kx,H/2+(y-H/2)*ky,s*A*(1+f*3.2)-f*D*.25+on*A*1.1]; }
  function luz(v){ const a=[v[2][0]-v[0][0],v[2][1]-v[0][1],v[2][2]-v[0][2]], b=[v[3][0]-v[1][0],v[3][1]-v[1][1],v[3][2]-v[1][2]], n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], m=Math.hypot(...n)||1; return (-.52*n[0]-.42*n[1]+.74*Math.abs(n[2]))/m; }
  const tinta=v=>lim((.76-luz(v))*1.05,0,.8);
  const traco=q=>'M'+q.map(a=>a[0].toFixed(1)+' '+a[1].toFixed(1)).join('L')+'Z';
  function por(p,uv,para,sombra,dobra,nome){ const b=p.b.style; b.transform=matriz(uv,para); b.clipPath=b.webkitClipPath=`polygon(${uv.map(a=>a[0].toFixed(2)+'px '+a[1].toFixed(2)+'px').join(',')})`; p.sombra.style.opacity=sombra.toFixed(3); p.dobra.style.opacity=dobra; p.veu.style.opacity=nome; const d=p.nomeDe, t=p.nomePara; p.nome.style.transform=`translate(${mix(d[0],t[0],nome)}px,${mix(d[1],t[1],nome)}px) scale(${mix(d[2],t[2],nome)})`; if(p.nota) p.nota.style.opacity=1-lim(nome*3,0,1);
    if(p.selo&&p.seloDe){ const a=p.seloDe, c=p.seloPara; p.selo.style.transform=`translate(${mix(a[0],c[0],nome)}px,${mix(a[1],c[1],nome)}px) scale(${mix(a[2],c[2],nome)})`; p.selo.style.opacity=1-lim((nome-.7)/.3,0,1); } }
  // folha inteira, com o quanto cada vértice está fechado
  function folha(f){ const V=flat.map((_,k)=>vertice(k,typeof f==='function'?f(k):f)), Q=V.map(proj); let d='';
    for(const p of P){ let v=p.v.map(k=>V[k]), q=p.v.map(k=>Q[k]); const r=p.realce; if(r>.001){ const c=[0,1].map(e=>q.reduce((s,a)=>s+a[e],0)/4), z=1+.055*r; q=q.map(a=>[c[0]+(a[0]-c[0])*z,c[1]+(a[1]-c[1])*z]); } p.q=q; p.t=tinta(v); por(p,p.uv,q,p.t*(1-r*.85),1-.25*r,0); if(cartaDe(p)) porCarta(p,q,p.t*(1-r*.85),1-.25*r,r>.001); p.b.style.zIndex=r>.001?7:1; if(r<=.001) d+=traco(q); }
    const m=P.reduce((a,p)=>p.realce>a.realce?p:a,P[0]); if(fixas) return borda(m.q,m.realce); vinco.setAttribute('d',d); if(m.realce>.001){ contorno.setAttribute('d',traco(m.q)); contorno.style.opacity=m.realce; } else contorno.style.opacity=0; }
  function descanso(){ P.forEach(p=>{ p.b.style.visibility=''; p.b.style.willChange=''; p.b.tabIndex=0; p.b.style.cursor=''; }); vincos.style.opacity=1; if(pe) vestir(); else despir(); folha(base); }
  const tela=()=>[[0,0],[W,0],[W,H],[0,H]];
  function cheio(p){ despir(); P.forEach(o=>{ o.b.style.visibility=o===p?'':'hidden'; o.b.style.willChange=''; o.b.tabIndex=-1; }); p.b.style.cursor='default'; p.b.style.zIndex=10; por(p,tela(),tela(),0,0,1); vincos.style.opacity=0; contorno.style.opacity=0; }
  // realce do painel sob o dedo ou o cursor, e a onda que o cursor faz na folha
  function mover(){ if(!ocupado) tirarCartas(); if(quadro||ocupado||aberto>=0) return; const passo=()=>{ quadro=0; if(ocupado||aberto>=0) return; let vivo=false; for(const p of P){ const d=p.alvo-p.realce; if(Math.abs(d)>.004){ p.realce+=d*.26; vivo=true; } else p.realce=p.alvo; } const o=(mouse?1:0)-onda; if(Math.abs(o)>.01){ onda+=o*.14; vivo=true; } else onda=mouse?1:0; folha(base); if(vivo) quadro=requestAnimationFrame(passo); }; quadro=requestAnimationFrame(passo); }
  raiz.addEventListener('pointermove',e=>{ if(e.pointerType!=='mouse') return; mouse=[e.clientX,e.clientY]; mover(); }); raiz.addEventListener('pointerleave',()=>{ mouse=null; mover(); });

  function rodar(ms,f){ ocupado=true; cancelAnimationFrame(quadro); quadro=0; P.forEach(p=>p.b.style.willChange='transform'); return new Promise(ok=>{ let t0=0, ant=0, lentas=0; const g=t=>{ if(!t0) t0=t; if(ant&&t-ant>220) lentas++; ant=t; const k=lentas>1?1:Math.min(1,(t-t0)/ms); /* aparelho que não acompanha o movimento vai direto para o fim */ f(k); if(k<1) requestAnimationFrame(g); else { ocupado=false; ok(); } }; requestAnimationFrame(g); }); }

  // ---------- chegada: a sanfona fechada se abre do meio para os lados ----------
  // Cada painel vira uma carta do tamanho dele, desenhada uma vez só, com cópias do que o painel já tem. O caminho inteiro é calculado antes e entregue pronto ao navegador, que só move
  // e clareia as cartas, um passo pronto por vez (120 por segundo): carregar programas e fotos ao mesmo tempo não faz a folha engasgar. No fim, o mosaico de verdade já está parado por baixo.
  let cartas=null; const doisQuadros=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  function tirarCartas(ms){ const c=cartas; if(!c) return; cartas=null; if(!ms) return c.remove(); c.animate([{opacity:1},{opacity:0}],{duration:ms,easing:'ease-out',fill:'forwards'}).finished.catch(()=>0).then(()=>c.remove()); }
  function carta(p){ const [x0,y0,bw,bh]=p.caixa, [ux,uy]=p.uvo, e=p.esc, q=p.v.map(k=>[flat[k][0]-x0,flat[k][1]-y0]), novo=(o,c)=>{ const n=document.createElement(o); if(c) n.className=c; return n; }, el=novo('div','mz-carta'), luzes=novo('div','mz-luz'), corte=novo('div','mz-corte'), chapa=novo('div','mz-chapa'), fio=vincos.cloneNode(false), img=p.img.cloneNode(), base=novo('div','mz-base'), m=[0,1].map(e=>q.reduce((s,a)=>s+a[e],0)/4);
    el.style.cssText=`width:${bw}px;height:${bh}px;left:${-m[0]}px;top:${-m[1]}px;transform-origin:${m[0]}px ${m[1]}px`; corte.style.clipPath=corte.style.webkitClipPath=base.style.clipPath=base.style.webkitClipPath=`polygon(${q.map(a=>a[0].toFixed(2)+'px '+a[1].toFixed(2)+'px').join(',')})`; chapa.style.cssText=`width:${W}px;height:${H}px;transform:translate(${-ux*e}px,${-uy*e}px) scale(${e})`; img.decoding='sync'; const dobra=p.dobra.cloneNode(); dobra.style.opacity=1;
    const t=vinco.cloneNode(); t.setAttribute('d',traco(q)); t.style.strokeOpacity=Math.min(2.4,1/(1-tinta(p.v.map(k=>vertice(k,base))))); fio.style.opacity=1; fio.style.display=''; fio.append(t); chapa.append(img,dobra); corte.append(chapa,fio); luzes.append(corte); el.append(base,luzes);
    const copia=(o,[x,y,k])=>{ const n=o.cloneNode(true); n.style.transform=`translate(${(x-ux)*e}px,${(y-uy)*e}px) scale(${k*e})`; el.append(n); }; copia(p.nome,p.nomeDe); if(p.selo&&p.seloDe) copia(p.selo,p.seloDe); return {el,luzes,dobra,fio,q:q.map(a=>[a[0]-m[0],a[1]-m[1]])}; }
  async function desdobrar(){ medir(); aberto=-1; if(calmo()){ descanso(); raiz.animate([{opacity:0},{opacity:1}],{duration:200}); return; }
    ocupado=true; cancelAnimationFrame(quadro); quadro=0; const some=()=>{ P.forEach(p=>p.b.style.visibility='hidden'); vincos.style.opacity=contorno.style.opacity=0; }; despir(); some();
    const ms=pe?820:980, N=Math.ceil(ms*.12), atraso=flat.map((a,k)=>{ const i=k%(C+1), j=(k/(C+1))|0; return Math.abs(i-C/2)/(C/2)*.16+j/R*.14; }), fecho=t=>k=>{ const u=lim((t-atraso[k])/.7,0,1), e=sai(u); return (1-e)-Math.sin(Math.PI*lim((u-.55)/.45,0,1))*.012; };
    try{ const borrada=adiar; if(!borrada) await Promise.race([prontas(),new Promise(r=>setTimeout(r,250))]); P.forEach(p=>recorte(p));
      const cs=P.map(carta), K=cs.map(()=>[[],[]]); for(let n=0;n<=N;n++){ const f=fecho(n/N), V=flat.map((_,k)=>vertice(k,f(k))), Q=V.map(proj); P.forEach((p,i)=>{ K[i][0].push({easing:'steps(1,end)',transform:matriz(cs[i].q,p.v.map(k=>Q[k]))}); K[i][1].push({opacity:1-tinta(p.v.map(k=>V[k]))}); }); }
      const caixa=document.createElement('div'); caixa.className='mz-cartas'; caixa.setAttribute('aria-hidden','true'); caixa.append(...cs.map(c=>c.el)); raiz.append(caixa); cartas=caixa; const o={duration:ms,fill:'both',easing:'linear'};
      const an=cs.flatMap((c,i)=>[c.el.animate(K[i][0],o),c.luzes.animate(K[i][1],o)]); raiz.animate([{opacity:0},{opacity:1}],{duration:160}); await Promise.race([Promise.all(an.map(a=>a.finished)),new Promise(r=>setTimeout(r,ms+1500))]);
      ocupado=false; medir(); if(!borrada) doisQuadros().then(()=>cartas===caixa&&tirarCartas(140)); }
    catch(e){ console.warn(e); ocupado=false; tirarCartas(); medir(); } }

  // o painel sai da folha. e=0 no lugar, e=1 tela cheia; os outros se dobram para trás
  function saida(p,t,ida){ const V=flat.map((_,k)=>vertice(k,base)), alvo=tela(), dist=p.q0.map((a,k)=>Math.hypot(a[0]-alvo[k][0],a[1]-alvo[k][1])), maior=Math.max(...dist)||1;
    const solta=sai(lim(t/.24,0,1)), q=[], uv=[]; const c=[0,1].map(e=>p.q0.reduce((s,a)=>s+a[e],0)/4);
    for(let k=0;k<4;k++){ const at=.1+(1-dist[k]/maior)*.17, e=vaiVem(lim((t-at)/(.98-.27),0,1)), z=1+.075*solta, a=[c[0]+(p.q0[k][0]-c[0])*z,c[1]+(p.q0[k][1]-c[1])*z]; q.push([mix(a[0],alvo[k][0],e),mix(a[1],alvo[k][1],e)]); uv.push([mix(p.uv[k][0],alvo[k][0],e),mix(p.uv[k][1],alvo[k][1],e)]); }
    const n=vaiVem(lim((t-.16)/.78,0,1)), brilha=solta*(1-lim((t-.55)/.3,0,1)); p.b.style.zIndex=10; por(p,uv,q,p.t0*(1-solta),1-n,n); if(fixas) borda(q,brilha); else { contorno.setAttribute('d',traco(q)); contorno.style.opacity=brilha; }
    let d=''; for(const o of P){ if(o===p) continue; const dx=o.centro[0]-p.centro[0], dy=o.centro[1]-p.centro[1], l=Math.hypot(dx,dy)||1, at=.04+lim(l/Math.hypot(W,H),0,1)*.22, e=lim((t-at)/.6,0,1), g=e*e*(3-2*e), ang=g*1.2*(dx===0?(o.col?1:-1):Math.sign(dx)), ca=Math.cos(ang), sa=Math.sin(ang), m=[0,1,2].map(x=>o.v.reduce((s,k)=>s+V[k][x],0)/4);
      const v=o.v.map(k=>{ const x=V[k][0]-m[0], y=V[k][1]-m[1], z=V[k][2]-m[2]; return [m[0]+x*ca+z*sa+dx/l*g*W*.2,m[1]+y+dy/l*g*H*.12,m[2]-x*sa+z*ca-g*D*.55]; }), r=v.map(proj), s=lim(Math.max(o.t,tinta(v)*.7)+g*.3,0,.9); if(cartaDe(o)) porCarta(o,r,s,1,false,1-lim(t/.3,0,1)); else por(o,o.uv,r,s,1,0); o.b.style.zIndex=1; if(g<.35) d+=traco(r); }
    if(!fixas){ vinco.setAttribute('d',d); vincos.style.opacity=1-lim(t/.3,0,1); } }
  // o painel que cresce se veste de novo; a carta dele sai de cena e as outras cinco se dobram para trás
  function soltar(p){ if(!cartaDe(p)) return; p.b.classList.remove('mz-oco'); p.b.classList.add('mz-solto'); p.carta.el.style.display='none'; }
  async function abrir(id){ const p=P.find(x=>x.s.id===id); if(!p||ocupado||aberto>=0) return; tirarCartas(); aberto=p.i; volta=p; mouse=null; onda=0; p.q0=(p.q||p.v.map(k=>proj(vertice(k,base)))).map(a=>a.slice()); p.t0=p.t*(1-p.realce*.85); P.forEach(o=>{ o.realce=0; o.alvo=0; }); if(op.aoComecar) op.aoComecar(id);
    if(!calmo()){ let avisou=false; soltar(p); await rodar(860,t=>{ saida(p,t); if(t>.72&&!avisou){ avisou=true; if(op.aoAbrir) op.aoAbrir(id); } }); if(!avisou&&op.aoAbrir) op.aoAbrir(id); } else { raiz.animate([{opacity:.4},{opacity:1}],{duration:180}); if(op.aoAbrir) op.aoAbrir(id); }
    base=0; cheio(p); if(op.aoCheio) op.aoCheio(id); }
  // deixa outro painel aberto sem movimento: quem andou de seção em seção volta pelo painel certo
  function abertoEm(id){ const p=P.find(x=>x.s.id===id); if(!p||ocupado) return; tirarCartas(); cancelAnimationFrame(quadro); quadro=0; P.forEach(o=>{ o.realce=0; o.alvo=0; }); base=0; aberto=p.i; cheio(p); }
  // muda a linha pequena embaixo do nome
  function notar(id,t){ const p=P.find(x=>x.s.id===id); if(!p||p.s.nota===t) return; p.s.nota=t; let n=p.nome.querySelector('.mz-nota'); if(!t){ n&&n.remove(); } else { if(!n){ n=document.createElement('small'); n.className='mz-nota'; p.nome.append(n); } n.textContent=t; } if(!ocupado&&W>1) medir(); }
  async function voltar(){ if(ocupado||aberto<0) return; const p=P[aberto]; if(op.aoVoltar) op.aoVoltar(p.s.id); P.forEach(o=>o.b.style.visibility=''); p.q0=p.v.map(k=>proj(vertice(k,0))); p.t0=p.t; if(!calmo()){ if(pe){ aberto=-1; vestir(); aberto=p.i; soltar(p); saida(p,1); } await rodar(680,t=>saida(p,1-t)); } aberto=-1; descanso(); p.b.focus({preventScroll:true}); P.forEach(o=>o.alvo=0); }

  // o foco num painel que passa da borda não pode rolar a folha
  raiz.addEventListener('scroll',()=>{ raiz.scrollLeft=raiz.scrollTop=0; });
  // setas do teclado e do controle da TV andam pela folha
  raiz.addEventListener('keydown',e=>{ const n={ArrowLeft:-1,ArrowRight:1,ArrowUp:-C,ArrowDown:C}[e.key]; if(!n||aberto>=0) return; const i=P.findIndex(p=>p.b===document.activeElement), k=i+n; if(i<0||k<0||k>=P.length||(Math.abs(n)===1&&((k/C)|0)!==((i/C)|0))) return; e.preventDefault(); P[k].b.focus({preventScroll:true}); });
  let espera; addEventListener('resize',()=>{ clearTimeout(espera); espera=setTimeout(()=>{ if(!ocupado) medir(); },90); });
  P.forEach(p=>p.img.addEventListener('load',()=>{ if(!ocupado) { recorte(p); if(aberto<0){ if(pe) vestirJa(); else folha(base); } } }));
  medir(); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ if(!ocupado) medir(); });
  // enquanto a folha se abre fica a cópia minúscula; a foto grande entra depois, por baixo das cartas, e aparece aos poucos quando elas somem
  const nitidas=()=>{ if(!adiar) return; adiar=false; P.forEach(p=>{ if(p.src) p.img.src=p.src; }); if(!ocupado&&cartas) prontas().then(doisQuadros).then(()=>tirarCartas(320)); };
  const prontas=()=>Promise.all(P.map(p=>p.img.decode().catch(()=>{})));
  // quanto a folha está dobrada enquanto outra coisa cobre o mosaico (0 aberta, 1 fechada)
  const dobrar=f=>{ if(aberto>=0) return; base=lim(f,0,1); if(!ocupado) mover(); };
  return {nitidas,por:abertoEm,notar,dobrar,desdobrar,abrir,voltar,medir,prontas,get aberta(){ return aberto<0?null:P[aberto].s.id; },get ocupada(){ return ocupado; },_ver(t,id){ const p=P.find(x=>x.s.id===id); p.q0=p.v.map(k=>proj(vertice(k,0))); p.t0=p.t; ocupado=true; saida(p,t); },_folha(f){ ocupado=true; folha(f); }};
};
})();
