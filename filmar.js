// Transforma a Chegada em vídeo MP4 dentro do próprio navegador: desenha quadro a quadro, comprime em H.264 e monta o arquivo.
const Filmagem=(()=>{ const FPS=30, ALVO=40000, espera=ms=>new Promise(r=>setTimeout(r,ms));
  // o maior tamanho sai primeiro; aparelho lento ou sem suporte desce para 720 de largura
  const TIPOS=l=>l>800?['avc1.640028','avc1.4d0028','avc1.42e028']:['avc1.64001f','avc1.4d001f','avc1.42e01f'], PESO=6.6e6*8, TAXA=(w,h,s=0)=>Math.round(Math.min(w*h*FPS*(w>800?.075:.105),s?PESO/s:1/0)); // vídeo mais longo usa menos por segundo, para caber no WhatsApp
  async function aceita(w,h,s){ if(!self.VideoEncoder||!self.VideoFrame) return null; for(const codec of TIPOS(w)){ const c={codec,width:w,height:h,bitrate:TAXA(w,h,s),framerate:FPS,avc:{format:'avc'}}; try{ if((await VideoEncoder.isConfigSupported(c)).supported) return c; }catch(e){} } return null; }
  const medidas=(formato,l)=>{ const B=Banner.FORMATOS[formato]; return [l,Math.floor(B.h*l/B.w/2)*2]; };
  const suporta=async formato=>{ for(const l of [1080,720]) if(await aceita(...medidas(formato,l))) return true; return false; };

  // um quadro completo a cada meio segundo, mais ou menos: a tira de miniaturas do WhatsApp usa só eles, então nenhum cai num clarão
  function quadrosChave(L,ts){ const r=new Set([0]), p=FPS/2; for(let b=p;b<ts.length-2;b+=p){ let m=b, nota=1e9; for(let o=0;o<=7;o++) for(const i of [b+o,b-o]) if(i>1&&i<ts.length){ const n=Chegada.ruim(L,ts[i])*10+o; if(n<nota){ nota=n; m=i; } } r.add(m); } return r; }
  async function gravar(L,cfg,{tempos,aviso,parou}){ const chaves=quadrosChave(L,tempos), cv=novaTela(cfg.width,cfg.height), c=cv.getContext('2d',{alpha:false}), quadros=[]; let avcC=null, cor=null, erro=null;
    const enc=new VideoEncoder({error:e=>{ erro=e; },output:(k,m)=>{ const dados=new Uint8Array(k.byteLength); k.copyTo(dados); quadros.push({dados,chave:k.type==='key',tempo:k.timestamp}); const d=m&&m.decoderConfig; if(d&&d.description&&!avcC){ const x=d.description; avcC=new Uint8Array(x.buffer?x.buffer.slice(x.byteOffset,x.byteOffset+x.byteLength):x); cor=d.colorSpace&&(d.colorSpace.toJSON?d.colorSpace.toJSON():d.colorSpace); } }});
    try{ enc.configure(cfg); for(let i=0;i<tempos.length;i++){ if(erro) throw erro; if(parou()) return null; Chegada.noTempo(c,L,tempos[i]); const f=new VideoFrame(cv,{timestamp:Math.round(i*1e6/FPS),duration:Math.round(1e6/FPS)}); enc.encode(f,{keyFrame:chaves.has(i)}); f.close(); while(enc.encodeQueueSize>2&&!erro) await espera(1); if(i%3===2){ aviso&&aviso(i/tempos.length); await espera(0); } }
      await enc.flush(); if(erro) throw erro; if(!avcC||!quadros.length) throw new Error('sem dados'); return {quadros,avcC,cor}; } finally{ if(enc.state!=='closed') enc.close(); } }

  // a trilha já vem pronta em AAC, uma para cada ritmo de cortes e cada voz: assim o som sai igual em qualquer aparelho, até nos que não comprimem som. O servidor só entrega a quem pode
  const guardados={}, sons=nome=>guardados[nome]||(guardados[nome]=fetch(self.VOZ+nome+'.aac',{headers:{Authorization:'Bearer '+self.PASSE}}).then(r=>{ if(!r.ok) throw r.status; return r.arrayBuffer(); }).then(b=>b&&Mp4.lerAac(new Uint8Array(b))).catch(()=>{ delete guardados[nome]; return null; }));
  // p: o mesmo pedido do banner parado. Devolve {blob,w,h,ms} ou {semSuporte} ou null se a pessoa saiu antes
  // voz: a fala feita na hora, já aberta: {e,d} e em que segundo do vídeo ela começa. A trilha é montada aqui, no ritmo desta fala
  async function comVoz(L,v){ const k=Som.afinar(v.e), um=x=>x.map(y=>y*k), S=Som.misturar({...L.T,cenas:L.cenas,ringue:L.ringue},L.total,!!L.taca,{e:um(v.e),d:um(v.d)},v.em); return Som.comprimir(S); }
  async function fazer(p,{voz=null,aviso=()=>0,parou=()=>false,largura=1080,semPressa=false}={}){ const t0=performance.now(), d=await montar({...p,video:true}); d.cliente=visao(p); if(parou()) return null; const L=Chegada.preparar(d,p.formato), total=Math.round(L.total*FPS), trilha=voz?comVoz(L,voz).catch(e=>{ console.warn('som',e&&e.message); return null; }):self.VOZ&&self.PASSE&&Chegada.trilha(L)?sons(Chegada.trilha(L)):null; if(trilha&&!await trilha) return {semSom:true}; aviso(.04);
    const todos=Array.from({length:total},(_,i)=>i===total-1?L.total:i/FPS); let falha=null;
    for(const l of largura>800?[1080,720]:[720]){ const cfg=await aceita(...medidas(p.formato,l),L.total); if(!cfg) continue; if(parou()) return null; Chegada.reduzir(L,l/1080);
      try{ if(l>800&&!semPressa){ const t=performance.now(); if(!await gravar(L,cfg,{tempos:[.1,1,1.6,2.7,3.4,4.3],parou})) return null; const previsto=(performance.now()-t)/6*total; if(previsto>ALVO&&await aceita(...medidas(p.formato,720))) continue; }
        const r=await gravar(L,cfg,{tempos:todos,parou,aviso:x=>aviso(.06+.92*x)}); if(!r) return null; const base={w:cfg.width,h:cfg.height,fps:FPS,...r}, som=await trilha; return {blob:Mp4.montar({...base,som}),mudo:som?Mp4.montar(base):null,som:!!som,w:cfg.width,h:cfg.height,ms:Math.round(performance.now()-t0),falta:d.falta}; }
      catch(e){ falha=e; console.warn('vídeo',l,e&&e.message); } }
    if(falha) throw falha; return {semSuporte:true}; }
  return {fazer,suporta,FPS};
})();
