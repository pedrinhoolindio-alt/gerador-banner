// A fala do vídeo: monta a frase inteira a partir do jogo e da marca, no jeito de cada voz, e descobre em que segundo cada nome é dito.
const Fala=(()=>{
  const VOZES=[['seria','Séria'],['engracada','Engraçada'],['empolgada','Empolgada'],['cearense','Cearense']], LIMITE=240;
  // ---- números, horas e dias por extenso
  const UM=['zero','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'], DEZ=['','','vinte','trinta','quarenta','cinquenta'], num=n=>n<20?UM[n]:DEZ[n/10|0]+(n%10?' e '+UM[n%10]:'');
  function hora(h,m){ const min=m===30?' e meia':m?' e '+num(m):''; if(h===0) return 'à meia-noite'+min; if(h===12) return 'ao meio-dia'+min; const q=h>12?h-12:h, t=h<5?' da madrugada':h<12?' da manhã':h<19?' da tarde':' da noite'; return (q===1?'à uma':'às '+(q===2?'duas':num(q)))+min+t; }
  const FUSO='America/Sao_Paulo', parte=(d,o)=>new Intl.DateTimeFormat('pt-BR',{timeZone:FUSO,...o}).format(d), iso=d=>new Intl.DateTimeFormat('en-CA',{timeZone:FUSO}).format(d);
  function dia(quando,agora=new Date()){ const a=iso(quando), n=Math.round((Date.parse(a)-Date.parse(iso(agora)))/864e5); if(n===0) return 'hoje'; if(n===1) return 'amanhã'; if(n>1&&n<7) return parte(quando,{weekday:'long'}).replace('-feira',''); return `dia ${+a.slice(8)===1?'primeiro':+a.slice(8)} de ${parte(quando,{month:'long'})}`; }
  // ---- nomes do jeito que se fala. As fontes abreviam; aqui voltam por inteiro
  const DITOS={'man city':'Manchester City','man united':'Manchester United','man utd':'Manchester United','atlético-mg':'Atlético Mineiro','atletico-mg':'Atlético Mineiro','athletico-pr':'Athletico Paranaense','atlético-pr':'Athletico Paranaense','atlético-go':'Atlético Goianiense','américa-mg':'América Mineiro','américa-rn':'América de Natal','botafogo-sp':'Botafogo de Ribeirão','botafogo-pb':'Botafogo da Paraíba','rb bragantino':'Red Bull Bragantino','bragantino':'Bragantino','vasco da gama':'Vasco','psg':'Paris Saint-Germain','internazionale':'Inter de Milão','inter milan':'Inter de Milão','ac milan':'Milan','crb':'Cê Érre Bê','csa':'Cê Ésse Á','abc':'Á Bê Cê','la lakers':'Los Angeles Lakers','la clippers':'Los Angeles Clippers','spurs':'Spurs','newcastle utd':'Newcastle','nottm forest':'Nottingham Forest','wolves':'Wolverhampton','dortmund':'Borussia Dortmund',"m'gladbach":'Borussia Mönchengladbach','bayern munich':'Bayern de Munique','atlético madrid':'Atlético de Madrid','sporting cp':'Sporting','ldu quito':'Éle Dê Ú','ind. del valle':'Independiente del Valle','independiente dv':'Independiente del Valle'};
  const nomeDito=n=>DITOS[(n||'').trim().toLowerCase()]||(n||'').trim();
  const COMPS={'Supercopa Rei':'pela Supercopa','Brasileirão Série A':'pelo Brasileirão','Brasileirão Série B':'pela Série Bê do Brasileirão','Sul-Americana':'pela Sul-Americana','Paulistão':'pelo Paulistão','Carioca':'pelo Carioca','Gauchão':'pelo Gauchão','Mineiro':'pelo Campeonato Mineiro','Mundial de Clubes':'pelo Mundial de Clubes','Amistosos':'em jogo amistoso','Serie A Italiana':'pelo Campeonato Italiano','Ligue 1':'pelo Campeonato Francês','Bundesliga':'pelo Campeonato Alemão','Liga Portugal':'pelo Campeonato Português','La Liga':'pelo Campeonato Espanhol','FA Cup':'pela Copa da Inglaterra','Argentino':'pelo Campeonato Argentino','Saudi Pro League':'pela Liga Saudita','MLS':'pela Éme Éle Ésse','NBA':'pela Ene Bê Á'};
  function comp(it){ const c=(it.comp||'').trim(); if(it.esporte==='nba') return COMPS.NBA; if(it.esporte==='luta') return 'no '+c.split(':')[0].trim(); return COMPS[c]||(/^(campeonato|brasileir|mundial|torneio|estadual|desafio)/i.test(c)?'pelo ':'pela ')+c; }
  // ---- as frases de cada jeito. Futebol e NBA mudam só no tamanho do jogo; as lutas têm as suas
  const LISTA=(...p)=>p.filter(Boolean).join(', ');
  const FRASES={
    seria:(c,l,n)=>`${c.a}... ${l?'contra':'e'} ${c.b}! ${l?'Dois lutadores, um só vencedor!':n?'Dois gigantes, quatro quartos, um só objetivo!':'Dois gigantes, noventa minutos, um só objetivo!'} ${c.quando&&'É '+c.quando+'! '}Prepara o coração, porque ${l?'essa luta':'esse jogo'} tu não vai perder!`,
    engracada:(c,l)=>`Ei, tu! É, tu mesmo, aí no sofá! Vai perder ${l?'essa luta':'esse jogão'}, é? ${LISTA(c.a+' contra '+c.b,c.quando)}! Desmarca tudo, inventa uma desculpa... só não vai perder ${l?'essa':'esse'}!`,
    empolgada:c=>`Alô, torcida! Chegou a hora! ${c.a}! CONTRA! ${c.b}! ${c.quando&&'É '+c.quando+'! '}Segura o coração... que vai pegar FOGO!`,
    cearense:(c,l)=>`Ei, má! Tu vai perder ${l?'essa luta':'esse jogo'}, é? Deixe de coisa, macho! ${LISTA(c.a+' contra '+c.b,c.quando)}! Vai ser pai d'égua! Avia, senão tu fica é chupando dedo!` };
  function campos(it,marca,ditos={}){ const j=it.jogo||{}, q=new Date(j.data), [h,m]=parte(q,{hour:'2-digit',minute:'2-digit',hour12:false}).split(':').map(Number), nome=k=>it.d[k].nome||'';
    return {a:ditos[nome('casa')]||nomeDito(nome('casa')),b:ditos[nome('fora')]||nomeDito(nome('fora')),dia:dia(q),hora:hora(h%24,m),comp:comp(it),final:marca.empresa?`Vem com a ${marca.falaEmpresa||marca.empresa}!`:''}; }
  const limpo=t=>(t||'').replace(/[\[\]<>{}]/g,' ').replace(/\s+/g,' ').trim();
  function texto(c,voz,esporte){ const x={a:limpo(c.a),b:limpo(c.b),quando:LISTA(limpo(c.dia),limpo(c.hora),limpo(c.comp))}; let f=limpo(c.final); if(f&&!/[.!?…]$/.test(f)) f+='!'; return limpo(FRASES[voz](x,esporte==='luta',esporte==='nba')+' '+f); }
  const custo=(t,voz)=>Math.round((t.length+({seria:14,engracada:9,empolgada:10,cearense:49})[voz])/2);

  // ---- em que segundo cada parte é dita. tempos: o que o servidor mandou (começo de cada palavra); sem ele, estima pelo tamanho das palavras e pelas pausas
  function pistas(t,c,tempos,ini,fim){ let em; const T=tempos&&tempos.inicios;
    if(T&&T.some(v=>v!=null)) em=i=>{ for(let k=i;k<T.length;k++) if(T[k]!=null) return T[k]; return fim; };
    else { const peso=[...t].map(ch=>/[.!?…]/.test(ch)?5:ch===','?3:ch===' '?.6:1), soma=[0]; peso.forEach(p=>soma.push(soma[soma.length-1]+p)); em=i=>ini+(fim-ini)*soma[i]/soma[t.length]; }
    const x={a:limpo(c.a),b:limpo(c.b)}, baixo=t.toLowerCase(), achar=(s,de)=>{ s=limpo(s).toLowerCase(); if(!s) return -1; return baixo.indexOf(s,de); };
    let p=0; const L=[]; for(const [k,s] of [['casa',x.a],['fora',x.b],['data',c.dia],['hora',c.hora],['comp',c.comp]]){ const i=achar(s,p); if(i>=0) p=i+limpo(s).length; L.push([k,i<0?null:em(i)]); }
    const f=limpo(c.final), iF=f?baixo.lastIndexOf(f.toLowerCase().replace(/[.!?…]+$/,'')):-1, fimDe=iF>0?em(iF):fim, r={ini,fim}; let ant=ini-.01;
    // o que não está escrito na fala entra logo depois do anterior, para a tela mostrar tudo mesmo assim
    L.forEach(([k,v],n)=>{ const resta=(L.length-n)*.40, max=fimDe-resta; r[k]=Math.min(max,Math.max(ant+(n?.42:0),v==null?ant+(n===0?Math.min(1.5,(fimDe-ini)*.25):.75):v)); ant=r[k]; });
    r.assina=iF>0&&fim-fimDe>.5&&fimDe>r.comp+.6?fimDe:null; return r; }
  return {VOZES,LIMITE,campos,texto,custo,pistas,nomeDito,hora,dia,comp,limpo};
})();
