// Liga a entrada animada (entrada.js) ao acesso de verdade, à tela de clientes/pacotes e à tela de vozes do dono.
{ const A=window.QuasarAcesso, T=window.QuasarEntrada, $=i=>document.getElementById(i), B=document.body, DESTINO='../';
  const frase={rede:'Sem internet agora. Confira a conexão e tente de novo.',limite:'Muitas tentativas. Espere um minuto e tente de novo.',servidor:'Não deu certo agora. Tente de novo.',bloqueado:'Seu acesso está pausado. Fale com quem cadastrou você.',teste_vencido:'Seu período de teste de 7 dias terminou. Fale com quem cadastrou você para escolher um plano.',sessao:'Seu acesso venceu. Entre de novo.',fraca:'Essa senha é fácil de descobrir. Escolha outra.'};
  const dizer=e=>e.message&&e.tipo==='recado'?e.message:frase[e.tipo]||frase.servidor;
  const PLANOS=[['teste','Teste 7 dias'],['estatico','Banner estático'],['video','Vídeo sem narração'],['audio','Vídeo com narração']];
  const nomePlano=p=>(PLANOS.find(x=>x[0]===p)||['','Vídeo sem narração'])[1];
  let eu=null, codigo='';

  // ---------- entrar ----------
  T.conferir=async()=>{ if(codigo) return convite(); try{ eu=await A.entrar($('email').value,$('senha').value,$('manter').checked); saudar(); return true; }catch(e){ T.recusar(e.tipo==='dados'?'E-mail ou senha não conferem.':dizer(e),e.tipo==='dados'); return false; } };
  async function convite(){ try{ eu=await A.criarSenha(codigo,$('nova').value); codigo=''; saudar(); return true; }catch(e){ $('rNova').textContent=dizer(e); if(e.tipo==='recado') vencido(e.message); return false; } }
  T.validar=()=>{ if(!codigo) return null; const n=$('nova').value, m=n.length<8?'Use pelo menos 8 caracteres.':/^(.)\1+$|^12345678|^senha/i.test(n)?frase.fraca:''; $('rNova').textContent=m; if(m) $('nova').focus(); return !m; };
  function vencido(m){ codigo=''; T.lado('recuperar'); $('tRecuperar').textContent='Link vencido'; $('rTexto').textContent=m; }

  // ---------- link de convite ----------
  { const m=/^#convite=([\w-]{43})$/.exec(location.hash); if(m){ codigo=m[1]; history.replaceState(null,'',location.pathname); T.lado('criar'); } }
  $('verNova').addEventListener('click',()=>{ const v=$('nova').type==='password'; $('nova').type=v?'text':'password'; $('verNova').setAttribute('aria-pressed',v); $('verNova').setAttribute('aria-label',v?'Esconder a senha':'Mostrar a senha'); });
  $('nova').addEventListener('input',()=>{ $('rNova').textContent=''; T.acender(Math.min(30,Math.round($('nova').value.length*30/8))); });

  // ---------- chegada ----------
  function saudar(){ const d=eu.papel==='dono'; $('tituloDia').textContent=`Bem-vindo, ${eu.nome.split(/\s+/)[0]}`; $('abrirClientes').hidden=!d; $('abrirVozes').hidden=!d; $('chegadaTexto').textContent=d?'Abra o gerador, gerencie clientes/pacotes ou cadastre vozes.':'Abrindo o gerador.'; }
  T.chegou=()=>{ if(eu?.papel!=='dono') setTimeout(()=>location.assign(DESTINO),350); };
  T.saiu=()=>{ A.sair(); eu=null; mostrar(false); mostrarVozes(false); };
  addEventListener('pageshow',e=>{ if(e.persisted) location.reload(); });
  // quem já entrou neste aparelho não digita de novo
  if(!codigo&&A.temSessao()){ T.ocupar(true); A.quem().then(c=>{ eu=c; saudar(); if(c.papel==='dono') T.direto(); else location.replace(DESTINO); },e=>{ T.ocupar(false); if(e.tipo!=='sessao') T.recusar(dizer(e),false); }); }

  // ---------- utilitários do painel do dono ----------
  const novo=(t,o={},...f)=>{ const e=Object.assign(document.createElement(t),o); e.append(...f); return e; };
  const dia=q=>new Date(q).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'America/Fortaleza'});
  const diasTeste=ate=>{ if(!ate) return null; const ms=Date.parse(ate)-Date.now(); return Math.ceil(ms/86400000); };

  // ---------- clientes e pacotes, só para o dono ----------
  function mostrar(v){ if(v) mostrarVozes(false); $('clientes').hidden=!v; B.classList.toggle('vendoClientes',v); if(v){ $('tClientes').focus({preventScroll:true}); listar(); } else { $('novoLink').hidden=true; $('linkConvite').value=''; } }
  $('abrirClientes').addEventListener('click',()=>mostrar(true)); $('fecharClientes').addEventListener('click',()=>{ mostrar(false); $('abrirClientes').focus(); });
  const recado=t=>{ $('rClientes').textContent=t; };
  async function fazer(botao,f,onde=recado){ if(botao.disabled) return; botao.disabled=true; onde(''); try{ await f(); }catch(e){ if(e.tipo==='sessao'){ location.reload(); return; } onde(dizer(e)); } finally{ botao.disabled=false; } }

  // ajusta o padrão de créditos quando o dono muda o pacote no formulário de cadastro
  $('cPlano').addEventListener('change',()=>{ const p=$('cPlano').value; $('cCreditos').value=p==='teste'?1:p==='audio'?10:0; });

  let vozOk=true;
  async function listar(){ let l; try{ l=(await A.clientes('listar')).clientes; }catch(e){ recado(dizer(e)); return; }
    let extras=new Map(); vozOk=true;
    try{ const {clientes}=await A.voz('admin/clientes'); (clientes||[]).forEach(x=>extras.set(x.id,x)); }catch(e){ vozOk=false; }
    const so=l.filter(c=>c.papel!=='dono').map(c=>({...c,...(extras.get(c.id)||{})}));
    $('vazioClientes').hidden=!!so.length;
    $('listaClientes').replaceChildren(...so.map(linha)); }

  function linha(c){ const dt=diasTeste(c.teste_ate), venceu=dt!==null&&dt<=0;
    const estado=!c.ativo?['Bloqueado','nao']:venceu?['Teste venceu','nao']:c.senha_criada?['Liberado','sim']:c.link_ate?['Esperando criar a senha','meio']:['Link venceu','meio'];
    const plano=c.plano||'video', creds=Number.isFinite(+c.creditos_voz)?+c.creditos_voz:0;
    const selo=novo('span',{className:'seloPacote'+(plano==='audio'||plano==='teste'?' ouro':''),textContent:nomePlano(plano)+(dt!==null?(dt>0?` (${dt}d)`:' (vencido)'):'')+(creds>0?` · ${creds} ${creds===1?'crédito':'créditos'}`:'')});
    const link=novo('button',{type:'button',className:'vazio mini',textContent:'Link novo',hidden:!c.ativo}), trava=novo('button',{type:'button',className:'vazio mini'+(c.ativo?' perigo':''),textContent:c.ativo?'Bloquear':'Liberar'});
    link.addEventListener('click',()=>fazer(link,async()=>{ const {codigo}=await A.clientes('link',{id:c.id}); darLink(c.nome,codigo); await listar(); }));
    let certeza=0; trava.addEventListener('click',()=>{ if(c.ativo&&!certeza){ trava.textContent='Bloquear mesmo?'; certeza=setTimeout(()=>{ certeza=0; trava.textContent='Bloquear'; },4000); return; } clearTimeout(certeza); fazer(trava,async()=>{ await A.clientes('ativo',{id:c.id,ativo:!c.ativo}); await listar(); }); });

    const extras=[];
    if(vozOk){
      const sel=novo('select',{className:'selPlano','aria-label':'Pacote de '+c.nome},...PLANOS.map(([v,t])=>novo('option',{value:v,textContent:t,selected:v===plano})));
      sel.addEventListener('change',()=>fazer(sel,async()=>{ const p=sel.value; const body={id:c.id,plano:p}; if(p==='teste'){ body.teste_dias=7; if(creds<1) body.creditos=1; } else { body.teste_dias=0; } await A.voz('admin/cliente',{metodo:'POST',corpo:body}); await listar(); }));
      const mais=(n,txt)=>{ const b=novo('button',{type:'button',className:'vazio mini',textContent:txt}); b.addEventListener('click',()=>fazer(b,async()=>{ await A.voz('admin/cliente',{metodo:'POST',corpo:{id:c.id,somar_creditos:n}}); await listar(); })); return b; };
      extras.push(sel,mais(1,'+1 voz'),mais(5,'+5'),mais(10,'+10'));
      if(plano==='teste'){ const ren=novo('button',{type:'button',className:'vazio mini',textContent:'+7d teste'}); ren.addEventListener('click',()=>fazer(ren,async()=>{ await A.voz('admin/cliente',{metodo:'POST',corpo:{id:c.id,plano:'teste',teste_dias:7}}); await listar(); })); extras.push(ren); }
    }
    return novo('li',{},novo('div',{className:'quem'},novo('b',{},c.nome,selo),novo('span',{textContent:c.email}),novo('small',{},novo('i',{className:estado[1]}),estado[0]+(c.ultimo_acesso&&c.ativo?`, entrou em ${dia(c.ultimo_acesso)}`:''))),novo('div',{className:'acoes'},...extras,link,trava)); }

  function darLink(nome,codigo){ const u=new URL(location.pathname,location.origin).href+'#convite='+codigo; $('linkConvite').value=u; $('tLink').textContent=`Mande este link para ${nome}`; $('copiarLink').textContent='Copiar'; $('zapLink').href='https://wa.me/?text='+encodeURIComponent(`Seu acesso ao Quasar Studio está pronto. Abra este link para criar a sua senha. Ele vale por 7 dias e só uma vez:\n${u}`); $('novoLink').hidden=false; $('novoLink').scrollIntoView({block:'nearest'}); }
  $('copiarLink').addEventListener('click',async()=>{ try{ await navigator.clipboard.writeText($('linkConvite').value); $('copiarLink').textContent='Copiado'; }catch{ $('linkConvite').select(); } });
  $('cadastrar').addEventListener('submit',e=>{ e.preventDefault(); const n=$('cNome').value.trim(), m=$('cEmail').value.trim(), plano=$('cPlano').value, creditos=Math.max(0,parseInt($('cCreditos').value,10)||0); if(!n) return recado('Digite o nome.'), $('cNome').focus(); if(!/^\S+@\S+\.\S{2,}$/.test(m)) return recado('E-mail incompleto. Confira o @ e o final.'), $('cEmail').focus();
    fazer($('bCadastrar'),async()=>{ const {codigo}=await A.clientes('criar',{nome:n,email:m});
      try{ const {clientes}=await A.clientes('listar'); const criado=(clientes||[]).find(x=>(x.email||'').toLowerCase()===m.toLowerCase());
        if(criado) await A.voz('admin/cliente',{metodo:'POST',corpo:{id:criado.id,plano,teste_dias:plano==='teste'?7:0,creditos}});
      }catch(err){ recado('Cliente criado! Obs.: publique o servidor-voz e rode o SQL no Supabase para salvar pacote/créditos.'); }
      $('cadastrar').reset(); $('cPlano').value='teste'; $('cCreditos').value='1'; darLink(n,codigo); await listar(); }); });

  // ---------- vozes (ElevenLabs), só para o dono ----------
  const recVoz=t=>{ $('rVozes').textContent=t; };
  function mostrarVozes(v){ if(v) mostrar(false); $('vozes').hidden=!v; B.classList.toggle('vendoVozes',v); if(v){ $('tVozes').focus({preventScroll:true}); listarVozes(); } else { $('previaAudio').pause(); $('previaAudio').hidden=true; } }
  $('abrirVozes').addEventListener('click',()=>mostrarVozes(true)); $('fecharVozes').addEventListener('click',()=>{ mostrarVozes(false); $('abrirVozes').focus(); });
  for(const [id,out] of [['vStab','vStabTxt'],['vSim','vSimTxt'],['vSty','vStyTxt']]) $(id).addEventListener('input',()=>{ $(out).textContent=$(id).value+'%'; });

  const CAT_NOME={geral:'Geral',futebol:'Futebol',marketing:'Marketing'};
  async function listarVozes(comConta=false){ recVoz('');
    try{ const d=await A.voz('admin/vozes'+(comConta?'?conta=1':''));
      const vs=d.vozes||[]; $('vazioVozes').hidden=!!vs.length;
      $('listaVozes').replaceChildren(...vs.map(linhaVoz));
      if(comConta){
        $('blocoContaEleven').hidden=false;
        const ja=new Set(vs.map(v=>v.eleven_id));
        const cs=(d.conta||[]).filter(v=>!ja.has(v.eleven_id));
        $('listaContaEleven').replaceChildren(...(cs.length?cs.map(linhaConta):[novo('li',{},novo('span',{textContent:d.elevenPronta?'Todas as vozes da sua conta já estão no catálogo (ou nenhuma encontrada).':'Configure ELEVENLABS_API_KEY nos segredos e rode a Action voz.'}))]));
      }
    }catch(e){ recVoz(dizer(e)+' (Confira se o SQL foi rodado no Supabase e o servidor-voz foi publicado.)'); } }

  function linhaVoz(v){
    const testar=novo('button',{type:'button',className:'vazio mini',textContent:'Testar'});
    const toggle=novo('button',{type:'button',className:'vazio mini',textContent:v.ativa?'Pausar':'Ativar'});
    const apagar=novo('button',{type:'button',className:'vazio mini perigo',textContent:'Remover'});
    testar.addEventListener('click',()=>fazer(testar,async()=>{
      const r=await A.voz('narrar',{metodo:'POST',corpo:{vozId:v.id,tipo:'teste',texto:'É hoje! Grande confronto ao vivo, só aqui no Quasar Studio!'}});
      const a=$('previaAudio'); a.src='data:audio/mpeg;base64,'+r.audio; a.hidden=false; a.play().catch(()=>0);
    },recVoz));
    toggle.addEventListener('click',()=>fazer(toggle,async()=>{ await A.voz('admin/vozes',{metodo:'POST',corpo:{id:v.id,ativa:!v.ativa}}); await listarVozes(); },recVoz));
    let ok=0; apagar.addEventListener('click',()=>{ if(!ok){ apagar.textContent='Remover mesmo?'; ok=setTimeout(()=>{ ok=0; apagar.textContent='Remover'; },4000); return; } clearTimeout(ok); fazer(apagar,async()=>{ await A.voz('admin/vozes/'+v.id,{metodo:'DELETE'}); await listarVozes(); },recVoz); });
    return novo('li',{},novo('div',{className:'quem'},novo('b',{},v.nome,novo('span',{className:'seloPacote',textContent:CAT_NOME[v.categoria]||'Geral'})),novo('small',{},novo('i',{className:v.ativa?'sim':'nao'}),(v.ativa?'Disponível para clientes':'Pausada')+` · Estab. ${Math.round((v.stability||.45)*100)}% · Timbre ${Math.round((v.similarity||.8)*100)}% · Trejeito ${Math.round((v.style||.35)*100)}%`)),novo('div',{className:'acoes'},testar,toggle,apagar)); }

  function linhaConta(v){
    const add=novo('button',{type:'button',className:'vazio mini',textContent:'Adicionar ao catálogo'});
    add.addEventListener('click',()=>fazer(add,async()=>{ await A.voz('admin/vozes',{metodo:'POST',corpo:{nome:v.nome,eleven_id:v.eleven_id,categoria:'geral',ativa:true}}); await listarVozes(true); },recVoz));
    const acoes=[add];
    if(v.previa){ const o=novo('button',{type:'button',className:'vazio mini',textContent:'Ouvir'}); o.addEventListener('click',()=>{ const a=$('previaAudio'); a.src=v.previa; a.hidden=false; a.play().catch(()=>0); }); acoes.unshift(o); }
    return novo('li',{},novo('div',{className:'quem'},novo('b',{textContent:v.nome}),novo('small',{textContent:`ElevenLabs (${v.categoria||'conta'}) · ${v.eleven_id}`})),novo('div',{className:'acoes'},...acoes)); }

  $('puxarEleven').addEventListener('click',()=>fazer($('puxarEleven'),()=>listarVozes(true),recVoz));
  $('clonarVoz').addEventListener('submit',e=>{ e.preventDefault(); const nome=$('vNome').value.trim(), arqs=[...$('vAudio').files];
    if(!nome) return recVoz('Digite um nome para a voz.'), $('vNome').focus();
    if(!arqs.length) return recVoz('Escolha pelo menos um arquivo de áudio de amostra.'), $('vAudio').focus();
    fazer($('bClonar'),async()=>{ const fd=new FormData(); fd.append('nome',nome); fd.append('categoria',$('vCat').value); fd.append('stability',String($('vStab').value/100)); fd.append('similarity',String($('vSim').value/100)); fd.append('style',String($('vSty').value/100)); arqs.slice(0,5).forEach(f=>fd.append('audio',f,f.name));
      await A.voz('admin/vozes/clonar',{metodo:'POST',form:fd}); $('clonarVoz').reset(); $('vStabTxt').textContent='45%'; $('vSimTxt').textContent='80%'; $('vStyTxt').textContent='35%'; recVoz('Voz clonada e adicionada ao catálogo!'); await listarVozes(); },recVoz); });
}
