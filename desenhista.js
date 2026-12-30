// Ajudante: desenha sem ocupar a tela principal
// desenha só com o processador, sem disputar a placa de vídeo com o deslize
{ const g=OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext=function(t,o){ return g.call(this,t,{...o,willReadFrequently:true}); }; }
importScripts(...["ajudante.js","config.js","banner.js","efeitos.js","modelo-classico.js","estilos-nome.js","modelo-lista.js","modelo-neon.js","estilo-texto.js","energia.js","modelo-duelo.js","filmes.js","modelo-filme.js","modelo-evento.js","cenarios.js","chegada.js","desenho.js","monitores.js"].map(f=>f+location.search));
abrirLetras().then(()=>postMessage({pronto:true}));
let fila=Promise.resolve();
onmessage=e=>{ const d=e.data; if(d.aquecer) return d.aquecer.forEach(u=>u&&img(u)); fila=fila.then(async()=>{ if(d.marca) return porMarca(d.marca); if(!d.p) return; let r=null; try{ r=await atender(d.p); }catch(x){ console.warn('desenho',d.p.tipo,x&&x.message); } postMessage({n:d.n,r}); }); };
