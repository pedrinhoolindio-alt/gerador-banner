// Modelo "Filme e série": a arte ocupa o banner todo, com título, ano, gênero, duração e sinopse. Arte própria, desenhada no código.
(()=>{ const U=Banner.util, T=Banner.letra, X=Banner.texto, N=Banner.energia, {por,cabe,largura,altura,L}=T, {cor}=U;
  const FS={ story:{sin:1.0,alt:.60,foco:.40,tit:.092,s:44,linhas:4}, feed:{alt:.585,tit:.088,s:37,linhas:3}, quadrado:{alt:.52,tit:.086,s:32,linhas:2} };
  const quebra=(c,f,s,t,w,n)=>{ const ls=[]; let l=''; for(const p of t.split(' ')){ if(l&&largura(c,f,s,l+' '+p)>w){ ls.push(l); l=p; } else l=l?l+' '+p:p; } ls.push(l); if(ls.length>n){ ls.length=n; ls[n-1]=ls[n-1].replace(/[ ,.;]+\S*$/,'')+'…'; } return ls; };
  function filme(cv,d,formato){ const F0=Banner.FORMATOS[formato], F=U.folga(F0,d.cliente), P=FS[formato], W=F.w, H=F.h, q=d.nomes??1, f=X.TEMA[q].t, k=N.acesa(d.cor), m=W*.075; cv.width=W; cv.height=H; const c=U.ctxDe(cv); U.comecar();
    c.drawImage(d.arte(W,H),0,0,W,H);
    let g=c.createLinearGradient(0,H*(P.alt-.24),0,H); [[0,0],[.34,.52],[.62,.72],[1,.70]].forEach(([p,a])=>g.addColorStop(p,`rgba(5,7,12,${a})`)); c.fillStyle=g; c.fillRect(0,0,W,H); g=c.createLinearGradient(0,0,0,H*.2); g.addColorStop(0,'rgba(5,7,12,.55)'); g.addColorStop(1,'rgba(5,7,12,0)'); c.fillStyle=g; c.fillRect(0,0,W,H*.2);
    if(N&&(Banner.EFEITOS[d.efeito||0]||{}).energia){ const x0=W*.035,y0=W*.035,x1=W-x0,y1=H-y0,ch=W*.07; N.borda(c,[[x0+ch,y0],[x1,y0],[x1,y1-ch],[x1-ch,y1],[x0,y1],[x0,y0+ch]],k,{e:3,forca:.8,quentes:[[x0+ch,y0,.9],[x1-ch,y1,.8]]}); N.riscos(c,x1-W*.12,y0+W*.03,W*.034,k); N.particulas(c,W,H,k,k,H*.1,H*.8); }
    // título: uma ou duas linhas, à esquerda
    const pal=d.titulo.toUpperCase().split(' '); let ls=[pal.join(' ')], s=cabe(c,f,ls,W-2*m,H*P.tit); for(let i=1;i<pal.length;i++){ const a=[pal.slice(0,i).join(' '),pal.slice(i).join(' ')], t=cabe(c,f,a,W-2*m,H*P.tit); if(t>s*1.12){ s=t; ls=a; } }
    const a=altura(c,f)*s, lh=a*1.20, fs=L.apoio, sin=quebra(c,fs,P.s,d.sinopse,W-2*m,P.linhas), hs=P.s*1.24, sel=P.s*1.62; let y=F.cliente.y-F.cliente.h*.86-sin.length*hs; const ys=y; y-=sel*.95; const yf=y; y-=sel*.62+a*.72; const y0=y-lh*(ls.length-1);
    T.solto(c,30,8,.85,z=>ls.forEach((t,i)=>{ const yy=y0+i*lh; por(z,f,s,t,m,yy,{ax:0,e:X.TEMA[q].e*.4,fill:q===3?T.vertical(z,yy,a,X.METAL):q===6?T.vertical(z,yy,a,X.DOURADO):'#fbfcfd'}); }),y0-lh,y0+lh*ls.length+20);
    c.save(); c.shadowColor=k; c.shadowBlur=18; c.fillStyle=k; c.fillRect(m,y0-a/2-a*.34,W*.10,Math.max(5,a*.07)); c.restore();
    let x=m; [d.genero,String(d.ano),d.dur].forEach((t,i)=>{ const z=X.selo(c,{q,ac:k,t:t.toUpperCase(),h:sel*(i?.92:1)}); z.desenhar(x,yf); x+=z.w+sel*.26; });
    sin.forEach((t,i)=>{ c.save(); c.shadowColor='rgba(0,0,0,.8)'; c.shadowBlur=10; por(c,fs,P.s,t,m,ys+hs*(i+.5),{ax:0,fill:'#dfe5ea'}); c.restore(); });
    U.zona(m,y0-a,W-2*m,ys+hs*sin.length-y0+a); U.granulado(c,W,H); U.fechar(c,z=>U.espacoCliente(z,F,{...(d.cliente||{}),q,ac:k})); return cv; }
  Banner.filme={desenhar:filme};
})();
