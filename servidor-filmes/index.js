// Intermediário entre o site e o catálogo do Quasar Play. O acesso da lista fica aqui, em segredo, e nunca vai para o navegador.
// Só leitura, só para o nosso site, e só com o que o banner usa.
import { abrirLista } from './lista.js';
const HORA = 3600, memoria = new Map(), NUM = /^\d{1,9}$/;
// Entre um pedido e outro só ficam guardados textos prontos. Promessa ou conexão de um pedido não pode ser usada por outro: a Cloudflare derruba os dois.

// As capas saem para quem entrou com um login ativo (dono ou clientes). Quem decide é o Supabase, a cada passe; aqui só há a chave pública dele.
const BASE = 'https://hwstdgykminhggfrkwhn.supabase.co', CHAVE = 'sb_publishable_uS_gYshRI2hjRAgMetdw3A_5vjgBnvi', liberados = new Map();
const semCapas = corpo => corpo.replace(/"(?:tmdb:\/|lista:\/|fora:http)[^"]*"/g, 'null');
async function perguntar(passe) { const h = { apikey: CHAVE, Authorization: 'Bearer ' + passe }, pega = async caminho => { const r = await fetch(BASE + caminho, { headers: h, signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error('nao'); return r.json(); };
  const { id } = await pega('/auth/v1/user'); if (!/^[0-9a-f-]{36}$/.test(id || '')) return { liberado: false, dono: false }; const [q] = await pega('/rest/v1/clientes?select=*&id=eq.' + id); const ativo = !!q && q.ativo === true && (q.papel === 'dono' || !q.vence_em || Date.parse(q.vence_em) > Date.now()); return { liberado: ativo, dono: ativo && q.papel === 'dono' }; }
async function checarUsuario(request) { const m = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(request.headers.get('Authorization') || ''); if (!m || m[1].length > 4000) return { liberado: false, dono: false };
  try { const resumo = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m[1])))].map(b => b.toString(16).padStart(2, '0')).join(''), v = liberados.get(resumo); if (v && v.ate > Date.now()) return v.u;
    const u = await perguntar(m[1]).catch(() => ({ liberado: false, dono: false })); liberados.set(resumo, { u, ate: Date.now() + 60000 }); if (liberados.size > 200) liberados.delete(liberados.keys().next().value); return u; } catch (e) { return { liberado: false, dono: false }; } }
const ehLiberado = async request => (await checarUsuario(request)).liberado;
const ehDono = async request => (await checarUsuario(request)).dono;

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const CHAVE_TR = /^(?:(?:filme|serie)_\d{1,9}|[A-Za-z0-9_-]{11})\.mp4$/;
const MAX_TR_BYTES = 100 * 1024 * 1024;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), permitidas = String(env.ORIGENS || 'https://pedrinhoolindio-alt.github.io').split(',').map(s => s.trim()), partes = url.pathname.split('/').filter(Boolean), [rota, a, b] = partes;
    // imagem em <img> comum não manda Origin: nesse caso vale o Referer
    let origem = request.headers.get('Origin') || ''; if (!origem && rota === 'imagem') try { origem = new URL(request.headers.get('Referer')).origin; } catch (e) {}
    if (!permitidas.includes(origem)) return new Response('Origem não permitida', { status: 403 });
    const cab = { 'Access-Control-Allow-Origin': origem, 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type, range', 'Access-Control-Expose-Headers': 'X-Trailer-Fonte, X-Trailer-Titulo, Content-Length, Content-Range, Accept-Ranges', 'Access-Control-Max-Age': '86400', Vary: 'Origin, Authorization', 'X-Content-Type-Options': 'nosniff' };
    const resposta = (dados, status = 200, vale = 0) => new Response(typeof dados === 'string' ? dados : JSON.stringify(dados), { status, headers: { ...cab, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': vale ? `public, max-age=${vale}` : 'no-store' } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cab });

    // Ticket de pedido de trailer fora do acervo (qualquer cliente autenticado, 1 clique)
    if (rota === 'pedido-trailer' && partes.length === 1 && request.method === 'POST') {
      if (!env.TRAILERS) return resposta({ erro: 'r2_nao_configurado' }, 503);
      if (!await ehLiberado(request)) return resposta({ erro: 'nao_autorizado' }, 403);
      let body = {};
      try { body = await request.json(); } catch (e) { return resposta({ erro: 'json_invalido' }, 400); }
      const tipo = body.tipo === 'serie' ? 'serie' : 'filme';
      const id = String(body.id || '').trim();
      const titulo = String(body.titulo || '').trim().slice(0, 140);
      if (!NUM.test(id) || !titulo) return resposta({ erro: 'dados_incompletos' }, 400);
      const chaveMp4 = `${tipo}_${id}.mp4`, chavePed = `pedidos/${tipo}_${id}.json`;
      let atual = { tipo, id, titulo, chave: chaveMp4, pedidos: 0, criado_em: new Date().toISOString() };
      try { const prev = await env.TRAILERS.get(chavePed); if (prev) atual = { ...atual, ...(await prev.json()) }; } catch (e) {}
      atual.titulo = titulo || atual.titulo;
      atual.pedidos = Number(atual.pedidos || 0) + 1;
      atual.ultimo_em = new Date().toISOString();
      await env.TRAILERS.put(chavePed, JSON.stringify(atual), { httpMetadata: { contentType: 'application/json; charset=utf-8' } });
      return resposta({ ok: true, chave: chaveMp4, pedidos: atual.pedidos });
    }

    // Rotas administrativas do acervo R2 de trailers e tickets de pedido (somente dono)
    if (rota === 'admin' && ['trailers', 'trailer', 'pedidos-trailer', 'pedido-trailer'].includes(a) && partes.length === 2) {
      if (!env.TRAILERS) return resposta({ erro: 'r2_nao_configurado' }, 503);
      if (!await ehDono(request)) return resposta({ erro: 'somente_dono' }, 403);
      if (a === 'trailers' && request.method === 'GET') {
        const itens = []; let cursor;
        do {
          const r = await env.TRAILERS.list({ limit: 500, cursor, include: ['customMetadata'] });
          for (const o of r.objects || []) {
            if (o.key.startsWith('pedidos/')) continue;
            itens.push({ chave: o.key, tamanho: o.size, enviado_em: o.uploaded, titulo: (o.customMetadata && o.customMetadata.titulo) || '' });
          }
          cursor = r.truncated ? r.cursor : undefined;
        } while (cursor && itens.length < 2000);
        return resposta({ ok: true, total: itens.length, itens });
      }
      if (a === 'pedidos-trailer' && request.method === 'GET') {
        const listaPed = []; let cursor;
        do {
          const r = await env.TRAILERS.list({ prefix: 'pedidos/', limit: 200, cursor });
          for (const o of r.objects || []) {
            try {
              const obj = await env.TRAILERS.get(o.key);
              if (obj) listaPed.push(await obj.json());
            } catch (e) {}
          }
          cursor = r.truncated ? r.cursor : undefined;
        } while (cursor && listaPed.length < 300);
        listaPed.sort((x, y) => (Number(y.pedidos || 0) - Number(x.pedidos || 0)) || String(y.ultimo_em || '').localeCompare(String(x.ultimo_em || '')));
        return resposta({ ok: true, total: listaPed.length, itens: listaPed });
      }
      if (a === 'pedido-trailer' && request.method === 'DELETE') {
        const chave = (url.searchParams.get('chave') || '').trim();
        if (!CHAVE_TR.test(chave)) return resposta({ erro: 'chave_invalida' }, 400);
        await env.TRAILERS.delete('pedidos/' + chave.replace(/\.mp4$/, '.json'));
        return resposta({ ok: true, chave });
      }
      if (a === 'trailer' && request.method === 'PUT') {
        const tipo = url.searchParams.get('tipo') === 'serie' ? 'serie' : 'filme';
        const id = (url.searchParams.get('id') || '').trim();
        const yt = (url.searchParams.get('yt') || '').trim();
        const titulo = (url.searchParams.get('titulo') || '').trim().slice(0, 140);
        const chave = NUM.test(id) ? `${tipo}_${id}.mp4` : (YT_ID.test(yt) ? `${yt}.mp4` : '');
        if (!chave) return resposta({ erro: 'sem_identificador' }, 400);
        const len = Number(request.headers.get('content-length') || 0);
        if (len > MAX_TR_BYTES) return resposta({ erro: 'arquivo_grande', max_mb: 100 }, 413);
        const ct = (request.headers.get('content-type') || 'video/mp4').split(';')[0].trim().toLowerCase();
        if (!['video/mp4', 'video/quicktime', 'video/webm', 'application/octet-stream'].includes(ct)) return resposta({ erro: 'formato_invalido' }, 415);
        if (!request.body) return resposta({ erro: 'corpo_vazio' }, 400);
        const salvo = await env.TRAILERS.put(chave, request.body, {
          httpMetadata: { contentType: ct === 'application/octet-stream' ? 'video/mp4' : ct },
          customMetadata: { titulo, tipo, id: NUM.test(id) ? id : '', yt: YT_ID.test(yt) ? yt : '' }
        });
        await env.TRAILERS.delete('pedidos/' + chave.replace(/\.mp4$/, '.json')).catch(() => 0);
        return resposta({ ok: true, chave, tamanho: salvo ? salvo.size : len });
      }
      if (a === 'trailer' && request.method === 'DELETE') {
        const chave = (url.searchParams.get('chave') || '').trim();
        if (!CHAVE_TR.test(chave)) return resposta({ erro: 'chave_invalida' }, 400);
        await env.TRAILERS.delete(chave);
        return resposta({ ok: true, chave });
      }
      return resposta({ erro: 'metodo' }, 405);
    }

    if (request.method !== 'GET') return resposta({ erro: 'metodo' }, 405);
    const lista = abrirLista(env); if (!lista.pronta) return resposta({ erro: 'sem_lista' }, 503);
    if (env.LIMITE) { const { success } = await env.LIMITE.limit({ key: (rota === 'imagem' ? 'i' : 'd') + (request.headers.get('CF-Connecting-IP') || 'sem-ip') }); if (!success) return resposta({ erro: 'muitas_consultas' }, 429); }

    if (rota === 'imagem' && partes.length === 1) { const c = url.searchParams.get('c') || ''; if (!lista.caminhoServe(c)) return resposta({ erro: 'imagem' }, 400); const r = await lista.arquivo(c); if (!r) return resposta({ erro: 'imagem' }, 404); return new Response(r.body, { headers: { ...cab, 'Content-Type': r.headers.get('content-type'), 'Cache-Control': 'public, max-age=604800' } }); }
    if (rota === 'trailer' && partes.length === 1) {
      if (!await ehLiberado(request)) return resposta({ erro: 'nao_autorizado' }, 403);
      const tipo = url.searchParams.get('tipo') === 'serie' ? 'serie' : 'filme';
      const id = (url.searchParams.get('id') || '').trim();
      const yt = (url.searchParams.get('yt') || '').trim();
      const idOk = NUM.test(id), ytOk = YT_ID.test(yt);
      if (!idOk && !ytOk) return resposta({ ok: false, motivo: 'sem_identificador' }, 400);
      // 1. Fonte própria autorizada: bucket Cloudflare R2 (env.TRAILERS), chave única por filme/série ou yt
      if (env.TRAILERS) {
        const chaves = [...(idOk ? [`${tipo}_${id}.mp4`] : []), ...(ytOk ? [`${yt}.mp4`] : [])];
        const rangeHdr = request.headers.get('Range');
        for (const k of chaves) {
          try {
            const obj = await env.TRAILERS.get(k, rangeHdr ? { range: request.headers } : undefined);
            if (obj && obj.body) {
              const hR2 = { ...cab, 'Content-Type': (obj.httpMetadata && obj.httpMetadata.contentType) || 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400', 'X-Trailer-Fonte': 'r2', 'X-Trailer-Titulo': encodeURIComponent(k) };
              if (rangeHdr && obj.range && typeof obj.range.offset === 'number' && typeof obj.range.length === 'number') {
                const ini = obj.range.offset, fim = ini + obj.range.length - 1;
                hR2['Content-Range'] = `bytes ${ini}-${fim}/${obj.size}`;
                hR2['Content-Length'] = String(obj.range.length);
                return new Response(obj.body, { status: 206, headers: hR2 });
              }
              if (obj.size != null) hR2['Content-Length'] = String(obj.size);
              return new Response(obj.body, { status: 200, headers: hR2 });
            }
          } catch (e) {}
        }
      }
      return resposta({ ok: false, motivo: 'nao_encontrado' }, 404);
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
