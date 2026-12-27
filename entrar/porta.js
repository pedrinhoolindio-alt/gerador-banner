// Liga a entrada animada (entrada.js) ao acesso de verdade e à tela de clientes do dono.
{ const A=window.QuasarAcesso, T=window.QuasarEntrada, $=i=>document.getElementById(i), B=document.body, DESTINO='../';
  const frase={rede:'Sem internet agora. Confira a conexão e tente de novo.',limite:'Muitas tentativas. Espere um minuto e tente de novo.',servidor:'Não deu certo agora. Tente de novo.',bloqueado:'Seu acesso está pausado. Fale com quem cadastrou você.',vencido:'Seu plano venceu. Fale com quem cadastrou você para renovar.',sessao:'Seu acesso venceu. Entre de novo.',fraca:'Essa senha é fácil de descobrir. Escolha outra.'};
  const dizer=e=>e.message&&(e.tipo==='recado'||e.tipo==='vencido')&&e.message!==e.tipo?e.message:frase[e.tipo]||frase.servidor;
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
  const gere=()=>!!eu&&(eu.papel==='dono'||eu.revendedor);
  function saudar(){ const d=gere(); $('tituloDia').textContent=`Bem-vindo, ${eu.nome.split(/\s+/)[0]}`; $('abrirClientes').hidden=!d; $('chegadaTexto').textContent=d?'Abra o gerador ou cuide dos seus clientes.':'Abrindo o gerador.'; }
  let indo=false; const ir=()=>{ if(indo) return; indo=true; location.assign(DESTINO); };
  T.vai=()=>{ T.passagem=eu&&!gere()?ir:null; adiantar(); };
  T.chegou=()=>{ if(!gere()) ir(); };
  // com o acesso liberado, baixa o gerador enquanto a animação passa: quando ela acaba, ele já está no aparelho
  let adiantou=false; async function adiantar(){ if(adiantou) return; adiantou=true; try{ const base=new URL(DESTINO,location.href), le=async u=>{ const r=await fetch(u,{credentials:'same-origin'}); if(!r.ok) throw 0; return r.text(); }, D=new DOMParser().parseFromString(await le(base),'text/html');
    const us=[...D.querySelectorAll('link[rel=stylesheet],link[rel=preload],script[src]')].filter(l=>!l.media||matchMedia(l.media).matches).map(l=>new URL(l.getAttribute('href')||l.getAttribute('src'),base)).filter(u=>u.origin===base.origin), ab=us.find(u=>/\/abertura\.js$/.test(u.pathname));
    us.forEach(u=>u!==ab&&fetch(u).catch(()=>0)); if(ab) for(const n of (/PARTES='([\w -]+)'/.exec(await le(ab))||['',''])[1].split(' ')) if(n) fetch(new URL(n+'.js'+ab.search,base),{priority:'low'}).catch(()=>0); }catch{ adiantou=false; } }
  T.saiu=()=>{ A.sair(); eu=null; mostrar(false); };
  addEventListener('pageshow',e=>{ if(e.persisted) location.reload(); });
  // quem já entrou neste aparelho não digita de novo
  if(!codigo&&A.temSessao()){ T.ocupar(true); A.quem().then(c=>{ eu=c; saudar(); if(gere()){ T.direto(); adiantar(); } else location.replace(DESTINO); },e=>{ T.ocupar(false); if(e.tipo!=='sessao') T.recusar(dizer(e),false); }); }

  // ---------- o Painel fica em painel.js: do dono, e do revendedor com os clientes dele ----------
  const P=window.QuasarPainel({A,dizer,eu:()=>eu,abriu:v=>{ $('clientes').hidden=!v; B.classList.toggle('vendoClientes',v); }});
  function mostrar(v){ P.mostrar(v); }
  $('abrirClientes').addEventListener('click',()=>mostrar(true)); $('fecharClientes').addEventListener('click',()=>{ mostrar(false); $('abrirClientes').focus(); });
}
