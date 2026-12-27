// Intermediário entre o site e o catálogo do Quasar Play. O acesso da lista fica aqui, em segredo, e nunca vai para o navegador.
// Só leitura, só para o nosso site, e só com o que o banner usa.
import { abrirLista } from './lista.js';
const HORA = 3600, memoria = new Map(), NUM = /^\d{1,9}$/;
// Entre um pedido e outro só ficam guardados textos prontos. Promessa ou conexão de um pedido não pode ser usada por outro: a Cloudflare derruba os dois.

// As capas saem para quem entrou com um login ativo (dono ou clientes). Quem decide é o Supabase, a cada passe; aqui só há a chave pública dele.
const BASE = 'https://hwstdgykminhggfrkwhn.supabase.co', CHAVE = 'sb_publishable_uS_gYshRI2hjRAgMetdw3A_5vjgBnvi', liberados = new Map();
const semCapas = corpo => corpo.replace(/"(?:tmdb:\/|lista:\/|fora:http)[^"]*"/g, 'null');
async function perguntar(passe) { const h = { apikey: CHAVE, Authorization: 'Bearer ' + passe }, pega = async caminho => { const r = await fetch(BASE + caminho, { headers: h, signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error('nao'); return r.json(); };
  const { id } = await pega('/auth/v1/user'); if (!/^[0-9a-f-]{36}$/.test(id || '')) return false; const [q] = await pega('/rest/v1/clientes?select=*&id=eq.' + id); return !!q && q.ativo === true && (q.papel === 'dono' || !q.vence_em || Date.parse(q.vence_em) > Date.now()); }
async function ehLiberado(request) { const m = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(request.headers.get('Authorization') || ''); if (!m || m[1].length > 4000) return false;
  try { const resumo = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m[1])))].map(b => b.toString(16).padStart(2, '0')).join(''), v = liberados.get(resumo); if (v && v.ate > Date.now()) return v.sim;
    const sim = await perguntar(m[1]).catch(() => false); liberados.set(resumo, { sim, ate: Date.now() + 60000 }); if (liberados.size > 200) liberados.delete(liberados.keys().next().value); return sim; } catch (e) { return false; } }


const APPLE_VIDEO = /^https:\/\/[^/]+\.(apple\.com|mzstatic\.com)\//i, trailersCache = new Map();
const limparNome = s => String(s || '').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\b(4k|uhd|fhd|hd|sd|dublado|legendado|dual|cam|ts|web-?dl|bluray|nacional|h264|h265)\b/gi, ' ').replace(/\s+/g, ' ').trim();
const norm = s => limparNome(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
function pontuar(item, alvos, ano) {
  const nome = norm(item.trackName || item.collectionName || '');
  if (!nome || !item.previewUrl || !APPLE_VIDEO.test(item.previewUrl)) return -1;
  let melhor = 0;
  for (const alvo of alvos) {
    if (!alvo) continue;
    let p = 0;
    if (nome === alvo) p = 100;
    else if (nome.startsWith(alvo) || alvo.startsWith(nome)) p = 68;
    else if (nome.includes(alvo) || alvo.includes(nome)) p = 52;
    else {
      const pa = new Set(alvo.split(' ').filter(w => w.length > 2));
      const pn = new Set(nome.split(' ').filter(w => w.length > 2));
      let com = 0; for (const w of pa) if (pn.has(w)) com++;
      if (pa.size && com >= Math.ceil(pa.size * 0.6)) p = 36 + com * 10;
    }
    if (p > melhor) melhor = p;
  }
  if (melhor <= 0) return -1;
  const anoItem = parseInt(String(item.releaseDate || '').slice(0, 4), 10);
  if (ano && anoItem) {
    const diff = Math.abs(ano - anoItem);
    if (diff === 0) melhor += 30;
    else if (diff === 1) melhor += 15;
    else if (diff > 5) melhor -= 20;
  }
  return melhor;
}
async function buscarTrailerApple(titulo, orig, anoNum, ehSerie) {
  const k = `${ehSerie ? 's' : 'f'}|${norm(titulo)}|${norm(orig)}|${anoNum || ''}`;
  const em = trailersCache.get(k);
  if (em && em.ate > Date.now()) return em.res;
  const alvos = [...new Set([norm(titulo), norm(orig)].filter(Boolean))];
  if (!alvos.length) return null;
  const consultas = [];
  const tLimpo = limparNome(titulo), oLimpo = limparNome(orig);
  const media = ehSerie ? 'tvShow' : 'movie', entity = ehSerie ? 'tvEpisode' : 'movie';
  if (tLimpo) consultas.push([tLimpo, 'br', media, entity]);
  if (oLimpo && norm(oLimpo) !== norm(tLimpo)) consultas.push([oLimpo, 'us', media, entity]);
  if (tLimpo) consultas.push([tLimpo, 'us', media, entity]);
  let melhor = null, melhorNota = 34;
  for (const [term, country, m, e] of consultas) {
    try {
      const u = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${country}&media=${m}&entity=${e}&limit=8`;
      const r = await fetch(u, { headers: { Accept: 'application/json', 'User-Agent': 'QuasarStudio/1.0' }, signal: AbortSignal.timeout(6000) });
      if (!r.ok) continue;
      const j = await r.json();
      for (const it of (j && j.results) || []) {
        const nota = pontuar(it, alvos, anoNum);
        if (nota > melhorNota) { melhorNota = nota; melhor = { url: it.previewUrl, titulo: it.trackName || it.collectionName || '', ano: String(it.releaseDate || '').slice(0, 4) }; }
      }
      if (melhorNota >= 95) break;
    } catch (e) {}
  }
  trailersCache.set(k, { res: melhor, ate: Date.now() + (melhor ? 24 : 2) * HORA * 1000 });
  if (trailersCache.size > 300) trailersCache.delete(trailersCache.keys().next().value);
  return melhor;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), permitidas = String(env.ORIGENS || 'https://pedrinhoolindio-alt.github.io').split(',').map(s => s.trim()), partes = url.pathname.split('/').filter(Boolean), [rota, a, b] = partes;
    // imagem em <img> comum não manda Origin: nesse caso vale o Referer
    let origem = request.headers.get('Origin') || ''; if (!origem && rota === 'imagem') try { origem = new URL(request.headers.get('Referer')).origin; } catch (e) {}
    if (!permitidas.includes(origem)) return new Response('Origem não permitida', { status: 403 });
    const cab = { 'Access-Control-Allow-Origin': origem, 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'authorization', 'Access-Control-Expose-Headers': 'X-Trailer-Fonte, X-Trailer-Titulo', 'Access-Control-Max-Age': '86400', Vary: 'Origin, Authorization', 'X-Content-Type-Options': 'nosniff' };
    const resposta = (dados, status = 200, vale = 0) => new Response(typeof dados === 'string' ? dados : JSON.stringify(dados), { status, headers: { ...cab, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': vale ? `public, max-age=${vale}` : 'no-store' } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cab });
    if (request.method !== 'GET') return resposta({ erro: 'metodo' }, 405);
    const lista = abrirLista(env); if (!lista.pronta) return resposta({ erro: 'sem_lista' }, 503);
    if (env.LIMITE) { const { success } = await env.LIMITE.limit({ key: (rota === 'imagem' ? 'i' : 'd') + (request.headers.get('CF-Connecting-IP') || 'sem-ip') }); if (!success) return resposta({ erro: 'muitas_consultas' }, 429); }

    if (rota === 'imagem' && partes.length === 1) { const c = url.searchParams.get('c') || ''; if (!lista.caminhoServe(c)) return resposta({ erro: 'imagem' }, 400); const r = await lista.arquivo(c); if (!r) return resposta({ erro: 'imagem' }, 404); return new Response(r.body, { headers: { ...cab, 'Content-Type': r.headers.get('content-type'), 'Cache-Control': 'public, max-age=604800' } }); }
    if (rota === 'trailer' && partes.length === 1) {
      if (!await ehLiberado(request)) return resposta({ erro: 'nao_autorizado' }, 403);
      const tit = (url.searchParams.get('titulo') || '').slice(0, 140), orig = (url.searchParams.get('orig') || '').slice(0, 140), anoNum = parseInt(url.searchParams.get('ano') || '', 10) || 0, ehSerie = url.searchParams.get('tipo') === 'serie';
      if (!tit) return resposta({ erro: 'sem_titulo' }, 400);
      const achou = await buscarTrailerApple(tit, orig, anoNum, ehSerie);
      if (!achou || !APPLE_VIDEO.test(achou.url)) return resposta({ ok: false, motivo: 'nao_encontrado' }, 404);
      if (url.searchParams.get('info') === '1') return resposta({ ok: true, tem: true, fonte: 'apple', titulo: achou.titulo, ano: achou.ano }, 200, 3600);
      const vid = await fetch(achou.url, { headers: { 'User-Agent': 'QuasarStudio/1.0' }, signal: AbortSignal.timeout(25000) });
      if (!vid.ok || !vid.body) return resposta({ ok: false, motivo: 'falha_video' }, 502);
      const ct = vid.headers.get('content-type') || 'video/mp4';
      const hVid = { ...cab, 'Content-Type': ct, 'Cache-Control': 'public, max-age=86400', 'X-Trailer-Fonte': 'apple', 'X-Trailer-Titulo': encodeURIComponent(achou.titulo) };
      if (vid.headers.get('content-length')) hVid['Content-Length'] = vid.headers.get('content-length');
      return new Response(vid.body, { status: 200, headers: hVid });
    }

    let vale, buscar;
    if (rota === 'categorias' && partes.length === 1) { vale = 6 * HORA; buscar = lista.categorias; }
    else if (rota === 'categoria' && ['filme', 'serie'].includes(a) && NUM.test(b || '') && partes.length === 3) { vale = 6 * HORA; buscar = async () => { if (!JSON.parse(await guardada('categorias/' + a, 6 * HORA, () => lista.categoriasDe(a))).itens.some(c => c.id === b)) throw new Error('fora'); return lista.categoria(a, b); }; }
    else if (rota === 'titulo' && ['filme', 'serie'].includes(a) && NUM.test(b || '') && partes.length === 3) { vale = 24 * HORA; buscar = () => lista.titulo(a, b); }
    else return resposta({ erro: 'rota' }, 404);

    // três memórias: a deste processo, a da Cloudflare e a do navegador (pelo Cache-Control).
    async function guardada(chave, vale, buscar) { const tem = memoria.get(chave); if (tem && tem.ate > Date.now()) return tem.corpo;
      const guardado = typeof caches !== 'undefined' && caches.default, ficha = new Request('https://memoria.quasar/lista6/' + chave), guardar = corpo => { memoria.set(chave, { corpo, ate: Date.now() + vale * 1000 }); if (memoria.size > 200) memoria.delete(memoria.keys().next().value); return corpo; };
      try { const r = guardado && await guardado.match(ficha); if (r) return guardar(await r.text()); } catch (e) {}
      const corpo = guardar(JSON.stringify({ itens: await buscar() })); if (guardado) { const g = guardado.put(ficha, new Response(corpo, { headers: { 'Cache-Control': `public, max-age=${vale}` } })).catch(() => 0); ctx && ctx.waitUntil ? ctx.waitUntil(g) : await g; } return corpo; }
    const chave = partes.join('/'), antiga = memoria.get(chave), liberado = await ehLiberado(request);
    // quem tem login ativo recebe as capas e nada fica guardado no caminho; os outros recebem a lista sem elas
    const entregar = (corpo, vale) => liberado ? resposta('{"capas":true,' + corpo.slice(1), 200, 0) : resposta(semCapas(corpo), 200, request.headers.has('Authorization') ? 0 : vale);
    try { return entregar(await guardada(chave, vale, buscar), vale); } catch (e) { return antiga ? entregar(antiga.corpo, 60) : resposta({ erro: 'catalogo', por: [lista.motivo.ultimo, lista.motivo.porta].filter(Boolean).join(', ') }, 502); } // só o motivo, sem endereço
  }
};
