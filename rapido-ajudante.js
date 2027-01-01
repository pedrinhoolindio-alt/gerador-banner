// Ajudante do vídeo rápido: abre um trecho do trailer, monta os quadros e comprime. Com vários ajudantes, cada um faz um trecho
importScripts(...['abrir-mp4.js', 'rapido-wasm.js', 'rapido.js'].map(f => f + location.search));
let P = null, M = null, E = null;
onmessage = async ({ data: d }) => { try {
  if (d.partes) { P = d.partes; M = await Rapido.montador(P); E = Rapido.compressor(P.cfg); postMessage({ pronto: true }); return; }
  if (d.fim) { E && E.fechar(); close(); return; }
  const { de, ate } = d, { fps, ini, w, h, total, dur, chave } = P, agora = () => performance.now(), m = { ler: 0, montar: 0, comprimir: 0 }; let leitor = await AbrirMp4.abrir(P.file, ini + de / fps, { memoria: true }); if (!leitor) throw new Error('trailer não abriu');
  // dois ou três quadros do trailer a caminho da memória enquanto o anterior é montado
  const LUGARES = leitor.soft ? 2 : 3, indo = []; let prox = de, falha = null; const pedir = async () => { const i = prox++, t = i === total - 1 ? dur : i / fps, q = await leitor.quadro(ini + t), c = q.clone(); const p = M.trazer(c, i % LUGARES).finally(() => c.close()); p.catch(x => { falha = x; }); indo.push({ i, t, p }); };
  try { for (let i = de; i < ate; i++) { let a = agora(); while (prox < ate && indo.length < LUGARES) await pedir(); const o = indo[0], k = await o.p; if (falha) throw falha; let b = agora(); m.ler += b - a; const f = Rapido.comoQuadro(M.quadro(k, o.t), w, h, i, fps, P.velha); indo.shift(); a = agora(); m.montar += a - b; E.enc.encode(f, { keyFrame: (i - de) % chave === 0 }); f.close(); await E.vaga(); m.comprimir += agora() - a; if (i % 6 === 5) postMessage({ andou: 6 }); }
    const a = agora(); await E.fim(); m.comprimir += agora() - a; } finally { leitor.fechar(); }
  const quadros = E.quadros.splice(0); postMessage({ de, ate, quadros, avcC: E.avcC, cor: E.cor, m }, quadros.map(q => q.dados.buffer));
} catch (e) { postMessage({ erro: String(e && e.message || e) }); } };
