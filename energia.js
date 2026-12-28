// "Corte de energia": o efeito próprio do gerador. O mesmo corte, as mesmas bordas de luz e os mesmos três riscos em todos os modelos.
// Arte própria, desenhada no código em camadas: arena nas duas cores, painéis, corte com faíscas, VS partido e luz no chão.
(() => {
  const U=Banner.util, {tela,ctxDe,cor,rgb,misturar}=U;
  const sorte=n=>{ let s=n; return ()=>(s=(s*16807)%2147483647)/2147483647; };
  const FORA=9000; // desenha longe e traz só o brilho: assim funciona também no iPhone, que não tem ctx.filter
  const clarao=(c,b,k,f,x=0,y=0)=>{ if(b>=20) return U.macio(c,b,k,f,x,y); c.save(); c.shadowColor=k; c.shadowBlur=b; c.shadowOffsetX=FORA+x; c.shadowOffsetY=y; c.translate(-FORA,0); f(c); c.restore(); };
  const forma=ps=>c=>{ c.beginPath(); ps.forEach(p=>c.lineTo(...p)); c.closePath(); c.fill(); };

  // cor acesa para luz: mantém o matiz do time, sem lavar
  function acesa(h){ let [r,g,b]=rgb(h); const M=Math.max(r,g,b), m=Math.min(r,g,b); if(M-m<34) return M>150?'#dfe8f2':'#aebccb'; const k=Math.max(1,232/M); [r,g,b]=[r,g,b].map(v=>Math.min(255,v*k)); const e=Math.min(r,g,b); [r,g,b]=[r,g,b].map(v=>Math.max(0,v-(e*.45))); return '#'+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''); }
  // times de cor parecida: o segundo vira prata, para os dois lados se separarem
  const longe=(a,b)=>{ const [x,y]=[rgb(a),rgb(b)]; return Math.hypot(...x.map((v,i)=>v-y[i])); };
  function duas(d){ const a=acesa(d.casa.cor); let b=acesa(d.fora.cor); if(longe(a,b)<95) b=longe(a,'#e6edf5')>120?'#e6edf5':'#ffb21f'; return [a,b]; }
  const claro=(k,p)=>misturar(k,'#ffffff',p), escuro=(k,p)=>misturar(k,'#000000',p);

  // ---------- geometria comum: o corte passa pelo meio, inclinado como uma barra "/" ----------
  const INC=.135; // inclinação: quanto anda para o lado a cada altura
  const linhaX=(x,ym,y)=>x+(ym-y)*INC;

  // ---------- corte com faíscas ----------
  function corte(c,{x,y0,y1,E,D,g=1,semente=7}){ const L=y1-y0, ym=(y0+y1)/2, r=sorte(semente), ponto=(t,o=0)=>[linhaX(x,ym,y0+L*t)+o,y0+L*t];
    const lente=(o,w)=>{ const a=[],b=[]; for(let i=0;i<=40;i++){ const t=i/40, l=w*Math.pow(Math.sin(Math.PI*t),.72)*(1+.16*Math.sin(t*37)+.10*Math.sin(t*91)); a.push(ponto(t,o-l)); b.unshift(ponto(t,o+l)); } return forma([...a,...b]); };
    c.save(); c.globalCompositeOperation='lighter';
    [[E,-1],[D,1]].forEach(([k,l])=>{ clarao(c,120*g,cor(k,.75),lente(l*30*g,34*g)); clarao(c,46*g,cor(k,.95),lente(l*13*g,15*g)); c.fillStyle=cor(k,.75); lente(l*7*g,7*g)(c); });
    clarao(c,20*g,'rgba(255,255,255,.9)',lente(0,5*g)); c.fillStyle='#fff'; lente(0,3.6*g)(c);
    // raios finos saindo do corte
    for(let i=0;i<16;i++){ const t=.08+.84*r(), l=i%2?1:-1, k=l<0?E:D; let [px,py]=ponto(t), a=(l<0?Math.PI:0)+(r()-.5)*1.9, tam=(26+r()*r()*150)*g, n=5+Math.floor(r()*4); const ps=[[px,py]];
      for(let j=0;j<n;j++){ const b=a+(r()-.5)*1.5, s=tam/n*(.7+r()*.6); px+=Math.cos(b)*s; py+=Math.sin(b)*s; ps.push([px,py]); }
      // cada raio é desenhado num pedaço do tamanho dele: com brilho, cada traço custaria a tela inteira
      const f=Math.ceil(32*g)+3, x0=Math.floor(Math.min(...ps.map(p=>p[0])))-f, y0=Math.floor(Math.min(...ps.map(p=>p[1])))-f, v=tela(Math.ceil(Math.max(...ps.map(p=>p[0])))+f-x0,Math.ceil(Math.max(...ps.map(p=>p[1])))+f-y0), q=ctxDe(v); q.translate(-x0,-y0); q.globalCompositeOperation='lighter'; q.shadowColor=k; q.shadowBlur=14*g; q.lineCap='round';
      for(let j=0;j<n;j++){ q.strokeStyle=cor(claro(k,.62),.9*(1-j/n)); q.lineWidth=Math.max(.8,2.9*g*(1-j/n)); q.beginPath(); q.moveTo(...ps[j]); q.lineTo(...ps[j+1]); q.stroke(); } c.drawImage(v,x0,y0); }
    // fagulhas
    for(let i=0;i<120;i++){ const t=r(), l=r()<.5?-1:1, k=l<0?E:D, ds=-Math.log(1-r()*.97)*46*g, [px,py]=ponto(t), a=(l<0?Math.PI:0)+(r()-.5)*1.7, s=(3+r()*r()*24)*g, X=px+Math.cos(a)*ds, Y=py+Math.sin(a)*ds; c.strokeStyle=cor(claro(k,r()*.8),.35+.65*r()); c.lineWidth=(.8+r()*2)*g; c.beginPath(); c.moveTo(X,Y); c.lineTo(X+Math.cos(a)*s,Y+Math.sin(a)*s); c.stroke(); }
    // clarão deitado no meio
    c.translate(x,ym); c.scale(1,.055); let q=c.createRadialGradient(0,0,0,0,0,330*g); q.addColorStop(0,'rgba(255,255,255,.95)'); q.addColorStop(.25,'rgba(255,255,255,.28)'); q.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle=q; c.fillRect(-330*g,-330*g,660*g,660*g); c.restore(); }

  // ---------- painéis com borda de luz ----------
  // Dois painéis iguais, um girado em relação ao outro: canto cortado em cima à esquerda e embaixo à direita, lado de dentro na inclinação do corte
  function painelE({x0,xi,y0,y1,ch}){ const ym=(y0+y1)/2; return [[x0+ch,y0],[linhaX(xi,ym,y0),y0],[linhaX(xi,ym,y1),y1],[x0,y1],[x0,y0+ch]]; }
  const girar=(ps,cx,cy)=>ps.map(([x,y])=>[2*cx-x,2*cy-y]);
  const traca=(c,ps)=>{ c.beginPath(); ps.forEach(p=>c.lineTo(...p)); c.closePath(); };
  function borda(c,ps,k,{e=3.4,quentes=[],forca=1}={}){ const xs=ps.map(p=>p[0]), ys=ps.map(p=>p[1]), a=Math.min(...xs), b=Math.max(...xs), y=Math.min(...ys), z=Math.max(...ys); c.save(); c.globalCompositeOperation='lighter'; c.lineJoin='miter';
    const g=c.createLinearGradient(a,y,b,z); [[0,1],[.28,.42],[.5,.9],[.74,.38],[1,1]].forEach(([p,o])=>g.addColorStop(p,cor(claro(k,.25),o*forca)));
    clarao(c,46,cor(k,.9*forca),x=>{ x.lineWidth=e*2.4; x.strokeStyle='#000'; traca(x,ps); x.stroke(); }); clarao(c,14,cor(k,forca),x=>{ x.lineWidth=e*1.5; x.strokeStyle='#000'; traca(x,ps); x.stroke(); });
    c.strokeStyle=g; c.lineWidth=e; traca(c,ps); c.stroke(); c.strokeStyle=cor(claro(k,.75),.75*forca); c.lineWidth=e*.42; traca(c,ps); c.stroke();
    quentes.forEach(([X,Y,s=1])=>brasa(c,X,Y,k,s*forca)); c.restore(); }
  function brasa(c,x,y,k,s=1){ c.save(); c.globalCompositeOperation='lighter'; let g=c.createRadialGradient(x,y,0,x,y,74*s); g.addColorStop(0,'#fff'); g.addColorStop(.10,cor(claro(k,.55),.85)); g.addColorStop(.35,cor(k,.30)); g.addColorStop(1,cor(k,0)); c.fillStyle=g; c.fillRect(x-74*s,y-74*s,148*s,148*s); c.translate(x,y); c.scale(1,.05); g=c.createRadialGradient(0,0,0,0,0,150*s); g.addColorStop(0,'rgba(255,255,255,.9)'); g.addColorStop(1,cor(k,0)); c.fillStyle=g; c.fillRect(-150*s,-150*s,300*s,300*s); c.restore(); }
  // os três riscos: detalhe que se repete em todo banner
  function riscos(c,x,y,h,k,a=.95){ c.save(); c.shadowColor=k; c.shadowBlur=16; c.fillStyle=cor(claro(k,.45),a); for(let i=0;i<3;i++){ const X=x+i*h*.52, w=h*.24, s=h*.34; c.beginPath(); c.moveTo(X+s,y); c.lineTo(X+s+w,y); c.lineTo(X+w,y+h); c.lineTo(X,y+h); c.closePath(); c.fill(); } c.restore(); }

  // ---------- arena: o fundo escolhido, pintado de um lado e do outro ----------
  function cinza(F,d){ const n='#c9ccd2', t=ctxDe(tela(F.w,F.h)); U.fundo(t,F,{...d,colorido:false,casa:{...d.casa,cor:n},fora:{...d.fora,cor:n}}); t.globalCompositeOperation='overlay'; t.globalAlpha=.55; t.drawImage(t.canvas,0,0); t.globalAlpha=1; t.globalCompositeOperation='source-over'; return t.canvas; }
  function pintar(base,k,luz=1){ const t=ctxDe(tela(base.width,base.height)); t.drawImage(base,0,0); t.globalCompositeOperation='multiply'; t.fillStyle=k; t.fillRect(0,0,base.width,base.height); t.globalCompositeOperation='lighter'; t.globalAlpha=.55*luz; t.drawImage(t.canvas,0,0); return t.canvas; }
  function metade(c,img,F,l,ym){ const W=F.w,H=F.h; c.save(); c.beginPath(); const a=linhaX(W/2,ym,0), b=linhaX(W/2,ym,H); (l<0?[[0,0],[a,0],[b,H],[0,H]]:[[a,0],[W,0],[W,H],[b,H]]).forEach(p=>c.lineTo(...p)); c.clip(); c.drawImage(img,0,0); c.restore(); }
  function refletor(c,x,y,l,k,s){ c.save(); c.globalCompositeOperation='lighter'; for(let i=0;i<5;i++) for(let j=0;j<3;j++){ const X=x+l*(-j*s*.62), Y=y+i*s*.60+j*s*.20, q=s*.17*(1-j*.12); let g=c.createRadialGradient(X,Y,0,X,Y,q*3.4); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.16,cor(claro(k,.80),.80)); g.addColorStop(.36,cor(k,.34)); g.addColorStop(1,cor(k,0)); c.fillStyle=g; c.fillRect(X-q*3.4,Y-q*3.4,q*6.8,q*6.8); } const g=c.createRadialGradient(x,y+s*1.3,0,x,y+s*1.3,s*6.4); g.addColorStop(0,cor(k,.62)); g.addColorStop(1,cor(k,0)); c.fillStyle=g; c.fillRect(x-s*6.4,y-s*6,s*12.8,s*14); c.restore(); }
  function particulas(c,W,H,E,D,y0,y1){ const r=sorte(2027); c.save(); c.globalCompositeOperation='lighter'; for(let i=0;i<110;i++){ const x=r()*W, l=Math.abs(x-W/2)/(W/2); if(r()>.30+.7*l) continue; const y=y0+r()*(y1-y0), k=x<W/2?E:D, t=1.2+Math.pow(r(),4)*15, a=.25+.6*r(), g=c.createRadialGradient(x,y,0,x,y,t*2.6); g.addColorStop(0,cor(claro(k,.6),a)); g.addColorStop(.3,cor(k,a*.6)); g.addColorStop(1,cor(k,0)); c.fillStyle=g; c.fillRect(x-t*3,y-t*3,t*6,t*6); } c.restore(); }
  function chao(c,W,y,h,E,D){ c.save(); c.globalCompositeOperation='lighter'; [[W*.24,E],[W*.76,D]].forEach(([x,k])=>{ c.save(); c.translate(x,y); c.scale(1,.16); let g=c.createRadialGradient(0,0,0,0,0,W*.50); g.addColorStop(0,cor(k,.75)); g.addColorStop(.5,cor(k,.22)); g.addColorStop(1,cor(k,0)); c.fillStyle=g; c.fillRect(-W*.5,-W*.5,W,W); c.restore(); });
    const g=c.createLinearGradient(0,0,W,0); g.addColorStop(0,cor(E,0)); g.addColorStop(.22,cor(claro(E,.35),.95)); g.addColorStop(.5,'rgba(255,255,255,.55)'); g.addColorStop(.78,cor(claro(D,.35),.95)); g.addColorStop(1,cor(D,0)); c.fillStyle=g; c.fillRect(0,y-1.5,W,3);
    const r=sorte(91); for(let i=0;i<46;i++){ const x=r()*W, yy=y+Math.pow(r(),1.6)*h, w=(20+r()*150), k=x<W/2?E:D, a=(.06+.20*r())*(1-(yy-y)/h); c.fillStyle=cor(claro(k,.3),a); c.fillRect(x-w/2,yy,w,1.4+r()*2.2); } c.restore(); }

  // ---------- VS partido pelo corte ----------
  function vs(c,x,y,h,E,D,f){ const s=h/(()=>{ c.font=f(100); return c.measureText('V').actualBoundingBoxAscent/100; })(), W=c.canvas.width,H=c.canvas.height, m=ctxDe(tela(W,H)); m.font=f(s); m.textBaseline='alphabetic'; m.textAlign='center';
    const w=Math.max(m.measureText('V').width,m.measureText('S').width), dy=h*.13, pos=[['V',x-w*.36,y-dy,E],['S',x+w*.38,y+dy,D]];
    pos.forEach(([t,X,Y,k])=>{ const base=Y+h/2; c.save(); c.font=f(s); c.textAlign='center'; c.textBaseline='alphabetic'; c.lineJoin='round'; c.shadowColor=cor(k,.95); c.shadowBlur=h*.20; c.strokeStyle=escuro(k,.55); c.lineWidth=h*.075; c.strokeText(t,X,base); c.shadowBlur=0; c.strokeStyle=claro(k,.72); c.lineWidth=h*.030; c.strokeText(t,X,base);
      const g=c.createLinearGradient(0,Y-h/2,0,base); g.addColorStop(0,claro(k,.42)); g.addColorStop(.42,k); g.addColorStop(.52,escuro(k,.30)); g.addColorStop(1,escuro(k,.62)); c.fillStyle=g; c.fillText(t,X,base); c.restore(); }); }

  const guardado=new Map(); const guardar=(k,f)=>{ if(guardado.has(k)) return guardado.get(k); const v=f(); if(guardado.size>12) guardado.delete(guardado.keys().next().value); guardado.set(k,v); return v; };
  const novo=(F,f)=>{ const t=ctxDe(tela(F.w,F.h)); f(t); return t.canvas; };
  // Versão que fica atrás dos jogadores ou dos cartões, em qualquer modelo
  function atras(ctx,F,d,{lista=false}={}){ const e=Banner.EFEITOS[(d.efeito||0)%Banner.EFEITOS.length]; if(!e||!e.energia) return; const W=F.w,H=F.h; let [E,D]=duas(d); if(lista){ E=acesa(d.casa.cor); D=d.fora.cor===d.casa.cor?E:acesa(d.fora.cor); }
    const y0=lista?H*.035:F.cabeca.topo*.42, y1=lista?H*.965:F.some[1], ym=(y0+y1)/2, emCor=U.temCor(d), chaveF=`${emCor?'c'+(d.luzTimes??.35):''}${d.fundo||0}${Banner.fundoExtra&&Banner.fundoExtra(d.fundo||0)&&Banner.fundoExtra(d.fundo||0).img?1:0}${!!d.colorido}`;
    const cam=guardar(`a${W}${H}${E}${D}${lista}${y0|0}${y1|0}${chaveF}`,()=>novo(F,c=>{ c.fillStyle='#040507'; c.fillRect(0,0,W,H); c.save(); if(emCor){ c.globalAlpha=lista?.52:.93; const b=ctxDe(tela(W,H)); U.fundo(b,F,{...d,efeito:0}); c.drawImage(b.canvas,0,0); } else { const base=cinza(F,{...d,efeito:0}); c.globalAlpha=d.colorido?.95:lista?.34:.40; metade(c,pintar(base,E),F,-1,ym); metade(c,pintar(base,D),F,1,ym); } c.restore(); const luzes=guardar(`z${W}${H}${E}${D}${lista}${y0|0}${y1|0}${emCor}${F.comp.y|0}`,()=>novo(F,c=>{ const m=W*.035, ch=W*.075, pe=painelE({x0:m,xi:W/2-W*(lista?.030:.045),y0,y1,ch}), pd=girar(pe,W/2,ym);
      [[pe,E,0],[pd,D,W]].forEach(([p,k,x])=>{ c.save(); traca(c,p); c.clip(); const g=c.createLinearGradient(x,y0,W/2,y1); g.addColorStop(0,cor(k,emCor?.05:lista?.20:.42)); g.addColorStop(1,cor(k,.04)); c.fillStyle=g; c.fillRect(0,0,W,H); c.restore(); });
      if(emCor) c.globalAlpha=.55; refletor(c,W*.075,y0+H*(lista?.0:.02),1,E,W*.052); refletor(c,W*.925,y0+H*(lista?.0:.02),-1,D,W*.052); c.globalAlpha=1;
      borda(c,pe,E,{quentes:[[pe[0][0],pe[0][1],1],[pe[2][0],pe[2][1],.8]]}); borda(c,pd,D,{quentes:[[pd[0][0],pd[0][1],1],[pd[2][0],pd[2][1],.8]]});
      if(!lista) riscos(c,m+W*.022,y1-W*.062,W*.034,E); if(!lista) riscos(c,W-m-W*.068,y0+W*.028,W*.034,D);
      const z=guardar(`r${W}${H}${E}${D}${lista}${y0|0}${y1|0}`,()=>novo(F,t=>corte(t,{x:W/2,y0:y0-H*.02,y1:y1+H*.02,E,D,g:lista?.75:1}))); c.save(); c.globalAlpha=lista?.62:1; c.globalCompositeOperation='lighter'; c.drawImage(z,0,0); c.restore();
      const livre=(cx,cy,rx,ry)=>{ c.save(); c.globalCompositeOperation='destination-out'; c.translate(cx,cy); c.scale(rx,ry); const g=c.createRadialGradient(0,0,.45,0,0,1); g.addColorStop(0,'rgba(0,0,0,.94)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore(); }; // a luz não passa por trás do campeonato, do título nem do telefone
      if(lista){ livre(W/2,H*.075,W*.44,H*.095); livre(W/2,H*.93,W*.46,H*.075); } else livre(W/2,F.comp.y+F.comp.h*.5,W*.27,F.comp.h*.80); particulas(c,W,H,E,D,y0,y1); })); c.globalCompositeOperation='lighter'; c.drawImage(luzes,0,0); })); // as luzes não dependem do fundo: ficam guardadas à parte para o fundo trocar rápido
    ctx.drawImage(cam,0,0); }
  const frente=(c,W,H,E,D,F)=>{ particulas(c,W,H,E,D,F.cabeca.topo,F.some[1]); };
  Banner.EFEITOS.push({nome:'Corte de energia',energia:true,fazer:frente});
  Banner.energia={ atras, corte, borda, brasa, riscos, painelE, girar, traca, refletor, particulas, chao, vs, cinza, pintar, metade, duas, acesa, claro, escuro, linhaX, guardar, novo, clarao, INC };
})();
