// A escolha entre Imagem e Movimento no banner aberto. O vídeo é feito no próprio aparelho, por um ajudante que só liga quando alguém escolhe Movimento.
const Movimento=(()=>{
  const VOZ=!!(self.VOZ&&window.QuasarAcesso), video=$('filme'), barra=$('andamento'), prontos=new Map(); let filmador=null, num=0, espera=null, vez=0, atual=null;
  const existe='VideoEncoder' in self&&'VideoFrame' in self&&'OffscreenCanvas' in self, SVG=d=>`<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
  const LIGADO='M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05A4.47 4.47 0 0 0 16.5 12zM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06a9 9 0 0 0 0-17.54z', MUDO='M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zM19 12c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12a9 9 0 0 0-7-8.77v2.06A7 7 0 0 1 19 12zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a9 9 0 0 0 3.69-1.81L19.73 21 21 19.73 4.27 3zM12 4 9.91 6.09 12 8.18V4z', DENOVO='M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z';
  const bSom=$('somVideo'), bVer=el('button',{id:'verDeNovo',hidden:true}), bFaz=el('button',{id:'fazerVideo',hidden:true}); bSom.setAttribute('aria-haspopup','menu'); bSom.className=''; bVer.innerHTML=SVG(DENOVO); bVer.setAttribute('aria-label','Ver de novo'); bVer.title='Ver de novo'; $('filme').after(bFaz,bVer);
  const TIPOS=[['imagem','Imagem','M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5l3.5-4.5z'],['movimento','Vídeo','M8 5v14l11-7z']], pino=el('i'); $('modos').append(...TIPOS.map(([k,n,d])=>{ const b=el('button',{id:'t_'+k,onclick:()=>escolher(k)}); b.innerHTML=SVG(d)+`<span>${n}</span>`; return b; }),bSom,pino); $('modos').classList.toggle('tres',VOZ);

  const ehFilme=it=>!!it&&it.tipo==='filme', temMov=it=>!!it&&(it.tipo==='jogo'||it.tipo==='filme'), ehVideo=it=>!!it&&it.tipo==='salvo'&&!!it.capa, temModos=it=>(temMov(it)||!!it&&it.tipo==='lista')&&pode('torcida'), semTrailer=it=>ehFilme(it)&&emMov(it)&&!!it._semTrailerAuto&&!(it.trailer&&it.trailer.url); // sem vídeo no plano, a pessoa vê só a imagem, sem a barra. o vídeo é de um jogo ou filme/série: na lista do dia, o botão leva para escolher o jogo
  function marcar(){ const it=est.item, m=emMov(it); $('modos').hidden=!temModos(it); document.body.classList.toggle('com-modos',temModos(it)); if(!temModos(it)&&est.modo==='movimento'&&!pode('torcida')) est.modo='imagem'; $('t_movimento').lastChild.textContent=ehFilme(it)?'Trailer':'Vídeo'; $('modos').classList.toggle('dentro',!PE); $('modos').classList.toggle('tres',temVoz(it)); const casa=PE?document.querySelector('main'):$('acoes'); if($('modos').parentNode!==casa) PE?casa.append($('modos')):$('formatos').before($('modos'));
    TIPOS.forEach(([k],i)=>{ $('t_'+k).setAttribute('aria-pressed',String((k==='movimento')===m)); if((k==='movimento')===m) pino.style.transform=`translateX(${i*100}%)`; }); $('baixar').textContent=m||ehVideo(it)?'Baixar vídeo':'Baixar banner'; botaoSom(); }
  // a voz fica à vista ao lado de Imagem e Vídeo para quem tem narração no plano. Nos filmes não há voz: o trailer já tem o som dele
  const temVoz=it=>VOZ&&!ehFilme(it)&&(plano()==='narracao'||emTeste());
  function botaoSom(){ if(ehFilme(est.item)){ bSom.hidden=true; return; } bSom.hidden=!temVoz(est.item); const m=emMov(est.item), s=m&&(!bFaz.hidden||est.item._narra&&est.item._narra.indo)?fala:somDe(est.item), n=FALAS.find(f=>f[0]===s); bSom.classList.toggle('ligada',m); bSom.innerHTML=SVG(m&&!s?MUDO:LIGADO)+`<span>${m?n[2]:'Narração'}</span><i></i>`; bSom.setAttribute('aria-label',m?'Som do vídeo: '+n[1]+'. Toque para trocar':'Vídeo com narração. Toque para escolher a voz'); }
  const lugar=r=>{ L.peca=r; const s=(e,x,y)=>e.style.transform=`translate3d(${x}px,${y}px,0)`; Object.assign(video.style,{width:r.w+'px',height:r.h+'px'}); s(video,r.x,r.y);  s(bVer,r.x+8,r.y+8); barra.style.width=Math.max(150,r.w*.78)+'px'; s(bFaz,r.x+r.w/2-(bFaz.offsetWidth||210)/2,r.y+r.h/2-(bFaz.offsetHeight||60)/2); s(barra,r.x+r.w/2,r.y+r.h-54); barra.style.marginLeft=-Math.max(150,r.w*.78)/2+'px'; };

  async function escolher(k){ if(k==='movimento'&&!pode('torcida')){ abrirAvisoPix({titulo:'Libere vídeos com trailer',texto:'Ative o Plano Vídeo (30/mês) ou compre 10 créditos por R$ 9,90 no Pix.',motivo:'videos'}); return; } if(k==='movimento'&&existe&&est.item&&est.item.tipo==='lista'){ est.modo=k; voltarPara('fila'); const i=linha().findIndex(temMov); if(i>=0) focar(i); avisar('O vídeo é de um jogo de cada vez. Toque no jogo que você quer.',false); return; } if(k==='movimento'&&est.item) est.item._quer=true; if(k==='movimento'&&!fala&&!temVoz(est.item)) fala='torcida'; // sem o botão da voz, quem tinha deixado sem som volta a ter a torcida
    if(k==='movimento'&&ehFilme(est.item)&&!(est.item.trailer&&est.item.trailer.url)) est.item._semTrailerAuto=false; // cada toque em Trailer pergunta de novo se ele já chegou
    if((k==='movimento')===(est.modo==='movimento')){ if(k==='movimento'&&ehFilme(est.item)&&!atual&&barra.hidden){ if(est.tela==='painel') voltarPara('detalhe'); return preparar(); } return bFaz.hidden?undefined:bFaz.click(); } if(k==='movimento'&&!existe){ avisar('Este navegador só faz imagem. Abra no Chrome atualizado.'); return; }
    est.modo=k; sair(); marcar(); atualizarCotaPill(); if(k==='movimento'&&!cota) verCota(); if(est.tela==='painel'){ if(k==='movimento'&&ehFilme(est.item)) est.aba='Trailer'; montarPainel(); } if(k==='movimento'&&MarcaConta.falta()) avisar('Falta sua logo e seu telefone.',false,['Colocar',MarcaConta.abrirMarca]); await redesenhar(); }

  // ---------- som e narração ----------
  // cada som é uma trilha pronta, misturada no vídeo na hora de fazer. O servidor só entrega a quem entrou
  const FALAS=[['','Sem som','Sem som'],['torcida','Som da torcida','Torcida'],['seria','Narração séria','Séria'],['engracada','Narração engraçada','Engraçada'],['empolgada','Narração empolgada','Empolgada'],['cearense','Narração cearense','Cearense']]; let fala=VOZ?guarda.ler('fala','seria')||'':'';
  // o que o plano da pessoa tem. Quem decide de verdade é o servidor, que só entrega o som do plano; aqui a tela mostra o que está trancado e em qual plano abre
  const conta=()=>window.quasarCliente||{}, plano=()=>conta().papel==='dono'?'narracao':conta().plano||'narracao', emTeste=()=>plano()==='teste', restaNarrado=()=>emTeste()&&!(conta().teste_videos>0), pode=k=>k===''||(k==='torcida'?plano()!=='imagem'||!!(cota&&cota.extras>0):plano()==='narracao'||restaNarrado());
  // no login que grava, a voz é a que foi gravada para este jogo, com os nomes; sem gravação, fica a torcida. As falas prontas, sem nomes, são de quem não grava
  const nar=it=>Narracao.pronta(it), somDe=it=>{ const g=nar(it); return g?g.voz:Narracao.pode()&&fala&&fala!=='torcida'?'torcida':fala; };
  // a última voz usada na janela Narração vira a voz dos próximos vídeos, até ele escolher torcida ou sem som
  const vozDoDono=()=>{ if(Narracao.pode()&&!guarda.ler('vozSozinha',false)){ fala=guarda.ler('vozNarra','cearense'); guarda.gravar('fala',fala); guarda.gravar('vozSozinha',true); } };
  const ajustarFala=()=>{ if(!nar(est.item)&&fala&&fala!=='torcida'&&plano()!=='narracao'&&!usado.has(fala)&&!prontos.has(chave(est.item,est.formato))) fala='torcida'; }, usado=new Set(); // no teste, a narração só entra quando a pessoa escolhe gastar o vídeo grátis
  async function gastar(k){ if(!emTeste()||usado.has(k)) return true; let ok=false; try{ ok=await QuasarAcesso.perguntar('usar_narrado'); }catch(e){} if(ok===true){ conta().teste_videos=1; usado.add(k); } return ok===true; }
  function usarSom(k){ fala=k; if(est.item) est.item._quer=true; if(!emTeste()) guarda.gravar('fala',k); usarNarracao(); }
  function usarNarracao(){ if(!existe) return escolher('movimento'); est.modo='movimento'; sair(); marcar(); if(est.tela==='painel') montarPainel(); redesenhar(); }
  const lista=el('div',{id:'falas',role:'menu',hidden:true}); document.querySelector('main').append(lista);
  function abrirFalas(){ if(!lista.hidden){ lista.hidden=true; return; } ajustarFala(); let certeza=''; lista.replaceChildren(...FALAS.map(([k,n])=>{ const voz=k&&k!=='torcida', b=el('button',{role:'menuitemradio',ariaChecked:String(k===fala)}), nota=t=>b.replaceChildren(n,...(t?[el('small',{textContent:t})]:[])); nota(!pode(k)?(emTeste()?'Vídeo grátis já usado':'Só no plano Narração'):voz&&emTeste()?'1 vídeo grátis no teste':''); b.classList.toggle('trancado',!pode(k));
    b.onclick=async()=>{ if(!pode(k)){ avisar(emTeste()?'O vídeo grátis com narração já foi usado. As vozes abrem no plano Narração.':'As vozes fazem parte do plano Narração. Fale com quem cadastrou você para mudar de plano.',false); return; } if(k===fala){ lista.hidden=true; return; }
      if(voz&&emTeste()){ if(certeza!==k){ certeza=k; nota('Toque de novo para usar seu vídeo grátis'); return; } b.disabled=true; const ok=await gastar(k); b.disabled=false; if(!ok){ lista.hidden=true; avisar('Não consegui liberar a narração agora. Tente de novo.'); return; } }
      lista.hidden=true; fala=k; if(!emTeste()) guarda.gravar('fala',k); est.modo='movimento'; sair(); marcar(); redesenhar(); }; return b; })); lista.hidden=false; const b=bSom.getBoundingClientRect(), h=lista.offsetHeight, x=Math.max(8,Math.min(b.right-lista.offsetWidth,innerWidth-lista.offsetWidth-8)), y=b.bottom+6+h>innerHeight-8?Math.max(8,b.top-6-h):b.bottom+6; lista.style.transform=`translate3d(${x}px,${y}px,0)`; }
  addEventListener('click',e=>{ if(!lista.contains(e.target)&&!bSom.contains(e.target)) lista.hidden=true; });

  // ---------- fazer o vídeo ----------
  const chave=(it,f)=>{ if(ehFilme(it)){ const tr=it.trailer||{}; return `${versao(it)}|${f}|filme|${tr.id||''}|${tr.ini||0}|${tr.dur||0}|${tr.modo||'cinema'}|${tr.anim||'suave'}|${tr.som===false?0:1}`; } return `${versao(it)}|${f}|${(nar(it)||{}).id||somDe(it)}`; };
  const esperaSom=new Map();
  const ligar=()=>filmador||(filmador=new Promise((ok,no)=>{ const w=new Worker('filmador.js'+SELO); w.onerror=e=>{ filmador=null; no(e); }; w.onmessage=e=>{ if(e.data.pronto){ mandarMarca(w); return ok(w); } if('som' in e.data){ const fn=esperaSom.get(e.data.n); if(fn){ esperaSom.delete(e.data.n); fn(e.data.som); } return; } const q=espera; if(!q||e.data.n!==q.n) return; if(e.data.parte!=null) return q.aviso(e.data.parte); espera=null; q.ok(e.data.r); }; }));
  const comprimirSom=async pcm=>{ const w=await ligar(), n=++num; return new Promise(ok=>{ esperaSom.set(n,ok); w.postMessage({n,comprimirSom:pcm},[pcm.e.buffer,pcm.d.buffer]); }); };
  function fazer(it,f,aviso){ const k=chave(it,f), g=prontos.get(k); if(g){ g.ouvir=aviso; return g.p; } if(espera){ espera.ok(null); espera=null; } const g2={ouvir:aviso}; prontos.set(k,g2);
    g2.p=(async()=>{ if(ehFilme(it)){ const passe=window.QuasarAcesso?await QuasarAcesso.passe().catch(()=>''):''; const r=await VideoFilme.fazer(it,f,{passe,aviso:x=>g2.ouvir&&g2.ouvir(x),status:t=>g2.ouvir&&g2.ouvir(0.03,t),parou:()=>prontos.get(k)!==g2,largura:(navigator.deviceMemory||4)<=2?720:1080,comprimirSom}); if(!r||!r.blob){ if(prontos.get(k)===g2) prontos.delete(k); return r; } botaoSom(); r.url=URL.createObjectURL(r.blob); while(prontos.size>6){ const [a,v]=prontos.entries().next().value; prontos.delete(a); v.p.then(x=>x&&x.url&&setTimeout(()=>URL.revokeObjectURL(x.url),3e4)); } return r; }
      const g=nar(it), som=somDe(it), w=await ligar(), n=++num, passe=VOZ&&som&&!g?await QuasarAcesso.passe().catch(()=>''):'', pecas=g&&!w._pecas?await Narracao.abrirPecas():null; if(pecas){ w._pecas=true; w.postMessage({pecas}); } if(prontos.get(k)!==g2) return null; mandarMarca(w); const r=await new Promise(ok=>{ espera={n,g:g2,ok,aviso:x=>g2.ouvir&&g2.ouvir(x)}; w.postMessage({n,passe,...(g?{voz:{e:g.som.e,d:g.som.d,em:Chegada.ABRE-g.tempos.ini}}:{}),largura:(navigator.deviceMemory||4)<=2?720:1080,p:(p=>({...p,d:{...p.d,voz:som,...(g?{fala:{...g.tempos,assina:cliente.logoUrl?g.tempos.assina:null},assinatura:cliente.logoUrl||null}:{})}}))(pedidoMov(it,{formato:f}))}); }); if(!r||!r.blob){ if(prontos.get(k)===g2) prontos.delete(k); return r; }
      r.url=URL.createObjectURL(r.blob); if(emTeste()) usado.delete(som); while(prontos.size>6){ const [a,v]=prontos.entries().next().value; prontos.delete(a); v.p.then(x=>x&&x.url&&setTimeout(()=>URL.revokeObjectURL(x.url),3e4)); } return r; })().catch(e=>{ prontos.delete(k); console.warn('vídeo',e&&e.message); return {erro:true,mensagem:e&&e.message||'Falha ao preparar o vídeo.'}; }); return g2.p; }
  const mostrarParte=(x,t)=>{ barra.hidden=false; barra.firstChild.textContent=t||`Fazendo o vídeo ${Math.round(x*100)}%`; barra.querySelector('u').style.transform=`scaleX(${x})`; };
  // com a imagem já na tela, faz o vídeo por trás e toca quando ficar pronto
  async function preparar(){ if(est.item&&!ehFilme(est.item)) ajustarFala(); vozDoDono(); marcar(); const it=est.item, f=est.formato; bFaz.hidden=true; if(!emMov(it)||est.tela!=='detalhe') return; const v=++vez;
    // com uma voz escolhida, a fala deste jogo é gravada antes do vídeo, e só depois que a pessoa toca para fazer o vídeo dele. Abrir um jogo não gasta
    if(!ehFilme(it)&&existe&&Narracao.falta(it,fala)){ let erro=''; const c=Narracao.pode()&&!it._quer?await Narracao.consulta(it,fala):{pronta:true}; if(v!==vez) return null; if(!c.pronta&&c.restam!==0){ convidar(c); return null; }
      if(c.restam===0) erro=`Hoje já foram ${c.porDia} gravações, o limite por dia.`; else{ mostrarParte(0,it._quer||!Narracao.pode()?'Gravando a narração com os nomes':'Abrindo a narração'); const vai=Narracao.auto(it,fala); botaoSom(); erro=await vai; } if(v!==vez) return null; it._quer=false; botaoSom(); const g=nar(it), n=it._narra&&it._narra.usa;
      if(erro) avisar(Narracao.pode()?erro+' O vídeo sai só com a torcida.':erro,false); else if(g&&n&&n.restam!=null&&!n._dito){ n._dito=true; avisar(`Narração gravada. ${n.restam===1?'Resta 1 gravação':n.restam?`Restam ${n.restam} gravações`:'Foi a última'} hoje.`); } }
    mostrarParte(0,ehFilme(it)?(it.trailer&&it.trailer.url?'Preparando vídeo...':'Buscando trailer...'):''); const r=await fazer(it,f,(x,t)=>{ if(v===vez) mostrarParte(x,t); }); if(v!==vez) return r; barra.hidden=true; if(!r) return null; if(r.semTrailer){ marcar(); atualizarCotaPill(); return r; } if(r.semSom){ fala=''; Narracao.tirar(it); botaoSom(); avisar('Vídeo sem som pronto.'); return preparar(); } if(r.semSuporte||r.erro){ avisar(r.semSuporte?'Este aparelho só faz imagem.':'Não deu agora. Toque para tentar de novo.'); if(r.semSuporte){ est.modo='imagem'; marcar(); redesenhar(); } return r; } tocar(r); return r; }
  // o convite sobre a imagem: diz o que vai acontecer e quanto resta antes de gastar
  function convidar(c){ barra.hidden=true; bFaz.replaceChildren(el('b',{textContent:'Fazer com os nomes'}),el('small',{textContent:c.restam!=null?`Grava a voz. ${c.restam===1?'Resta 1':'Restam '+c.restam} hoje`:'Grava a voz deste jogo'})); bFaz.hidden=false; botaoSom(); if(L.peca) lugar(L.peca); }
  bFaz.onclick=()=>{ if(est.item) est.item._quer=true; preparar(); };
  async function tocar(r){ atual=r; video.src=r.url; video.loop=false; video.muted=!r.som; video.hidden=false; if(L.peca) setTimeout(()=>lugar(L.peca)); botaoSom(); atualizarPedirBtn(); bVer.hidden=true; const v=vez; const ir=async()=>{ try{ await video.play(); }catch(e){ video.muted=true; try{ await video.play(); }catch(x){} } }; video.onplaying=()=>{ if(v===vez) video.classList.add('vista'); }; video.onended=()=>{ if(v===vez) bVer.hidden=false; }; await ir(); }
  bVer.onclick=()=>{ bVer.hidden=true; video.currentTime=0; video.muted=!(atual&&atual.som); video.play().catch(()=>0); };
  bSom.onclick=()=>{ if(!existe||est.item&&est.item.tipo==='lista') return escolher('movimento'); if(!pode('torcida')) return escolher('movimento'); if((Narracao.pode()||Narracao.ouve())&&est.item) return Narracao.abrir(est.item); abrirFalas(); };
  function sair(){ lista.hidden=true; vez++; atual=null; barra.hidden=true; bVer.hidden=true; bFaz.hidden=true; video.classList.remove('vista'); video.pause(); video.hidden=true; if(espera&&est.item){ const e=espera; espera=null; for(const [k,v] of prontos) if(v===e.g) prontos.delete(k); e.ok(null); filmador&&filmador.then(w=>w.postMessage({parar:true})).catch(()=>0); } }

  // ---------- aviso curto de cota com botão grande para Pix (10 créditos por R$ 9,90) + botão Pedir trailer ----------
  let caixaPix=null;
  const cotaPill=el('button',{type:'button',id:'cotaSimples',hidden:true,onclick:()=>abrirAvisoPix()});
  const pedirBtn=el('button',{type:'button',id:'pedirTrailerBtn',hidden:true,onclick:()=>est.item&&pedirTrailer(est.item)});
  if($('acoes')) $('acoes').prepend(cotaPill,pedirBtn);
  // o que o botão diz em cada situação do pedido. O servidor lembra: fechar e abrir de novo não perde
  const PEDIDO={novo:'Trailer pedido',recusado:'Este filme fica sem trailer',indo:'Pedindo...'}, textoPedido=it=>PEDIDO[it._pedido]||'Pedir trailer';
  function vestirPedir(b,it){ b.disabled=!!it._pedido; b.textContent=textoPedido(it); }
  async function falarPedido(it,pedir){ const f=it.f, tipo=f.tipo==='Série'?'serie':'filme', base=SITES.filmes.replace(/\/?$/,'')+'/pedido-trailer', p=await QuasarAcesso.passe();
    const r=await fetch(pedir?base:base+`?tipo=${tipo}&id=${f.id}`,{method:pedir?'POST':'GET',headers:{Authorization:'Bearer '+p,...(pedir?{'Content-Type':'application/json'}:{})},body:pedir?JSON.stringify({tipo,id:String(f.id||''),titulo:f.titulo||it.nome||''}):undefined}); if(!r.ok) throw new Error('pedido'); return (await r.json()).estado||(pedir?'novo':''); }
  function mostrarPedido(it){ if(est.item!==it) return; atualizarPedirBtn(); const b=document.querySelector('.tr-pedir'); if(b) vestirPedir(b,it); }
  function atualizarPedirBtn(){ const it=est.item, sem=semTrailer(it); pedirBtn.hidden=!sem; B.classList.toggle('sem-trailer',sem); if(sem){ vestirPedir(pedirBtn,it); if(!it._pedidoVisto){ it._pedidoVisto=true; falarPedido(it,false).then(e=>{ if(PEDIDO[e]&&!it._pedido){ it._pedido=e; mostrarPedido(it); } }).catch(()=>0); } } acertarAcoes(); }
  async function pedirTrailer(it){ if(!it||!it.f||it._pedido) return; it._pedido='indo'; mostrarPedido(it); let e='';
    try{ e=await falarPedido(it,true); }catch(x){ it._pedido=''; mostrarPedido(it); return avisar('Não deu agora. Toque de novo.'); }
    if(e==='pronto'){ it._pedido=''; it._semTrailerAuto=false; if(est.item!==it) return; if(est.tela==='painel') voltarPara('detalhe'); sair(); return preparar(); } // o trailer já existe: abre na hora
    it._pedido=PEDIDO[e]?e:'novo'; mostrarPedido(it); if(it._pedido==='novo') avisar('Pedido enviado.'); }
  function atualizarCotaPill(){
    if(!cotaPill) return;
    if(dono()||!cota||cota.limite==null||!emMov(est.item)||semTrailer(est.item)){ cotaPill.hidden=true; atualizarPedirBtn(); return; }
    const restam=cota.restam!=null?Number(cota.restam):Math.max(0,Number(cota.limite)-Number(cota.usados||0))+Number(cota.extras||0);
    cotaPill.hidden=false;
    cotaPill.classList.toggle('zerou',restam<=0);
    cotaPill.textContent=restam>0?`🎬 Restam ${restam} ${restam===1?'vídeo':'vídeos'} · +10 no Pix`:'⚡ 0 vídeos · Comprar 10 no Pix (R$ 9,90)';
    atualizarPedirBtn();
  }
  function abrirAvisoPix({titulo='Seus vídeos do mês acabaram',texto='Pacote extra: 10 vídeos por R$ 9,90 no Pix. Libera na hora.',motivo='videos'}={}){
    if(caixaPix) caixaPix.remove();
    const u=conta(), quem=u&&u.nome?` (${u.nome})`:'', msg=motivo==='narrados'?`Olá! Quero comprar o pacote extra de 10 créditos de Narração por R$ 9,90 no Pix no Quasar Studio${quem}.`:`Olá! Quero comprar o pacote extra de 10 créditos de Vídeo/Trailer por R$ 9,90 no Pix no Quasar Studio${quem}.`;
    const fechar=()=>{ if(caixaPix){ caixaPix.remove(); caixaPix=null; } };
    caixaPix=el('div',{id:'cotaPix',role:'dialog','aria-modal':'true','aria-label':titulo,onclick:e=>{ if(e.target===caixaPix) fechar(); }},
      el('div',{className:'pix-card'},
        el('div',{className:'pix-ico','aria-hidden':'true',textContent:'⚡'}),
        el('h3',{textContent:titulo}),
        el('p',{textContent:texto}),
        el('a',{className:'pix-btn',href:'https://wa.me/5585991723927?text='+encodeURIComponent(msg),target:'_blank',rel:'noopener',textContent:'Comprar 10 créditos · R$ 9,90 no Pix'}),
        el('button',{type:'button',className:'pix-fechar',textContent:'Fechar',onclick:fechar})));
    B.append(caixaPix);
    caixaPix.querySelector('.pix-btn').focus();
  }

  // ---------- baixar e compartilhar ----------
  const nome=(it,f)=>nomeDoArquivo(it,f,0,1).replace(/\.png$/,'.mp4'), arquivoDe=(r,s=true)=>s||!r.mudo?r.blob:r.mudo;
  // limite de vídeos por mês do plano (Plano 2: 30/mês, Plano 3: 60/mês + pacote extra 10 por R$ 9,90). Pedro (dono) não tem limite
  let cota=null; const dono=()=>!window.QuasarAcesso||!conta().papel||conta().papel==='dono', numero=n=>n===1?'1 vídeo':n+' vídeos', volta=c=>new Date(c.volta+'T12:00:00').toLocaleDateString('pt-BR',{day:'numeric',month:'long'}).replace(/^1 /,'1º ');
  const textoCota=()=>{ if(!cota||cota.limite==null) return ''; const restam=cota.restam!=null?Number(cota.restam):Math.max(0,Number(cota.limite)-Number(cota.usados||0))+Number(cota.extras||0); return `Restam ${numero(restam)} no mês.`; };
  async function verCota(){ if(dono()){ atualizarCotaPill(); return ''; } try{ cota=await QuasarAcesso.perguntar('minha_cota'); }catch(e){} atualizarCotaPill(); return textoCota(); }
  async function vaga(it,narrado){ if(dono()) return true; let r=null; try{ r=await QuasarAcesso.perguntar('usar_video',{p_item:String(it.id).replace(/[^\w.:-]/g,'_').slice(0,80),p_narrado:narrado}); }catch(e){ avisar('Sem internet agora. Tente de novo.'); return false; } if(r&&r.limite!=null){ cota=r; atualizarCotaPill(); } if(r&&r.ok) return true;
    if(r&&r.motivo==='videos'){ abrirAvisoPix({titulo:r.limite?'Seus vídeos do mês acabaram':'Libere vídeos com trailer',texto:r.limite?`Você usou ${numero(r.limite)} neste mês. Pacote extra: 10 vídeos por R$ 9,90 no Pix.`:'Pacote extra: 10 vídeos por R$ 9,90 no Pix ou ative o Plano Vídeo.',motivo:'videos'}); return false; }
    if(r&&r.motivo==='narrados'){ abrirAvisoPix({titulo:'Suas narrações do mês acabaram',texto:`Volta em ${volta(r)} — ou compre o pacote extra de 10 créditos por R$ 9,90 no Pix.`,motivo:'narrados'}); return false; }
    avisar('Não deu agora. Entre de novo e tente outra vez.',false); return false; }
  const comVoz=(it,s)=>!ehFilme(it)&&!!(s&&atual&&atual.som&&somDe(it)&&somDe(it)!=='torcida');
  async function baixar(s){ const it=est.item, f=est.formato; if(baixando) return; baixando=true; $('baixar').classList.add('ocupado'); try{ avisar('Preparando o vídeo',true); it._quer=true; const r=atual||await preparar(); if(!r||!r.blob){ if(r){ if(r.semTrailer) $('aviso').classList.remove('vista'); return; } throw 0; } if(emMov(it)&&!await vaga(it,comVoz(it,s!==false))) return; const b=arquivoDe(r,s), n=nome(it,f); await salvarArquivo(b,n); const u=pronto[pecaChave(it,f)], parado=u?await fetch(u).then(x=>x.blob()):null; if(parado) await guardarBanner(it,f,b,n,parado); avisar(`Vídeo salvo! (${(b.size/1048576).toFixed(1).replace('.',',')} MB)`); }
    catch(e){ avisar('Não salvou agora. Toque de novo.'); } finally{ baixando=false; $('baixar').classList.remove('ocupado'); } }
  function menu(){ const it=est.item, m=emMov(it); if(!m&&!ehVideo(it)) return false; const x=(t,f)=>el('button',{role:'menuitem',textContent:t,onclick:()=>{ fecharMenu(); f(); }}), l=[]; if(m&&atual&&atual.som) l.push(x('Baixar sem som',()=>baixar(false)));
    const b=m?atual&&arquivoDe(atual):it.png; try{ if(b&&navigator.canShare&&navigator.canShare({files:[new File([b],'a.mp4',{type:'video/mp4'})]})) l.push(x('Compartilhar',async()=>{ if(m&&!await vaga(it,comVoz(it,true))) return; navigator.share({files:[new File([b],m?nome(it,est.formato):it.arquivo,{type:'video/mp4'})]}).catch(()=>0); })); }catch(e){}
    if(!l.length) return true; $('menu').replaceChildren(...l); $('menu').hidden=false; $('mais').setAttribute('aria-expanded','true'); return true; }
  function salvo(it){ if(!ehVideo(it)) return; vez++; tocar({url:it.url,som:false,blob:it.png}); }
  if(plano()==='imagem') verCota().then(()=>{ if(pode('torcida')) marcar(); }); // plano Imagem que comprou vídeos extras também usa o vídeo
  marcar(); return {lugar,escolher,usarSom,usarNarracao,gastar,emTeste,podeVoz:k=>pode(k)||usado.has(k),temModos,sair,marcar,preparar,salvo,baixar,verCota,abrirAvisoPix,atualizarCotaPill,pedirTrailer,vestirPedir,menu,prontos,existe}; })();
