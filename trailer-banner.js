// Janela de trailer incorporada à área de arte do banner.
// Título, selos e sinopse continuam sendo desenhados no próprio banner.
window.TrailerBanner=(()=>{
  let raiz=null,iframe=null,status=null,botao=null,atual=null,geracao=0;
  function montar(){
    if(raiz)return;
    raiz=document.createElement('div');raiz.id='trailerBanner';raiz.setAttribute('aria-label','Trailer do filme');
    const moldura=document.createElement('div');moldura.className='tb-frame';
    iframe=document.createElement('iframe');iframe.title='Trailer do filme';iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';iframe.allowFullscreen=true;iframe.referrerPolicy='strict-origin-when-cross-origin';
    status=document.createElement('p');status.className='tb-status';status.setAttribute('role','status');status.hidden=true;
    botao=document.createElement('button');botao.type='button';botao.className='tb-retry';botao.textContent='↻';botao.setAttribute('aria-label','Tentar trailer novamente');botao.hidden=true;botao.onclick=()=>atual&&abrir(atual,true);
    moldura.append(iframe,status,botao);raiz.append(moldura);document.querySelector('main').append(raiz);
  }
  function idYoutube(v){
    const s=String(v||'').trim();if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;
    try{const u=new URL(s);if(u.hostname==='youtu.be')return u.pathname.split('/').filter(Boolean)[0]||'';if(u.hostname.endsWith('youtube.com')||u.hostname.endsWith('youtube-nocookie.com'))return u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).pop()||'';}catch(e){}
    return '';
  }
  function posicionar(r){
    if(!raiz||!atual)return;
    const visivel=document.body.dataset.tela==='detalhe';raiz.classList.toggle('vista',visivel);
    if(!visivel){if(iframe.getAttribute('src')){iframe.dataset.src=iframe.getAttribute('src');iframe.removeAttribute('src');}return;}
    if(!iframe.getAttribute('src')&&iframe.dataset.src)iframe.setAttribute('src',iframe.dataset.src);
    const x=r||((typeof lugarPeca==='function')?lugarPeca():null);if(!x)return;
    // Janela dentro da área de arte. Título, nota, gênero, ano e sinopse continuam no canvas.
    const w=x.w*.94,h=Math.min(w*9/16,x.h*.47),left=x.x+(x.w-w)/2,top=x.y+x.h*.035;
    Object.assign(raiz.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'});
  }
  async function abrir(it,repetir=false){
    montar();if(atual===it&&!repetir&&raiz.classList.contains('vista'))return;
    atual=it;const v=++geracao;raiz.classList.add('vista');posicionar();status.hidden=true;botao.hidden=true;botao.disabled=true;
    let yt=idYoutube((it.f||{}).youtube);
    if(!yt&&typeof it.completar==='function'){try{await it.completar();}catch(e){}}
    if(v!==geracao||atual!==it)return;
    yt=idYoutube((it.f||{}).youtube);
    if(!yt){iframe.removeAttribute('src');delete iframe.dataset.src;status.textContent='Trailer não disponível para este título.';status.hidden=false;botao.hidden=false;botao.disabled=false;posicionar();return;}
    iframe.src='https://www.youtube-nocookie.com/embed/'+yt+'?autoplay=1&mute=1&controls=1&playsinline=1&rel=0&modestbranding=1'+(repetir?'&retry='+Date.now():'');
    iframe.dataset.src=iframe.src;botao.hidden=false;botao.disabled=false;posicionar();
  }
  function fechar(){geracao++;atual=null;if(raiz){raiz.classList.remove('vista');iframe.removeAttribute('src');delete iframe.dataset.src;}}
  return{abrir,fechar,posicionar};
})();
