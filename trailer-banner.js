// Player de trailers integrado à prévia do banner. Usa o ID do YouTube que já vem no catálogo do filme.
window.TrailerBanner=(()=>{
  let raiz=null, iframe=null, titulo=null, sinopse=null, meta=null, status=null, botao=null, atual=null, geracao=0;
  const $=id=>document.getElementById(id);
  function montar(){
    if(raiz) return;
    raiz=document.createElement('section'); raiz.id='trailerBanner'; raiz.setAttribute('aria-label','Trailer e sinopse do filme');
    const video=document.createElement('div'); video.className='tb-video';
    iframe=document.createElement('iframe'); iframe.title='Trailer do filme'; iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'; iframe.allowFullscreen=true; iframe.referrerPolicy='strict-origin-when-cross-origin'; video.append(iframe);
    const info=document.createElement('div'); info.className='tb-info';
    const kicker=document.createElement('p'); kicker.className='tb-kicker'; kicker.textContent='QUASAR STUDIO • TRAILER';
    titulo=document.createElement('h3'); titulo.className='tb-title';
    sinopse=document.createElement('p'); sinopse.className='tb-synopsis';
    meta=document.createElement('div'); meta.className='tb-meta';
    const actions=document.createElement('div'); actions.className='tb-actions';
    botao=document.createElement('button'); botao.type='button'; botao.className='tb-retry'; botao.textContent='Tentar trailer novamente'; botao.onclick=()=>atual&&abrir(atual,true);
    status=document.createElement('p'); status.className='tb-status'; status.setAttribute('role','status');
    actions.append(botao,status); info.append(kicker,titulo,sinopse,meta,actions); raiz.append(video,info); document.querySelector('main').append(raiz);
  }
  const idYoutube=v=>{ const s=String(v||'').trim(), m=s.match(/^[A-Za-z0-9_-]{11}$/)||s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=))([A-Za-z0-9_-]{11})/); return m?(m[1]||m[0]):''; };
  function posicionar(r){ if(!raiz||!atual) return; const visivel=document.body.dataset.tela==='detalhe'; raiz.classList.toggle('vista',visivel); if(!visivel){ if(iframe.getAttribute('src')){ iframe.dataset.src=iframe.getAttribute('src'); iframe.removeAttribute('src'); } return; } if(!iframe.getAttribute('src')&&iframe.dataset.src) iframe.setAttribute('src',iframe.dataset.src); const x=r||((typeof lugarPeca==='function')?lugarPeca():null); if(!x)return; Object.assign(raiz.style,{left:x.x+'px',top:x.y+'px',width:x.w+'px',height:x.h+'px'}); }
  async function abrir(it,repetir=false){
    montar(); if(atual===it&&!repetir&&raiz.classList.contains('vista')) return; atual=it; const v=++geracao; raiz.classList.add('vista'); posicionar();
    const f=it.f||{}; titulo.textContent=f.titulo||it.nome||'Filme'; sinopse.textContent=f.sinopse||it.sin||'Sinopse não disponível no catálogo.'; meta.textContent=[f.ano,f.genero,f.nota?'Nota '+f.nota:''].filter(Boolean).join(' • ');
    status.textContent=repetir?'Buscando o trailer novamente…':'Carregando trailer…'; botao.disabled=true;
    let yt=idYoutube(f.youtube);
    if(!yt&&typeof it.completar==='function'){ try{ await it.completar(); }catch(e){} }
    if(v!==geracao||atual!==it)return;
    yt=idYoutube(f.youtube); sinopse.textContent=f.sinopse||it.sin||'Sinopse não disponível no catálogo.'; meta.textContent=[f.ano,f.genero,f.nota?'Nota '+f.nota:''].filter(Boolean).join(' • ');
    if(!yt){ iframe.removeAttribute('src'); status.textContent='Trailer não encontrado no catálogo. Você pode tentar novamente.'; botao.disabled=false; posicionar(); return; }
    iframe.src='https://www.youtube-nocookie.com/embed/'+yt+'?autoplay=1&mute=1&controls=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=0'+(repetir?'&retry='+Date.now():''); iframe.dataset.src=iframe.src;
    status.textContent='Se a reprodução não iniciar, toque em Tentar trailer novamente.'; botao.disabled=false; posicionar();
  }
  function fechar(){ geracao++; atual=null; if(raiz){raiz.classList.remove('vista'); iframe.removeAttribute('src'); delete iframe.dataset.src;} }
  return {abrir,fechar,posicionar};
})();
