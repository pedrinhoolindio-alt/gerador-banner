// Estilos dos nomes dos times: data, nomes, X e local. Servem nos dois modelos e nos três formatos.
// Letras de licença aberta (OFL): Barlow Condensed, Saira Extra Condensed, Anton e Archivo.
(() => {
  const U=Banner.util, {tela,ctxDe,cor,rgb}=U;
  const BARLOW='"Barlow Condensed", "Arial Narrow", Arial, sans-serif', SAIRA='"Saira Extra Condensed", "Arial Narrow", Arial, sans-serif', ANTON='Anton, Impact, "Arial Narrow", sans-serif', ARCHIVO='Archivo, Arial, sans-serif';
  const L={ inclinada:s=>`italic 900 ${s}px ${BARLOW}`, apoio:s=>`700 ${s}px ${BARLOW}`, apoioI:s=>`italic 800 ${s}px ${BARLOW}`, saira:s=>`900 ${s}px ${SAIRA}`, anton:s=>`400 ${s}px ${ANTON}`, larga:s=>`800 expanded ${s}px ${ARCHIVO}`, fina:s=>`500 expanded ${s}px ${ARCHIVO}` };
  const BRANCO='#f6f6f3', OURO='#f4c33d';

  const altura=(c,f)=>{ c.font=f(100); return c.measureText('H').actualBoundingBoxAscent/100; }; // altura da maiúscula, em relação ao corpo
  const largura=(c,f,s,t,e=0)=>{ c.font=f(s); return U.larguraTexto(c,t,s*e); };
  // corpo que cabe na altura e na largura pedidas
  const cabe=(c,f,ts,maxL,maxA,e=0)=>Math.floor(Math.min(maxA/altura(c,f),...ts.map(t=>100*maxL/Math.max(1,largura(c,f,100,t,e)))));
  // escreve com a maiúscula centrada em y. ax: 0 esquerda, .5 centro, 1 direita
  function por(c,f,s,t,x,y,{fill=BRANCO,ax=.5,e=0,traco=0,corTraco='#000'}={}){ const a=altura(c,f)*s, w=largura(c,f,s,t,e); c.font=f(s); c.textAlign='left'; c.textBaseline='alphabetic';
    if(traco){ c.lineJoin='round'; c.lineWidth=traco; c.strokeStyle=corTraco; let ant=''; [...t].forEach((ch,i)=>{ c.strokeText(ch,x-w*ax+c.measureText(ant+ch).width-c.measureText(ch).width+s*e*i,y+a/2); ant+=ch; }); }
    c.fillStyle=fill; U.escrever(c,t,x-w*ax,y+a/2,s*e); return w; }
  const sombra=(c,b,y=0,a=.75)=>{ c.shadowColor=`rgba(0,0,0,${a})`; c.shadowBlur=b; c.shadowOffsetY=y; };
  // desenha numa folha à parte e só depois põe a sombra: assim uma letra não escurece a vizinha
  // y0 e y1: só a faixa usada, para não sombrear a folha inteira (fica bem mais rápido no celular)
  function solto(c,b,dy,a,f,y0=0,y1=c.canvas.height){ y0=Math.max(0,Math.floor(y0)); y1=Math.min(c.canvas.height,Math.ceil(y1)); if(y1<=y0) return; const cv=tela(c.canvas.width,y1-y0), z=ctxDe(cv); z.translate(0,-y0); f(z); c.save(); c.setTransform(1,0,0,1,0,0); sombra(c,b,dy,a); c.drawImage(cv,0,y0); c.restore(); }
  const semSombra=c=>{ c.shadowColor='transparent'; c.shadowBlur=c.shadowOffsetY=0; };
  const lum=h=>{ const [r,g,b]=rgb(h); return (.3*r+.59*g+.11*b)/255; };
  const firme=h=>Math.max(...rgb(h))<60?'#2b2f36':h, letraSobre=h=>lum(h)>.62?'#0c0e12':BRANCO; // time de camisa clara ganha letra escura
  const mistura=(h,p,k)=>`rgb(${rgb(h).map((v,i)=>Math.round(v+(rgb(p)[i]-v)*k)).join(',')})`;
  const vertical=(c,y,h,ps)=>{ const g=c.createLinearGradient(0,y-h/2,0,y+h/2); ps.forEach(([p,k])=>g.addColorStop(p,k)); return g; };
  function faixa(c,x0,x1,y,h,inc,fill){ c.fillStyle=fill; c.beginPath(); c.moveTo(x0+inc,y-h/2); c.lineTo(x1+inc,y-h/2); c.lineTo(x1-inc,y+h/2); c.lineTo(x0-inc,y+h/2); c.closePath(); c.fill(); }
  // fita na cor do time: acende perto do nome, apaga na borda, com brilho em volta e fio claro em cima
  function fitaDeLuz(c,x0,x1,y,h,inc,k,l){ if(x1-x0<8) return; const q=mistura(k,'#ffffff',lum(k)<.25?.26:.10), g=c.createLinearGradient(l<0?x1:x0,0,l<0?x0:x1,0); g.addColorStop(0,q); g.addColorStop(.35,mistura(k,'#ffffff',.04)); g.addColorStop(1,mistura(k,'#000000',.45));
    c.save(); c.shadowColor=q; c.shadowBlur=h*.55; faixa(c,x0,x1,y,h,inc,g); c.shadowBlur=0; faixa(c,x0,x1,y-h*.47,h*.06,inc*.06,'rgba(255,255,255,.55)'); c.restore(); }
  const sorte=n=>{ let s=n; return ()=>(s=(s*16807)%2147483647)/2147483647; };
  const apoio=(c,q,y,h)=>Banner.texto.apoio(c,q.locais,q.W/2,y,q.W*.86,h*.88,{q:q.q});

  // q: { W, y0, H, n1, n2, dia, hora, quando, local, E, D, dest }. y0 e H marcam o espaço livre.
  function inclinada(c,q){ const {W,H}=q, y=k=>q.y0+H*k, hn=H*.265, s=cabe(c,L.inclinada,[q.n1,'X '+q.n2],W*.80,hn), a=altura(c,L.inclinada)*s, vao=Math.min(H*.33,a+H*.075), m=y(.53);
    const w1=largura(c,L.inclinada,s,q.n1), w2=largura(c,L.inclinada,s,'X '+q.n2), wx=largura(c,L.inclinada,s,'X '), folga=W*.045, passo=Math.min(W*.05,(W*.90-Math.max(w1,w2))/2);
    const td=cabe(c,L.apoioI,[q.quando],W*.6,H*.072), wd=largura(c,L.apoioI,td,q.quando,.02); faixa(c,W/2-wd/2-H*.05,W/2+wd/2+H*.05,y(.09),H*.125,H*.022,BRANCO); por(c,L.apoioI,td,q.quando,W/2,y(.09),{fill:'#0b0d11',e:.02});
    [[q.n1,-1,firme(q.E),w1],[q.n2,1,firme(q.D),w2]].forEach(([t,l,k,w])=>{ const yy=m+l*vao/2, x=W/2+l*passo, b=l<0?[-60,x-w/2-folga]:[x+w/2+folga,W+60]; // risco na cor do time, até a borda
      fitaDeLuz(c,b[0],b[1],yy,a*.92,a*.12,k,l); const metal=vertical(c,yy,a*1.05,[[0,'#ffffff'],[.52,'#f3f5f7'],[.56,'#dfe5ec'],[1,'#b4bfcc']]), ouro=vertical(c,yy,a*1.05,q.x?[[0,mistura(q.x,'#ffffff',.45)],[.5,q.x],[.54,mistura(q.x,'#000000',.12)],[1,mistura(q.x,'#000000',.32)]]:[[0,'#ffe79a'],[.5,OURO],[.54,'#eaaf22'],[1,'#c98a0c']]); solto(c,26,8,.75,z=>{ if(l<0) por(z,L.inclinada,s,t,x,yy,{fill:metal}); else { por(z,L.inclinada,s,'X',x-w/2,yy,{fill:ouro,ax:0}); por(z,L.inclinada,s,t,x-w/2+wx,yy,{ax:0,fill:metal}); } },yy-a,yy+a); });
    apoio(c,q,y(.93),H*.062,{f:L.apoioI}); }

  function faixas(c,q){ const {W,H}=q, y=k=>q.y0+H*k, h=H*.285, inc=h*.17, corte=W*.15, maxL=W-corte-W*.13;
    const s=cabe(c,L.inclinada,[q.n1,q.n2],maxL,h*.60); Banner.texto.fila(c,[{ic:'data',t:q.dia},{ic:'hora',t:q.hora}],W/2,y(.075),W*.72,H*.125,{q:2});
    [[q.n1,-1,firme(q.E),.335],[q.n2,1,firme(q.D),.665]].forEach(([t,l,k,p])=>{ const yy=y(p), x0=l<0?-80:corte, x1=l<0?W-corte:W+80;
      c.save(); sombra(c,30,8); faixa(c,x0,x1,yy,h,inc,mistura(k,'#000000',.30)); semSombra(c); faixa(c,x0+(l<0?0:W*.018),x1-(l<0?W*.018:0),yy,h,inc,vertical(c,yy,h,[[0,mistura(k,'#ffffff',.16)],[.5,k],[1,mistura(k,'#000000',.22)]]));
      por(c,L.inclinada,s,t,l<0?(W-corte)/2+W*.01:(W+corte)/2-W*.01,yy,{fill:letraSobre(k)}); c.restore(); });
    c.save(); sombra(c,16,4); const sv=cabe(c,L.inclinada,['VS'],corte*.72,h*.44); por(c,L.inclinada,sv,'VS',W-corte*.44,y(.335),{fill:q.x||OURO}); c.restore();
    apoio(c,q,y(.915),H*.062,{f:L.apoioI}); }

  function metalica(c,q){ const {W,H}=q, y=k=>q.y0+H*k, hn=H*.275, s=cabe(c,L.saira,[q.n1,q.n2],W*.86,hn,.005), a=altura(c,L.saira)*s, hb=H*.13, m=y(.425), dy=hb/2+a/2+H*.05, r=Math.max(3,s*.03);
    const metal=yy=>vertical(c,yy,a,[[0,'#ffffff'],[.30,'#d9dfe6'],[.49,'#8f99a5'],[.52,'#5f6974'],[.70,'#c3cbd4'],[1,'#f4f7fa']]);
    [[q.n1,m-dy],[q.n2,m+dy]].forEach(([t,yy])=>{ c.save(); sombra(c,30,10,.9); por(c,L.saira,s,t,W/2,yy+r*1.6,{fill:'#0a0c10',traco:r*3.6,corTraco:'#0a0c10',e:.005}); semSombra(c); por(c,L.saira,s,t,W/2,yy-r*.35,{fill:'#ffffff',e:.005}); por(c,L.saira,s,t,W/2,yy+r*.5,{fill:'#39414b',e:.005}); por(c,L.saira,s,t,W/2,yy,{fill:metal(yy),e:.005}); c.restore(); });
    const w=W*.70, x0=W/2-w/2, inc=hb*.22; c.save(); sombra(c,18,4); faixa(c,x0-5,x0+w+5,m,hb+8,inc,'#c9d0d8'); semSombra(c); faixa(c,x0,W/2,m,hb,inc,firme(q.E)); faixa(c,W/2,x0+w,m,hb,inc,firme(q.D)); c.restore();
    const lados=[[q.dia,-1,firme(q.E)],[q.hora,1,firme(q.D)]].filter(l=>l[0]), sb=cabe(c,L.apoio,lados.map(l=>l[0]),w*.36,hb*.52,.02); lados.forEach(([t,l,k])=>por(c,L.apoio,sb,t,W/2+l*(w/4+hb*.12),m,{fill:letraSobre(k),e:.02}));
    c.save(); sombra(c,14,3); c.translate(W/2,m); c.rotate(Math.PI/4); c.fillStyle='#0b0d11'; c.strokeStyle='#c9d0d8'; c.lineWidth=4; const q2=hb*.98; c.fillRect(-q2/2,-q2/2,q2,q2); semSombra(c); c.strokeRect(-q2/2,-q2/2,q2,q2); c.restore(); por(c,L.saira,cabe(c,L.saira,['X'],hb,hb*.5),'X',W/2,m,{fill:q.x||OURO});
    apoio(c,q,y(.955),H*.055); }

  function gigante(c,q){ const {W,H}=q, y=k=>q.y0+H*k, larg=W*.90, hv=H*.115, teto=H*.315; // cada nome estica até a mesma largura, como em cartaz de luta
    const s=[q.n1,q.n2].map(t=>cabe(c,L.anton,[t],larg,teto)), a=s.map(v=>altura(c,L.anton)*v), vao=H*.055, tot=a[0]+a[1]+hv+vao*2, ini=q.y0+Math.max(0,(H*.88-tot)/2), y1=ini+a[0]/2, yv=ini+a[0]+vao+hv/2, y2=yv+hv/2+vao+a[1]/2;
    solto(c,34,10,.8,z=>{ por(z,L.anton,s[0],q.n1,W/2,y1); por(z,L.anton,s[1],q.n2,W/2,y2); },y1-a[0],y2+a[1]);
    c.save();    const sv=cabe(c,L.anton,['VS'],W*.3,hv), wv=largura(c,L.anton,sv,'VS'); por(c,L.anton,sv,'VS',W/2,yv,{fill:q.x||OURO}); const e=Math.max(5,H*.016), ls=[[q.dia,-1,firme(q.E)],[q.hora,1,firme(q.D)]], sd=cabe(c,L.anton,ls.map(l=>l[0]||'0'),W*.24,hv*.62,.03); // dia de um lado, hora do outro, e a cor do time até a borda
    ls.forEach(([t,l,k])=>{ let b=wv/2+W*.035; if(t){ const w=por(c,L.anton,sd,t,W/2+l*b,yv,{ax:l<0?1:0,e:.03}); b+=w+W*.03; } c.fillStyle=mistura(k,'#ffffff',.10); const x=W/2+l*b, fim=W/2+l*larg/2; c.fillRect(Math.min(x,fim),yv-e/2,Math.max(0,Math.abs(fim-x)),e); }); c.restore();
    apoio(c,q,y(.955),H*.055); }

  // pincelada irregular na cor do time
  function pincel(c,x0,x1,y,h,k,semente){ const r=sorte(semente), n=26; c.fillStyle=k; for(let i=0;i<n;i++){ const p=i/(n-1), yy=y-h/2+p*h, borda=Math.sin(Math.PI*Math.min(1,Math.max(0,p*.9+.05))), av=(x1-x0)*(.10*(1-borda)); c.globalAlpha=.72+.28*r(); c.fillRect(x0+av+(r()-.5)*(x1-x0)*.07,yy-h/n*.6,(x1-x0)-2*av+(r()-.5)*(x1-x0)*.05,h/n*(1.05+.35*r())); } c.globalAlpha=1;
    c.globalCompositeOperation='destination-out'; for(let i=0;i<70;i++){ c.globalAlpha=.25+.55*r(); const w=(x1-x0)*(.03+.16*r()); c.fillRect((r()>.5?x0-20+r()*(x1-x0)*.22:x1+20-w-r()*(x1-x0)*.22),y-h/2+r()*h,w,1+r()*h*.02); } c.globalAlpha=1; c.globalCompositeOperation='source-over'; }
  function desgastada(c,q){ const {W,H}=q, y=k=>q.y0+H*k, h=H*.35, s=cabe(c,L.anton,[q.n1,q.n2],W*.74,h*.70), cv=tela(W,H*1.3), x=ctxDe(cv), cy=H*.65, w1=largura(x,L.anton,s,q.n1), w2=largura(x,L.anton,s,q.n2), pos=(w,l)=>W/2+l*Math.min(W*.045,(W*.88-w)/2), cima=w1<=w2, sx=cabe(x,L.anton,['X'],W*.07,h*.46); x.translate(W/2,cy); x.rotate(-.052); x.translate(-W/2,-cy);
    [[q.n1,-1,firme(q.E),17],[q.n2,1,firme(q.D),91]].forEach(([t,l,k,sm])=>{ const w=largura(x,L.anton,s,t), xx=pos(w,l); const p=tela(W,H*1.3), px=ctxDe(p); px.translate(W/2,cy); px.rotate(-.052); px.translate(-W/2,-cy); pincel(px,Math.max(-10,xx-w/2-W*.07),Math.min(W+10,xx+w/2+W*.07),cy+l*h*.52,h*.92,mistura(k,'#000000',.08),sm); x.save(); x.setTransform(1,0,0,1,0,0); x.drawImage(p,0,0); x.restore(); por(x,L.anton,s,t,xx,cy+l*h*.52,{fill:letraSobre(k)}); });
    x.setTransform(1,0,0,1,0,0); x.globalCompositeOperation='destination-out'; const r=sorte(5); for(let i=0;i<1500;i++){ x.globalAlpha=.35+.6*r(); x.beginPath(); x.ellipse(r()*W,r()*cv.height,.6+r()*r()*3.6,.6+r()*r()*2.4,r()*3,0,7); x.fill(); } x.lineCap='round'; for(let i=0;i<46;i++){ x.globalAlpha=.25+.45*r(); x.lineWidth=.8+r()*1.8; const a=r()*W,b=r()*cv.height,t=20+r()*90; x.beginPath(); x.moveTo(a,b); x.lineTo(a+t,b-t*(.2+r()*.5)); x.stroke(); } // tinta falhada
    c.save(); sombra(c,26,8,.7); c.drawImage(cv,0,y(.49)-cy); c.restore();
    c.save(); sombra(c,14,3,.95); c.translate(W/2,y(.49)); c.rotate(-.052); por(c,L.anton,sx,'X',(cima?pos(w1,-1)+w1/2+W*.115:pos(w2,1)-w2/2-W*.115)-W/2,(cima?-1:1)*h*.52,{fill:q.x||OURO}); c.restore(); // o X fica do lado do nome mais curto
    Banner.texto.apoio(c,[{ic:'data',t:q.dia},{ic:'hora',t:q.hora}],W/2,y(.045),W*.8,H*.058,{q:5}); apoio(c,q,y(.955),H*.056); }

  function dourada(c,q){ const {W,H}=q, y=k=>q.y0+H*k, e=.03, s=cabe(c,L.larga,[q.n1,q.n2],W*.86,H*.185,e), a=altura(c,L.larga)*s, ouro=(yy,h)=>vertical(c,yy,h,[[0,'#fff6d2'],[.38,'#ecc766'],[.52,'#b9862a'],[.62,'#d8a843'],[1,'#ffeab0']]), m=y(.46), dy=a/2+H*.105;
    const risco=(x0,x1,yy)=>{ const g=c.createLinearGradient(x0,0,x1,0); g.addColorStop(0,'rgba(236,199,102,0)'); g.addColorStop(.5,'#f6dc93'); g.addColorStop(1,'rgba(236,199,102,0)'); c.fillStyle=g; c.fillRect(x0,yy-1.5,x1-x0,3); };
    Banner.texto.fila(c,[{ic:'data',t:q.dia},{ic:'hora',t:q.hora}],W/2,y(.07),W*.66,H*.125,{q:6});
    solto(c,24,6,.85,z=>[[q.n1,m-dy],[q.n2,m+dy]].forEach(([t,yy])=>por(z,L.larga,s,t,W/2,yy,{fill:ouro(yy,a),e})),m-dy-a,m+dy+a);
    por(c,L.fina,cabe(c,L.fina,['X'],W,H*.075),'X',W/2,m,{fill:q.x||'#f6dc93'}); risco(W*.10,W*.455,m); risco(W*.545,W*.90,m);
    apoio(c,q,y(.925),H*.056); }

  // só o confronto, sem escurecer o fundo: é o que o Túnel e o vídeo usam
  function bloco(ctx,F,d,y0,y1,q){ const p=(d.quando||'').trim().split(/\s+/), hora=p.length>1?p.pop():'', dia=p.join(' '); ctx.save(); NOMES[q].f(ctx,{W:F.w,y0,H:y1-y0,n1:(d.casa.nome||'').toUpperCase(),n2:(d.fora.nome||'').toUpperCase(),dia,hora,quando:d.quando||' ',q,locais:[],E:d.casa.cor,D:d.fora.cor,x:d.destaqueT||''}); ctx.restore(); }
  const NOMES=[{nome:'Do modelo'},{nome:'Inclinada',f:inclinada},{nome:'Faixas',f:faixas},{nome:'Metálica',f:metalica},{nome:'Gigante',f:gigante},{nome:'Desgastada',f:desgastada},{nome:'Dourada',f:dourada}];
  // y0 e y1: começo e fim do espaço livre no banner
  function nomes(ctx,F,d,y0,y1){ const W=F.w, H=y1-y0, p=(d.quando||'').trim().split(/\s+/), hora=p.length>1?p.pop():'', dia=p.join(' ');
    let g=ctx.createLinearGradient(0,y0-H*.22,0,y1); g.addColorStop(0,'rgba(5,6,9,0)'); g.addColorStop(.3,'rgba(5,6,9,.48)'); g.addColorStop(1,'rgba(5,6,9,.60)'); ctx.fillStyle=g; ctx.fillRect(0,y0-H*.22,W,F.h);
    ctx.save(); NOMES[d.nomes].f(ctx,{W,y0,H,n1:(d.casa.nome||'').toUpperCase(),n2:(d.fora.nome||'').toUpperCase(),dia,hora,quando:d.quando||' ',q:d.nomes,locais:Banner.texto.locais(d),E:d.casa.cor,D:d.fora.cor,dest:d.destaque}); ctx.restore(); }
  Object.assign(Banner,{ NOMES, nomes, bloco, letra:{L,por,cabe,largura,altura,solto,faixa,pincel,vertical,mistura,firme,letraSobre,OURO,BRANCO}, LETRAS:['italic 900 60px "Barlow Condensed"','italic 800 40px "Barlow Condensed"','700 40px "Barlow Condensed"','900 60px "Saira Extra Condensed"','400 60px Anton','800 expanded 60px Archivo'] });
})();
