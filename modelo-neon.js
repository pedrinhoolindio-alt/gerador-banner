// Modelo "Jogos do dia" em cartões com luz neon: jogos em ordem de horário, campeonato à direita, canal ao lado da hora.
(() => {
  const U=Banner.util, T=Banner.letra, {L,por,cabe,largura,altura,vertical,mistura,BRANCO}=T;
  const CORES=[['Verde','#19e35a'],['Azul','#1f9bff'],['Ciano','#17e3e8'],['Roxo','#a64bff'],['Rosa','#ff3d9a'],['Vermelho','#ff3040'],['Laranja','#ff8a1c'],['Dourado','#ffc933']];
  // Ícones das redes: desenho oficial de cada uma, do pacote Simple Icons (CC0), em caixa de 24
  const REDES={
    instagram:'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077',
    youtube:'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
    tiktok:'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
    facebook:'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
  };
  const negra=s=>`900 expanded ${s}px Archivo, Arial, sans-serif`, media=s=>`700 ${s}px Archivo, Arial, sans-serif`;
  const LETRA=[ {t:negra,a:media}, {t:L.inclinada,a:L.apoioI}, {t:L.inclinada,a:L.apoioI}, {t:L.saira,a:L.apoio}, {t:L.anton,a:L.apoio}, {t:L.anton,a:L.apoio}, {t:L.larga,a:L.fina} ];
  // topo: linha do dia; marca: logo do cliente; ini/fim: área dos cartões; min: altura mínima do cartão; pe: rodapé
  const FS={ story:{topo:158,tit:84,marca:[306,170],ini:432,fim:1650,min:168,pe:[1752,46]}, feed:{topo:84,tit:66,marca:[190,112],ini:272,fim:1204,min:130,pe:[1276,38]}, quadrado:{topo:66,tit:52,marca:[66,92],ini:142,fim:976,min:117,pe:[1028,30],lado:true} };
  const lista=gs=>gs.flatMap(g=>g.itens.map(i=>({...i,comp:g.comp,logo:g.logo}))).sort((a,b)=>(a.ord||0)-(b.ord||0));
  function paginas(gs,formato){ const P=FS[formato], js=lista(gs), max=Math.floor((P.fim-P.ini)/P.min), n=Math.ceil(js.length/max), ps=[]; for(let i=0,r=js.length;i<n;i++){ const k=Math.ceil(r/(n-i)); ps.push(js.splice(0,k)); r-=k; } return ps; }

  // a cor escolhida, acesa: escura ou apagada demais não brilha
  function acesa(hex){ let [r,g,b]=U.rgb(hex).map(v=>v/255); const mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn; if(d<.06) return '#dfe7ee'; let h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4; h*=60; const l=(mx+mn)/2, s=Math.max(.88,d/(1-Math.abs(2*l-1)||1)), l2=Math.min(.62,Math.max(h>200&&h<290?.60:.50,l));
    const c=(1-Math.abs(2*l2-1))*Math.min(1,s), x=c*(1-Math.abs((h/60%2+2)%2-1)), m=l2-c/2, k=((h%360)+360)%360, q=k<60?[c,x,0]:k<120?[x,c,0]:k<180?[0,c,x]:k<240?[0,x,c]:k<300?[x,0,c]:[c,0,x]; return '#'+q.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join(''); }

  const cartao=(c,x,y,w,h,k)=>{ c.beginPath(); c.moveTo(x+k,y); c.lineTo(x+w-k*.35,y); c.quadraticCurveTo(x+w,y,x+w,y+k*.35); c.lineTo(x+w,y+h-k); c.lineTo(x+w-k,y+h); c.lineTo(x+k*.35,y+h); c.quadraticCurveTo(x,y+h,x,y+h-k*.35); c.lineTo(x,y+k); c.closePath(); }; // dois cantos cortados
  const luz=(c,k,b)=>{ c.shadowColor=k; c.shadowBlur=b; };
  const risco=(c,x0,y0,x1,y1,k,e,f=1)=>{ const g=c.createLinearGradient(x0,y0,x1,y1); g.addColorStop(0,U.cor(k,0)); g.addColorStop(.5,U.cor(k,f)); g.addColorStop(1,U.cor(k,0)); c.strokeStyle=g; c.lineWidth=e; c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1); c.stroke(); };

  // Escudo escuro some no cartão preto: ganha um fio claro em volta. O escudo entra como veio.
  const escuro=new Map();
  function apagado(img){ if(escuro.has(img)) return escuro.get(img); let r=false; try{ const n=48, c=U.ctxDe(U.tela(n,n)); U.caber(c,img,n/2,n/2,n,n,false); const p=c.getImageData(0,0,n,n).data; let tot=0, b=0; // olha só a borda do desenho
      for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const i=(y*n+x)*4; if(p[i+3]<150) continue; const viz=[[1,0],[-1,0],[0,1],[0,-1]].some(([u,v])=>{ const X=x+u*2,Y=y+v*2; return X<0||Y<0||X>=n||Y>=n||p[(Y*n+X)*4+3]<60; }); if(!viz) continue; tot++; if(.3*p[i]+.59*p[i+1]+.11*p[i+2]<78) b++; } r=tot>0&&b/tot>.30; }catch(e){} escuro.set(img,r); return r; }
  function escudo(ctx,img,cx,cy,z,k,nome,f){ if(!img){ const t=nome.replace(/[^\p{L} ]/gu,'').trim().slice(0,3).toUpperCase(); ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,z*.44,0,7); ctx.fillStyle='rgba(255,255,255,.06)'; ctx.fill(); ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.lineWidth=Math.max(2,z*.02); ctx.stroke(); ctx.restore(); if(t) por(ctx,f,cabe(ctx,f,[t],z*.62,z*.24),t,cx,cy,{fill:'rgba(255,255,255,.8)'}); return; } // clube sem escudo na fonte: só as iniciais
    const g=ctx.createRadialGradient(cx,cy,0,cx,cy,z*.72); g.addColorStop(0,U.cor(k,.22)); g.addColorStop(1,U.cor(k,0)); ctx.fillStyle=g; ctx.fillRect(cx-z*.72,cy-z*.72,z*1.44,z*1.44);
    if(apagado(img)) U.comFio(ctx,img,cx,cy,z,z);
    else U.caber(ctx,img,cx,cy,z,z,false); }

  // Texto em uma ou duas linhas, sempre dentro da largura
  function bloco(ctx,f,t,cx,cy,w,h,s0,op={}){ let ls=[t], s=Math.min(s0,cabe(ctx,f,ls,w,h)); if(s<s0*.97&&t.includes(' ')){ const p=t.split(' '); let m=null; for(let i=1;i<p.length;i++){ const a=[p.slice(0,i).join(' '),p.slice(i).join(' ')], x=Math.min(s0,cabe(ctx,f,a,w,h/2.35)); if(!m||x>m[1]) m=[a,x]; } if(m[1]>s) [ls,s]=m; }
    const lh=altura(ctx,f)*s*1.36; ls.forEach((x,i)=>por(ctx,f,s,x,cx,cy+(i-(ls.length-1)/2)*lh,op)); return s; }

  function medidas(w,h){ const wc=w*.185, z=Math.min(h*.82,w*(h>w*.24?.205:.19)), mg=Math.min(h*.15,w*.022), fg=Math.min(h*.10,w*.014); return {wc,z,mg,fg,lw:w-wc-2*(mg+fg+z)}; }
  function jogo(ctx,W,x,y,w,h,j,k,e,q,um){
    const kt=legivel(k), {wc,z,mg,fg,lw}=medidas(w,h);
    const corte=h*.17, xc=x+w-wc, cy=y+h/2;
    ctx.save(); luz(ctx,U.cor(k,.55),h*.16); cartao(ctx,x,y,w,h,corte); ctx.fillStyle='#07090a'; ctx.fill(); ctx.restore();
    ctx.save(); cartao(ctx,x,y,w,h,corte); ctx.clip(); let g=ctx.createLinearGradient(0,y,0,y+h); g.addColorStop(0,'#20262a'); g.addColorStop(.5,'#0d1012'); g.addColorStop(1,'#060708'); ctx.fillStyle=g; ctx.fillRect(x,y,w,h);
    [[j.casa,x+h*.12+z/2],[j.fora,xc-h*.12-z/2]].forEach(([t,cx])=>{ const c=U.corDeLuz(t.cor), r=h*1.1, a=ctx.createRadialGradient(cx,cy,0,cx,cy,r); a.addColorStop(0,U.cor(c,.26)); a.addColorStop(1,U.cor(c,0)); ctx.fillStyle=a; ctx.fillRect(x,y,w,h); });
    g=ctx.createLinearGradient(xc,0,x+w,0); g.addColorStop(0,U.cor(k,.05)); g.addColorStop(1,U.cor(k,.24)); ctx.fillStyle=g; ctx.fillRect(xc,y,wc,h); // bloco do campeonato
    ctx.fillStyle='rgba(255,255,255,.07)'; ctx.fillRect(x,y,w,Math.max(2,h*.012)); ctx.restore();
    ctx.save(); luz(ctx,k,h*.12); g=ctx.createLinearGradient(x,y,x+w,y+h); g.addColorStop(0,U.cor(k,.95)); g.addColorStop(.25,U.cor(k,.30)); g.addColorStop(.75,U.cor(k,.30)); g.addColorStop(1,U.cor(k,.95)); ctx.strokeStyle=g; ctx.lineWidth=Math.max(2,h*.016); cartao(ctx,x,y,w,h,corte); ctx.stroke(); ctx.restore();
    ctx.save(); luz(ctx,k,h*.14); ctx.fillStyle=k; const bh=h*.34, be=h*.045; ctx.beginPath(); ctx.moveTo(x-1,cy-bh/2); ctx.lineTo(x+be,cy-bh/2+be); ctx.lineTo(x+be,cy+bh/2-be); ctx.lineTo(x-1,cy+bh/2); ctx.fill(); risco(ctx,xc,y+h*.10,xc,y+h*.90,k,Math.max(2,h*.014),.9); ctx.restore();
    const c1=x+mg+h*.02+z/2, c2=xc-mg-z/2; escudo(ctx,j.casa.img,c1,cy,z,k,j.casa.nome,e.t); escudo(ctx,j.fora.img,c2,cy,z,k,j.fora.nome,e.t);
    // nomes no meio, um por linha, com o x na cor
    const a=c1+z/2+fg, m=(a+c2-z/2-fg)/2, n1=j.casa.nome.toUpperCase(), n2=j.fora.nome.toUpperCase(), s=Math.min(h*.172/altura(ctx,e.t),cabe(ctx,e.t,[n1,'X '+n2],lw,1e4)), al=altura(ctx,e.t)*s, vx=largura(ctx,e.t,s,'X '), w2=vx+largura(ctx,e.t,s,n2), vao=Math.max(al*1.40,h*.20), yn=y+h*.315;
    const fill=v=>q===3?vertical(ctx,v,al,[[0,'#ffffff'],[.48,'#c3cbd4'],[.52,'#87919d'],[1,'#f4f7fa']]):q===6?vertical(ctx,v,al,[[0,'#fff6d2'],[.5,'#ecc766'],[1,'#d8a843']]):BRANCO;
    if(um){ const u=Math.min(h*.27/altura(ctx,e.t),um), t1=largura(ctx,e.t,u,n1), t2=largura(ctx,e.t,u,' X '), t3=largura(ctx,e.t,u,n2), v=y+h*.29; let p=m-(t1+t2+t3)/2; por(ctx,e.t,u,n1,p,v,{ax:0,fill:fill(v)}); por(ctx,e.t,u,' X ',p+t1,v,{ax:0,fill:kt}); por(ctx,e.t,u,n2,p+t1+t2,v,{ax:0,fill:fill(v)}); }
    else { por(ctx,e.t,s,n1,m,yn-vao/2,{fill:fill(yn-vao/2)}); por(ctx,e.t,s,'X',m-w2/2,yn+vao/2,{ax:0,fill:kt}); por(ctx,e.t,s,n2,m-w2/2+vx,yn+vao/2,{ax:0,fill:fill(yn+vao/2)}); }
    // hora e canal
    const canal=(j.canal||'').trim().toUpperCase(), ch=h*(um?.36:.31), cyh=y+h*(um?.70:.735), cw=canal?Math.min(lw*.96,h*2.7):Math.min(lw*.7,h*1.45), hx=canal?cw*.44:cw;
    ctx.save(); cartao(ctx,m-cw/2,cyh-ch/2,cw,ch,ch*.26); g=ctx.createLinearGradient(m-cw/2,0,m+cw/2,0); g.addColorStop(0,U.cor(k,.24)); g.addColorStop(1,U.cor(k,.07)); ctx.fillStyle=g; ctx.fill(); luz(ctx,k,h*.05); ctx.strokeStyle=U.cor(k,.85); ctx.lineWidth=Math.max(1.5,h*.011); ctx.stroke(); ctx.restore();
    por(ctx,e.t,cabe(ctx,e.t,[j.hora],hx*.80,ch*.60),j.hora,m-cw/2+hx/2,cyh,{fill:kt});
    if(canal){ risco(ctx,m-cw/2+hx,cyh-ch*.42,m-cw/2+hx,cyh+ch*.42,k,Math.max(1.5,h*.011),.9); bloco(ctx,e.a,canal,m-cw/2+hx+(cw-hx)/2,cyh,(cw-hx)*.86,ch*.78,ch*.56); }
    // campeonato
    const cc=xc+wc/2, comp=j.comp.toUpperCase(); if(j.logo){ U.caber(ctx,j.logo,cc,y+h*.38,wc*.62,h*.44,false); bloco(ctx,e.a,comp,cc,y+h*.79,wc*.84,h*.30,h*.175); } else bloco(ctx,e.a,comp,cc,cy,wc*.82,h*.52,h*.20);
  }

  function ambiente(ctx,F,d,k){ const W=F.w,H=F.h; const f={...d,casa:{cor:d.colorido?d.cor:k},fora:{cor:d.colorido?d.cor2||d.cor:k}}; U.fundo(ctx,F,f); Banner.aplicarEfeito(ctx,F,f); if(d.colorido) return U.chao(ctx,F,f,0,[[0,.10],[.5,.20],[1,.62]]);
    let g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'rgba(3,5,5,.70)'); g.addColorStop(.5,'rgba(3,5,5,.80)'); g.addColorStop(1,'rgba(3,5,5,.90)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    ctx.save(); ctx.globalCompositeOperation='lighter'; // luz da cor nos cantos e dois feixes por canto
    [[W*1.02,-H*.01,.62],[-W*.04,H*.24,.34],[W*1.04,H*.55,.26],[0,H*1.02,.52],[W,H*1.02,.52]].forEach(([x,y,a])=>{ const r=W*.58, q=ctx.createRadialGradient(x,y,0,x,y,r); q.addColorStop(0,U.cor(k,a)); q.addColorStop(.35,U.cor(k,a*.32)); q.addColorStop(1,U.cor(k,0)); ctx.fillStyle=q; ctx.fillRect(x-r,y-r,r*2,r*2); });
    luz(ctx,k,26); const e=W*.004, pares=[[.70,-.02,1.05,.12],[.80,-.03,1.06,.075],[-.06,.10,.20,.205],[-.06,.145,.13,.222],[-.05,.84,.30,1.03],[-.05,.89,.19,1.02],[1.05,.84,.70,1.03],[1.05,.89,.81,1.02]]; pares.forEach(([a,b,c,f2],i)=>risco(ctx,W*a,H*b,W*c,H*f2,mistura6(k,.35),e*(i%2?.7:1.3),i%2?.55:.9)); ctx.restore(); }
  // cor para letra: vermelho, roxo e azul clareiam para dar leitura no preto
  const legivel=k=>{ let c=k; for(let p=0;p<.7;p+=.06){ c=mistura6(k,p); const [r,g,b]=U.rgb(c); if((.3*r+.59*g+.11*b)/255>.47) break; } return c; };
  const mistura6=(h,p)=>'#'+U.rgb(h).map(v=>Math.round(v+(255-v)*p).toString(16).padStart(2,'0')).join('');

  function topo(ctx,W,P,d,k,e,q){ const [sem,...r]=d.data.toUpperCase().split(','), dia=sem.replace('-FEIRA','').trim(), dt=(r.join(',')||'').trim(), c=d.cliente||{}, temLogo=(c.logo&&!((c.lugar||{}).logo||{}).x&&((c.lugar||{}).logo||{}).x!==0)||c.guia, wm=P.lado&&temLogo?W*.60:W*.86, s1=P.tit, x0=P.lado&&temLogo?W*.055:null;
    let a=Math.min(s1/altura(ctx,e.t)*.92,1e4), b=a*.62; const medir=()=>[largura(ctx,e.t,a,dia),largura(ctx,e.t,b,dt)], folga=()=>altura(ctx,e.t)*a*.52; let [w1,w2]=medir(), tot=w1+(dt?folga()*3.1+w2:0); if(tot>wm){ const f=wm/tot; a*=f; b*=f; [w1,w2]=medir(); tot=w1+(dt?folga()*3.1+w2:0); }
    const x=x0??W/2-tot/2, y=P.topo; U.zona(x-16,y-altura(ctx,e.t)*a*.8,tot+32,altura(ctx,e.t)*a*1.6); const al=altura(ctx,e.t)*a; T.solto(ctx,24,6,.8,z=>por(z,e.t,a,dia,x,y,{ax:0,fill:q===3?vertical(z,y,al,[[0,'#ffffff'],[.48,'#c3cbd4'],[.52,'#87919d'],[1,'#f4f7fa']]):BRANCO}));
    if(dt){ const px=x+w1+folga()*.9, pw=w2+folga()*2.2, ph=al*1.28; ctx.save(); cartao(ctx,px,y-ph/2,pw,ph,ph*.26); ctx.fillStyle=d.colorido?'rgba(7,9,11,.88)':U.cor(k,.16); ctx.fill(); luz(ctx,k,22); ctx.strokeStyle=k; ctx.lineWidth=3; ctx.stroke(); ctx.restore(); por(ctx,e.t,b,dt,px+pw/2,y,{fill:legivel(k)}); }
  }
  // lugar padrão da marca: logo grande embaixo do dia (no quadrado, ao lado). Sem logo ali, entra o título
  const vagaDaLogo=(W,P)=>{ const [my,mh]=P.marca, cx=P.lado?W*.945-W*.13:W/2, w=P.lado?W*.26:W*.60; return {cx,my,mh,w}; };
  function marcaNoTopo(ctx,W,P,c,f,k,e){ const {cx,my,mh,w}=vagaDaLogo(W,P), n=Math.min(P.lado?1.1:1.25,((c.lugar||{}).logo||{}).k||1);
    if(f.logo){ const t=U.medidaDe(f.logo), q=Math.min(w*n/t.w,mh*n/t.h); U.porLogo(ctx,f.logo,{x:cx-t.w*q/2,y:my-t.h*q/2,w:t.w*q,h:t.h*q}); return; }
    if(c.guia&&!f.semLogo){ const gw=mh*2.4; ctx.save(); ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=3; ctx.setLineDash([12,9]); ctx.strokeRect(cx-gw/2,my-mh/2,gw,mh); ctx.restore(); por(ctx,e.a,mh*.30,'SUA LOGO',cx,my,{fill:'rgba(255,255,255,.75)'}); return; }
    const l=U.lugares().logo; if(P.lado||(l&&U.cobre(W*.16,my-mh*.36,W*.68,mh*.72,[[l.x,l.y,l.w,l.h]]))) return;
    T.solto(ctx,30,8,.8,z=>por(z,e.t,cabe(z,e.t,['JOGOS DO DIA'],W*.80,mh*.62),'JOGOS DO DIA',W/2,my,{fill:vertical(z,my,mh*.62,[[0,'#ffffff'],[1,mistura(k,'#ffffff',.45)]])})); }

  // Rodapé: redes e telefone do cliente. Vazio, não aparece nada.
  function rodape(ctx,W,P,d,k,e,f){ const c=d.cliente||{}, [y,h]=P.pe, tel=f.tel||(c.guia&&!f.semTel?'(00) 00000-0000':''), rs=Object.keys(REDES).map(n=>[n,((c.redes||{})[n]||'').trim()]).filter(x=>x[1]); if(!rs.length&&!tel) return;
    // mesmo nome em todas as redes: os ícones ficam juntos e o nome sai uma vez só
    const iguais=rs.length>1&&rs.every(r=>r[1].toLowerCase()===rs[0][1].toLowerCase()), partes=[]; if(iguais) partes.push({ic:rs.map(r=>r[0]),t:rs[0][1]}); else rs.forEach(([n,t])=>partes.push({ic:[n],t})); if(tel) partes.push({ic:[],t:tel,tel:!!f.tel});
    const linhas=partes.length>2?[partes.slice(0,Math.ceil(partes.length/2)),partes.slice(Math.ceil(partes.length/2))]:[partes], hl=linhas.length>1?h*.80:h, n=linhas.length;
    linhas.forEach((ps,i)=>{ const yy=y+(i-(n-1)/2)*hl*1.45; let s=hl*.72/altura(ctx,media)*.86, z=hl*.92; const larg=()=>ps.map(p=>p.ic.length*z*1.38+largura(ctx,media,s,p.t)), vao=()=>z*1.5; let ws=larg(), tot=ws.reduce((a,b)=>a+b,0)+vao()*(ps.length-1); if(tot>W*.88){ const f=W*.88/tot; s*=f; z*=f; ws=larg(); tot=ws.reduce((a,b)=>a+b,0)+vao()*(ps.length-1); }
      let x=W/2-tot/2; ps.forEach((p,m)=>{ if(m) risco(ctx,x-vao()/2,yy-z*.6,x-vao()/2,yy+z*.6,k,3); let u=x; p.ic.forEach(q=>{ ctx.save(); ctx.translate(u,yy-z/2); ctx.scale(z/24,z/24); ctx.fillStyle=d.colorido?'#ffffff':legivel(k); ctx.fill(new Path2D(REDES[q])); ctx.restore(); u+=z*1.38; }); por(ctx,media,s,p.t,u,yy,{ax:0}); if(p.tel) U.lugares().telefone={x:u,y:yy-z*.6,w:largura(ctx,media,s,p.t),h:z*1.2}; x+=ws[m]+vao(); }); }); }

  // d: igual ao da lista, com cor (neon), itens com ord (instante do jogo) e canal, e cliente com redes
  function desenhar(cv,d,formato,pag=0){
    const F=Banner.FORMATOS[formato], P=FS[formato], W=F.w, H=F.h, q=d.nomes||0, e=LETRA[q], k=d.colorido?mistura6(acesa(d.cor),.30):acesa(d.cor), ps=paginas(d.grupos,formato), js=ps[Math.min(pag,ps.length-1)]||[]; cv.width=W; cv.height=H; const ctx=U.ctxDe(cv);
    U.comecar(); ambiente(ctx,F,d,k); topo(ctx,W,P,d,k,e,q);
    const n=js.length, area=P.fim-P.ini, passo=Math.min(area/n,P.min*([0,2.6,2.0,1.75,1.45][n]||1.36)), h=passo*.875, x=W*.05, w=W-x*2, y0=P.ini+(area-passo*n)*.42, {lw}=medidas(w,h);
    // cartão largo e baixo: os dois nomes numa linha só, se couberem com letra maior
    let um=Math.min(...js.map(j=>cabe(ctx,e.t,[`${j.casa.nome} X ${j.fora.nome}`.toUpperCase()],lw,1e4))); if(um*altura(ctx,e.t)<h*.185) um=0;
    js.forEach((j,i)=>jogo(ctx,W,x,y0+i*passo,w,h,j,k,e,q,um));
    const av='HORÁRIO DE BRASÍLIA'+(ps.length>1?`   ${pag+1}/${ps.length}`:''); por(ctx,e.a,P.pe[1]*.62,av,W/2,Math.min(y0+n*passo+P.pe[1]*.42,P.fim+P.pe[1]*.34),{fill:'rgba(255,255,255,.72)',e:.06});
    U.granulado(ctx,W,H); const c=d.cliente||{}; if(n) U.zona(x,y0,w,passo*n); const Lg=c.lugar||{}, soltoTel=Lg.telefone&&Lg.telefone.x!=null; if((c.telefone&&!soltoTel)||Object.values(c.redes||{}).some(Boolean)) U.zona(W*.08,P.pe[0]-P.pe[1]*.9,W*.84,P.pe[1]*1.8);
    if(c.logo&&!(Lg.logo&&Lg.logo.x!=null)){ const v=vagaDaLogo(W,P); U.zona(v.cx-v.w/2,v.my-v.mh/2,v.w,v.mh); }
    const f=U.marcaSolta(ctx,F,c,F.cliente.s); marcaNoTopo(ctx,W,P,c,f,k,e); rodape(ctx,W,P,d,k,e,f); return cv; }
  const linear=v=>{ v/=255; return v<=.04045?v/12.92:((v+.055)/1.055)**2.4; };
  Banner.acesa=acesa; Banner.sobre=h=>{ const [r,g,b]=U.rgb(h).map(linear); return .2126*r+.7152*g+.0722*b>.27?'#0b0d11':'#ffffff'; };
  Banner.neon={ desenhar, paginas, CORES };
})();
