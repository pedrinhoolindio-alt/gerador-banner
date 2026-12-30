// Vídeo para Eventos e Reality:
// - Edição de vídeo do acervo (trecho ini/dur, Tela cheia literal 100% ou modo Cinema 16:9 separado, sem zoom cortando cena)
// - Mixagem real de áudio: música oficial do acervo por baixo (com ducking suave) + locutor ElevenLabs por cima
const VideoEvento = (() => {
  const FPS = 30, SR = 48000, cacheVoz = new Map();
  const TIPOS = l => l > 800 ? ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.420028', 'avc1.42001f'] : ['avc1.64001f', 'avc1.4d001f', 'avc1.42e01f', 'avc1.42001f', 'avc1.42001e'];
  const TAXA = (w, h, s = 0) => Math.round(Math.min(w * h * FPS * (w > 800 ? 0.075 : 0.105), s ? (14e6 * 8) / s : 1 / 0));
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const suave = x => { x = lim(x); return 1 - Math.pow(1 - x, 3); };
  const medidas = (formato, l) => { const B = Banner.FORMATOS[formato] || Banner.FORMATOS.feed; return [l, Math.floor(B.h * l / B.w / 2) * 2]; };

  async function candidatas(formato, largura) {
    if (!self.VideoEncoder || !self.VideoFrame) return [];
    const lista = [], largs = largura > 540 ? [Math.min(largura, 720), 540] : [540];
    for (const l of largs) {
      const [w, h] = medidas(formato, l);
      for (const onde of ['no-preference', 'prefer-software']) {
        for (const codec of TIPOS(w)) {
          const c = { codec, width: w, height: h, bitrate: TAXA(w, h, 8), framerate: FPS, avc: { format: 'avc' }, ...(onde === 'prefer-software' ? { hardwareAcceleration: onde } : {}) };
          try { if ((await VideoEncoder.isConfigSupported(c)).supported) { lista.push(c); break; } } catch (e) {}
        }
      }
    }
    return lista;
  }

  function abrirVideo(url) {
    return new Promise((ok, no) => {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = url;
      const fim = (fn, arg) => { v.onloadeddata = v.onerror = null; fn(arg); };
      v.onloadeddata = () => fim(ok, v);
      v.onerror = () => fim(no, new Error('Não foi possível abrir o vídeo do evento'));
    });
  }

  function irPara(v, tempo) {
    return new Promise(ok => {
      if (Math.abs(v.currentTime - tempo) < 0.004 && v.readyState >= 2) return ok();
      let foi = false;
      const pronto = () => { if (foi) return; foi = true; v.removeEventListener('seeked', pronto); clearTimeout(t); ok(); };
      const t = setTimeout(pronto, 1500);
      v.addEventListener('seeked', pronto, { once: true });
      try { v.currentTime = tempo; } catch (e) { pronto(); }
    });
  }

  let telaV = null;
  function parado(v) {
    const w = v.videoWidth, h = v.videoHeight; if (!w || !h) return v;
    if (!telaV || telaV.width !== w || telaV.height !== h) { telaV = document.createElement('canvas'); telaV.width = w; telaV.height = h; }
    telaV.getContext('2d', { alpha: false }).drawImage(v, 0, 0, w, h); telaV.videoWidth = w; telaV.videoHeight = h; return telaV;
  }

  // Decodifica um áudio (MP3/WAV/M4A/MP4) via Web Audio
  async function decodificar(ctx, url) {
    if (!url) return null;
    try {
      const r = await fetch(url);
      if (!r.ok) return null;
      const buf = await r.arrayBuffer();
      if (!buf || buf.byteLength < 512) return null;
      return await ctx.decodeAudioData(buf.slice(0));
    } catch (e) {
      console.warn('evento audio', e && e.message);
      return null;
    }
  }

  // Gera trilha rítmica de impacto de reality (48 kHz estéreo) quando não há música manual no acervo
  function criarTrilhaPalco(ctx, dur, bombastico) {
    const n = Math.max(1, Math.round(dur * SR)), buf = ctx.createBuffer(2, n, SR);
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    const bpm = bombastico ? 128 : 112, bat = 60 / bpm;
    for (let i = 0; i < n; i++) {
      const t = i / SR, pos = t % bat, kEnv = Math.exp(-pos * 18);
      const kick = Math.sin(2 * Math.PI * (55 + 95 * Math.exp(-pos * 28)) * pos) * kEnv * 0.42;
      const pad = (Math.sin(2 * Math.PI * 110 * t) * 0.14 + Math.sin(2 * Math.PI * 164.81 * t) * 0.10 + Math.sin(2 * Math.PI * 220 * t) * 0.08) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 0.5 * t));
      const pulse = bombastico ? Math.sin(2 * Math.PI * 440 * t) * Math.exp(-((t % (bat / 2)) * 24)) * 0.09 : 0;
      const fade = Math.min(1, t / 0.25) * Math.min(1, (dur - t) / 0.45);
      L[i] = (kick + pad + pulse) * fade;
      R[i] = (kick + pad * 0.96 - pulse * 0.6) * fade;
    }
    return buf;
  }

  // Mixa música oficial por baixo (com ducking suave) + locutor ElevenLabs por cima em 48 kHz estéreo
  async function mixarAudio({ musicaUrl, locucaoUrl, videoUrl, ini, dur, bombastico }) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) return null;
    try {
      const nAmostras = Math.max(1, Math.round(dur * SR));
      const off = new OAC(2, nAmostras, SR);
      let [bufMus, bufVoz] = await Promise.all([
        decodificar(off, musicaUrl || videoUrl),
        decodificar(off, locucaoUrl),
      ]);
      if (!bufMus) bufMus = criarTrilhaPalco(off, dur, !!bombastico);
      if (!bufMus && !bufVoz) return null;

      const vozInicio = 0.45;
      const vozDur = bufVoz ? Math.min(bufVoz.duration, Math.max(0.5, dur - vozInicio)) : 0;

      // 1) Música oficial por baixo (com ducking automático quando o locutor fala)
      if (bufMus) {
        const srcM = off.createBufferSource();
        srcM.buffer = bufMus;
        srcM.loop = bufMus.duration < dur;
        const gM = off.createGain();
        const volBase = bufVoz ? 0.55 : 0.85;
        const volDuck = 0.24;
        gM.gain.setValueAtTime(0.01, 0);
        gM.gain.linearRampToValueAtTime(volBase, Math.min(0.35, dur * 0.2));
        if (bufVoz && vozDur > 0.2) {
          gM.gain.setValueAtTime(volBase, Math.max(0.1, vozInicio - 0.15));
          gM.gain.linearRampToValueAtTime(volDuck, vozInicio + 0.15);
          const vozFim = Math.min(dur - 0.2, vozInicio + vozDur);
          gM.gain.setValueAtTime(volDuck, Math.max(vozInicio + 0.2, vozFim - 0.1));
          gM.gain.linearRampToValueAtTime(Math.min(0.85, volBase * 1.25), Math.min(dur - 0.05, vozFim + 0.35));
        }
        gM.gain.setValueAtTime(bufVoz ? 0.65 : 0.85, Math.max(0, dur - 0.55));
        gM.gain.linearRampToValueAtTime(0.001, dur);
        srcM.connect(gM);
        gM.connect(off.destination);
        const offsetM = (!musicaUrl && videoUrl && ini > 0 && ini < bufMus.duration) ? ini : 0;
        srcM.start(0, offsetM, dur);
      }

      // 2) Locutor ElevenLabs por cima (claro, encorpado, presença de chamada de TV)
      if (bufVoz && vozDur > 0.1) {
        const srcV = off.createBufferSource();
        srcV.buffer = bufVoz;
        const gV = off.createGain();
        gV.gain.setValueAtTime(1.08, vozInicio);
        srcV.connect(gV);
        gV.connect(off.destination);
        srcV.start(vozInicio, 0, vozDur);
      }

      const res = await off.startRendering();
      const e = new Float32Array(res.getChannelData(0));
      const d = new Float32Array(res.numberOfChannels > 1 ? res.getChannelData(1) : res.getChannelData(0));
      // Normalização anti-clipping
      let pico = 0;
      for (let i = 0; i < e.length; i++) { const a = Math.abs(e[i]), b = Math.abs(d[i]); if (a > pico) pico = a; if (b > pico) pico = b; }
      if (pico > 0.94) { const k = 0.92 / pico; for (let i = 0; i < e.length; i++) { e[i] *= k; d[i] *= k; } }
      return { e, d, temVoz: !!bufVoz, temMusica: !!bufMus };
    } catch (e) {
      console.warn('mixarAudio', e && e.message);
      return null;
    }
  }

  function desenharQuadro(ctx, d, formato, W, H, t, dur, vImg, modo) {
    const vInfo = Banner.evento.VARIACOES[d.variacao] || Banner.evento.VARIACOES.estreia;
    const cor = Banner.energia.acesa(d.cor || vInfo.cor);
    const cor2 = Banner.energia.acesa(d.cor2 || vInfo.cor2);
    const vw = vImg ? (vImg.videoWidth || vImg.displayWidth || vImg.width || 0) : 0;
    const vh = vImg ? (vImg.videoHeight || vImg.displayHeight || vImg.height || 0) : 0;
    const ehCheia = vw > 0 && vh > 0 && modo === 'cheia';
    const ehCinema = vw > 0 && vh > 0 && modo !== 'cheia';

    if (ehCheia) {
      // Tela cheia literal: vídeo ocupa 100% do banner de ponta a ponta, sem moldura e sem faixa preta morta
      const k = Math.max(W / vw, H / vh);
      const dw = vw * k, dh = vh * k;
      ctx.drawImage(vImg, (W - dw) / 2, (H - dh) * 0.28, dw, dh);
      const vg = ctx.createLinearGradient(0, 0, 0, H);
      vg.addColorStop(0, 'rgba(4,6,14,0.68)');
      vg.addColorStop(0.24, 'rgba(4,6,14,0.12)');
      vg.addColorStop(0.58, 'rgba(4,6,14,0.16)');
      vg.addColorStop(0.78, 'rgba(4,6,14,0.78)');
      vg.addColorStop(1, 'rgba(4,6,14,0.95)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
      Banner.evento.desenhar(null, d, formato, { ctx, semFundo: true, compacto: true, t, progresso: suave(t / 1.4) });
    } else if (ehCinema) {
      // Modo Cinema separado: palco atrás + janela 16:9 larga inteira no meio, sem zoom cortando laterais
      Banner.evento.palco(ctx, W, H, cor, cor2, d.imagemImg, t);
      const pad = W * 0.055;
      const boxW = W - 2 * pad;
      const prop = lim(vw / vh, 1.25, 2.2);
      const boxH = Math.min(H * 0.36, boxW / prop);
      const drawW = boxH * prop;
      const bx = (W - drawW) / 2;
      const by = H * (formato === 'story' ? 0.34 : formato === 'quadrado' ? 0.30 : 0.32);

      ctx.save();
      ctx.shadowColor = cor;
      ctx.shadowBlur = 32;
      ctx.beginPath();
      ctx.roundRect(bx, by, drawW, boxH, 18);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.clip();
      ctx.shadowBlur = 0;
      const k = Math.min(drawW / vw, boxH / vh);
      const dw = vw * k, dh = vh * k;
      ctx.drawImage(vImg, bx + (drawW - dw) / 2, by + (boxH - dh) / 2, dw, dh);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(bx, by, drawW, boxH, 18);
      ctx.lineWidth = 3;
      ctx.strokeStyle = cor;
      ctx.stroke();
      ctx.restore();

      Banner.evento.desenhar(null, d, formato, { ctx, semFundo: true, compacto: true, t, progresso: suave(t / 1.4) });
    } else {
      // Palco animado de estreia + cortes dinâmicos quando for momento bombástico (Quem será?, Paredão, Eliminação, Líder)
      const bomb = !!d.bombastico;
      const corteIdx = bomb ? Math.floor(t / 1.15) : 0;
      const posCorte = bomb ? (t % 1.15) : t;
      ctx.save();
      if (bomb && d.imagemImg) {
        const zooms = [1.02, 1.12, 1.06, 1.15];
        const pans = [[0, 0], [-0.03, -0.02], [0.03, -0.015], [0, -0.03]];
        const z = zooms[corteIdx % zooms.length] + (posCorte / 1.15) * 0.04;
        const [px, py] = pans[corteIdx % pans.length];
        ctx.translate(W * (0.5 + px), H * (0.5 + py));
        ctx.scale(z, z);
        ctx.translate(-W * 0.5, -H * 0.5);
      }
      Banner.evento.palco(ctx, W, H, cor, cor2, d.imagemImg, t);
      ctx.restore();
      // Flash rápido no corte bombástico
      if (bomb && corteIdx > 0 && posCorte < 0.14) {
        ctx.save();
        ctx.fillStyle = `rgba(255,255,255,${(1 - posCorte / 0.14) * 0.28})`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      Banner.evento.desenhar(null, d, formato, { ctx, semFundo: true, compacto: false, t, progresso: suave(t / 1.4) });
    }

    // Marca e contato do cliente sempre limpos no rodapé
    const F0 = Banner.FORMATOS[formato] || Banner.FORMATOS.feed;
    const F = Banner.util.folga(F0, d.cliente);
    Banner.util.espacoCliente(ctx, F, { ...(d.cliente || {}), q: d.nomes ?? 0, ac: cor });
  }

  async function fazer(it, formato, { aviso = () => 0, status = () => 0, parou = () => false, largura = 1080, comprimirSom = null } = {}) {
    if (!self.VideoEncoder || !self.VideoFrame || typeof Mp4 === 'undefined') return { semSuporte: true };
    status('Preparando chamada do evento...');
    aviso(0.03);

    const p = pedido(it, { formato });
    const d = await montar(p);
    d.cliente = visao(p);
    d.bombastico = !!(it.ev && it.ev.bombastico);
    if (parou()) return null;

    const ev = it.ev || {};
    const cfgEv = it.videoEv || {};
    const modo = cfgEv.modo || 'cheia'; // padrão Tela cheia literal ou Cinema
    const querSom = cfgEv.som !== false && !!comprimirSom;
    const videoUrl = ev.videoUrl || '';
    const musicaUrl = ev.musicaUrl || '';
    let locucaoUrl = ev.locucaoUrl || '';
    const vozEsc = cfgEv.voz !== undefined ? cfgEv.voz : (ev.voz || 'empolgada');
    const querVoz = querSom && vozEsc && vozEsc !== 'torcida';

    // Locução ElevenLabs automática via self.NARRAR (mesmo endpoint já ativo em produção para Futebol)
    if (querVoz && !locucaoUrl && self.NARRAR && window.QuasarAcesso && typeof QuasarAcesso.passe === 'function') {
      const kVoz = `${ev.id || d.titulo || 'ev'}|${vozEsc}`;
      if (cacheVoz.has(kVoz)) {
        locucaoUrl = cacheVoz.get(kVoz);
      } else {
        const passe = await QuasarAcesso.passe().catch(() => '');
        const texto = (ev.textoVoz || `${d.chamada || 'Vai começar'}! ${d.titulo || 'Grande reality'}! ${d.subtitulo || ''}`).trim().slice(0, 220);
        if (passe && texto) {
          status('Gerando locução ElevenLabs...');
          try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 9000);
            const r = await fetch(self.NARRAR, {
              method: 'POST',
              headers: { Authorization: 'Bearer ' + passe, 'Content-Type': 'application/json' },
              body: JSON.stringify({ acao: 'gravar', voz: vozEsc, texto, sozinha: true }),
              signal: ctrl.signal,
            }).finally(() => clearTimeout(timer));
            const rv = r.ok ? await r.json().catch(() => null) : null;
            const b64 = rv && (rv.audio || rv.audio_b64);
            if (b64) {
              const bin = atob(b64), bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              locucaoUrl = URL.createObjectURL(new Blob([bytes], { type: rv.mime || 'audio/mpeg' }));
              cacheVoz.set(kVoz, locucaoUrl);
            }
          } catch (e) { /* segue automaticamente com a trilha de impacto */ }
        }
      }
    }

    let vEl = null;
    if (videoUrl) {
      status('Abrindo vídeo oficial do acervo...');
      try { vEl = await abrirVideo(videoUrl); } catch (e) { console.warn('video evento', e && e.message); vEl = null; }
    }
    if (parou()) { if (vEl) { vEl.pause(); vEl.removeAttribute('src'); } return null; }

    const durVideo = vEl && isFinite(vEl.duration) && vEl.duration > 1 ? vEl.duration : 8;
    const durReq = Number(cfgEv.dur) || 0;
    const dur = Math.max(4, Math.min(45, durReq > 0 ? Math.min(durReq, durVideo) : Math.min(durVideo, 15)));
    const ini = durReq > 0 && vEl ? lim(Number(cfgEv.ini) || 0, 0, Math.max(0, durVideo - dur)) : 0;

    // Mixa música oficial (ou trilha de palco automática) + locutor ElevenLabs em paralelo
    let somProm = null;
    if (querSom) {
      status(locucaoUrl ? 'Mixando música + locutor ElevenLabs...' : 'Preparando áudio e cortes de impacto...');
      somProm = mixarAudio({ musicaUrl, locucaoUrl, videoUrl, ini, dur, bombastico: d.bombastico })
        .then(pcm => pcm ? Promise.race([comprimirSom(pcm), espera(20000).then(() => null)]) : null)
        .catch(() => null);
    }

    const F0 = Banner.FORMATOS[formato] || Banner.FORMATOS.feed;
    const W = F0.w, H = F0.h;
    const cfgs = await candidatas(formato, largura);
    if (!cfgs.length) { if (vEl) { vEl.pause(); vEl.removeAttribute('src'); } return { semSuporte: true }; }

    const total = Math.round(dur * FPS);
    const passoChave = FPS * 2;
    let falha = null;

    try {
      for (const cfg of cfgs) {
        if (parou()) return null;
        const cw = cfg.width, ch = cfg.height, esc = cw / W;
        const cv = novaTela(cw, ch), ctx = cv.getContext('2d', { alpha: false });
        const quadros = [];
        let avcC = null, corSp = null, erro = null;

        const enc = new VideoEncoder({
          error: e => { erro = e; },
          output: (k, meta) => {
            const dados = new Uint8Array(k.byteLength); k.copyTo(dados);
            quadros.push({ dados, chave: k.type === 'key', tempo: k.timestamp });
            const dec = meta && meta.decoderConfig;
            if (dec && dec.description && !avcC) {
              const x = dec.description;
              avcC = new Uint8Array(x.buffer ? x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) : x);
              corSp = dec.colorSpace && (dec.colorSpace.toJSON ? dec.colorSpace.toJSON() : dec.colorSpace);
            }
          }
        });

        try {
          enc.configure(cfg);
          status('Montando vídeo do evento...');
          for (let i = 0; i < total; i++) {
            if (erro) throw erro;
            if (parou()) return null;
            const t = i === total - 1 ? dur : i / FPS;
            let vImg = null;
            if (vEl) {
              const tv = Math.min(Math.max(0, durVideo - 0.04), (ini + t) % Math.max(0.5, durVideo));
              await irPara(vEl, tv);
              vImg = parado(vEl);
            }
            ctx.save();
            ctx.setTransform(esc, 0, 0, esc, 0, 0);
            desenharQuadro(ctx, d, formato, W, H, t, dur, vImg, modo);
            ctx.restore();

            const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
            enc.encode(f, { keyFrame: i % passoChave === 0 });
            f.close();
            while (enc.encodeQueueSize > 2 && !erro) await espera(1);
            if (i % 4 === 0) { aviso(0.08 + 0.88 * (i / total)); await espera(0); }
          }
          await Promise.race([enc.flush(), espera(25000).then(() => { throw new Error('compressor parado'); })]);
          if (erro) throw erro;
          if (!avcC || !quadros.length) throw new Error('sem dados');
          const som = somProm ? await somProm : null;
          const base = { w: cw, h: ch, fps: FPS, quadros, avcC, cor: corSp };
          return { blob: Mp4.montar({ ...base, som }), mudo: som ? Mp4.montar(base) : null, som: !!som, w: cw, h: ch };
        } catch (e) {
          falha = e;
          console.warn('video evento codec', cfg.codec, cfg.width, e && e.message);
        } finally {
          if (enc.state !== 'closed') { try { enc.close(); } catch (e) {} }
        }
      }
      if (falha) throw falha;
      return { semSuporte: true };
    } finally {
      if (vEl) { try { vEl.pause(); vEl.removeAttribute('src'); vEl.load(); } catch (e) {} }
    }
  }

  return { fazer, mixarAudio, FPS };
})();
