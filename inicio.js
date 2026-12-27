// Início: o mosaico dobrado (mosaico.js) e, embaixo dele, as amostras prontas (amostras.js). O painel tocado cresce até a tela e vira a seção.
const Inicio=(()=>{ const raiz=$('inicio'); let m=null, a=null, pronto=null, chegou=false;
  const A=(id,nome,tipo,l=640,h=800,o)=>({nome,tipo,l,a:h,img:`amostras/${id}.webp`,...o}), AMOSTRAS=[
    A('supercopa','Flamengo x Palmeiras','Futebol, vídeo',1080,1920,{video:'amostras/supercopa-p.mp4',videoGrande:'amostras/supercopa.mp4'}),
    A('villa-leeds','Aston Villa x Leeds','Futebol'), A('filme-1','A Fábrica de Sonhos','Filme',720,1280), A('lista','Jogos do dia','Futebol, lista'), A('hull-liverpool','Hull x Liverpool','Futebol'), A('serie-1','The Creep Tapes','Série',720,1280),
    A('duelo','Duelo de escudos','Futebol',720,1280), A('ipswich-brentford','Ipswich x Brentford','Futebol'), A('newcastle-city','Newcastle x Man City','Futebol',720,1280), A('spurs-bournemouth','Spurs x Bournemouth','Futebol') ];
  // com a porta ligada, a página só aparece depois de conferir quem entrou: a folha espera para se abrir à vista
  const liberado=async()=>{ if(!window.QuasarAcesso) return; for(let i=0;i<200&&!window.quasarCliente;i++) await dorme(50); };
  // onde o nome do painel para: em cima do título da própria seção
  const titulo=(pe,W,H)=>({x:L.m,y:H-L.bt-L.ch*1.24-L.u*3-(pe?92:78),corpo:pe?Math.min(W*.15,64):Math.max(40,L.u*8)});
  // o mosaico já nasceu em abertura.js, antes do resto do gerador: aqui ele recebe o que fazer ao abrir, e as amostras entram embaixo
  function montar(){ return pronto||(pronto=(async()=>{ const o=QuasarAbertura; m=o.m; Object.assign(o,{titulo,aoComecar(){ folga(1500); parar(); B.classList.add('indo'); },aoAbrir:entrar,aoCheio(){ setTimeout(()=>B.classList.add('dentro'),40); },aoVoltar(){ B.classList.remove('dentro','indo'); }}); if(!m.ocupada) m.medir();
    a=QuasarAmostras($('amostras'),{itens:AMOSTRAS,rolagem:raiz,aoAbrir:historia,aoFechar:historia}); contar(); raiz.addEventListener('scroll',()=>m.dobrar(.26*raiz.scrollTop/Math.max(1,raiz.scrollHeight-raiz.clientHeight)),{passive:true}); o.pronto(); })()); }
  // a seção aparece por cima do painel, que ainda termina de crescer
  function entrar(id){ raiz.scrollTop=0; est.sec=id; est.foco=0; est.tocou=false; marcarSecao(); cenaDaSecao(); montarSecao(); B.style.setProperty('--sentido',1); B.classList.add('entrando'); B.offsetWidth; requestAnimationFrame(()=>B.classList.remove('entrando')); adiantar(); historia(); setTimeout(()=>{ const f=$('s_'+id); f&&!B.classList.contains('pe')&&f.focus({preventScroll:true}); f&&f.blur(); },80); }
  async function chegar(){ await montar(); await QuasarAbertura.chegou; chegou=true; adiantarFilmes(); }
  // com o Início parado na tela, a lista de novidades e as primeiras capas já vão chegando, sem pressa. Quem pediu economia de dados fica de fora
  async function adiantarFilmes(){ if(!Catalogo.ligado()||(navigator.connection||{}).saveData) return; await dorme(500); await new Promise(r=>window.requestIdleCallback?requestIdleCallback(r,{timeout:2500}):setTimeout(r,300)); if(est.sec!=='inicio'||Catalogo.cat.estado) return; await abrirFilmes('Novidades'); if(est.sec==='inicio') Catalogo.cat.itens.slice(0,4).forEach(i=>{ if(i.f.cartazMeio){ const m=new Image; m.crossOrigin='anonymous'; m.fetchPriority='low'; m.src=i.f.cartazMeio; } }); }
  // quem já está em outra seção (link direto): o mosaico fica pronto atrás, com o painel dela aberto
  async function atras(id){ B.classList.add('dentro','indo'); await montar(); B.classList.add('chegou'); chegou=true; if(est.sec!=='inicio') m.por(est.sec); }
  async function abrir(id){ await montar(); if(!m.ocupada) m.abrir(id); }
  async function voltar(){ if(est.sec==='inicio'||(m&&m.ocupada)) return; await montar(); if(est.tela!=='fila') voltarPara('fila',true); parar(); folga(1300); const de=est.sec, v=++trocando; m.por(de); B.style.setProperty('--sentido',-1); B.classList.add('saindo'); await dorme(calmo?0:150); if(v!==trocando) return; est.sec='inicio'; est.foco=0; est.tocou=false; marcarSecao(); montarSecao(); raiz.scrollTop=0; B.classList.remove('saindo'); if(!Fontes.pronto&&dia.iso&&dia.iso!==Fontes.hoje()) abrirDia(Fontes.hoje()); historia(); await m.voltar(); cenaDaSecao(); }
  // o número de jogos do dia embaixo de "Futebol"
  function contar(){ if(!m) return; const n=dia.iso===Fontes.hoje()?dia.itens.length:0; m.notar('futebol',n?`${n} ${n===1?'jogo':'jogos'} hoje`:''); }

  // ---------- o voltar do celular fecha o que estiver aberto, em vez de sair da página ----------
  let passo=false; const emCasa=()=>est.sec==='inicio'&&est.tela==='fila'&&!(a&&a.aberta>=0)&&!B.classList.contains('folha');
  function historia(){ setTimeout(()=>{ if(emCasa()===!passo) return; if(!passo){ passo=true; history.pushState({q:1},''); } else { passo=false; history.back(); } },0); }
  addEventListener('popstate',()=>{ if(!passo) return; passo=false; if(B.classList.contains('folha')) fecharFolha(); else if(a&&a.aberta>=0) a.fechar(); else voltarUm(); setTimeout(historia,60); });
  new MutationObserver(historia).observe(B,{attributes:true,attributeFilter:['data-tela','data-sec','class']});
  const sair=el('button',{id:'sair',textContent:'Sair',hidden:!window.QuasarAcesso,onclick:async()=>{ sair.disabled=true; await Promise.all([Catalogo.esquecer(),caches.delete('quasar-banners').catch(()=>0)]); await QuasarAcesso.sair(); location.replace('entrar/'); }});   // só o dono: volta para a tela de escolher entre criar banner e clientes. Quem confere o dono é o servidor, na entrada e na lista de clientes
  const painel=el('button',{id:'painelDono',textContent:'Painel',title:'Voltar para criar banner ou clientes',hidden:true,onclick:()=>location.assign('entrar/')}); $('topo').append(el('div',{id:'conta'},painel,sair));
  if(window.QuasarAcesso) liberado().then(()=>{ const c=window.quasarCliente||{}; painel.hidden=c.papel!=='dono'&&!c.revendedor; });
  return {montar,chegar,atras,abrir,voltar,contar,get amostra(){ return !!a&&a.aberta>=0; },fecharAmostra:()=>a.fechar(),get mosaico(){ return m; }}; })();
