// Todo texto digitado sai com estilo: telefone, @ das redes, canal, estádio, data, horário e campeonato.
// Cada um dos estilos de nome tem o seu par de letras e o seu tratamento (placa, contorno, brilho ou pincelada).
(() => {
  const U=Banner.util, T=Banner.letra, {L,por,cabe,largura,altura,vertical,mistura,faixa,pincel,OURO,BRANCO}=T, {tela,ctxDe,cor}=U;
  // Ícones simples (Material Icons, licença Apache 2.0), em caixa de 24
  const ICONES={ telefone:'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z',
    data:'M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z',
    hora:'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
    local:'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
    nota:'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
    canal:'M21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 1.99-.9 1.99-2L23 5c0-1.1-.9-2-2-2zm0 14H3V5h18v12z' };
  const icone=(c,n,x,y,s,fill)=>{ const p=ICONES[n]||(Banner.neon&&Banner.neon.REDES[n]); if(!p) return; c.save(); c.translate(x-s/2,y-s/2); c.scale(s/24,s/24); c.fillStyle=fill; c.fill(new Path2D(p)); c.restore(); };
  const negra=s=>`800 expanded ${s}px Archivo, Arial, sans-serif`, media=s=>`700 expanded ${s}px Archivo, Arial, sans-serif`;
  const TEMA=[ {t:negra,a:media,k:.40,e:0}, {t:L.inclinada,a:L.apoioI,k:.52,e:.015}, {t:L.inclinada,a:L.apoioI,k:.52,e:.015}, {t:L.saira,a:L.apoio,k:.50,e:.03}, {t:L.anton,a:L.anton,k:.50,e:.035}, {t:L.anton,a:L.anton,k:.46,e:.03}, {t:L.larga,a:L.fina,k:.36,e:.05} ];
  const METAL=[[0,'#ffffff'],[.47,'#dfe5ea'],[.53,'#b4bec8'],[1,'#f6f8fa']], DOURADO=[[0,'#fff6d2'],[.5,'#ecc766'],[1,'#d8a843']];
  const sobre=k=>Banner.sobre?Banner.sobre(k):'#0b0d11';
  const cortada=(c,x,y,w,h,k)=>{ c.beginPath(); c.moveTo(x+k,y); c.lineTo(x+w,y); c.lineTo(x+w,y+h-k); c.lineTo(x+w-k,y+h); c.lineTo(x,y+h); c.lineTo(x,y+k); c.closePath(); };
  const capsula=(c,x,y,w,h)=>{ const r=h/2; c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); };

  // Um texto com ícone, já com placa. h: altura da placa. Devolve a largura e como desenhar a partir da esquerda, com o meio em y.
  function selo(c,{q=1,ic=[],t='',h=70,ac=OURO,max=1e4,base=false}){ const m=TEMA[q]||TEMA[1], ics=[].concat(ic).filter(Boolean); let H=h, s,wt,z,vi,li,w;
    for(let i=0;i<8;i++){ s=H*m.k/altura(c,m.t); wt=t?largura(c,m.t,s,t,m.e):0; z=H*.46; vi=H*.16; li=ics.length?ics.length*z+(ics.length-1)*vi:0; w=(q===4?0:H*.44)+(li?li+H*(q===4?.22:q===0||q===1||q===3?.62:.26):0)+wt+(q===4?0:H*.44); if(w<=max) break; H*=max/w*.995; }
    const inc=H*.17, tint=q===2||q===5;
    return { w, h:H, desenhar(x,y){ const y0=y-H/2, pi=q===4?x:x+H*.40, caixa=li+H*.52; let xt=x+w-wt-(q===4?0:H*.44), letra=BRANCO, ci=ac; c.save();
      if(q===0){ capsula(c,x,y0,w,H); c.fillStyle='rgba(8,10,13,.72)'; c.fill(); c.lineWidth=Math.max(1.5,H*.03); c.strokeStyle='rgba(255,255,255,.30)'; c.stroke(); if(li){ capsula(c,x+H*.08,y0+H*.08,li+H*.38,H*.84); c.fillStyle=ac; c.fill(); ci=sobre(ac); } }
      if(q===1){ c.shadowColor='rgba(0,0,0,.6)'; c.shadowBlur=H*.3; faixa(c,x+inc,x+w-inc,y,H,inc,'rgba(9,11,15,.80)'); c.shadowBlur=0; if(li){ faixa(c,x+inc,x+caixa,y,H,inc,vertical(c,y,H,[[0,U.misturar(ac,'#ffffff',.22)],[1,U.misturar(ac,'#000000',.12)]])); ci=sobre(ac); } c.save(); c.globalAlpha=.95; faixa(c,x+(li?caixa-inc*.86:inc*.14),x+w-inc*1.86,y+H*.46,H*.08,inc*.08,ac); c.restore(); }
      if(q===2){ c.shadowColor='rgba(0,0,0,.55)'; c.shadowBlur=H*.3; faixa(c,x+inc,x+w-inc,y,H,inc,vertical(c,y,H,[[0,U.misturar(ac,'#ffffff',.25)],[.5,ac],[1,U.misturar(ac,'#000000',.16)]])); c.shadowBlur=0; letra=ci=sobre(ac); }
      if(q===3){ cortada(c,x,y0,w,H,H*.26); c.fillStyle='rgba(10,12,16,.82)'; c.fill(); c.lineWidth=Math.max(2,H*.05); c.strokeStyle=vertical(c,y,H,METAL); c.stroke(); if(li){ c.fillStyle=ac; c.fillRect(x+li+H*.66,y-H*.24,Math.max(2,H*.05),H*.48); } letra=vertical(c,y,H*m.k,METAL); }
      if(q===4&&base){ c.fillStyle='rgba(6,8,11,.86)'; c.fillRect(x-H*.26,y0,w+H*.52,H); }
      if(q===4){ c.shadowColor='rgba(0,0,0,.8)'; c.shadowBlur=H*.25; c.fillStyle=ac; c.fillRect(xt,y+H*.37,wt,H*.09); }
      if(q===5){ const p=tela(w+H*.8,H*2), g=ctxDe(p); faixa(g,H*.4+w*.06,H*.4+w*.94,H,H*.78,H*.03,ac); pincel(g,H*.4,H*.4+w,H,H*.98,ac,37); faixa(g,H*.4+w*.12,H*.4+w*.88,H,H*.66,H*.03,ac); c.drawImage(p,x-H*.4,y-H); letra=ci=sobre(ac); }
      if(q===6){ capsula(c,x,y0,w,H); c.fillStyle='rgba(10,9,6,.62)'; c.fill(); c.lineWidth=Math.max(1.5,H*.028); c.strokeStyle=vertical(c,y,H,DOURADO); c.stroke(); letra=ci=vertical(c,y,H*.5,ac===OURO?DOURADO:[[0,'#ffffff'],[1,U.misturar(ac,'#ffffff',.45)]]); }
      const xi=q===0?x+H*.08+(li+H*.38)/2-li/2:q===1?x+(caixa+inc*.0+inc)/2-li/2:pi; ics.forEach((n,i)=>icone(c,n,xi+z/2+i*(z+vi),y,z,ci));
      if(t) por(c,m.t,s,t,xt,y,{ax:0,e:m.e,fill:letra}); c.restore(); } }; }
  // Vários selos na mesma linha (ou em duas), sempre dentro da largura
  function fila(c,ps,cx,y,maxL,h,{q=1,ac=OURO,vao=q===4?.8:.34,linhas=1,base=false}={}){ ps=ps.filter(p=>p.t||(p.ic||[]).length); if(!ps.length) return null; const fazer=(l,H)=>{ const ss=l.map(p=>selo(c,{q,ac,h:H,base,...p})), g=H*vao, w=ss.reduce((a,x)=>a+x.w,0)+g*(ss.length-1); return {ss,g,w}; };
    const caberEm=l=>{ let H=h, r=fazer(l,H); for(let i=0;i<6&&r.w>maxL;i++){ H*=maxL/r.w*.995; r=fazer(l,H); } return {...r,H}; }; let ls=[ps], rs=[caberEm(ps)];
    if(linhas>1&&ps.length>1&&rs[0].H<h*.78){ const n=Math.ceil(ps.length/2); rs=[ps.slice(0,n),ps.slice(n)].map(caberEm); const H=Math.min(...rs.map(r=>r.H)); rs=[ps.slice(0,n),ps.slice(n)].map(l=>({...fazer(l,H),H})); }
    const caixas=[]; rs.forEach((r,i)=>{ let x=cx-r.w/2, yy=y+(i-(rs.length-1)/2)*r.H*1.26; r.ss.forEach(s=>{ s.desenhar(x,yy); caixas.push({x,y:yy-s.h/2,w:s.w,h:s.h}); x+=s.w+r.g; }); }); return caixas; }
  // Linha de apoio sem placa: ícones na cor de destaque e texto na letra do estilo (estádio, canal, aviso de horário)
  function apoio(c,ps,cx,y,maxL,a,{q=1,ac=OURO,fill='#eef0ef'}={}){ ps=ps.filter(p=>p&&p.t); if(!ps.length) return; const m=TEMA[q]||TEMA[1], f=q===6?L.fina:m.a, e=q===6?.04:.02; let s=a/altura(c,f), z,vi,g,ws,w; const med=()=>{ z=a*1.45; vi=a*.42; g=a*1.9; ws=ps.map(p=>(p.ic?z+vi:0)+largura(c,f,s,p.t,e)); w=ws.reduce((x,v)=>x+v,0)+g*(ps.length-1); }; med(); if(w>maxL){ const k=maxL/w; s*=k; a*=k; med(); }
    c.save(); c.shadowColor='rgba(0,0,0,.75)'; c.shadowBlur=a*.7; let x=cx-w/2; ps.forEach((p,i)=>{ if(i){ c.fillStyle=ac; const X=x-g/2; c.beginPath(); c.moveTo(X+a*.24,y-a*.62); c.lineTo(X+a*.42,y-a*.62); c.lineTo(X-a*.24,y+a*.62); c.lineTo(X-a*.42,y+a*.62); c.closePath(); c.fill(); } if(p.ic) icone(c,p.ic,x+z/2,y,z,ac); por(c,f,s,p.t,x+(p.ic?z+vi:0),y,{ax:0,e,fill:q===6?vertical(c,y,a,DOURADO):fill}); x+=ws[i]+g; }); c.restore(); return {x:cx-w/2,y:y-a,w,h:a*2}; }
  // Nome do campeonato: na letra do estilo, em uma ou duas linhas, com um traço de luz de cada lado
  function campeonato(c,t,cx,cy,maxL,maxA,{q=1,ac=OURO,tracos=true}={}){ t=(t||'').toUpperCase(); if(!t) return; const m=TEMA[q]||TEMA[1], f=q===6?L.larga:m.t, e=q===6?.04:q===3?.02:.01; let ls=[t], s=Math.min(cabe(c,f,ls,maxL,maxA*.62,e)); if(t.includes(' ')){ const d=U.quebrar(t.length<12?t+'            ':t).map(x=>x.trim()).filter(Boolean), s2=d.length>1?cabe(c,f,d,maxL,maxA*.42,e):0; if(s2>s*1.02){ ls=d; s=s2; } }
    const a=altura(c,f)*s, lh=a*1.24; T.solto(c,22,6,.8,z=>ls.forEach((x,i)=>{ const y=cy+(i-(ls.length-1)/2)*lh, g=q===6?vertical(z,y,a,DOURADO):vertical(z,y,a,METAL); por(z,f,s,x,cx,y,{fill:g,e}); }),cy-lh*1.6,cy+lh*1.6);
    const w=Math.max(...ls.map(x=>largura(c,f,s,x,e))), h=lh*(ls.length-1)+a; if(tracos){ const y=cy+h/2+a*.42, l=w*.5; c.save(); c.shadowColor=ac; c.shadowBlur=12; const g=c.createLinearGradient(cx-l,0,cx+l,0); g.addColorStop(0,cor(ac,0)); g.addColorStop(.5,ac); g.addColorStop(1,cor(ac,0)); c.fillStyle=g; c.fillRect(cx-l,y,l*2,Math.max(2,a*.07)); c.restore(); } return {w,h,a}; }
  // Separa "DOM 24.JAN 16H" em dia e hora
  // Estádio com alfinete, canal com televisão
  const locais=d=>(d.canais||[]).filter(Boolean).map(t=>({ic:t===d.categoria?null:!d.canaisTexto||t===d.local?'local':'canal',t}));
  const partes=t=>{ const p=(t||'').trim().split(/\s+/).filter(Boolean), hora=p.length>1?p.pop():''; return {dia:p.join(' '),hora}; };
  Banner.texto={ ICONES, TEMA, icone, selo, fila, apoio, campeonato, partes, locais, METAL, DOURADO, cortada, capsula };
})();
