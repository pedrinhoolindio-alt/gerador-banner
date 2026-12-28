// Desenha o banner "confronto" em camadas, sempre com o mesmo layout.
// Nada aqui é gerado por IA: fotos, escudos e textos entram como são.
const Banner = (() => {
  const FORMATOS = {
    story: { w:1080, h:1920, nome:'Story',
      comp:{y:108,h:215}, cabeca:{topo:312,alt:384}, xE:312, xD:782, some:[1000,1240],
      escudo:{y:1042,h:404,dx:216}, data:{y:1300,s:47}, nome1:1392, nomeS:100, entre:90,
      canais:{y:1580,s:36}, cliente:{y:1738,h:132,s:52}, teto:0.40, arq:[1030,520] },
    feed: { w:1080, h:1350, nome:'Feed',
      comp:{y:40,h:140}, cabeca:{topo:138,alt:282}, xE:308, xD:782, some:[690,905],
      escudo:{y:745,h:304,dx:172}, data:{y:938,s:38}, nome1:1012, nomeS:82, entre:74,
      canais:{y:1160,s:29}, cliente:{y:1263,h:92,s:42}, teto:0.42, arq:[700,440] },
    quadrado: { w:1080, h:1080, nome:'Quadrado',
      comp:{y:26,h:112}, cabeca:{topo:88,alt:240}, xE:292, xD:798, some:[540,742],
      escudo:{y:588,h:232,dx:146}, data:{y:738,s:32}, nome1:799, nomeS:67, entre:60,
      canais:{y:919,s:24}, cliente:{y:1002,h:74,s:35}, teto:0.42, arq:[540,360] },
  };
  // tela larga, 16 por 9: só para os monitores da cena de Minha marca, por isso não entra na lista de formatos para baixar
  Object.defineProperty(FORMATOS,'monitor',{value:{ w:1600, h:900, nome:'Monitor',
      comp:{y:22,h:100}, cabeca:{topo:78,alt:226}, xE:420, xD:1180, some:[560,745],
      escudo:{y:500,h:230,dx:200}, data:{y:640,s:30}, nome1:690, nomeS:66, entre:58,
      canais:{y:790,s:24}, cliente:{y:838,h:66,s:33}, teto:0.42, arq:[480,300] }});
  // capa da fila e primeira prévia: o mesmo desenho em 2/3 do tamanho, que é o tamanho em que ela aparece. ESCALA encolhe junto as medidas fixas (sombras e desfoques)
  const reduzido=(o,k)=>Array.isArray(o)?o.map(v=>reduzido(v,k)):o&&typeof o==='object'?Object.fromEntries(Object.entries(o).map(([n,v])=>[n,/^(xE|xD|l)$/.test(n)&&Math.abs(v)<1?v:reduzido(v,k)])):typeof o==='number'?o*k:o;
  for(const f of ['feed','story','quadrado']) Object.defineProperty(FORMATOS,'capa-'+f,{value:{...reduzido(FORMATOS[f],2/3),teto:FORMATOS[f].teto}}); let ESCALA=1; const escala=k=>{ ESCALA=k; };
  const FONTE = 'Archivo, "Archivo Black", Arial, sans-serif';

  const tela = (w,h) => { const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w)); c.height=Math.max(1,Math.round(h)); return c; };
  const ctxDe = c => { const x=c.getContext('2d',{willReadFrequently:true}); x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high'; return x; };
  // Luz ou sombra bem macia: o borrão é feito numa tela reduzida e volta ao tamanho cheio. Ali só há tom suave, então o resultado é o mesmo por uma fração do trabalho.
  // f desenha a forma; só a luz dela aparece (longe: a forma fica fora da tela, o que também funciona no iPhone, que não tem ctx.filter)
  const LONGE=9000;
  function macio(ctx,b,k,f,dx=0,dy=0){ const W=ctx.canvas.width, H=ctx.canvas.height, e=Math.max(1,Math.min(8,Math.floor(b/9))), m=ctx.getTransform(), v=tela(W/e,H/e), x=ctxDe(v), ex=v.width/W, ey=v.height/H;
    x.setTransform(m.a*ex,m.b*ey,m.c*ex,m.d*ey,m.e*ex-LONGE,m.f*ey); x.fillStyle=ctx.fillStyle; x.strokeStyle=ctx.strokeStyle; x.lineWidth=ctx.lineWidth; x.lineJoin=ctx.lineJoin; x.lineCap=ctx.lineCap; x.font=ctx.font; x.textAlign=ctx.textAlign; x.textBaseline=ctx.textBaseline;
    x.shadowColor=k; x.shadowBlur=b*ex; x.shadowOffsetX=LONGE+dx*ex; x.shadowOffsetY=dy*ey; f(x); ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.shadowColor='rgba(0,0,0,0)'; ctx.drawImage(v,0,0,W,H); ctx.restore(); }
  // a forma com a sombra dela atrás
  function comSombra(ctx,b,k,f,dx=0,dy=0){ if(b>=20){ macio(ctx,b,k,f,dx,dy); return f(ctx); } ctx.save(); ctx.shadowColor=k; ctx.shadowBlur=b; ctx.shadowOffsetX=dx; ctx.shadowOffsetY=dy; f(ctx); ctx.restore(); }
  const larg = i => i.naturalWidth||i.width, alt = i => i.naturalHeight||i.height;
  const rgb = hex => { const n=parseInt((hex||'#888888').replace('#',''),16); return [n>>16&255,n>>8&255,n&255]; };
  const cor = (hex,a) => `rgba(${rgb(hex).join(',')},${a})`;

  // Clareia cores muito escuras só para a luz do fundo aparecer (preto vira cinza)
  function corDeLuz(hex){
    let [r,g,b]=rgb(hex); const m=Math.max(r,g,b);
    if(m<40) return '#7d828c';
    if(m<130){ const k=130/m; r*=k; g*=k; b*=k; }
    return '#'+[r,g,b].map(v=>Math.min(255,Math.round(v)).toString(16).padStart(2,'0')).join('');
  }

  // ---------- texto com espaçamento controlado ----------
  const fonte = (c,peso,s) => { c.font=`${peso} expanded ${s}px ${FONTE}`; };
  function larguraTexto(c,t,esp){ return c.measureText(t).width + esp*Math.max(0,[...t].length-1); }
  function escrever(c,t,x,y,esp){
    let ant=''; [...t].forEach((ch,i)=>{ c.fillText(ch, x+c.measureText(ant+ch).width-c.measureText(ch).width+esp*i, y); ant+=ch; });
  }
  function linha(c,t,cx,y,{peso,s,esp=0,max=960,fill='#f3f3f1',minimo=14}){
    let e; for(;;){ fonte(c,peso,s); e=s*esp; if(larguraTexto(c,t,e)<=max||s<=minimo) break; s-=1; }
    c.fillStyle=fill; c.textAlign='left'; c.textBaseline='alphabetic';
    escrever(c,t,cx-larguraTexto(c,t,e)/2,y+s*0.343,e); return s;
  }

  // ---------- jogador ----------
  // Acha a cabeça pelo contorno do recorte, para os dois ficarem do mesmo tamanho.
  function medir(img){
    if(img._med) return img._med;
    const k=Math.min(1,320/Math.max(larg(img),alt(img))), w=Math.max(1,Math.round(larg(img)*k)), h=Math.max(1,Math.round(alt(img)*k));
    const c=ctxDe(tela(w,h)); c.drawImage(img,0,0,w,h);
    let d; try{ d=c.getImageData(0,0,w,h).data; }catch(e){ return img._med={topo:0,alt:alt(img)*.36,cx:larg(img)/2,recorte:false}; }
    let vazio=0; for(let i=3;i<d.length;i+=4) if(d[i]<20) vazio++;
    const recorte=vazio/(w*h)>0.04;
    const op=(x,y)=>d[(y*w+x)*4+3]>120;
    let topo=-1; for(let y=0;y<h&&topo<0;y++){ let n=0; for(let x=0;x<w;x++) if(op(x,y)) n++; if(n>=3) topo=y; }
    const larguras=[], centros=[]; let a=0,b=w-1,ombro=h;
    for(let y=Math.max(0,topo);y<h;y++){
      let m=null; const ts=[]; for(let x=0;x<w;x++) if(op(x,y)){ const i=x; while(x<w&&op(x,y)) x++; const u=ts[ts.length-1]; if(u&&i-u[1]<=w*.04) u[1]=x; else ts.push([i,x]); }
      for(const t of ts) if(t[1]>a&&t[0]<=b&&(!m||t[1]-t[0]>m[1]-m[0])) m=t;
      if(!m) break;
      const l=m[1]-m[0], ord=[...larguras].sort((p,q)=>p-q), med=ord[ord.length>>1]||l;
      if(larguras.length>10 && l>med*1.7){ if(y-topo>=l*.62||(w>h*1.2&&med>w*.14&&y-topo>med*.9)){ ombro=y; break; } larguras.length=centros.length=0; } // antes disso é fio de cabelo, não ombro
      larguras.push(l); centros.push((m[0]+m[1])/2); [a,b]=m;
    }
    const usa=larguras.slice(0,Math.max(4,Math.round(larguras.length*.75)));
    const f=ombro<h?Math.round((ombro-topo)*.65):0, queixo=f?[...larguras.slice(Math.max(0,f-3),f+4)].sort((p,q)=>p-q)[3]||0:0; // largura do rosto embaixo
    const lc=Math.min(Math.max(...usa,1),queixo?queixo*1.4:1e9), hc=lc*1.34; // cabelo volumoso não conta como rosto
    const meio=centros.slice(0,Math.round(centros.length*.7)||1).reduce((s,v)=>s+v,0)/(Math.round(centros.length*.7)||1);
    // retrato deitado (lutas e NBA): a largura da testa, acima das orelhas, e a distância até o ombro dizem o tamanho do rosto
    if(recorte&&w>h*1.2&&ombro<h){ const n=ombro-topo, t=larguras.slice(Math.round(n*.16),Math.round(n*.36)).sort((p,q)=>p-q), hr=((t[t.length>>1]||lc)*1.36+n*.80)*.27+h*.28; return img._med={topo:topo/k,alt:Math.max(h*.42,Math.min(h*.64,hr))/k,cx:meio/k,recorte}; }
    const bom=recorte&&ombro<h&&hc>h*.05&&hc<h*.62;
    return img._med={ topo:Math.max(0,topo)/k, alt:(bom?hc:h*.34)/k, cx:(bom?meio:w/2)/k, recorte };
  }

  // rosto = [topo do cabelo, queixo, meio do rosto], em milésimos do tamanho da foto
  const marcarRosto=(i,[t,q,x])=>{ i._med={topo:alt(i)*t/1000,alt:alt(i)*(q-t)/1000,cx:larg(i)*x/1000,recorte:true}; };

  // Nitidez leve (as fontes gratuitas têm 500 px) e contraste de estúdio. Não muda rosto nem corpo.
  function tratar(cv){
    const c=ctxDe(cv), {width:w,height:h}=cv; let im; try{ im=c.getImageData(0,0,w,h); }catch(e){ return; }
    const p=ctxDe(tela(w/4,h/4)); p.drawImage(cv,0,0,w/4,h/4);
    const q=ctxDe(tela(w,h)); q.drawImage(p.canvas,0,0,w,h);
    const s=im.data, b=q.getImageData(0,0,w,h).data;
    for(let i=0;i<s.length;i+=4){ if(!s[i+3]) continue;
      const cheio=b[i+3]>250&&s[i+3]>250, y=.3*s[i]+.59*s[i+1]+.11*s[i+2];
      for(let j=0;j<3;j++){ let v=s[i+j]; if(cheio) v+=(v-b[i+j])*.42; v=v*.88+y*.12; const n=Math.max(0,Math.min(1,v/255)); v=255*(n+(n*n*(3-2*n)-n)*.55); s[i+j]=v*.97; } }
    c.putImageData(im,0,0);
  }

  // Aumentar a foto sem perder nitidez. O aumento do navegador amolece as bordas; aqui cada ponto novo vem de seis vizinhos (Lanczos),
  // e as bordas são firmadas só na luz, sem passar do claro e do escuro que já havia em volta. Não inventa nem muda nenhum traço do rosto.
  function ampliar(c,img,x,y,k){ const A=larg(img), B=alt(img), W=c.canvas.width, H=c.canvas.height, x0=Math.max(0,Math.floor(x)), y0=Math.max(0,Math.floor(y)), w=Math.min(W,Math.ceil(x+A*k))-x0, h=Math.min(H,Math.ceil(y+B*k))-y0; if(k<1.12||w<2||h<2) return c.drawImage(img,x,y,A*k,B*k);
    let s; try{ const o=ctxDe(tela(A,B)); o.drawImage(img,0,0,A,B); s=o.getImageData(0,0,A,B).data; }catch(e){ return c.drawImage(img,x,y,A*k,B*k); }
    const L=t=>{ t=Math.abs(t); if(t<1e-4) return 1; if(t>=3) return 0; const p=Math.PI*t; return 3*Math.sin(p)*Math.sin(p/3)/(p*p); };
    const pesos=(n,d0,o,max)=>{ const i=new Int32Array(n*6), v=new Float32Array(n*6); for(let q=0;q<n;q++){ const f=(q+d0+.5-o)/k-.5, b=Math.floor(f)-2; let t=0; for(let j=0;j<6;j++){ const l=L(f-b-j); v[q*6+j]=l; t+=l; i[q*6+j]=Math.max(0,Math.min(max-1,b+j)); } for(let j=0;j<6;j++) v[q*6+j]/=t; } return [i,v]; };
    const [ix,vx]=pesos(w,x0,x,A), [iy,vy]=pesos(h,y0,y,B), l0=Math.min(...iy.subarray(0,6)), l1=Math.max(...iy.subarray((h-1)*6)), m=new Float32Array(w*(l1-l0+1)*4);
    for(let r=l0;r<=l1;r++) for(let q=0,p=(r-l0)*w*4;q<w;q++,p+=4){ let R=0,G=0,Z=0,T=0; for(let j=q*6;j<q*6+6;j++){ const u=(r*A+ix[j])*4, a=s[u+3]*vx[j]; R+=s[u]*a; G+=s[u+1]*a; Z+=s[u+2]*a; T+=a; } m[p]=R; m[p+1]=G; m[p+2]=Z; m[p+3]=T; }
    const im=c.createImageData(w,h), d=im.data, Y=new Float32Array(w*h);
    for(let r=0;r<h;r++) for(let q=0;q<w;q++){ let R=0,G=0,Z=0,T=0; for(let j=0;j<6;j++){ const u=((iy[r*6+j]-l0)*w+q)*4, v=vy[r*6+j]; R+=m[u]*v; G+=m[u+1]*v; Z+=m[u+2]*v; T+=m[u+3]*v; } const u=(r*w+q)*4; if(T<=1) continue; let a=T>255?1:T/255; if(k>1.25){ a=Math.max(0,Math.min(1,(a-.16)/.68)); a=a*a*(3-2*a); } a*=255; /* contorno do recorte mais firme */ d[u]=R/T; d[u+1]=G/T; d[u+2]=Z/T; d[u+3]=a; Y[r*w+q]=.3*d[u]+.59*d[u+1]+.11*d[u+2]; }
    firmar(d,Y,w,h,k); const t=tela(w,h); ctxDe(t).putImageData(im,0,0); c.drawImage(t,x0,y0); }
  function firmar(d,Y,w,h,k){ const n=w*h, r=Math.max(1,Math.round(k*.8)), forca=Math.min(1,.35+k*.27), b=new Float32Array(Y), t=new Float32Array(n), N=2*r+1;
    // média da luz em volta de cada ponto, duas vezes: primeiro na linha e depois na coluna. Só a beira da imagem precisa de cuidado com o limite
    const media=()=>{ t.set(b); for(let l=0;l<h;l++){ const z=l*w; for(let i=0;i<w;i++){ let v=0; if(i>=r&&i<w-r) for(let j=z+i-r,f=z+i+r;j<=f;j++) v+=t[j]; else for(let j=-r;j<=r;j++) v+=t[z+Math.max(0,Math.min(w-1,i+j))]; b[z+i]=v/N; } }
      t.set(b); for(let l=0;l<h;l++){ const z=l*w, borda=l<r||l>=h-r; for(let i=0;i<w;i++){ let v=0; if(!borda) for(let j=z+i-r*w,f=z+i+r*w;j<=f;j+=w) v+=t[j]; else for(let j=-r;j<=r;j++) v+=t[Math.max(0,Math.min(h-1,l+j))*w+i]; b[z+i]=v/N; } } };
    media(); media();
    for(let i=0,u=0;i<n;i++,u+=4){ if(d[u+3]<200) continue; const y=Y[i], D=y-b[i], A=Math.abs(D); if(A<=1.5) continue; /* diferença pequena é pele e grão da foto: fica como está */ const sobra=3, z=Math.min(1,(A-1.5)/6); let v=y+D*forca*z*z*(3-2*z);
      // a menor e a maior luz em volta, só para os pontos que mudam
      let lo=y, hi=y; const X=i%w, L=(i-X)/w, x0=Math.max(0,X-r), x1=Math.min(w-1,X+r), y1=Math.min(h-1,L+r); for(let q=Math.max(0,L-r);q<=y1;q++) for(let p=q*w+x0,f=q*w+x1;p<=f;p++){ const e=Y[p]; if(e<lo) lo=e; else if(e>hi) hi=e; }
      v=Math.max(lo-sobra,Math.min(hi+sobra,v)); const g=v-y; d[u]+=g; d[u+1]+=g; d[u+2]+=g; } }

  // Foto pequena demais: os dois jogadores diminuem juntos, no máximo 16%, para a foto não ser esticada além do que aguenta
  // Foto curta (retrato até o peito): os dois crescem e descem juntos, com o mesmo tamanho de rosto, até o corpo chegar na faixa do nome.
  // Nada é esticado nem inventado: a foto só aumenta por igual e a beira de baixo se apaga no fundo.
  const corpoDe=i=>{ const m=medir(i); return (alt(i)-m.topo)/m.alt; }; // quantos rostos cabem do cabelo até o fim da foto
  function descer(F,d){ const fs=['casa','fora'].map(k=>d[k].foto).filter(Boolean); if(!fs.length) return F; const {topo,alt:a}=F.cabeca, base=F.some[1], r=Math.min(...fs.map(corpoDe)); if(topo+a*r>=base-a*.12) return F;
    const n=Math.max(a,Math.min((base-topo)/r,F.rostoMax||F.w*.46,2.45*Math.min(...fs.map(i=>medir(i).alt)))), t=Math.max(topo,base-n*r); return {...F,cabeca:{topo:t,alt:n},some:[base-n*.62,base],curta:true}; }
  function semEsticar(F0,d){ const F=descer(F0,d); if(F.curta) return F; let k=0; for(const l of [d.casa,d.fora]) if(l.foto) k=Math.max(k,F.cabeca.alt/medir(l.foto).alt); const f=k>2.3?Math.max(.84,2.3/k):1; return f===1?F:{...F,cabeca:{topo:F.cabeca.topo+F.cabeca.alt*(1-f)*.6,alt:F.cabeca.alt*f}}; }
  function jogador(ctx,F,lado,L){
    const img=lado.foto; if(!img){ if(lado.escudo){ ctx.save(); ctx.globalAlpha=.16; caber(ctx,lado.escudo,L==='E'?F.xE-40:F.xD+40,F.cabeca.topo+F.cabeca.alt*.85,F.cabeca.alt*1.7,F.cabeca.alt*1.7,false); ctx.restore(); } return; }
    // o jogador já tratado fica guardado: trocar fundo, texto ou marca não refaz a foto
    const m=medir(img), aj=lado.ajuste||{}, esq=L==='E', chave=[NUM(img),m.topo,m.alt,m.cx,L,F.w,F.h,F.cabeca.topo,F.cabeca.alt,esq?F.xE:F.xD,F.some,aj.zoom||1,aj.x||0,aj.y||0,lado.cor,lado.luzCena||''].join(), tem=GUARDADOS.find(g=>g.chave===chave);
    if(tem){ GUARDADOS.push(GUARDADOS.splice(GUARDADOS.indexOf(tem),1)[0]); ctx.save(); ctx.globalCompositeOperation='screen'; ctx.drawImage(tem.halo,0,0,F.w,F.h); ctx.restore(); ctx.drawImage(tem.cv,0,0); return; }
    const fator=F.cabeca.alt/m.alt*(aj.zoom||1), W=F.w, H=F.h;
    const x=(esq?F.xE:F.xD)-m.cx*fator+(aj.x||0)*W/100, y=F.cabeca.topo-m.topo*fator+(aj.y||0)*H/100;
    // trabalha só na área que a foto ocupa, em passos de 4 pontos para a nitidez cair nos mesmos pontos da tela inteira
    const bx=Math.max(0,Math.floor(x/4)*4-8), by=Math.max(0,Math.floor(y/4)*4-8), cv=tela(Math.max(4,Math.min(W,Math.ceil((x+larg(img)*fator)/4)*4+8)-bx),Math.max(4,Math.min(H,Math.ceil((y+alt(img)*fator)/4)*4+8)-by)), c=ctxDe(cv);
    ampliar(c,img,x-bx,y-by,fator); tratar(cv); c.translate(-bx,-by);
    const luz=corDeLuz(lado.cor); c.globalCompositeOperation='source-atop';
    let g=c.createLinearGradient(esq?0:W,0,esq?W*.5:W*.5,0); // luz lateral na cor do time
    g.addColorStop(0,cor(luz,.42)); g.addColorStop(.45,cor(luz,.08)); g.addColorStop(1,cor(luz,0));
    c.globalAlpha=.8; c.fillStyle=g; c.fillRect(0,F.cabeca.topo+F.cabeca.alt,W,H); c.globalAlpha=1;
    contorno(cv,esq?-1:1,misturar(luz,'#ffffff',.30),F.cabeca.alt*.034,.85); // luz de estádio na borda de fora, na cor do time
    contorno(cv,esq?1:-1,lado.luzCena||'#ffffff',F.cabeca.alt*.030,lado.luzCena?.75:.38); // e a luz da cena na borda de dentro
    g=c.createLinearGradient(0,F.cabeca.topo+F.cabeca.alt*1.15,0,F.some[1]); // escurece para baixo
    const fd=noite(lado.cor); g.addColorStop(0,cor(fd,0)); g.addColorStop(.6,cor(fd,.16)); g.addColorStop(1,cor(fd,.50));
    c.fillStyle=g; c.fillRect(0,0,W,H);
    c.globalCompositeOperation='destination-in'; // some no estádio
    const fim=Math.min(F.some[1],y+alt(img)*fator-6), ini=Math.min(F.some[0],fim-(F.curta?F.cabeca.alt*.5:150*ESCALA));
    g=c.createLinearGradient(0,ini,0,fim); g.addColorStop(0,'#000'); g.addColorStop(.5,'rgba(0,0,0,.72)'); g.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=g; c.fillRect(0,0,W,H);
    const bh=F.cabeca.alt*.34, eh=Math.max(1,Math.min(8,Math.floor(bh/9))), halo=tela(W/eh,H/eh), ch=ctxDe(halo); ch.scale(halo.width/W,halo.height/H); { const q=halo.width/W; ch.shadowColor=cor(luz,.75); ch.shadowBlur=bh*q; ch.shadowOffsetX=9000+(esq?-1:1)*F.cabeca.alt*.05*q; ch.drawImage(cv,bx-9000/q,by); } // halo atrás: separa do estádio
    const pronto=tela(W,H), cp=ctxDe(pronto); comSombra(cp,54*ESCALA,'rgba(0,0,0,.72)',q=>q.drawImage(cv,bx,by),(esq?16:-16)*ESCALA,10*ESCALA);
    ctx.save(); ctx.globalCompositeOperation='screen'; ctx.drawImage(halo,0,0,W,H); ctx.restore(); ctx.drawImage(pronto,0,0);
    GUARDADOS.push({chave,halo,cv:pronto}); if(GUARDADOS.length>4) GUARDADOS.shift();
  }
  const GUARDADOS=[], NUMS=new WeakMap(); let CONTA=0; const NUM=i=>{ if(!NUMS.has(i)) NUMS.set(i,++CONTA); return NUMS.get(i); };
  // Fio de luz na beira da silhueta. Só soma luz por cima da foto: não muda o desenho do rosto nem do corpo.
  function contorno(cv,l,hex,e,a){ const W=cv.width,H=cv.height,t=ctxDe(tela(W,H)); t.drawImage(cv,0,0); t.globalCompositeOperation='destination-out'; [.35,.62,1].forEach((f,i)=>{ t.globalAlpha=[.45,.6,1][i]; t.drawImage(cv,-l*e*f,e*f*.30); });
    t.globalAlpha=1; t.globalCompositeOperation='source-in'; t.fillStyle=hex; t.fillRect(0,0,W,H); const c=ctxDe(cv); c.save(); c.setTransform(1,0,0,1,0,0); c.globalCompositeOperation='screen'; c.globalAlpha=a; c.drawImage(t.canvas,0,0); c.restore(); }

  // ---------- fundo ----------
  const cinzas=new Map();
  function estadioCinza(img,gama=1.25){
    if(cinzas.has(img)) return cinzas.get(img);
    const cv=tela(larg(img),alt(img)), c=ctxDe(cv); c.drawImage(img,0,0);
    try{ const im=c.getImageData(0,0,cv.width,cv.height), d=im.data;
      for(let i=0;i<d.length;i+=4){ const v=.34*d[i]+.36*d[i+1]+.3*d[i+2], n=v/255; d[i]=d[i+1]=d[i+2]=255*Math.pow(n,gama); }
      c.putImageData(im,0,0); }catch(e){}
    cinzas.set(img,cv); return cv;
  }
  function pedaco(ctx,src,[sx,sy,sw,sh],[x,y,w,h],alfa,[t,b]){
    const cv=tela(w,h), c=ctxDe(cv), A=src.width, B=src.height; c.drawImage(src,sx*A,sy*B,sw*A,sh*B,0,0,w,h);
    c.globalCompositeOperation='destination-in'; const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,`rgba(0,0,0,${t?0:1})`); if(t) g.addColorStop(t,'#000'); g.addColorStop(1-b,'#000'); g.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=g; c.fillRect(0,0,w,h); ctx.globalAlpha=alfa; ctx.drawImage(cv,x,y); ctx.globalAlpha=1;
  }
  function brilho(ctx,x,y,r,hex,a,W,H,sy=1){
    ctx.save(); ctx.translate(x,y); ctx.scale(1,sy); const g=ctx.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,cor(hex,a)); g.addColorStop(.45,cor(hex,a*.5)); g.addColorStop(1,cor(hex,0));
    ctx.fillStyle=g; ctx.fillRect(-r,-r,2*r,2*r); ctx.restore();
  }
  // Seis fundos. Só o fundo muda: jogadores, escudos e textos ficam no mesmo lugar.
  const FUNDOS=['Estádio','Refletores','Diagonal','Raios','Pontos','Arquibancada'], EXTRAS=[];
  // Fundos em imagem: SITES.fundos (config.js). Abrem só quando pedidos; até lá, ou se não abrirem, vale o Estádio.
  // o = { forca: 0 a 1, corte: 0 mostra o alto da imagem e 1 mostra a base, sobe: parte do alto que sai, luz: menos de 1 clareia }
  const novoFundo=(nome,img,o={})=>{ let i=FUNDOS.indexOf(nome); if(i<6){ i=FUNDOS.push(nome)-1; } EXTRAS[i-6]={img,o}; return i; };
  const fundoExtra=n=>EXTRAS[n%FUNDOS.length-6];
  function feixe(ctx,x,y,ang,comp,abre,hex,a){ ctx.save(); ctx.translate(x,y); ctx.rotate(ang); const g=ctx.createLinearGradient(0,0,0,comp); g.addColorStop(0,cor(hex,a)); g.addColorStop(.5,cor(hex,a*.32)); g.addColorStop(1,cor(hex,0));
    ctx.fillStyle=g; for(const k of [1,.62,.3]){ ctx.globalAlpha=.42; ctx.beginPath(); ctx.moveTo(-5,0); ctx.lineTo(5,0); ctx.lineTo(abre*k,comp); ctx.lineTo(-abre*k,comp); ctx.fill(); } ctx.restore(); }
  function fumaca(ctx,W,H,y,alt_,a,semente){ const n=ctxDe(tela(18,10)), im=n.createImageData(18,10); let s=semente; for(let i=0;i<im.data.length;i+=4){ s=(s*16807)%2147483647; const v=90+s%150; im.data[i]=im.data[i+1]=im.data[i+2]=v; im.data[i+3]=(s>>8)%256; } n.putImageData(im,0,0);
    const m=ctxDe(tela(144,80)); m.drawImage(n.canvas,0,0,144,80); pedaco(ctx,m.canvas,[.05,.05,.9,.9],[0,y,W,alt_],a,[.4,.45]); }
  // ---------- fundo colorido: a cor pinta tudo e o fundo escolhido vira textura ----------
  const linear=v=>{ v/=255; return v<=.04045?v/12.92:((v+.055)/1.055)**2.4; }, brilhoDe=h=>{ const [r,g,b]=rgb(h).map(linear); return .2126*r+.7152*g+.0722*b; };
  const misturar=(a,b,k)=>'#'+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*k).toString(16).padStart(2,'0')).join('');
  // cor muito clara escurece até a letra branca ficar legível; preta vira grafite
  function viva(h){ const [r,g,b]=rgb(h).map(v=>v/255), M=Math.max(r,g,b), m=Math.min(r,g,b), D=M-m; if(M<.24) return '#4a505a'; if(D<.10) return misturar(h,'#5d6470',.75);
    let H=(M===r?((g-b)/D+6)%6:M===g?(b-r)/D+2:(r-g)/D+4)*60, l=(M+m)/2; const s=Math.max(.80,D/(1-Math.abs(2*l-1)||1)); if(brilhoDe(h)>.30&&H>25&&H<75) H-=(H-25)*.32; // amarelo escuro vira oliva: puxa para o dourado
    const hsl=L=>{ const c=(1-Math.abs(2*L-1))*Math.min(1,s), x=c*(1-Math.abs(H/60%2-1)), a=L-c/2, q=H<60?[c,x,0]:H<120?[x,c,0]:H<180?[0,c,x]:H<240?[0,x,c]:H<300?[x,0,c]:[c,0,x]; return '#'+q.map(v=>Math.round((v+a)*255).toString(16).padStart(2,'0')).join(''); };
    let c=hsl(l); while(l>.15&&brilhoDe(c)>.29) c=hsl(l-=.015); return c; }
  const funda=h=>misturar(viva(h),'#05060a',.80);
  function vivo(ctx,F,d){ const W=F.w,H=F.h,a=viva(d.casa.cor),b=viva(d.fora.cor), igual=a===b; let g=ctx.createLinearGradient(0,0,W,igual?H:W*.28);
    if(igual){ g.addColorStop(0,misturar(a,'#ffffff',.10)); g.addColorStop(.5,a); g.addColorStop(1,misturar(a,'#000000',.38)); } else { g.addColorStop(0,misturar(a,'#ffffff',.06)); g.addColorStop(.36,a); g.addColorStop(.64,b); g.addColorStop(1,misturar(b,'#ffffff',.06)); }
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H); const t=ctxDe(tela(W,H)), n='#c9ccd2'; fundo(t,F,{...d,colorido:false,casa:{...d.casa,cor:n},fora:{...d.fora,cor:n}});
    ctx.save(); ctx.globalCompositeOperation='overlay'; ctx.globalAlpha=.55; ctx.drawImage(t.canvas,0,0); ctx.globalCompositeOperation='screen'; ctx.globalAlpha=.08; ctx.drawImage(t.canvas,0,0); ctx.restore(); HALO=true;
    g=ctx.createRadialGradient(W/2,F.cabeca?F.cabeca.topo+F.cabeca.alt*.7:H*.3,0,W/2,H*.36,W*.8); g.addColorStop(0,'rgba(255,255,255,.13)'); g.addColorStop(1,'rgba(255,255,255,0)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); }
  // Escurece de cima para baixo para o texto: preto no fundo escuro, tom fechado da própria cor no colorido
  // Tom de noite na cor do time: escuro para o texto aparecer, mas com cor
  const noite=hex=>{ const [r,g,b]=rgb(corDeLuz(hex)), m=Math.max(r,g,b,1), k=46/m; return '#'+[r*k+5,g*k+7,b*k+12].map(v=>Math.round(Math.min(255,v)).toString(16).padStart(2,'0')).join(''); };
  // Sombra macia só atrás das letras, no lugar de uma faixa preta na base inteira
  function sombraDoTexto(ctx,W,y0,y1,a=.46){ const h=y1-y0; ctx.save(); ctx.translate(W/2,(y0+y1)/2); ctx.scale(W*.60,h*.74); const g=ctx.createRadialGradient(0,0,0,0,0,1); g.addColorStop(0,`rgba(3,5,9,${a})`); g.addColorStop(.55,`rgba(3,5,9,${a*.78})`); g.addColorStop(1,'rgba(3,5,9,0)'); ctx.fillStyle=g; ctx.fillRect(-1,-1,2,2); ctx.restore(); }
  function chao(ctx,F,d,y0,paradas){ const W=F.w,H=F.h; let g; const c=ctxDe(tela(W,H)); if(d.colorido){ g=c.createLinearGradient(0,0,W,0); const a=funda(d.casa.cor),b=funda(d.fora.cor); g.addColorStop(0,a); g.addColorStop(.4,a); g.addColorStop(.6,b); g.addColorStop(1,b); c.fillStyle=g; } else { g=c.createLinearGradient(0,0,W,0); const a=noite(d.casa.cor),b=noite(d.fora.cor); g.addColorStop(0,a); g.addColorStop(.38,a); g.addColorStop(.62,b); g.addColorStop(1,b); c.fillStyle=g; }
    c.fillRect(0,0,W,H); c.globalCompositeOperation='destination-in'; g=c.createLinearGradient(0,y0,0,H); paradas.forEach(([p,a])=>g.addColorStop(p,`rgba(0,0,0,${a})`)); c.fillStyle=g; c.fillRect(0,0,W,H); ctx.drawImage(c.canvas,0,0); }
  // Fio claro em volta do escudo, para não sumir em fundo parecido. O escudo entra como veio.
  function comFio(ctx,img,cx,cy,w,h,e=Math.max(2,Math.min(w,h)*.026)){ const s=Math.ceil(Math.max(w,h)+e*4), c=tela(s,s), x=ctxDe(c); caber(x,img,s/2,s/2,w-e*2,h-e*2,false); x.globalCompositeOperation='source-in'; x.fillStyle='#f3f5f4'; x.fillRect(0,0,s,s);
    ctx.save(); ctx.shadowColor='rgba(0,0,0,.45)'; ctx.shadowBlur=e*4; ctx.drawImage(c,cx-s/2,cy-s/2); ctx.restore(); for(let i=0;i<20;i++){ const a=i/20*Math.PI*2; ctx.drawImage(c,cx-s/2+Math.cos(a)*e,cy-s/2+Math.sin(a)*e); } caber(ctx,img,cx,cy,w-e*2,h-e*2,false); }
  const brasao=(ctx,d,img,cx,cy,w,h)=>d.colorido?comFio(ctx,img,cx,cy,w,h):caber(ctx,img,cx,cy,w,h);
  // Fundo em cores: a imagem entra com a cor dela. As cores dos times vêm só como luz por cima, na força de d.luzTimes (0 a 1).
  // o = { cor:true, y: altura que fica à mostra no corte (0 alto, 1 base), base: até onde a imagem é usada, tinge: 0 a 1 troca o tom das luzes da imagem pelo do time, chaoY: onde o gramado começa }
  const cenaNoJogador=d=>{ const x=temCor(d)?fundoExtra(d.fundo).o.luz:null; d.casa.luzCena=d.fora.luzCena=x; };
  const temCor=d=>{ const x=fundoExtra(d.fundo||0); return !!(x&&x.img&&x.o.cor); };
  function cenario(ctx,F,d,{img,o}){ const W=F.w,H=F.h,A=larg(img),B=alt(img)*(o.base||1),k=Math.max(W/A,H/B),w=W/k,h=H/k,sy=(B-h)*(o.y??.2),E=corDeLuz(d.casa.cor),D=corDeLuz(d.fora.cor),t=d.luzTimes??.35; let g;
    ctx.drawImage(img,(A-w)/2,sy,w,h,0,0,W,H);
    if(t>0){ const cy=Math.min(H,((o.chaoY||.55)*alt(img)-sy)*k), T=ctxDe(tela(W,H)); // troca só o tom das luzes, do alto até o gramado
      g=T.createLinearGradient(0,0,W,0); g.addColorStop(0,cor(E,1)); g.addColorStop(.36,cor(E,.75)); g.addColorStop(.5,cor(E,0)); g.addColorStop(.5,cor(D,0)); g.addColorStop(.64,cor(D,.75)); g.addColorStop(1,cor(D,1)); T.fillStyle=g; T.fillRect(0,0,W,H);
      T.globalCompositeOperation='destination-in'; g=T.createLinearGradient(0,0,0,H); const p=Math.max(.02,Math.min(.97,cy/H)); g.addColorStop(0,'#000'); g.addColorStop(Math.max(0,p-.06),'#000'); g.addColorStop(Math.min(1,p+.03),`rgba(0,0,0,${o.reflexo||0})`); g.addColorStop(1,`rgba(0,0,0,${o.reflexo||0})`); T.fillStyle=g; T.fillRect(0,0,W,H);
      ctx.save(); ctx.globalCompositeOperation='hue'; ctx.globalAlpha=Math.min(1,(o.tinge||0)*t*2.9); ctx.drawImage(T.canvas,0,0); ctx.restore();
      ctx.save(); ctx.globalCompositeOperation='screen'; [[-W*.06,E],[W*1.06,D]].forEach(([x,c])=>{ brilho(ctx,x,H*.30,W*.72,c,.95*t,W,H,1.35); brilho(ctx,x,H*.78,W*.62,c,.60*t,W,H,1.1); }); ctx.restore(); } }
  function fundo(ctx,F,d){
    if(temCor(d)) return cenario(ctx,F,d,fundoExtra(d.fundo));
    if(d.colorido) return vivo(ctx,F,d);
    const W=F.w,H=F.h,pedido=(d.fundo||0)%FUNDOS.length,n=pedido>5&&!EXTRAS[pedido-6].img?0:pedido,E=corDeLuz(d.casa.cor),D=corDeLuz(d.fora.cor),cy=F.cabeca.topo+F.cabeca.alt*.8; let g;
    ctx.fillStyle='#07090c'; ctx.fillRect(0,0,W,H);
    const e=d.estadio&&estadioCinza(d.estadio), lados=f=>{ [[E,0],[D,1]].forEach(([c,k])=>{ ctx.save(); ctx.beginPath(); ctx.rect(k?W/2:0,0,W/2,H); ctx.clip(); f(c,k); ctx.restore(); }); };
    if(n===0&&e){ pedaco(ctx,e,[.25,0,.5,.44],[0,0,W,H*F.teto],.62,[0,.5]); pedaco(ctx,e,[.02,.42,.5,.40],[0,F.arq[0],W,F.arq[1]],.62,[.25,.45]); }
    if(n===1){ if(e) pedaco(ctx,e,[.02,.42,.5,.40],[0,F.arq[0],W,F.arq[1]],.5,[.25,.45]);
      fumaca(ctx,W,H,F.cabeca.topo,F.some[1]-F.cabeca.topo,.30,11); ctx.globalCompositeOperation='screen';
      for(let i=0;i<6;i++){ const x=W*(.04+.184*i), k=(x-W/2)/W; feixe(ctx,x,H*.012,k*.75,H*.66,W*.115,'#dfe8f2',.62); brilho(ctx,x,H*.012,W*.075,'#ffffff',.95,W,H); } ctx.globalCompositeOperation='source-over'; }
    if(n===2){ const x1=W*.60,x2=W*.40; [[E,[[0,0],[x1,0],[x2,H],[0,H]],0],[D,[[W,0],[x1,0],[x2,H],[W,H]],W]].forEach(([c,p,x])=>{ ctx.save(); ctx.beginPath(); p.forEach(q=>ctx.lineTo(...q)); ctx.clip(); g=ctx.createLinearGradient(x,H*.1,W/2,H*.75); g.addColorStop(0,cor(c,.86)); g.addColorStop(1,cor(c,.22)); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
        ctx.strokeStyle='rgba(0,0,0,.20)'; ctx.lineWidth=W*.012; for(let i=-20;i<60;i++){ ctx.beginPath(); ctx.moveTo(i*W*.045+W*.1,0); ctx.lineTo(i*W*.045-W*.1*(H/W),H); ctx.stroke(); } ctx.restore(); });
      ctx.save(); ctx.shadowColor='#fff'; ctx.shadowBlur=30; ctx.strokeStyle='rgba(255,255,255,.85)'; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(x1,-10); ctx.lineTo(x2,H+10); ctx.stroke(); ctx.restore(); }
    if(n===3) lados((c)=>{ ctx.fillStyle=cor(c,.30); ctx.fillRect(0,0,W,H); ctx.fillStyle=cor(c,.55); for(let i=0;i<36;i+=2){ const a=i*Math.PI/18; ctx.beginPath(); ctx.moveTo(W/2,cy); ctx.arc(W/2,cy,H*1.2,a,a+Math.PI/18); ctx.fill(); } });
    if(n===4) lados((c,k)=>{ g=ctx.createLinearGradient(k?W:0,0,W/2,0); g.addColorStop(0,cor(c,.62)); g.addColorStop(1,cor(c,.10)); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); ctx.fillStyle='rgba(4,5,8,.55)'; const q=W/38;
        for(let l=0;l*q*.87<H;l++) for(let x=(l%2)*q/2;x<W+q;x+=q){ const p=Math.abs(x-W/2)/(W/2); ctx.beginPath(); ctx.arc(x,l*q*.87,q*(.50-.34*p),0,7); ctx.fill(); } });
    if(n===5&&e){ pedaco(ctx,e,[.62,.50,.30,.42],[0,0,W,H*.8],.75,[0,.4]); lados((c)=>{ ctx.globalCompositeOperation='multiply'; ctx.fillStyle=cor(c,.75); ctx.fillRect(0,0,W,H); }); }
    if(n>5){ const {img,o}=EXTRAS[n-6], i=estadioCinza(img,o.luz||1.1), s=o.sobe||0, k=Math.max(W/i.width,H/i.height/(1-s)), w=W/k/i.width, h=H/k/i.height; pedaco(ctx,i,[(1-w)/2,s+(1-s-h)*(o.corte??.22),w,h],[0,0,W,H],o.forca||.95,[0,.001]); // corta para caber, guardando a parte de cima
      ctx.globalCompositeOperation='multiply'; const t=ctx.createLinearGradient(0,0,W,0); t.addColorStop(0,cor(E,1)); t.addColorStop(.40,'#d8d8d8'); t.addColorStop(.60,'#d8d8d8'); t.addColorStop(1,cor(D,1)); ctx.fillStyle=t; ctx.fillRect(0,0,W,H); ctx.globalCompositeOperation='source-over'; }
    g=ctx.createLinearGradient(0,0,0,H*F.teto); g.addColorStop(0,`rgba(5,6,9,${n===1?0:.25})`); g.addColorStop(1,`rgba(5,6,9,${[.72,.25,.15,.35,.3,.4][n]??.3})`); ctx.fillStyle=g; ctx.fillRect(0,0,W,H*F.teto+1); ctx.fillStyle=`rgba(5,6,9,${[0,0,.15,.35,.3,.3][n]??.08})`; ctx.fillRect(0,H*F.teto,W,H);
    ctx.globalCompositeOperation='screen';
    brilho(ctx,W*.5,cy,W*.46,'#aab4c0',n===2?.10:.20,W,H,1.25);
    [[F.xE,E],[F.xD,D]].forEach(([x,c])=>{ brilho(ctx,x,F.cabeca.topo+F.cabeca.alt*.35,F.cabeca.alt*1.05,'#c3ccd6',n===0||n===5?.30:.18,W,H); });
    const a=[.80,.70,.35,.45,.40,.55][n]??.75; brilho(ctx,-W*.04,F.some[0]*1.04,W*.74,E,a,W,H); brilho(ctx,W*1.04,F.some[0]*1.04,W*.74,D,a,W,H);
    ctx.globalCompositeOperation='source-over';
  }
  // Acende o gramado da base: a própria imagem do fundo, somada a ela mesma dos jogadores para baixo, com a luz de cada time de um lado
  function acender(ctx,F,d,n=2,a=.80){ const W=F.w,H=F.h,t=tela(W,H),c=ctxDe(t),y0=F.some[0]-F.cabeca.alt*.5,E=corDeLuz(d.casa.cor),D=corDeLuz(d.fora.cor); c.drawImage(ctx.canvas,0,0); c.globalCompositeOperation='multiply'; let g=c.createLinearGradient(0,0,W,0); g.addColorStop(0,misturar(E,'#ffffff',.30)); g.addColorStop(.46,'#ffffff'); g.addColorStop(.54,'#ffffff'); g.addColorStop(1,misturar(D,'#ffffff',.30)); c.fillStyle=g; c.fillRect(0,0,W,H);
    c.globalCompositeOperation='destination-in'; g=c.createLinearGradient(0,y0,0,F.some[1]); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'#000'); c.fillStyle=g; c.fillRect(0,0,W,H); ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=a; for(let i=0;i<n;i++) ctx.drawImage(t,0,0); ctx.restore(); }
  function frente(ctx,F,d){ // névoa colorida por cima da base dos jogadores + base escura para o texto
    const W=F.w,H=F.h,E=corDeLuz(d.casa.cor),D=corDeLuz(d.fora.cor);
    ctx.globalAlpha=temCor(d)?.35:1; ctx.globalCompositeOperation='multiply'; let g=ctx.createLinearGradient(0,0,W,0);
    g.addColorStop(0,cor(E,1)); g.addColorStop(.42,'#cfcfcf'); g.addColorStop(.58,'#cfcfcf'); g.addColorStop(1,cor(D,1));
    const m=tela(W,H),c=ctxDe(m); c.fillStyle=g; c.fillRect(0,0,W,H); c.globalCompositeOperation='destination-in';
    const v=c.createLinearGradient(0,F.some[0]-F.cabeca.alt*.55,0,F.some[1]); v.addColorStop(0,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(0,0,0,.40)'); c.fillStyle=v; c.fillRect(0,0,W,H);
    ctx.drawImage(m,0,0); ctx.globalCompositeOperation='source-over'; ctx.globalAlpha=1;
    chao(ctx,F,d,F.some[0],temCor(d)?[[0,0],[.30,.16],[.62,.26],[1,.30]]:d.colorido?[[0,0],[.34,.26],[.72,.40],[1,.42]]:[[0,0],[.34,.10],[.72,.16],[1,.20]]);
  }

  // Luz e profundidade: entra depois dos jogadores e antes de escudos e textos, que ficam por cima com a cor limpa.
  // Beirada mais escura, grão de filme só na cena, luz dos times no gramado e brasas desfocadas perto da câmera (nunca sobre o rosto).
  function acabamento(ctx,F,d){ const W=F.w,H=F.h,E=corDeLuz(d.casa.cor),D=corDeLuz(d.fora.cor), y0=F.some[1], cl=d.colorido?.62:temCor(d)?.92:1;
    const g=ctx.createRadialGradient(W/2,H*.46,Math.min(W,H)*.46,W/2,H*.5,Math.max(W,H)*.74); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.26)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    ctx.save(); ctx.globalCompositeOperation='screen'; const lz=(x,y,rx,ry,k,a)=>{ ctx.save(); ctx.translate(x,y); ctx.scale(rx,ry); const q=ctx.createRadialGradient(0,0,0,0,0,1); q.addColorStop(0,cor(k,a)); q.addColorStop(.4,cor(k,a*.48)); q.addColorStop(1,cor(k,0)); ctx.fillStyle=q; ctx.fillRect(-1,-1,2,2); ctx.restore(); };
    const viva=k=>{ const [r,g,b]=rgb(k), M=Math.max(r,g,b,1); return .30+.70*Math.min(1,(M-Math.min(r,g,b))/M*1.6); }, vE=viva(E)*cl, vD=viva(D)*cl; // time branco, cinza ou preto ilumina menos: senão vira neblina
    const ch=H-y0; lz(0,y0+ch*.62,W*.80,ch*.80,E,vE); lz(W,y0+ch*.62,W*.80,ch*.80,D,vD); lz(W*.10,H,W*.66,ch*.42,E,.42*vE); lz(W*.90,H,W*.66,ch*.42,D,.42*vD); lz(W*.5,y0+ch*.02,W*.46,ch*.20,'#dfe9f5',.30*cl); // poças de luz no gramado
    let s=(d.casa.nome||'').length*131+(d.fora.nome||'').length*17+29; const n=()=>(s=(s*16807)%2147483647)/2147483647; const rs=[[F.xE,1],[F.xD,1]].map(([x])=>[x,F.cabeca.topo+F.cabeca.alt*.5,F.cabeca.alt*.95]);
    for(let i=0,p=0;i<60&&p<15;i++){ const x=n()*W, y=H*.06+n()*H*.80, r0=W*(.006+n()*n()*.030), k=x<W/2?E:D; if(rs.some(([a,b,q])=>Math.hypot(x-a,y-b)<q+r0)||(Math.abs(x-W/2)<W*.30&&y>y0-ch*.05)) continue; p++; const a=.16+n()*.30; const q=ctx.createRadialGradient(x,y,r0*.2,x,y,r0); q.addColorStop(0,cor(misturar(k,'#ffffff',.45),a)); q.addColorStop(.78,cor(misturar(k,'#ffffff',.25),a*.8)); q.addColorStop(1,cor(k,0)); ctx.fillStyle=q; ctx.beginPath(); ctx.arc(x,y,r0,0,7); ctx.fill(); }
    ctx.restore(); sombraDoTexto(ctx,W,F.escudo?F.escudo.y+F.escudo.h*.30:H*.62,F.canais?F.canais.y+F.canais.s*1.2:H*.88); granulado(ctx,W,H); }

  // Escudo e logo entram como vieram da fonte: sem recolorir nem deformar.
  function caber(ctx,img,cx,cy,mw,mh,sombra=true){
    const b=limites(img), k=Math.min(mw/b.w,mh/b.h), w=b.w*k, h=b.h*k; ctx.save();
    if(sombra){ ctx.shadowColor='rgba(0,0,0,.75)'; ctx.shadowBlur=40*ESCALA; ctx.shadowOffsetY=12*ESCALA; ctx.drawImage(img,b.x,b.y,b.w,b.h,cx-w/2,cy-h/2,w,h); ctx.shadowColor='rgba(255,255,255,.75)'; ctx.shadowBlur=7*ESCALA; ctx.shadowOffsetY=0; }
    ctx.drawImage(img,b.x,b.y,b.w,b.h,cx-w/2,cy-h/2,w,h); ctx.restore();
  }
  function limites(img){ // ignora a margem transparente do arquivo
    if(img._lim) return img._lim; const A=larg(img),B=alt(img),k=Math.min(1,200/Math.max(A,B)),w=Math.round(A*k),h=Math.round(B*k);
    const cheio={x:0,y:0,w:A,h:B}; try{ const c=ctxDe(tela(w,h)); c.drawImage(img,0,0,w,h); const d=c.getImageData(0,0,w,h).data;
      let x0=w,y0=h,x1=0,y1=0; for(let y=0;y<h;y++)for(let x=0;x<w;x++) if(d[(y*w+x)*4+3]>24){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
      if(x1<=x0) return img._lim=cheio; x0=Math.max(0,x0-1); y0=Math.max(0,y0-1);
      return img._lim={x:x0/k,y:y0/k,w:Math.min(A-x0/k,(x1-x0+2)/k),h:Math.min(B-y0/k,(y1-y0+2)/k)}; }catch(e){ return cheio; }
  }

  let ruido=null;
  function granulado(ctx,W,H){
    if(!ruido){ ruido=tela(256,256); const c=ctxDe(ruido), im=c.createImageData(256,256); let s=7;
      for(let i=0;i<im.data.length;i+=4){ s=(s*16807)%2147483647; const v=s%256; im.data[i]=im.data[i+1]=im.data[i+2]=v; im.data[i+3]=255; } c.putImageData(im,0,0); }
    ctx.save(); ctx.globalCompositeOperation='overlay'; ctx.globalAlpha=.07; ctx.fillStyle=ctx.createPattern(ruido,'repeat'); ctx.fillRect(0,0,W,H); ctx.restore();
  }

  // Cada modelo diz que fotos precisa. O jogo só oferece os modelos que as fotos permitem.
  const MODELOS=[{id:'confronto',nome:'Confronto',precisa:{rosto:1},desenhar:confronto}];
  const temFotos=(m,d)=>['casa','fora'].every(k=>Object.entries(m.precisa).every(([t,n])=>t==='rosto'?!!d[k].foto||m.id==='confronto':((d[k].fotos||{})[t]||[]).length>=n));
  const modelosPara=d=>MODELOS.filter(m=>temFotos(m,d));
  const desenhar=(cv,d,formato)=>{ const l=modelosPara(d); return (l.find(m=>m.id===d.modelo)||l[0]).desenhar(cv,d,formato); };
  function confronto(cv,d,formato){
    const F=semEsticar(encher(folga(FORMATOS[formato],d.cliente),d.cliente),d), W=F.w, H=F.h, dest=d.destaque||'#d3121a', X=Banner.texto, q=d.nomes||0; cv.width=W; cv.height=H;
    const ctx=ctxDe(cv); comecar(); rostos(F,d); cenaNoJogador(d); fundo(ctx,F,d); if(Banner.energia) Banner.energia.atras(ctx,F,d); if(!d.colorido||temCor(d)) acender(ctx,F,d,2,.72);
    jogador(ctx,F,d.casa,'E'); jogador(ctx,F,d.fora,'D'); frente(ctx,F,d); Banner.aplicarEfeito(ctx,F,d); acabamento(ctx,F,d);
    if(d.compLogo) caber(ctx,d.compLogo,W/2,F.comp.y+F.comp.h/2,W*.24,F.comp.h);
    else X.campeonato(ctx,d.comp,W/2,F.comp.y+F.comp.h*.48,W*.44,F.comp.h*.66,{q});
    const outro=d.nomes>0, h0=Math.min(F.escudo.h*.52,W*.15), yN=F.escudo.y-F.escudo.h/2+F.escudo.h*.87, tamN=Math.max((d.casa.nome||'').length,(d.fora.nome||'').length), alto=[3,4,6].includes(q)&&tamN>(q===6?7:11), y0=(outro?yN+F.escudo.h*(alto?.0:.27):F.escudo.y+F.escudo.h*.52)-h0, xs=W/2-W*.032-h0*.5; // escudos nas pontas, ao lado da data: o peito e o patrocínio da camisa ficam à mostra
    [['casa',-1],['fora',1]].forEach(([k,s])=>{ if(d[k].escudo) brasao(ctx,d,d[k].escudo,W/2+s*xs,y0+h0/2,h0*1.04,h0); });
    if(outro) Banner.nomes(ctx,F,d,yN,F.cliente.y-F.cliente.h*.80);
    else {     { const p=X.partes(d.quando); X.fila(ctx,[{ic:'data',t:p.dia},{ic:'hora',t:p.hora}],W/2,F.data.y-F.data.s*.1,W*.8,F.data.s*1.45,{q}); }
    const n1=(d.casa.nome||'').toUpperCase(), n2=(d.fora.nome||'').toUpperCase(); let s=F.nomeS;
    for(;s>30;s--){ fonte(ctx,900,s); if(Math.max(larguraTexto(ctx,n1,-s*.035),larguraTexto(ctx,'X '+n2,-s*.035))<=W*.86) break; }
    linha(ctx,n1,W/2,F.nome1,{peso:900,s,esp:-.035,max:W});
    fonte(ctx,900,s); const e=-s*.035, tot=larguraTexto(ctx,'X '+n2,e), x0=W/2-tot/2, y2=F.nome1+Math.max(F.entre*s/F.nomeS,s*.86), pre=larguraTexto(ctx,'X ',e)+e;
    ctx.fillStyle=dest; ctx.fillText('X',x0,y2+s*.343); ctx.fillStyle='#f3f3f1'; escrever(ctx,n2,x0+pre,y2+s*.343,e);
    X.apoio(ctx,X.locais(d),W/2,F.canais.y,W*.84,F.canais.s*.80,{q}); }
    zona(W*.36,F.comp.y,W*.28,F.comp.h); [-1,1].forEach(s=>zona(W/2+s*xs-h0*.52,y0,h0*1.04,h0)); zona(W*.06,y0+h0,W*.88,F.cliente.y-F.cliente.h*.75-y0-h0);
    patrocinadores(ctx,W,H,d.cliente,'#f4c33d'); fechar(ctx,x=>espacoCliente(x,F,{...(d.cliente||{}),q})); return cv; // a marca do cliente fica por cima, com a cor exata
  }
  // ---------- marca do cliente ----------
  // Cada tipo de banner guarda o próprio lugar (o app entrega em cliente.lugar), nos três formatos: fica guardado como parte do espaço livre de borda a borda,
  // então uma logo encostada no canto continua no canto em Story, Feed e Quadrado. Cada modelo avisa as zonas que não podem ser cobertas.
  let ZONAS=[], CORPOS=[], LUGARES={}, HALO=false; // HALO: fundo colorido, a marca ganha sombra para não se misturar
  const comecar=()=>{ ZONAS=[]; CORPOS=[]; LUGARES={}; HALO=false; }, zona=(x,y,w,h)=>ZONAS.push([x,y,w,h]), lugares=()=>LUGARES;
  // A marca é sempre a última camada. fechar() guarda como redesenhar só ela, para arrastar e trocar de lugar sem refazer o banner.
  let SO_BASE=false, ULTIMO=null;
  const fechar=(ctx,marca)=>{ const z=ZONAS.slice(), cs=CORPOS.slice(), h=HALO; ULTIMO={desenhar:x=>{ ZONAS=z.slice(); CORPOS=cs; LUGARES={}; HALO=h; marca(x); return LUGARES; }}; if(!SO_BASE) ULTIMO.desenhar(ctx); };
  const semMarca=f=>{ SO_BASE=true; try{ f(); }finally{ SO_BASE=false; } return ULTIMO; };
  const rostos=(F,d)=>[['casa',F.xE],['fora',F.xD]].forEach(([k,x])=>{ if(!d[k].foto) return; const a=d[k].ajuste||{}, z=F.cabeca.alt*(a.zoom||1); zona(x+(a.x||0)*F.w/100-z*.46,F.cabeca.topo+(a.y||0)*F.h/100-8,z*.92,z*1.12); const t=F.cabeca.topo+(a.y||0)*F.h/100+z*1.1; CORPOS.push([x+(a.x||0)*F.w/100-z*1.05,t,z*2.1,Math.max(0,F.h*.62-t)]); }); // CORPOS: a camisa, que a marca só cobre se a pessoa soltar ali
  const cobre=(x,y,w,h,zs=ZONAS)=>zs.some(z=>x<z[0]+z[2]&&x+w>z[0]&&y<z[1]+z[3]&&y+h>z[1]);
  // Devolve onde desenhar, ou null para usar o lugar padrão. Se cobrir rosto, escudo ou texto, encosta no espaço livre mais próximo, diminuindo um pouco se precisar.
  function lugar(F,p,w,h){
    if(!p||p.x==null) return null; const W=F.w,H=F.h,m=W*.03, em=(k)=>{ const a=w*k,b=h*k; return {w:a,h:b,x:m+p.x*(W-2*m-a),y:m+p.y*(H-2*m-b)}; }, r=em(1);
    if(p.livre||!cobre(r.x,r.y,r.w,r.h)) return r; const cx=r.x+w/2, cy=r.y+h/2; let bom=null, custo=1e9; const naCamisa=CORPOS.some(z=>cx>z[0]&&cx<z[0]+z[2]&&cy>z[1]&&cy<z[1]+z[3]);
    for(const k of [1,.86,.74,.62,.52]){ const a=w*k,b=h*k; for(let y=m;y<=H-m-b;y+=14) for(let x=m;x<=W-m-a;x+=14){ const c=Math.hypot(x+a/2-cx,y+b/2-cy)+(1-k)*W*.45+(!naCamisa&&cobre(x,y,a,b,CORPOS)?W*.5:0); if(c<custo&&!cobre(x-6,y-6,a+12,b+12)){ custo=c; bom={x,y,w:a,h:b,perto:true}; } } }
    return bom; }
  const larguraDaLogo=(lg,w,H)=>{ const b=limites(lg), h=Math.min(H*.30,w*b.h/b.w); return [h*b.w/b.h,h]; };
  // Atrás da logo vai sempre uma área macia que apaga a luz do fundo: escura para logo clara, clara para logo escura
  function claridade(lg){ if(lg._clara!=null) return lg._clara; try{ const c=ctxDe(tela(60,60)), b=limites(lg); c.drawImage(lg,b.x,b.y,b.w,b.h,0,0,60,60); const p=c.getImageData(0,0,60,60).data; let t=0,n=0; for(let i=0;i<p.length;i+=4) if(p[i+3]>120){ n++; t+=.3*p[i]+.59*p[i+1]+.11*p[i+2]; } return lg._clara=n?t/n:255; }catch(e){ return lg._clara=255; } }
  function porLogo(ctx,lg,r){ const esc=claridade(lg)<48, k=esc?'255,255,255':'4,6,9', f=HALO?1:.8; ctx.save(); ctx.translate(r.x+r.w/2,r.y+r.h/2); ctx.scale(r.w*.74,r.h*1.12); let g=ctx.createRadialGradient(0,0,0,0,0,1); [[0,.80],[.45,.74],[.70,.42],[.88,.12],[1,0]].forEach(([p,o])=>g.addColorStop(p,`rgba(${k},${o*f*(esc?.8:1)})`)); ctx.fillStyle=g; ctx.fillRect(-1,-1,2,2); ctx.restore();
    const m=tela(r.w*1.4,r.h*1.4), x=ctxDe(m); caber(x,lg,r.w*.7,r.h*.7,r.w,r.h,false); ctx.save(); ctx.shadowColor=esc?'rgba(255,255,255,.55)':'rgba(0,0,0,.80)'; ctx.shadowBlur=r.h*.12; ctx.drawImage(m,r.x-r.w*.2,r.y-r.h*.2); ctx.restore();
    caber(ctx,lg,r.x+r.w/2,r.y+r.h/2,r.w+.5,r.h+.5,false); LUGARES.logo=r; zona(r.x,r.y,r.w,r.h); }
  // O telefone sai numa placa com ícone, no estilo de letra do banner
  const seloTel=(ctx,F,c,tel,k=1,max=1e4)=>Banner.texto.selo(ctx,{q:c.q??1,ac:c.ac,ic:'telefone',t:tel,h:F.cliente.h*.70*k,max});
  function porTelefone(ctx,F,c,tel,x,y,k,max,solto){ const z=seloTel(ctx,F,c,tel,k,max); if(c.guia&&!c.telefone) ctx.globalAlpha=.8; z.desenhar(x,y); ctx.globalAlpha=1; LUGARES.telefone={x,y:y-z.h/2,w:z.w,h:z.h,solto,selo:{q:c.q??1,ac:c.ac}}; return z; }
  // Logo e telefone arrastados: desenha cada um no lugar escolhido. Devolve o que ainda falta desenhar no lugar padrão.
  function marcaSolta(ctx,F,c,s){ const L=c.lugar||{}, tel=c.oculta==='telefone'?'':c.telefone||'', lg=c.oculta==='logo'?null:c.logo, r={logo:lg,tel}; if(c.oculta==='logo') r.semLogo=true; if(c.oculta==='telefone') r.semTel=true;
    if(lg&&L.logo&&L.logo.x!=null){ const [w,h]=larguraDaLogo(lg,L.logo.w*F.w,F.h), p=lugar(F,L.logo,w,h); if(p){ porLogo(ctx,lg,p); r.logo=null; r.semLogo=true; } }
    if(tel&&L.telefone&&L.telefone.x!=null){ const k=L.telefone.k||1, z=seloTel(ctx,F,c,tel,k,F.w*.94), p=lugar(F,L.telefone,z.w,z.h); if(p){ porTelefone(ctx,F,c,tel,p.x,p.y+p.h/2,k,p.w+.5,true); LUGARES.telefone.perto=p.perto; r.tel=''; r.semTel=true; } }
    return r; }
  // Espaço do cliente: só logo e telefone. Vazio, não aparece nada. "guia" mostra o lugar no exemplo.
  function espacoCliente(ctx,F,c){
    const W=F.w,{y,h,s}=F.cliente,L=c.lugar||{},movida=t=>L[t]&&L[t].x!=null; if((c.telefone&&!movida('telefone'))||(c.logo&&!movida('logo'))) zona(W*.1,y-h*.6,W*.8,h*1.2);
    const f=marcaSolta(ctx,F,c,s), tel=f.tel||(c.guia&&!f.semTel?'(00) 00000-0000':''), lg=f.logo, vao=h*.42, guia=c.guia&&!f.semLogo; if(!tel&&!lg&&!guia) return;
    const kl=Math.min(1.45,(L.logo||{}).k||1), kt=Math.min(1.4,(L.telefone||{}).k||1), lim=W*.90; let lw=0,lh=h; if(lg){ const b=limites(lg),k=Math.min(W*.47/b.w,h*1.22/b.h)*kl; lw=b.w*k; lh=b.h*k; } else if(guia) lw=h*2;
    let z=tel?seloTel(ctx,F,c,tel,kt,lw?W*.44:lim):null, tw=z?z.w:0; const sobra=lw+tw+(lw&&tw?vao:0); if(sobra>lim){ const k=(lim-vao)/(lw+tw); lw*=k; lh*=k; if(z) tw*=k; }
    const x=W/2-(lw+tw+(lw&&tw?vao:0))/2;
    if(lg) porLogo(ctx,lg,{x,y:y-lh/2,w:lw,h:lh});
    else if(guia){ ctx.save(); ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=3; ctx.setLineDash([12,9]); ctx.strokeRect(x+1.5,y-lh/2+1.5,lw-3,lh-3); ctx.restore(); linha(ctx,'LOGO',x+lw/2,y,{peso:600,s:h*.26,esp:.02,max:lw*.8,fill:'rgba(255,255,255,.7)'}); }
    if(tel) porTelefone(ctx,F,c,tel,x+lw+(lw?vao:0),y,kt,tw+.5,false);
  }
  // ---------- faixa de patrocinadores (opcional) ----------
  // Ligada, o banner inteiro sobe um pouco: tudo que é altura encolhe na mesma proporção e a faixa ocupa o pé.
  // Desligada a pedido do Pedro em 26/12. O código fica aqui, sem aparecer; para voltar, FAIXA_LIGADA=true e tirar o hidden da área na página.
  const FAIXA_LIGADA=false, temFaixa=c=>FAIXA_LIGADA&&!!(c&&c.faixa&&(c.patroc||[]).length), alturaFaixa=H=>Math.round(H*(H>1600?.070:H>1200?.082:.088));
  // sem logo e sem telefone, jogadores, escudos e nomes crescem até o pé do banner em vez de sobrar escuro
  function encher(F,c){ if(c&&(c.logo||c.telefone||c.guia)) return F; const k=(F.cliente.y+F.cliente.h*.30)/(F.cliente.y-F.cliente.h*.80), fixo=['x','xE','xD','dx','teto','w','h'], r=(o,topo)=>{ if(Array.isArray(o)) return o.map(v=>v*k); const n={}; for(const [a,v] of Object.entries(o)) n[a]=typeof v==='number'?((topo?fixo:['x','dx']).includes(a)?v:v*k):v&&typeof v==='object'?r(v):v; return n; }; const n=r(F,true); n.arq=F.arq; n.comp={...F.comp,y:F.comp.y*1.05,h:F.comp.h*1.04}; return n; }
  function folga(F,c,H=F.h){ if(!temFaixa(c)) return F; const k=(H-alturaFaixa(H))/H, fixo=['x','xE','xD','dx','teto','w'], r=(o,topo)=>{ if(Array.isArray(o)) return o.map(v=>typeof v==='number'?v*k:v); const n={}; for(const [a,v] of Object.entries(o)) n[a]=typeof v==='number'?(fixo.includes(a)||(topo&&a==='h')?v:v*k):v&&typeof v==='object'?r(v):v; return n; }; return r(F,true); }
  function apagada(img){ if(img._tom) return img._tom; let r='normal'; try{ const c=ctxDe(tela(40,40)); caber(c,img,20,20,40,40,false); const p=c.getImageData(0,0,40,40).data; let n=0,l=0,vazio=0; for(let i=0;i<p.length;i+=4){ if(p[i+3]<120){ vazio++; continue; } n++; l+=.3*p[i]+.59*p[i+1]+.11*p[i+2]; } const b=limites(img), area=Math.min(b.w/b.h,b.h/b.w)*1600; if(n>area*.96) r='cheia'; else if(l/n<92) r='escura'; }catch(e){} return img._tom=r; } // cheia: sem transparência, entra num cartão; escura: ganha um fio claro
  function patrocinadores(ctx,W,H,c,k){ if(!temFaixa(c)) return; const h=alturaFaixa(H), y=H-h, ls=c.patroc.slice(0,8), n=ls.length, mg=W*.05, vao=W*.028, meio=y+h*.53; ctx.save(); ctx.fillStyle='rgba(5,6,9,.90)'; ctx.fillRect(0,y,W,h); const g=ctx.createLinearGradient(0,0,W,0); g.addColorStop(0,cor(k,0)); g.addColorStop(.5,k); g.addColorStop(1,cor(k,0)); ctx.shadowColor=k; ctx.shadowBlur=14; ctx.fillStyle=g; ctx.fillRect(0,y-1.5,W,3); ctx.restore();
    // mesma área para todas, sem esticar: logo comprida fica mais baixa, logo quadrada mais estreita
    const cel=(W-2*mg-vao*(n-1))/n, t=ls.map(i=>{ const b=limites(i), r=b.w/b.h, a=h*.66; let w=Math.sqrt(a*a*2.3*r), z=w/r; const q=Math.min(1,h*.72/z,Math.max(cel,W*.20)/w); return {i,w:w*q,z:z*q}; }); let tot=t.reduce((s,x)=>s+x.w,0)+vao*(n-1); if(tot>W-2*mg){ const q=(W-2*mg-vao*(n-1))/(tot-vao*(n-1)); t.forEach(x=>{ x.w*=q; x.z*=q; }); tot=W-2*mg; }
    const folgaX=Math.min(W*.05,(W-2*mg-tot)/(n+1)); let x=W/2-(tot+folgaX*(n-1))/2; for(const p of t){ const tom=apagada(p.i); if(tom==='cheia'){ const e=h*.05; ctx.fillStyle='#fff'; ctx.beginPath(); const X=x-e,Y=meio-p.z/2-e,A=p.w+2*e,B=p.z+2*e,R=h*.09; ctx.moveTo(X+R,Y); ctx.arcTo(X+A,Y,X+A,Y+B,R); ctx.arcTo(X+A,Y+B,X,Y+B,R); ctx.arcTo(X,Y+B,X,Y,R); ctx.arcTo(X,Y,X+A,Y,R); ctx.save(); ctx.clip(); caber(ctx,p.i,x+p.w/2,meio,p.w+2*e,p.z+2*e,false); ctx.restore(); } else if(tom==='escura') comFio(ctx,p.i,x+p.w/2,meio,p.w,p.z,2.5); else caber(ctx,p.i,x+p.w/2,meio,p.w,p.z,false); x+=p.w+vao+folgaX; } }
  function quebrar(t){ const p=t.split(' '); if(p.length<2||t.length<12) return [t]; let m=[t],b=1e9; for(let i=1;i<p.length;i++){ const a=p.slice(0,i).join(' '),c=p.slice(i).join(' '),n=Math.max(a.length,c.length); if(n<b){b=n;m=[a,c];} } return m; }
  function linhaCanais(ctx,ls,F){
    let s=F.canais.s, w, gap; const f=()=>{ ctx.font=`700 ${s}px ${FONTE}`; };
    for(;;s--){ f(); gap=s*.75; w=ls.map(t=>ctx.measureText(t).width); if(w.reduce((a,b)=>a+b,0)+gap*(ls.length-1)<=F.w*.84||s<16) break; }
    let x=F.w/2-(w.reduce((a,b)=>a+b,0)+gap*(ls.length-1))/2; ctx.fillStyle='#e9eae9'; ctx.textAlign='left';
    ls.forEach((t,i)=>{ ctx.fillText(t,x,F.canais.y+s*.33); x+=w[i]+gap; });
  }
  return { FORMATOS, FUNDOS, MODELOS, modelosPara, novoFundo, fundoExtra, desenhar, medir, marcarRosto,
    util:{ tela, ctxDe, escala, reduzido, macio, comSombra, cor, corDeLuz, rgb, fonte, linha, escrever, larguraTexto, jogador, fundo, temCor, cenaNoJogador, contorno, brilho, caber, temCor, granulado, espacoCliente, linhaCanais, quebrar, comecar, halo:()=>{HALO=true;}, zona, rostos, cobre, lugares, chao, semEsticar, corpoDe, noite, sombraDoTexto, acender, viva, funda, acabamento, comFio, brasao, misturar, brilhoDe, medidaDe:limites, marcaSolta, porLogo, porTelefone, seloTel, fechar, semMarca, folga, patrocinadores } };
})();
