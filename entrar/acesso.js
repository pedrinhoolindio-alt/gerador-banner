// Quasar Studio: sessão do cliente. Só a chave pública fica aqui; quem manda no que cada um pode ver são as regras do banco.
window.QuasarAcesso=(()=>{
  const BASE='https://hwstdgykminhggfrkwhn.supabase.co', CHAVE='sb_publishable_uS_gYshRI2hjRAgMetdw3A_5vjgBnvi', LUGAR='quasar-acesso', QUEM='quasar-quem';
  // No GitHub os arquivos são abertos e quem barra é o porteiro.js. Nos outros endereços o servidor só entrega o gerador com o cookie de acesso (servidor-site)
  const FECHADO=location.port==='8787'||!/(^|\.)(github\.io|githack\.com|quasaria\.com\.br|localhost|127\.0\.0\.1)$/.test(location.hostname);
  const falha=(tipo,texto)=>Object.assign(new Error(texto||tipo),{tipo});
  const ler=()=>{ for(const l of ['localStorage','sessionStorage']) try{ const v=JSON.parse(window[l].getItem(LUGAR)); if(v?.renova) return {...v,manter:l==='localStorage'}; }catch{ /* sem espaço guardado */ } return memoria; };
  let memoria=null;
  function gravar(d,manter){ memoria={passe:d.access_token,renova:d.refresh_token,ate:Date.now()+d.expires_in*1000,manter}; try{ window[manter?'sessionStorage':'localStorage'].removeItem(LUGAR); window[manter?'localStorage':'sessionStorage'].setItem(LUGAR,JSON.stringify(memoria)); }catch{ /* fica só na memória */ } return memoria; }
  // site fechado: ao sair, os arquivos do gerador e as capas guardados saem do aparelho junto
  async function esvaziar(){ if(!FECHADO) return; try{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); }catch{ /* sem guarda */ } try{ await Promise.all((await caches.keys()).filter(k=>k.startsWith('quasar-')).map(k=>caches.delete(k))); }catch{ /* nada guardado */ } }
  const esquecerQuem=()=>{ try{ localStorage.removeItem(QUEM); }catch{ /* nada a apagar */ } };
  function apagar(){ memoria=null; esquecerQuem(); for(const l of ['localStorage','sessionStorage']) try{ window[l].removeItem(LUGAR); }catch{ /* nada a apagar */ } }
  async function pedir(caminho,{metodo='POST',corpo,passe}={}){ let r, d;
    try{ r=await fetch(BASE+caminho,{method:metodo,headers:{apikey:CHAVE,...(corpo&&{'Content-Type':'application/json'}),...(passe&&{Authorization:'Bearer '+passe})},body:corpo&&JSON.stringify(corpo),signal:AbortSignal.timeout?.(20000)}); d=await r.json().catch(()=>({})); }catch{ throw falha('rede'); }
    if(r.ok) return d; const c=d.error_code||'';
    throw Object.assign(falha(c==='invalid_credentials'?'dados':c==='user_banned'?'bloqueado':c==='weak_password'?'fraca':c==='same_password'?'mesma':r.status===429?'limite':r.status===401||r.status===403||/refresh_token|session/.test(c)?'sessao':d.erro?'recado':'servidor',d.erro),d.motivo&&{motivo:d.motivo}); }
  // renova o passe quando falta pouco; uma aba de cada vez
  async function passe(){ let s=ler(); if(!s) throw falha('sessao'); if(s.ate-Date.now()>60000) return s.passe;
    const renovar=async()=>{ s=ler(); if(!s) throw falha('sessao'); if(s.ate-Date.now()>60000) return s.passe; try{ return gravar(await pedir('/auth/v1/token?grant_type=refresh_token',{corpo:{refresh_token:s.renova}}),s.manter).passe; }catch(e){ if(e.tipo!=='rede'&&e.tipo!=='limite'&&e.tipo!=='servidor'){ apagar(); await esvaziar(); } throw e; } };
    return navigator.locks?navigator.locks.request(LUGAR,renovar):renovar(); }
  // pede o cookie ao servidor do site. Na entrada, confere se o navegador guardou, para ninguém ficar indo e voltando
  async function abrirSite(p){ const ir=(method,headers)=>fetch('/sessao',{method,headers,cache:'no-store',signal:AbortSignal.timeout?.(20000)}).catch(()=>{ throw falha('rede'); });
    const r=await ir('POST',{Authorization:'Bearer '+p}); if(!r.ok) throw falha(r.status===401?'sessao':r.status===402?'vencido':r.status===403?'bloqueado':r.status===429?'limite':'servidor');
    if((window.quasarPassagem||/\/entrar\//.test(location.pathname))&&!(await ir('GET')).ok) throw falha('recado','Este navegador não guardou o seu acesso. Libere os cookies deste site e tente de novo.'); }
  const idDe=p=>JSON.parse(decodeURIComponent(escape(atob(p.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))))).sub;
  // quem está dentro: nome, papel e se continua liberado. painel: na entrada, o revendedor com plano vencido e créditos entra, só para o Painel
  async function quem(painel=false){ const p=await passe(), id=idDe(p), site=FECHADO&&abrirSite(p).then(()=>0,e=>e), [c]=await pedir('/rest/v1/clientes?select=nome,papel,ativo,revendedor,plano,vence_em,teste_videos,creditos&id=eq.'+id,{metodo:'GET',passe:p}); if(!c?.ativo){ apagar(); await esvaziar(); throw falha('bloqueado'); } if(c.vence_em&&new Date(c.vence_em)<=new Date()){ esquecerQuem(); if(painel&&c.revendedor&&c.creditos>0){ await site; return {...c,id,soPainel:true}; } throw falha('vencido',c.plano==='teste'?'Seu teste grátis acabou. Escolha um plano com quem cadastrou você, e tudo volta como estava.':'Seu plano venceu em '+new Date(c.vence_em).toLocaleDateString('pt-BR')+'. Fale com quem cadastrou você para renovar.'); } const recusa=await site; if(recusa) throw recusa; const r={...c,id}; try{ localStorage.setItem(QUEM,JSON.stringify({...r,em:Date.now()})); }catch{ /* sem espaço guardado */ } return r; }
  // quem passou pela conferência neste aparelho nos últimos 7 dias, com a mesma sessão: serve só para a tela abrir na hora, enquanto o servidor confere de novo
  const lembrado=()=>{ try{ const q=JSON.parse(localStorage.getItem(QUEM)), s=ler(); return q&&s&&idDe(s.passe)===q.id&&Date.now()-q.em<6048e5?q:null; }catch{ return null; } };
  const convidado={};
  return {
    temSessao:()=>!!ler(), quem, lembrado,
    passe, // passe de curta duração, só para mandar a um servidor nosso que confira o dono (veja CONFERIR-DONO.md)
    async entrar(email,senha,manter){ gravar(await pedir('/auth/v1/token?grant_type=password',{corpo:{email:email.trim().toLowerCase(),password:senha}}),manter); return quem(true); },
    // envia o link oficial de recuperação de senha direto para o e-mail cadastrado no Supabase
    async recuperar(email){ const para=new URL(location.pathname,location.origin).href; return pedir('/auth/v1/recover?redirect_to='+encodeURIComponent(para),{corpo:{email:email.trim().toLowerCase()}}); },
    // grava a senha nova usando o token vindo do link de recuperação por e-mail
    async definirSenha(d,senha){ if(d.token_hash&&!d.access_token) d=await pedir('/auth/v1/verify',{corpo:{type:'recovery',token_hash:d.token_hash}});
      try{ await pedir('/auth/v1/user',{metodo:'PUT',corpo:{password:senha},passe:d.access_token}); }catch(e){ if(e.tipo!=='mesma') throw e; } gravar(d,true); return quem(true); },
    // link de convite: troca o código por uma sessão e grava a senha que a pessoa escolheu
    async criarSenha(codigo,senha){ if(convidado.codigo!==codigo){ const {passe}=await pedir('/functions/v1/clientes',{corpo:{acao:'convite',codigo}}); convidado.d=await pedir('/auth/v1/verify',{corpo:{type:'recovery',token_hash:passe}}); convidado.codigo=codigo; }
      try{ await pedir('/auth/v1/user',{metodo:'PUT',corpo:{password:senha},passe:convidado.d.access_token}); }catch(e){ if(e.tipo!=='mesma') throw e; } gravar(convidado.d,true); return {...await quem(true),email:convidado.d.user?.email}; },
    async sair(){ const s=ler(); apagar(); if(FECHADO) await Promise.all([esvaziar(),Promise.race([fetch('/sessao',{method:'DELETE',keepalive:true}).catch(()=>0),new Promise(r=>setTimeout(r,2500))])]); if(s) try{ await pedir('/auth/v1/logout?scope=local',{passe:s.passe}); }catch{ /* já saiu deste aparelho */ } },
    // perguntas ao banco no nome da própria pessoa: se pode usar um som, avisar que o vídeo narrado ficou pronto
    async perguntar(nome,dados){ return pedir('/rest/v1/rpc/'+nome,{corpo:dados||{},passe:await passe()}); },
    // a logo da pessoa: um lugar só, o dela, num balde fechado. O banco recusa qualquer outro
    async verLogo(){ const p=await passe(), r=await fetch(`${BASE}/storage/v1/object/authenticated/marcas/${idDe(p)}/logo`,{headers:{apikey:CHAVE,Authorization:'Bearer '+p},cache:'no-store',signal:AbortSignal.timeout?.(20000)}).catch(()=>{ throw falha('rede'); }); if(!r.ok) throw falha('servidor'); return r.blob(); },
    async enviarLogo(b){ const p=await passe(), r=await fetch(`${BASE}/storage/v1/object/marcas/${idDe(p)}/logo`,{method:'POST',headers:{apikey:CHAVE,Authorization:'Bearer '+p,'Content-Type':b.type,'x-upsert':'true','cache-control':'no-store'},body:b,signal:AbortSignal.timeout?.(60000)}).catch(()=>{ throw falha('rede'); }); if(!r.ok) throw falha('servidor'); },
    async clientes(acao,dados){ return pedir('/functions/v1/clientes',{corpo:{acao,...dados},passe:await passe()}); },
  };
})();
