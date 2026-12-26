// Pacotes do cliente, catálogo de vozes do dono, narração sincronizada para vídeos e locução de Marketing (via servidor-voz / ElevenLabs).
const Voz=(()=>{
  const A=window.QuasarAcesso, cache=new Map();
  let listaVozes=null, carregando=null;

  const cliente=()=>window.quasarCliente||(A?null:{papel:'dono',plano:'audio',creditos_voz:99});
  const ehDono=()=>!!cliente()&&cliente().papel==='dono';
  const plano=()=>{ const c=cliente(); return !c?'video':c.papel==='dono'?'audio':(c.plano||'video'); };
  const creditos=()=>{ const c=cliente(); return c&&Number.isFinite(+c.creditos_voz)?+c.creditos_voz:0; };
  const podeVideo=()=>ehDono()||plano()!=='estatico';
  const podeNarrar=()=>ehDono()||(podeVideo()&&creditos()>0);
  const diasTeste=()=>{ const c=cliente(); if(!c||!c.teste_ate||ehDono()) return null; return Math.max(0,Math.ceil((Date.parse(c.teste_ate)-Date.now())/86400000)); };

  function atualizarSaldo(n,pl){ const c=window.quasarCliente; if(!c) return; if(Number.isFinite(+n)) c.creditos_voz=+n; if(pl) c.plano=pl;
    try{ const q=JSON.parse(localStorage.getItem('quasar-quem')||'null'); if(q&&q.id===c.id){ q.creditos_voz=c.creditos_voz; if(pl) q.plano=c.plano; localStorage.setItem('quasar-quem',JSON.stringify(q)); } }catch(e){} }

  const textoSaldo=()=>{ if(ehDono()) return 'Uso livre (dono)'; const n=creditos(), dt=diasTeste();
    const s=n>0?`${n} ${n===1?'crédito disponível':'créditos disponíveis'}`:'Sem créditos de narração';
    return dt!==null?`${s} · Teste (${dt} ${dt===1?'dia':'dias'})`:s; };

  function linkSuporte(assunto){ const tel=String((window.SITES&&SITES.whatsappSuporte)||'').replace(/\D/g,'');
    return tel?`https://wa.me/${tel}?text=${encodeURIComponent(assunto)}`:''; }

  function pedirUpgrade(msg,assunto){ const u=linkSuporte(assunto);
    abrirFolha('Recurso do pacote',el('p',{textContent:msg}),
      u?el('a',{href:u,target:'_blank',rel:'noopener',className:'cheio',style:{display:'inline-flex',alignItems:'center',justifyContent:'center',marginTop:'12px',padding:'0 20px',height:'44px',borderRadius:'99px',textDecoration:'none'},textContent:'Falar no WhatsApp para liberar'}):null); }

  async function carregarVozes(forcar){ if(!A||!A.temSessao()) return [];
    if(listaVozes&&!forcar) return listaVozes;
    if(carregando) return carregando;
    carregando=A.voz('vozes').then(d=>{ listaVozes=d.vozes||[]; atualizarSaldo(d.creditos,d.plano); carregando=null; return listaVozes; }).catch(e=>{ carregando=null; throw e; });
    return carregando; }

  const b64ParaBytes=s=>{ const bin=atob(s), b=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) b[i]=bin.charCodeAt(i); return b; };

  // monta o roteiro do confronto e guarda onde começa cada bloco para sincronizar com chegada.js (narrado)
  function roteiroJogo(it){ const d=it.d, casa=d.casa.nome, fora=d.fora.nome, jC=(it.lados&&it.lados.casa&&it.lados.casa.jogador)||'', jF=(it.lados&&it.lados.fora&&it.lados.fora.jogador)||'';
    const q=String(d.quando||'Hoje').split(' '), hora=q.length>1?q[q.length-1]:'', data=q.length>1?q.slice(0,-1).join(' '):q[0];
    const comp=d.comp||'grande confronto';
    const texto=jC&&jF?`${casa} e ${fora}! ${jC} contra ${jF}! ${data}${hora?', às '+hora:''}, pelo ${comp}!`:`${casa} e ${fora}! ${data}${hora?', às '+hora:''}, pelo ${comp}!`;
    return {texto,partes:{casa,fora,jogCasa:jC||casa,jogFora:jF||fora,data,hora,comp}}; }

  // converte o alignment da ElevenLabs (tempo por caractere) no objeto fala esperado por chegada.js
  function extrairFala(texto,partes,alignment,durAudio){
    const starts=alignment&&alignment.character_start_times_seconds, ends=alignment&&alignment.character_end_times_seconds;
    const dur=Math.max(2.5,durAudio||(ends&&ends.length?ends[ends.length-1]:5.5));
    const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const nt=norm(texto);
    const achar=(trecho,aPartir,pad)=>{ if(!starts||!starts.length||!trecho) return pad; const idx=nt.indexOf(norm(trecho),aPartir); if(idx<0||idx>=starts.length) return pad; return starts[idx]; };
    const casa=achar(partes.casa,0,0.05);
    const idxF=nt.indexOf(norm(partes.fora),Math.max(0,nt.indexOf(norm(partes.casa))+1));
    const fora=Math.max(casa+0.35,idxF>=0&&starts&&starts[idxF]!=null?starts[idxF]:dur*0.16);
    const jogCasa=Math.max(fora+0.40,achar(partes.jogCasa,Math.max(0,idxF),dur*0.32));
    const jogFora=Math.max(jogCasa+0.65,achar(partes.jogFora,Math.max(0,nt.indexOf(norm(partes.jogCasa))+1),dur*0.52));
    const data=Math.max(jogFora+0.80,achar(partes.data,Math.max(0,nt.indexOf(norm(partes.jogFora))+1),dur*0.72));
    const hora=Math.max(data+0.35,achar(partes.hora,Math.max(0,nt.indexOf(norm(partes.data))+1),data+0.55));
    const comp=Math.max(hora+0.35,achar(partes.comp,Math.max(0,nt.indexOf(norm(partes.hora))+1),dur*0.86));
    const fim=Math.max(comp+0.55,dur);
    return {casa,fora,jogCasa,jogFora,data,hora,comp,fim}; }

  // decodifica MP3 da voz, mixa com o áudio nativo do estádio (abaixando o fundo durante a fala) e comprime em AAC via WebCodecs
  async function mixarParaAac(mp3Bytes,trilhaUrl,inicioVozSeg,durTotalSeg){
    if(typeof AudioEncoder==='undefined'||typeof AudioData==='undefined') return null;
    const SR=48000, canais=2;
    const sup=await AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:SR,numberOfChannels:canais,bitrate:128000}).catch(()=>null);
    if(!sup||!sup.supported) return null;

    const AC=window.AudioContext||window.webkitAudioContext, ctx=new AC({sampleRate:SR});
    let vozBuf=null, fundoBuf=null;
    try{
      vozBuf=await ctx.decodeAudioData(mp3Bytes.buffer.slice(mp3Bytes.byteOffset,mp3Bytes.byteOffset+mp3Bytes.byteLength));
      if(trilhaUrl){ try{ const r=await fetch(trilhaUrl); if(r.ok) fundoBuf=await ctx.decodeAudioData(await r.arrayBuffer()); }catch(e){} }
    } finally { ctx.close().catch(()=>0); }
    if(!vozBuf) return null;

    const totalSeg=Math.max(durTotalSeg,inicioVozSeg+vozBuf.duration+1.8);
    const off=new OfflineAudioContext(canais,Math.ceil(totalSeg*SR),SR);
    if(fundoBuf){
      const srcF=off.createBufferSource(); srcF.buffer=fundoBuf; srcF.loop=fundoBuf.duration<totalSeg;
      const gF=off.createGain();
      const t0=Math.max(0,inicioVozSeg-0.18), t1=inicioVozSeg+vozBuf.duration;
      gF.gain.setValueAtTime(0.62,0);
      gF.gain.linearRampToValueAtTime(0.20,t0+0.18);
      gF.gain.setValueAtTime(0.20,t1);
      gF.gain.linearRampToValueAtTime(0.62,Math.min(totalSeg-0.5,t1+0.4));
      gF.gain.setValueAtTime(0.62,Math.max(0,totalSeg-0.55));
      gF.gain.linearRampToValueAtTime(0,totalSeg);
      srcF.connect(gF).connect(off.destination); srcF.start(0);
    }
    const srcV=off.createBufferSource(); srcV.buffer=vozBuf;
    const gV=off.createGain(); gV.gain.value=0.95;
    srcV.connect(gV).connect(off.destination); srcV.start(Math.max(0,inicioVozSeg));
    const mix=await off.startRendering();

    // codifica PCM planar em quadros AAC-LC para o Mp4.montar
    const quadros=[]; let config=[0x11,0x90], erro=null;
    const enc=new AudioEncoder({
      output:(chunk,meta)=>{ const d=new Uint8Array(chunk.byteLength); chunk.copyTo(d); quadros.push(d);
        const desc=meta&&meta.decoderConfig&&meta.decoderConfig.description;
        if(desc&&desc.byteLength>=2){ const u=new Uint8Array(desc.buffer?desc.buffer.slice(desc.byteOffset,desc.byteOffset+desc.byteLength):desc); config=[...u.slice(0,2)]; } },
      error:e=>{ erro=e; },
    });
    enc.configure({codec:'mp4a.40.2',sampleRate:SR,numberOfChannels:canais,bitrate:128000});
    const L=mix.getChannelData(0), R=mix.numberOfChannels>1?mix.getChannelData(1):L;
    const PASSO=1024;
    for(let o=0;o<mix.length;o+=PASSO){
      if(erro) break;
      const n=Math.min(PASSO,mix.length-o), planar=new Float32Array(n*2);
      planar.set(L.subarray(o,o+n),0); planar.set(R.subarray(o,o+n),n);
      const ad=new AudioData({format:'f32-planar',sampleRate:SR,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(o*1e6/SR),data:planar});
      enc.encode(ad); ad.close();
    }
    await enc.flush(); enc.close();
    if(erro||!quadros.length) return null;
    return {quadros,taxa:SR,canais,config,duracao:vozBuf.duration};
  }

  async function gerarAudio(vozId,texto,tipo='jogo'){
    const k=`${vozId}|${texto}`;
    if(cache.has(k)) return cache.get(k);
    const r=await A.voz('narrar',{metodo:'POST',corpo:{vozId,texto,tipo}});
    if(Number.isFinite(+r.creditos)) atualizarSaldo(r.creditos);
    const bytes=b64ParaBytes(r.audio), blob=new Blob([bytes],{type:'audio/mpeg'}), url=URL.createObjectURL(blob);
    const item={chave:k,vozId,texto,vozNome:r.voz||'',bytes,blob,url,alignment:r.alignment};
    cache.set(k,item);
    return item;
  }

  // ---------- folha de narração para vídeos de futebol ----------
  async function abrirParaJogo(it){
    if(!podeVideo()) return pedirUpgrade('Seu plano atual é de banners estáticos. Faça upgrade para o pacote de Vídeo ou Vídeo com narração.','Olá! Quero liberar vídeos no Quasar Studio.');
    const rot=roteiroJogo(it);
    const corpo=el('div',{className:'vozFolha'});
    const status=el('p',{className:'vozSaldo',textContent:textoSaldo()});
    const avisoBox=el('p',{className:'vozAviso'});
    const sel=el('select',{className:'vozCampo','aria-label':'Escolher voz'});
    const txt=el('textarea',{className:'vozCampo vozTxt',rows:3,maxLength:ehDono()?800:500,value:(it._narracao&&it._narracao.texto)||rot.texto});
    const cont=el('small',{className:'vozCont',textContent:`${txt.value.length}/${txt.maxLength} caracteres`});
    txt.oninput=()=>{ cont.textContent=`${txt.value.length}/${txt.maxLength} caracteres`; };
    const player=el('audio',{controls:true,hidden:!it._narracao,src:it._narracao?it._narracao.url:''});
    const bGerar=el('button',{type:'button',className:'cheio vozBtn',textContent:it._narracao?'Atualizar vídeo com narração':'Gerar vídeo com narração (1 crédito)'});
    const bMp3=el('button',{type:'button',className:'ficha',hidden:!it._narracao,textContent:'Baixar só o áudio (MP3)',onclick:()=>{ if(it._narracao) salvarArquivo(it._narracao.blob,`${Fontes.limpa(it.nome).replace(/ /g,'-')}-narracao.mp3`); }});
    const bTirar=el('button',{type:'button',className:'ficha',hidden:!it._narracao,textContent:'Voltar ao áudio nativo (sem voz)',onclick:()=>{ it._narracao=null; fecharFolha(); Movimento.preparar(); avisar('Vídeo voltou para o áudio nativo sem narração.'); }});
    const linhaAcoes=el('div',{className:'vozAcoes'},bGerar,bMp3,bTirar);

    corpo.append(status,el('label',{className:'vozLabel'},'Voz do narrador',sel),el('label',{className:'vozLabel'},'Roteiro da narração',txt,cont),avisoBox,player,linhaAcoes);
    abrirFolha('Narração do vídeo',corpo);

    try{
      const vs=await carregarVozes(true);
      status.textContent=textoSaldo();
      if(!vs.length){ sel.replaceChildren(el('option',{value:'',textContent:'Nenhuma voz ativa cadastrada ainda'})); bGerar.disabled=true; avisoBox.textContent=ehDono()?'Cadastre ou ative uma voz no Painel → Vozes.':'O administrador ainda está cadastrando as vozes do catálogo.'; return; }
      const ord=[...vs].sort((a,b)=>(a.categoria==='futebol'?0:1)-(b.categoria==='futebol'?0:1));
      sel.replaceChildren(...ord.map(v=>el('option',{value:v.id,textContent:v.nome,selected:it._narracao&&it._narracao.vozId===v.id})));
    }catch(e){ avisoBox.textContent='Não consegui carregar as vozes agora. Confira se o servidor-voz está no ar.'; bGerar.disabled=true; return; }

    bGerar.onclick=async()=>{
      const vozId=sel.value, texto=txt.value.trim();
      if(!vozId||!texto){ avisoBox.textContent='Escolha uma voz e digite o roteiro.'; return; }
      const emCache=cache.has(`${vozId}|${texto}`);
      if(!emCache&&!podeNarrar()){
        const u=linkSuporte('Olá! Quero contratar um pacote de créditos de vídeo com narração no Quasar Studio.');
        avisoBox.textContent='Você está sem créditos de narração disponíveis.';
        if(u) linhaAcoes.append(el('a',{href:u,target:'_blank',rel:'noopener',className:'ficha',textContent:'Contratar pacote no WhatsApp'}));
        return;
      }
      bGerar.disabled=true; avisoBox.textContent=emCache?'Preparando mixagem da narração...':'Gerando voz na ElevenLabs...';
      try{
        const g=await gerarAudio(vozId,texto,'jogo');
        status.textContent=textoSaldo();
        player.src=g.url; player.hidden=false; bMp3.hidden=false; bTirar.hidden=false;
        avisoBox.textContent='Sincronizando vídeo e mixando áudio...';
        const fala=extrairFala(texto,rot.partes,g.alignment);
        const durVideo=0.90+(fala.fim-fala.casa-0.02)+3.34+1.6;
        const trilhaNativa=`sons/chegada-${it.d.casa.foto?1:0}${it.d.fora.foto?1:0}${it.d.taca?1:0}.aac`;
        const somAac=await mixarParaAac(g.bytes,trilhaNativa,Math.max(0.25,0.90-fala.casa),durVideo);
        if(!somAac){
          it._narracao={...g,fala:null,somPronto:null};
          avisoBox.textContent='Áudio MP3 gerado! Este navegador não permite embutir AAC direto no MP4 — você pode baixar o MP3 acima.';
          bGerar.disabled=false; return;
        }
        it._narracao={...g,fala,somPronto:somAac};
        fecharFolha();
        avisar(`Narração pronta (${g.vozNome})! Montando vídeo sincronizado...`,true);
        Movimento.preparar();
      }catch(e){
        avisoBox.textContent=e.message||'Não consegui gerar a narração agora.';
      } finally { bGerar.disabled=false; }
    };
  }

  // ---------- folha de Locução / Marketing (texto livre + presets) ----------
  const MODELOS_MKT=[
    ['Chamada de jogo','É hoje! Não perca o grande jogo ao vivo com imagem em alta definição. Chame agora no WhatsApp e garanta o seu acesso!'],
    ['Promoção relâmpago','Oferta especial só hoje! Filmes, séries e esportes ao vivo no seu celular ou TV. Fale com a gente agora mesmo!'],
    ['Estreia de cinema','Acabou de chegar no catálogo! O lançamento mais esperado do ano já está disponível para você assistir agora mesmo!'],
  ];
  async function abrirMarketing(){
    if(!podeVideo()&&!ehDono()) return pedirUpgrade('Seu plano atual é de banners estáticos. Contrate um pacote com áudio para gerar locuções de Marketing.','Olá! Quero liberar locução de Marketing no Quasar Studio.');
    const corpo=el('div',{className:'vozFolha'});
    const status=el('p',{className:'vozSaldo',textContent:textoSaldo()});
    const avisoBox=el('p',{className:'vozAviso'});
    const sel=el('select',{className:'vozCampo','aria-label':'Escolher voz'});
    const txt=el('textarea',{className:'vozCampo vozTxt',rows:4,maxLength:ehDono()?800:500,placeholder:'Digite o roteiro da sua chamada de marketing (até 500 caracteres)...'});
    const cont=el('small',{className:'vozCont',textContent:`0/${txt.maxLength} caracteres`});
    txt.oninput=()=>{ cont.textContent=`${txt.value.length}/${txt.maxLength} caracteres`; };
    const modelos=el('div',{className:'vozModelos'},...MODELOS_MKT.map(([n,t])=>el('button',{type:'button',className:'ficha',textContent:n,onclick:()=>{ txt.value=t; txt.oninput(); }})));
    const player=el('audio',{controls:true,hidden:true});
    let ultimo=null;
    const bGerar=el('button',{type:'button',className:'cheio vozBtn',textContent:'Gerar locução (1 crédito)'});
    const bBaixar=el('button',{type:'button',className:'ficha',hidden:true,textContent:'Baixar áudio (MP3)',onclick:()=>{ if(ultimo) salvarArquivo(ultimo.blob,`locucao-marketing-${Date.now().toString().slice(-4)}.mp3`); }});
    corpo.append(status,el('label',{className:'vozLabel'},'Voz',sel),el('p',{className:'vozSub',textContent:'Modelos prontos de marketing:'}),modelos,el('label',{className:'vozLabel'},'Texto da locução',txt,cont),avisoBox,player,el('div',{className:'vozAcoes'},bGerar,bBaixar));
    abrirFolha('Locução · Marketing',corpo);

    try{
      const vs=await carregarVozes(true);
      status.textContent=textoSaldo();
      if(!vs.length){ sel.replaceChildren(el('option',{value:'',textContent:'Nenhuma voz ativa cadastrada ainda'})); bGerar.disabled=true; avisoBox.textContent=ehDono()?'Cadastre ou ative uma voz no Painel → Vozes.':'O administrador ainda está cadastrando as vozes.'; return; }
      const ord=[...vs].sort((a,b)=>(a.categoria==='marketing'?0:1)-(b.categoria==='marketing'?0:1));
      sel.replaceChildren(...ord.map(v=>el('option',{value:v.id,textContent:v.nome})));
    }catch(e){ avisoBox.textContent='Não consegui carregar as vozes agora.'; bGerar.disabled=true; return; }

    bGerar.onclick=async()=>{
      const vozId=sel.value, texto=txt.value.trim();
      if(!vozId||!texto){ avisoBox.textContent='Escolha uma voz e digite o texto.'; return; }
      const emCache=cache.has(`${vozId}|${texto}`);
      if(!emCache&&!podeNarrar()){ avisoBox.textContent='Você está sem créditos de narração disponíveis. Fale com o suporte para contratar um pacote.'; return; }
      bGerar.disabled=true; avisoBox.textContent=emCache?'Abrindo áudio já gerado...':'Gerando locução...';
      try{
        ultimo=await gerarAudio(vozId,texto,'marketing');
        status.textContent=textoSaldo();
        player.src=ultimo.url; player.hidden=false; bBaixar.hidden=false;
        player.play().catch(()=>0);
        avisoBox.textContent='Locução pronta! Ouça acima ou baixe o MP3.';
      }catch(e){ avisoBox.textContent=e.message||'Não consegui gerar a locução agora.'; }
      finally { bGerar.disabled=false; }
    };
  }

  return {ehDono,plano,creditos,podeVideo,podeNarrar,textoSaldo,carregarVozes,abrirParaJogo,abrirMarketing,pedirUpgrade};
})();
