// Entrada do Quasar Studio. Demonstração: nenhuma chamada de rede leva e-mail ou senha, e nada é guardado.
{
  const $=i=>document.getElementById(i), B=document.body, R=document.documentElement;
  const calmo=()=>B.classList.contains('parado')||matchMedia('(prefers-reduced-motion:reduce)').matches;
  const pe=()=>B.classList.contains('pe');
  const espera=ms=>new Promise(r=>setTimeout(r,ms));
  const imagem=async(src,dest,id)=>{ const i=new Image(); i.alt=''; i.src=src; try{ await i.decode(); }catch{ return null; } if(dest) dest.prepend(i); return i; };
  const px=v=>v.toFixed(2);

  // ---------- data do dia e código de barras ----------
  { const d=new Date(), f=o=>d.toLocaleDateString('pt-BR',o).replace('.','').slice(0,3); $('data').innerHTML=`<span>${f({weekday:'short'})}</span><b>${d.getDate()}</b><span>${f({month:'short'})}</span>`; }
  const larg=[2,1,3,1,1,2,1,4,1,2,1,1,3,2,1,1,2,3,1,1,4,1,2,1,3,1,1,2,1,2], vao=[1,2,1,1,2,1,2,1,1,2,1,2,1,1,2,1,1,2,1,1,1,2,1,2,1,2,1,1,2,0];
  { let x=0; const r=larg.map((l,i)=>{ const s=`<rect x="${x}" width="${l}" height="40"/>`; x+=l+vao[i]; return s; }).join(''); $('barras').innerHTML=`<svg viewBox="0 0 ${x} 40" preserveAspectRatio="none">${r}</svg>`; }
  const barras=[...$('barras').querySelectorAll('rect')], emailOk=v=>/^\S+@\S+\.\S{2,}$/.test(v.trim());
  function acender(n){ barras.forEach((b,i)=>b.classList.toggle('on',i<n)); }
  function progresso(){ const e=$('email').value, s=$('senha').value, m=barras.length/2; acender((emailOk(e)?m:Math.min(m-3,e.length))+Math.min(m,Math.ceil(s.length*m/6))); }

  // ---------- desenho do ingresso ----------
  // canto cortado em cima à esquerda e embaixo à direita, como os painéis dos banners; picote inclinado como o corte de energia
  const INC=.135; let geo={};
  function recortar(){
    const W=$('corpo').offsetWidth, H=$('corpo').offsetHeight, em=parseFloat(getComputedStyle(B).fontSize); if(!W||!H) return;
    const c=em*1.35, r=6, N=em*.62, f=em*.2, passo=em*.82, P=pe(); let a,b;
    if(P){ const y=$('canhoto').querySelector('.verso').offsetHeight, i=W*.028; a=[0,y+i/2]; b=[W,y-i/2]; } else { const x=W-em*12.1, i=H*INC; a=[x+i/2,0]; b=[x-i/2,H]; }
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]), u=[(b[0]-a[0])/L,(b[1]-a[1])/L], p=(d)=>`${px(a[0]+u[0]*d)},${px(a[1]+u[1]*d)}`;
    const n=Math.floor((L-2*N-passo)/passo), ini=(L-(n-1)*passo)/2, furos=[...Array(n)].map((_,i)=>ini+i*passo);
    const ida=furos.map(d=>`L${p(d-f)}A${f} ${f} 0 0 0 ${p(d+f)}`).join(''), vinda=[...furos].reverse().map(d=>`L${p(d+f)}A${f} ${f} 0 0 0 ${p(d-f)}`).join(''), A=q=>`A${N} ${N} 0 0 0 ${q}`;
    const canto={se:`L${px(W)},${px(H-c)}L${px(W-c)},${px(H)}`, so:`L${r},${px(H)}A${r} ${r} 0 0 1 0,${px(H-r)}`, no:`L0,${px(c)}L${px(c)},0`, ne:`L${px(W-r)},0A${r} ${r} 0 0 1 ${px(W)},${r}`};
    const corpo=P?`M0,${px(a[1]+N)}${A(p(N))}${ida}L${p(L-N)}${A(`${px(W)},${px(b[1]+N)}`)}${canto.se}${canto.so}Z`:`M${px(c)},0L${px(a[0]-N)},0${A(p(N))}${ida}L${p(L-N)}${A(`${px(b[0]-N)},${px(H)}`)}${canto.so}${canto.no}Z`;
    const canhoto=P?`M${px(c)},0${canto.ne}L${px(W)},${px(b[1]-N)}${A(p(L-N))}${vinda}L${p(N)}${A(`0,${px(a[1]-N)}`)}${canto.no}Z`:`M${px(a[0]+N)},0${canto.ne}${canto.se}L${px(b[0]+N)},${px(H)}${A(p(L-N))}${vinda}L${p(N)}${A(`${px(a[0]+N)},0`)}Z`;
    // borda: contorno de fora menos o mesmo contorno um fio para dentro
    const volta=t=>{ const k=c-t*.6, Q=N+t, m=Math.sqrt(Math.max(0,Q*Q-t*t)), q=Math.max(1,r-t), x0=t,y0=t,x1=W-t,y1=H-t, arco=s=>`A${px(Q)} ${px(Q)} 0 0 0 ${s}`;
      const topo=P?'':`L${px(a[0]-m)},${y0}${arco(`${px(a[0]+m)},${y0}`)}`, pes=P?'':`L${px(b[0]+m)},${y1}${arco(`${px(b[0]-m)},${y1}`)}`, dir=P?`L${x1},${px(b[1]-m)}${arco(`${x1},${px(b[1]+m)}`)}`:'', esq=P?`L${x0},${px(a[1]+m)}${arco(`${x0},${px(a[1]-m)}`)}`:'';
      return `M${px(x0+k)},${y0}${topo}L${px(x1-q)},${y0}A${q} ${q} 0 0 1 ${x1},${px(y0+q)}${dir}L${x1},${px(y1-k)}L${px(x1-k)},${y1}${pes}L${px(x0+q)},${y1}A${q} ${q} 0 0 1 ${x0},${px(y1-q)}${esq}L${x0},${px(y0+k)}Z`; };
    const fio=`path(evenodd,"${volta(0)}${volta(Math.max(1.5,em*.1))}")`; document.querySelectorAll('.fio').forEach(e=>e.style.clipPath=fio);
    $('corpo').style.clipPath=`path("${corpo}")`; $('canhoto').style.clipPath=`path("${canhoto}")`;
    const cx=(a[0]+b[0])/2, cy=(a[1]+b[1])/2; geo={corte:`translate(${px(cx-140)}px,${px(cy-500)}px) rotate(${(Math.atan2(u[1],u[0])*180/Math.PI-90).toFixed(2)}deg)`,s:L*1.1/1000,larg:Math.min(1.1,em/15),em,P};
  }
  new ResizeObserver(recortar).observe($('corpo'));

  let camadas=null, tempoTunel=0, ritmo=0;
  // ---------- tamanho da tela ----------
  let ultimaLargura=innerWidth;
  function arrumar(){ if(B.classList.contains('digitando')&&innerWidth===ultimaLargura) return; const era=pe(); ultimaLargura=innerWidth; medir(); B.classList.toggle('pe',R.dataset.pe==='1'); B.classList.toggle('baixa',R.dataset.baixa==='1'&&!pe()); recortar(); if(era!==pe()){ camadas=null; videoDe=''; videoOk=false; videoVem=null; plano(); } }
  addEventListener('resize',arrumar);

  // ---------- imagens: primeiro a cena pronta, depois as profundidades e a chegada ----------
  const sf=()=>pe()?'-pe':'';
  async function plano(){ const n=sf(), i=await imagem(`img/tunel${n}.webp`); if(!i||n!==sf()) return; i.style.cssText='position:absolute;inset:0;width:100%;height:100%'; $('plano').replaceChildren(i); tempoTunel=performance.now(); $('plano').dataset.ok=1; (window.requestIdleCallback||(f=>setTimeout(f,300)))(()=>preparar()); }

  function preparar(){ return camadas??=(async()=>{ const n=sf(); $('placa').src='img/placa.webp'; $('jogadores').src='img/jogadores.webp'; $('corte').src='img/corte.webp';
    const [b,g]=await Promise.all([imagem(`img/boca${n}.webp`),imagem(`img/campo${n}.webp`),...['placa','jogadores','corte'].map(i=>$(i).decode().catch(()=>{}))]); if(!b||!g||n!==sf()){ camadas=null; return false; }
    $('boca').replaceChildren(b); $('gramado').replaceChildren(g); if(matchMedia('(hover:hover) and (pointer:fine)').matches&&!calmo()) $('cena').classList.add('fundo3'); fila(); videoVem=buscarVideo(); return true; })(); }
  const jogos=[['flamengo-palmeiras','Flamengo x Palmeiras'],['villa-leeds','Aston Villa x Leeds'],['lista','Jogos do dia'],['newcastle-city','Newcastle x Manchester City'],['hull-liverpool','Hull x Liverpool'],['spurs-bournemouth','Tottenham x Bournemouth'],['ipswich-brentford','Ipswich x Brentford']];
  function fila(){ if($('fila').children.length) return; jogos.forEach(([a,n],i)=>{ const l=document.createElement('li'), m=new Image(640,800); m.alt=`Banner ${n}`; m.decoding='async'; if(i>4) m.loading='lazy'; m.src=`img/b-${a}.webp`; l.append(m); $('fila').append(l); }); }

  // ---------- vídeo da corrida ----------
  // Baixa só depois do login na tela; se não chegar a tempo, vale a animação do túnel.
  const VIDEOS={deitado:'video/corrida.mp4',pe:'video/corrida-pe.mp4'}, CORRIDA={inicio:.08,dura:2.85,ritmo:1.2}; // segundos do vídeo que entram e velocidade
  const corrida=$('corrida'); let videoDe='', videoOk=false, videoVem=null;
  function porVideo(url,nome){ if(videoDe===nome) return Promise.resolve(videoOk); videoDe=nome; videoOk=false; if(!url) return Promise.resolve(false); return new Promise(ok=>{ const fim=v=>{ videoOk=v; ok(v); }; corrida.oncanplaythrough=corrida.onloadeddata=corrida.onloadedmetadata=()=>fim(true); // o arquivo já está inteiro na memória
     corrida.onerror=()=>fim(false); corrida.preload='auto'; corrida.src=url; corrida.load(); }); }
  async function buscarVideo(){ const q=pe()?'pe':'deitado', a=VIDEOS[q]; if(!a||calmo()||navigator.connection?.saveData) return; try{ const r=await fetch(a); if(!r.ok) return; const b=await r.blob(); if(q===(pe()?'pe':'deitado')) await porVideo(URL.createObjectURL(b),q); }catch{ /* fica a animação do túnel */ } }
  // toca já no primeiro quadro; devolve falso se o aparelho não deixar
  async function tocar(){ if(!videoOk) return false; try{ corrida.muted=true; corrida.playbackRate=CORRIDA.ritmo; corrida.currentTime=CORRIDA.inicio; await Promise.race([corrida.play(),espera(700).then(()=>{ throw 0; })]); return true; }catch{ corrida.pause(); return false; } }

  // profundidade ao mexer o mouse, só no computador; ao entrar, o túnel volta ao lugar exato para o vídeo assumir sem salto
  let centrar=()=>{};
  if(matchMedia('(hover:hover) and (pointer:fine)').matches){ let x=0,y=0,ax=0,ay=0,vivo=0; const anda=()=>{ ax+=(x-ax)*.08; ay+=(y-ay)*.08; $('jogadores').style.translate=`${px(ax*-5)}px ${px(ay*-2)}px`; $('boca').style.translate=`${px(ax*-13)}px ${px(ay*-6)}px`; vivo=Math.abs(x-ax)+Math.abs(y-ay)>.004&&B.dataset.tela==='entrada'?requestAnimationFrame(anda):0; };
    const lentes=(b,p)=>{ $('boca').style.scale=b; $('placa').style.scale=p; }; ['boca','placa'].forEach(i=>$(i).style.transition='scale .7s ease'); const abre=()=>lentes('1.022','1.045'); abre(); centrar=()=>{ x=y=0; lentes('1','1'); vivo||=requestAnimationFrame(anda); }; addEventListener('pointermove',e=>{ if(calmo()||B.dataset.tela!=='entrada'||B.dataset.fase) return; abre(); x=e.clientX/innerWidth*2-1; y=e.clientY/innerHeight*2-1; vivo||=requestAnimationFrame(anda); },{passive:true}); }

  // ---------- estados ----------
  const recado=(id,t,dica)=>{ const r=$(id); r.textContent=t; r.classList.toggle('dica',!!dica); };
  const erro=(campo,rec,t)=>{ $(campo).setAttribute('aria-invalid','true'); recado(rec,t); };
  const limpar=()=>{ ['email','senha','email2'].forEach(i=>$(i).removeAttribute('aria-invalid')); ['rEmail','rSenha','rEmail2'].forEach(i=>recado(i,'')); };
  function fase(f){ B.dataset.fase=f; if(f) centrar(); $('ingresso').setAttribute('aria-busy',f==='conferindo'); $('entrar').querySelectorAll('span').forEach(s=>{ const a=s.dataset.b===f; s.classList.toggle('agora',a); s.setAttribute('aria-hidden',!a); }); ['email','senha'].forEach(i=>$(i).readOnly=!!f); }
  function tremer(){ if(calmo()) return; const p=$('porta'); p.classList.remove('treme'); p.offsetWidth; p.classList.add('treme'); }
  function conferir(){ limpar(); const e=$('email').value.trim(), s=$('senha').value; let foco=''; if(!s){ erro('senha','rSenha','Digite a senha.'); foco='senha'; } if(!e){ erro('email','rEmail','Digite o e-mail.'); foco='email'; } else if(!emailOk(e)){ erro('email','rEmail','E-mail incompleto. Confira o @ e o final.'); foco='email'; } if(foco) $(foco).focus(); return !foco; }
  let vez=0; // cada tentativa tem um número: trocar de estado no meio cancela a anterior
  async function entrar(){ if(B.dataset.fase||B.dataset.tela!=='entrada') return; const v=++vez; const pronto=preparar(); fase('conferindo'); await espera(calmo()?350:850); if(v!==vez) return; fase('liberado'); acender(99); await Promise.race([pronto,espera(6000)]); if(videoVem&&!calmo()) await Promise.race([videoVem,espera(1800)]); await espera(calmo()?350:260); if(v!==vez) return; document.activeElement?.blur(); chegar(); }
  $('ingresso').addEventListener('submit',e=>{ e.preventDefault(); if($('acesso').classList.contains('fora')) return mandar(); if(conferir()) entrar(); });
  $('ingresso').addEventListener('input',e=>{ if(e.target.type==='checkbox') return; progresso(); if(e.target.hasAttribute('aria-invalid')){ e.target.removeAttribute('aria-invalid'); recado(e.target.getAttribute('aria-describedby'),''); } });
  $('email').addEventListener('keydown',e=>{ if(e.key==='Enter'&&!$('senha').value){ e.preventDefault(); $('senha').focus(); } });
  $('senha').addEventListener('keyup',e=>{ if(!e.getModifierState||$('senha').hasAttribute('aria-invalid')) return; recado('rSenha',e.getModifierState('CapsLock')?'Caps Lock ligado.':'',true); });
  $('ver').addEventListener('click',()=>{ const v=$('senha').type==='password'; $('senha').type=v?'text':'password'; $('ver').setAttribute('aria-pressed',v); $('ver').setAttribute('aria-label',v?'Esconder a senha':'Mostrar a senha'); });
  // controle remoto da TV e teclado: setas para cima e para baixo andam entre os campos
  $('ingresso').addEventListener('keydown',e=>{ const d={ArrowDown:1,ArrowUp:-1}[e.key]; if(!d) return; const l=[...$('ingresso').querySelectorAll('input,button')].filter(x=>!x.closest('.fora')&&x.id!=='ver'), i=l.indexOf(document.activeElement); if(i<0||!l[i+d]) return; e.preventDefault(); l[i+d].focus(); });

  const lado=q=>{ limpar(); const r=q==='recuperar'; $('acesso').classList.toggle('fora',r); $('recuperar').classList.toggle('fora',!r); $('acesso').setAttribute('aria-hidden',r); $('recuperar').setAttribute('aria-hidden',!r); if(r){ $('rTexto').textContent='Digite o e-mail da sua conta. Você recebe um link para criar outra senha.'; $('mandar').hidden=false; $('email2').closest('.campo').hidden=false; $('email2').value=$('email').value; } };
  function mandar(){ limpar(); if(!emailOk($('email2').value)){ erro('email2','rEmail2','Digite o e-mail completo.'); $('email2').focus(); return; } $('rTexto').textContent='Se existir uma conta com esse e-mail, o link chega em alguns minutos. Olhe também a caixa de spam. (Na demonstração, nada foi enviado.)'; $('mandar').hidden=true; $('email2').closest('.campo').hidden=true; $('volta').focus(); }
  const toque=matchMedia('(pointer:coarse)').matches; B.classList.toggle('toque',toque);
  $('esqueci').addEventListener('click',()=>{ lado('recuperar'); if(!toque) $('email2').focus(); }); $('volta').addEventListener('click',()=>{ lado('acesso'); if(!toque) $('email').focus(); }); $('mandar').addEventListener('click',mandar);

  // ---------- teclado do celular: sobe o ingresso e deixa só os campos ----------
  if(toque){ let solta; const campo=e=>e&&e.matches&&e.matches('.caixa input'); const poe=v=>{ if(B.classList.contains('digitando')===v) return; const p=$('porta'), antes=p.getBoundingClientRect().top; B.classList.toggle('digitando',v); $('entrada').scrollTop=0; recortar(); const d=antes-p.getBoundingClientRect().top; if(!calmo()&&Math.abs(d)>2) p.animate([{transform:`translateY(${d}px)`},{transform:'none'}],{duration:260,easing:'cubic-bezier(.16,.9,.24,1)'}); };
    addEventListener('focusin',e=>{ if(campo(e.target)&&pe()){ clearTimeout(solta); poe(true); } }); addEventListener('focusout',()=>{ clearTimeout(solta); solta=setTimeout(()=>{ if(!campo(document.activeElement)&&!B.dataset.fase) poe(false); },260); }); }

  // ---------- a entrada: picote, túnel, estádio aceso, banners ----------
  let anims=[];
  function pousar(){ anims.forEach(a=>a.cancel()); anims=[]; corrida.pause(); $('pular').hidden=true; B.dataset.tela='campo'; ['ap0','ap1','ap2'].forEach(i=>$(i).style.opacity=0); fase(''); $('tituloDia').focus({preventScroll:true}); }
  // quanto o vídeo precisa crescer para cobrir a tela inteira, em qualquer formato de tela
  function cobre(){ const v=corrida.getBoundingClientRect(), t=$('cena').getBoundingClientRect(), ox=v.width*(pe()?.532:.742), oy=v.height*(pe()?.346:.528); if(!v.width||!v.height) return 1.03; const X=v.left-t.left+ox, Y=v.top-t.top+oy;
    return Math.max(1.03,1.01*Math.max(X/ox,(t.width-X)/(v.width-ox),Y/oy,(t.height-Y)/(v.height-oy))); }
  async function chegar(){ fila(); const video=!calmo()&&await tocar(); if(B.dataset.fase!=='liberado') return corrida.pause(); $('fila').scrollLeft=0; ['ap0','ap1','ap2'].forEach(i=>$(i).style.opacity='');
    if(calmo()){ B.dataset.tela='voo'; const c=[$('cena'),$('entrada')].map(e=>e.animate([{opacity:1},{opacity:0}],{duration:220,fill:'both'})); await Promise.all(c.map(a=>a.finished)); c.forEach(a=>a.cancel()); return pousar(); }
    const prontas=$('gramado').firstChild&&$('boca').firstChild; if(prontas) $('cena').classList.add('fundo3');
    const P=pe(), e=geo.em||16, de=(()=>{ const r=document.createRange(); r.selectNodeContents($('logoIngresso')); return (r.getBoundingClientRect?r:$('logoIngresso')).getBoundingClientRect(); })(); B.dataset.tela='voo'; $('pular').hidden=false;
    const A=(el,q,o)=>{ const a=(typeof el==='string'?$(el):el).animate(q,{fill:'both',easing:'linear',...o}); anims.push(a); return a; };
    // 1. a luz corre no picote e o canhoto é destacado
    const S=geo.s, l=geo.larg; A('corte',[{transform:`${geo.corte} scale(${l*.5},${S*.02})`,opacity:1},{transform:`${geo.corte} scale(${l},${S})`,opacity:1,offset:.5,easing:'ease-out'},{transform:`${geo.corte} scale(${l*2.1},${S*1.12})`,opacity:0}],{duration:460,easing:'cubic-bezier(.3,0,.2,1)'});
    const some='cubic-bezier(.6,0,.9,.55)';
    A('canhoto',P?[{transform:'none'},{transform:`translate(${.2*e}px,${-.9*e}px) rotate(-3deg)`,offset:.34,easing:some},{transform:`translate(${3*e}px,${-15*e}px) rotate(-13deg) scale(1.35)`,opacity:.9,offset:.86},{transform:`translate(${4*e}px,${-19*e}px) rotate(-16deg) scale(1.5)`,opacity:0}]:[{transform:'none'},{transform:`translate(${1.1*e}px,${-.3*e}px) rotate(4deg)`,offset:.34,easing:some},{transform:`translate(${17*e}px,${-6*e}px) rotate(17deg) scale(1.5)`,opacity:.9,offset:.86},{transform:`translate(${22*e}px,${-8*e}px) rotate(21deg) scale(1.7)`,opacity:0}],{delay:170,duration:680});
    A('corpo',P?[{transform:'none'},{transform:`translateY(${.5*e}px) rotate(.6deg)`,offset:.34,easing:some},{transform:`translate(${-2*e}px,${26*e}px) rotate(7deg) scale(1.3)`,opacity:.9,offset:.9},{transform:`translate(${-2*e}px,${30*e}px) rotate(8deg) scale(1.36)`,opacity:0}]:[{transform:'none'},{transform:`translate(${-.5*e}px,${.2*e}px) rotate(-1deg)`,offset:.34,easing:some},{transform:`translate(${-24*e}px,${9*e}px) rotate(-12deg) scale(1.5)`,opacity:.9,offset:.86},{transform:`translate(${-30*e}px,${12*e}px) rotate(-15deg) scale(1.65)`,opacity:0}],{delay:170,duration:720});
    A('nota',[{opacity:1},{opacity:0}],{duration:150});
    // 2. a câmera atravessa o túnel; quem está perto passa mais rápido do que quem está longe
    const durou=video?Math.min(CORRIDA.dura,(corrida.duration||4)-CORRIDA.inicio-.05)/CORRIDA.ritmo*1000:0, t=330, d=video?durou-t+170:1050, vai='cubic-bezier(.55,.02,.72,.42)';
    if(video){ // o vídeo assume enquanto o ingresso voa; por baixo o túnel some e, no fim, a luz do campo cobre a troca
      const k=cobre(), m=P?1.3:1.12;
      A(corrida,[{opacity:0,transform:'scale(1)'},{opacity:1,transform:`scale(${1+(k-1)*.25})`,offset:.08},{opacity:1,transform:`scale(${k})`,offset:.24},{opacity:1,transform:`scale(${k*m})`,offset:.93},{opacity:0,transform:`scale(${k*m*1.02})`}],{delay:60,duration:durou+90});
      [...(prontas?['boca','jogadores','placa']:[]),'plano'].forEach(i=>A(i,[{opacity:1},{opacity:0}],{delay:700,duration:60})); }
    else { // sem vídeo: a câmera balança como quem corre atrás dos jogadores
      const h=innerHeight*.011, passos=[0,1,-1,1,-1,1,-1,.5,0]; A('quadro',passos.map((p,i)=>({transform:`translate(${px(p*h*.45*Math.min(1,i/3))}px,${px(Math.abs(p)*h*Math.min(1,i/3)*(i%2?1:.35))}px)`,easing:'ease-in-out'})),{delay:t,duration:d});
    }
    if(video){} else if(prontas){ A('boca',[{transform:'scale(1)',opacity:1},{transform:'scale(3.6)',opacity:1,offset:.82},{transform:'scale(4.8)',opacity:0}],{delay:t,duration:d,easing:vai});
      A('jogadores',[{transform:'scale(1)',opacity:1},{transform:'scale(1.9) translateY(3%)',opacity:1,offset:.55},{transform:'scale(3.1) translateY(9%)',opacity:0,offset:.86},{transform:'scale(3.4) translateY(10%)',opacity:0}],{delay:t,duration:d,easing:vai});
      A('placa',[{transform:'scale(1)',opacity:1},{transform:'scale(1.12)',opacity:1,offset:.28},{transform:'scale(1.3)',opacity:0,offset:.62},{transform:'scale(1.4)',opacity:0}],{delay:t,duration:d,easing:vai}); }
    else A('plano',[{transform:'scale(1)',opacity:1},{transform:'scale(2.6)',opacity:1,offset:.7},{transform:'scale(3.4)',opacity:0}],{delay:t,duration:d,easing:vai});
    ['l1','l2'].forEach(i=>A(i,[{opacity:.85},{opacity:0}],{delay:t,duration:200}));
    A('gramado',[{transform:'scale(.915)'},{transform:'scale(1)'}],{delay:t,duration:d+900,easing:'cubic-bezier(.4,.1,.2,1)'});
    A('brilho',[{opacity:0},{opacity:0,offset:.3},{opacity:video?.85:.62,offset:.66},{opacity:0}],{delay:t+d-740,duration:990});
    // 3. os refletores acendem: lado azul, lado dourado, estádio inteiro
    const z=t+d-190; [['ap1','cl1',0],['ap2','cl2',150]].forEach(([a,c,q])=>{ A(a,[{opacity:1},{opacity:.1,offset:.12},{opacity:.75,offset:.3},{opacity:.05,offset:.42},{opacity:0}],{delay:z+q,duration:330}); A(c,[{opacity:0},{opacity:.9,offset:.14},{opacity:.2,offset:.32},{opacity:.75,offset:.44},{opacity:0}],{delay:z+q,duration:620}); });
    A('ap0',[{opacity:1},{opacity:0}],{delay:z+280,duration:180}); A('chao',[{opacity:0},{opacity:1}],{delay:z+200,duration:420});
    // 4. chegam o título e os banners; a logo sai do ingresso e pousa no topo
    const ate=$('logoTopo').getBoundingClientRect(), k=de.width/ate.width; A('logoTopo',P||!de.width?[{opacity:0},{opacity:1}]:[{transform:`translate(${de.left-ate.left}px,${de.top+de.height/2-ate.top-ate.height/2}px) scale(${k})`},{transform:'none'}],P?{delay:z+240,duration:260}:{delay:170,duration:900,easing:'cubic-bezier(.5,0,.15,1)'});
    A('sair',[{opacity:0},{opacity:1}],{delay:z+300,duration:240}); const ch='cubic-bezier(.16,.9,.24,1)'; [$('tituloDia'),$('tituloDia').nextElementSibling].forEach((x,i)=>A(x,[{opacity:0,transform:'translateY(34px)'},{opacity:1,transform:'none'}],{delay:z+260+i*50,duration:380,easing:ch}));
    [...$('fila').children].slice(0,7).forEach((x,i)=>A(x,[{opacity:0,transform:'translateY(90px)'},{opacity:1,transform:'none'}],{delay:z+320+i*55,duration:420,easing:ch}));
    { let n=0, t0=0; const conta=t=>{ t0||=t; n++; if(B.dataset.tela==='voo') requestAnimationFrame(conta); else if(t-t0>900) ritmo=Math.round((n-1)*1000/(t-t0)); }; requestAnimationFrame(conta); }
    const minhas=anims; Promise.all(anims.map(a=>a.finished)).then(()=>{ if(anims===minhas&&B.dataset.tela==='voo') pousar(); }).catch(()=>{}); }
  const pular=()=>{ if(B.dataset.tela==='voo'&&anims.length) anims.forEach(a=>a.finish()); };
  addEventListener('pointerdown',pular); addEventListener('keydown',e=>{ if(B.dataset.tela==='voo'&&!e.repeat) pular(); });

  function voltar(){ vez++; anims.forEach(a=>a.cancel()); anims=[]; corrida.pause(); $('pular').hidden=true; B.classList.remove('digitando','parado'); $('cena').classList.toggle('fundo3',!!$('boca').firstChild&&matchMedia('(hover:hover) and (pointer:fine)').matches); ['ap0','ap1','ap2'].forEach(i=>$(i).style.opacity=''); B.dataset.tela='entrada'; $('senha').value=''; $('senha').type='password'; $('ver').setAttribute('aria-pressed',false); fase(''); lado('acesso'); progresso(); recortar(); }
  $('sair').addEventListener('click',()=>{ voltar(); if(!toque) $('email').focus(); });

  // ---------- botão da demonstração ----------
  // tempos medidos no aparelho de quem abre; ficam só na tela
  const seg=ms=>(ms/1000).toFixed(1).replace('.',',');
  function medida(){ const f=performance.getEntriesByName?.('first-contentful-paint')[0]; $('medida').textContent=[f&&`Login na tela em ${seg(f.startTime)} s.`,tempoTunel&&`Túnel nítido em ${seg(tempoTunel)} s.`,ritmo&&`Entrada a ${ritmo} quadros por segundo.`].filter(Boolean).join(' '); }
  const menu=v=>{ if(v) medida(); $('lista').hidden=!v; $('testar').setAttribute('aria-expanded',v); };
  $('testar').addEventListener('click',()=>menu($('lista').hidden)); addEventListener('pointerdown',e=>{ if(!e.target.closest('#demo')) menu(false); }); addEventListener('keydown',e=>{ if(e.key==='Escape') menu(false); });
  const exemplo=()=>{ $('email').value='voce@exemplo.com.br'; $('senha').value='exemplo'; progresso(); };
  $('lista').addEventListener('click',e=>{ const q=e.target.dataset.e; if(!q) return; menu(false); voltar(); $('email').value=''; progresso();
    ({voo:()=>{ exemplo(); entrar(); },vazio:conferir,errada:async()=>{ exemplo(); const v=vez; fase('conferindo'); await espera(850); if(v!==vez) return; fase(''); erro('senha','rSenha','E-mail ou senha não conferem.'); $('email').setAttribute('aria-invalid','true'); tremer(); },conferindo:()=>{ exemplo(); fase('conferindo'); },liberado:()=>{ exemplo(); fase('liberado'); acender(99); },esqueci:()=>lado('recuperar'),parado:()=>{ B.classList.add('parado'); exemplo(); entrar(); }})[q](); });
  document.addEventListener('visibilitychange',()=>B.classList.toggle('escondido',document.hidden));

  recortar(); document.fonts?.ready.then(recortar); progresso(); plano();
}
