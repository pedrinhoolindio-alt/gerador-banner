// Vai na primeira linha do <head> do gerador, depois de acesso.js: sem cliente liberado, a pessoa volta para a entrada.
// Quem já foi conferido neste aparelho vê a tela na hora, e a conferência no servidor corre junto: se o acesso foi bloqueado, sai em seguida.
(()=>{ const A=window.QuasarAcesso, ENTRADA=new URL('entrar/',document.baseURI).href, R=document.documentElement; let dentro=false;
  const linkRec=/(?:type=recovery|convite=|error=)/.test(location.hash+location.search);
  const fora=()=>{ R.style.visibility='hidden'; location.replace(ENTRADA+(linkRec?location.search+location.hash:'')); }; if(linkRec||!A.temSessao()) return fora(); const ja=A.lembrado&&A.lembrado(); if(ja) window.quasarCliente=ja; else R.style.visibility='hidden';
  const conferir=()=>A.quem().then(c=>{ dentro=true; R.style.visibility=''; window.quasarCliente=c; },e=>{ if(['sessao','bloqueado','vencido'].includes(e.tipo)||(!dentro&&!ja)) fora(); });
  conferir(); setInterval(conferir,300000); addEventListener('pageshow',e=>e.persisted&&conferir()); document.addEventListener('visibilitychange',()=>document.hidden||conferir()); })();
