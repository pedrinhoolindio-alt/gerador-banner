// Junta os quadros já comprimidos em H.264 num arquivo MP4 comum, com o índice na frente, para abrir no WhatsApp, no Instagram e em qualquer celular.
const Mp4=(()=>{
  const u32=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255], u16=n=>[n>>8&255,n&255], txt=s=>[...s].map(c=>c.charCodeAt(0)), junta=ps=>{ let n=0; for(const p of ps) n+=p.length; const r=new Uint8Array(n); let o=0; for(const p of ps){ r.set(p,o); o+=p.length; } return r; };
  const caixa=(t,...ps)=>{ const c=junta(ps); return junta([u32(c.length+8),txt(t),c]); }, cheia=(t,v,f,...ps)=>caixa(t,[v,f>>16&255,f>>8&255,f&255],...ps), lista=(ns,k=u32)=>{ const r=new Uint8Array(ns.length*4); ns.forEach((n,i)=>r.set(k(n),i*4)); return r; };
  const MAT=[65536,0,0,0,65536,0,0,0,0x40000000].flatMap(u32), CP={bt709:1,bt470bg:5,smpte170m:6}, CT={bt709:1,smpte170m:6,'iec61966-2-1':13}, CM={rgb:0,bt709:1,bt470bg:5,smpte170m:6};
  // som em AAC, já pronto num arquivo .aac: separa os quadros de 1024 amostras
  const TAXAS=[96000,88200,64000,48000,44100,32000,24000,22050,16000,12000,11025,8000];
  function lerAac(b){ const q=[]; let i=0, perfil=2, ti=3, canais=2; while(i+7<b.length&&b[i]===255&&(b[i+1]&240)===240){ const semCrc=b[i+1]&1, tam=((b[i+3]&3)<<11)|(b[i+4]<<3)|(b[i+5]>>5); perfil=(b[i+2]>>6)+1; ti=(b[i+2]>>2)&15; canais=((b[i+2]&1)<<2)|(b[i+3]>>6); if(tam<8||i+tam>b.length) break; q.push(b.slice(i+(semCrc?7:9),i+tam)); i+=tam; } return q.length?{quadros:q,taxa:TAXAS[ti],canais,config:[(perfil<<3)|(ti>>1),((ti&1)<<7)|(canais<<3)]}:null; }
  // quadros: [{dados:Uint8Array, chave:bool, tempo:microssegundos}], na ordem em que o compressor entregou
  function montar({w,h,fps,avcC,cor,quadros,som}){ const ESC=fps*1000, passo=1000, n=quadros.length, dur=n*passo, tam=quadros.map(q=>q.dados.length);
    const desvio=quadros.map((q,i)=>Math.round(q.tempo*ESC/1e6)-i*passo), menor=Math.min(0,...desvio), dif=desvio.some(d=>d!==0);
    const cs=cor||{}, colr=caixa('colr',txt('nclx'),u16(CP[cs.primaries]||1),u16(CT[cs.transfer]||1),u16(CM[cs.matrix]??1),[cs.fullRange?128:0]);
    const avc1=caixa('avc1',[0,0,0,0,0,0],u16(1),new Uint8Array(16),u16(w),u16(h),u32(0x480000),u32(0x480000),u32(0),u16(1),new Uint8Array(32),u16(24),[255,255],caixa('avcC',avcC),colr);
    const ftyp=caixa('ftyp',txt('isom'),u32(512),txt('isomiso2avc1mp41'));
    const ms=Math.round(dur/ESC*1000), A=som&&som.quadros.length?som:null, FOLGA=A&&A.inicio!=null?A.inicio:1024, qa=A?A.quadros.slice(0,Math.ceil((ms/1000*A.taxa+FOLGA)/1024)):[], des=(tag,...p)=>{ const c=junta(p); return [tag,128,128,128,c.length,...c]; };
    // o som vai em blocos de meio segundo, intercalado com a imagem, para tocar enquanto carrega
    const porBloco=Math.round(fps/2), blocos=[]; for(let i=0,ia=0;i<n;i+=porBloco){ const fim=Math.min(n,i+porBloco), at=fim>=n?qa.length:Math.min(qa.length,Math.ceil((fim/fps*(A?A.taxa:1)+FOLGA)/1024)); blocos.push({v:[i,fim],a:[ia,at]}); ia=at; }
    const moov=ini=>{ const posV=[],posA=[]; let o=ini; for(const b of blocos){ posV.push(o); for(let i=b.v[0];i<b.v[1];i++) o+=tam[i]; if(A){ posA.push(o); for(let i=b.a[0];i<b.a[1];i++) o+=qa[i].length; } }
      const stsc=k=>{ const r=[]; blocos.forEach((b,i)=>{ const q=b[k][1]-b[k][0]; if(!r.length||r[r.length-1][1]!==q) r.push([i+1,q]); }); return cheia('stsc',0,0,u32(r.length),...r.map(([i,q])=>[...u32(i),...u32(q),...u32(1)])); };
      const stbl=caixa('stbl',cheia('stsd',0,0,u32(1),avc1),cheia('stts',0,0,u32(1),u32(n),u32(passo)),...(dif?[cheia('ctts',0,0,u32(n),...desvio.map(d=>[...u32(1),...u32(d-menor)]))]:[]),
        cheia('stss',0,0,u32(quadros.filter(q=>q.chave).length),lista(quadros.flatMap((q,i)=>q.chave?[i+1]:[]))),stsc('v'),cheia('stsz',0,0,u32(0),u32(n),lista(tam)),cheia('stco',0,0,u32(posV.length),lista(posV)));
      const minf=caixa('minf',cheia('vmhd',0,1,new Uint8Array(8)),caixa('dinf',cheia('dref',0,0,u32(1),cheia('url ',0,1))),stbl);
      const mdia=caixa('mdia',cheia('mdhd',0,0,u32(0),u32(0),u32(ESC),u32(dur),u16(0x55c4),u16(0)),cheia('hdlr',0,0,u32(0),txt('vide'),new Uint8Array(12),txt('Video'),[0]),minf);
      const tkhd=cheia('tkhd',0,3,u32(0),u32(0),u32(1),u32(0),u32(ms),new Uint8Array(8),u16(0),u16(0),u16(0),u16(0),MAT,u32(w*65536),u32(h*65536));
      const edts=menor<0?caixa('edts',cheia('elst',0,0,u32(1),u32(ms),u32(-menor),u32(65536))):[];
      let trilha=[]; if(A){ const na=qa.length, da=na*1024, es=des(3,u16(2),[0],des(4,[0x40,0x15,0,0,0],u32(192000),u32(128000),des(5,A.config)),des(6,[2])), mp4a=caixa('mp4a',[0,0,0,0,0,0],u16(1),new Uint8Array(8),u16(A.canais),u16(16),u32(0),u32(A.taxa*65536>>>0),cheia('esds',0,0,es));
        const sa=caixa('stbl',cheia('stsd',0,0,u32(1),mp4a),cheia('stts',0,0,u32(1),u32(na),u32(1024)),stsc('a'),cheia('stsz',0,0,u32(0),u32(na),lista(qa.map(q=>q.length))),cheia('stco',0,0,u32(posA.length),lista(posA)));
        trilha=caixa('trak',cheia('tkhd',0,3,u32(0),u32(0),u32(2),u32(0),u32(ms),new Uint8Array(8),u16(0),u16(1),u16(256),u16(0),MAT,u32(0),u32(0)),caixa('edts',cheia('elst',0,0,u32(1),u32(ms),u32(FOLGA),u32(65536))), // o compressor põe 1024 amostras de folga no começo: pula, para o som bater com o quadro
          caixa('mdia',cheia('mdhd',0,0,u32(0),u32(0),u32(A.taxa),u32(da),u16(0x55c4),u16(0)),cheia('hdlr',0,0,u32(0),txt('soun'),new Uint8Array(12),txt('Som'),[0]),caixa('minf',cheia('smhd',0,0,u32(0)),caixa('dinf',cheia('dref',0,0,u32(1),cheia('url ',0,1))),sa))); }
      return caixa('moov',cheia('mvhd',0,0,u32(0),u32(0),u32(1000),u32(ms),u32(65536),u16(256),new Uint8Array(10),MAT,new Uint8Array(24),u32(3)),caixa('trak',tkhd,edts,mdia),trilha); };
    const m=moov(ftyp.length+moov(0).length+8), t=tam.reduce((a,b)=>a+b,0)+qa.reduce((a,b)=>a+b.length,0);
    return new Blob([ftyp,m,new Uint8Array([...u32(t+8),...txt('mdat')]),...blocos.flatMap(b=>[...quadros.slice(...b.v).map(q=>q.dados),...qa.slice(...b.a)])],{type:'video/mp4'}); }
  return {montar,lerAac};
})();
