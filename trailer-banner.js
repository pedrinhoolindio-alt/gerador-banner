// Janela de trailer incorporada à área de arte do banner.
// Título, selos e sinopse continuam sendo desenhados no próprio banner.
window.TrailerBanner=(()=>{
  let raiz=null,iframe=null,botao=null,selo=null,seloT=0,atual=null,geracao=0;
  function montar(){
    if(raiz)return;
    raiz=document.createElement('div');raiz.id='trailerBanner';raiz.setAttribute('aria-label','Trailer do filme');
    const moldura=document.createElement('div');moldura.className='tb-frame';
    iframe=document.createElement('iframe');iframe.title='Trailer do filme';iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';iframe.allowFullscreen=true;iframe.referrerPolicy='strict-origin-when-cross-origin';
    botao=document.createElement('button');botao.type='button';botao.className='tb-retry';botao.textContent='↻';botao.setAttribute('aria-label','Tentar trailer novamente');botao.onclick=()=>atual&&abrir(atual,true);
    selo=document.createElement('span');selo.className='tb-status';selo.setAttribute('role','status');selo.hidden=true;
    moldura.append(iframe,botao);raiz.append(moldura,selo);document.querySelector('main').append(raiz);
  }
  function dizer(t,sumir=0){clearTimeout(seloT);if(!selo)return;if(!t){selo.hidden=true;selo.textContent='';return;}selo.textContent=t;selo.hidden=false;if(sumir)seloT=setTimeout(()=>{if(selo)selo.hidden=true;},sumir);}
  function idYoutube(v){
    const s=String(v||'').trim();if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;
    try{const u=new URL(s);if(u.hostname==='youtu.be')return u.pathname.split('/').filter(Boolean)[0]||'';if(u.hostname.endsWith('youtube.com')||u.hostname.endsWith('youtube-nocookie.com'))return u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).pop()||'';}catch(e){}
    return '';
  }
  // O player do YouTube conta à página quando está pronto, tocando ou com erro. A janela só aparece depois disso:
  // sem trailer, com vídeo bloqueado ou sem resposta, a arte do banner fica inteira.
  const CASA='https://www.youtube-nocookie.com';let estado='',chama=0,espera=0,carregandoVideo=false;
  const avisar=m=>{try{iframe.contentWindow.postMessage(JSON.stringify({id:1,channel:'widget',...m}),CASA);}catch(e){}};
  const parar=()=>{clearInterval(chama);clearTimeout(espera);chama=espera=0;};
  function mostrar(){if(estado!=='carregando'||!raiz)return;clearTimeout(espera);espera=0;estado='pronto';raiz.classList.add('pronta');dizer('Trailer disponível',2400);}
  function carregar(src){parar();estado='carregando';carregandoVideo=false;raiz.classList.remove('pronta');dizer('Obtendo vídeo...');iframe.setAttribute('src',src);let n=0;
    chama=setInterval(()=>{if(++n>120)return parar();avisar({event:'listening'});},250);}
  function desistir(){parar();estado='falhou';dizer('Trailer indisponível',2600);if(!raiz)return;raiz.classList.remove('pronta','vista');iframe.removeAttribute('src');delete iframe.dataset.src;}
  addEventListener('message',e=>{if(!iframe||e.source!==iframe.contentWindow||e.origin!==CASA||(estado!=='carregando'&&estado!=='pronto'))return;
    let m;try{m=typeof e.data==='string'?JSON.parse(e.data):e.data;}catch(x){return;}if(!m||!m.event)return;
    if(chama){clearInterval(chama);chama=0;['onError','onStateChange'].forEach(f=>avisar({event:'command',func:'addEventListener',args:[f]}));}
    const i=m.info&&typeof m.info==='object'?m.info:{},v=i.videoData||{};
    if(m.event==='onError'||v.isPlayable===false||(v.errorCode!=null&&v.errorCode!==''))return desistir();
    const p=m.event==='onStateChange'?m.info:i.playerState;
    if(p===1||p===2)return mostrar();
    if(typeof p==='number')carregandoVideo=p===3; // o YouTube às vezes carrega e só depois recusa: carregando ainda não mostra
    // aparelho que não deixa tocar sozinho: sem erro, a janela aparece com o botão de tocar
    if(!espera&&estado==='carregando')espera=setTimeout(function ver(){if(carregandoVideo)espera=setTimeout(ver,500);else mostrar();},2500);});
  function posicionar(r){
    if(!raiz||!atual)return;
    if(estado==='falhou'&&document.body.dataset.tela==='fila'){atual=null;return;} // abriu o título de novo: tenta de novo
    const emVideo=typeof emMov==='function'&&emMov(atual);
    const src=iframe.dataset.src,visivel=!!src&&!emVideo&&document.body.dataset.tela==='detalhe';raiz.classList.toggle('vista',visivel);
    if(!visivel){if(iframe.getAttribute('src')){parar();iframe.removeAttribute('src');raiz.classList.remove('pronta');}dizer('');return;}
    if(!iframe.getAttribute('src'))carregar(src);
    const x=r||((typeof lugarPeca==='function')?lugarPeca():null);if(!x)return;
    // Janela dentro da área de arte. Título, nota, gênero, ano e sinopse continuam no canvas.
    const w=x.w*.94,h=Math.min(w*9/16,x.h*.47),left=x.x+(x.w-w)/2,top=x.y+x.h*.035;
    Object.assign(raiz.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'});
  }
  async function abrir(it,repetir=false){
    montar();if(atual===it&&!repetir&&(estado!=='sem'||!idYoutube((it.f||{}).youtube)))return;
    parar();atual=it;estado='buscando';const v=++geracao;raiz.classList.remove('vista','pronta');iframe.removeAttribute('src');delete iframe.dataset.src;dizer('Identificando trailer...');
    let yt=idYoutube((it.f||{}).youtube);
    if(!yt&&typeof it.completar==='function'){try{await it.completar();}catch(e){}}
    if(v!==geracao||atual!==it)return;
    yt=idYoutube((it.f||{}).youtube);
    if(!yt){estado='sem';dizer('Trailer indisponível',2200);return;}
    iframe.dataset.src=CASA+'/embed/'+yt+'?autoplay=1&mute=1&controls=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin='+encodeURIComponent(location.origin)+(repetir?'&retry='+Date.now():'');
    estado='carregando';posicionar();
  }
  function fechar(){geracao++;atual=null;estado='';parar();dizer('');if(raiz){raiz.classList.remove('vista','pronta');iframe.removeAttribute('src');delete iframe.dataset.src;}}
  return{abrir,fechar,posicionar};
})();
