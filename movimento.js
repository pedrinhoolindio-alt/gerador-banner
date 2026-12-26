// A escolha entre Imagem e Movimento no banner aberto. O vídeo é feito no próprio aparelho, por um ajudante que só liga quando alguém escolhe Movimento.
const Movimento=(()=>{
  const video=$('filme'), barra=$('andamento'), prontos=new Map(); let filmador=null, num=0, espera=null, vez=0, som=!!self.SOM_NO_VIDEO&&guarda.ler('som',true), atual=null;
  const existe='VideoEncoder' in self&&'VideoFrame' in self&&'OffscreenCanvas' in self, SVG=d=>`<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
  const LIGADO='M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05A4.47 4.47 0 0 0 16.5 12zM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06a9 9 0 0 0 0-17.54z', MUDO='M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zM19 12c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12a9 9 0 0 0-7-8.77v2.06A7 7 0 0 1 19 12zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a9 9 0 0 0 3.69-1.81L19.73 21 21 19.73 4.27 3zM12 4 9.91 6.09 12 8.18V4z', DENOVO='M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z';
  const bSom=$('somVideo'), bVer=el('button',{id:'verDeNovo',hidden:true}); bVer.innerHTML=SVG(DENOVO); bVer.setAttribute('aria-label','Ver de novo'); bVer.title='Ver de novo'; $('somVideo').after(bVer);
  const bNarrar=el('button',{id:'narrarVideo',hidden:true,textContent:'Narrar',onclick:()=>est.item&&window.Voz&&Voz.abrirParaJogo(est.item)}); bVer.after(bNarrar);
  const TIPOS=[['imagem','Imagem'],['movimento','Movimento']], pino=el('i'); $('modos').append(...TIPOS.map(([k,n])=>el('button',{textContent:n,id:'t_'+k,onclick:()=>escolher(k)})),pino);

  const temMov=it=>!!it&&it.tipo==='jogo'&&!it.esporte, ehVideo=it=>!!it&&it.tipo==='salvo'&&!!it.capa;
  function marcar(){ const it=est.item, m=emMov(it); $('modos').hidden=!temMov(it); $('modos').classList.toggle('dentro',!PE); const casa=PE?document.querySelector('main'):$('acoes'); if($('modos').parentNode!==casa) PE?casa.append($('modos')):$('formatos').after($('modos'));
    TIPOS.forEach(([k],i)=>{ $('t_'+k).setAttribute('aria-pressed',String((k==='movimento')===m)); if((k==='movimento')===m) pino.style.transform=`translateX(${i*100}%)`; }); $('baixar').textContent=m||ehVideo(it)?'Baixar vídeo':'Baixar banner'; bNarrar.hidden=!m||est.tela!=='detalhe'||!window.QuasarAcesso; bNarrar.textContent=it&&it._narracao?'Com narração':'Narrar'; bNarrar.classList.toggle('ativo',!!(it&&it._narracao)); botaoSom(); }
  function botaoSom(){ bSom.innerHTML=SVG(som?LIGADO:MUDO); const t=som?'Som ligado. Toque para tirar o som do vídeo':'Sem som. Toque para pôr o som no vídeo'; bSom.setAttribute('aria-label',t); bSom.title=t; }
  const lugar=r=>{ L.peca=r; const s=(e,x,y)=>e.style.transform=`translate3d(${x}px,${y}px,0)`; Object.assign(video.style,{width:r.w+'px',height:r.h+'px'}); s(video,r.x,r.y); s(bSom,r.x+r.w-46,r.y+8); s(bVer,r.x+8,r.y+8); s(bNarrar,r.x+8,r.y+r.h-44); barra.style.width=Math.max(150,r.w*.78)+'px'; s(barra,r.x+r.w/2,r.y+r.h-54); barra.style.marginLeft=-Math.max(150,r.w*.78)/2+'px'; };

  async function escolher(k){ if((k==='movimento')===(est.modo==='movimento')) return;
    if(k==='movimento'&&window.Voz&&!Voz.podeVideo()){ Voz.pedirUpgrade('Seu plano atual é de banners estáticos. Faça upgrade para o pacote Vídeo (áudio nativo) ou Vídeo com narração.','Olá! Quero liberar vídeos no Quasar Studio.'); return; }
    if(k==='movimento'&&!existe){ avisar('Este navegador não faz vídeo. Abra no Chrome atualizado. A imagem continua pronta aqui.'); return; }
    est.modo=k; sair(); marcar(); if(est.tela==='painel') montarPainel(); await redesenhar(); }

  // ---------- fazer o vídeo ----------
  const chave=(it,f)=>`${versao(it)}|${f}|${it._narracao?it._narracao.chave:''}`;
  const ligar=()=>filmador||(filmador=new Promise((ok,no)=>{ const w=new Worker('filmador.js'+SELO); w.onerror=e=>{ filmador=null; no(e); }; w.onmessage=e=>{ if(e.data.pronto){ mandarMarca(w); return ok(w); } const q=espera; if(!q||e.data.n!==q.n) return; if(e.data.parte!=null) return q.aviso(e.data.parte); espera=null; q.ok(e.data.r); }; }));
  function fazer(it,f,aviso){ const k=chave(it,f), g=prontos.get(k); if(g){ g.ouvir=aviso; return g.p; } if(espera){ espera.ok(null); espera=null; } const g2={ouvir:aviso}; prontos.set(k,g2);
    g2.p=(async()=>{ const w=await ligar(), n=++num; if(prontos.get(k)!==g2) return null; mandarMarca(w);
      const nar=it._narracao, baseP=pedidoMov(it,{formato:f});
      if(nar&&nar.fala) baseP.d={...baseP.d,fala:nar.fala};
      if(nar&&nar.somPronto) baseP.somPronto=nar.somPronto;
      const r=await new Promise(ok=>{ espera={n,g:g2,ok,aviso:x=>g2.ouvir&&g2.ouvir(x)}; w.postMessage({n,largura:(navigator.deviceMemory||4)<=2?720:1080,p:baseP}); }); if(!r||!r.blob){ if(prontos.get(k)===g2) prontos.delete(k); return r; }
      r.url=URL.createObjectURL(r.blob); while(prontos.size>6){ const [a,v]=prontos.entries().next().value; prontos.delete(a); v.p.then(x=>x&&x.url&&setTimeout(()=>URL.revokeObjectURL(x.url),3e4)); } return r; })().catch(e=>{ prontos.delete(k); console.warn('vídeo',e&&e.message); return {erro:true}; }); return g2.p; }
  const mostrarParte=x=>{ barra.hidden=false; barra.firstChild.textContent=`Fazendo o vídeo ${Math.round(x*100)}%`; barra.querySelector('u').style.transform=`scaleX(${x})`; };
  // com a imagem já na tela, faz o vídeo por trás e toca quando ficar pronto
  async function preparar(){ marcar(); const it=est.item, f=est.formato; if(!emMov(it)||est.tela!=='detalhe') return; const v=++vez; mostrarParte(0); const r=await fazer(it,f,x=>{ if(v===vez) mostrarParte(x); }); if(v!==vez) return r; barra.hidden=true; if(!r) return null; if(r.semSuporte||r.erro){ avisar(r.semSuporte?'Este aparelho não faz vídeo. A imagem continua pronta aqui.':'O vídeo não saiu desta vez. Toque em Movimento para tentar de novo.'); est.modo='imagem'; marcar(); redesenhar(); return r; } tocar(r); return r; }
  async function tocar(r){ atual=r; video.src=r.url; video.loop=false; video.muted=!som; video.hidden=false; bSom.hidden=!r.som; bVer.hidden=true; const v=vez; const ir=async()=>{ try{ await video.play(); }catch(e){ video.muted=true; try{ await video.play(); }catch(x){} } }; video.onplaying=()=>{ if(v===vez) video.classList.add('vista'); }; video.onended=()=>{ if(v===vez) bVer.hidden=false; }; await ir(); }
  bVer.onclick=()=>{ bVer.hidden=true; video.currentTime=0; video.muted=!som; video.play().catch(()=>0); };
  bSom.onclick=()=>{ som=!som; guarda.gravar('som',som); botaoSom(); video.muted=!som; if(som&&(video.ended||video.paused)) bVer.onclick(); avisar(som?'O vídeo vai com som.':'O vídeo vai sem som.'); };
  function sair(){ vez++; atual=null; barra.hidden=true; bSom.hidden=bVer.hidden=bNarrar.hidden=true; video.classList.remove('vista'); video.pause(); video.hidden=true; if(espera&&est.item){ const e=espera; espera=null; for(const [k,v] of prontos) if(v===e.g) prontos.delete(k); e.ok(null); filmador&&filmador.then(w=>w.postMessage({parar:true})).catch(()=>0); } }

  // ---------- baixar e compartilhar ----------
  const nome=(it,f)=>nomeDoArquivo(it,f,0,1).replace(/\.png$/,'.mp4'), arquivoDe=(r,s=som)=>s||!r.mudo?r.blob:r.mudo;
  async function baixar(s){ const it=est.item, f=est.formato; if(baixando) return; baixando=true; $('baixar').classList.add('ocupado'); try{ avisar('Preparando o vídeo',true); const r=atual||await preparar(); if(!r||!r.blob){ if(r) return; throw 0; } const b=arquivoDe(r,s), n=nome(it,f); await salvarArquivo(b,n); const u=pronto[pecaChave(it,f)], parado=u?await fetch(u).then(x=>x.blob()):null; if(parado) await guardarBanner(it,f,b,n,parado); avisar(`Vídeo baixado, com ${(b.size/1048576).toFixed(1).replace('.',',')} MB. Ele também está em Meus banners.`); }
    catch(e){ avisar('O vídeo não foi salvo. Tente de novo.'); } finally{ baixando=false; $('baixar').classList.remove('ocupado'); } }
  function menu(){ const it=est.item, m=emMov(it); if(!m&&!ehVideo(it)) return false; const x=(t,f)=>el('button',{role:'menuitem',textContent:t,onclick:()=>{ fecharMenu(); f(); }}), l=[];
    if(m&&window.QuasarAcesso&&window.Voz) l.push(x(it._narracao?'Editar narração com voz':'Adicionar narração com voz',()=>Voz.abrirParaJogo(it)));
    if(m&&self.SOM_NO_VIDEO) l.push(x(som?'Baixar sem som':'Baixar com som',()=>baixar(!som)));
    const b=m?atual&&arquivoDe(atual):it.png; try{ if(b&&navigator.canShare&&navigator.canShare({files:[new File([b],'a.mp4',{type:'video/mp4'})]})) l.push(x('Compartilhar',()=>navigator.share({files:[new File([b],m?nome(it,est.formato):it.arquivo,{type:'video/mp4'})]}).catch(()=>0))); }catch(e){}
    if(!l.length) return true; $('menu').replaceChildren(...l); $('menu').hidden=false; $('mais').setAttribute('aria-expanded','true'); return true; }
  function salvo(it){ if(!ehVideo(it)) return; vez++; tocar({url:it.url,som:false,blob:it.png}); }
  marcar(); return {lugar,sair,marcar,preparar,salvo,baixar,menu,prontos,existe}; })();
