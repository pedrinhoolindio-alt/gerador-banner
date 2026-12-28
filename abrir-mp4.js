// Lê os quadros de um MP4 em ordem, direto do decodificador do aparelho. É bem mais rápido do que pular quadro a quadro no <video>,
// e nenhum quadro fica repetido. Só H.264 em MP4 comum: para qualquer outro arquivo, abrir() devolve null e o vídeo segue pelo <video>.
const AbrirMp4 = (() => {
  const JANELA = 2 << 20, dorme = ms => new Promise(r => setTimeout(r, ms));
  const nome = (v, p) => String.fromCharCode(v.getUint8(p + 4), v.getUint8(p + 5), v.getUint8(p + 6), v.getUint8(p + 7));
  // percorre as caixas de um pedaço do arquivo: [tipo, começo do conteúdo, fim]
  function caixas(v, a, b) { const o = []; while (a + 8 <= b) { let t = v.getUint32(a), c = 8; if (t === 1) { t = Number(v.getBigUint64(a + 8)); c = 16; } else if (t === 0) t = b - a; if (t < c || a + t > b) break; o.push([nome(v, a), a + c, a + t]); a += t; } return o; }
  const uma = (v, pai, t) => caixas(v, pai[1], pai[2]).find(c => c[0] === t), fundo = (v, pai, ...ts) => ts.reduce((p, t) => p && uma(v, p, t), pai);
  async function acharMoov(f) { let a = 0; while (a + 16 <= f.size) { const v = new DataView(await f.slice(a, a + 16).arrayBuffer()), t = nome(v, 0); let n = v.getUint32(0); if (n === 1) n = Number(v.getBigUint64(8)); else if (n === 0) n = f.size - a; if (n < 8) return null; if (t === 'moov') return n > 40e6 ? null : new DataView(await f.slice(a, a + n).arrayBuffer()); if (t === 'moof') return null; a += n; } return null; }
  function trilha(v) { const moov = caixas(v, 0, v.byteLength)[0]; if (uma(v, moov, 'mvex')) return null;
    for (const tk of caixas(v, moov[1], moov[2]).filter(c => c[0] === 'trak')) { const md = uma(v, tk, 'mdia'), h = md && uma(v, md, 'hdlr'); if (!h || nome(v, h[1] + 4) !== 'vide') continue;
      const mh = uma(v, md, 'mdhd'), escala = v.getUint8(mh[1]) ? v.getUint32(mh[1] + 20) : v.getUint32(mh[1] + 12), st = fundo(v, md, 'minf', 'stbl'), sd = uma(v, st, 'stsd'), e = caixas(v, sd[1] + 8, sd[2])[0]; if (!e || !/^avc[13]$/.test(e[0])) return null;
      const w = v.getUint16(e[1] + 24), alt = v.getUint16(e[1] + 26), av = caixas(v, e[1] + 78, e[2]).find(c => c[0] === 'avcC'); if (!av) return null; const desc = new Uint8Array(v.buffer.slice(v.byteOffset + av[1], v.byteOffset + av[2])), hx = n => n.toString(16).padStart(2, '0'), codec = 'avc1.' + hx(desc[1]) + hx(desc[2]) + hx(desc[3]);
      // vídeo gravado de lado: deixa para o <video>, que já sabe virar
      const th = uma(v, tk, 'tkhd'), m = th[1] + (v.getUint8(th[1]) ? 52 : 40); if (v.getInt32(m) !== 0x10000 || v.getInt32(m + 16) !== 0x10000) return null;
      // ponto que não é quadrado: o <video> mostra na medida certa
      { const lw = v.getUint32(m + 36), lh = v.getUint32(m + 40); if (lw && lh && Math.abs(lw / lh / (w / alt) - 1) > .01) return null; }
      let zero = 0; const el = fundo(v, tk, 'edts', 'elst'); if (el) { const v1 = v.getUint8(el[1]), n = v.getUint32(el[1] + 4); let p = el[1] + 8, reais = 0; for (let i = 0; i < n; i++, p += v1 ? 20 : 12) { const mt = v1 ? Number(v.getBigInt64(p + 8)) : v.getInt32(p + 4); if (mt >= 0) { if (!reais++) zero = mt; } else return null; } if (reais > 1) return null; }
      const t = k => uma(v, st, k), u = p => v.getUint32(p), sz = t('stsz'), fixo = u(sz[1] + 4), n = u(sz[1] + 8), S = Array.from({ length: n }, (_, i) => ({ n: fixo || u(sz[1] + 12 + i * 4), chave: false, a: 0, t: 0 }));
      { const c = t('stts'); let i = 0, tempo = 0; for (let k = 0, q = u(c[1] + 4); k < q; k++) { const x = u(c[1] + 8 + k * 8), d = u(c[1] + 12 + k * 8); for (let j = 0; j < x && i < n; j++) { S[i++].t = tempo; tempo += d; } } }
      { const c = t('ctts'); if (c) { let i = 0; for (let k = 0, q = u(c[1] + 4); k < q; k++) { const x = u(c[1] + 8 + k * 8), d = v.getInt32(c[1] + 12 + k * 8); for (let j = 0; j < x && i < n; j++) S[i++].t += d; } } }
      { const c = t('stss'); if (c) for (let k = 0, q = u(c[1] + 4); k < q; k++) { const s = S[u(c[1] + 8 + k * 4) - 1]; if (s) s.chave = true; } else S.forEach(s => s.chave = true); }
      { const c = t('stsc'), o = t('stco') || t('co64'), g = o[0] === 'co64', nc = u(o[1] + 4), r = u(c[1] + 4); let i = 0; for (let k = 0; k < r; k++) { const de = u(c[1] + 8 + k * 12), por = u(c[1] + 12 + k * 12), ate = k + 1 < r ? u(c[1] + 8 + (k + 1) * 12) : nc + 1; for (let b = de; b < ate; b++) { let p = g ? Number(v.getBigUint64(o[1] + 8 + (b - 1) * 8)) : u(o[1] + 8 + (b - 1) * 4); for (let j = 0; j < por && i < n; j++) { S[i].a = p; p += S[i++].n; } } } if (i < n) return null; }
      S.forEach(s => { s.us = Math.round((s.t - zero) * 1e6 / escala); }); return { S, w, h: alt, cfg: { codec, codedWidth: w, codedHeight: alt, description: desc } }; }
    return null; }

  // quadro(t): a imagem que está na tela no segundo t. Os tempos pedidos só andam para a frente
  async function abrir(f, inicio = 0) { try {
    if (!self.VideoDecoder || !self.EncodedVideoChunk) return null; const v = await acharMoov(f), T = v && trilha(v); if (!T || !T.S.length || !(await VideoDecoder.isConfigSupported(T.cfg)).supported) return null;
    const { S } = T; let i = 0, atual = null, falha = null, fim = false, acorda = null, bloco = null, blocoA = 0; const fila = []; { const us = inicio * 1e6; S.forEach((s, k) => { if (s.chave && s.us <= us) i = k; }); }
    const avisa = () => { const f = acorda; acorda = null; f && f(); }, dec = new VideoDecoder({ output: q => { fila.push(q); avisa(); }, error: e => { falha = e; avisa(); } }); dec.configure(T.cfg);
    const ler = async s => { if (!bloco || s.a < blocoA || s.a + s.n > blocoA + bloco.byteLength) { blocoA = s.a; bloco = await f.slice(s.a, s.a + Math.max(JANELA, s.n)).arrayBuffer(); } return new Uint8Array(bloco, s.a - blocoA, s.n); };
    const fechar = () => { atual && atual.close(); fila.splice(0).forEach(q => q.close()); atual = null; if (dec.state !== 'closed') dec.close(); };
    async function quadro(t) { const us = t * 1e6 + 500; let parado = performance.now(), antes = i; for (;;) { if (falha) throw falha; while (fila.length && (fila[0].timestamp <= us || !atual)) { atual && atual.close(); atual = fila.shift(); if (atual.timestamp > us) return atual; }
        if (fila.length || fim) return atual; if (i < S.length && dec.decodeQueueSize < 4) { const s = S[i], d = await ler(s); dec.decode(new EncodedVideoChunk({ type: s.chave ? 'key' : 'delta', timestamp: s.us, data: d })); i++; if (i === S.length) dec.flush().then(() => { fim = true; avisa(); }, e => { falha = falha || e; avisa(); }); continue; }
        await Promise.race([new Promise(r => { acorda = r; }), dorme(12)]); if (i !== antes) { antes = i; parado = performance.now(); } else if (performance.now() - parado > 6000) throw new Error('decodificador parado'); } }
    await quadro(inicio); return { quadro, fechar, w: T.w, h: T.h }; } catch (e) { console.warn('abrir mp4', e && e.message); return null; } }
  // o que há dentro de um MP4 ou MOV, pelo próprio arquivo: tipo da imagem, do som e medidas. Serve para recusar no envio o que não abre em todo celular
  async function tipos(f) { try { const v = await acharMoov(f); if (!v) return null; const moov = caixas(v, 0, v.byteLength)[0], o = { imagem: '', som: '', w: 0, h: 0, perfil: 0 };
    for (const tk of caixas(v, moov[1], moov[2]).filter(c => c[0] === 'trak')) { const md = uma(v, tk, 'mdia'), h = md && uma(v, md, 'hdlr'), sd = md && fundo(v, md, 'minf', 'stbl', 'stsd'), e = sd && caixas(v, sd[1] + 8, sd[2])[0]; if (!h || !e) continue; const t = nome(v, h[1] + 4);
      if (t === 'vide' && !o.imagem) { o.imagem = e[0]; o.w = v.getUint16(e[1] + 24); o.h = v.getUint16(e[1] + 26); const av = caixas(v, e[1] + 78, e[2]).find(c => c[0] === 'avcC'); if (av) o.perfil = v.getUint8(av[1] + 1); } else if (t === 'soun' && !o.som) o.som = e[0]; }
    return o; } catch (e) { return null; } }
  return { abrir, tipos }; })();
if (typeof window !== 'undefined') window.AbrirMp4 = AbrirMp4;
