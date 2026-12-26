// A cena de Minha marca: os três monitores do estúdio ligados com banners de verdade e a logo do cliente acesa na parede.
// Tudo é medido em pontos da foto (1672 por 941). O vidro de cada monitor tem os cantos exatos, e o que fica na frente dele
// (caixas de som, microfone e cadeira) volta por cima, recortado da própria foto. Cada tela é pintada uma vez só, no ajudante (monitores.js), e depois fica parada.
const Estudio=(()=>{
  const VIDRO={ esq:[[268.5,238.5],[549.5,286.8],[544.2,495.9],[261,482]], meio:[[572,238.5],[1110.7,238.5],[1111,503.5],[572,503.5]], dir:[[1138.2,286],[1439.2,240.2],[1441.5,484.8],[1140.5,496.4]] };
  const TAM={ esq:[960,540], meio:[1180,580], dir:[960,540] }, PLACA={x:641,y:92,w:400,h:142}, FRENTE={x:240,y:408,w:1222,h:104};
  let casa=null, vez=0, feito='', luzes={}, t=0;
  const lona=(w,h)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; };

  function montar(plano){ feito=''; luzes={}; casa={plano,brilho:lona(418,235),placa:el('img',{alt:''})}; const so=PE?['meio']:['esq','meio','dir']; // no celular a foto só mostra o monitor do meio
    casa.brilho.className='brilho'; casa.placa.className='placa'; Object.assign(casa.placa.style,{left:PLACA.x+'px',top:PLACA.y+'px',width:PLACA.w+'px',height:PLACA.h+'px'}); plano.append(casa.brilho,casa.placa);
    for(const k of so){ const [w,h]=TAM[k], c=casa[k]=el('img',{className:'monitor',alt:''}); c.width=w; c.height=h; c.style.transform=matriz(w,h,VIDRO[k]); plano.append(c); }
    const f=el('img',{className:'frente',alt:'',src:'secoes/marca-frente.webp'}); Object.assign(f.style,{left:FRENTE.x+'px',top:FRENTE.y+'px',width:FRENTE.w+'px',height:FRENTE.h+'px'}); plano.append(f); }

  const trocar=async(i,u)=>{ const n=new Image; n.src=u; try{ await n.decode(); }catch(e){ return false; } const a=i.src; i.src=u; if(a.startsWith('blob:')) setTimeout(()=>URL.revokeObjectURL(a),2000); i.classList.add('acesa'); return true; };
  // a cor média da tela, mais viva: é a luz que ela joga na parede e na mesa
  function corDaTela(c){ const n=lona(6,4), x=n.getContext('2d',{willReadFrequently:true}); x.drawImage(c,0,0,6,4); let r=0,g=0,b=0; try{ const p=x.getImageData(0,0,6,4).data; for(let i=0;i<p.length;i+=4){ r+=p[i]; g+=p[i+1]; b+=p[i+2]; } }catch(e){ return [70,120,220]; } const M=Math.max(r,g,b,1), k=235/M; return [r,g,b].map(v=>Math.round(v*k)); }
  function acenderSala(){ const c=casa.brilho, x=c.getContext('2d'), k=.25; x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,c.width,c.height); x.setTransform(k,0,0,k,0,0); const forma=(q,e=0)=>{ const mx=(q[0][0]+q[1][0])/2, my=(q[0][1]+q[3][1])/2; x.beginPath(); q.forEach(([a,b])=>x.lineTo(a+Math.sign(a-mx)*e,b+Math.sign(b-my)*e)); x.closePath(); };
    for(const n in luzes){ const q=VIDRO[n], [r,g,b]=luzes[n]; for(const [s,a] of [[30,.42],[10,.40]]){ x.save(); x.shadowColor=`rgba(${r},${g},${b},${a})`; x.shadowBlur=s; x.shadowOffsetX=3000*k; x.translate(-3000,0); x.fillStyle='#000'; forma(q); x.fill(); x.restore(); } }
    x.globalCompositeOperation='destination-out'; for(const n in VIDRO){ forma(VIDRO[n],7); x.fill(); } const g=x.createLinearGradient(0,484,0,511); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(.6,'rgba(0,0,0,.8)'); g.addColorStop(1,'#000'); x.fillStyle=g; x.fillRect(0,484,1672,457); x.globalCompositeOperation='source-over'; }

  // ---------- juntar tudo ----------
  const comFotos=()=>{ const l=dia.itens.filter(i=>i.tipo==='jogo'), a=l.filter(i=>i.d.casa.foto&&i.d.fora.foto); return a.length?a:l; };
  async function pintarTela(k,v,quais){ const [W,H]=TAM[k], c=casa&&casa[k]; if(!c) return; const telas=quais.map(([it,f])=>pedido(it,{formato:f,chave:null,menor:f==='monitor'?[W,H]:f==='story'?[405,720]:f==='feed'?[576,720]:[600,600],q:.92}));
    const u=await trabalho(`monitor|${k}|${v}`,()=>urlDe({tipo:'monitor',d:{telas,W,H,lado:k==='esq'?-1:k==='dir'?1:0,larg:PE?W*.80:W,sobe:k==='meio'?.045:0,alto:k==='meio'?.83:.86},q:.92}),6); if(v!==vez||!u||!await trocar(c,u)||v!==vez) return; luzes[k]=corDaTela(c); acenderSala(); casa.brilho.classList.add('acesa'); }
  let vezLogo=0; async function porLetreiro(){ const p=casa.placa, l=cliente.logoUrl||''; if(l===p._de) return; p._de=l; const v=++vezLogo; if(!l) return p.classList.remove('acesa'); const u=await urlDe({tipo:'letreiro',d:{W:PLACA.w*2,H:PLACA.h*2}}); if(v===vezLogo&&u) trocar(p,u); }
  async function atualizar(){ if(est.sec!=='marca'||!casa||!casa.plano.isConnected) return; porLetreiro().catch(()=>0); if(dia.estado==='buscando'&&!dia.itens.length) return depois(500); const js=comFotos(), li=dia.lista, j=n=>js[n%js.length], F=js.length?js:filmes;
    const chave=[cliente.v||0,li?versao(li):'',...js.slice(0,4).map(versao)].join(); if(chave===feito) return; feito=chave; const v=++vez;
    const q=js.length?{ meio:PE?[[j(0),'story'],[li||j(1),'feed']]:[[j(2),'story'],[li||j(1),'feed'],[j(3),'quadrado']], esq:[[j(0),'monitor']], dir:[[j(1),'monitor']] }:{ meio:PE?[[F[0],'story'],[F[1],'feed']]:[[F[0],'story'],[F[1],'feed'],[F[2],'quadrado']], esq:[[F[3],'feed'],[F[3],'quadrado']], dir:[[F[4],'feed'],[F[4],'quadrado']] };
    for(const k of ['meio','esq','dir']){ if(v!==vez) return; await pintarTela(k,v,q[k]).catch(()=>0); } }
  // as fotos dos jogadores chegam aos poucos: espera assentar antes de repintar
  const depois=(ms=600)=>{ clearTimeout(t); t=setTimeout(atualizar,ms); };
  aoMudar.push(()=>est.sec==='marca'&&depois());
  return {montar,atualizar,depois}; })();
