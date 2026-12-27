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
  const novo=(t,o={},...f)=>{ const e=document.createElement(t); for(const [k,v] of Object.entries(o)) k in e?e[k]=v:e.setAttribute(k,v); e.append(...f.filter(x=>x!=null&&x!==false)); return e; };
  const dia=q=>new Date(q).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',timeZone:'America/Fortaleza'});
  const iniciais=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase();
  let lista=[], busca='', filtro='';
  const cad=$('cadastrar'), abrirCad=v=>{ cad.hidden=!v; $('abrirCadastro').setAttribute('aria-expanded',v); if(v){ $('novoLink').hidden=true; $('cNome').focus(); $('clientes').scrollTo({top:0,behavior:'smooth'}); } };
  $('abrirCadastro').addEventListener('click',()=>abrirCad(cad.hidden));
  $('cancelarCadastro').addEventListener('click',()=>abrirCad(false));
  $('fecharLink').addEventListener('click',()=>{ $('novoLink').hidden=true; });
  function mostrar(v){ $('clientes').hidden=!v; B.classList.toggle('vendoClientes',v); if(v){ $('tClientes').focus({preventScroll:true}); filtro=''; busca=''; $('buscar').value=''; listar(); } else { abrirCad(false); $('novoLink').hidden=true; $('linkConvite').value=''; recado(''); } }
  $('abrirClientes').addEventListener('click',()=>mostrar(true)); $('fecharClientes').addEventListener('click',()=>{ mostrar(false); $('abrirClientes').focus(); });
  const recado=(t,bom)=>{ $('rClientes').textContent=t; $('rClientes').classList.toggle('bom',!!bom); };
  async function fazer(botao,f){ if(botao.disabled) return; botao.disabled=true; recado(''); try{ await f(); }catch(e){ if(e.tipo==='sessao'){ location.reload(); return; } recado(dizer(e)); } finally{ botao.disabled=false; } }
  const situa=c=>!c.ativo?'bloqueados':c.senha_criada?'ativos':'pendentes';
  const estadoDe=c=>!c.ativo?['Bloqueado','nao']:c.senha_criada?['Liberado','sim']:c.link_ate?['Aguardando criar senha','meio']:['Link venceu','meio'];
  async function listar(){ let l; try{ l=(await A.clientes('listar')).clientes; }catch(e){ if(e.tipo==='sessao'){ location.reload(); return; } recado(dizer(e)); return; } lista=l.filter(c=>c.papel!=='dono'); pintar(); }
  function pintar(){
    const cAtivos=lista.filter(c=>situa(c)==='ativos').length, cPend=lista.filter(c=>situa(c)==='pendentes').length, cBloq=lista.filter(c=>situa(c)==='bloqueados').length;
    const kpi=(k,rot,val,sub,dot)=>{ const b=novo('button',{type:'button',className:'kpi','aria-pressed':String(filtro===k)},novo('span',{className:'kpi-rot'},rot,novo('i',{className:'kpi-dot '+dot})),novo('strong',{textContent:String(val)}),novo('small',{textContent:sub})); b.addEventListener('click',()=>{ filtro=k; pintar(); }); return b; };
    $('kpis').replaceChildren(
      kpi('','Total de clientes',lista.length,'Cadastrados no painel',''),
      kpi('ativos','Liberados',cAtivos,'Com senha e acesso ativo','verde'),
      kpi('pendentes','Aguardando senha',cPend,'Convite pendente ou vencido','ouro'),
      kpi('bloqueados','Bloqueados',cBloq,'Acesso pausado','vermelho'));
    const chips=[['','Todos',lista.length],['ativos','Liberados',cAtivos],['pendentes','Aguardando',cPend],['bloqueados','Bloqueados',cBloq]];
    $('filtrosRapidos').replaceChildren(...chips.map(([k,n,q])=>{ const b=novo('button',{type:'button',className:'f-chip','aria-pressed':String(filtro===k)},n,novo('em',{textContent:String(q)})); b.addEventListener('click',()=>{ filtro=k; pintar(); }); return b; }));
    const q=busca.toLowerCase(), filtrados=lista.filter(c=>!filtro||situa(c)===filtro).filter(c=>!q||[c.nome,c.email].some(x=>(x||'').toLowerCase().includes(q)));
    $('listaClientes').replaceChildren(...filtrados.map(linha));
    $('vazioClientes').hidden=!!filtrados.length;
    $('vazioClientes').textContent=q?'Nenhum cliente encontrado com esse nome ou e-mail.':filtro?'Nenhum cliente nesta situação.':'Nenhum cliente ainda. Clique em "+ Novo cliente" acima para começar.';
  }
  function linha(c){ const [texto,cor]=estadoDe(c);
    const link=c.ativo?novo('button',{type:'button',className:'p-btn',textContent:'Link novo'}):null;
    const trava=novo('button',{type:'button',className:'p-btn '+(c.ativo?'perigo':'zap'),textContent:c.ativo?'Bloquear':'Liberar'});
    if(link) link.addEventListener('click',()=>fazer(link,async()=>{ const {codigo}=await A.clientes('link',{id:c.id}); darLink(c.nome,codigo); await listar(); }));
    let certeza=0; trava.addEventListener('click',()=>{ if(c.ativo&&!certeza){ trava.textContent='Confirmar bloqueio?'; certeza=setTimeout(()=>{ certeza=0; trava.textContent='Bloquear'; },4000); return; } clearTimeout(certeza); fazer(trava,async()=>{ await A.clientes('ativo',{id:c.id,ativo:!c.ativo}); await listar(); recado(c.ativo?`${c.nome} foi bloqueado.`:`${c.nome} foi liberado.`,true); }); });
    return novo('li',{},
      novo('div',{className:'c-id'},
        novo('div',{className:'c-ava '+cor,'aria-hidden':'true',textContent:iniciais(c.nome)}),
        novo('div',{className:'quem'},
          novo('div',{className:'c-nome-linha'},
            novo('b',{textContent:c.nome}),
            novo('span',{className:'c-tag '+cor},novo('i'),texto)),
          novo('span',{className:'c-meta',textContent:c.email}),
          c.ultimo_acesso&&c.ativo&&novo('span',{className:'c-meta mais',textContent:`Último acesso em ${dia(c.ultimo_acesso)}`}))),
      novo('div',{className:'acoes'},link,trava)); }
  function darLink(nome,codigo){ const u=new URL(location.pathname,location.origin).href+'#convite='+codigo; $('linkConvite').value=u; $('tLink').textContent=`Link de acesso pronto para ${nome}`; $('copiarLink').firstElementChild.textContent='Copiar'; $('zapLink').href='https://wa.me/?text='+encodeURIComponent(`Seu acesso ao Quasar Studio está pronto. Abra este link para criar a sua senha. Ele vale por 7 dias e só uma vez:\n${u}`); $('novoLink').hidden=false; $('novoLink').scrollIntoView({block:'nearest',behavior:'smooth'}); }
  $('copiarLink').addEventListener('click',async()=>{ try{ await navigator.clipboard.writeText($('linkConvite').value); $('copiarLink').firstElementChild.textContent='Copiado!'; }catch{ $('linkConvite').select(); } });
  $('buscar').addEventListener('input',e=>{ busca=e.target.value.trim(); pintar(); });
  $('cadastrar').addEventListener('submit',e=>{ e.preventDefault(); const n=$('cNome').value.trim(), m=$('cEmail').value.trim(); if(!n) return recado('Digite o nome.'), $('cNome').focus(); if(!/^\S+@\S+\.\S{2,}$/.test(m)) return recado('E-mail incompleto. Confira o @ e o final.'), $('cEmail').focus(); fazer($('bCadastrar'),async()=>{ const {codigo}=await A.clientes('criar',{nome:n,email:m}); $('cadastrar').reset(); abrirCad(false); darLink(n,codigo); await listar(); }); });
}
