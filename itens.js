// O que aparece nas filas: os jogos do dia, a lista Jogos do dia e os filmes. Cada item guarda em "d" tudo o que o banner precisa.
// Minha marca, preferências e Meus banners ficam separados por login neste aparelho. O dono segue com os nomes de sempre, então nada do que ele já salvou se perde;
// cada cliente tem os seus, com o número do cadastro no nome.
const DE_QUEM=(c=>c&&c.id&&c.papel!=='dono'?c.id+'_':'')(self.quasarCliente), LUGARES_DE_GUARDAR=DE_QUEM?['gb2m_'+DE_QUEM]:['gb2m_','qs_'];
const guarda={ ler(k,p){ for(const pre of LUGARES_DE_GUARDAR) try{ const v=localStorage.getItem(pre+k); if(v!=null) return JSON.parse(v)??p; }catch(e){} return p; }, gravar(k,v){ try{ v==null?LUGARES_DE_GUARDAR.forEach(p=>localStorage.removeItem(p+k)):localStorage.setItem(LUGARES_DE_GUARDAR[0]+k,JSON.stringify(v)); return true; }catch(e){ return false; } } };
const CENARIO={nba:'Quadra',luta:'Octógono'};
const EM_CORES=['Noite de decisão','Mosaico','Chuva','Gramado de perto','Torcida em festa','Pôr do sol','Fogos no estádio','Túnel em cores'];
const dia={iso:'',estado:'buscando',itens:[],lista:null,vez:0}, extras=[], nba={esporte:'nba',iso:'',estado:'',itens:[],lista:null,vez:0}, luta={esporte:'luta',eventos:[],evento:null,estado:'',itens:[],lista:null,vez:0}; // extras: confrontos montados à mão
const filmes=Filmes.LISTA.map(f=>({id:'f_'+f.id,v:0,tipo:'filme',f,nome:f.titulo,comp:f.tipo,resumo:`${f.genero}, ${f.ano}. Título de exemplo`,sin:f.sinopse,dados:[['Ano',String(f.ano)],['Gênero',f.genero],[f.tipo==='Série'?'Temporadas':'Duração',f.dur.replace(/ temporadas?/,'')]],d:{f,nomes:NOME_PADRAO,cor:f.cor}}));
const todos=()=>[...extras,...(dia.lista?[dia.lista]:[]),...dia.itens,...(nba.lista?[nba.lista]:[]),...nba.itens,...luta.itens,...Catalogo.cat.itens,...filmes,...(typeof Eventos!=='undefined'?Eventos.itens():[])], porId=id=>todos().find(i=>i.id===id);
const mudar=(it,f)=>{ f(it.d); it.v++; }; // toda mudança passa por aqui: o número novo faz o banner ser redesenhado
const dataLonga=iso=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'numeric',month:'long'}).format(new Date(iso)), diaDe=iso=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date(iso)), horaDe=iso=>Fontes.quando(iso).split(' ').pop().toLowerCase();
const somarDias=(iso,n)=>{ const t=new Date(iso+'T12:00:00Z'); t.setUTCDate(t.getUTCDate()+n); return t.toISOString().slice(0,10); };
const comoDia=iso=>{ const h=Fontes.hoje(); return iso===h?'hoje':iso===somarDias(h,1)?'amanhã':dataLonga(iso+'T12:00:00Z'); };
function separarCores(d){ const n=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)), a=n(d.casa.cor), b=n(d.fora.cor); if(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<70) d.fora.cor=Math.max(...b)<70?'#c9ced6':'#1c1c1c'; }

// a taça e, quando a ESPN não tem, a logo da competição do próprio jogo (config.js)
const tacaDe=j=>TACAS[j.liga||(j.casa||{}).liga]||{};
// a segunda foto (corpo inteiro) só entra nos cortes do vídeo se a camisa foi conferida: a fonte guarda foto de clube antigo
const CAMISA_OK=new Set([...Object.values(FOTOS_CORPO).flat().map(f=>f[1]),...CORPO_CONFERIDO]), corpoCerto=u=>u&&CAMISA_OK.has(u.split('/').pop().replace(/\.\w+$/,''))?u:undefined;
function itemDeJogo(j,n=0){ const lado=t=>({nome:t.nome,cor:t.cor,escudo:t.escudo,foto:null,rosto:null,zoom:1,x:0,y:0}), L=t=>({time:t,opcoes:[],jogador:'',elenco:null}), q=diaDe(j.data);
  const it={id:'j_'+(j.id||'m'+Date.now()),v:0,tipo:'jogo',jogo:j,esporte:j.esporte||'',comp:j.comp,compLogo:j.compLogo,buscando:true,mexeu:false,lados:{casa:L(j.casa),fora:L(j.fora)},
    d:{casa:lado(j.casa),fora:lado(j.fora),comp:j.comp,compLogo:j.compLogo||tacaDe(j).logo||'',taca:tacaDe(j).taca||'',quando:Fontes.quando(j.data),local:j.local||'',categoria:j.categoria||'',canais:[j.categoria,...(j.canais||[j.local])].filter(Boolean),canaisTexto:(j.canais||[]).join(', '),destaque:guarda.ler('cor','#ffb21f'),destaqueT:guarda.ler('corT',''),nomesT:guarda.ler('nomesT',0),modelo:'duelo',fundo:CENARIO[j.esporte]||'Túnel em cores',efeito:null,nomes:guarda.ler('nomes',NOME_PADRAO),colorido:guarda.ler('colorido',false),luzTimes:guarda.ler('luzTimes',.35)}};
  separarCores(it.d); Object.defineProperties(it,{ nome:{get:()=>`${it.d.casa.nome} x ${it.d.fora.nome}`}, resumo:{get:()=>`${j.comp}, ${comoDia(q)} às ${horaDe(j.data)}`}, dados:{get:()=>[['Data',(q===Fontes.hoje()?'Hoje, ':'')+dataLonga(j.data)],['Horário',horaDe(j.data)],...(j.categoria?[['Categoria',j.categoria]]:[]),...(j.local?[[j.esporte?'Arena':'Estádio',j.local.split(' · ')[0]]]:[]),['Destaques',it.buscando?'Buscando as fotos':destaques(it)]]} }); return it; }
const destaques=it=>{ const f=['casa','fora'].map(k=>it.d[k].foto?it.lados[k].jogador:null); return f.every(Boolean)?f.join(' e '):it.d.modelo==='duelo'?(it.esporte==='luta'?'Duelo de bandeiras':'Duelo de escudos'):`Sem foto de ${['casa','fora'].filter((k,i)=>!f[i]).map(k=>it.d[k].nome).join(' e ')}`; };

const chaveFundo=e=>e?'fundoLista_'+e:'fundoLista';

// ---------- Jogos do dia: um banner só com a lista ----------
function itemLista(js,iso,esporte=''){ const fora=new Set(guarda.ler('campFora',[])), canais=guarda.ler('canais',{}), comps=[...new Set(js.map(j=>j.comp))];
  const linhas=[...js].sort((a,b)=>new Date(a.data)-new Date(b.data)).map(j=>({id:j.id,comp:j.comp,casa:{nome:j.casa.nome,cor:j.casa.cor,escudo:j.casa.escudo},fora:{nome:j.fora.nome,cor:j.fora.cor,escudo:j.fora.escudo},hora:Fontes.quando(j.data).split(' ').pop(),ord:+new Date(j.data),canal:canais[j.id]||'',sim:!fora.has(j.comp)}));
  const it={id:'lista_'+esporte+iso,v:0,tipo:'lista',esporte,iso,linhas,comps,logos:Object.fromEntries(comps.map(c=>[c,(js.find(j=>j.comp===c)||{}).compLogo])),pagina:0,nome:'Jogos do dia',comp:comps.length===1?comps[0]:`${comps.length} campeonatos`,compLogo:comps.length===1?js[0].compLogo:null,
    d:{grupos:[],data:new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'}).format(new Date(iso+'T12:00:00Z')),modelo:guarda.ler('modeloLista','neon'),fundo:guarda.ler(chaveFundo(esporte),CENARIO[esporte]||'Noite de decisão'),efeito:null,nomes:guarda.ler('nomes',NOME_PADRAO),colorido:guarda.ler('colorido',false),luzTimes:guarda.ler('luzTimes',.35)}};
  Object.defineProperties(it,{ resumo:{get:()=>{ const n=quantos(it); return `${n} ${n===1?'jogo':'jogos'} de ${comoDia(iso)}`; }}, dados:{get:()=>[['Data',(iso===Fontes.hoje()?'Hoje, ':'')+dataLonga(iso+'T12:00:00Z')],['Jogos',String(quantos(it))],...(paginasDe(it).length>1?[['Imagens',String(paginasDe(it).length)]]:[])]} });
  agrupar(it); corDaLista(it); return it; }
const quantos=it=>it.d.grupos.reduce((s,g)=>s+g.itens.length,0), paginasDe=(it,f=est.formato)=>it.tipo==='lista'?(it.d.modelo==='faixas'?Banner.lista:Banner.neon).paginas(it.d.grupos,f):[1];
const agrupar=it=>{ it.d.grupos=it.comps.map(c=>({comp:c,logo:it.logos[c],itens:it.linhas.filter(l=>l.comp===c&&l.sim)})).filter(g=>g.itens.length); };
function corDaLista(it){ const s=guarda.ler('corLista',null), dl=corDaLogo(cliente.logo), v=s==='logo'?dl:s; it.d.cor=v||dl||'#1f9bff'; it.d.acento=v||dl||'#1f9bff'; it.d.cor2=guarda.ler('corLista2','')||it.d.cor; }

// ---------- o dia ----------
// guarda os últimos quatro dias abertos, por até dois dias
const Dias={ ler(k){ try{ const g=JSON.parse(localStorage.getItem('gb3_'+k)); return g&&Date.now()-g.t<1728e5?g.v:null; }catch(e){ return null; } },
  gravar(k,v){ try{ const ks=Object.keys(localStorage).filter(x=>x.startsWith('gb3_dia_')&&x!=='gb3_'+k).map(x=>[x,(JSON.parse(localStorage.getItem(x))||{}).t||0]).sort((a,b)=>b[1]-a[1]); ks.slice(3).forEach(x=>localStorage.removeItem(x[0])); localStorage.setItem('gb3_'+k,JSON.stringify({t:Date.now(),v})); }catch(e){} } };
async function buscarDia(iso,avisar,A=dia){ const v=++A.vez; A.iso=iso; A.estado='buscando'; A.itens=[]; A.lista=null; avisar();
  const por=js=>{ const fotos=Escolhas.ler(), ja=new Map(A.itens.map(i=>[i._cru,i])); A.itens=js.map((j,n)=>{ const c=JSON.stringify(j), i=ja.get(c)||itemDeJogo(j,n); if(i._cru!==c){ i._cru=c; if(!Fontes.pronto) Escolhas.por(i,fotos); } return i; }); A.lista=js.length?itemLista(js,iso,A.esporte):null; A.estado=js.length?'pronto':'vazio'; if(js.length){ const j=A.itens[0].d, f=SITES.fundos.find(x=>x.nome===j.fundo); aquecer([f&&f.url,j.compLogo&&j.compLogo+PEQUENO,...['casa','fora'].map(k=>j[k].escudo&&j[k].escudo+PEQUENO)]); } avisar(); fotografarTodos(v,A.itens.filter(i=>i.buscando),A); };
  // o dia que já foi aberto aparece na hora, do jeito que ficou guardado; a busca confere por trás e só troca o que mudou
  const k='dia_'+(A.esporte||'')+iso, antes=Fontes.pronto?null:Dias.ler(k); if(antes&&antes.length) por(antes);
  try{ const js=await Fontes.jogos(iso,A.esporte); if(v!==A.vez) return; if(antes&&antes.length&&(!js.length||JSON.stringify(js)===JSON.stringify(antes))) return; if(js.length) Dias.gravar(k,js); por(js); }catch(e){ if(v!==A.vez||A.itens.length) return; A.estado='erro'; avisar(); } }
async function buscarLutas(ev,avisar){ const v=++luta.vez; luta.estado='buscando'; luta.itens=[]; luta.evento=ev||luta.evento; avisar();
  try{ if(!luta.eventos.length) luta.eventos=await Fontes.eventos(); if(v!==luta.vez) return; luta.evento=luta.evento||luta.eventos[0]; const ls=luta.evento?await Fontes.lutas(luta.evento):[]; if(v!==luta.vez) return; luta.itens=ls.map(itemDeJogo); luta.estado=ls.length?'pronto':'vazio'; }catch(e){ if(v!==luta.vez) return; luta.estado='erro'; }
  avisar(); fotografarTodos(v,luta.itens,luta); }
// as fotos chegam uma a uma; primeiro as do jogo que está em foco e dos vizinhos
let emFoco=()=>null; const aoMudar=[]; const avisarMudanca=it=>aoMudar.forEach(f=>f(it));
async function fotografarTodos(v,lista,A=dia){ const f=[...lista], proximo=()=>{ const a=emFoco(), i=Math.max(0,f.indexOf(a)); return f.splice(i,1)[0]; }; await Promise.all([0,1].map(async()=>{ while(f.length&&(v==null||v===A.vez)) await fotografar(proximo()); })); }
// o Túnel é o modelo principal do futebol
const MODELO=it=>it.esporte?'confronto':'chegada';
// a foto escolhida para cada jogo fica anotada: na próxima visita ela já entra, sem procurar de novo
const Escolhas={ ler(){ try{ return JSON.parse(localStorage.getItem('gb3_fotos'))||{}; }catch(e){ return {}; } },
  anotar(it){ if(Fontes.pronto||it.mexeu||!it.jogo.id) return; const m=this.ler(), L=k=>[it.lados[k].jogador,it.d[k].foto,it.d[k].rosto,it.d[k].corpo]; m[it.id]={t:Date.now(),casa:L('casa'),fora:L('fora')}; const ks=Object.keys(m).sort((a,b)=>m[b].t-m[a].t); ks.slice(80).forEach(k=>delete m[k]); try{ localStorage.setItem('gb3_fotos',JSON.stringify(m)); }catch(e){} },
  por(it,m){ const e=m[it.id]; if(!e||Date.now()-e.t>1728e5) return; for(const k of ['casa','fora']){ const [nome,foto,rosto,corpo]=e[k], o={nome,foto,rosto,corpo}; it.lados[k].opcoes.push(o); usarFoto(it,k,o); } it.d.modelo=MODELO(it); it.v=1; it.buscando=false; } };
async function fotografar(it){ await Promise.all(['casa','fora'].map(k=>it.d[k].foto?0:destaque(it,k,true))); it.buscando=false; if(it.d.casa.foto&&it.d.fora.foto&&!it.mexeu) mudar(it,d=>d.modelo=MODELO(it)); if(it.d.modelo===MODELO(it)) Escolhas.anotar(it); avisarMudanca(it); }
const usarFoto=(it,k,o)=>{ Object.assign(it.d[k],{foto:o.foto,rosto:o.rosto||null,corpo:o.corpo||undefined,zoom:1,x:0,y:0}); it.lados[k].jogador=o.nome; it.v++; };
const recorteDe=(L,p)=>Fontes.recorte(p.nome,L.time.completo,p.inteiro,{esporte:L.time.esporte,reserva:p.reserva});
const abreFoto=async o=>!!(await img(o.foto));
// rapido: para no primeiro destaque com recorte. Senão, junta até 5 opções para trocar.
async function destaque(it,k,rapido){ const L=it.lados[k];
  const tentar=async ds=>{ for(const p of ds){ if(rapido?it.d[k].foto:L.opcoes.length>=5) return; const ja=L.opcoes.find(o=>o.nome===p.nome); if(ja&&(rapido||ja.acao!=null)) continue; let r=null; try{ r=await recorteDe(L,p); }catch(e){ return; } if(!r) continue; if(ja){ ja.acao=r.acao||''; continue; } const o={nome:p.nome,foto:r.foto,acao:r.acao||'',corpo:corpoCerto(r.acao)}; if(!it.d[k].foto){ if(await abreFoto(o)){ L.opcoes.push(o); if(!it.d[k].foto) usarFoto(it,k,o); } } else L.opcoes.push(o); } };
  try{ await tentar(await Fontes.destaques(L.time,3,rapido)); if(!it.d[k].foto||!rapido) await tentar(await Fontes.destaques(L.time,rapido?4:7)); }catch(e){} } // na lista, até 4 nomes: a chave grátis tem limite por minuto

// ---------- outra foto: o elenco inteiro, com os destaques antes, e os três tipos de foto ----------
const TIPOS=[['pose','Pose'],['corpo','Corpo inteiro'],['frente','De lado'],['festa','Comemorando']]; // cada jogador escolhe a sua posição, sem depender do outro lado
const doCatalogo=L=>{ if(Fontes.pronto||L.time.esporte) return []; const n=L.time.completo, k=Object.keys(FOTOS_CORPO).find(c=>Fontes.mesmoClube(n,c)); return k?FOTOS_CORPO[k].map(([nome,a,t='',rosto])=>({nome,foto:SITES.corpo+a+'.png',t,rosto})):[]; };
const fotosDoTipo=(L,lado,t)=>doCatalogo(L).filter(o=>t==='frente'?o.t.includes(lado==='casa'?'d':'e'):t==='festa'?o.t.includes('f'):!o.t);
const emPe=L=>L.opcoes.filter(o=>o.acao&&o.acao!==o.foto).map(o=>({nome:o.nome,foto:o.acao}));
const doTipo=(it,k,t)=>t==='corpo'?emPe(it.lados[k]):fotosDoTipo(it.lados[k],k,t);
const tiposPara=(it,k)=>TIPOS.filter(([t])=>t==='pose'||doTipo(it,k,t).length);
const listaDeFotos=(it,k)=>{ const L=it.lados[k], t=L.tipoFoto||'pose'; if(t!=='pose') return doTipo(it,k,t); if(!L.somou){ L.somou=true; fotosDoTipo(L,k,'pose').forEach(o=>{ if(!L.opcoes.some(x=>x.foto===o.foto)) L.opcoes.push(o); }); } return L.opcoes; };
// procura mais um nome do elenco que tenha foto recortada
async function maisUmaFoto(it,k){ const L=it.lados[k]; if(!L.elenco) try{ L.elenco=await Fontes.destaques(L.time,40); }catch(e){ return null; }
  while(L.elenco.length){ const e=L.elenco.shift(); if(L.opcoes.some(o=>o.nome===e.nome)) continue; let r=null; try{ r=await recorteDe(L,e); }catch(x){ L.elenco.unshift(e); return null; } if(!r) continue; const o={nome:e.nome,foto:r.foto,acao:r.acao||'',corpo:corpoCerto(r.acao)}; if(!await abreFoto(o)) continue; L.opcoes.push(o); return o; } return null; }
async function porTipoDeFoto(it,k,t){ const L=it.lados[k], antes=L.tipoFoto; L.tipoFoto=t; const l=listaDeFotos(it,k), o=l.find(x=>x.nome===L.jogador)||l[0]; if(!o||!await abreFoto(o)){ L.tipoFoto=antes; return false; } usarFoto(it,k,o); if(it.d.modelo==='duelo'&&it.d.casa.foto&&it.d.fora.foto) it.d.modelo='confronto'; return true; }
