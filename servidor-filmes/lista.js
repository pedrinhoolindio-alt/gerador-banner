import { texto, genero, nota, anoDe, abrirLinha } from './limpar.js';
// Lê o catálogo de filmes e séries da lista do Quasar Play e devolve só o que o banner usa.
// Endereço, usuário e senha vêm de segredos (LISTA_ENDERECO, LISTA_USUARIO, LISTA_SENHA). Nada daqui devolve link de vídeo nem canal ao vivo.
const FORA = /adult|\bxxx\b|\+ ?18|18 ?\+|\bhot\b|er[oó]tic|porn|\bsexo?\b|canais|24 ?h/i;
// aceita só o servidor (com ou sem http) ou o link inteiro da lista: fica apenas o servidor
export function servidor(v) { v = String(v || '').trim(); if (!v) return ''; if (!/^https?:\/\//i.test(v)) v = 'http://' + v; try { const u = new URL(v); if (!u.hostname) return ''; return u.origin + u.pathname.replace(/\/(get|player_api|xmltv|panel_api)\.php$/i, '').replace(/\/c\/?$/, '').replace(/\/+$/, ''); } catch (e) { return ''; } }
const ehNumero = h => /^[\d.]+$/.test(h) || h.includes(':'), raiz = h => ehNumero(h) ? h : h.split('.').slice(/\.(com|net|org|co|gov)\.[a-z]{2}$/.test(h) ? -3 : -2).join('.');
// sites de imagem conhecidos do público. O nome de qualquer outro não aparece no registro
const CONHECIDOS = /(^|\.)(tmdb\.org|themoviedb\.org|imgur\.com|media-amazon\.com|fanart\.tv|thetvdb\.com|wikimedia\.org|justwatch\.com|ibb\.co|postimg\.cc|imgbb\.com|mzstatic\.com|nflxso\.net|googleusercontent\.com|cloudinary\.com|mlstatic\.com|filmaffinity\.com|imdb\.com)$/i;

export function abrirLista(env, buscarWeb = fetch) {
  const bases = String(env.LISTA_ENDERECO || '').split(/[,\s]+/).map(servidor).filter(Boolean).slice(0, 4), segredos = [env.LISTA_USUARIO, env.LISTA_SENHA].map(s => String(s || '').trim());
  const pronta = bases.length > 0 && segredos.every(Boolean), hosts = bases.map(b => { try { return new URL(b).hostname; } catch (e) { return ''; } }), proibidos = [...new Set(segredos.filter(Boolean).flatMap(x => [x, encodeURIComponent(x)]))], vaza = s => proibidos.some(x => s.includes(x));
  const daLista = h => hosts.some(x => x && raiz(x) === raiz(h)), motivo = { ultimo: '' }; // o servidor da lista, ou outro nome do mesmo dono
  // dentro de um mesmo pedido do site, uma consulta por vez. Quantos pedidos andam juntos é o site que segura (catalogo.js). Se o servidor mandar esperar pouco, tentamos mais uma vez
  const dorme = ms => new Promise(f => setTimeout(f, ms)), respiro = env.RESPIRO == null ? 60 : +env.RESPIRO; const fila = []; let ocupado = false;
  const pedir = (acao, extra) => new Promise((ok, no) => { fila.push({ acao, extra, ok, no }); andar(); });
  async function andar() { if (ocupado) return; ocupado = true; while (fila.length) { const q = fila.shift(); try { q.ok(await pedirAgora(q.acao, q.extra)); } catch (e) { q.no(e); } await dorme(respiro); } ocupado = false; }
  async function pedirAgora(acao, extra = {}, vez = 0) { motivo.ultimo = ''; motivo.espera = 0; const p = new URLSearchParams({ username: segredos[0], password: segredos[1], action: acao, ...extra });
    for (const b of bases) { try { const r = await buscarWeb(`${b}/player_api.php?${p}`, { headers: { Accept: 'application/json', 'User-Agent': 'QuasarStudio/1.0' }, signal: AbortSignal.timeout(12000) }); if (!r.ok) { motivo.ultimo = 'resposta ' + r.status; motivo.espera = Math.min(600, parseInt(r.headers.get('retry-after')) || 0); motivo.porta = /cloudflare/i.test(r.headers.get('server') || '') ? 'Cloudflare' : 'servidor da lista'; continue; } const j = await r.json(); if (j && j.user_info && j.user_info.auth === 0) { motivo.ultimo = 'acesso recusado'; continue; } return j; } catch (e) { motivo.ultimo = e && e.name === 'TimeoutError' ? 'demorou demais' : e instanceof SyntaxError ? 'resposta que não é da lista' : 'sem conexão'; } }
    if (!vez && motivo.ultimo === 'resposta 429' && motivo.espera <= 5) { await dorme((motivo.espera || 2) * 1000); return pedirAgora(acao, extra, 1); }
    throw new Error('lista'); } // sem o endereço na mensagem
  const origemDaImagem = u => { try { const x = new URL(String(u)); return hosts.includes(x.hostname) ? (bases.some(b => new URL(b).host === x.host) ? 'servidor da própria lista' : 'servidor da própria lista, em outra porta') : daLista(x.hostname) ? 'outro endereço do dono da lista' : ehNumero(x.hostname) ? 'endereço numérico' : CONHECIDOS.test(x.hostname) ? x.hostname : 'outro site, nome escondido'; } catch (e) { return ''; } };
  // imagem de fora: o endereço dela, com a marca "fora:". Imagem guardada no servidor da lista: só o caminho, para o endereço da lista não aparecer.
  // do TMDB vai só o nome do arquivo, com a marca "tmdb:". Pelas marcas o index.js tira todas as capas de quem não é dono
  const TMDB = 'https://image.tmdb.org/t/p/';
  function imagem(u) { if (typeof u === 'string' && u.startsWith(TMDB)) { const f = u.slice(u.indexOf('/', TMDB.length)); return /^\/[\w-]{5,60}\.(jpg|png|webp)$/i.test(f) && !vaza(f) ? 'tmdb:' + f : null; } let x; try { x = new URL(String(u || '')); } catch (e) { return null; } if (!/^https?:$/.test(x.protocol) || x.username || x.password || vaza(x.href)) return null;
    if (hosts.includes(x.hostname)) return caminhoServe(x.pathname) ? 'lista:' + x.pathname : null; if (daLista(x.hostname) || ehNumero(x.hostname)) return null;
    if (/(^|\.)(tmdb|themoviedb)\.org$/i.test(x.hostname)) { const f = x.pathname.match(/\/[\w-]{5,60}\.(jpg|jpeg|png|webp)$/i); return f ? 'tmdb:' + f[0] : null; }
    return 'fora:' + x.href; }
  const caminhoServe = p => /^\/[\w\-./%~+@ ]{1,300}\.(jpe?g|png|webp)$/i.test(p) && !p.includes('..') && !/%2e|%2f|%5c/i.test(p) && !vaza(p);
  const fundoDe = i => imagem(Array.isArray(i.backdrop_path) ? i.backdrop_path[0] : i.backdrop_path), dataDe = i => i.releaseDate || i.releasedate || i.release_date || '', notaDe = i => i.rating && i.rating !== '0' ? i.rating : (parseFloat(i.rating_5based) || 0) * 2;
  const ehSerie = t => t === 'serie';
  const categoriasDe = async t => { const l = await pedir(ehSerie(t) ? 'get_series_categories' : 'get_vod_categories'); return (Array.isArray(l) ? l : []).map(c => ({ id: String(c.category_id), tipo: t, nome: texto(c.category_name, 60) })).filter(c => /^\d{1,9}$/.test(c.id) && c.nome && !FORA.test(c.nome)); }, categorias = async () => (await Promise.all(['filme', 'serie'].map(categoriasDe))).flat();
  // o plano grátis dá pouco tempo de conta por pedido: aqui só escolhemos os campos, e o aparelho limpa os textos (limpar.js)
  const cru = (v, n) => { v = typeof v === 'string' ? v : v == null ? '' : Array.isArray(v) ? v.join(', ') : String(v); if (v.length > n) v = v.slice(0, n); return v.includes('//') ? texto(v, n) : v; };
  async function categoria(tipo, id) { const s = ehSerie(tipo), l = await pedir(s ? 'get_series' : 'get_vod_streams', { category_id: id }), o = []; if (!Array.isArray(l)) return o;
    for (const x of l) { if (x.is_adult && String(x.is_adult) !== '0') continue; const n = +(s ? x.series_id : x.stream_id) || 0, nome = cru(x.name || x.title, 160); if (!n || !nome) continue; const y = [n, nome, notaDe(x), +(x.added || x.last_modified) || 0, imagem(x.stream_icon || x.cover)]; if (s || x.genre) y.push(cru(x.genre, 80), String(dataDe(x)).slice(0, 10), cru(x.plot, 320), fundoDe(x)); o.push(y); }
    return o; }
  const youtubeId = v => { const s = String(v || '').trim(); if (!s) return ''; if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s; const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : ''; };
  async function titulo(tipo, id) { const s = ehSerie(tipo), r = await pedir(s ? 'get_series_info' : 'get_vod_info', s ? { series_id: id } : { vod_id: id }), i = (r && r.info) || {}, seg = +i.duration_secs || 0, m = String(i.duration || '').match(/^(\d{1,2}):(\d\d)/);
    return { sinopse: texto(i.plot || i.description, 900), genero: genero(i.genre), ano: anoDe(dataDe(i)), nota: nota(notaDe(i)), minutos: s ? 0 : Math.round(seg / 60) || (m ? +m[1] * 60 + +m[2] : 0), temporadas: s ? Object.keys(r.episodes || {}).filter(k => +k > 0).length : 0, cartaz: imagem(i.cover_big || i.movie_image || i.cover), fundo: fundoDe(i), original: texto(i.o_name || i.original_name || '', 140), youtube: youtubeId(i.youtube_trailer || i.trailer) }; }
  async function arquivo(caminho) { for (const b of bases) { try { const r = await buscarWeb(new URL(b).origin + caminho, { redirect: 'manual', signal: AbortSignal.timeout(12000) }); if (r.ok && /^image\/(jpe?g|png|webp)/i.test(r.headers.get('content-type') || '')) return r; } catch (e) {} } return null; }
  return { pronta, motivo, pedir, categorias, categoriasDe, categoria, titulo, arquivo, caminhoServe, origemDaImagem };
}
