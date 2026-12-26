// Modelo "Clássico": fumaça nas cores dos dois times, faíscas e placa VS. Arte própria, desenhada no código.
(() => {
  const U=Banner.util, {tela,ctxDe,cor,corDeLuz}=U;
  const FS={
    story:{ w:1080,h:1920, comp:{y:104,h:200}, cabeca:{topo:318,alt:352}, xE:300,xD:792, some:[1080,1290], placa:{y:1290,h:150,x:40,esc:236}, data:{y:1446,s:70}, canais:{y:1552,s:36}, cliente:{y:1728,h:132,s:52}, teto:.42, arq:[1000,560] },
    feed:{ w:1080,h:1350, comp:{y:36,h:130}, cabeca:{topo:150,alt:272}, xE:300,xD:790, some:[760,935], placa:{y:926,h:122,x:40,esc:186}, data:{y:1054,s:56}, canais:{y:1134,s:29}, cliente:{y:1250,h:92,s:42}, teto:.42, arq:[700,440] },
    quadrado:{ w:1080,h:1080, comp:{y:24,h:104}, cabeca:{topo:98,alt:228}, xE:288,xD:802, some:[590,745], placa:{y:738,h:100,x:40,esc:152}, data:{y:842,s:46}, canais:{y:908,s:24}, cliente:{y:1000,h:74,s:35}, teto:.42, arq:[540,360] } };

  const {fumaca,faiscas}=Banner.pecas;

  // ---------- placa VS ----------
  function placa(ctx,F,d){
    const {y,h,x,esc}=F.placa,W=F.w,m=W/2,inc=h*.34,meio=h*.62, lado=(s,c,nome,brasao)=>{ // s=-1 esquerda, 1 direita
      const X=v=>m+s*v, p=[[meio+inc*.5,-h/2],[W/2-x,-h/2],[W/2-x-inc,h/2],[meio-inc*.5,h/2]], esc_=U.rgb(c), g=ctx.createLinearGradient(X(W/2-x),0,X(0),0);
      ctx.save(); ctx.beginPath(); p.forEach(([a,b])=>ctx.lineTo(X(a),y+b)); ctx.closePath(); ctx.shadowColor='rgba(0,0,0,.7)'; ctx.shadowBlur=34; ctx.fillStyle='#0b0d10'; ctx.fill(); ctx.shadowBlur=0; ctx.clip();
      g.addColorStop(0,cor(c,.95)); g.addColorStop(1,`rgb(${esc_.map(v=>Math.round(v*.38)).join(',')})`); ctx.fillStyle=g; ctx.fillRect(0,y-h/2,W,h); const b=ctx.createLinearGradient(0,y-h/2,0,y+h/2); b.addColorStop(0,'rgba(255,255,255,.24)'); b.addColorStop(.48,'rgba(255,255,255,.03)'); b.addColorStop(.5,'rgba(0,0,0,.16)'); b.addColorStop(1,'rgba(0,0,0,.34)'); ctx.fillStyle=b; ctx.fillRect(0,y-h/2,W,h); ctx.restore();
      ctx.save(); ctx.strokeStyle='rgba(255,255,255,.82)'; ctx.lineWidth=4; ctx.lineJoin='round'; ctx.beginPath(); p.forEach(([a,b])=>ctx.lineTo(X(a),y+b)); ctx.closePath(); ctx.stroke(); ctx.restore();
      const fimNome=W/2-x-inc*.9, ini=meio+inc*.42;
      ctx.save(); ctx.shadowColor='rgba(0,0,0,.55)'; ctx.shadowBlur=10; const l=U.quebrar(nome.toUpperCase()), larg=Math.max(80,fimNome-ini), s0=l.length>1?h*.34:h*.50; let sz=s0; for(;sz>16;sz--){ U.fonte(ctx,900,sz); if(Math.max(...l.map(t=>U.larguraTexto(ctx,t,-sz*.03)))<=larg) break; }
      l.forEach((t,i)=>U.linha(ctx,t,X((ini+fimNome)/2),y+(i-(l.length-1)/2)*sz*1.02,{peso:900,s:sz,esp:-.03,max:larg+4})); ctx.restore();
      if(brasao) U.brasao(ctx,d,brasao,X(W/2-x-esc*.47),y-h/2-esc*.40,esc,esc); };
    lado(-1,corDaPlaca(d.casa.cor),d.casa.nome||'',d.casa.escudo); lado(1,corDaPlaca(d.fora.cor),d.fora.nome||'',d.fora.escudo);
    ctx.save(); ctx.shadowColor='rgba(0,0,0,.8)'; ctx.shadowBlur=26; const s=h*.86; U.fonte(ctx,900,s); const g=ctx.createLinearGradient(0,y-s*.36,0,y+s*.36); g.addColorStop(0,'#fff3c4'); g.addColorStop(.5,'#f4c33d'); g.addColorStop(.52,'#d99a12'); g.addColorStop(1,'#ffe08a'); U.linha(ctx,'VS',m,y,{peso:900,s,esp:-.07,max:h*1.15,fill:g}); ctx.restore();
  }
  const corDaPlaca=c=>Math.max(...U.rgb(c))<60?'#3a3f47':c;
  function dataHora(ctx,F,d){ // "DOM 24.JAN 16H" vira dia e horário separados
    const {y,s}=F.data, p=(d.quando||'').trim().split(/\s+/), hora=p.length>1?p.pop():'', dia=p.join(' '); if(!hora){ U.linha(ctx,dia,F.w/2,y,{peso:800,s,esp:-.01,max:F.w*.86}); return; }
    let z=s; for(;;z--){ U.fonte(ctx,800,z); if(U.larguraTexto(ctx,dia,0)+U.larguraTexto(ctx,hora,0)+z*1.3<=F.w*.86||z<20) break; } const a=U.larguraTexto(ctx,dia,0),b=U.larguraTexto(ctx,hora,0),v=z*1.3,x=F.w/2-(a+b+v)/2;
    ctx.fillStyle='#f5f5f2'; ctx.textAlign='left'; ctx.textBaseline='alphabetic'; U.escrever(ctx,dia,x,y+z*.343,0); ctx.fillStyle='#f4c33d'; ctx.fillRect(x+a+v/2-2.5,y-z*.42,5,z*.84); ctx.fillStyle='#f5f5f2'; U.escrever(ctx,hora,x+a+v,y+z*.343,0); }

  function classico(cv,d,formato){
    const F=FS[formato],W=F.w,H=F.h,E=corDeLuz(d.casa.cor),D=corDeLuz(d.fora.cor); cv.width=W; cv.height=H; const ctx=ctxDe(cv); U.comecar(); U.rostos(F,d); U.zona(W*.36,F.comp.y,W*.28,F.comp.h);
    U.fundo(ctx,F,d); ctx.globalCompositeOperation='screen'; for(let i=0;i<9;i++){ const t=i/8*2-1; U.brilho(ctx,W/2+t*W*.54,F.cabeca.topo*(.42+.34*t*t)+F.cabeca.alt*.2,W*.085,'#fff4dc',.55,W,H); }
    ctx.globalAlpha=.85; ctx.drawImage(fumaca(W,H,E,D,false),0,0); ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
    faiscas(ctx,W,H,E,D,F.cabeca.topo*.5,F.some[1]); // atrás dos jogadores: nenhuma faísca passa no rosto
    U.jogador(ctx,F,d.casa,'E'); U.jogador(ctx,F,d.fora,'D');
    Banner.aplicarEfeito(ctx,F,d); U.chao(ctx,F,d,F.some[0]-F.cabeca.alt*.2,d.colorido?[[0,0],[.30,.50],[.62,.76],[1,.86]]:[[0,0],[.30,.62],[.62,.86],[1,.97]]);
    ctx.globalCompositeOperation='screen'; ctx.globalAlpha=.62; ctx.drawImage(fumaca(W,H,E,D,true),0,0); ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
    faiscas(ctx,W,H,E,D,F.cabeca.topo+F.cabeca.alt*1.5,F.data.y);
    if(d.compLogo) U.caber(ctx,d.compLogo,W/2,F.comp.y+F.comp.h/2,W*.24,F.comp.h); else if(d.comp){ const p=U.quebrar(d.comp.toUpperCase()),s=Math.round(F.comp.h*.25); p.forEach((t,i)=>U.linha(ctx,t,W/2,F.comp.y+F.comp.h*.45+(i-(p.length-1)/2)*s*1.05,{peso:800,s,esp:-.02,max:W*.5})); }
    if(d.nomes>0){ const {y,h,x,esc}=F.placa, y0=y-h*.66; [['casa',-1],['fora',1]].forEach(([k,s])=>{ if(d[k].escudo) U.brasao(ctx,d,d[k].escudo,W/2+s*(W/2-x-esc*.47),y0-esc*.56,esc,esc); }); Banner.nomes(ctx,F,d,y0,F.cliente.y-F.cliente.h*.80); }
    else { placa(ctx,F,d); dataHora(ctx,F,d); const c=(d.canais||[]).filter(Boolean); if(c.length) U.linhaCanais(ctx,c,F); }
    const v=ctx.createRadialGradient(W/2,H*.46,Math.min(W,H)*.5,W/2,H*.5,Math.max(W,H)*.74); v.addColorStop(0,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(0,0,0,.45)'); ctx.fillStyle=v; ctx.fillRect(0,0,W,H);
    const pl=F.placa, yb=d.nomes>0?pl.y-pl.h*.66-pl.esc*.56:pl.y-pl.h/2-pl.esc*.40; [-1,1].forEach(s=>U.zona(W/2+s*(W/2-pl.x-pl.esc*.47)-pl.esc*.52,yb-pl.esc*.52,pl.esc*1.04,pl.esc*1.04)); const yt=d.nomes>0?pl.y-pl.h*.66:pl.y-pl.h*.55; U.zona(W*.03,yt,W*.94,F.cliente.y-F.cliente.h*.75-yt);
    U.granulado(ctx,W,H); U.espacoCliente(ctx,F,d.cliente||{}); return cv;
  }
  Banner.MODELOS.push({ id:'classico', nome:'Clássico', precisa:{rosto:1}, desenhar:classico });
})();
