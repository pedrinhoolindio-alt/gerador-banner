// Modelo "Duelo de escudos": sem jogador. Painéis de luz, escudos grandes, VS partido e nomes na vertical. Arte própria, desenhada no código.
(() => {
  const U=Banner.util, T=Banner.letra, X=Banner.texto, N=Banner.energia, {tela,ctxDe,cor}=U, {por,cabe,largura,altura}=T;
  // base usada só para pintar o fundo (cabeca e some guiam a luz)
  const FS={ story:{comp:{y:86,h:250},pan:[396,1376],esc:{y:872,d:330},vs:236,tira:98,barra:[1376,116],local:1514,cliente:{y:1738,h:132,s:52}}, feed:{comp:{y:36,h:166},pan:[222,1000],esc:{y:590,d:300},vs:214,tira:86,barra:[1000,88],local:1098,cliente:{y:1240,h:92,s:42}}, quadrado:{comp:{y:24,h:124},pan:[164,776],esc:{y:452,d:272},vs:186,tira:76,barra:[776,74],local:858,cliente:{y:978,h:74,s:35}} };
  const base=f=>({...Banner.FORMATOS[f],...FS[f]});

  function iniciais(c,nome,x,y,d,k,f){ const t=(nome||'').replace(/[^\p{L} ]/gu,'').trim().split(/\s+/).filter((p,i,l)=>l.length<2||!/^(d[aeo]s?|e|the|of)$/i.test(p)), s=(t.length>1?t.slice(0,3).map(p=>p[0]).join(''):t[0].slice(0,3)).toUpperCase(); c.save(); c.beginPath(); c.arc(x,y,d*.46,0,7); c.fillStyle='rgba(8,10,13,.78)'; c.fill(); c.shadowColor=k; c.shadowBlur=26; c.strokeStyle=N.claro(k,.4); c.lineWidth=d*.022; c.stroke(); c.restore(); por(c,f,cabe(c,f,[s],d*.60,d*.30),s,x,y); }
  function escudo(c,l,x,y,d,k,f){ c.save(); c.globalCompositeOperation='lighter'; const g=c.createRadialGradient(x,y,d*.2,x,y,d*.95); g.addColorStop(0,cor(k,.55)); g.addColorStop(.55,cor(k,.18)); g.addColorStop(1,cor(k,0)); c.fillStyle=g; c.fillRect(x-d,y-d,d*2,d*2); c.restore();
    if(!l.escudo) return iniciais(c,l.nome,x,y,d,k,f); c.save(); c.shadowColor='rgba(0,0,0,.85)'; c.shadowBlur=d*.14; c.shadowOffsetY=d*.05; U.caber(c,l.escudo,x,y,d*.95,d*.95,false); c.restore(); U.comFio(c,l.escudo,x,y,d,d,Math.max(2.5,d*.012)); }

  // Nome na vertical, de baixo para cima. cheio: letra pintada; senão, só o contorno aceso
  function vertical(c,t,x,yc,alt,larg,k,f,cheio){ const e0=.02; let s=cabe(c,f,[t],alt,larg*.86,e0), e=e0; const w0=largura(c,f,s,t,e0), n=[...t].length; if(n>1&&w0<alt*.86) e=Math.min(.13,e0+(alt*.86-w0)/(n-1)/s); const a=altura(c,f)*s; c.save(); c.translate(x,yc); c.rotate(-Math.PI/2);
    if(cheio){ c.shadowColor=cor(k,.75); c.shadowBlur=larg*.30; const g=c.createLinearGradient(-alt/2,0,alt/2,0); g.addColorStop(0,N.claro(k,.10)); g.addColorStop(.5,N.claro(k,.42)); g.addColorStop(1,N.claro(k,.10)); por(c,f,s,t,0,0,{fill:g,e}); }
    else { const w=largura(c,f,s,t,e)+larg, W=Math.ceil(w), H=Math.ceil(larg*2), m=ctxDe(tela(W,H)), esp=Math.max(2.4,s*.030); por(m,f,s,t,W/2,H/2,{fill:'rgba(0,0,0,0)',traco:esp*2,corTraco:'#fff',e}); m.globalCompositeOperation='destination-out'; por(m,f,s,t,W/2,H/2,{fill:'#000',e}); m.globalCompositeOperation='source-in'; m.fillStyle=N.claro(k,.55); m.fillRect(0,0,W,H); c.shadowColor=k; c.shadowBlur=larg*.22; c.drawImage(m.canvas,-W/2,-H/2); }
    c.restore(); return a; }

  function duelo(cv,d,formato){
    const F=U.folga(base(formato),d.cliente), W=F.w, H=F.h, q=d.nomes||0, f=X.TEMA[q].t, [y0,y1]=F.pan, ym=(y0+y1)/2, [E,D]=N.duas(d), ac=T.OURO; cv.width=W; cv.height=H; const ctx=ctxDe(cv); U.comecar();
    const tira=F.tira, m=W*.050, ch=W*.055, pe=N.painelE({x0:m,xi:W*.432,y0,y1,ch}), pd=N.girar(pe,W/2,ym), Fb={...F,cabeca:{topo:y0*.9,alt:(y1-y0)*.36},some:[y1,y1+H*.1],xE:W*.28,xD:W*.72};
    // fundo: a mesma arena, mais escura
    // a base mostra a arena com a luz dos dois times
    const x=d.fundo?Banner.fundoExtra(d.fundo):null, cena=N.guardar(`d${U.temCor(d)?'c'+(d.luzTimes??.35):''}${W}${H}${y0|0}${y1|0}${E}${D}${d.fundo||0}${x&&x.img?1:0}${!!d.colorido}`,()=>N.novo(F,ctx=>{ const emCor=U.temCor(d), cena0=emCor?N.novo(F,z=>U.fundo(z,Fb,d)):null, cinza=emCor?null:N.cinza(Fb,d), pE=cena0||N.pintar(cinza,E,1.3), pD=cena0||N.pintar(cinza,D,1.3);
    ctx.fillStyle='#030406'; ctx.fillRect(0,0,W,H); ctx.save(); ctx.globalAlpha=d.colorido?.85:emCor?.72:.46; N.metade(ctx,pE,F,-1,ym); N.metade(ctx,pD,F,1,ym); ctx.restore(); const v=ctx.createLinearGradient(0,0,0,H); v.addColorStop(0,'rgba(3,4,6,.62)'); v.addColorStop(.20,'rgba(3,4,6,.10)'); v.addColorStop(.70,'rgba(3,4,6,.15)'); v.addColorStop(1,`rgba(3,4,6,${d.colorido?.34:.28})`); ctx.fillStyle=v; ctx.fillRect(0,0,W,H);
    N.refletor(ctx,W*.055,y0-H*.050,1,E,W*.058); N.refletor(ctx,W*.945,y0-H*.050,-1,D,W*.058);
    // painéis
    [[pe,pE,E,-1],[pd,pD,D,1]].forEach(([p,img,k,l])=>{ ctx.save(); ctx.shadowColor='rgba(0,0,0,.9)'; ctx.shadowBlur=50; ctx.fillStyle='#050608'; N.traca(ctx,p); ctx.fill(); ctx.restore(); ctx.save(); N.traca(ctx,p); ctx.clip(); ctx.globalAlpha=.94; ctx.drawImage(img,0,0); ctx.globalAlpha=1;
      let g=ctx.createLinearGradient(0,y0,0,y1); g.addColorStop(0,'rgba(3,4,6,.42)'); g.addColorStop(.3,'rgba(3,4,6,0)'); g.addColorStop(.62,'rgba(3,4,6,.18)'); g.addColorStop(1,'rgba(3,4,6,.80)'); ctx.fillStyle=g; ctx.fillRect(0,y0,W,y1-y0);
      const xb=l<0?m+tira:W-m-tira; ctx.fillStyle='rgba(4,5,8,.86)'; ctx.fillRect(l<0?m:xb,y0,tira,y1-y0); g=ctx.createLinearGradient(0,y0,0,y1); g.addColorStop(0,cor(k,.15)); g.addColorStop(.5,cor(N.claro(k,.4),.95)); g.addColorStop(1,cor(k,.15)); ctx.fillStyle=g; ctx.fillRect(xb-1.5,y0,3,y1-y0); ctx.restore();
      N.borda(ctx,p,k,{e:3.8,quentes:[[p[0][0],p[0][1],1.05],[p[2][0],p[2][1],.95],[p[3][0],p[3][1],.7]]}); });
    N.riscos(ctx,m+tira+W*.030,y1-W*.125,W*.040,E); N.riscos(ctx,W-m-tira-W*.098,y0+W*.034,W*.040,D);
    { const z=N.novo(F,q=>{ q.drawImage(ctx.canvas,0,0); q.globalCompositeOperation='destination-in'; const m=q.createLinearGradient(0,y1-H*.02,0,y1+H*.10); m.addColorStop(0,'rgba(0,0,0,0)'); m.addColorStop(1,'#000'); q.fillStyle=m; q.fillRect(0,0,W,H); }); ctx.save(); ctx.globalCompositeOperation='lighter'; if(!d.colorido){ ctx.globalAlpha=.75; ctx.drawImage(z,0,0); ctx.globalAlpha=1; } ctx.globalCompositeOperation='screen'; [[0,E],[W,D]].forEach(([X,k])=>{ ctx.save(); ctx.translate(X,(y1+H)/2+H*.03); ctx.scale(W*.72,(H-y1)*.85); const r=ctx.createRadialGradient(0,0,0,0,0,1); r.addColorStop(0,cor(k,.55)); r.addColorStop(.45,cor(k,.22)); r.addColorStop(1,cor(k,0)); ctx.fillStyle=r; ctx.fillRect(-1,-1,2,2); ctx.restore(); }); ctx.restore(); }
    N.chao(ctx,W,y1+F.barra[1]*.5,H*.11,E,D); N.particulas(ctx,W,H,E,D,y0*.5,y1+H*.08);
    N.corte(ctx,{x:W/2,y0:y0-H*.012,y1:y1+H*.004,E,D,g:formato==='story'?1.05:.88}); }));
    ctx.drawImage(cena,0,0); const altN=(y1-y0)*.90;
    // nomes na vertical
    vertical(ctx,(d.casa.nome||'').toUpperCase(),m+tira/2,ym+ch*.25,altN,tira,E,f,true); vertical(ctx,(d.fora.nome||'').toUpperCase(),W-m-tira/2,ym-ch*.25,altN,tira,D,f,false);
    // corte, escudos e VS
    const xe=(m+tira+W/2-F.vs*.37)/2, dE=Math.min(F.esc.d,(W/2-F.vs*.37-m-tira)*.97), ye=F.esc.y; escudo(ctx,d.casa,xe,ye,dE,E,f); escudo(ctx,d.fora,W-xe,ye,dE,D,f); N.vs(ctx,W/2,ye,F.vs*.66,E,D,f);
    Banner.aplicarEfeito(ctx,Fb,{...d,casa:{...d.casa,foto:null},fora:{...d.fora,foto:null},efeito:(Banner.EFEITOS[d.efeito||0]||{}).energia?0:d.efeito});
    // campeonato em cima
    const cp=F.comp, c0=cp.y+cp.h/2; if(d.compLogo&&d.comp){ const lh=cp.h*.56; U.caber(ctx,d.compLogo,W/2,cp.y+lh/2,W*.30,lh); X.campeonato(ctx,d.comp,W/2,cp.y+cp.h*.82,W*.74,cp.h*.42,{q,ac:N.claro(E,.3),tracos:false}); } else if(d.compLogo) U.caber(ctx,d.compLogo,W/2,c0,W*.40,cp.h); else X.campeonato(ctx,d.comp,W/2,c0,W*.86,cp.h*.92,{q,ac});
    // barra com data, estádio e horário
    const {dia,hora}=X.partes(d.quando), [yb,hb]=F.barra; X.fila(ctx,[{ic:'data',t:dia},{ic:'hora',t:hora}],W/2,yb,W*.86,hb*.86,{q,ac,base:true});
    U.sombraDoTexto(ctx,W,F.local-hb*.42,F.local+hb*.42,.50); X.apoio(ctx,X.locais(d),W/2,F.local,W*.88,hb*.29,{q,ac});
    U.zona(W*.12,cp.y,W*.76,cp.h); U.zona(m,y0,W-2*m,y1-y0); U.zona(W*.10,yb-hb*.6,W*.8,F.local+hb*.5-yb+hb*.6);
    U.granulado(ctx,W,H); U.patrocinadores(ctx,W,H,d.cliente,ac); U.fechar(ctx,x=>U.espacoCliente(x,F,{...(d.cliente||{}),q,ac})); return cv; }
  Banner.MODELOS.push({ id:'duelo', nome:'Duelo de escudos', precisa:{}, desenhar:duelo });
})();
