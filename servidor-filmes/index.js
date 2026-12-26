// Intermediário entre o site e o catálogo do Quasar Play. O acesso da lista fica aqui, em segredo, e nunca vai para o navegador.
// Só leitura, só para o nosso site, e só com o que o banner usa.
import { abrirLista } from './lista.js';
const HORA = 3600, memoria = new Map(), andando = new Map(), NUM = /^\d{1,9}$/; let aberta = null; // uma lista por processo, para os pedidos andarem em fila

// As capas que vêm do TMDB só saem para o login de dono. Quem decide é o Supabase, a cada passe; aqui só há a chave pública dele.
const BASE = 'https://hwstdgykminhggfrkwhn.supabase.co', CHAVE = 'sb_publishable_uS_gYshRI2hjRAgMetdw3A_5vjgBnvi', donos = new Map();
const semCapas = corpo => corpo.replace(/"(cartaz|fundo)":"https?:\/\/(?:[^"\/]*\.)?(?:tmdb|themoviedb)\.org(?::\d+)?\/[^"]*"/gi, '"$1":null');
async function perguntar(passe) { const h = { apikey: CHAVE, Authorization: 'Bearer ' + passe }, pega = async caminho => { const r = await fetch(BASE + caminho, { headers: h, signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error('nao'); return r.json(); };
  const { id } = await pega('/auth/v1/user'); if (!/^[0-9a-f-]{36}$/.test(id || '')) return false; const [q] = await pega('/rest/v1/clientes?select=papel,ativo&id=eq.' + id); return !!q && q.papel === 'dono' && q.ativo === true; }
async function ehDono(request) { const m = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(request.headers.get('Authorization') || ''); if (!m || m[1].length > 4000) return false;
  try { const resumo = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m[1])))].map(b => b.toString(16).padStart(2, '0')).join(''), v = donos.get(resumo); if (v && v.ate > Date.now()) return await v.p;
    const p = perguntar(m[1]).catch(() => false); donos.set(resumo, { p, ate: Date.now() + 60000 }); if (donos.size > 50) donos.delete(donos.keys().next().value); return await p; } catch (e) { return false; } }


export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), permitidas = String(env.ORIGENS || 'https://pedrinhoolindio-alt.github.io').split(',').map(s => s.trim()), partes = url.pathname.split('/').filter(Boolean), [rota, a, b] = partes;
    // imagem em <img> comum não manda Origin: nesse caso vale o Referer
    let origem = request.headers.get('Origin') || ''; if (!origem && rota === 'imagem') try { origem = new URL(request.headers.get('Referer')).origin; } catch (e) {}
    if (!permitidas.includes(origem)) return new Response('Origem não permitida', { status: 403 });
    const cab = { 'Access-Control-Allow-Origin': origem, 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'authorization', 'Access-Control-Max-Age': '86400', Vary: 'Origin, Authorization', 'X-Content-Type-Options': 'nosniff' };
    const resposta = (dados, status = 200, vale = 0) => new Response(typeof dados === 'string' ? dados : JSON.stringify(dados), { status, headers: { ...cab, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': vale ? `public, max-age=${vale}` : 'no-store' } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cab });
    if (request.method !== 'GET') return resposta({ erro: 'metodo' }, 405);
    const ident = [env.LISTA_ENDERECO, env.LISTA_USUARIO, env.LISTA_SENHA].join('\n'), lista = (aberta && aberta.ident === ident ? aberta : (aberta = { ident, lista: abrirLista(env) })).lista; if (!lista.pronta) return resposta({ erro: 'sem_lista' }, 503);
    if (env.LIMITE) { const { success } = await env.LIMITE.limit({ key: (rota === 'imagem' ? 'i' : 'd') + (request.headers.get('CF-Connecting-IP') || 'sem-ip') }); if (!success) return resposta({ erro: 'muitas_consultas' }, 429); }

    if (rota === 'imagem' && partes.length === 1) { const c = url.searchParams.get('c') || ''; if (!lista.caminhoServe(c)) return resposta({ erro: 'imagem' }, 400); const r = await lista.arquivo(c); if (!r) return resposta({ erro: 'imagem' }, 404); return new Response(r.body, { headers: { ...cab, 'Content-Type': r.headers.get('content-type'), 'Cache-Control': 'public, max-age=604800' } }); }

    let vale, buscar;
    if (rota === 'categorias' && partes.length === 1) { vale = 6 * HORA; buscar = lista.categorias; }
    else if (rota === 'categoria' && ['filme', 'serie'].includes(a) && NUM.test(b || '') && partes.length === 3) { vale = 6 * HORA; buscar = async () => { if (!JSON.parse(await guardada('categorias', 6 * HORA, lista.categorias)).itens.some(c => c.tipo === a && c.id === b)) throw new Error('fora'); return lista.categoria(a, b); }; }
    else if (rota === 'titulo' && ['filme', 'serie'].includes(a) && NUM.test(b || '') && partes.length === 3) { vale = 24 * HORA; buscar = () => lista.titulo(a, b); }
    else return resposta({ erro: 'rota' }, 404);

    // três memórias: a deste processo, a da Cloudflare e a do navegador (pelo Cache-Control). Dois pedidos iguais ao mesmo tempo viram um só
    async function guardada(chave, vale, buscar) { const tem = memoria.get(chave); if (tem && tem.ate > Date.now()) return tem.corpo;
      const guardado = typeof caches !== 'undefined' && caches.default, ficha = new Request('https://memoria.quasar/lista3/' + chave), guardar = corpo => { memoria.set(chave, { corpo, ate: Date.now() + vale * 1000 }); if (memoria.size > 200) memoria.delete(memoria.keys().next().value); return corpo; };
      try { const r = guardado && await guardado.match(ficha); if (r) return guardar(await r.text()); } catch (e) {}
      let p = andando.get(chave); if (!p) { p = buscar().then(itens => JSON.stringify({ itens })).finally(() => andando.delete(chave)); andando.set(chave, p); }
      const corpo = guardar(await p); if (guardado) { const g = guardado.put(ficha, new Response(corpo, { headers: { 'Cache-Control': `public, max-age=${vale}` } })).catch(() => 0); ctx && ctx.waitUntil ? ctx.waitUntil(g) : await g; } return corpo; }
    const chave = partes.join('/'), antiga = memoria.get(chave), dono = await ehDono(request);
    // o dono recebe as capas e nada fica guardado no caminho; os outros recebem a lista sem elas
    const entregar = (corpo, vale) => dono ? resposta('{"capas":true,' + corpo.slice(1), 200, 0) : resposta(semCapas(corpo), 200, request.headers.has('Authorization') ? 0 : vale);
    try { return entregar(await guardada(chave, vale, buscar), vale); } catch (e) { return antiga ? entregar(antiga.corpo, 60) : resposta({ erro: 'catalogo', por: [lista.motivo.ultimo, lista.motivo.porta].filter(Boolean).join(', ') }, 502); } // só o motivo, sem endereço
  }
};
