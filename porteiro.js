// Vai na primeira linha do <head> do gerador, depois de acesso.js: sem cliente liberado, a pessoa volta para a entrada.
(()=>{ const A=window.QuasarAcesso, ENTRADA=new URL('entrar/',document.baseURI).href, R=document.documentElement; let dentro=false;
  const fora=()=>location.replace(ENTRADA); if(!A.temSessao()) return fora(); R.style.visibility='hidden';
  const conferir=()=>A.quem().then(c=>{ dentro=true; R.style.visibility=''; window.quasarCliente=c; },e=>{ if(e.tipo==='sessao'||e.tipo==='bloqueado'||!dentro) fora(); });
  conferir(); setInterval(conferir,300000); addEventListener('pageshow',e=>e.persisted&&conferir()); document.addEventListener('visibilitychange',()=>document.hidden||conferir()); })();
