/* Quasar Studio: amostras prontas, embaixo do mosaico.
   const a = QuasarAmostras(elemento, {titulo, itens, rolagem, aoAbrir(), aoFechar()});
   itens: [{nome, tipo, l, a, img, video, videoGrande}]   l e a = largura e altura da arte
   Vídeo sempre sem som; só baixa e roda quando está na tela. rolagem = quem rola a página (o Início). */
(function(){
'use strict';
const seta=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`, ESQ='M15 5l-7 7 7 7', DIR='M9 5l7 7-7 7', CIMA='M5 15l7-7 7 7', X='M6 6l12 12M18 6L6 18', CURVA='cubic-bezier(.16,.9,.24,1)';
const texto=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
window.QuasarAmostras=function(raiz,op){
  const I=op.itens, R=op.rolagem, calmo=()=>matchMedia('(prefers-reduced-motion:reduce)').matches, poupa=navigator.connection&&navigator.connection.saveData, parado=()=>calmo()||poupa;
  raiz.classList.add('amostras');
  raiz.innerHTML=`<svg class="am-risco" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="100" x2="100" y2="0"/></svg><button type="button" class="am-orelha" aria-expanded="false"><span>${texto(op.titulo||'Amostras prontas')}</span>${seta(CIMA)}</button><div class="am-faixa" role="group" aria-label="${texto(op.titulo||'Amostras prontas')}">`+
    I.map((s,i)=>`<button type="button" class="am-item" data-i="${i}" aria-label="Ampliar ${texto(s.nome)}, ${texto(s.tipo)}"><span class="am-arte" style="aspect-ratio:${s.l}/${s.a}"><img alt="" src="${s.img}" width="${s.l}" height="${s.a}" loading="lazy" decoding="async" draggable="false">${s.video?'<video muted loop playsinline preload="none" tabindex="-1" aria-hidden="true"></video>':''}</span><span class="am-nome">${texto(s.nome)}<small>${texto(s.tipo)}</small></span></button>`).join('')+
    `</div><div class="am-setas"><button type="button" class="am-seta antes" aria-label="Amostras anteriores">${seta(ESQ)}</button><button type="button" class="am-seta depois" aria-label="Próximas amostras">${seta(DIR)}</button></div>`;
  const palco=document.createElement('div'); palco.className='am-palco'; palco.hidden=true; palco.setAttribute('role','dialog'); palco.setAttribute('aria-modal','true'); palco.setAttribute('aria-label','Amostra ampliada');
  palco.innerHTML=`<div class="am-escuro"></div><div class="am-peca"></div><p class="am-rotulo" aria-live="polite"></p><button type="button" class="am-seta antes" aria-label="Amostra anterior">${seta(ESQ)}</button><button type="button" class="am-seta depois" aria-label="Próxima amostra">${seta(DIR)}</button><button type="button" class="am-fechar" aria-label="Fechar">${seta(X)}</button>`; document.body.append(palco);
  const q=(s,e=raiz)=>e.querySelector(s), faixa=q('.am-faixa'), orelha=q('.am-orelha'), itens=[...raiz.querySelectorAll('.am-item')], artes=itens.map(b=>q('.am-arte',b)), escuro=q('.am-escuro',palco), rotulo=q('.am-rotulo',palco); let peca=q('.am-peca',palco), atual=-1, movendo=false;

  // ---------- a faixa: cada arte vira um pouco conforme sai do centro, como a dobra do mosaico ----------
  let conta=0; const inclina=()=>{ conta=0; if(calmo()) return; const W=faixa.clientWidth, x=faixa.scrollLeft; itens.forEach((b,i)=>{ const c=(b.offsetLeft+b.offsetWidth/2-x)/W-.5; if(Math.abs(c)<.95) artes[i].style.transform=`rotateY(${(-Math.max(-1,Math.min(1,c*1.5))*17).toFixed(2)}deg) scale(${(1-Math.min(1,Math.abs(c))*.05).toFixed(3)})`; }); };
  const pedir=()=>{ if(!conta) conta=requestAnimationFrame(inclina); };
  const [voltaF,segueF]=raiz.querySelectorAll('.am-setas .am-seta'), limites=()=>{ voltaF.disabled=faixa.scrollLeft<4; segueF.disabled=faixa.scrollLeft>faixa.scrollWidth-faixa.clientWidth-4; };
  faixa.addEventListener('scroll',()=>{ pedir(); limites(); },{passive:true}); addEventListener('resize',()=>{ pedir(); limites(); });
  const anda=d=>faixa.scrollBy({left:d*faixa.clientWidth*.7,behavior:calmo()?'auto':'smooth'}); voltaF.onclick=()=>anda(-1); segueF.onclick=()=>anda(1);
  // vídeo: só com mais da metade na tela
  const videos=artes.map(a=>q('video',a)), toca=(v,sim)=>{ if(!v) return; if(sim&&!parado()){ if(!v.src) v.src=I[+v.closest('.am-item').dataset.i].video; v.muted=true; const p=v.play(); if(p) p.then(()=>v.classList.add('roda')).catch(()=>{}); } else v.pause(); };
  const visto=new Set, olho=new IntersectionObserver(l=>l.forEach(e=>{ const v=q('video',e.target); e.isIntersecting?visto.add(v):visto.delete(v); toca(v,e.isIntersecting&&atual<0&&!document.hidden); }),{threshold:.55}); artes.forEach((a,i)=>{ if(videos[i]) olho.observe(a); });
  const vigia=()=>videos.forEach(v=>v&&toca(v,visto.has(v)&&atual<0&&!document.hidden)); document.addEventListener('visibilitychange',()=>{ vigia(); const v=q('video',peca); if(v&&atual>=0) document.hidden?v.pause():v.play().catch(()=>{}); });

  // ---------- a orelha: sobe e desce a folha ----------
  const alta=()=>R.scrollTop>R.clientHeight*.12, sobe=v=>R.scrollTo({top:v?R.scrollHeight:0,behavior:calmo()?'auto':'smooth'});
  orelha.onclick=()=>sobe(!alta()); R.addEventListener('scroll',()=>{ const v=alta(); if(raiz.classList.contains('alta')!==v){ raiz.classList.toggle('alta',v); orelha.setAttribute('aria-expanded',v); } },{passive:true});

  // ---------- amostra grande ----------
  function caixa(s){ const W=innerWidth,H=innerHeight, topo=W>H?16:68, base=W>H?16:96, lados=W>H?150:14, k=Math.min((W-lados*2)/s.l,(H-topo-base)/s.a), w=s.l*k, h=s.a*k; return {x:(W-w)/2,y:topo+(H-topo-base-h)/2,w,h}; }
  const em=(r,c)=>`translate(${r.x}px,${r.y}px) scale(${r.w/c.w},${r.h/c.h})`;
  function veste(p,s){ const c=caixa(s); p.style.width=c.w+'px'; p.style.height=c.h+'px'; p.style.transform=em(c,c); p.innerHTML=`<img alt="${texto(s.nome)}" src="${s.img}">`; if(s.video&&!parado()){ const v=document.createElement('video'); v.muted=true; v.loop=true; v.playsInline=true; v.src=s.videoGrande||s.video; v.addEventListener('playing',()=>v.classList.add('roda'),{once:true}); p.append(v); v.play().catch(()=>{}); } return c; }
  function legenda(){ const s=I[atual]; rotulo.innerHTML=`${texto(s.nome)}<small>${texto(s.tipo)}</small>`; q('.antes',palco).disabled=atual===0; q('.depois',palco).disabled=atual===I.length-1; }
  const onde=i=>{ const a=artes[i], g=a.style.transform; a.style.transform='none'; const r=a.getBoundingClientRect(); a.style.transform=g; return {x:r.left,y:r.top,w:r.width,h:r.height}; };
  async function abrir(i){ if(movendo||atual>=0) return; movendo=true; atual=i; vigia(); const de=onde(i), c=veste(peca,I[i]); palco.hidden=false; legenda(); artes[i].style.visibility='hidden'; if(op.aoAbrir) op.aoAbrir(i);
    const d=calmo()?1:440; escuro.animate([{opacity:0},{opacity:1}],{duration:d*.7}); [rotulo,...palco.querySelectorAll('button')].forEach(e=>e.animate([{opacity:0},{opacity:0,offset:.5},{opacity:1}],{duration:d})); await peca.animate([{transform:em(de,c)},{transform:em(c,c)}],{duration:d,easing:CURVA}).finished.catch(()=>{}); q('.am-fechar',palco).focus({preventScroll:true}); movendo=false; }
  async function fechar(){ if(movendo||atual<0) return; movendo=true; const i=atual, c=caixa(I[i]); itens[i].scrollIntoView({block:'nearest',inline:'center',behavior:'auto'}); inclina(); const para=onde(i), d=calmo()?1:340; if(op.aoFechar) op.aoFechar(i);
    escuro.animate([{opacity:1},{opacity:0}],{duration:d,fill:'forwards'}).id='fim'; [rotulo,...palco.querySelectorAll('button')].forEach(e=>e.style.opacity=0); await peca.animate([{transform:em(c,c)},{transform:em(para,c)}],{duration:d,easing:CURVA,fill:'forwards'}).finished.catch(()=>{});
    artes.forEach(a=>a.style.visibility=''); palco.hidden=true; palco.getAnimations({subtree:true}).forEach(a=>a.cancel()); [rotulo,...palco.querySelectorAll('button')].forEach(e=>e.style.opacity=''); peca.innerHTML=''; atual=-1; movendo=false; itens[i].focus({preventScroll:true}); vigia(); }
  async function passa(d,dx=0){ const n=atual+d; if(movendo||atual<0) return; if(n<0||n>=I.length){ volta(dx); return; } movendo=true; const velho=peca, a=caixa(I[atual]); artes[atual].style.visibility=''; atual=n; peca=document.createElement('div'); peca.className='am-peca'; const c=veste(peca,I[n]); velho.after(peca); legenda(); const W=innerWidth, t=calmo()?1:360;
    velho.animate([{transform:`translate(${a.x+dx}px,${a.y}px)`},{transform:`translate(${a.x-d*W}px,${a.y}px) rotate(${-d*3}deg)`}],{duration:t,easing:CURVA,fill:'forwards'}); await peca.animate([{transform:`translate(${c.x+d*W+dx}px,${c.y}px) rotate(${d*3}deg)`},{transform:em(c,c)}],{duration:t,easing:CURVA}).finished.catch(()=>{}); velho.remove(); artes[n].style.visibility='hidden'; movendo=false; }
  const volta=dx=>{ const c=caixa(I[atual]); peca.style.transform=em(c,c); if(dx) peca.animate([{transform:`translate(${c.x+dx}px,${c.y}px)`},{transform:em(c,c)}],{duration:240,easing:CURVA}); };
  itens.forEach((b,i)=>b.onclick=()=>abrir(i)); q('.am-fechar',palco).onclick=()=>fechar(); q('.antes',palco).onclick=()=>passa(-1); q('.depois',palco).onclick=()=>passa(1);
  // arrastar: lado troca, para baixo fecha, toque fora fecha
  let p0=null; palco.addEventListener('pointerdown',e=>{ if(e.target.closest('button')||movendo) return; p0={x:e.clientX,y:e.clientY,id:e.pointerId,fora:!e.target.closest('.am-peca')}; });
  palco.addEventListener('pointermove',e=>{ if(!p0||e.pointerId!==p0.id||movendo) return; const dx=e.clientX-p0.x, c=caixa(I[atual]); if(Math.abs(dx)>6) peca.style.transform=`translate(${c.x+dx}px,${c.y}px)`; });
  const solta=e=>{ if(!p0||movendo) return; const dx=e.clientX-p0.x, dy=e.clientY-p0.y, fora=p0.fora; p0=null; if(e.type==='pointercancel') return volta(0); if(Math.abs(dx)>Math.min(90,innerWidth*.18)) passa(dx<0?1:-1,dx); else if(Math.abs(dx)<8&&(dy>70||(fora&&Math.abs(dy)<8))) fechar(); else volta(dx); }; palco.addEventListener('pointerup',solta); palco.addEventListener('pointercancel',solta);
  palco.addEventListener('keydown',e=>{ if(e.key==='ArrowRight') passa(1); else if(e.key==='ArrowLeft') passa(-1); else if(e.key==='Tab'){ const b=[...palco.querySelectorAll('button:not([disabled])')], k=b.indexOf(document.activeElement); e.preventDefault(); b[(k+(e.shiftKey?-1:1)+b.length)%b.length].focus(); } });
  addEventListener('resize',()=>{ if(atual>=0&&!movendo) { const c=caixa(I[atual]); peca.style.width=c.w+'px'; peca.style.height=c.h+'px'; peca.style.transform=em(c,c); } });
  requestAnimationFrame(()=>{ inclina(); limites(); });
  return {abrir,fechar,subir:()=>sobe(true),descer:()=>sobe(false),get aberta(){ return atual; }};
};
})();
