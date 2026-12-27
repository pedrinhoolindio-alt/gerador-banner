// Liga a entrada animada (entrada.js) ao acesso de verdade e à tela de clientes do dono.
{ const A=window.QuasarAcesso, T=window.QuasarEntrada, $=i=>document.getElementById(i), B=document.body, DESTINO='../';
  const frase={rede:'Sem internet agora. Confira a conexão e tente de novo.',limite:'Muitas tentativas. Espere um minuto e tente de novo.',servidor:'Não deu certo agora. Tente de novo.',bloqueado:'Seu acesso está pausado. Fale com quem cadastrou você.',vencido:'Seu plano venceu. Fale com quem cadastrou você para renovar.',sessao:'Seu acesso venceu. Entre de novo.',fraca:'Essa senha é fácil de descobrir. Escolha outra.'};
  const dizer=e=>e.message&&(e.tipo==='recado'||e.tipo==='vencido')&&e.message!==e.tipo?e.message:frase[e.tipo]||frase.servidor;
  let eu=null, codigo='', recuperacao=null, erroLink=false;

  // ---------- entrar ----------
  T.conferir=async()=>{ if(codigo||recuperacao) return salvarNova(); try{ eu=await A.entrar($('email').value,$('senha').value,$('manter').checked); saudar(); return true; }catch(e){ T.recusar(e.tipo==='dados'?'E-mail ou senha não conferem.':dizer(e),e.tipo==='dados'); return false; } };
  async function salvarNova(){ try{ eu=codigo?await A.criarSenha(codigo,$('nova').value):await A.definirSenha(recuperacao,$('nova').value); codigo=''; recuperacao=null; saudar(); return true; }catch(e){ $('rNova').textContent=dizer(e); if(e.tipo==='recado'||e.tipo==='sessao') vencido(e.tipo==='recado'?e.message:'Esse link venceu ou já foi usado. Digite o seu e-mail abaixo para pedir outro.'); return false; } }
  T.validar=()=>{ if(!$('recuperar').classList.contains('fora')){ pedirLink(); return false; } if(!codigo&&!recuperacao) return null; const n=$('nova').value, m=n.length<8?'Use pelo menos 8 caracteres.':/^(.)\1+$|^12345678|^senha/i.test(n)?frase.fraca:''; $('rNova').textContent=m; if(m) $('nova').focus(); return !m; };
  function vencido(m){ codigo=''; recuperacao=null; T.lado('recuperar'); $('tRecuperar').textContent='Link vencido'; $('rTexto').textContent=m; $('rRec').textContent=''; $('rRec').classList.remove('ok'); }

  // ---------- recuperar senha por e-mail ----------
  const recAviso=(m,ok=false)=>{ const r=$('rRec'); r.textContent=m; r.classList.toggle('ok',ok); };
  let enviandoRec=false;
  async function pedirLink(){ if(enviandoRec) return; const em=$('emailRec').value.trim();
    if(!/^\S+@\S+\.\S{2,}$/.test(em)){ $('emailRec').setAttribute('aria-invalid','true'); recAviso('Digite um e-mail válido.'); $('emailRec').focus(); return; }
    enviandoRec=true; $('bRecuperar').disabled=true; $('bRecuperar').firstElementChild.textContent='Enviando...'; recAviso('');
    try{ await A.recuperar(em); recAviso('Pronto! Se este e-mail estiver cadastrado, enviamos um link para criar outra senha. Confira também a caixa de spam.',true); }
    catch(e){ recAviso(dizer(e)); }
    finally{ enviandoRec=false; $('bRecuperar').disabled=false; $('bRecuperar').firstElementChild.textContent='Enviar link no e-mail'; } }
  $('bRecuperar').addEventListener('click',pedirLink);
  $('emailRec').addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); pedirLink(); } });
  $('emailRec').addEventListener('input',()=>{ $('emailRec').removeAttribute('aria-invalid'); recAviso(''); });
  $('esqueci').addEventListener('click',()=>{ $('tRecuperar').textContent='Senha nova'; $('rTexto').textContent='Digite o seu e-mail cadastrado. Vamos enviar um link direto no seu e-mail para você criar outra senha.'; recAviso(''); const em=$('email').value.trim(); if(em&&!$('emailRec').value) $('emailRec').value=em; $('emailRec').focus(); });

  // ---------- link de convite ou recuperação por e-mail ----------
  { const m=/^#convite=([\w-]{43})$/.exec(location.hash);
    if(m){ codigo=m[1]; history.replaceState(null,'',location.pathname); T.lado('criar'); }
    else {
      const hp=new URLSearchParams(location.hash.replace(/^#/,'')), sp=new URLSearchParams(location.search);
      const tipo=hp.get('type')||sp.get('type'), at=hp.get('access_token'), rt=hp.get('refresh_token'), th=hp.get('token_hash')||sp.get('token_hash'), err=hp.get('error')||sp.get('error');
      if(tipo==='recovery'&&((at&&rt)||th)){ recuperacao=at?{access_token:at,refresh_token:rt,expires_in:+(hp.get('expires_in')||3600)}:{token_hash:th}; history.replaceState(null,'',location.pathname); T.lado('criar'); }
      else if(err){ erroLink=true; history.replaceState(null,'',location.pathname); vencido('Esse link venceu ou já foi usado. Digite o seu e-mail abaixo para pedir outro.'); }
    } }
  $('verNova').addEventListener('click',()=>{ const v=$('nova').type==='password'; $('nova').type=v?'text':'password'; $('verNova').setAttribute('aria-pressed',v); $('verNova').setAttribute('aria-label',v?'Esconder a senha':'Mostrar a senha'); });
  $('nova').addEventListener('input',()=>{ $('rNova').textContent=''; T.acender(Math.min(30,Math.round($('nova').value.length*30/8))); });

  // ---------- chegada ----------
  const gere=()=>!!eu&&(eu.papel==='dono'||eu.revendedor);
  function saudar(){ const d=gere(); $('tituloDia').textContent=`Bem-vindo, ${eu.nome.split(/\s+/)[0]}`; $('abrirClientes').hidden=!d; B.classList.toggle('soPainel',!!eu.soPainel); $('chegadaTexto').textContent=eu.soPainel?`Seu plano venceu em ${new Date(eu.vence_em).toLocaleDateString('pt-BR')}, e o gerador está fechado. Com ${eu.creditos===1?'1 crédito':eu.creditos+' créditos'}, você continua cuidando dos seus clientes.`:d?'Abra o gerador ou cuide dos seus clientes.':'Abrindo o gerador.'; }
  let indo=false; const ir=()=>{ if(indo) return; indo=true; location.assign(DESTINO); };
  T.vai=()=>{ T.passagem=eu&&!gere()?ir:null; adiantar(); };
  T.chegou=()=>{ if(!gere()) ir(); };
  // com o acesso liberado, baixa o gerador enquanto a animação passa: quando ela acaba, ele já está no aparelho
  let adiantou=false; async function adiantar(){ if(adiantou||eu?.soPainel) return; adiantou=true; try{ const base=new URL(DESTINO,location.href), le=async u=>{ const r=await fetch(u,{credentials:'same-origin'}); if(!r.ok) throw 0; return r.text(); }, D=new DOMParser().parseFromString(await le(base),'text/html');
    const us=[...D.querySelectorAll('link[rel=stylesheet],link[rel=preload],script[src]')].filter(l=>!l.media||matchMedia(l.media).matches).map(l=>new URL(l.getAttribute('href')||l.getAttribute('src'),base)).filter(u=>u.origin===base.origin), ab=us.find(u=>/\/abertura\.js$/.test(u.pathname));
    us.forEach(u=>u!==ab&&fetch(u).catch(()=>0)); if(ab) for(const n of (/PARTES='([\w -]+)'/.exec(await le(ab))||['',''])[1].split(' ')) if(n) fetch(new URL(n+'.js'+ab.search,base),{priority:'low'}).catch(()=>0); }catch{ adiantou=false; } }
  T.saiu=()=>{ A.sair(); eu=null; mostrar(false); };
  addEventListener('pageshow',e=>{ if(e.persisted) location.reload(); });
  // quem já entrou neste aparelho não digita de novo
  if(!codigo&&!recuperacao&&!erroLink&&A.temSessao()){ T.ocupar(true); A.quem(true).then(c=>{ eu=c; saudar(); if(gere()){ T.direto(); adiantar(); } else location.replace(DESTINO); },e=>{ T.ocupar(false); if(e.tipo!=='sessao') T.recusar(dizer(e),false); }); }

  // ---------- o Painel fica em painel.js: do dono, e do revendedor com os clientes dele ----------
  const P=window.QuasarPainel({A,dizer,eu:()=>eu,abriu:v=>{ $('clientes').hidden=!v; B.classList.toggle('vendoClientes',v); }});
  function mostrar(v){ P.mostrar(v); }
  $('abrirClientes').addEventListener('click',()=>mostrar(true)); $('fecharClientes').addEventListener('click',()=>{ mostrar(false); $('abrirClientes').focus(); });
}
