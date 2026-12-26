// Ajudante: desenha sem ocupar a tela principal
self.document={createElement:()=>new OffscreenCanvas(1,1)};
// desenha só com o processador, sem disputar a placa de vídeo com o deslize
{ const g=OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext=function(t,o){ return g.call(this,t,{...o,willReadFrequently:true}); }; }
importScripts("config.js","banner.js","efeitos.js","modelo-classico.js","estilos-nome.js","modelo-lista.js","modelo-neon.js","estilo-texto.js","energia.js","modelo-duelo.js","filmes.js","modelo-filme.js","cenarios.js","desenho.js");
const LETRAS=[["Barlow Condensed", "letras/barlow-condensed-latin-900-italic.woff2", {"weight": "900", "style": "italic"}], ["Barlow Condensed", "letras/barlow-condensed-latin-800-italic.woff2", {"weight": "800", "style": "italic"}], ["Barlow Condensed", "letras/barlow-condensed-latin-700-normal.woff2", {"weight": "700"}], ["Saira Extra Condensed", "letras/saira-extra-condensed-latin-900-normal.woff2", {"weight": "900"}], ["Anton", "letras/anton-latin-400-normal.woff2", {}], ["Archivo", "letras/archivo-latin-standard-normal.woff2", {"weight": "100 900", "stretch": "62% 125%"}]];
(async()=>{ await Promise.all(LETRAS.map(async([f,u,o])=>{ const l=new FontFace(f,`url(${u})`,o); await l.load(); self.fonts.add(l); })); postMessage({pronto:true}); })();
let fila=Promise.resolve();
onmessage=e=>{ const d=e.data; if(d.aquecer) return d.aquecer.forEach(u=>u&&img(u)); fila=fila.then(async()=>{ if(d.marca) return porMarca(d.marca); if(!d.p) return; let r=null; try{ r=await atender(d.p); }catch(x){ console.warn('desenho',d.p.tipo,x&&x.message); } postMessage({n:d.n,r}); }); };
