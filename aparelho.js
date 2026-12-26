// Guarda no aparelho os banners que já foram desenhados: na próxima visita eles aparecem sem desenhar nem baixar de novo.
// A chave junta tudo o que entra no desenho (jogo, fotos, fundo, cores, marca e a versão do desenho): mudou qualquer coisa, desenha de novo.
const VERSAO_DO_DESENHO='8980325c76'; // trocada sozinha por ferramentas/versao.mjs quando algum arquivo de desenho muda
const Aparelho=(()=>{ const CAIXA='quasar-banners', MAX=90, liga='caches' in self&&!!(self.crypto&&crypto.subtle); let caixa=null;
  const abrir=()=>caixa||(caixa=caches.open(CAIXA).catch(()=>null));
  async function chave(p){ const t=JSON.stringify([VERSAO_DO_DESENHO,p.tipo,p.d,p.formato||'',p.cena||'',p.menor||0,p.q||0,p.pagina||0,p.cena?0:[cliente.logoUrl,cliente.telefone,cliente.redes,cliente.lugares,cliente.livre]]);
    const h=await crypto.subtle.digest('SHA-1',new TextEncoder().encode(t)); return new URL('guardado/'+[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join(''),location.href).href; }
  // uma foto que não abriu não pode ficar gravada como se fosse o banner certo
  const inteiro=p=>p.tipo!=='filme'||!p.d.f.real||!!(p.d.f.cartaz||p.d.f.fundo||p.d.f.limpo);
  async function ou(p,desenha){ if(!liga||p.partes||p.imagem) return desenha(); let c,k; try{ [c,k]=await Promise.all([abrir(),chave(p)]); const r=c&&await c.match(k); if(r) return {...JSON.parse(r.headers.get('x-dados')||'{}'),blob:await r.blob()}; }catch(e){ c=null; }
    const r=await desenha(); if(c&&r&&r.blob&&!r.falta&&inteiro(p)) guardar(c,k,r); return r; }
  async function guardar(c,k,r){ try{ await c.put(k,new Response(r.blob,{headers:{'content-type':r.blob.type,'x-dados':JSON.stringify({zonas:r.zonas,W:r.W,H:r.H})}})); const ks=await c.keys(); if(ks.length>MAX) await Promise.all(ks.slice(0,ks.length-MAX).map(x=>c.delete(x))); }catch(e){ try{ caixa=null; await caches.delete(CAIXA); }catch(x){} } }
  return {ou}; })();
