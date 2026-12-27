// Micro-serviço de trailers para o Quasar Studio (Render / Docker).
// Recebe ?yt=<11-chars>&dur=<0|10|15|30> (dur=0 baixa o trailer completo), baixa via yt-dlp + ffmpeg em MP4 720p H.264/AAC,
// guarda em cache local (/tmp/trailers) e entrega pronto para o Worker quasar-filmes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PORT = parseInt(process.env.PORT || '10000', 10);
const API_KEY = (process.env.TRAILER_API_KEY || '').trim();
const CACHE_DIR = '/tmp/trailers';
const COOKIES_PATH = '/tmp/yt-cookies.txt';
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const MAX_FILES = 40;

fs.mkdirSync(CACHE_DIR, { recursive: true });
if (process.env.YOUTUBE_COOKIES_B64) {
  try {
    fs.writeFileSync(COOKIES_PATH, Buffer.from(process.env.YOUTUBE_COOKIES_B64, 'base64'));
  } catch (e) { console.warn('cookies', e.message); }
}

const emAndamento = new Map();

function rodar(cmd, args, timeoutMs = 90000) {
  return new Promise((ok, no) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) {} no(new Error('timeout ' + cmd)); }, timeoutMs);
    p.stderr.on('data', d => { if (err.length < 2000) err += d.toString(); });
    p.on('error', e => { clearTimeout(t); no(e); });
    p.on('close', code => { clearTimeout(t); code === 0 ? ok() : no(new Error(`${cmd} falhou (${code}): ${err.slice(-300)}`)); });
  });
}

function limparCache() {
  try {
    const files = fs.readdirSync(CACHE_DIR)
      .filter(f => f.endsWith('.mp4'))
      .map(f => { const p = path.join(CACHE_DIR, f); return { p, m: fs.statSync(p).mtimeMs }; })
      .sort((a, b) => a.m - b.m);
    while (files.length > MAX_FILES) {
      const f = files.shift();
      try { fs.unlinkSync(f.p); } catch (e) {}
    }
  } catch (e) {}
}

async function prepararTrailer(yt, q, dur) {
  const qLimpo = String(q || '').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
  const idCache = yt || ('q_' + Buffer.from(qLimpo.toLowerCase()).toString('base64url').slice(0, 32));
  const chave = `${idCache}_${dur}`;
  const destino = path.join(CACHE_DIR, `${chave}.mp4`);
  if (fs.existsSync(destino) && fs.statSync(destino).size > 20000) {
    const now = new Date();
    try { fs.utimesSync(destino, now, now); } catch (e) {}
    return destino;
  }
  if (emAndamento.has(chave)) return emAndamento.get(chave);

  const prom = (async () => {
    const bruto = path.join(CACHE_DIR, `${chave}.raw.mp4`);
    const tmp = path.join(CACHE_DIR, `${chave}.tmp.mp4`);
    try {
      const ytArgs = [
        '--no-playlist', '--no-warnings', '--quiet',
        '--max-filesize', '65M',
        '-f', 'best[ext=mp4][height<=720][vcodec^=avc]/bestvideo[height<=720][vcodec^=avc]+bestaudio[ext=m4a]/best[height<=720][ext=mp4]/best[height<=720]',
        '--merge-output-format', 'mp4',
        '-o', bruto
      ];
      if (fs.existsSync(COOKIES_PATH)) ytArgs.push('--cookies', COOKIES_PATH);
      ytArgs.push(yt ? `https://www.youtube.com/watch?v=${yt}` : `ytsearch1:${qLimpo} trailer oficial dublado`);
      await rodar('yt-dlp', ytArgs, 90000);

      // Garante H.264 + AAC + faststart (e recorta se dur > 0)
      const ffArgs = ['-y', '-i', bruto];
      if (dur > 0) ffArgs.push('-ss', '2', '-t', String(dur));
      else ffArgs.push('-t', '180'); // teto de segurança de 3 minutos para trailer completo
      ffArgs.push(
        '-vf', 'scale=-2:min(720\\,ih)',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-ar', '48000',
        '-movflags', '+faststart',
        tmp
      );
      await rodar('ffmpeg', ffArgs, 90000);
      fs.renameSync(tmp, destino);
      limparCache();
      return destino;
    } finally {
      try { if (fs.existsSync(bruto)) fs.unlinkSync(bruto); } catch (e) {}
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (e) {}
      emAndamento.delete(chave);
    }
  })();

  emAndamento.set(chave, prom);
  return prom;
}

const ORIGENS_PERMITIDAS = new Set([
  'https://pedrinhoolindio-alt.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);

const server = http.createServer(async (req, res) => {
  const origem = req.headers.origin || '';
  if (ORIGENS_PERMITIDAS.has(origem)) {
    res.setHeader('Access-Control-Allow-Origin', origem);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length');
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  if (req.method === 'GET' && url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  if (req.method !== 'GET' || url.pathname !== '/clip') {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ erro: 'rota' }));
    return;
  }
  if (API_KEY && req.headers.authorization !== `Bearer ${API_KEY}`) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ erro: 'nao_autorizado' }));
    return;
  }
  const yt = (url.searchParams.get('yt') || '').trim();
  const q = (url.searchParams.get('q') || '').trim().slice(0, 100);
  const durRaw = parseInt(url.searchParams.get('dur') || '0', 10);
  const dur = isFinite(durRaw) && durRaw > 0 ? Math.min(180, durRaw) : 0; // 0 = trailer completo
  if (!YT_ID.test(yt) && q.length < 2) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ erro: 'yt_ou_q_obrigatorio' }));
    return;
  }
  try {
    const arq = await prepararTrailer(YT_ID.test(yt) ? yt : '', q, dur);
    const stat = fs.statSync(arq);
    res.writeHead(200, {
      'Content-Type': 'video/mp4',
      'Content-Length': stat.size,
      'Cache-Control': 'public, max-age=86400'
    });
    fs.createReadStream(arq).pipe(res);
  } catch (e) {
    console.error('clip erro', yt || q, e && e.message);
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ erro: 'falha_trailer', detalhe: String(e && e.message || '').slice(0, 200) }));
  }
});

server.listen(PORT, '0.0.0.0', () => console.log(`servidor-trailer escutando na porta ${PORT}`));
