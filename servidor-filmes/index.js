// Intermediário entre o site e o catálogo do Quasar Play. O acesso da lista fica aqui, em segredo, e nunca vai para o navegador.
// Só leitura, só para o nosso site, e só com o que o banner usa.
import { abrirLista } from './lista.js';
const HORA = 3600, memoria = new Map(), NUM = /^\d{1,9}$/;
// Entre um pedido e outro só ficam guardados textos prontos. Promessa ou conexão de um pedido não pode ser usada por outro: a Cloudflare derruba os dois.

// As capas saem para quem entrou com um login ativo (dono ou clientes). Quem decide é o Supabase, a cada passe; aqui só há a chave pública dele.
const BASE = 'https://hwstdgykminhggfrkwhn.supabase.co', CHAVE = 'sb_publishable_uS_gYshRI2hjRAgMetdw3A_5vjgBnvi', liberados = new Map();
const semCapas = corpo => corpo.replace(/"(?:tmdb:\/|lista:\/|fora:http)[^"]*"/g, 'null');
async function perguntar(passe) { const h = { apikey: CHAVE, Authorization: 'Bearer ' + passe }, pega = async caminho => { const r = await fetch(BASE + caminho, { headers: h, signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error('nao'); return r.json(); };
  const { id } = await pega('/auth/v1/user'); if (!/^[0-9a-f-]{36}$/.test(id || '')) return { liberado: false, dono: false }; const [q] = await pega('/rest/v1/clientes?select=*&id=eq.' + id); const ativo = !!q && q.ativo === true && (q.papel === 'dono' || !q.vence_em || Date.parse(q.vence_em) > Date.now()); return { liberado: ativo, dono: ativo && q.papel === 'dono', id }; }
async function checarUsuario(request) { const m = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(request.headers.get('Authorization') || ''); if (!m || m[1].length > 4000) return { liberado: false, dono: false };
  try { const resumo = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m[1])))].map(b => b.toString(16).padStart(2, '0')).join(''), v = liberados.get(resumo); if (v && v.ate > Date.now()) return v.u;
    const u = await perguntar(m[1]).catch(() => ({ liberado: false, dono: false })); liberados.set(resumo, { u, ate: Date.now() + 60000 }); if (liberados.size > 200) liberados.delete(liberados.keys().next().value); return u; } catch (e) { return { liberado: false, dono: false }; } }
const ehLiberado = async request => (await checarUsuario(request)).liberado;
const ehDono = async request => (await checarUsuario(request)).dono;

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const CHAVE_TR = /^(?:(?:filme|serie)_\d{1,9}|[A-Za-z0-9_-]{11})\.mp4$/;
// o título vai codificado porque os dados do arquivo só aceitam letra sem acento
const MARCA = o => { const c = o.customMetadata || {}; try { return { chave: o.key.slice(14).replace(/\.json$/, '.mp4'), titulo: decodeURIComponent(c.titulo || ''), estado: c.estado, em: c.em }; } catch (e) { return null; } };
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

    // Pedido de trailer fora do acervo: um toque de qualquer cliente com login ativo. Cada pessoa conta uma vez por filme, e um pedido recusado não volta para a fila
    if (rota === 'pedido-trailer' && partes.length === 1 && (request.method === 'POST' || request.method === 'GET')) {
      if (!env.TRAILERS) return resposta({ erro: 'r2_nao_configurado' }, 503);
      const u = await checarUsuario(request); if (!u.liberado) return resposta({ erro: 'nao_autorizado' }, 403);
      let body = Object.fromEntries(url.searchParams); if (request.method === 'POST') try { body = JSON.parse((await request.text()).slice(0, 2000)) || {}; } catch (e) { return resposta({ erro: 'json_invalido' }, 400); }
      const tipo = body.tipo === 'serie' ? 'serie' : 'filme', id = String(body.id || '').trim(), titulo = String(body.titulo || '').replace(/[\u0000-\u001f<>]+/g, ' ').trim().slice(0, 140);
      if (!NUM.test(id) || (request.method === 'POST' && !titulo)) return resposta({ erro: 'dados_incompletos' }, 400);
      const nome = `${tipo}_${id}`, chavePed = `pedidos/${nome}.json`, ler = async k => { const o = await env.TRAILERS.get(k); try { return o ? await o.json() : null; } catch (e) { return null; } };
      const ped = await ler(chavePed) || { tipo, id, titulo, chave: nome + '.mp4', pedidos: 0, criado_em: new Date().toISOString() }, quem = Array.isArray(ped.quem) ? ped.quem : [], meu = quem.includes(u.id);
      if (request.method === 'GET') return resposta({ ok: true, estado: meu ? ped.estado || 'novo' : '' });
      if (await env.TRAILERS.head(nome + '.mp4')) return resposta({ ok: true, estado: 'pronto' });
      if (!meu && !u.dono) { // até 30 pedidos em 30 dias por pessoa
        const chaveDe = `pedidos/de/${u.id}.json`, desde = Date.now() - 2592e6, meus = (await ler(chaveDe) || []).filter(t => t > desde);
        if (meus.length >= 30) return resposta({ erro: 'muitos_pedidos' }, 429);
        await env.TRAILERS.put(chaveDe, JSON.stringify([...meus, Date.now()]), { httpMetadata: { contentType: 'application/json' } });
      }
      if (!meu) { ped.quem = [...quem, u.id].slice(-500); ped.pedidos = Number(ped.pedidos || 0) + 1; ped.ultimo_em = new Date().toISOString(); await env.TRAILERS.put(chavePed, JSON.stringify(ped), { httpMetadata: { contentType: 'application/json; charset=utf-8' } }); }
      return resposta({ ok: true, estado: ped.estado || 'novo' });
    }

    // Rotas administrativas do acervo R2 de trailers e tickets de pedido (somente dono)
    if (rota === 'admin' && ['trailers', 'trailer', 'pedidos-trailer', 'pedido-trailer', 'fila'].includes(a) && partes.length === 2) {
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
            if (/^pedidos\/(de|marca)\//.test(o.key)) continue;
            try {
              const obj = await env.TRAILERS.get(o.key);
              if (obj) { const { quem, ...p } = await obj.json(); if (p.estado !== 'recusado') listaPed.push(p); }
            } catch (e) {}
          }
          cursor = r.truncated ? r.cursor : undefined;
        } while (cursor && listaPed.length < 300);
        listaPed.sort((x, y) => (Number(y.pedidos || 0) - Number(x.pedidos || 0)) || String(y.ultimo_em || '').localeCompare(String(x.ultimo_em || '')));
        return resposta({ ok: true, total: listaPed.length, itens: listaPed });
      }
      // As marcas do dono em cada filme: feito (concluído à mão), aberto (volta a pendente mesmo com arquivo) e fora (tirado da fila). DELETE desmarca.
      // Não mexe no catálogo nem no arquivo já enviado. Tirado da fila, quem pediu vê a resposta no botão; desfeito, o pedido volta
      if ((a === 'fila' && ['DELETE', 'PUT'].includes(request.method)) || (a === 'pedido-trailer' && request.method === 'DELETE')) {
        const chave = (url.searchParams.get('chave') || '').trim(), m = /^(filme|serie)_(\d{1,9})\.mp4$/.exec(chave), estado = a === 'pedido-trailer' ? 'fora' : request.method === 'PUT' ? url.searchParams.get('estado') : '', como = { httpMetadata: { contentType: 'application/json; charset=utf-8' } }, em = new Date().toISOString();
        if (!m || !['feito', 'aberto', 'fora', ''].includes(estado)) return resposta({ erro: 'pedido_invalido' }, 400);
        const nome = m[1] + '_' + m[2], k = `pedidos/${nome}.json`, kM = `pedidos/marca/${nome}.json`, o = await env.TRAILERS.get(k), p = o && await o.json().catch(() => null);
        if (estado) await env.TRAILERS.put(kM, estado, { customMetadata: { titulo: encodeURIComponent((url.searchParams.get('titulo') || '').trim().slice(0, 140)), estado, em } }); else await env.TRAILERS.delete(kM);
        const novo = estado === 'fora' ? 'recusado' : 'novo'; if (p && (p.estado || 'novo') !== novo) await env.TRAILERS.put(k, JSON.stringify({ ...p, estado: novo, avaliado_em: em }), como);
        return resposta({ ok: true, chave, estado });
      }
      if (a === 'fila' && request.method === 'GET') {
        const itens = []; let cursor;
        do { const r = await env.TRAILERS.list({ prefix: 'pedidos/marca/', limit: 500, cursor, include: ['customMetadata'] });
          for (const o of r.objects || []) itens.push(o); cursor = r.truncated ? r.cursor : undefined; } while (cursor && itens.length < 3000);
        return resposta({ ok: true, itens: itens.map(MARCA).filter(Boolean) });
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
        if (!request.body || !len) return resposta({ erro: 'corpo_vazio' }, 400);
        const salvo = await env.TRAILERS.put(chave, request.body, {
          httpMetadata: { contentType: ct === 'application/octet-stream' ? 'video/mp4' : ct },
          customMetadata: { titulo, tipo, id: NUM.test(id) ? id : '', yt: YT_ID.test(yt) ? yt : '' }
        });
        for (const p of ['pedidos/', 'pedidos/marca/']) await env.TRAILERS.delete(p + chave.replace(/\.mp4$/, '.json')).catch(() => 0);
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
    async function guardada(chave, vale, buscar, fresco) { const tem = memoria.get(chave); if (!fresco && tem && tem.ate > Date.now()) return tem.corpo;
      const guardado = typeof caches !== 'undefined' && caches.default, ficha = new Request('https://memoria.quasar/lista7/' + chave), guardar = corpo => { memoria.set(chave, { corpo, ate: Date.now() + vale * 1000 }); if (memoria.size > 200) memoria.delete(memoria.keys().next().value); return corpo; };
      try { const r = !fresco && guardado && await guardado.match(ficha); if (r) return guardar(await r.text()); } catch (e) {}
      const corpo = guardar(JSON.stringify({ itens: await buscar() })); if (guardado) { const g = guardado.put(ficha, new Response(corpo, { headers: { 'Cache-Control': `public, max-age=${vale}` } })).catch(() => 0); ctx && ctx.waitUntil ? ctx.waitUntil(g) : await g; } return corpo; }
    const chave = partes.join('/'), antiga = memoria.get(chave), liberado = await ehLiberado(request), fresco = rota === 'categoria' && url.searchParams.get('novo') === '1' && await ehDono(request); // a fila de trailers do dono vê o filme assim que entra na lista
    // quem tem login ativo recebe as capas e nada fica guardado no caminho; os outros recebem a lista sem elas
    const entregar = (corpo, vale) => liberado ? resposta('{"capas":true,' + corpo.slice(1), 200, 0) : resposta(semCapas(corpo), 200, request.headers.has('Authorization') ? 0 : vale);
    try { return entregar(await guardada(chave, vale, buscar, fresco), vale); } catch (e) { return antiga ? entregar(antiga.corpo, 60) : resposta({ erro: 'catalogo', por: [lista.motivo.ultimo, lista.motivo.porta].filter(Boolean).join(', ') }, 502); } // só o motivo, sem endereço
  }
};
