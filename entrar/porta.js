// Liga a entrada animada (entrada.js) ao acesso de verdade e à tela de clientes do dono.
{ const A=window.QuasarAcesso, T=window.QuasarEntrada, $=i=>document.getElementById(i), B=document.body, DESTINO='../';
  const frase={rede:'Sem internet agora. Confira a conexão e tente de novo.',limite:'Muitas tentativas. Espere um minuto e tente de novo.',servidor:'Não deu certo agora. Tente de novo.',bloqueado:'Seu acesso está pausado. Fale com quem cadastrou você.',sessao:'Seu acesso venceu. Entre de novo.',fraca:'Essa senha é fácil de descobrir. Escolha outra.'};
  const dizer=e=>e.message&&e.tipo==='recado'?e.message:frase[e.tipo]||frase.servidor;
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
  function saudar(){ const d=eu.papel==='dono'; $('tituloDia').textContent=`Bem-vindo, ${eu.nome.split(/\s+/)[0]}`; $('abrirClientes').hidden=!d; $('chegadaTexto').textContent=d?'Abra o gerador ou cuide de quem pode entrar.':'Abrindo o gerador.'; }
  let indo=false; const ir=()=>{ if(indo) return; indo=true; location.assign(DESTINO); };
  T.vai=()=>{ T.passagem=eu&&eu.papel!=='dono'?ir:null; adiantar(); };
  T.chegou=()=>{ if(eu?.papel!=='dono') ir(); };
  // com o acesso liberado, baixa o gerador enquanto a animação passa: quando ela acaba, ele já está no aparelho
  let adiantou=false; async function adiantar(){ if(adiantou) return; adiantou=true; try{ const base=new URL(DESTINO,location.href), le=async u=>{ const r=await fetch(u,{credentials:'same-origin'}); if(!r.ok) throw 0; return r.text(); }, D=new DOMParser().parseFromString(await le(base),'text/html');
    const us=[...D.querySelectorAll('link[rel=stylesheet],link[rel=preload],script[src]')].filter(l=>!l.media||matchMedia(l.media).matches).map(l=>new URL(l.getAttribute('href')||l.getAttribute('src'),base)).filter(u=>u.origin===base.origin), ab=us.find(u=>/\/abertura\.js$/.test(u.pathname));
    us.forEach(u=>u!==ab&&fetch(u).catch(()=>0)); if(ab) for(const n of (/PARTES='([\w -]+)'/.exec(await le(ab))||['',''])[1].split(' ')) if(n) fetch(new URL(n+'.js'+ab.search,base),{priority:'low'}).catch(()=>0); }catch{ adiantou=false; } }
  T.saiu=()=>{ A.sair(); eu=null; mostrar(false); };
  addEventListener('pageshow',e=>{ if(e.persisted) location.reload(); });
  // quem já entrou neste aparelho não digita de novo
  if(!codigo&&!recuperacao&&!erroLink&&A.temSessao()){ T.ocupar(true); A.quem().then(c=>{ eu=c; saudar(); if(c.papel==='dono'){ T.direto(); adiantar(); } else location.replace(DESTINO); },e=>{ T.ocupar(false); if(e.tipo!=='sessao') T.recusar(dizer(e),false); }); }

  // ---------- clientes, só para o dono ----------
  const novo=(t,o={},...f)=>{ const e=Object.assign(document.createElement(t),o); e.append(...f); return e; };
  const dia=q=>new Date(q).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'America/Fortaleza'});
  function mostrar(v){ $('clientes').hidden=!v; B.classList.toggle('vendoClientes',v); if(v){ $('tClientes').focus({preventScroll:true}); listar(); } else { $('novoLink').hidden=true; $('linkConvite').value=''; } }
  $('abrirClientes').addEventListener('click',()=>mostrar(true)); $('fecharClientes').addEventListener('click',()=>{ mostrar(false); $('abrirClientes').focus(); });
  const recado=t=>{ $('rClientes').textContent=t; };
  async function fazer(botao,f){ if(botao.disabled) return; botao.disabled=true; recado(''); try{ await f(); }catch(e){ if(e.tipo==='sessao'){ location.reload(); return; } recado(dizer(e)); } finally{ botao.disabled=false; } }
  async function listar(){ let l; try{ l=(await A.clientes('listar')).clientes; }catch(e){ recado(dizer(e)); return; } const so=l.filter(c=>c.papel!=='dono'); $('vazioClientes').hidden=!!so.length; $('listaClientes').replaceChildren(...so.map(linha)); }
  function linha(c){ const estado=!c.ativo?['Bloqueado','nao']:c.senha_criada?['Liberado','sim']:c.link_ate?['Esperando criar a senha','meio']:['Link venceu','meio'];
    const link=novo('button',{type:'button',className:'vazio',textContent:'Link novo',hidden:!c.ativo}), trava=novo('button',{type:'button',className:'vazio'+(c.ativo?' perigo':''),textContent:c.ativo?'Bloquear':'Liberar'});
    link.addEventListener('click',()=>fazer(link,async()=>{ const {codigo}=await A.clientes('link',{id:c.id}); darLink(c.nome,codigo); await listar(); }));
    let certeza=0; trava.addEventListener('click',()=>{ if(c.ativo&&!certeza){ trava.textContent='Bloquear mesmo?'; certeza=setTimeout(()=>{ certeza=0; trava.textContent='Bloquear'; },4000); return; } clearTimeout(certeza); fazer(trava,async()=>{ await A.clientes('ativo',{id:c.id,ativo:!c.ativo}); await listar(); }); });
    return novo('li',{},novo('div',{className:'quem'},novo('b',{textContent:c.nome}),novo('span',{textContent:c.email}),novo('small',{},novo('i',{className:estado[1]}),estado[0]+(c.ultimo_acesso&&c.ativo?`, entrou em ${dia(c.ultimo_acesso)}`:''))),novo('div',{className:'acoes'},link,trava)); }
  function darLink(nome,codigo){ const u=new URL(location.pathname,location.origin).href+'#convite='+codigo; $('linkConvite').value=u; $('tLink').textContent=`Mande este link para ${nome}`; $('copiarLink').textContent='Copiar'; $('zapLink').href='https://wa.me/?text='+encodeURIComponent(`Seu acesso ao Quasar Studio está pronto. Abra este link para criar a sua senha. Ele vale por 7 dias e só uma vez:\n${u}`); $('novoLink').hidden=false; $('novoLink').scrollIntoView({block:'nearest'}); }
  $('copiarLink').addEventListener('click',async()=>{ try{ await navigator.clipboard.writeText($('linkConvite').value); $('copiarLink').textContent='Copiado'; }catch{ $('linkConvite').select(); } });
  $('cadastrar').addEventListener('submit',e=>{ e.preventDefault(); const n=$('cNome').value.trim(), m=$('cEmail').value.trim(); if(!n) return recado('Digite o nome.'), $('cNome').focus(); if(!/^\S+@\S+\.\S{2,}$/.test(m)) return recado('E-mail incompleto. Confira o @ e o final.'), $('cEmail').focus(); fazer($('bCadastrar'),async()=>{ const {codigo}=await A.clientes('criar',{nome:n,email:m}); $('cadastrar').reset(); darLink(n,codigo); await listar(); }); });
}
