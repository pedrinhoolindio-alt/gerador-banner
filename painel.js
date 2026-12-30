// O painel Personalizar: tudo o que muda no banner, com miniaturas. Também o menu de baixar.
const ABAS={ jogo:['Fundo','Modelo','Foto','Nomes e cores','Textos','Efeito'], lista:['Fundo','Modelo','Cores e letra','Jogos','Efeito'], filme:['Trailer','Modelo','Estilo do título','Cor','Efeito','Textos'], evento:['Arquivos','Vídeo','Clima','Cor','Textos'] };
const ehDonoPainel=()=>!window.quasarCliente||window.quasarCliente.papel==='dono';
const PALETA=[['Azul','#2f8bff'],['Verde','#19e35a'],['Vermelho','#ff3b46'],['Dourado','#ffb21f'],['Roxo','#b56bff'],['Rosa','#ff6ab5'],['Ciano','#29d6e6'],['Branco','#f2f5f8']];
let ladoFoto='casa', modoFoto='fotos', vezPainel=0;
function montarPainel(){ const m=emMov(est.item), temTr=typeof Movimento==='undefined'||Movimento.temModos(est.item), l=m&&est.item.tipo==='jogo'?ABAS.jogo.filter(a=>!['Modelo','Efeito'].includes(a)):ABAS[est.item.tipo].filter(a=>(a!=='Trailer'&&a!=='Vídeo')||temTr).filter(a=>a!=='Arquivos'||ehDonoPainel()).filter(a=>a!=='Modelo'||est.item.tipo!=='filme'||(est.item.f.cartaz&&(est.item.f.fundo||est.item.f.limpo))); if(!l.includes(est.aba)) est.aba=l[0]; $('abas').replaceChildren(...l.map(a=>el('button',{className:'ficha',role:'tab',textContent:a,'aria-selected':String(a===est.aba),onclick:e=>{ if(a===est.aba) return; est.aba=a; [...$('abas').children].forEach(b=>b.setAttribute('aria-selected',String(b.textContent===a))); e.currentTarget.scrollIntoView({block:'nearest',inline:'center',behavior:calmo?'auto':'smooth'}); montarOpcoes(true); }}))); montarOpcoes(); }
// muda o item, marca a miniatura certa e redesenha. mexeu: as fotos que chegarem depois não trocam o que a pessoa escolheu
function aplicar(f,{salvar,recontar}={}){ const it=est.item; mudar(it,f); it.mexeu=true; if(salvar) for(const [k,v] of Object.entries(salvar)) guarda.gravar(k,v); [...$('opcoes').children,...$('reguas').querySelectorAll('.ficha')].forEach(x=>x._m&&x.setAttribute('aria-pressed',String(!!x._m()))); if(recontar) preencher(it); redesenhar(); }
function montarOpcoes(jaAberto){ const it=est.item, d=it.d, a=est.aba, o=$('opcoes'), l=[], rs=[]; vezPainel++; o.scrollTop=0; o.scrollLeft=0; let n=0; o.className=a==='Textos'||a==='Jogos'||a==='Trailer'||a==='Vídeo'||a==='Arquivos'||(a==='Foto'&&modoFoto==='encaixe')?'campos':['Nomes e cores','Cores e letra','Estilo do título','Cor'].includes(a)?'cores':'';
  const por=e=>{ e.style.setProperty('--i',Math.min(n++,16)); l.push(e); return e; };
  const op=(nome,{marcado=()=>false,foto,fundo,muda,classe='',icone})=>{ const f=el('div',{className:'foto'}), b=el('button',{className:'opcao '+classe,'aria-pressed':String(!!marcado()),onclick:()=>{ if(!marcado()) muda(b); }},f,el('span',{textContent:nome})); b._m=marcado; if(fundo) f.style.background=fundo; if(icone) f.append(el('b',{className:'mais',textContent:icone})); if(foto){ const im=el('img',{alt:''}); f.append(im); Promise.resolve(foto()).then(async u=>{ if(!u) return; im.src=u; try{ await im.decode(); }catch(e){} im.classList.add('ok'); }); } return por(b); };
  const enviar=(nome,f,classe='')=>{ const i=el('input',{type:'file',accept:'image/*','aria-label':nome}); i.onchange=()=>{ const x=i.files[0]; i.value=''; if(x) f(x); }; const b=el('label',{className:'opcao envio '+classe},el('div',{className:'foto'},el('b',{className:'mais',textContent:'+'})),el('span',{textContent:nome}),i); return por(b); };
  const mini=(chave,m)=>()=>{ const x={...d,...m}; if(emMov(it)&&it.tipo==='jogo') x.modelo='chegada'; return pedir(`mini|${it.id}|${it.v}|${cliente.v||0}|${emMov(it)&&it.tipo==='jogo'?'mov':''}${chave}`,()=>vezMini===vezPainel?urlDe({tipo:it.tipo,d:x,formato:'feed',menor:[288,360],q:.82}):null,3,it); }, vezMini=vezPainel;
  const linhaDe=(...x)=>rs.push(el('div',{className:'linhaFichas'},...x.filter(Boolean))), chave=(nome,m,f)=>{ const b=ficha(nome,m(),()=>{ if(!m()) f(b); }); b._m=m; return b; };
  const regua=(nome,min,max,v,f,onde=rs,mostra=x=>Math.round(x*100)+'%')=>{ const s=el('output',{textContent:mostra(v)}), r=el('input',{type:'range',min:min*100,max:max*100,value:v*100,'aria-label':nome}); let t; r.oninput=()=>{ s.textContent=mostra(r.value/100); clearTimeout(t); t=setTimeout(()=>f(r.value/100),160); }; const b=el('div',{className:'largo opcao'},el('label',{},nome,s),r); b.style.setProperty('--i',0); onde.push(b); };
  const cor=(nome,c,m,f)=>op(nome,{marcado:m,fundo:c,classe:'cor',muda:f}), livre=(nome,v,f)=>{ const i=el('input',{type:'color',value:v,'aria-label':nome}); let t; i.oninput=()=>{ b.firstChild.style.background=i.value; clearTimeout(t); t=setTimeout(()=>f(i.value),200); }; const b=el('label',{className:'opcao cor envio'},el('div',{className:'foto',style:{background:v}}),el('span',{textContent:nome}),i); return por(b); };
  const campo=(nome,v,f,extra={})=>{ const i=el('input',{type:'text',value:v,...extra}); let t; i.oninput=()=>{ clearTimeout(t); t=setTimeout(()=>f(i.value),420); }; return por(el('label',{className:'campo opcao'},nome,i)); };
  const titulo=t=>por(el('p',{className:'sub opcao',textContent:t}));

  if(a==='Fundo'){ linhaDe(chave('Fundo escuro',()=>!d.colorido,()=>aplicar(d=>d.colorido=false,{salvar:{colorido:false}})),chave('Fundo na cor',()=>!!d.colorido,()=>aplicar(d=>{ d.colorido=true; if((SITES.fundos.find(x=>x.nome===d.fundo)||{}).cor){ d.fundo='Faixas'; d.fundoMeu=null; } },{salvar:{colorido:true}})));
    regua(it.tipo==='lista'?'Luz na cor do banner':'Luz na cor dos times',0,1,d.luzTimes,v=>aplicar(d=>d.luzTimes=v,{salvar:{luzTimes:v}}));
    const usa=nome=>()=>aplicar(d=>{ d.fundo=nome; d.fundoMeu=null; depois=()=>cenaDoItem(it); },it.tipo==='lista'?{salvar:{[chaveFundo(it.esporte)]:nome}}:{});
    // NBA e lutas: o cenário próprio e os fundos sem campo de futebol
    if(it.esporte) op(CENARIO[it.esporte],{marcado:()=>!d.fundoMeu&&d.fundo===CENARIO[it.esporte],foto:mini('fc',{fundo:CENARIO[it.esporte],fundoMeu:null}),muda:usa(CENARIO[it.esporte])});
    SITES.fundos.filter(x=>x.cor).concat(SITES.fundos.filter(x=>!x.cor)).filter(x=>!it.esporte||['Faixas','Pinceladas','Concreto'].includes(x.nome)).forEach(x=>op(x.nome,{marcado:()=>!d.fundoMeu&&d.fundo===x.nome,foto:()=>x.url.replace(/fundos\/(.+)\.\w+$/,'fundos/mini/$1.webp'),muda:usa(x.nome)}));
    ['Estádio','Refletores','Diagonal','Raios','Pontos','Arquibancada'].filter(x=>!it.esporte||['Diagonal','Raios','Pontos'].includes(x)).forEach(x=>op(x,{marcado:()=>!d.fundoMeu&&d.fundo===x,foto:mini('f'+x,{fundo:x,fundoMeu:null}),muda:usa(x)}));
    enviar('Enviar um fundo',f=>aplicar(d=>{ d.fundoMeu=URL.createObjectURL(f); depois=()=>cenaDoItem(it); })); }
  if(a==='Modelo'){ if(it.tipo==='lista') [['neon','Neon'],['faixas','Faixas']].forEach(([k,t])=>op(t,{marcado:()=>d.modelo===k,foto:mini('m'+k,{modelo:k}),muda:()=>{ it.pagina=0; aplicar(d=>d.modelo=k,{salvar:{modeloLista:k},recontar:true}); }}));
    else if(it.tipo==='filme') [['arte','Arte cheia'],['cartaz','Cartaz']].forEach(([k,t])=>op(t,{marcado:()=>d.modelo===k,foto:mini('m'+k,{modelo:k}),muda:()=>aplicar(d=>d.modelo=k)}));
    else { const f=d.casa.foto&&d.fora.foto; [...(it.esporte?[]:[['chegada','Túnel']]),['confronto','Confronto'],['classico','Clássico'],['duelo',it.esporte==='luta'?'Duelo de bandeiras':'Duelo de escudos']].filter(([k])=>f||k==='confronto'||k==='duelo').forEach(([k,t])=>op(t,{marcado:()=>d.modelo===k,foto:mini('m'+k,{modelo:k}),muda:()=>aplicar(d=>d.modelo=k,{recontar:true})})); } }
  if(a==='Efeito'){ const ativo=()=>d.efeitoMeu?'':d.efeito||Banner.EFEITOS[EF_ENERGIA].nome; [...Banner.EFEITOS].sort((x,y)=>!!y.energia-!!x.energia).filter(e=>e.nome!=='Meu efeito').forEach(e=>op(e.nome,{marcado:()=>ativo()===e.nome,foto:mini('e'+e.nome,{efeito:e.nome,efeitoMeu:null}),muda:()=>aplicar(d=>{ d.efeito=e.nome; d.efeitoMeu=null; })})); enviar('Enviar um efeito',f=>aplicar(d=>d.efeitoMeu=URL.createObjectURL(f))); }
  if(['Nomes e cores','Cores e letra','Estilo do título'].includes(a)){
    if(it.tipo==='lista'){ const dl=corDaLogo(cliente.logo), s=()=>guarda.ler('corLista',null), pc=v=>{ guarda.gravar('corLista',v); aplicar(()=>corDaLista(it)); }; if(dl) cor('Cor da logo',dl,()=>s()==='logo'||!s(),()=>pc('logo')); Banner.neon.CORES.forEach(([n,c])=>cor(n,c,()=>s()===c||(!s()&&!dl&&c==='#1f9bff'),()=>pc(c))); livre('Outra cor',d.cor,pc);
      if(d.colorido){ titulo('Segunda cor, para o degradê'); const p2=v=>{ guarda.gravar('corLista2',v); aplicar(()=>corDaLista(it)); }; cor('Uma cor só',d.cor,()=>!guarda.ler('corLista2',''),()=>p2('')); Banner.neon.CORES.forEach(([n,c])=>cor(n,c,()=>guarda.ler('corLista2','')===c,()=>p2(c))); } titulo('Estilo da letra'); }
    // no Túnel e no vídeo o estilo começa em Do modelo; escolher um vale para o banner e para o vídeo
    const T=it.tipo==='jogo'&&(emMov(it)||d.modelo==='chegada'), qual=()=>T?d.nomesT:d.nomes, qualCor=()=>T?d.destaqueT:d.destaque, porCor=v=>aplicar(d=>{ d.destaque=v; d.destaqueT=v; },{salvar:{cor:v,corT:v}});
    Banner.NOMES.forEach((e,i)=>op(e.nome,{marcado:()=>qual()===i,foto:mini('n'+i,{nomes:i,nomesT:i}),muda:()=>aplicar(d=>{ d.nomes=i; if(it.tipo==='jogo') d.nomesT=i; },it.tipo==='filme'?{}:{salvar:it.tipo==='jogo'?{nomes:i,nomesT:i}:{nomes:i}})}));
    if(it.tipo==='jogo'){ titulo('Cor do X e do VS'); if(T) cor('Do modelo','linear-gradient(120deg,'+d.casa.cor+' 50%,'+d.fora.cor+' 50%)',()=>!d.destaqueT,()=>aplicar(d=>d.destaqueT='',{salvar:{corT:''}})); PALETA.forEach(([n,c])=>cor(n,c,()=>qualCor()===c,()=>porCor(c))); livre('Outra cor',qualCor()||d.destaque,porCor); } }
  if(a==='Cor'&&it.tipo==='evento') [...PALETA,['Rosa choque','#ff2d78']].forEach(([n,c])=>cor(n,c,()=>d.cor===c,()=>aplicar(d=>d.cor=c)));
  if(a==='Cor'&&it.tipo==='filme'&&it.f.real) op('Do filme',{marcado:()=>!d.cor,foto:()=>it.f.cartazMini,classe:'cor',muda:()=>aplicar(d=>d.cor=null)});
  if(a==='Cor'&&it.tipo==='filme') [...(it.f.real?[]:[['Do filme',it.f.cor]]),...PALETA].forEach(([n,c])=>cor(n,c,()=>d.cor===c,()=>aplicar(d=>d.cor=c)));
  if(a==='Clima'&&it.tipo==='evento'){
    Object.entries(Banner.evento.VARIACOES).forEach(([k,v])=>op(v.nome,{
      marcado:()=>d.variacao===k,
      fundo:`linear-gradient(135deg,${v.cor},${v.cor2})`,
      muda:()=>aplicar(d=>{ d.variacao=k; d.chamada=v.chamada; d.cor=v.cor; d.cor2=v.cor2; })
    }));
  }
  if(a==='Textos'&&it.tipo==='evento'){
    campo('Nome do programa / evento',d.titulo||'',v=>aplicar(d=>d.titulo=v.trim()||'Evento'),{maxLength:60});
    campo('Chamada principal',d.chamada||'',v=>aplicar(d=>d.chamada=v),{maxLength:60,placeholder:'Ex.: VAI COMEÇAR!'});
    campo('Subtítulo',d.subtitulo||'',v=>aplicar(d=>d.subtitulo=v),{maxLength:110});
    campo('Data',d.data||'',v=>aplicar(d=>d.data=v),{maxLength:26,placeholder:'Ex.: SEG 12 JAN'});
    campo('Horário',d.hora||'',v=>aplicar(d=>d.hora=v),{maxLength:18,placeholder:'Ex.: 22H25'});
    campo('Canal / Local',d.local||'',v=>aplicar(d=>d.local=v),{maxLength:50,placeholder:'Ex.: TV GLOBO · GLOBOPLAY'});
    campo('Participantes (separados por vírgula)',(d.participantes||[]).join(', '),v=>aplicar(d=>d.participantes=v.split(',').map(x=>x.trim()).filter(Boolean).slice(0,6)),{maxLength:180});
  }
  else if(a==='Textos'&&it.tipo==='filme'){ const f=it.f, troca=(k,v)=>aplicar(d=>{ if(v==null) delete d[k]; else d[k]=v; }), v=k=>d[k]??f[k]??''; campo('Título',v('titulo'),x=>troca('titulo',x.trim()||null),{maxLength:70}); campo('Sinopse',v('sinopse'),x=>troca('sinopse',x),{maxLength:400,placeholder:'Vazio, sai sem sinopse'}); campo('Gênero',v('genero'),x=>troca('genero',x),{maxLength:26}); campo('Ano',v('ano'),x=>troca('ano',x),{maxLength:9}); campo(f.tipo==='Série'?'Temporadas':'Duração',v('dur'),x=>troca('dur',x),{maxLength:16}); if(f.nota) campo('Nota',v('nota'),x=>troca('nota',x),{maxLength:5,placeholder:'Vazio, sai sem nota'}); }
  else if(a==='Textos'){ campo('Data e horário',d.quando,v=>aplicar(d=>d.quando=v)); if(it.esporte==='luta') campo('Categoria',d.categoria,v=>aplicar(d=>{ const i=d.canais.indexOf(d.categoria); if(i>=0) d.canais.splice(i,1); d.categoria=v.trim(); if(d.categoria) d.canais.unshift(d.categoria); }),{maxLength:40}); campo('Canais, separados por vírgula',d.canaisTexto,v=>aplicar(d=>{ d.canaisTexto=v; const c=v.split(',').map(t=>t.trim()).filter(Boolean); d.canais=[d.categoria,...(c.length?c:[d.local])].filter(Boolean); }),{placeholder:it.esporte?'Vazio, mostra a arena':'Vazio, mostra o estádio',maxLength:80});
    ['casa','fora'].forEach(k=>{ const L=d[k]; campo(it.esporte==='luta'?(k==='casa'?'Lutador 1':'Lutador 2'):k==='casa'?'Mandante':'Visitante',L.nome,v=>aplicar(d=>d[k].nome=v||it.lados[k].time.nome,{recontar:true}),{maxLength:26}); });
    ['casa','fora'].forEach(k=>{ const L=d[k]; livre(`Cor: ${L.nome}`,/^#[0-9a-f]{6}$/i.test(L.cor)?L.cor:'#888888',v=>aplicar(d=>d[k].cor=v)); enviar(`${it.esporte==='luta'?'Bandeira':'Escudo'}: ${L.nome}`,f=>aplicar(d=>d[k].escudo=URL.createObjectURL(f)),'cor'); }); }
  if(a==='Jogos') jogosDaLista(it,por);
  if(a==='Foto') abaFoto(it,{op,por,enviar,regua,linhaDe,chave,l,rs});
  if(a==='Trailer'&&it.tipo==='filme') abaTrailer(it,{por,regua,linhaDe,chave,rs});
  if(a==='Arquivos'&&it.tipo==='evento'&&ehDonoPainel()){
    const ev=it.ev||(it.ev={});
    const botaoArq=(tit,desc,accept,tem,aoEscolher,aoLimpar)=>{
      const inp=el('input',{type:'file',accept,hidden:true,'aria-label':tit});
      inp.onchange=()=>{ const fl=inp.files&&inp.files[0]; inp.value=''; if(fl) aoEscolher(fl); };
      const bUp=el('button',{type:'button',className:'ficha',style:{background:tem?'#0f5132':'#1268f0',color:'#fff',fontWeight:'700',minHeight:'44px',padding:'0 16px',borderRadius:'10px'},textContent:tem?`✓ Trocar ${tit.toLowerCase()}`:`Subir ${tit.toLowerCase()}`,onclick:()=>inp.click()});
      const bLim=tem&&aoLimpar?el('button',{type:'button',className:'ficha',style:{minHeight:'44px',padding:'0 12px',borderRadius:'10px'},textContent:'Remover',onclick:aoLimpar}):null;
      return por(el('div',{className:'tr-status-card '+(tem?'ok':''),style:{display:'flex',flexDirection:'column',gap:'8px'}},
        el('b',{textContent:tit}),
        el('small',{textContent:desc}),
        el('div',{style:{display:'flex',gap:'8px',flexWrap:'wrap',marginTop:'2px'}},inp,bUp,bLim)));
    };
    botaoArq('Logo','Logo oficial do programa (PNG ou WebP). Entra grande e proporcional no topo.','image/png,image/webp,image/*',!!d.logoUrl,
      fl=>{ const u=URL.createObjectURL(fl); ev.logoUrl=u; aplicar(x=>{ x.logoUrl=u; }); avisar('Logo aplicada no banner!'); montarOpcoes(); },
      ()=>{ ev.logoUrl=''; aplicar(x=>{ x.logoUrl=''; }); montarOpcoes(); });
    botaoArq('Imagem','Foto oficial do programa ou cenário de fundo.','image/*',!!d.imagemUrl,
      fl=>{ const u=URL.createObjectURL(fl); ev.imagemUrl=u; aplicar(x=>{ x.imagemUrl=u; }); avisar('Imagem aplicada no fundo!'); montarOpcoes(); },
      ()=>{ ev.imagemUrl=''; aplicar(x=>{ x.imagemUrl=''; }); montarOpcoes(); });
    botaoArq('Vídeo','Trecho MP4 oficial para tocar no banner em Tela cheia ou Cinema.','video/mp4,video/quicktime,.mp4,.mov',!!ev.videoUrl,
      fl=>{ const u=URL.createObjectURL(fl); ev.videoUrl=u; it.v++; Movimento.sair(); avisar('Vídeo carregado! Toque em Vídeo para ver.'); montarOpcoes(); },
      ()=>{ ev.videoUrl=''; it.v++; Movimento.sair(); montarOpcoes(); });
    botaoArq('Música','Trilha MP3/WAV oficial para tocar por baixo do locutor.','audio/*,.mp3,.m4a,.wav',!!ev.musicaUrl,
      fl=>{ const u=URL.createObjectURL(fl); ev.musicaUrl=u; it.v++; Movimento.sair(); avisar('Música carregada no vídeo!'); montarOpcoes(); },
      ()=>{ ev.musicaUrl=''; it.v++; Movimento.sair(); montarOpcoes(); });
    por(el('a',{href:'entrar/',className:'ficha',style:{display:'inline-flex',alignItems:'center',justifyContent:'center',minHeight:'44px',padding:'0 16px',borderRadius:'10px',textDecoration:'none',fontWeight:'700'},textContent:'Abrir Painel → Eventos (salvar para todos os clientes)'}));
  }
  if(a==='Vídeo'&&it.tipo==='evento'){
    const ve=it.videoEv||(it.videoEv={modo:'cheia',som:true,dur:0,ini:0}), durAtual=Number(ve.dur)||0;
    const atu=mud=>{ it.videoEv={...ve,...mud}; it.v++; if(est.modo!=='movimento'){ est.modo='movimento'; Movimento.sair(); Movimento.marcar(); Movimento.atualizarCotaPill(); } else { Movimento.sair(); Movimento.marcar(); } montarOpcoes(); if(est.tela==='detalhe') Movimento.preparar(); };
    const temV=!!(it.ev&&it.ev.videoUrl), temM=!!(it.ev&&it.ev.musicaUrl), temL=!!(it.ev&&it.ev.locucaoUrl);
    por(el('div',{className:'tr-status-card ok'},
      el('b',{textContent:'🎬 Chamada em vídeo pronta'}),
      el('small',{textContent:[temV?'Vídeo oficial':'Palco animado',temM?'Música oficial':'',temL?'Locutor ElevenLabs':''].filter(Boolean).join(' · ')||'Escolha Tela cheia ou Cinema e toque em Pronto'})));
    linhaDe(chave('Completo',()=>durAtual===0,()=>atu({dur:0,ini:0})),chave('15s',()=>durAtual===15,()=>atu({dur:15})),chave('30s',()=>durAtual===30,()=>atu({dur:30})));
    linhaDe(chave('Tela cheia',()=>(ve.modo||'cheia')==='cheia',()=>atu({modo:'cheia'})),chave('Cinema',()=>ve.modo==='cinema',()=>atu({modo:'cinema'})),el('i',{className:'risco'}),chave('Com som',()=>ve.som!==false,()=>atu({som:true})),chave('Sem som',()=>ve.som===false,()=>atu({som:false})));
    if(temV&&durAtual>0) regua('Começo do vídeo',0,0.45,Math.min(45,ve.ini||0)/100,v=>atu({ini:Math.round(v*100)}),rs,x=>Math.round(x*100)+'s');
  }
  $('reguas').replaceChildren(...rs); o.replaceChildren(...l); if(jaAberto&&!calmo) l.forEach((b,i)=>b.animate([{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'none'}],{duration:260,delay:Math.min(i,12)*18,easing:'cubic-bezier(.16,.9,.24,1)',fill:'backwards'})); }

// ---------- ajustes do trailer: disponíveis para dono e clientes com vídeo (Cinema, Tela cheia, som, duração e entrada) ----------
function abaTrailer(it,{por,regua,linhaDe,chave,rs}){
  const tr=it.trailer||{}, durAtual=Number(tr.dur)||0, temUrl=!!tr.url, durTotal=Math.floor(tr.duracao||0);
  const atualizar=mud=>{ it.trailer={...tr,...mud}; it.v++; if(est.modo!=='movimento'){ est.modo='movimento'; Movimento.sair(); Movimento.marcar(); Movimento.atualizarCotaPill(); } else { Movimento.sair(); Movimento.marcar(); } montarOpcoes(); if(est.tela==='detalhe') Movimento.preparar(); };
  por(el('div',{className:'tr-status-card '+(temUrl?'ok':it._semTrailerAuto?'':'ok')},
    el('b',{textContent:temUrl?'🎬 Trailer pronto':it._semTrailerAuto?'🎬 Sem trailer no acervo ainda':'🎬 Estilo do vídeo'}),
    el('small',{textContent:temUrl?`${Math.round(tr.duracao||0)}s · já entra no seu vídeo`:it._semTrailerAuto?'Escolha o estilo e toque em Pedir trailer para incluir este título':'Escolha Cinema ou Tela cheia — entra no vídeo ao tocar em Pronto ou Baixar vídeo'})));
  const cortes=temUrl?[15,30].filter(s=>s<durTotal):[15,30];
  linhaDe(chave('Completo',()=>durAtual===0,()=>atualizar({dur:0,ini:0})),...cortes.map(s=>chave(s+'s',()=>durAtual===s,()=>atualizar({dur:s,ini:temUrl?Math.min(tr.ini||0,Math.max(0,tr.duracao-s)):0}))));
  linhaDe(chave('Cinema',()=>(tr.modo||'cinema')==='cinema',()=>atualizar({modo:'cinema'})),chave('Tela cheia',()=>tr.modo==='cheia',()=>atualizar({modo:'cheia'})),el('i',{className:'risco'}),chave('Com som',()=>tr.som!==false,()=>atualizar({som:true})),chave('Sem som',()=>tr.som===false,()=>atualizar({som:false})));
  const maxIni=temUrl&&durAtual>0?Math.max(0,Math.floor(tr.duracao-durAtual)):0;
  if(maxIni>=1) regua('Começo do trailer',0,maxIni/100,Math.min(maxIni,tr.ini||0)/100,v=>atualizar({ini:Math.round(v*100)}),rs,x=>Math.round(x*100)+'s');
  linhaDe(chave('Suave',()=>(tr.anim||'suave')==='suave',()=>atualizar({anim:'suave'})),chave('Impacto',()=>tr.anim==='impacto',()=>atualizar({anim:'impacto'})),chave('Direto',()=>tr.anim==='continuo',()=>atualizar({anim:'continuo'})));
}

// ---------- foto: trocar, buscar outra, enviar e encaixar ----------
function abaFoto(it,{op,por,enviar,regua,linhaDe,chave,l,rs}){ const k=ladoFoto, L=it.lados[k], d=it.d, v=vezPainel, ts=tiposPara(it,k), ainda=()=>v===vezPainel&&est.item===it, refazer=()=>ainda()&&montarOpcoes();
  linhaDe(...['casa','fora'].map(q=>ficha(d[q].nome,q===k,()=>{ ladoFoto=q; montarOpcoes(); })),el('i',{className:'risco'}),ficha('Fotos',modoFoto==='fotos',()=>{ modoFoto='fotos'; montarOpcoes(); }),d[k].foto?ficha('Encaixe',modoFoto==='encaixe',()=>{ modoFoto='encaixe'; montarOpcoes(); }):null); if(ts.length>1&&modoFoto==='fotos') linhaDe(...ts.map(([t,n])=>ficha(n,(L.tipoFoto||'pose')===t,async()=>{ avisar('Trocando a foto',true); const ok=await porTipoDeFoto(it,k,t); avisar(ok?(t==='corpo'?'Corpo inteiro. Confira se a camisa é a do clube.':`Foto: ${n.toLowerCase()}.`):'Essa foto não abriu agora. Mantive a de antes.'); it.mexeu=true; preencher(it); redesenhar(); cenaDoItem(it); refazer(); })));
  if(modoFoto==='encaixe'&&d[k].foto){ const q=d[k]; [['Tamanho','zoom',.6,1.8,x=>Math.round(x*100)+'%'],['Para os lados','x',-.4,.4,x=>Math.round(x*100)],['Para cima e para baixo','y',-.3,.3,x=>Math.round(x*100)]].forEach(([n,c,a,b,m])=>{ const u=[]; regua(n,a,b,c==='zoom'?q.zoom:q[c]/100,x=>aplicar(d=>d[k][c]=c==='zoom'?x:x*100),u,m); por(u[0]); }); por(el('button',{className:'ficha opcao',textContent:'Voltar ao encaixe automático',onclick:()=>{ aplicar(d=>Object.assign(d[k],{zoom:1,x:0,y:0})); montarOpcoes(); }})); return; }
  const usar=async o=>{ usarFoto(it,k,o); if(it.d.modelo==='duelo'&&it.d.casa.foto&&it.d.fora.foto) it.d.modelo=MODELO(it); depois=()=>cenaDoItem(it); aplicar(()=>0,{recontar:true}); };
  listaDeFotos(it,k).forEach(o=>op(o.nome,{marcado:()=>d[k].foto===o.foto,foto:()=>o.foto,fundo:`linear-gradient(160deg,${d[k].cor},#10161e)`,classe:'jogadorFoto',muda:()=>usar(o)}));
  if(!Fontes.pronto){ if((L.tipoFoto||'pose')==='pose') op('Outra foto',{icone:'↻',muda:async b=>{ if(b._ocupado) return; const v=L.vistas||(L.vistas=new Set); v.add(d[k].foto); const novas=L.opcoes.filter(o=>!v.has(o.foto)), ja=novas.find(o=>!o.rosto)||novas[0]; if(ja){ v.add(ja.foto); await usar(ja); refazer(); if(novas.length<3) maisUmaFoto(it,k).then(o=>o&&refazer()); return; } // primeiro as que já chegaram; a busca de mais uma segue por trás
    b._ocupado=true; b.classList.add('buscando'); b.lastChild.textContent='Buscando'; const o=await maisUmaFoto(it,k); if(o) await usar(o); else avisar(`Não achei outra foto de ${d[k].nome} agora.`); b._ocupado=false; refazer(); }});
    const i=el('input',{type:'text',placeholder:'Nome do jogador',enterKeyHint:'search','aria-label':'Buscar jogador pelo nome'}); i.onchange=async()=>{ const t=i.value.trim(); if(!t) return; avisar('Procurando',true); let r=null; try{ r=await Fontes.recorte(t,L.time.completo,'',{esporte:L.time.esporte}); }catch(e){} if(!r) return avisar(`Não achei foto de ${t} no ${d[k].nome}.`); const o={nome:r.nome,foto:r.foto,acao:r.acao||'',corpo:corpoCerto(r.acao)}; if(!L.opcoes.some(x=>x.foto===o.foto)) L.opcoes.unshift(o); avisar(`Agora com ${r.nome}.`); L.tipoFoto='pose'; await usar(o); refazer(); }; rs.push(el('label',{className:'campo buscaNome'},i)); }
  enviar('Enviar foto',async f=>{ avisar('Tirando o fundo da foto',true); try{ const cv=await Recorte.tirarFundo(f,t=>avisar(t,true)), b=await new Promise(r=>cv.toBlob(r,'image/png')), o={nome:'sua foto',foto:URL.createObjectURL(b)}; L.tipoFoto='pose'; L.opcoes.unshift(o); await usar(o); avisar('Foto trocada.'); refazer(); }catch(e){ avisar('Não consegui tirar o fundo dessa foto. Tente uma com o jogador inteiro e bem iluminado, ou um PNG já recortado.'); } });
  if(!L.cheio&&!Fontes.pronto){ L.cheio=true; const conta=()=>L.opcoes.length+emPe(L).length, antes=conta(); destaque(it,k,false).then(()=>{ if(conta()>antes) refazer(); }); } }

// ---------- jogos e canais da lista ----------
function jogosDaLista(it,por){ const canais=guarda.ler('canais',{}), fora=new Set(guarda.ler('campFora',[])), ver=()=>{ it.pagina=0; aplicar(()=>agrupar(it),{recontar:true}); };
  it.comps.forEach(c=>{ const seus=it.linhas.filter(l=>l.comp===c), geral=el('input',{type:'checkbox'}), marcas=[], conta=()=>{ const n=seus.filter(l=>l.sim).length; geral.checked=n===seus.length; geral.indeterminate=n>0&&n<seus.length; };
    const linhas=seus.map(l=>{ const m=el('input',{type:'checkbox',checked:l.sim}), tv=el('input',{type:'text',value:l.canal,placeholder:'Canal',maxLength:40,'aria-label':`Canal de ${l.casa.nome} x ${l.fora.nome}`}); let t; marcas.push([m,l]); m.onchange=()=>{ l.sim=m.checked; conta(); ver(); }; tv.oninput=()=>{ l.canal=tv.value.trim(); l.canal?canais[l.id]=l.canal:delete canais[l.id]; guarda.gravar('canais',Object.fromEntries(Object.entries(canais).slice(-200))); clearTimeout(t); t=setTimeout(ver,450); }; return el('div',{className:'linhaJogo'},el('label',{},m,el('b',{textContent:l.hora.toLowerCase()}),el('span',{textContent:`${l.casa.nome} x ${l.fora.nome}`})),tv); });
    geral.onchange=()=>{ marcas.forEach(([m,l])=>{ l.sim=m.checked=geral.checked; }); geral.checked?fora.delete(c):fora.add(c); guarda.gravar('campFora',[...fora]); ver(); }; conta(); por(el('div',{className:'opcao grupoJogos'},it.comps.length>1?el('label',{className:'cabeJogo'},geral,c):null,...linhas)); }); }

// ---------- baixar ----------
const avisar=(t,fica,botao)=>{ const a=$('aviso'); a.style.top=B.classList.contains('pe')&&est.tela!=='fila'?Math.round(caixa($('peca')).y+caixa($('peca')).h+8)+'px':''; a.replaceChildren(t); if(botao) a.append(el('button',{textContent:botao[0],onclick:()=>{ a.classList.remove('vista'); botao[1](); }})); a.classList.add('vista'); clearTimeout(a._t); if(!fica) a._t=setTimeout(()=>a.classList.remove('vista'),botao?6000:2800); };
const noClaude=window.claude&&window.claude.use?window.claude.use('downloads').catch(()=>null):null;
const nomeDoArquivo=(it,f,p,n)=>`${Fontes.limpa(it.tipo==='lista'?'jogos do dia '+it.d.data:it.nome).replace(/ /g,'-')}-${f}${n>1?'-'+(p+1):''}.png`;
async function salvarArquivo(b,nome){ const dl=noClaude&&await noClaude; if(dl) return dl.save({filename:nome,data:b}); const u=URL.createObjectURL(b), a=el('a',{href:u,download:nome}); B.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),6e4); }
const emPng=(it,f,p)=>trabalho('png'+Math.random(),async()=>{ const r=await pintar(pedido(it,{formato:f,pagina:p,imagem:'image/png'})); return r&&r.blob; },20);
let baixando=false; async function baixar(formatos,todasAsImagens){ const it=est.item; if(baixando) return; if(it.tipo==='salvo') return salvarArquivo(it.png,it.arquivo).catch(()=>0); baixando=true; $('baixar').classList.add('ocupado');
  try{ if(it.completar&&!it._cheio) await Promise.race([it.completar(),dorme(4000)]); /* filme: a sinopse inteira vem na consulta do título */ const l=formatos.flatMap(f=>{ const n=paginasDe(it,f).length; return todasAsImagens||formatos.length>1?Array.from({length:n},(_,p)=>[f,p,n]):[[f,Math.min(it.pagina||0,n-1),n]]; }); let q=0;
    for(const [f,p,n] of l){ avisar(l.length>1?`Preparando ${++q} de ${l.length}`:'Preparando a imagem',true); const b=await emPng(it,f,p); if(!b) throw 0; const nome=nomeDoArquivo(it,f,p,n); await salvarArquivo(b,nome); await guardarBanner(it,f,b,nome); if(l.length>1) await dorme(650); }
    avisar(l.length>1?`${l.length} imagens baixadas. Elas também estão em Meus banners.`:'Banner baixado. Ele também está em Meus banners.');
  }catch(e){ e&&e.code==='declined'?avisar('Tudo bem, não baixei.'):avisar('O banner não foi salvo. Tente de novo.'); } baixando=false; $('baixar').classList.remove('ocupado'); }
$('baixar').onclick=()=>emMov(est.item)?Movimento.baixar():baixar([est.formato]);
const fecharMenu=()=>{ $('menu').hidden=true; $('mais').setAttribute('aria-expanded','false'); };
$('mais').onclick=e=>{ e.stopPropagation(); if(!$('menu').hidden) return fecharMenu(); if(Movimento.menu()) return; const it=est.item, n=paginasDe(it).length, x=(t,f)=>el('button',{role:'menuitem',textContent:t,onclick:()=>{ fecharMenu(); f(); }}), l=[]; if(it.tipo!=='salvo'){ if(n>1) l.push(x(`Baixar as ${n} imagens`,()=>baixar([est.formato],true))); l.push(x('Baixar nos 3 formatos',()=>baixar(FORMATOS.map(f=>f[0])))); }
  try{ if(navigator.canShare&&navigator.canShare({files:[new File(['a'],'a.png',{type:'image/png'})]})) l.push(x('Compartilhar',async()=>{ const b=it.tipo==='salvo'?it.png:await emPng(it,est.formato,it.pagina||0); try{ await navigator.share({files:[new File([b],it.arquivo||nomeDoArquivo(it,est.formato,it.pagina||0,n),{type:'image/png'})]}); }catch(e){} })); }catch(e){}
  $('menu').replaceChildren(...l); $('menu').hidden=!l.length; $('mais').setAttribute('aria-expanded','true'); }; addEventListener('click',e=>{ if(!$('menu').contains(e.target)) fecharMenu(); });
