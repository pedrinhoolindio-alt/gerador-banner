// Tira o fundo da foto enviada, no próprio aparelho (a foto não sai do celular).
// Modelo MODNet, licença Apache 2.0.
const Recorte = (() => {
  let pronto=null;
  function modelo(aviso){ return pronto||(pronto=(async()=>{ const T=await import(SITES.recorteIA.biblioteca); T.env.allowLocalModels=false;
    const op={dtype:'fp32',device:'wasm',progress_callback:p=>{ if(p.status==='progress'&&p.total) aviso(`Preparando o recorte (${Math.round(p.progress)}%)`); }};
    const [m,p]=await Promise.all([T.AutoModel.from_pretrained(SITES.recorteIA.modelo,op),T.AutoProcessor.from_pretrained(SITES.recorteIA.modelo)]); return {T,m,p}; })().catch(e=>{ pronto=null; throw e; })); }
  function temTransparencia(cv){ const c=cv.getContext('2d'),d=c.getImageData(0,0,cv.width,cv.height).data; let n=0; for(let i=3;i<d.length;i+=40) if(d[i]<20) n++; return n/(d.length/40)>.04; }
  async function tirarFundo(arquivo,aviso=()=>{}){
    const url=URL.createObjectURL(arquivo), img=await new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=()=>no(new Error('não abri essa imagem')); i.src=url; });
    const k=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight)), cv=document.createElement('canvas'); cv.width=Math.round(img.naturalWidth*k); cv.height=Math.round(img.naturalHeight*k);
    const c=cv.getContext('2d',{willReadFrequently:true}); c.drawImage(img,0,0,cv.width,cv.height); URL.revokeObjectURL(url);
    if(temTransparencia(cv)) return cv;
    aviso('Preparando o recorte'); const {T,m,p}=await modelo(aviso); aviso('Tirando o fundo');
    const raw=await T.RawImage.fromCanvas(cv), {pixel_values}=await p(raw), {output}=await m({input:pixel_values});
    const mk=await T.RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(cv.width,cv.height), im=c.getImageData(0,0,cv.width,cv.height);
    for(let i=0;i<mk.data.length;i++){ const a=mk.data[i]/255; im.data[i*4+3]=255*Math.min(1,Math.max(0,(a-.08)/.84)); }
    c.putImageData(im,0,0); return cv;
  }
  return { tirarFundo };
})();
