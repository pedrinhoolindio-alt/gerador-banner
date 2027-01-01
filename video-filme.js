// Vídeo para Filmes e Séries: mantém o visual do modelo-filme (título, selos, sinopse e marca do cliente)
// com suporte a trailer enviado pelo cliente (MP4/vídeo com som ou mudo) ou modo automático com arte em movimento.
const VideoFilme = (() => {
  const FPS = 30, SR = 48000;
  const TIPOS = l => l > 800 ? ['avc1.640028', 'avc1.4d0028', 'avc1.42e028'] : ['avc1.64001f', 'avc1.4d001f', 'avc1.42e01f'];
  const PESO = 14e6 * 8, TAXA = (w, h, s = 0) => Math.round(Math.min(w * h * FPS * (w > 800 ? .075 : .105), s ? PESO / s : 1 / 0));
  const FS = { story: { alt: .60, tit: .092, s: 44, min: 30, cabe: .30 }, feed: { alt: .585, tit: .088, s: 37, min: 27, cabe: .25 }, quadrado: { alt: .52, tit: .086, s: 32, min: 24, cabe: .24 } };
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const suave = x => { x = lim(x); return 1 - Math.pow(1 - x, 3); };

  // o compressor do próprio aparelho primeiro; sem ele, o do navegador
  async function aceita(w, h, s, fps = FPS, placa = true) {
    if (!self.VideoEncoder || !self.VideoFrame) return null;
    for (const onde of placa ? ['prefer-hardware', 'no-preference'] : ['no-preference']) for (const codec of TIPOS(w)) {
      const c = { codec, width: w, height: h, bitrate: TAXA(w, h, s), framerate: fps, hardwareAcceleration: onde, avc: { format: 'avc' } };
      try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch (e) {}
    }
    return null;
  }
  // dá a vez à tela sem o atraso mínimo do setTimeout
  const canal = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null, fila = []; if (canal) canal.port1.onmessage = () => { const f = fila.shift(); f && f(); };
  const respiro = () => canal ? new Promise(r => { fila.push(r); canal.port2.postMessage(0); }) : espera(0);
  // tempo máximo, estimado nos primeiros quadros, para insistir em 1080. Passou disso, o aparelho é simples: o vídeo sai em 720, que é bem mais rápido
  const PACIENCIA = 60; let simples = false;
  // quanto demorou cada parte do último vídeo, só neste aparelho. Aparece só para o dono, na aba Trailer
  const anotar = o => { window._vel = o; try { guarda.gravar('ultimoVideo', o); } catch (e) {} };
  // Há dois jeitos de desenhar: na placa de vídeo ou na memória. O compressor lê da memória, e em muito aparelho trazer cada quadro da placa custa mais que desenhar.
  // Não dá para saber antes: os dois são cronometrados no começo do vídeo, e fica o mais rápido naquele aparelho
  let via = '';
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

  // o quadro do <video> passa por uma tela à parte: vídeo gravado de lado, desenhado direto, apagava o fundo do banner
  let telaV = null;
  function parado(v) {
    const w = v.videoWidth, h = v.videoHeight; if (!w || !h) return v;
    if (!telaV || telaV.width !== w || telaV.height !== h) { telaV = document.createElement('canvas'); telaV.width = w; telaV.height = h; }
    telaV.getContext('2d', { alpha: false }).drawImage(v, 0, 0, w, h); telaV.videoWidth = w; telaV.videoHeight = h; return telaV;
  }

  function irPara(v, tempo) {
    return new Promise(ok => {
      if (Math.abs(v.currentTime - tempo) < 0.004 && v.readyState >= 2) return ok();
      let foi = false;
      const pronto = () => { if (foi) return; foi = true; v.removeEventListener('seeked', pronto); clearTimeout(t); ok(); };
      const t = setTimeout(pronto, 1500); // aparelho lento demora para achar o quadro; antes disso o vídeo repetiria o quadro velho
      v.addEventListener('seeked', pronto, { once: true });
      try { v.currentTime = tempo; } catch (e) { pronto(); }
    });
  }

  // Trailer gravado com faixas pretas dentro da imagem: acha a parte com filme, para a moldura mostrar só ela. Só tira o que é preto em todos os momentos olhados;
  // na dúvida fica o quadro inteiro. Devolve as medidas em partes do todo
  async function semFaixas(tr) {
    if (tr.corte !== undefined) return tr.corte;
    let v = null; tr.corte = null;
    try {
      let w = 0, h = 0, c = null, lin, col, claros = 0; const PARTES = Array.from({ length: 9 }, (_, i) => .08 + .1 * i);
      const olhar = (q, vw, vh) => {
        if (!c) { const k = 270 / Math.max(vw, vh); w = Math.max(8, Math.round(vw * k)); h = Math.max(8, Math.round(vh * k)); c = novaTela(w, h).getContext('2d', { willReadFrequently: true }); lin = new Uint8Array(h); col = new Uint8Array(w); }
        c.drawImage(q, 0, 0, w, h);
        const p = c.getImageData(0, 0, w, h).data; let maior = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, l = Math.max(p[o], p[o + 1], p[o + 2]); if (l > lin[y]) lin[y] = l; if (l > col[x]) col[x] = l; if (l > maior) maior = l; }
        if (maior > 90) claros++;
      };
      // os quadros inteiros saem direto do arquivo; se não der, pelo <video>
      const lidos = tr.file && typeof AbrirMp4 !== 'undefined' && AbrirMp4.amostras ? await AbrirMp4.amostras(tr.file, PARTES, q => olhar(q, q.displayWidth, q.displayHeight)).catch(() => 0) : 0;
      if (lidos < 3) { c = null; claros = 0; v = await abrirVideo(tr.url); const dur = v.duration || tr.duracao || 10; for (const x of PARTES) { await irPara(v, dur * x); olhar(v, v.videoWidth, v.videoHeight); } }
      const ponta = a => { const n = a.length; let i = 0, f = n - 1; while (i < n && a[i] < 26) i++; while (f > i && a[f] < 26) f--; const antes = i, depois = n - 1 - f; return Math.min(antes, depois) >= n * .015 && Math.abs(antes - depois) <= n * .03 && antes + depois < n * .62 ? [(i + 1) / n, f / n] : [0, 1]; };
      const [y0, y1] = ponta(lin), [x0, x1] = ponta(col);
      if (claros >= 3 && (y0 > 0 || x0 > 0)) tr.corte = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    } catch (e) { console.warn('faixas', e && e.message); }
    if (v) { v.removeAttribute('src'); v.load(); }
    return tr.corte;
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

    return { W, H, m, a, k, y0, yT, P, d, camTit, camSelos, camSin, camMarca, camFundo, camEfeito, particulas };
  }

  function retanguloArredondado(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  // copia só um pedaço de uma camada pronta, ponto a ponto. Camada inteira em todo quadro é o que mais demora em aparelho simples
  function pedaco(c, L, z, x, y, w, h) {
    const s = L.escala || 1, X = Math.max(0, Math.floor(x * s)), Y = Math.max(0, Math.floor(y * s)), X2 = Math.min(z.width, Math.ceil((x + w) * s)), Y2 = Math.min(z.height, Math.ceil((y + h) * s));
    if (X2 <= X || Y2 <= Y) return;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(z, X, Y, X2 - X, Y2 - Y, X, Y, X2 - X, Y2 - Y); c.setTransform(s, 0, 0, s, 0, 0);
  }

  // Desenha um quadro em tempo t (segundos) no canvas final (escala s = cfg.width / W)
  function desenharQuadro(c, L, t, dur, vEl, modo, anim, corte) {
    const U = Banner.util, { W, H, a, k, y0, yT, P } = L;
    c.save();
    c.fillStyle = '#05070c';
    const parou = anim === 'continuo' || t > 1.5, pontos = L.fixo ? [] : L.particulas.map(pt => { const yy = ((pt.y - t * pt.v) % 1 + 1) % 1, op = (0.16 + 0.14 * Math.sin(t * 2 + pt.fase)) * (1 - Math.abs(yy - .5) * 1.4); return op <= 0.02 ? null : { x: (pt.x + Math.sin(t * .9 + pt.fase) * .012) * W, y: yy * H, r: pt.r, op }; }).filter(Boolean);

    // Gradientes cinematográficos (protegem leitura de título, selos, sinopse e marca)
    const claro = Math.min(P.alt, yT / H + .04), y1 = H * Math.max(0, claro - .26), sombrear = z => {
      let g = z.createLinearGradient(0, y1, 0, H);
      [[0, 0], [.32, .56], [.62, .78], [1, .84]].forEach(([pos, op]) => g.addColorStop(pos, `rgba(5,7,12,${op})`));
      z.fillStyle = g; z.fillRect(0, 0, W, H);
      g = z.createLinearGradient(0, 0, 0, H * .16);
      g.addColorStop(0, 'rgba(5,7,12,.48)'); g.addColorStop(1, 'rgba(5,7,12,0)');
      z.fillStyle = g; z.fillRect(0, 0, W, H * .16);
    }, sombra = () => guardada(L, 'sombra', sombrear);

    // o quadro inteiro, em qualquer medida de vídeo: deitado, bem largo, 4:3, quadrado ou em pé — sem zoom nem corte lateral em Cinema ou Tela cheia
    const cw = vEl ? vEl.videoWidth || vEl.displayWidth || 0 : 0, ch = vEl ? vEl.videoHeight || vEl.displayHeight || 0 : 0, vx = corte ? cw * corte.x : 0, vy = corte ? ch * corte.y : 0, vw = corte ? cw * corte.w : cw, vh = corte ? ch * corte.h : ch;
    const ehCinema = vw > 0 && vh > 0 && modo !== 'cheia';
    if (ehCinema) {
      // Fundo desfocado do filme + trailer nítido em moldura cinema na área nobre superior
      const padX = W * .045, topo = H * .045, maxW = W - padX * 2, maxH = Math.max(H * .2, yT - topo - H * .025);
      const esc = Math.min(maxW / vw, maxH / vh), dw = vw * esc, dh = vh * esc;
      const dx = (W - dw) / 2, dy = topo + (maxH - dh) * .52;
      const r = Math.round(W * .018); L.lugar = { dx, dy, dw, dh };
      // fundo, brilho da moldura e gradientes não mudam: desenhados uma vez só
      const base = guardada(L, 'base', z => {
        z.drawImage(L.camFundo, 0, 0, W, H);
        z.save(); z.shadowColor = U.cor(k, .55); z.shadowBlur = W * .06;
        z.fillStyle = '#000'; retanguloArredondado(z, dx, dy, dw, dh, r); z.fill(); z.restore();
        sombrear(z);
      });
      // o que vai por cima do trailer: os cantos arredondados (o próprio fundo, com o meio vazado), o friso e a sombra
      const vidro = guardada(L, 'vidro', z => {
        z.drawImage(base, 0, 0, W, H); z.globalCompositeOperation = 'destination-out'; z.fillStyle = '#000'; retanguloArredondado(z, dx, dy, dw, dh, r); z.fill(); z.globalCompositeOperation = 'source-over';
        z.save(); retanguloArredondado(z, dx, dy, dw, dh, r); z.clip(); z.strokeStyle = U.cor(k, .42); z.lineWidth = 2.5; retanguloArredondado(z, dx + 1, dy + 1, dw - 2, dh - 2, r); z.stroke(); sombrear(z); z.restore();
      });
      const filme = () => { c.imageSmoothingQuality = esc * (L.escala || 1) < .6 ? 'high' : 'medium'; c.drawImage(vEl, vx, vy, vw, vh, dx, dy, dw, dh); pedaco(c, L, vidro, dx, dy, dw, dh); };
      if (parou && !L.antigo && L._antes && L._antes.c === c) { soOQueMuda(c, L, t, { base, filme, pontos, dx, dy, dw, dh }); L._antes.pontos = pontos; c.restore(); return; }
      c.drawImage(base, 0, 0, W, H); filme();
      L._antes = parou ? { c, pontos } : null;
    } else if (vw > 0 && vh > 0) {
      // Tela cheia literal: vídeo ocupa 100% do espaço do banner de ponta a ponta, sem moldura e sem faixa morta,
      // com título e sinopse sobrepostos de forma legível na base sem esconder a cena principal
      const esc = Math.max(W / vw, H / vh), dw = vw * esc, dh = vh * esc;
      c.fillRect(0, 0, W, H); c.imageSmoothingQuality = 'medium'; L.lugar = { dx: (W - dw) / 2, dy: (H - dh) * .28, dw, dh };
      c.drawImage(vEl, vx, vy, vw, vh, (W - dw) / 2, (H - dh) * .28, dw, dh);
      pedaco(c, L, sombra(), 0, 0, W, H * .16);
      pedaco(c, L, sombra(), 0, Math.max(y1, H * .16), W, H);
    } else {
      c.drawImage(L.camFundo, 0, 0, W, H);
      pedaco(c, L, sombra(), 0, 0, W, H * .16); pedaco(c, L, sombra(), 0, Math.max(y1, H * .16), W, H);
    }

    // Efeito energia (borda + riscos) quando habilitado: só a beirada tem desenho
    if (L.camEfeito) {
      const z = guardada(L, 'efeito', x => x.drawImage(L.camEfeito, 0, 0, W, H)), b = Math.round(W * .14);
      c.save(); c.globalAlpha = L.fixo ? L.fixo.brilho : 0.72 + 0.22 * Math.sin(t * 2.4);
      pedaco(c, L, z, 0, 0, W, b); pedaco(c, L, z, 0, H - b, W, b); pedaco(c, L, z, 0, b, b, H - 2 * b); pedaco(c, L, z, W - b, b, b, H - 2 * b);
      c.restore();
    }

    // Partículas de luz discretas na cor do filme
    c.save();
    for (const q of pontos) { c.fillStyle = U.cor(k, q.op); c.beginPath(); c.arc(q.x, q.y, q.r, 0, Math.PI * 2); c.fill(); }
    c.restore();

    const direto = anim === 'continuo', impacto = anim === 'impacto';
    // Flash suave inicial no estilo Impacto
    if (impacto && t < 0.35) {
      c.save(); c.fillStyle = U.cor(k, (1 - t / 0.35) * 0.24); c.fillRect(0, 0, W, H); c.restore();
    }

    // depois da entrada (1,5 s), título, selos, sinopse e marca não mudam mais: uma camada só
    if (parou) pedaco(c, L, guardada(L, 'textos', z => letras(z, L, 9, true)), 0, y0 - a * 2.6, W, H); else letras(c, L, t, direto, impacto);
    c.restore();
  }

  // Depois da entrada só mudam o trailer, a beirada acesa e os pontos de luz; o resto da tela continua como está. A tela é dividida em quadradinhos, e só os que mudam são refeitos,
  // na mesma ordem de sempre: fundo, trailer, beirada, pontos e letras
  const LADO = 48;
  function cheios(L, nome, z) { // quais quadradinhos de uma camada têm desenho
    const g = L.guardadas, chave = nome + '-q'; if (g[chave]) return g[chave]; const nx = Math.ceil(z.width / LADO), ny = Math.ceil(z.height / LADO), q = new Uint8Array(nx * ny), p = z.getContext('2d').getImageData(0, 0, z.width, z.height).data;
    for (let y = 0; y < z.height; y++) for (let x = 0, o = y * z.width * 4 + 3, l = (y / LADO | 0) * nx; x < z.width; x++, o += 4) if (p[o]) q[l + (x / LADO | 0)] = 1;
    return g[chave] = q; }
  function soOQueMuda(c, L, t, { base, filme, pontos, dx, dy, dw, dh }) {
    const s = L.escala || 1, { W, H, a, k, y0 } = L, nx = Math.ceil(base.width / LADO), ny = Math.ceil(base.height / LADO), muda = new Uint8Array(nx * ny);
    const efeito = L.camEfeito ? guardada(L, 'efeito', x => x.drawImage(L.camEfeito, 0, 0, W, H)) : null, textos = guardada(L, 'textos', z => letras(z, L, 9, true)), qE = efeito && cheios(L, 'efeito', efeito), qT = cheios(L, 'textos', textos);
    const marca = (x, y, w, h, v) => { const X = Math.max(0, Math.floor(x * s / LADO)), Y = Math.max(0, Math.floor(y * s / LADO)), X2 = Math.min(nx - 1, Math.floor((x + w) * s / LADO)), Y2 = Math.min(ny - 1, Math.floor((y + h) * s / LADO)); for (let j = Y; j <= Y2; j++) for (let i = X; i <= X2; i++) muda[j * nx + i] = v; };
    if (qE) for (let i = 0; i < muda.length; i++) muda[i] = qE[i];
    for (const q of [...L._antes.pontos, ...pontos]) marca(q.x - q.r - 2, q.y - q.r - 2, q.r * 2 + 4, q.r * 2 + 4, 1);
    marca(dx - 1, dy - 1, dw + 2, dh + 2, 1);
    const dentro = (i, j) => i * LADO >= dx * s + 1 && j * LADO >= dy * s + 1 && (i + 1) * LADO <= (dx + dw) * s - 1 && (j + 1) * LADO <= (dy + dh) * s - 1;
    const copia = (z, serve) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (!muda[j * nx + i] || !serve(i, j)) continue; const a0 = i; while (i + 1 < nx && muda[j * nx + i + 1] && serve(i + 1, j)) i++; const x = a0 * LADO, y = j * LADO, w = Math.min(z.width, (i + 1) * LADO) - x, h = Math.min(z.height, y + LADO) - y; c.drawImage(z, x, y, w, h, x, y, w, h); } };
    const inteiro = f => { c.setTransform(1, 0, 0, 1, 0, 0); f(); c.setTransform(s, 0, 0, s, 0, 0); };
    inteiro(() => copia(base, (i, j) => !dentro(i, j))); filme();
    if (efeito) { c.globalAlpha = 0.72 + 0.22 * Math.sin(t * 2.4); inteiro(() => copia(efeito, (i, j) => qE[j * nx + i])); c.globalAlpha = 1; }
    for (const q of pontos) { c.fillStyle = Banner.util.cor(k, q.op); c.beginPath(); c.arc(q.x, q.y, q.r, 0, Math.PI * 2); c.fill(); }
    inteiro(() => copia(textos, (i, j) => qT[j * nx + i]));
  }

  // camada pronta, do tamanho do vídeo, feita uma vez e reaproveitada em todos os quadros
  function guardada(L, nome, f) {
    const g = L.guardadas || (L.guardadas = {}); if (L.memoria) nome += '-m';
    if (!g[nome]) { const s = L.escala || 1, z = novaTela(Math.round(L.W * s), Math.round(L.H * s)), x = z.getContext('2d', { willReadFrequently: !!L.memoria }); x.scale(z.width / L.W, z.height / L.H); f(x); g[nome] = z; }
    return g[nome];
  }

  // Barra, título, selos, sinopse e marca, com a entrada animada
  function letras(c, L, t, direto, impacto) {
    const { W, H, m, a, k, y0 } = L;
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
  }

  // Cache local + deduplicação para trailers MP4 autorizados (ex.: R2 próprio via servidor-filmes)
  const CAIXA_TR = 'quasar-trailers-v1', emBusca = new Map(), sem = it => { it._semTrailerAuto = true; it._trailerErro = false; return null; }, falhou = it => { it._trailerErro = true; return null; };
  async function buscarTrailerAutorizado(it, passe, status) {
    if (it.trailer && it.trailer.url) return it.trailer;
    if (it._semTrailerAuto || typeof Catalogo === 'undefined' || !Catalogo.ligado || !Catalogo.ligado()) return null;
    const u = Catalogo.trailerUrl && Catalogo.trailerUrl(it);
    if (!u) return null;
    const chave = it.id || u;
    if (emBusca.has(chave)) return emBusca.get(chave);
    const prom = (async () => {
      try {
        status && status('Identificando trailer...');
        const cacheKey = new Request(new URL(`guardado-trailer/${encodeURIComponent(chave)}.mp4`, location.href).href);
        let blob = null, ct = 'video/mp4';
        try {
          const c = await caches.open(CAIXA_TR), hit = await c.match(cacheKey);
          if (hit && hit.ok) { blob = await hit.blob(); ct = hit.headers.get('content-type') || 'video/mp4'; }
        } catch (e) {}
        if (!blob) {
          status && status('Obtendo vídeo...');
          const h = passe ? { Authorization: 'Bearer ' + passe } : {};
          let r = null;
          for (let tent = 0; tent < 2; tent++) {
            try { r = await fetch(u, { headers: h }); if (r.status < 500) break; } catch (e) {}
            if (tent === 0) await espera(800);
          }
          if (r && r.status === 404) return sem(it); // o servidor disse que não tem. Qualquer outra falha não quer dizer isso
          if (!r || !r.ok) return falhou(it);
          ct = r.headers.get('content-type') || 'video/mp4';
          if (!ct.startsWith('video/')) return falhou(it);
          blob = await r.blob();
          if (!blob || blob.size < 20000) return falhou(it);
          try { const c = await caches.open(CAIXA_TR); await c.put(cacheKey, new Response(blob, { headers: { 'Content-Type': ct } })); } catch (e) {}
        }
        status && status('Processando vídeo...');
        const file = new File([blob], `${chave}.mp4`, { type: ct });
        const info = await lerTrailer(file);
        const prev = it.trailer || {};
        const dur0 = prev.dur != null ? Number(prev.dur) : 0;
        it.trailer = { ...info, auto: true, fonte: 'Acervo', ini: 0, dur: dur0, modo: prev.modo || 'cinema', anim: prev.anim || 'suave', som: prev.som !== false };
        return it.trailer;
      } catch (e) {
        console.warn('trailer autorizado', e && e.message);
        return falhou(it);
      } finally {
        emBusca.delete(chave);
      }
    })();
    emBusca.set(chave, prom);
    return prom;
  }

  // O jeito mais rápido: o começo (a entrada das letras, 2 s) é desenhado aqui, e o resto é montado e comprimido por ajudantes, sem passar pela placa de vídeo (rapido.js).
  // Devolve null quando o aparelho não serve ou algo falha: o vídeo segue pelo caminho de sempre
  let semRapido = '';
  async function porAjudantes({ L, cfg, tr, leitor, ini, dur, fps, total, modo, anim, corte, parou, aviso, limite }) {
    const chave = Math.round(fps * 2); if (semRapido || self.SEM_RAPIDO || typeof Rapido === 'undefined' || !self.WebAssembly || !leitor || total < chave * 2 || cfg.width % 2 || cfg.height % 2) return null;
    const w = cfg.width, h = cfg.height, esc = w / L.W, t0 = performance.now(), ajudantes = []; let comeco = null, parar = false, feitos = 0;
    try {
      const q0 = await leitor.quadro(ini), cs = q0.colorSpace || {}, velha = cs.matrix === 'smpte170m' || cs.matrix === 'bt470bg'; if (cs.fullRange || (cs.matrix && !velha && cs.matrix !== 'bt709')) throw new Error('cor do trailer');
      const e = await Rapido.ligar(), z = novaTela(w, h), c = z.getContext('2d', { alpha: false, willReadFrequently: true });
      Object.assign(L, { memoria: true, escala: esc, guardadas: null, antigo: false, _antes: null });
      const pinta = (img, t) => { c.save(); c.setTransform(esc, 0, 0, esc, 0, 0); desenharQuadro(c, L, t, dur, img, modo, anim, corte); c.restore(); return c.getImageData(0, 0, w, h).data; };
      const cw = q0.displayWidth, ch = q0.displayHeight, tela = (b, img) => { L.fixo = { brilho: b }; L._antes = null; return pinta(img, 9); }; pinta(q0, 9); const k = L.lugar, lugarT = { cw, ch, dx: k.dx * esc, dy: k.dy * esc, dw: k.dw * esc, dh: k.dh * esc, vx: corte ? cw * corte.x : 0, vy: corte ? ch * corte.y : 0, vw: corte ? cw * corte.w : cw, vh: corte ? ch * corte.h : ch };
      const partes = Rapido.preparar(e, { w, h, pinta: tela, lugarT, velha, temBrilho: !!L.camEfeito }); L.fixo = null; L._antes = null;
      const tx = guardada(L, 'textos', x => letras(x, L, 9, true)), textos = tx.getContext('2d').getImageData(0, 0, w, h).data, hx = L.k.replace('#', ''), cor = [0, 2, 4].map(i => parseInt(hx.slice(i, i + 2), 16));
      const P = { ...partes, textos, cor: cor.some(isNaN) ? [255, 255, 255] : cor, particulas: L.particulas, W: L.W, H: L.H, escala: esc, cfg, file: tr.file, ini, dur, fps, total, chave, finge: self.FINGE || '' };
      // com o compressor do aparelho, um ajudante basta; com o do navegador, que usa o processador, vários trechos ao mesmo tempo
      const nucleos = navigator.hardwareConcurrency || 4, placa = cfg.hardwareAcceleration === 'prefer-hardware', quantos = placa ? 1 : Math.max(1, Math.min(4, nucleos - 1)), resto = total - chave, bloco = placa ? resto : Math.max(chave, Math.ceil(resto / quantos / 3 / chave) * chave), trechos = []; for (let a = chave; a < total; a += bloco) trechos.push([a, Math.min(total, a + bloco)]);
      if (trechos.length > 1 && trechos.at(-1)[1] - trechos.at(-1)[0] < 8) { const u = trechos.pop(); trechos.at(-1)[1] = u[1]; }
      const prontos = [], fila = trechos.slice(), andou = n => { feitos += n; aviso(0.08 + 0.9 * Math.min(1, feitos / total)); }, medidas = []; let tResto = performance.now(), tarde = null;
      const turma = Promise.all(Array.from({ length: Math.min(quantos, trechos.length) }, () => new Promise((ok, no) => { const a = new Worker('rapido-ajudante.js' + SELO); ajudantes.push(a); let vigia = 0; const vivo = () => { clearTimeout(vigia); vigia = setTimeout(() => no(new Error('ajudante parado')), 20000); }, proximo = () => { const p = fila.shift(); if (!p) { clearTimeout(vigia); a.postMessage({ fim: 1 }); return ok(); } a.postMessage({ de: p[0], ate: p[1] }); };
        vivo(); a.onerror = x => no(new Error('ajudante ' + (x.message || ''))); a.onmessage = ({ data: d }) => { vivo(); if (d.erro) return no(new Error(d.erro)); if (d.pronto) return proximo(); if (d.andou) { andou(d.andou); if (parou() || parar) no(new Error('parou')); const ja = performance.now() - tResto; if (limite && !tarde && feitos >= 96 && ja > 3000 && ja / feitos * total > limite * 1000) { tarde = true; no(Object.assign(new Error('devagar'), { devagar: true })); } return; } prontos.push(d); medidas.push(d.m); proximo(); }; a.postMessage({ partes: P }); })));
      turma.catch(() => { parar = true; });
      // a entrada, com o mesmo desenho de sempre
      e.soltar(); const yuv = Rapido.paraYuv(e, w, h), entrada = async () => { const E = comeco = Rapido.compressor(cfg); L._antes = null; for (let i = 0; i < chave; i++) { if (parar || parou()) throw new Error('parou'); const t = i / fps, q = await leitor.quadro(ini + t), f = Rapido.comoQuadro(yuv(pinta(q, t)), w, h, i, fps, velha); E.enc.encode(f, { keyFrame: i === 0 }); f.close(); await E.vaga(); andou(1); if (i % 3 === 2) await respiro(); } await E.fim(); E.fechar(); return E; };
      let cabeca = null; try { cabeca = await entrada(); } catch (x) { if (parar || parou()) { await turma; throw x; } comeco && comeco.fechar(); await turma; leitor = await AbrirMp4.abrir(tr.file, ini); cabeca = await entrada(); }
      await turma; if (parou()) return null; prontos.sort((a, b) => a.de - b.de); const quadros = cabeca.quadros.concat(...prontos.map(p => p.quadros)), igual = (a, b) => !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]); if (quadros.length !== total || prontos.some(p => !igual(p.avcC, cabeca.avcC))) throw new Error('trechos não combinam');
      const soma = n => +(medidas.reduce((a, m) => a + m[n], 0) / resto).toFixed(1); return { quadros, avcC: cabeca.avcC, cor: cabeca.cor || Rapido.CORES(velha), vel: { via: 'rapido', ajudantes: Math.min(quantos, trechos.length), ler: soma('ler'), montar: soma('montar'), comprimir: soma('comprimir'), ms: Math.round(performance.now() - t0) } };
    } catch (x) { if (parou()) return null; if (x.devagar) return { devagar: true }; console.warn('vídeo rápido', x && x.message); semRapido = String(x && x.message || x).slice(0, 60); return null; }
    finally { parar = true; L.fixo = null; ajudantes.forEach(a => a.terminate()); if (comeco) comeco.fechar(); }
  }

  // Gera o vídeo MP4 completo do filme/série
  async function fazer(it, formato, { aviso = () => 0, status = () => 0, parou = () => false, largura = 1080, comprimirSom = null, passe = '' } = {}) {
    const t0 = performance.now();
    if (!self.VideoEncoder || !self.VideoFrame || typeof Mp4 === 'undefined') return { semSuporte: true };
    if (it.completar && !it._cheio) await Promise.race([it.completar(), espera(2500)]);
    if (parou()) return null;

    aviso(0.02);
    if (!(it.trailer && it.trailer.url) && !it._semTrailerAuto) {
      await buscarTrailerAutorizado(it, passe, status);
      if (parou()) return null;
    }
    const baixar = Math.round(performance.now() - t0);

    // sem trailer não há vídeo: a tela oferece Pedir trailer
    if (!(it.trailer && it.trailer.url)) return it._trailerErro ? { erro: true } : (sem(it), { semTrailer: true });
    status('Preparando banner com trailer...');

    aviso(0.05);
    // as letras do banner precisam estar abertas nesta página antes de medir o texto; sem isso o primeiro vídeo saía com outra letra na sinopse
    if (document.fonts && document.fonts.load) await Promise.race([Promise.all(['italic 900 40px "Barlow Condensed"', 'italic 800 40px "Barlow Condensed"', '700 40px "Barlow Condensed"', '900 40px "Saira Extra Condensed"', '400 40px Anton', '700 40px Archivo'].map(x => document.fonts.load(x, 'Aã9').catch(() => 0))), espera(6000)]);
    const p = pedido(it, { formato });
    const d = await montar(p);
    d.cliente = visao(p);
    if (parou()) return null;

    const tr = it.trailer;
    status('Montando vídeo com trailer...');
    const durReq = Number(tr.dur) || 0;
    const dur = Math.max(4, Math.min(180, durReq > 0 ? Math.min(durReq, tr.duracao) : tr.duracao));
    const ini = durReq > 0 ? lim(Number(tr.ini) || 0, 0, Math.max(0, tr.duracao - dur)) : 0;
    const modo = (tr && tr.modo) || 'cinema';
    const anim = (tr && tr.anim) || 'suave';
    const querSom = !!(tr && tr.url && tr.som !== false && comprimirSom);

    let vEl = null, leitor = null;
    if (tr && tr.file && typeof AbrirMp4 !== 'undefined') leitor = await AbrirMp4.abrir(tr.file, ini);
    if (tr && tr.url && !leitor) {
      try { vEl = await abrirVideo(tr.url); } catch (e) { console.warn('trailer', e && e.message); vEl = null; }
    }
    const corte = tr && tr.url ? await semFaixas(tr) : null;
    const limparVideo = () => { if (leitor) { leitor.fechar(); leitor = null; } if (!vEl) return; try { vEl.pause(); vEl.removeAttribute('src'); vEl.load(); } catch (e) {} vEl = null; };
    if (parou()) { limparVideo(); return null; }

    try {
      const L = prepararLayout(d, formato);
      // o vídeo sai no mesmo passo do trailer (24 quadros por segundo no cinema): menos quadros para fazer e nenhum repetido
      const passo = leitor ? leitor.taxa : 0, fps = passo >= 20 && passo <= 30.5 ? Math.round(passo * 1000) / 1000 : passo > 40 && passo <= 61 ? Math.round(passo * 500) / 1000 : FPS;
      const total = Math.round(dur * fps);

      // Áudio do trailer em paralelo com o setup (se habilitado)
      let somProm = null;
      if (querSom && tr.file) {
        // trailer inteiro: o som vai como está no arquivo. Trecho, ou som de outro tipo: abre, ajusta e comprime
        const pronto = !durReq && typeof AbrirMp4 !== 'undefined' && AbrirMp4.somPronto ? AbrirMp4.somPronto(tr.file) : Promise.resolve(null);
        somProm = pronto.then(ja => ja || extrairAudio(tr.file, ini, dur).then(pcm => pcm ? comprimirSom(pcm) : null)).catch(() => null);
      }

      aviso(0.06);
      let falha = null, usado = false;
      // se o jeito rápido falhar neste aparelho, tenta menor e, por último, o caminho antigo inteiro: <video>, tela toda e o compressor que o navegador escolher
      for (const [l, antigo] of largura > 800 && !(simples && tr && tr.url) ? [[1080], [720], [720, true]] : [[720], [720, true]]) {
        const cfg = await aceita(...medidas(formato, l), dur, fps, !antigo);
        if (!cfg) continue;
        if (parou()) return null;

        // primeiro o jeito mais rápido; sem ele, quadro a quadro como sempre
        if (!antigo && tr.file) { if (usado && !leitor) leitor = await AbrirMp4.abrir(tr.file, ini); const r = await porAjudantes({ L, cfg, tr, leitor, ini, dur, fps, total, modo, anim, corte, parou, aviso, limite: l === 1080 && largura > 800 ? PACIENCIA : 0 }); usado = usado || !!leitor; if (parou()) return null; if (r && r.devagar) { simples = true; continue; }
          if (r) { const som = somProm ? await somProm : null, base = { w: cfg.width, h: cfg.height, fps, quadros: r.quadros, avcC: r.avcC, cor: r.cor }; anotar({ ...r.vel, quadros: total, fps, larg: cfg.width, hw: cfg.hardwareAcceleration, baixar, total: Math.round(performance.now() - t0) }); return { blob: Mp4.montar({ ...base, som }), mudo: som ? Mp4.montar(base) : null, som: !!som, w: cfg.width, h: cfg.height, ms: Math.round(performance.now() - t0), falta: d.falta }; } }
        const telas = [false, true].map(m => { const z = novaTela(cfg.width, cfg.height); return { z, c: z.getContext('2d', { alpha: false, willReadFrequently: m }) }; }); let [{ z: cv, c: ctx }] = telas;
        const usar = m => { L.memoria = m; L._antes = null; ({ z: cv, c: ctx } = telas[+m]); }; usar(via === 'memoria' && !antigo);
        const esc = cfg.width / L.W;
        L.escala = esc; L.guardadas = null; L._antes = null;
        if (antigo && tr && tr.url) { if (leitor) { leitor.fechar(); leitor = null; } if (!vEl) vEl = await abrirVideo(tr.url).catch(() => null); }
        else if (usado && tr && tr.file && !vEl) { if (leitor) leitor.fechar(); leitor = await AbrirMp4.abrir(tr.file, ini); if (!leitor) vEl = await abrirVideo(tr.url).catch(() => null); }
        usado = true; L.antigo = !!antigo;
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
          const passoChave = Math.round(fps * 2), cheia = () => new Promise(r => { enc.addEventListener('dequeue', r, { once: true }); setTimeout(r, 40); });
          let inicio = 0, ritmo = 0, vez = performance.now(); const M = { ler: 0, desenhar: 0, quadro: 0, esperar: 0 }, agora = () => performance.now();
          for (let i = 0; i < total; i++) {
            if (erro) throw erro;
            if (parou()) return null;
            const t = i === total - 1 ? dur : i / fps;
            let img = null, m0 = agora();
            if (leitor) { try { img = await leitor.quadro(ini + t); } catch (e) { console.warn('trailer', e && e.message); leitor.fechar(); leitor = null; vEl = await abrirVideo(tr.url).catch(() => null); } }
            if (!img && vEl) { await irPara(vEl, Math.min(Math.max(0, (vEl.duration || dur) - 0.04), ini + t)); img = parado(vEl); }
            if (!img || !(img.videoWidth || img.displayWidth)) throw new Error('o trailer não abriu');
            if (parou()) return null;
            { M.ler += agora() - m0; m0 = agora(); }
            ctx.save();
            ctx.setTransform(esc, 0, 0, esc, 0, 0);
            desenharQuadro(ctx, L, t, dur, img, modo, anim, corte);
            ctx.restore();
            { M.desenhar += agora() - m0; m0 = agora(); }
            const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
            enc.encode(f, { keyFrame: i % passoChave === 0 });
            f.close();
            { M.quadro += agora() - m0; m0 = agora(); }
            for (let desde = agora(), antes = enc.encodeQueueSize; enc.encodeQueueSize > 5 && !erro;) { await cheia(); if (enc.encodeQueueSize !== antes) { antes = enc.encodeQueueSize; desde = agora(); } else if (agora() - desde > 15000) throw new Error('compressor parado'); }
            M.esperar += agora() - m0;
            if (agora() - vez > 60) { aviso(0.08 + 0.9 * (i / total)); await respiro(); vez = agora(); }
            // depois da entrada: 20 quadros cronometrados de um jeito, 20 do outro, e fica o melhor. Com o ritmo na mão, decide também a medida do vídeo
            if (antigo) { /* sem medir nada */ } else if (!via && total > 160) { if (i === 44) inicio = agora(); else if (i === 64) { ritmo = (agora() - inicio) / 20; usar(true); } else if (i === 72) inicio = agora(); else if (i === 92) { const m = (agora() - inicio) / 20; via = m < ritmo ? 'memoria' : 'placa'; usar(m < ritmo); ritmo = Math.min(m, ritmo); } }
            else if (via && i === 44) inicio = agora(); else if (via && i === 92 && !ritmo) ritmo = (agora() - inicio) / 48;
            if (i === 92 && l === 1080 && largura > 800 && tr && tr.url && ritmo * total > PACIENCIA * 1000) { simples = true; break; }
          }
          if (simples && l === 1080) continue;
          await Promise.race([enc.flush(), espera(30000).then(() => { throw new Error('compressor parado'); })]);
          if (erro) throw erro;
          if (!avcC || !quadros.length) throw new Error('sem dados');
          const som = somProm ? await somProm : null;
          anotar({ via: via || 'sempre', motivo: semRapido, ler: +(M.ler / total).toFixed(1), montar: +(M.desenhar / total).toFixed(1), comprimir: +((M.quadro + M.esperar) / total).toFixed(1), quadros: total, fps, larg: cfg.width, hw: cfg.hardwareAcceleration, baixar, total: Math.round(performance.now() - t0) });
          const base = { w: cfg.width, h: cfg.height, fps, quadros, avcC, cor };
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

  return { fazer, lerTrailer, FPS };
})();
