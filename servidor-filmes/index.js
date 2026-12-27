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


const YT_ID = /^[A-Za-z0-9_-]{11}$/;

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
      const yt = (url.searchParams.get('yt') || '').trim(), q = (url.searchParams.get('q') || '').trim().slice(0, 100), baseTr = String(env.TRAILER_API_URL || '').replace(/\/+$/, '');
      if (!baseTr || (!YT_ID.test(yt) && q.length < 2)) return resposta({ ok: false, motivo: !baseTr ? 'sem_servico' : 'sem_trailer' }, 404);
      const durRaw = parseInt(url.searchParams.get('dur') || '0', 10);
      const dur = isFinite(durRaw) && durRaw > 0 ? Math.min(180, durRaw) : 0;
      const h = { 'User-Agent': 'QuasarStudio/1.0' };
      if (env.TRAILER_API_KEY) h['Authorization'] = 'Bearer ' + env.TRAILER_API_KEY;
      const qs = new URLSearchParams({ dur: String(dur) });
      if (YT_ID.test(yt)) qs.set('yt', yt);
      if (q) qs.set('q', q);
      const vid = await fetch(`${baseTr}/clip?${qs.toString()}`, { headers: h, signal: AbortSignal.timeout(90000) });
      if (!vid.ok || !vid.body) return resposta({ ok: false, motivo: 'falha_video' }, 502);
      const hVid = { ...cab, 'Content-Type': vid.headers.get('content-type') || 'video/mp4', 'Cache-Control': 'public, max-age=86400', 'X-Trailer-Fonte': 'lista' };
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
      const guardado = typeof caches !== 'undefined' && caches.default, ficha = new Request('https://memoria.quasar/lista7/' + chave), guardar = corpo => { memoria.set(chave, { corpo, ate: Date.now() + vale * 1000 }); if (memoria.size > 200) memoria.delete(memoria.keys().next().value); return corpo; };
      try { const r = guardado && await guardado.match(ficha); if (r) return guardar(await r.text()); } catch (e) {}
      const corpo = guardar(JSON.stringify({ itens: await buscar() })); if (guardado) { const g = guardado.put(ficha, new Response(corpo, { headers: { 'Cache-Control': `public, max-age=${vale}` } })).catch(() => 0); ctx && ctx.waitUntil ? ctx.waitUntil(g) : await g; } return corpo; }
    const chave = partes.join('/'), antiga = memoria.get(chave), liberado = await ehLiberado(request);
    // quem tem login ativo recebe as capas e nada fica guardado no caminho; os outros recebem a lista sem elas
    const entregar = (corpo, vale) => liberado ? resposta('{"capas":true,' + corpo.slice(1), 200, 0) : resposta(semCapas(corpo), 200, request.headers.has('Authorization') ? 0 : vale);
    try { return entregar(await guardada(chave, vale, buscar), vale); } catch (e) { return antiga ? entregar(antiga.corpo, 60) : resposta({ erro: 'catalogo', por: [lista.motivo.ultimo, lista.motivo.porta].filter(Boolean).join(', ') }, 502); } // só o motivo, sem endereço
  }
};
