// Modelo "Jogos do dia": só a lista dos jogos, separados por campeonato, sem jogadores.
(() => {
  const U=Banner.util, T=Banner.letra, {L,por,cabe,largura,solto,faixa,pincel,vertical,mistura,firme,OURO,BRANCO}=T;
  const base=f=>Banner.FORMATOS[f], METAL=[[0,'#ffffff'],[.30,'#d9dfe6'],[.49,'#8f99a5'],[.52,'#5f6974'],[.70,'#c3cbd4'],[1,'#f4f7fa']], DOURADO=[[0,'#fff6d2'],[.38,'#ecc766'],[.52,'#b9862a'],[.62,'#d8a843'],[1,'#ffeab0']];
  const FS={ story:{topo:118,tit:104,ini:372,fim:1592,min:88}, feed:{topo:62,tit:80,ini:254,fim:1172,min:78}, quadrado:{topo:46,tit:64,ini:206,fim:928,min:70} }; // min: altura mínima da linha, para a letra não encolher
  const negra=s=>`900 expanded ${s}px Archivo, Arial, sans-serif`, media=s=>`700 ${s}px Archivo, Arial, sans-serif`;
  // letra do título, dos nomes e do apoio, e a cor do horário, em cada estilo
  const ESTILO=[ {t:negra,n:negra,a:media,k:.92}, {t:L.inclinada,n:L.inclinada,a:L.apoioI,k:1.1}, {t:L.inclinada,n:L.inclinada,a:L.apoioI,k:1.1}, {t:L.saira,n:L.saira,a:L.apoio,k:1.1}, {t:L.anton,n:L.anton,a:L.apoio,k:1}, {t:L.anton,n:L.anton,a:L.apoio,k:1}, {t:L.larga,n:L.larga,a:L.fina,k:.86} ];
  const CAB=.86, VAO=.34; // altura do nome do campeonato e do espaço depois dele, em linhas

  // Divide em imagens: nunca encolhe a letra, e o campeonato que continua repete o nome
  function paginas(grupos,formato){
    const P=FS[formato], cap=(P.fim-P.ini)/P.min;
    const dividir=alvo=>{ const ps=[]; let p=[], u=0; for(const g of grupos){ let i=0; while(i<g.itens.length){ const falta=g.itens.length-i; let cabem=Math.floor(alvo-u-CAB-VAO+.001);
        if(cabem<Math.min(2,falta)&&p.length){ ps.push(p); p=[]; u=0; continue; }
        cabem=Math.max(1,cabem); if(falta-cabem===1&&cabem>2) cabem--; // não deixa um jogo sozinho na imagem seguinte
        const it=g.itens.slice(i,i+cabem); p.push({...g,itens:it}); u+=CAB+VAO+it.length; i+=it.length; } } if(p.length) ps.push(p); return ps; };
    let bom=dividir(cap); if(bom.length>1) for(let a=cap-.5;a>4;a-=.5){ const x=dividir(a); if(x.length>bom.length) break; bom=x; } // mesma quantidade de imagens, com os jogos bem repartidos
    return bom; }

  // Cor de apoio: dourado, ou a cor que a pessoa escolheu. A letra por cima fica escura ou clara conforme a cor
  let AC=OURO, SOBRE='#0b0d11', VIVO=false;
  // com a logo no topo, o título encosta à esquerda e a logo fica à direita, na mesma altura
  function titulo(ctx,W,y,s,q,e,esq){ const t='JOGOS DO DIA', cheio=q===2||q===5, c=cabe(ctx,e.t,[t],W*(esq?cheio?.40:.455:.86),s), a=T.altura(ctx,e.t)*c, w=largura(ctx,e.t,cheio?c*.86:c,t)+(q===2?s*1.1:q===5?s*1.4:0), cx=esq?W*.085+w/2:W/2; U.zona(cx-w/2,y-s*.6,w,s*1.2);
    if(q===2){ faixa(ctx,cx-w/2,cx+w/2,y,s*1.22,s*.2,AC); por(ctx,e.t,c*.86,t,cx,y,{fill:SOBRE}); return cx; }
    if(q===5){ const cv=U.tela(W,s*2.4), x=U.ctxDe(cv); pincel(x,cx-w/2,cx+w/2,s*1.2,s*1.5,'#c9141c',29); ctx.drawImage(cv,0,y-s*1.2); por(ctx,e.t,c*.86,t,cx,y); return cx; }
    solto(ctx,26,8,.75,z=>por(z,e.t,c,t,cx,y,{fill:q===3?vertical(z,y,a,METAL):q===6?vertical(z,y,a,DOURADO):BRANCO,e:q===6?.03:0})); return cx; }
  const temLogo=c=>!!c&&(!!c.guia||(!!c.logo&&!(((c.lugar||{}).logo||{}).x!=null)));
  const vagaDaLogo=(W,P)=>({x:W*.915-W*.33,y:P.topo-P.tit*.10,w:W*.33,h:P.tit*2.05});

  // Escudo da mesma cor da faixa sumiria (Tottenham no azul, Liverpool no vermelho): ganha um disco claro ou escuro atrás. O escudo entra como veio.
  const medido=new Map();
  function disco(img,cor){ const chave=cor, m=medido.get(img)||{}; if(m[chave]!==undefined) return m[chave]; let res=null; try{ const n=48, c=U.ctxDe(U.tela(n,n)); U.caber(c,img,n/2,n/2,n,n,false); const d=c.getImageData(0,0,n,n).data, f=U.rgb(cor).map(v=>v*.8+2); let tot=0, igual=0, luz=0;
      for(let i=0;i<d.length;i+=4) if(d[i+3]>150){ tot++; luz+=.3*d[i]+.59*d[i+1]+.11*d[i+2]; if(Math.hypot(d[i]-f[0],d[i+1]-f[1],d[i+2]-f[2])<95) igual++; }
      if(tot&&igual/tot>.40) res=luz/tot>150?'#14171d':'#f4f5f3'; }catch(e){} m[chave]=res; medido.set(img,m); return res; }
  function escudo(ctx,img,cx,cy,z,cor,sombra){ const k=disco(img,cor); if(!k) return U.caber(ctx,img,cx,cy,z,z,sombra); ctx.fillStyle=k; ctx.beginPath(); ctx.arc(cx,cy,z*.54,0,7); ctx.fill(); U.caber(ctx,img,cx,cy,z*.80,z*.80,false); }

  function linha(ctx,W,x0,x1,y,h,j,q,e){ // escudo, nome, horário, nome, escudo
    const m=W/2, bx=W*.085*Math.min(1.25,h/92), r=h*.80, alto=h*.86, inc=q===1||q===2?alto*.16:0, corpo=(a,b)=>{ ctx.beginPath(); ctx.moveTo(a+inc,y-alto/2); ctx.lineTo(b+inc,y-alto/2); ctx.lineTo(b-inc,y+alto/2); ctx.lineTo(a-inc,y+alto/2); ctx.closePath(); };
    const E=U.corDeLuz(j.casa.cor), D=U.corDeLuz(j.fora.cor), g=ctx.createLinearGradient(x0,0,x1,0); g.addColorStop(0,U.cor(E,.80)); g.addColorStop(.34,U.cor(E,.10)); g.addColorStop(.66,U.cor(D,.10)); g.addColorStop(1,U.cor(D,.80));
    corpo(x0,x1); ctx.fillStyle=VIVO?'rgba(8,10,14,.86)':'rgba(8,10,14,.72)'; ctx.fill(); ctx.fillStyle=g; ctx.fill(); if(q===6){ ctx.strokeStyle='rgba(236,199,102,.55)'; ctx.lineWidth=2; ctx.stroke(); }
    const th=cabe(ctx,e.n,[j.hora],bx*1.62,alto*.44); corpo(m-bx,m+bx); ctx.fillStyle=q===3?vertical(ctx,y,alto,METAL):q===6?vertical(ctx,y,alto,DOURADO):q===0?BRANCO:AC; ctx.fill(); por(ctx,e.n,th,j.hora,m,y,{fill:q===0||q===3||q===6?'#0b0d11':SOBRE});
    const n1=j.casa.nome.toUpperCase(), n2=j.fora.nome.toUpperCase(), esc=r*.5+h*.16, folga=h*.16, larg=m-bx-x0-esc-r*.5-folga*2.1;
    [[n1,x0+esc,-1,j.casa],[n2,x1-esc,1,j.fora]].forEach(([n,cx,l,t])=>{ if(t.img) escudo(ctx,t.img,cx,y,r,l<0?E:D,false); const ini=t.img?cx-l*(r*.5+folga):cx-l*0, mx=t.img?larg:larg+r*.5, s0=alto*.40*e.k/T.altura(ctx,e.n)*.9; // o nome fica encostado no horário
      let ls=[n], s=Math.min(s0,cabe(ctx,e.n,ls,mx,1e4)); if(s<s0*.82){ const p=U.quebrar(n); const p2=p.length>1?p:n.includes(' ')?[n.slice(0,n.lastIndexOf(' ')),n.slice(n.lastIndexOf(' ')+1)]:[n]; if(p2.length>1){ ls=p2; s=Math.min(s0*.78,cabe(ctx,e.n,ls,mx,1e4)); } }
      const meio=ini-l*mx/2, lh=T.altura(ctx,e.n)*s*1.28; ls.forEach((t2,i)=>por(ctx,e.n,s,t2,meio,y+(i-(ls.length-1)/2)*lh)); }); }

  // Poucos jogos: cada um vira um cartão alto, com escudo grande e nome embaixo
  function cartao(ctx,W,x0,x1,y,h,j,q,e){ const m=W/2, a=h*.93, bx=W*.115, by=Math.min(a*.44,W*.13), inc=q===1||q===2?a*.07:0, forma=(l,r,t,k)=>{ ctx.beginPath(); ctx.moveTo(l+k,y-t/2); ctx.lineTo(r+k,y-t/2); ctx.lineTo(r-k,y+t/2); ctx.lineTo(l-k,y+t/2); ctx.closePath(); };
    const E=U.corDeLuz(j.casa.cor), D=U.corDeLuz(j.fora.cor), g=ctx.createLinearGradient(x0,0,x1,0); g.addColorStop(0,U.cor(E,.82)); g.addColorStop(.42,U.cor(E,.14)); g.addColorStop(.58,U.cor(D,.14)); g.addColorStop(1,U.cor(D,.82));
    forma(x0+inc,x1-inc,a,inc); ctx.fillStyle=VIVO?'rgba(8,10,14,.86)':'rgba(8,10,14,.70)'; ctx.fill(); ctx.fillStyle=g; ctx.fill(); if(q===6){ ctx.strokeStyle='rgba(236,199,102,.6)'; ctx.lineWidth=3; ctx.stroke(); }
    const nomes=[j.casa,j.fora].map(t=>t.nome.toUpperCase()), mx=(x1-x0)/2-bx-W*.05, s=cabe(ctx,e.n,nomes,mx+bx*.28,a*.15);
    [[j.casa,-1],[j.fora,1]].forEach(([t,l],i)=>{ const cx=m+l*((x1-x0)/4+bx*.22), z=Math.min(a*.56,mx); if(t.img) escudo(ctx,t.img,cx,y-a*.11,z,l<0?E:D); por(ctx,e.n,s,nomes[i],cx,y+a*.36); });
    forma(m-bx,m+bx,by,q===1||q===2?by*.12:0); ctx.fillStyle=q===3?vertical(ctx,y,by,METAL):q===6?vertical(ctx,y,by,DOURADO):q===0?BRANCO:AC; ctx.fill(); por(ctx,e.n,cabe(ctx,e.n,[j.hora],bx*1.6,by*.46),j.hora,m,y,{fill:q===0||q===3||q===6?'#0b0d11':SOBRE}); }

  function cabecalho(ctx,W,x0,x1,y,h,g,q,e){ const t=g.comp.toUpperCase(), lo=g.logo?h*.92:0, vao=lo?h*.26:0, s=cabe(ctx,e.t,[t],W*.60,h*.40), w=largura(ctx,e.t,s,t), x=W/2-(lo+vao+w)/2, k=q===3?'#d9dfe6':AC;
    if(lo) U.caber(ctx,g.logo,x+lo/2,y,lo,lo,false); por(ctx,e.t,s,t,x+lo+vao,y,{ax:0,fill:q===6?vertical(ctx,y,s,DOURADO):BRANCO});
    const b=(lo+vao+w)/2+h*.35, f=Math.max(3,h*.045); [[x0,W/2-b],[W/2+b,x1]].forEach(([a,c],i)=>{ if(c-a<20) return; const gr=ctx.createLinearGradient(a,0,c,0); gr.addColorStop(i?0:1,k); gr.addColorStop(i?1:0,U.cor('#ffffff',.12)); ctx.fillStyle=gr; ctx.fillRect(a,y-f/2,c-a,f); }); }

  // d: { grupos:[{comp,logo,itens:[{casa,fora,hora}]}], data, cor, estadio, fundo, efeito, nomes, cliente }
  function desenhar(cv,d,formato,pag=0){
    const F0=base(formato), F=U.folga(F0,d.cliente), P=U.folga(FS[formato],d.cliente,F0.h), X=Banner.texto, W=F.w, H=F.h, q=d.nomes||0, e=ESTILO[q], ps=paginas(d.grupos,formato), p=ps[Math.min(pag,ps.length-1)]||[]; cv.width=W; cv.height=H; AC=d.acento?(d.colorido?U.misturar(Banner.acesa(d.acento),'#ffffff',.72):Banner.acesa(d.acento)):OURO; VIVO=!!d.colorido; SOBRE=d.acento?Banner.sobre(AC):'#0b0d11'; const ctx=U.ctxDe(cv); U.comecar(); U.halo(); const esq=temLogo(d.cliente);
    const f={...d,casa:{cor:d.cor},fora:{cor:d.cor2||d.cor}}; U.fundo(ctx,F,f); Banner.aplicarEfeito(ctx,F,f);
    U.chao(ctx,F,f,0,d.colorido?[[0,.14],[.25,.20],[.75,.34],[1,.80]]:[[0,.38],[.25,.50],[.75,.62],[1,.94]]);
    if(Banner.energia) Banner.energia.atras(ctx,F,f,{lista:true});
    const tx=titulo(ctx,W,P.topo+P.tit*.5,P.tit,q,e,esq), dt=d.data.toUpperCase(); X.fila(ctx,[{ic:'data',t:dt}],tx,P.topo+P.tit*1.50,W*(esq?.54:.7),P.tit*.56,{q,ac:AC}); U.zona(tx-W*.22,P.topo+P.tit*1.25,W*.44,P.tit*.5);
    const n=p.reduce((s,x)=>s+x.itens.length,0), ch=P.min*CAB*1.08, vao=P.min*VAO, livre=P.fim-P.ini-p.length*ch-(p.length-1)*vao, h=Math.min(livre/n,P.min*([0,4.6,3.6,2.5][n]||1.62)), alto=n*h+p.length*ch+(p.length-1)*vao, x0=W*.055, x1=W-x0; let y=P.ini+(P.fim-P.ini-alto)*.40;
    if(p.length) U.zona(x0,y,x1-x0,alto);
    for(const gr of p){ cabecalho(ctx,W,x0,x1,y+ch*.46,ch,gr,q,e); y+=ch; for(const j of gr.itens){ (h>P.min*1.9?cartao:linha)(ctx,W,x0,x1,y+h/2,h,j,q,e); y+=h; } y+=vao; }
    X.apoio(ctx,[{ic:'hora',t:'HORÁRIO DE BRASÍLIA'},{t:ps.length>1?`${pag+1}/${ps.length}`:''}],W/2,(P.fim+F.cliente.y-F.cliente.h*.60)/2,W*.5,P.tit*.185,{q,ac:AC});
    U.granulado(ctx,W,H); U.patrocinadores(ctx,W,H,d.cliente,AC); const ac=AC;
    U.fechar(ctx,z=>{ const c={...(d.cliente||{}),q,ac}, v=vagaDaLogo(W,P), L=c.lugar||{}; if(c.telefone&&!(L.telefone&&L.telefone.x!=null)) U.zona(W*.2,F.cliente.y-F.cliente.h*.5,W*.6,F.cliente.h); if(temLogo(c)) U.zona(v.x,v.y,v.w,v.h);
      const f=U.marcaSolta(z,F,c), tel=f.tel||(c.guia&&!f.semTel?'(00) 00000-0000':'');
      if(f.logo){ const b=U.medidaDe(f.logo), k=Math.min(v.w/b.w,v.h/b.h)*Math.min(1.12,(L.logo||{}).k||1), w=b.w*k, h=b.h*k; U.porLogo(z,f.logo,{x:v.x+v.w-w,y:v.y+v.h/2-h/2,w,h}); }
      else if(c.guia&&!f.semLogo){ z.save(); z.strokeStyle='rgba(255,255,255,.55)'; z.lineWidth=3; z.setLineDash([12,9]); z.strokeRect(v.x,v.y,v.w,v.h); z.restore(); por(z,e.a,v.h*.24,'SUA LOGO',v.x+v.w/2,v.y+v.h/2,{fill:'rgba(255,255,255,.75)'}); }
      if(tel){ const kt=Math.min(1.4,(L.telefone||{}).k||1), s=U.seloTel(z,F,c,tel,kt,W*.9); U.porTelefone(z,F,c,tel,W/2-s.w/2,F.cliente.y,kt,s.w+.5,false); } }); return cv; }
  Banner.lista={ desenhar, paginas };
})();
