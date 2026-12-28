// Efeitos na frente dos jogadores. Combinam com qualquer fundo e modelo, na cor de cada time.
// Nunca cobrem o rosto nem os textos: a máscara tira as duas áreas.
// As imagens vêm de SITES.efeitos (config.js); o desenho em código fica de reserva.
(() => {
  const U=Banner.util, {tela,ctxDe,cor,corDeLuz}=U;
  // ---------- fumaça: ruído em camadas, dobrado sobre si mesmo ----------
  const T=64, tab=(()=>{ let s=99; return Float32Array.from({length:T*T},()=>(s=(s*16807)%2147483647)/2147483647); })();
  const lei=(x,y)=>{ const X=Math.floor(x),Y=Math.floor(y),a=x-X,b=y-Y,u=a*a*(3-2*a),v=b*b*(3-2*b),p=(i,j)=>tab[((j%T+T)%T)*T+((i%T+T)%T)]; return (p(X,Y)*(1-u)+p(X+1,Y)*u)*(1-v)+(p(X,Y+1)*(1-u)+p(X+1,Y+1)*u)*v; };
  const fbm=(x,y,o=5)=>{ let v=0,a=.5; for(let i=0;i<o;i++){ v+=a*lei(x,y); x=x*2.03+17; y=y*2.03+9; a*=.5; } return v; };
  const guardada={};
  function fumaca(W,H,E,D,frente){
    const k=`${W}${H}${E}${D}${frente}`; if(guardada[k]) return guardada[k];
    const w=216,h=Math.round(216*H/W), c=ctxDe(tela(w,h)), im=c.createImageData(w,h), e=U.rgb(E), d=U.rgb(D), z=frente?31:0;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const nx=x/36+z, ny=y/36*.82+z, q=fbm(nx,ny,4), r=fbm(nx+2.6*q+1.7,ny+2.6*q+9.2,4), v=fbm(nx+2.2*r,ny+2.2*r-1.2,6);
      const X=x/w*2-1, Y=y/h, lado=Math.abs(X), base=frente?Math.max(0,(Y-.50)/.22)*(Y>.72?Math.max(0,1-(Y-.72)/.16):1)*(.30+.70*lado):Math.pow(lado,1.25)*Math.min(1,.35+Y*1.25)*(Y>.78?Math.max(0,1-(Y-.78)/.2):1);
      const f=Math.max(0,Math.min(1,(v-.34)*2.5))*Math.min(1,base*1.25), t=Math.max(0,Math.min(1,(X+.16)/.32)), claro=Math.pow(f,2.2)*.40, i=(y*w+x)*4;
      for(let j=0;j<3;j++){ const b=e[j]*(1-t)+d[j]*t; im.data[i+j]=Math.min(255,b*(.55+f*.65)+255*claro*.45); } im.data[i+3]=255*Math.min(1,f*1.15); }
    c.putImageData(im,0,0); const g=ctxDe(tela(W,H)); g.drawImage(c.canvas,0,0,W,H); const ks=Object.keys(guardada); if(ks.length>7) delete guardada[ks[0]]; return guardada[k]=g.canvas;
  }
  function faiscas(ctx,W,H,E,D,y0,y1){ const k=`f${W}${H}${E}${D}${y0|0}${y1|0}`; let v=guardada[k]; if(!v){ v=tela(W,H); soltarFaiscas(ctxDe(v),W,H,E,D,y0,y1); const ks=Object.keys(guardada); if(ks.length>7) delete guardada[ks[0]]; guardada[k]=v; } ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.drawImage(v,0,0); ctx.restore(); }
  function soltarFaiscas(ctx,W,H,E,D,y0,y1){ let s=4242; const r=()=>(s=(s*16807)%2147483647)/2147483647; ctx.save(); ctx.globalCompositeOperation='lighter'; const q=ctxDe(tela(80,80)); // cada faísca num quadrinho: com brilho, desenhar direto custaria a tela inteira por faísca
    for(let i=0;i<150;i++){ const x=r()*W,y=y0+(y1-y0)*r(),t=1+Math.pow(r(),3)*4.2,a=.25+r()*.75; if(Math.abs(x-W/2)<W*.10&&r()<.4) continue; q.fillStyle=r()<.5?`rgba(255,214,130,${a})`:cor(x<W/2?E:D,a); q.shadowColor=q.fillStyle; q.shadowBlur=12;
      const X=Math.floor(x)-40, Y=Math.floor(y)-40; q.clearRect(0,0,80,80); q.beginPath(); q.ellipse(x-X,y-Y,t*.7,t*(1+r()*1.6),(r()-.5)*1.4,0,7); q.fill(); ctx.drawImage(q.canvas,X,Y); } ctx.restore(); }

  const sorte=n=>{ let s=n; return ()=>(s=(s*16807)%2147483647)/2147483647; };
  function poeira(c,W,H,E,D,F){ const r=sorte(77); for(let i=0;i<70;i++){ const x=r()*W,y=F.cabeca.topo+r()*(F.some[1]-F.cabeca.topo),t=6+Math.pow(r(),2.2)*46; U.brilho(c,x,y,t,x<W/2?E:D,.16+r()*.34,W,H); if(r()<.4) U.brilho(c,x,y,t*.35,'#ffffff',.35,W,H); } }
  function papel(c,W,H,E,D,F){ const r=sorte(1234); for(let i=0;i<120;i++){ const x=r()*W,y=F.cabeca.topo*.2+r()*F.some[1],t=7+Math.pow(r(),2)*20; c.save(); c.translate(x,y); c.rotate(r()*6.3); c.scale(1,.35+r()*.65); const k=r(); c.fillStyle=k<.42?cor(E,.95):k<.84?cor(D,.95):'rgba(255,255,255,.9)'; c.fillRect(-t/2,-t*.32,t,t*.64); c.restore(); } }
  function reflexo(c,W,H,E,D,F){ [[E,0,F.cabeca.topo*.9],[D,W,F.cabeca.topo*.9]].forEach(([k,x,y])=>{ U.brilho(c,x,y,W*.42,k,.75,W,H); U.brilho(c,x,y,W*.12,'#ffffff',.8,W,H); c.save(); const g=c.createLinearGradient(0,0,W,0); g.addColorStop(x?1:0,cor(k,.8)); g.addColorStop(x?.35:.65,cor(k,0)); c.fillStyle=g; c.fillRect(0,y-3,W,6); c.restore(); }); }
  const EFEITOS=[
    {nome:'Sem efeito'},
    {nome:'Fumaça',fazer:(c,W,H,E,D)=>{ c.drawImage(fumaca(W,H,E,D,false),0,0); c.globalAlpha=.7; c.drawImage(fumaca(W,H,E,D,true),0,-H*.12); c.globalAlpha=1; }},
    {nome:'Faíscas',fazer:(c,W,H,E,D,F)=>{ faiscas(c,W,H,E,D,F.cabeca.topo*.4,F.some[1]); faiscas(c,W,H,D,E,F.some[0]*.7,F.some[1]*1.02); }},
    {nome:'Poeira',fazer:poeira}, {nome:'Papel picado',fazer:papel,cheio:true}, {nome:'Reflexo de luz',fazer:reflexo} ];
  // Imagem cinza sobre preto: o preto some e o claro ganha a cor do time de cada lado.
  // Cada metade encosta na sua borda, sem esticar. o = { topo:true prende em cima, claro:0 a 1 puxa para o branco, forca soma mais intensidade }
  const clarear=(k,n)=>{ const c=U.rgb(k); return `rgb(${c.map(v=>Math.round(v+(255-v)*n)).join(',')})`; };
  function comImagem(img,o={}){ return (c,W,H,E,D,F)=>{
    const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height, base=Math.min(H,F.some[0]*1.2), k=Math.max(W/w,base/h), y=o.topo?0:base-h*k;
    [0,1].forEach(L=>{ const t=ctxDe(tela(W,H)); t.drawImage(img,L?W-w*k:0,y,w*k,h*k); t.globalCompositeOperation='multiply'; t.fillStyle=clarear(L?D:E,o.claro||0); t.fillRect(0,0,W,H);
      t.globalCompositeOperation='destination-in'; let g=t.createLinearGradient(W*.42,0,W*.58,0); g.addColorStop(L?1:0,'#000'); g.addColorStop(L?0:1,'rgba(0,0,0,0)'); t.fillStyle=g; t.fillRect(0,0,W,H);
      const fim=Math.min(H,y+h*k); g=t.createLinearGradient(0,fim-H*.1,0,fim); g.addColorStop(0,'#000'); g.addColorStop(1,'rgba(0,0,0,0)'); if(fim<H-1){ t.fillStyle=g; t.fillRect(0,0,W,H); }
      c.globalCompositeOperation='lighter'; c.drawImage(t.canvas,0,0); if(o.forca){ c.globalAlpha=o.forca; c.drawImage(t.canvas,0,0); c.globalAlpha=1; } }); c.globalCompositeOperation='source-over'; }; }
  // No lugar de um efeito desenhado, a imagem assume quando abre. Se não abrir, vale o desenho.
  function novoEfeito(nome,img,o={}){ const n=EFEITOS.find(e=>e.nome===(o.noLugar||nome))||(EFEITOS.push({}),EFEITOS[EFEITOS.length-1]); n.nome=nome; n.url=o.url; n.opcoes=o; if(img){ n.fazer=comImagem(img,o); n.cheio=false; n.pronto=true; } return n; }
  function aplicarEfeito(ctx,F,d){
    const e=EFEITOS[(d.efeito||0)%EFEITOS.length]; if(!e.fazer) return; const W=F.w,H=F.h,c=ctxDe(tela(W,H)); e.fazer(c,W,H,corDeLuz(d.casa.cor),corDeLuz(d.fora.cor),F);
    c.globalCompositeOperation='destination-out'; const A=F.cabeca.alt; // tira de cima do rosto
    [[F.xE,d.casa],[F.xD,d.fora]].forEach(([x,l])=>{ if(!l.foto) return; const a=l.ajuste||{},z=a.zoom||1,cx=x+(a.x||0)*W/100,cy=F.cabeca.topo+(a.y||0)*H/100+A*z*.56; c.save(); c.translate(cx,cy); c.scale(.80,1); const g=c.createRadialGradient(0,0,A*z*.52,0,0,A*z*.84); g.addColorStop(0,'#000'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(-W,-H,2*W,2*H); c.restore(); });
    const g=c.createLinearGradient(0,F.some[0],0,F.some[1]); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.93)'); c.fillStyle=g; c.fillRect(0,F.some[0],W,H); // e dos textos
    const t=c.createLinearGradient(0,0,0,F.cabeca.topo); t.addColorStop(0,'rgba(0,0,0,.75)'); t.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=t; c.fillRect(W*.3,0,W*.4,F.cabeca.topo);
    ctx.save(); ctx.globalCompositeOperation=e.cheio?'source-over':'screen'; ctx.globalAlpha=.92; ctx.drawImage(c.canvas,0,0); ctx.restore();
  }
  Object.assign(Banner,{ EFEITOS, novoEfeito, aplicarEfeito, pecas:{fumaca,faiscas} });
})();
