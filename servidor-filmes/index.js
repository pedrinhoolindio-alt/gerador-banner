// Intermediário entre o site e o catálogo TMDB. A chave fica aqui, como segredo (TMDB_TOKEN), e nunca vai para o navegador.
// Só atende as rotas abaixo, só leitura. As respostas ficam guardadas, para gastar poucas consultas.
const TMDB = 'https://api.themoviedb.org/3/';
const HORA = 3600;
// gênero do site: números do gênero no TMDB, para filme e para série (vazio: não existe esse gênero lá)
const GENEROS = { acao: ['28', '10759'], comedia: ['35', '35'], drama: ['18', '18'], terror: ['27', ''], suspense: ['53', '9648'], ficcao: ['878', '10765'], aventura: ['12', '10759'], animacao: ['16', '16'], familia: ['10751', '10751'], romance: ['10749', ''], crime: ['80', '80'], documentario: ['99', '99'] };
const diaBR = (n = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + n * 864e5));
const memoria = new Map();

const curto = r => ({ id: r.id, tipo: r.media_type === 'tv' ? 'serie' : 'filme', titulo: r.title || r.name || '', sinopse: r.overview || '', cartaz: r.poster_path || null, fundo: r.backdrop_path || null, generos: r.genre_ids || (r.genres || []).map(g => g.id), data: r.release_date || r.first_air_date || '', nota: r.vote_average || 0, votos: r.vote_count || 0, fama: r.popularity || 0 });
// serve para o banner: tem título, imagem e não é conteúdo adulto
const serve = r => !r.adult && ['movie', 'tv'].includes(r.media_type) && (r.title || r.name) && (r.poster_path || r.backdrop_path);
const juntar = ls => ls.flat().filter(serve).sort((a, b) => b.popularity - a.popularity).slice(0, 24).map(curto);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), origem = request.headers.get('Origin') || '';
    const permitidas = String(env.ORIGENS || 'https://pedrinhoolindio-alt.github.io').split(',').map(s => s.trim());
    if (!permitidas.includes(origem)) return new Response('Origem não permitida', { status: 403 });
    const cab = { 'Access-Control-Allow-Origin': origem, 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'application/json; charset=utf-8' };
    const resposta = (dados, status = 200, vale = 0) => new Response(typeof dados === 'string' ? dados : JSON.stringify(dados), { status, headers: { ...cab, 'Cache-Control': vale ? `public, max-age=${vale}` : 'no-store' } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cab });
    if (request.method !== 'GET') return resposta({ erro: 'metodo' }, 405);
    if (!env.TMDB_TOKEN) return resposta({ erro: 'sem_chave' }, 503);
    if (env.LIMITE) { const { success } = await env.LIMITE.limit({ key: request.headers.get('CF-Connecting-IP') || 'sem-ip' }); if (!success) return resposta({ erro: 'muitas_consultas' }, 429); }

    const tmdb = async (rota, p = {}) => { const u = new URL(TMDB + rota); Object.entries({ language: 'pt-BR', ...p }).forEach(([k, v]) => u.searchParams.set(k, v)); const r = await fetch(u, { headers: { Authorization: `Bearer ${env.TMDB_TOKEN}`, Accept: 'application/json' } }); if (!r.ok) throw new Error('tmdb ' + r.status); return r.json(); };
    const lista = async (tipo, rota, p) => (await tmdb(rota, p)).results.map(r => ({ media_type: tipo, ...r }));
    const partes = url.pathname.split('/').filter(Boolean), [rota, a, b] = partes;
    let chave, vale, buscar;
    if (rota === 'alta' && partes.length === 1) { chave = 'alta'; vale = 3 * HORA; buscar = async () => juntar(await Promise.all([lista('movie', 'trending/movie/week'), lista('tv', 'trending/tv/week')])); }
    else if (rota === 'lancamentos' && partes.length === 1) { chave = 'lancamentos|' + diaBR(); vale = 6 * HORA; buscar = async () => juntar(await Promise.all([
      lista('movie', 'discover/movie', { region: 'BR', with_release_type: '2|3|4', 'release_date.gte': diaBR(-45), 'release_date.lte': diaBR(), sort_by: 'popularity.desc', include_adult: 'false' }),
      lista('tv', 'discover/tv', { 'first_air_date.gte': diaBR(-60), 'first_air_date.lte': diaBR(), sort_by: 'popularity.desc', include_adult: 'false' })])); }
    else if (rota === 'genero' && Object.hasOwn(GENEROS, a || '') && partes.length === 2) { const [f, s] = GENEROS[a]; chave = 'genero|' + a; vale = 12 * HORA; buscar = async () => juntar(await Promise.all([lista('movie', 'discover/movie', { with_genres: f, sort_by: 'popularity.desc', include_adult: 'false', 'vote_count.gte': '50' }), s ? lista('tv', 'discover/tv', { with_genres: s, sort_by: 'popularity.desc', include_adult: 'false', 'vote_count.gte': '50' }) : []])); }
    else if (rota === 'busca' && partes.length === 1) { const q = (url.searchParams.get('q') || '').trim().replace(/\s+/g, ' ').slice(0, 80); if (q.length < 2) return resposta({ erro: 'busca_curta' }, 400); chave = 'busca|' + q.toLowerCase(); vale = HORA; buscar = async () => (await tmdb('search/multi', { query: q, include_adult: 'false' })).results.filter(serve).slice(0, 24).map(curto); }
    else if (rota === 'titulo' && ['filme', 'serie'].includes(a) && /^\d{1,9}$/.test(b || '') && partes.length === 3) { const t = a === 'serie' ? 'tv' : 'movie'; chave = `titulo|${a}|${b}`; vale = 24 * HORA; buscar = async () => { const r = await tmdb(`${t}/${b}`, { append_to_response: 'images', include_image_language: 'null' }); if (r.adult) throw new Error('adulto');
      const melhor = l => ((l || []).filter(i => !i.iso_639_1).sort((x, y) => (y.vote_average - x.vote_average) || (y.width - x.width))[0] || {}).file_path || null; const i = r.images || {};
      return { ...curto({ ...r, media_type: t }), minutos: r.runtime || 0, temporadas: r.number_of_seasons || 0, cartazLimpo: melhor(i.posters), fundoLimpo: melhor(i.backdrops) }; }; }
    else return resposta({ erro: 'rota' }, 404);

    // três memórias: a deste processo, a da Cloudflare e a do navegador (pelo Cache-Control)
    const tem = memoria.get(chave); if (tem && tem.ate > Date.now()) return resposta(tem.corpo, 200, vale);
    const guardado = typeof caches !== 'undefined' && caches.default, ficha = new Request('https://memoria.quasar/' + encodeURIComponent(chave));
    try { const r = guardado && await guardado.match(ficha); if (r) { const corpo = await r.text(); return resposta(corpo, 200, vale); } } catch (e) {}
    let corpo; try { corpo = JSON.stringify({ itens: await buscar() }); } catch (e) { if (tem) return resposta(tem.corpo, 200, 60); return resposta({ erro: 'catalogo' }, 502); }
    memoria.set(chave, { corpo, ate: Date.now() + vale * 1000 }); if (memoria.size > 300) memoria.delete(memoria.keys().next().value);
    if (guardado) { const p = guardado.put(ficha, new Response(corpo, { headers: { 'Cache-Control': `public, max-age=${vale}` } })).catch(() => 0); ctx && ctx.waitUntil ? ctx.waitUntil(p) : await p; }
    return resposta(corpo, 200, vale);
  }
};
