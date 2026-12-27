// Janela de trailer incorporada à área de arte do banner.
// O título, os selos e a sinopse continuam sendo desenhados no próprio banner pelo modelo-filme.js.
// O iframe ocupa apenas a área visual superior; não cria um cartão/painel por cima da composição.
window.TrailerBanner=(()=>{
  let raiz=null,iframe=null,status=null,botao=null,atual=null,geracao=0;
  function montar(){
    if(raiz)return;
    raiz=document.createElement('div'); raiz.id='trailerBanner'; raiz.setAttribute('aria-label','Trailer do filme');
    const moldura=document.createElement('div'); moldura.className='tb-frame';
    iframe=document.createElement('iframe'); iframe.title='Trailer do filme'; iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'; iframe.allowFullscreen=true; iframe.referrerPolicy='strict-origin-when-cross-origin';
    status=document.createElement('p'); status.className='tb-status'; status.setAttribute('role','status');
    botao=document.createElement('button'); botao.type='button'; botao.className='tb-retry'; botao.textContent='↻'; botao.setAttribute('aria-label','Tentar trailer novamente'); botao.onclick=()=>atual&&abrir(atual,true);
    moldura.append(iframe,status,botao); raiz.append(moldura); document.querySelector('main').append(raiz);
  }
  const idYoutube=v=>{const s=String(v||'').trim(),m=s.match(/^[A-Za-z0-9_-]{11}$/)||s.match(/(?:youtu\\.be\\/|youtube(?:-nocookie)?\\.com\\/(?:embed\\/|watch\\?v=))([A-Za-z0-9_-]{11})/);return m?(m[1]||m[0]):'';};
  function posicionar(r){
    if(!raiz||!atual)return;
    const visivel=document.body.dataset.tela==='detalhe';
    raiz.classList.toggle('vista',visivel);
    if(!visivel){if(iframe.getAttribute('src')){iframe.dataset.src=iframe.getAttribute('src');iframe.removeAttribute('src');}return;}
    if(!iframe.getAttribute('src')&&iframe.dataset.src)iframe.setAttribute('src',iframe.dataset.src);
    const x=r||((typeof lugarPeca==='function')?lugarPeca():null);if(!x)return;
    // A janela é alinhada à arte, não ao cartão inteiro. O restante do banner
    // (título, nota, gênero, ano e sinopse) permanece visível e é renderizado no canvas.
    const w=x.w*.94,h=Math.min(w*9/16,x.h*.47),left=x.x+(x.w-w)/2,top=x.y+x.h*.035;
    Object.assign(raiz.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'});
  }
  async function abrir(it,repetir=false){
    montar();if(atual===it&&!repetir&&raiz.classList.contains('vista'))return;
    atual=it;const v=++geracao;raiz.classList.add('vista');posicionar();
    status.textContent='';status.hidden=true;botao.hidden=true;botao.disabled=true;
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
