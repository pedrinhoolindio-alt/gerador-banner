// Vídeo para Filmes e Séries: mantém o visual do modelo-filme (título, selos, sinopse e marca do cliente)
// com suporte a trailer enviado pelo cliente (MP4/vídeo com som ou mudo) ou modo automático com arte em movimento.
const VideoFilme = (() => {
  const FPS = 30, SR = 48000;
  const TIPOS = l => l > 800 ? ['avc1.640028', 'avc1.4d0028', 'avc1.42e028'] : ['avc1.64001f', 'avc1.4d001f', 'avc1.42e01f'];
  const PESO = 6.8e6 * 8, TAXA = (w, h, s = 0) => Math.round(Math.min(w * h * FPS * (w > 800 ? .075 : .105), s ? PESO / s : 1 / 0));
  const FS = { story: { alt: .60, tit: .092, s: 44, min: 30, cabe: .30 }, feed: { alt: .585, tit: .088, s: 37, min: 27, cabe: .25 }, quadrado: { alt: .52, tit: .086, s: 32, min: 24, cabe: .24 } };
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const suave = x => { x = lim(x); return 1 - Math.pow(1 - x, 3); };

  async function aceita(w, h, s) {
    if (!self.VideoEncoder || !self.VideoFrame) return null;
    for (const codec of TIPOS(w)) {
      const c = { codec, width: w, height: h, bitrate: TAXA(w, h, s), framerate: FPS, avc: { format: 'avc' } };
      try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch (e) {}
    }
    return null;
  }
  const medidas = (formato, l) => { const B = Banner.FORMATOS[formato]; return [l, Math.floor(B.h * l / B.w / 2) * 2]; };

  // Lê metadados (duração e dimensões) de um arquivo de vídeo escolhido pelo usuário
  function lerTrailer(file) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file), v = document.createElement('video');
      v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.src = url;
      const limpar = () => { v.onloadedmetadata = v.onerror = null; };
      v.onloadedmetadata = () => {
        limpar();
        const duracao = isFinite(v.duration) && v.duration > 0 ? v.duration : 10;
        ok({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), url, file, nome: file.name || 'trailer.mp4', duracao, w: v.videoWidth || 1280, h: v.videoHeight || 720 });
      };
      v.onerror = () => { limpar(); URL.revokeObjectURL(url); no(new Error('Não consegui ler esse vídeo. Tente um MP4 ou MOV.')); };
    });
  }

  // Abre elemento <video> pronto para seek frame-a-frame
  function abrirVideo(url) {
    return new Promise((ok, no) => {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = url;
      const fim = (fn, arg) => { v.onloadeddata = v.onerror = null; fn(arg); };
      v.onloadeddata = () => fim(ok, v);
      v.onerror = () => fim(no, new Error('Erro ao abrir o trailer'));
    });
  }

  function irPara(v, tempo) {
    return new Promise(ok => {
      if (Math.abs(v.currentTime - tempo) < 0.004 && v.readyState >= 2) return ok();
      let foi = false;
      const pronto = () => { if (foi) return; foi = true; v.removeEventListener('seeked', pronto); clearTimeout(t); ok(); };
      const t = setTimeout(pronto, 260);
      v.addEventListener('seeked', pronto, { once: true });
      try { v.currentTime = tempo; } catch (e) { pronto(); }
    });
  }

  // Extrai o trecho [inicio, inicio + duracao] do áudio do trailer em 48 kHz estéreo com fade-in/fade-out
  async function extrairAudio(file, inicio, duracao) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !window.OfflineAudioContext) return null;
    try {
      const buf = await file.arrayBuffer();
      const ctx = new AC();
      let dec;
      try { dec = await ctx.decodeAudioData(buf.slice(0)); } finally { ctx.close().catch(() => 0); }
      if (!dec || !dec.length) return null;
      const nAmostras = Math.max(1, Math.round(duracao * SR));
      const off = new OfflineAudioContext(2, nAmostras, SR);
      const src = off.createBufferSource();
      src.buffer = dec;
      src.connect(off.destination);
      src.start(0, Math.max(0, inicio), duracao);
      const res = await off.startRendering();
      const e = new Float32Array(res.getChannelData(0));
      const d = new Float32Array(res.numberOfChannels > 1 ? res.getChannelData(1) : res.getChannelData(0));
      // Normalização suave + fade-in 0.30s e fade-out 0.45s
      let pico = 0;
      for (let i = 0; i < nAmostras; i++) { const m = Math.max(Math.abs(e[i]), Math.abs(d[i])); if (m > pico) pico = m; }
      const ganho = pico > 0.01 ? Math.min(1.6, 0.85 / pico) : 1;
      const fi = Math.round(0.30 * SR), fo = Math.round(0.45 * SR);
      for (let i = 0; i < nAmostras; i++) {
        let env = ganho;
        if (i < fi) env *= i / fi;
        if (i > nAmostras - fo) env *= (nAmostras - i) / fo;
        e[i] = lim(e[i] * env, -0.92, 0.92);
        d[i] = lim(d[i] * env, -0.92, 0.92);
      }
      return { e, d };
    } catch (e) {
      console.warn('áudio trailer', e && e.message);
      return null;
    }
  }

  // Pré-calcula layout e camadas tipográficas idênticas ao modelo-filme.js
  function prepararLayout(d, formato) {
    const U = Banner.util, T = Banner.letra, X = Banner.texto, N = Banner.energia;
    const { por, cabe, largura, altura, L } = T;
    const F0 = Banner.FORMATOS[formato], F = U.folga(F0, d.cliente), P = FS[formato];
    const W = F.w, H = F.h, q = d.nomes ?? 1, f = X.TEMA[q].t, k = N.acesa(d.cor), m = W * .075;
    const tmp = novaTela(W, H), c = U.ctxDe(tmp);

    const quebra = (ctx, fn, sz, t, w, n) => {
      const ls = []; let l = '';
      for (const p of (t || '').split(' ')) {
        if (l && largura(ctx, fn, sz, l + ' ' + p) > w) { ls.push(l); l = p; }
        else l = l ? l + ' ' + p : p;
      }
      if (l) ls.push(l);
      if (ls.length > n) { ls.length = n; ls[n - 1] = ls[n - 1].replace(/[ ,.;]+\S*$/, '') + '…'; }
      return ls;
    };
    const inteira = (ctx, fn, t, w, h, s, min, e = 1.24) => {
      if (!t) return { s, ls: [] };
      for (; ; s--) { const ls = quebra(ctx, fn, s, t, w, 99); if (s <= min || ls.length * s * e <= h) return { s, ls }; }
    };

    const pal = (d.titulo || '').toUpperCase().split(' ').filter(Boolean);
    let ls = [pal.join(' ')], s = cabe(c, f, ls, W - 2 * m, H * P.tit);
    for (let i = 1; i < pal.length; i++) {
      const a = [pal.slice(0, i).join(' '), pal.slice(i).join(' ')], t = cabe(c, f, a, W - 2 * m, H * P.tit);
      if (t > s * 1.12) { s = t; ls = a; }
    }
    if (pal.length > 5 && s < H * P.tit * .5) {
      for (let i = 1; i < pal.length - 1; i++) for (let j = i + 1; j < pal.length; j++) {
        const a = [pal.slice(0, i), pal.slice(i, j), pal.slice(j)].map(x => x.join(' ')), t = cabe(c, f, a, W - 2 * m, H * P.tit * .72);
        if (t > s * 1.12) { s = t; ls = a; }
      }
    }

    const a = altura(c, f) * s;
    const lh = a * (ls.slice(1).some(t => /[À-Ý]/.test(t)) ? 1.36 : 1.20);
    const fs = L.apoio;
    const { s: st, ls: sin } = inteira(c, fs, d.sinopse || '', W - 2 * m, H * P.cabe, P.s, P.min);
    const hs = st * 1.24, sel = P.s * 1.62;
    let y = F.cliente.y - F.cliente.h * .86 - sin.length * hs;
    const ys = y; y -= sel * .95;
    const yf = y; y -= sel * .62 + a * .72;
    const y0 = y - lh * (ls.length - 1);
    const yT = y0 - a * .95;

    // Pré-desenha cada camada em canvas próprio para 30 fps super rápido e nítido
    const camTit = novaTela(W, H), cTit = U.ctxDe(camTit);
    T.solto(cTit, 30, 8, .85, z => ls.forEach((t, i) => {
      const yy = y0 + i * lh;
      por(z, f, s, t, m, yy, { ax: 0, e: X.TEMA[q].e * .4, fill: q === 3 ? T.vertical(z, yy, a, X.METAL) : q === 6 ? T.vertical(z, yy, a, X.DOURADO) : '#fbfcfd' });
    }), y0 - lh, y0 + lh * ls.length + 20);

    const camSelos = novaTela(W, H), cSel = U.ctxDe(camSelos);
    let sx = m;
    const ps = [{ t: d.nota, ic: 'nota' }, { t: d.genero }, { t: d.ano }, { t: d.dur }].filter(p => p.t);
    const fazerSelos = h => ps.map((p, i) => X.selo(cSel, { q, ac: k, ic: p.ic, t: String(p.t).toUpperCase(), h: h * (i ? .92 : 1) }));
    const todo = l => l.reduce((acc, z) => acc + z.w, 0) + sel * .26 * (l.length - 1);
    let ss = fazerSelos(sel);
    if (ss.length && todo(ss) > W - 2 * m) ss = fazerSelos(sel * (W - 2 * m) / todo(ss) * .98);
    ss.forEach(z => { z.desenhar(sx, yf); sx += z.w + sel * .26; });

    const camSin = novaTela(W, H), cSin = U.ctxDe(camSin);
    sin.forEach((t, i) => {
      cSin.save(); cSin.shadowColor = 'rgba(0,0,0,.86)'; cSin.shadowBlur = 12;
      por(cSin, fs, st, t, m, ys + hs * (i + .5), { ax: 0, fill: '#e6ecf2' });
      cSin.restore();
    });

    const camMarca = novaTela(W, H), cMar = U.ctxDe(camMarca);
    U.comecar();
    U.zona(m, y0 - a, W - 2 * m, ys + hs * sin.length - y0 + a);
    U.espacoCliente(cMar, F, { ...(d.cliente || {}), q, ac: k });

    // Fundo desfocado pré-renderizado para modo cinema (quando trailer é 16:9 em Story/Feed) ou fallback
    const camFundo = novaTela(W, H), cFun = U.ctxDe(camFundo);
    const arteBase = d.largaImg || d.cartazImg || d.arte(W, H);
    borrar(cFun, arteBase, W, H);
    cFun.fillStyle = 'rgba(5,7,12,.52)';
    cFun.fillRect(0, 0, W, H);
    const rad = cFun.createRadialGradient(W / 2, yT * .5, 0, W / 2, yT * .5, W * .75);
    rad.addColorStop(0, U.cor(k, .22)); rad.addColorStop(1, U.cor(k, 0));
    cFun.save(); cFun.globalCompositeOperation = 'screen'; cFun.fillStyle = rad; cFun.fillRect(0, 0, W, H); cFun.restore();

    // Arte nítida para o modo automático (sem trailer): respeita escolha Arte cheia ou Cartaz
    const camArte = novaTela(W, H), cArt = U.ctxDe(camArte);
    if (d.modelo === 'cartaz' && d.cartazImg) {
      cArt.drawImage(camFundo, 0, 0, W, H);
      const ci = d.cartazImg, [ca, cb] = [ci.naturalWidth || ci.width, ci.naturalHeight || ci.height];
      const padT = H * .045, maxH = Math.max(H * .32, yT - padT - H * .02), maxW = W * .82;
      const sc = Math.min(maxW / ca, maxH / cb), cw = ca * sc, ch = cb * sc, cx = (W - cw) / 2, cy = padT + (maxH - ch) * .5;
      cArt.save(); cArt.shadowColor = U.cor(k, .75); cArt.shadowBlur = W * .075; cArt.fillStyle = '#000'; cArt.fillRect(cx, cy, cw, ch); cArt.restore();
      cArt.imageSmoothingQuality = 'high'; cArt.drawImage(ci, cx, cy, cw, ch);
      cArt.strokeStyle = 'rgba(255,255,255,.26)'; cArt.lineWidth = 2; cArt.strokeRect(cx + 1, cy + 1, cw - 2, ch - 2);
    } else {
      cArt.drawImage(d.arte(W, H), 0, 0, W, H);
    }

    // Camada de efeito (borda e riscos de energia do modelo-filme.js quando ativo)
    let camEfeito = null;
    const ef = typeof d.efeito === 'number' ? Banner.EFEITOS[d.efeito] : (Banner.EFEITOS || []).find(e => e.nome === d.efeito) || Banner.EFEITOS[d.efeito || 0];
    if (N && ef && ef.energia) {
      camEfeito = novaTela(W, H); const cEf = U.ctxDe(camEfeito);
      const x0 = W * .035, y0e = W * .035, x1 = W - x0, y1 = H - y0e, ch = W * .07;
      N.borda(cEf, [[x0 + ch, y0e], [x1, y0e], [x1, y1 - ch], [x1 - ch, y1], [x0, y1], [x0, y0e + ch]], k, { e: 3, forca: .8, quentes: [[x0 + ch, y0e, .9], [x1 - ch, y1, .8]] });
      N.riscos(cEf, x1 - W * .12, y0e + W * .03, W * .034, k);
    }

    // Partículas discretas para dar vida de cinema
    const particulas = Array.from({ length: 26 }, (_, i) => ({
      x: ((i * 73) % 100) / 100, y: ((i * 41) % 85) / 100,
      r: 1.5 + (i % 4) * 1.1, v: 0.015 + (i % 5) * 0.008, fase: i * 1.3
    }));

    return { W, H, m, a, k, y0, yT, P, d, camTit, camSelos, camSin, camMarca, camFundo, camArte, camEfeito, particulas };
  }

  function retanguloArredondado(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  // Desenha um quadro em tempo t (segundos) no canvas final (escala s = cfg.width / W)
  function desenharQuadro(c, L, t, dur, vEl, modo, anim) {
    const U = Banner.util, { W, H, m, a, k, y0, yT, P } = L;
    const p = dur > 0 ? lim(t / dur) : 0;
    c.save();
    c.fillStyle = '#05070c';
    c.fillRect(0, 0, W, H);

    if (vEl && vEl.videoWidth > 0 && vEl.videoHeight > 0) {
      const vw = vEl.videoWidth, vh = vEl.videoHeight;
      const ehCinema = modo !== 'cheia' && (vw / vh) > (W / Math.max(1, yT)) * 1.05;
      if (ehCinema) {
        // Fundo desfocado do filme + trailer nítido em moldura cinema na área nobre superior
        c.drawImage(L.camFundo, 0, 0, W, H);
        const padX = W * .045, topo = H * .045, maxW = W - padX * 2, maxH = Math.max(H * .28, yT - topo - H * .025);
        const esc = Math.min(maxW / vw, maxH / vh), dw = vw * esc, dh = vh * esc;
        const dx = (W - dw) / 2, dy = topo + (maxH - dh) * .52;
        const r = Math.round(W * .018);
        c.save();
        c.shadowColor = U.cor(k, .55); c.shadowBlur = W * .06;
        c.fillStyle = '#000'; retanguloArredondado(c, dx, dy, dw, dh, r); c.fill();
        c.restore();
        c.save();
        retanguloArredondado(c, dx, dy, dw, dh, r); c.clip();
        c.imageSmoothingQuality = 'high';
        c.drawImage(vEl, dx, dy, dw, dh);
        c.restore();
        c.save();
        c.strokeStyle = U.cor(k, .42); c.lineWidth = 2.5;
        retanguloArredondado(c, dx + 1, dy + 1, dw - 2, dh - 2, r); c.stroke();
        c.restore();
      } else {
        // Tela cheia (cover centralizado)
        const esc = Math.max(W / vw, H / vh), dw = vw * esc, dh = vh * esc;
        c.imageSmoothingQuality = 'high';
        c.drawImage(vEl, (W - dw) / 2, (H - dh) * .35, dw, dh);
      }
    } else {
      // Modo automático sem trailer: arte do filme com movimento suave cinematográfico (Ken Burns)
      const zoom = 1.0 + 0.085 * p;
      const panX = (p - 0.5) * -W * 0.032;
      const panY = (p - 0.5) * -H * 0.02;
      c.save();
      c.translate(W / 2 + panX, H / 2 + panY);
      c.scale(zoom, zoom);
      c.imageSmoothingQuality = 'high';
      c.drawImage(L.camArte, -W / 2, -H / 2, W, H);
      c.restore();
    }

    // Gradientes cinematográficos (protegem leitura de título, selos, sinopse e marca)
    const claro = Math.min(P.alt, yT / H + .04);
    let g = c.createLinearGradient(0, H * Math.max(0, claro - .26), 0, H);
    [[0, 0], [.32, .56], [.62, .78], [1, .84]].forEach(([pos, op]) => g.addColorStop(pos, `rgba(5,7,12,${op})`));
    c.fillStyle = g; c.fillRect(0, 0, W, H);

    g = c.createLinearGradient(0, 0, 0, H * .16);
    g.addColorStop(0, 'rgba(5,7,12,.48)'); g.addColorStop(1, 'rgba(5,7,12,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H * .16);

    // Efeito energia (borda + riscos) quando habilitado
    if (L.camEfeito) {
      c.save(); c.globalAlpha = 0.72 + 0.22 * Math.sin(t * 2.4);
      c.drawImage(L.camEfeito, 0, 0, W, H);
      c.restore();
    }

    // Partículas de luz discretas na cor do filme
    c.save();
    for (const pt of L.particulas) {
      const yy = ((pt.y - t * pt.v) % 1 + 1) % 1;
      const xx = pt.x + Math.sin(t * .9 + pt.fase) * .012;
      const op = (0.16 + 0.14 * Math.sin(t * 2 + pt.fase)) * (1 - Math.abs(yy - .5) * 1.4);
      if (op <= 0.02) continue;
      c.fillStyle = U.cor(k, op);
      c.beginPath(); c.arc(xx * W, yy * H, pt.r, 0, Math.PI * 2); c.fill();
    }
    c.restore();

    const direto = anim === 'continuo', impacto = anim === 'impacto';
    // Flash suave inicial no estilo Impacto
    if (impacto && t < 0.35) {
      c.save(); c.fillStyle = U.cor(k, (1 - t / 0.35) * 0.24); c.fillRect(0, 0, W, H); c.restore();
    }

    // Barra luminosa animada
    const pBar = direto ? 1 : suave((t - .08) / (impacto ? .30 : .45));
    if (pBar > 0.01) {
      c.save(); c.shadowColor = k; c.shadowBlur = 18; c.fillStyle = k;
      c.fillRect(m, y0 - a / 2 - a * .34, W * .10 * pBar, Math.max(5, a * .07));
      c.restore();
    }

    // Título animado
    const pTit = direto ? 1 : suave((t - (impacto ? .10 : .18)) / (impacto ? .38 : .55));
    if (pTit > 0.01) {
      c.save(); c.globalAlpha = pTit;
      if (impacto) {
        const scT = 1.08 - 0.08 * pTit;
        c.translate(m, y0); c.scale(scT, scT); c.translate(-m, -y0);
      } else {
        c.translate(0, (1 - pTit) * 26);
      }
      c.drawImage(L.camTit, 0, 0, W, H);
      c.restore();
    }

    // Selos (nota, gênero, ano, duração)
    const pSel = direto ? 1 : suave((t - (impacto ? .34 : .50)) / .48);
    if (pSel > 0.01) {
      c.save(); c.globalAlpha = pSel; c.translate(0, (1 - pSel) * 18);
      c.drawImage(L.camSelos, 0, 0, W, H);
      c.restore();
    }

    // Sinopse inteira
    const pSin = direto ? 1 : suave((t - (impacto ? .55 : .80)) / .55);
    if (pSin > 0.01) {
      c.save(); c.globalAlpha = pSin; c.translate(0, (1 - pSin) * 16);
      c.drawImage(L.camSin, 0, 0, W, H);
      c.restore();
    }

    // Marca do cliente no rodapé
    const pMar = direto ? 1 : suave(t / .35);
    if (pMar > 0.01) {
      c.save(); c.globalAlpha = pMar;
      c.drawImage(L.camMarca, 0, 0, W, H);
      c.restore();
    }

    c.restore();
  }

  // Busca automaticamente o trailer oficial pelo servidor-filmes (Apple/iTunes MP4/M4V) sem precisar enviar arquivo
  async function buscarTrailerAuto(it, passe, status) {
    if (it.trailer && it.trailer.url) return it.trailer;
    if (it._semTrailerAuto || typeof Catalogo === 'undefined' || !Catalogo.ligado || !Catalogo.ligado()) return null;
    const u = Catalogo.trailerUrl && Catalogo.trailerUrl(it);
    if (!u) return null;
    try {
      status && status('Buscando trailer oficial...');
      const h = passe ? { Authorization: 'Bearer ' + passe } : {};
      const r = await fetch(u, { headers: h });
      if (!r.ok) { it._semTrailerAuto = true; return null; }
      const ct = r.headers.get('content-type') || 'video/mp4';
      if (!ct.startsWith('video/')) { it._semTrailerAuto = true; return null; }
      const blob = await r.blob();
      if (!blob || blob.size < 20000) { it._semTrailerAuto = true; return null; }
      const nome = decodeURIComponent(r.headers.get('x-trailer-titulo') || '') || (it.nome || 'trailer') + '.mp4';
      const file = new File([blob], nome, { type: ct });
      const info = await lerTrailer(file);
      const prev = it.trailer || {};
      const dur0 = Math.max(4, Math.min(10, Number(prev.dur) || Math.floor(info.duracao)));
      const ini0 = info.duracao > dur0 + 3 ? 2 : 0;
      it.trailer = { ...info, auto: true, fonte: 'Apple Trailers', ini: ini0, dur: dur0, modo: prev.modo || 'cinema', anim: prev.anim || 'suave', som: prev.som !== false };
      return it.trailer;
    } catch (e) {
      console.warn('trailer auto', e && e.message);
      it._semTrailerAuto = true;
      return null;
    }
  }

  // Gera o vídeo MP4 completo do filme/série
  async function fazer(it, formato, { aviso = () => 0, status = () => 0, parou = () => false, largura = 1080, comprimirSom = null, passe = '' } = {}) {
    const t0 = performance.now();
    if (!self.VideoEncoder || !self.VideoFrame || typeof Mp4 === 'undefined') return { semSuporte: true };
    if (it.completar && !it._cheio) await Promise.race([it.completar(), espera(2500)]);
    if (parou()) return null;

    aviso(0.02);
    if (!(it.trailer && it.trailer.url) && !it._semTrailerAuto) {
      await buscarTrailerAuto(it, passe, status);
      if (parou()) return null;
    }

    aviso(0.05);
    const p = pedido(it, { formato });
    const d = await montar(p);
    d.cliente = visao(p);
    if (parou()) return null;

    const tr = it.trailer || null;
    if (tr && tr.url) status('Montando vídeo com trailer...');
    const dur = Math.max(4, Math.min(15, Number(tr && tr.dur) || (tr && tr.url ? Math.min(10, Math.floor(tr.duracao)) : 8)));
    const ini = tr && tr.url ? lim(Number(tr.ini) || 0, 0, Math.max(0, tr.duracao - dur)) : 0;
    const modo = (tr && tr.modo) || 'cinema';
    const anim = (tr && tr.anim) || 'suave';
    const querSom = !!(tr && tr.url && tr.som !== false && comprimirSom);

    let vEl = null;
    if (tr && tr.url) {
      try { vEl = await abrirVideo(tr.url); } catch (e) { console.warn('trailer', e && e.message); vEl = null; }
    }
    const limparVideo = () => { if (!vEl) return; try { vEl.pause(); vEl.removeAttribute('src'); vEl.load(); } catch (e) {} vEl = null; };
    if (parou()) { limparVideo(); return null; }

    try {
      const L = prepararLayout(d, formato);
      const total = Math.round(dur * FPS);

      // Áudio do trailer em paralelo com o setup (se habilitado)
      let somProm = null;
      if (querSom && tr.file) {
        somProm = extrairAudio(tr.file, ini, dur).then(pcm => pcm ? comprimirSom(pcm) : null).catch(() => null);
      }

      aviso(0.06);
      let falha = null;
      for (const l of largura > 800 ? [1080, 720] : [720]) {
        const cfg = await aceita(...medidas(formato, l), dur);
        if (!cfg) continue;
        if (parou()) return null;

        const cv = novaTela(cfg.width, cfg.height), ctx = cv.getContext('2d', { alpha: false });
        const esc = cfg.width / L.W;
        const quadros = [];
        let avcC = null, cor = null, erro = null;
        const enc = new VideoEncoder({
          error: e => { erro = e; },
          output: (k, meta) => {
            const dados = new Uint8Array(k.byteLength); k.copyTo(dados);
            quadros.push({ dados, chave: k.type === 'key', tempo: k.timestamp });
            const dec = meta && meta.decoderConfig;
            if (dec && dec.description && !avcC) {
              const x = dec.description;
              avcC = new Uint8Array(x.buffer ? x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) : x);
              cor = dec.colorSpace && (dec.colorSpace.toJSON ? dec.colorSpace.toJSON() : dec.colorSpace);
            }
          }
        });

        try {
          enc.configure(cfg);
          const passoChave = Math.round(FPS / 2);
          for (let i = 0; i < total; i++) {
            if (erro) throw erro;
            if (parou()) return null;
            const t = i === total - 1 ? dur : i / FPS;
            if (vEl) await irPara(vEl, Math.min(Math.max(0, (vEl.duration || dur) - 0.04), ini + t));
            if (parou()) return null;
            ctx.save();
            ctx.setTransform(esc, 0, 0, esc, 0, 0);
            desenharQuadro(ctx, L, t, dur, vEl, modo, anim);
            ctx.restore();
            const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
            enc.encode(f, { keyFrame: i === 0 || i % passoChave === 0 });
            f.close();
            while (enc.encodeQueueSize > 2 && !erro) await espera(1);
            if (i % 3 === 2) { aviso(0.08 + 0.88 * (i / total)); await espera(0); }
          }
          await enc.flush();
          if (erro) throw erro;
          if (!avcC || !quadros.length) throw new Error('sem dados');
          const som = somProm ? await somProm : null;
          const base = { w: cfg.width, h: cfg.height, fps: FPS, quadros, avcC, cor };
          return { blob: Mp4.montar({ ...base, som }), mudo: som ? Mp4.montar(base) : null, som: !!som, w: cfg.width, h: cfg.height, ms: Math.round(performance.now() - t0), falta: d.falta };
        } catch (e) {
          falha = e; console.warn('vídeo filme', l, e && e.message);
        } finally {
          if (enc.state !== 'closed') enc.close();
        }
      }
      if (falha) throw falha;
      return { semSuporte: true };
    } finally {
      limparVideo();
    }
  }

  // Captura um trecho do trailer direto de uma aba do navegador (vídeo + áudio da aba, sem baixar nada)
  async function capturarAba(durSeg = 10, aoContar = () => 0) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia || typeof MediaRecorder === 'undefined') {
      throw new Error('Captura de aba disponível no Chrome/Edge do computador. No celular, use "Escolher vídeo do trailer".');
    }
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: false });
    const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(m => MediaRecorder.isTypeSupported(m)) || '';
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 4500000 } : { videoBitsPerSecond: 4500000 });
    const partes = [];
    const pararTudo = () => stream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
    return new Promise((ok, no) => {
      let rest = durSeg, timer = null;
      aoContar(rest);
      timer = setInterval(() => {
        rest--;
        if (rest > 0) aoContar(rest);
        else { clearInterval(timer); if (rec.state === 'recording') rec.stop(); }
      }, 1000);
      stream.getVideoTracks()[0].addEventListener('ended', () => { clearInterval(timer); if (rec.state === 'recording') rec.stop(); }, { once: true });
      rec.ondataavailable = e => { if (e.data && e.data.size) partes.push(e.data); };
      rec.onerror = e => { clearInterval(timer); pararTudo(); no(e.error || new Error('Erro ao gravar a aba')); };
      rec.onstop = async () => {
        clearInterval(timer); pararTudo();
        try {
          const tipo = rec.mimeType || mime || 'video/webm';
          const blob = new Blob(partes, { type: tipo });
          if (blob.size < 10000) throw new Error('Captura muito curta. Tente novamente.');
          const file = new File([blob], 'trailer-capturado.webm', { type: tipo });
          const info = await lerTrailer(file);
          if (!isFinite(info.duracao) || info.duracao < 1) info.duracao = Math.max(4, durSeg - rest);
          ok(info);
        } catch (err) { no(err); }
      };
      rec.start(250);
    });
  }

  return { fazer, lerTrailer, capturarAba, FPS };
})();
