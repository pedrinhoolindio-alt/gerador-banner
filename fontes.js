// Busca jogos, destaques, recortes e notícias nos sites de config.js.
const Fontes = (() => {
  const ESPN=SITES.jogos, TSDB=SITES.recortes, LIGAS=CAMPEONATOS, FUSO='America/Sao_Paulo', PRONTO=window.PRONTO||null;
  const CORES={palmeiras:'#0b6b3f',flamengo:'#d10f1c',corinthians:'#1c1c1c','sao paulo':'#d7182a',santos:'#1c1c1c',fluminense:'#7a0f2b','vasco da gama':'#1c1c1c',botafogo:'#1c1c1c',gremio:'#0d80bf',internacional:'#d50000',cruzeiro:'#0b3fa8','atletico mg':'#1c1c1c','athletico pr':'#c8102e',bahia:'#0a56b5',vitoria:'#d3121a',fortaleza:'#1f4e9c',ceara:'#1c1c1c','sport recife':'#c8102e','red bull bragantino':'#d50032',coritiba:'#00603a',chapecoense:'#0a7a3f',mirassol:'#e0b400',remo:'#12305f',juventude:'#0a7a3f',goias:'#0a7a3f',
    everton:'#1b3fa0','brighton hove albion':'#0057b8','ipswich town':'#2b50a8',brentford:'#d8141c',fulham:'#1c1c1c','leeds united':'#1d428a','afc bournemouth':'#c8181f','hull city':'#f18a01','crystal palace':'#1b458f','nottingham forest':'#d50000','west ham united':'#7a263a','wolverhampton wanderers':'#e0a800',
    'manchester city':'#6caddf','manchester united':'#da291c',liverpool:'#c8102e',arsenal:'#ef0107',chelsea:'#034694','tottenham hotspur':'#22305f','newcastle united':'#1c1c1c','real madrid':'#c9a227',barcelona:'#a50044','atletico madrid':'#cb3524',juventus:'#1c1c1c',internazionale:'#0a5cb0','ac milan':'#fb090b','bayern munich':'#dc052d','borussia dortmund':'#fde100','paris saint germain':'#0a3d7a',benfica:'#e20613','sporting cp':'#0a7a4b','fc porto':'#0a4ea2'};
  // Nome na ESPN -> nome na TheSportsDB, só onde não batem
  const APELIDOS={'atletico mg':'atletico mineiro','athletico pr':'athletico paranaense','vasco da gama':'vasco','sport recife':'sport club do recife',internazionale:'inter milan','sporting cp':'sporting','red bull bragantino':'bragantino','wolverhampton wanderers':'wolves','tottenham hotspur':'tottenham'};
  const limpa=t=>(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const mesmoClube=(a,b)=>{ const c=t=>{ t=limpa(t); return APELIDOS[t]||t; }; a=c(a); b=c(b); if(!a||!b) return false; if(a===b||(a.length>3&&b.includes(a))||(b.length>3&&a.includes(b))) return true;
    const x=new Set(['fc','cf','sc','ec','club','clube','de','do','da','ac','afc','united','city','real','atletico']); const B=b.split(' '); return a.split(' ').some(p=>p.length>3&&!x.has(p)&&B.includes(p)); };
  const corTime=(nome,c,c2)=>{ const k=CORES[limpa(nome)]; if(k) return k; const h=v=>/^[0-9a-f]{6}$/i.test(v||'')?'#'+v:null; return h(c)||h(c2)||'#2b5fa8'; };

  const memo={};
  async function json(url,horas=0){
    if(memo[url]) return memo[url];
    try{ const g=JSON.parse(localStorage.getItem('gb2_'+url)); if(g&&Date.now()-g.t<horas*36e5) return g.v; }catch(e){}
    const p=(async()=>{ const r=await fetch(url); if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); })();
    memo[url]=p; p.catch(()=>delete memo[url]); return p;
  }
  const guarda=(url,v)=>{ try{ localStorage.setItem('gb2_'+url,JSON.stringify({t:Date.now(),v})); }catch(e){} };
  const dia=(d,op)=>new Intl.DateTimeFormat('en-CA',{timeZone:FUSO,year:'numeric',month:'2-digit',day:'2-digit',...op}).format(d);
  const hoje=()=>dia(new Date());

  function lerTime(t,liga){ return { id:t.id, liga, nome:t.shortDisplayName||t.displayName, completo:t.displayName, cor:corTime(t.displayName,t.color,t.alternateColor), escudo:t.logo||(t.logos&&t.logos[0]&&t.logos[0].href)||'' }; }
  // NBA e UFC: a ESPN já traz a foto recortada de cada um, com a camisa de agora
  const lideresNBA=c=>{ const v=new Map(); for(const n of ['pointsPerGame','rating','assistsPerGame','reboundsPerGame']) for(const l of (c.leaders||[]).filter(l=>l.name===n)) for(const x of l.leaders||[]){ const a=x.athlete; if(a&&a.displayName&&!v.has(a.displayName)) v.set(a.displayName,{nome:a.displayName,inteiro:a.fullName,reserva:typeof a.headshot==='string'?a.headshot:(a.headshot||{}).href}); } return [...v.values()]; };
  const raiz=slug=>slug.includes('/')?ESPN.replace(/soccer\/$/,''):ESPN;
  const PESOS={strawweight:'Peso-palha',flyweight:'Peso-mosca',bantamweight:'Peso-galo',featherweight:'Peso-pena',lightweight:'Peso-leve',welterweight:'Peso meio-médio',middleweight:'Peso-médio','light heavyweight':'Peso meio-pesado',heavyweight:'Peso-pesado',catchweight:'Peso combinado'};
  const peso=t=>{ const f=/^women'?s /i.test(t||''), p=PESOS[limpa((t||'').replace(/^women'?s /i,''))]; return p?p+(f?' feminino':''):''; };
  // os próximos eventos do UFC, e as lutas de um deles, da principal para a primeira
  const UFC=()=>raiz('mma/ufc')+'mma/ufc/scoreboard', diaLa=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date(d)).replace(/-/g,'');
  const nomeEvento=t=>{ const [a,b]=(t||'').split(': '); return {nome:a,luta:(b||'').replace(/ vs\.? /i,' x ')}; };
  async function eventos(){ if(PRONTO) return []; const j=await json(UFC()), c=((j.leagues||[])[0]||{}).calendar||[], hj=Date.now(); return c.filter(e=>new Date(e.endDate||e.startDate)>hj).slice(0,8).map(e=>({...nomeEvento(e.label),data:e.startDate,dia:diaLa(e.startDate)})); }
  async function lutas(ev){ const j=await json(`${UFC()}?dates=${ev.dia}`), e=(j.events||[])[0]; if(!e) return []; const lg=((j.leagues||[])[0]||{}).logos||[], logo=(lg.find(l=>(l.rel||[]).includes('dark'))||lg[0]||{}).href||'', {nome}=nomeEvento(e.name);
    return [...e.competitions].reverse().filter(c=>c.competitors.length===2&&c.competitors.every(x=>x.athlete)).map((c,i)=>{ const [a,b]=[...c.competitors].sort((x,y)=>x.order-y.order), v=c.venue||(e.venues||[])[0], r=((c.format||{}).regulation||{}).periods, cat=peso((c.type||{}).abbreviation||(c.type||{}).text);
      const lado=(x,cor)=>{ const t=x.athlete, curto=(t.shortName||'').replace(/^\S+\.\s*/,'')||t.displayName.split(' ').slice(1).join(' ')||t.displayName, foto=`${SITES.retratos}mma/players/full/${x.id}.png`; return {id:x.id,liga:'mma/ufc',esporte:'luta',nome:curto,completo:t.displayName,cor,escudo:(t.flag||{}).href||'',cartel:((x.records||[])[0]||{}).summary||'',lideres:[{nome:t.displayName,inteiro:t.fullName,reserva:foto}]}; };
      return {id:'l'+c.id,liga:'mma/ufc',esporte:'luta',comp:nome,compLogo:logo,data:c.date||e.date,local:lugar(v),categoria:[cat,r?`${r} rounds`:''].filter(Boolean).join(', '),principal:i===0,casa:lado(a,'#e01b24'),fora:lado(b,'#1f6bff')}; }); }
  const lider=c=>(c.leaders||[]).filter(l=>/goal/i.test(l.name)).flatMap(l=>l.leaders||[]).map(l=>({nome:l.athlete&&(l.athlete.displayName||l.athlete.fullName),inteiro:l.athlete&&l.athlete.fullName,gols:l.value})).filter(x=>x.nome);

  const lugar=v=>v&&v.fullName?[v.fullName,v.address&&(v.address.city||'').split(',')[0]].filter(Boolean).join(' · '):'';
  async function jogos(iso,esporte){
    if(PRONTO) return PRONTO.jogos;
    const a=iso.replace(/-/g,''), ant=dia(new Date(iso+'T12:00:00Z').getTime()-864e5).replace(/-/g,'');
    const ligas=esporte==='nba'?[['basketball/nba','NBA']]:LIGAS, rs=await Promise.allSettled(ligas.map(async([slug,nome])=>{ const B=raiz(slug), LD=esporte==='nba'?lideresNBA:lider;
      // A ESPN só aceita um dia por busca, e o dia dela vira às 5h daqui: jogo de madrugada nas Américas vem no dia anterior
      const [j,j0]=await Promise.all([json(`${B}${slug}/scoreboard?dates=${a}`), /^(usa|fifa|conmebol|arg|basket)/.test(slug)?json(`${B}${slug}/scoreboard?dates=${ant}`).catch(()=>({})):{}]), lg=(j.leagues&&j.leagues[0])||{}, ls=lg.logos||[];
      const logo=(ls.find(l=>(l.rel||[]).includes('dark'))||ls[0]||{}).href||'';
      return [...(j0.events||[]),...(j.events||[])].filter(e=>dia(new Date(e.date))===iso).map(e=>{ const c=e.competitions[0].competitors, h=c.find(x=>x.homeAway==='home'), v=c.find(x=>x.homeAway==='away');
        return { id:e.id, liga:slug, esporte:esporte||'', comp:nome, compLogo:logo, data:e.date, local:lugar(e.competitions[0].venue), casa:{...lerTime(h.team,slug),esporte:esporte||'',lideres:LD(h)}, fora:{...lerTime(v.team,slug),esporte:esporte||'',lideres:LD(v)} }; });
    }));
    if(rs.every(r=>r.status==='rejected')) throw new Error('sem resposta');
    return rs.flatMap(r=>r.status==='fulfilled'?r.value:[]);
  }
  // A lista de times da ESPN não abre dentro de outro site; a classificação e o cadastro de clubes abrem
  const API2=ESPN.replace('/apis/site/v2/','/apis/v2/'), NUCLEO='https://sports.core.api.espn.com/v2/sports/soccer/leagues/';
  const acharTimes=(o,l=[])=>{ if(!o||typeof o!=='object') return l; if(Array.isArray(o)) o.forEach(x=>acharTimes(x,l)); else { if(o.team&&o.team.id&&o.team.displayName) l.push(o.team); for(const k of ['children','standings','entries']) acharTimes(o[k],l); } return l; };
  const unicos=l=>[...new Map(l.map(t=>[t.id,t])).values()].sort((a,b)=>a.completo.localeCompare(b.completo,'pt'));
  async function times(slug){ let l=[]; try{ l=acharTimes(await json(`${API2}${slug}/standings`)); }catch(e){}
    if(l.length<4){ const lista=async q=>{ try{ return (await json(`${NUCLEO}${slug}/${q}teams?limit=150`)).items||[]; }catch(e){ return []; } }, ano=+hoje().slice(0,4); let r=[]; for(const q of [`seasons/${ano}/`,`seasons/${ano-1}/`,'']) if((r=await lista(q)).length) break;
      l=(await Promise.all(r.map(x=>json(x.$ref.replace(/^http:/,'https:')).catch(()=>null)))).filter(t=>t&&t.displayName); }
    return unicos(l.map(t=>({...lerTime(t,slug),semCor:!t.color&&!CORES[limpa(t.displayName)]}))); }
  // a classificação não traz a cor do clube: busca só a de quem foi escolhido
  async function comCor(t){ if(!t.semCor) return t; try{ const j=await json(`${NUCLEO}${t.liga}/teams/${t.id}`); return {...t,semCor:false,cor:corTime(t.completo,j.color,j.alternateColor)}; }catch(e){ return t; } }
  async function logoLiga(slug){ try{ const j=await json(`${ESPN}${slug}/scoreboard`); const ls=(j.leagues[0].logos)||[]; return (ls.find(l=>(l.rel||[]).includes('dark'))||ls[0]||{}).href||''; }catch(e){ return ''; } }

  // Destaques: quem mais fez gols na temporada, segundo a ESPN
  async function destaques(time,quantos=6,rapido=false){
    if(rapido&&(time.lideres||[]).length) return time.lideres.slice(0,quantos);
    const nomes=new Map(); (time.lideres||[]).forEach(l=>nomes.set(limpa(l.nome),{nome:l.nome,inteiro:l.inteiro,gols:l.gols||0,pos:'F'}));
    if(PRONTO) return [...nomes.values()];
    if(time.esporte==='luta') return time.lideres;
    if(time.esporte==='nba'){ let as=[]; try{ as=(await json(`${raiz(time.liga)}${time.liga}/teams/${time.id}/roster`)).athletes||[]; }catch(e){} const r=new Map(time.lideres.map(l=>[l.nome,l])); as.forEach(a=>{ if(!r.has(a.displayName)&&(a.headshot||{}).href) r.set(a.displayName,{nome:a.displayName,inteiro:a.fullName,reserva:a.headshot.href}); }); return [...r.values()].slice(0,quantos); }
    // Clube brasileiro: vale o Brasileirão, também em copa e estadual. No começo da temporada a ESPN ainda não tem elenco ou gols: vale a anterior
    const br=/^(bra|conmebol|fifa\.cwc)/.test(time.liga), ano=+hoje().slice(0,4);
    const elenco=async(lg,s)=>{ try{ const j=await json(`${ESPN}${lg}/teams/${time.id}/roster${s?'?season='+s:''}`); return (j.athletes||[]).flatMap(a=>a.items||[a]); }catch(e){ return []; } };
    const num=(a,n)=>{ for(const c of ((a.statistics||{}).splits||{}).categories||[]) for(const s of c.stats||[]) if(s.name===n) return s.value||0; return 0; };
    for(const lg of br?[...new Set(['bra.1',time.liga,'bra.2'])]:[time.liga]){
      let as=await elenco(lg); if(!as.some(a=>num(a,'totalGoals')>0)){ const antes=(await Promise.all([ano,ano-1].map(y=>elenco(lg,y)))).find(l=>l.some(a=>num(a,'totalGoals')>0)); if(antes){ const ficou=new Set(as.map(a=>a.id)); as=as.length?antes.filter(a=>ficou.has(a.id)).concat(as):antes; } }
      as.forEach(a=>{ const k=limpa(a.displayName), x=nomes.get(k); nomes.set(k,{nome:a.displayName,inteiro:a.fullName,gols:Math.max(num(a,'totalGoals'),x?x.gols:0),pos:(a.position||{}).abbreviation||'',jogos:Math.max(num(a,'appearances'),(x&&x.jogos)||0)}); });
      if(as.length) break;
    }
    const peso=p=>({F:3,M:2,D:1}[p]||0);
    return [...nomes.values()].sort((a,b)=>b.gols-a.gols||peso(b.pos)-peso(a.pos)||(b.jogos||0)-(a.jogos||0)).slice(0,quantos);
  }
  // Recorte do jogador, só quando o clube confere (evita homônimo)
  // A chave grátis aceita 30 buscas por minuto: fila para não estourar
  let fila=Promise.resolve(); const horas=[];
  const vaga=()=>fila=fila.then(async()=>{ while(horas.length&&Date.now()-horas[0]>61e3) horas.shift(); if(horas.length>=SITES.recortesPorMinuto) await new Promise(r=>setTimeout(r,61e3-(Date.now()-horas[0]))); horas.push(Date.now()); });
  const guardado=(url,h)=>{ try{ const g=JSON.parse(localStorage.getItem('gb2_'+url)); return g&&Date.now()-g.t<h*36e5; }catch(e){ return false; } };
  async function recorte(nome,clube,inteiro,{esporte='',reserva=''}={}){
    if(reserva&&!PRONTO) return {nome,clube,foto:reserva,acao:''};
    if(PRONTO){ const k=limpa(nome), a=Object.keys(PRONTO.fotos).find(n=>limpa(n)===k||limpa(n).includes(k)); return a?{nome:a,clube,foto:PRONTO.fotos[a]}:null; }
    const especial=NOMES_DE_BUSCA[limpa(nome)+'|'+limpa(clube)]; if(especial) inteiro=especial;
    for(const n of [...new Set([inteiro,nome].filter(Boolean))]){
      const url=`${TSDB}searchplayers.php?p=${encodeURIComponent(n)}`; let j; try{ if(!memo[url]&&!guardado(url,168)) await vaga(); j=await json(url,168); }catch(e){ if(/429/.test(e.message)) throw e; continue; }
      const ps=(j.player||[]).filter(p=>!p.strSport||p.strSport===({nba:'Basketball',luta:'Fighting'}[esporte]||'Soccer')); guarda(url,{player:ps.map(({strPlayer,strTeam,strCutout,strRender,strSport})=>({strPlayer,strTeam,strCutout,strRender,strSport}))});
      const p=ps.find(p=>(p.strCutout||p.strRender)&&(!clube||esporte==='luta'||mesmoClube(clube,p.strTeam)));
      if(p) return { nome:p.strPlayer, clube:p.strTeam, foto:p.strCutout||p.strRender, acao:p.strCutout?p.strRender:'' };
    }
    return null;
  }
  const carregar=(src,cors=true)=>new Promise(ok=>{ const i=new Image(); if(cors) i.crossOrigin='anonymous'; i.onload=()=>ok(i); i.onerror=()=>ok(null); i.src=src; });
  async function imagem(url){ if(!url) return null; if(/^(blob|data):/.test(url)) return carregar(url,false); if(!/:/.test(url)) return (await carregar(url))||carregar(url,false);
    return (await carregar(url+(url.includes('?')?'&':'?')+'cors=1')) || carregar(SITES.ponte+encodeURIComponent(url.replace(/^https?:\/\//,''))); }
  function quando(iso){ const p=Object.fromEntries(new Intl.DateTimeFormat('pt-BR',{timeZone:FUSO,weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(new Date(iso)).map(x=>[x.type,x.value]));
    const u=t=>t.replace('.','').toUpperCase(); return `${u(p.weekday)} ${p.day}.${u(p.month)} ${+p.hour}H${p.minute==='00'?'':p.minute}`; }
  async function noticias(){ if(PRONTO) return PRONTO.noticias; const j=await json(SITES.noticias);
    return (j.articles||[]).map(a=>({titulo:a.headline,quando:a.published,link:((a.links||{}).web||{}).href||'',fonte:'ESPN Brasil'})).filter(n=>n.titulo&&/^https:\/\//.test(n.link)); }
  return { pronto:!!PRONTO, noticias, LIGAS, hoje, jogos, eventos, lutas, times, comCor, logoLiga, destaques, recorte, imagem, quando, limpa, mesmoClube };
})();
