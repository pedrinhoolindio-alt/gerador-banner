// Lê o catálogo de filmes e séries da lista do Quasar Play e devolve só o que o banner usa.
// Endereço, usuário e senha vêm de segredos (LISTA_ENDERECO, LISTA_USUARIO, LISTA_SENHA). Nada daqui devolve link de vídeo nem canal ao vivo.
const FORA = /adult|\bxxx\b|\+ ?18|18 ?\+|\bhot\b|er[oó]tic|porn|\bsexo?\b|canais|24 ?h/i;
const MARCAS = /\s*[\[(](?:l|leg|legendad[oa]s?|dub|dublad[oa]s?|dual|nacional|4k|uhd|fhd|hd|hdr|sdr|cam|h\.?26[45]|h[ií]brido|cinema|\d{3,4}p)(?:[ ./|-][^\])]*)?[\])]/gi, FIM = /\s+(?:4k|uhd|fhd|hd|hdr|legendad[oa]|dublad[oa]|dual|cam)$/i;
const texto = (v, n) => (v == null ? '' : String(v)).replace(/<[^>]*>/g, ' ').replace(/https?:\/\/\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, n);

// "Nome do filme (2026) [L] 4K" vira título e ano
export function nomeLimpo(bruto) { let t = texto(bruto, 160).replace(MARCAS, ''), ano = ''; while (FIM.test(t)) t = t.replace(FIM, ''); const m = t.match(/^(.+?)\s*(?:[(\[]\s*((?:19|20)\d\d)\s*[)\]]|[-–|]\s*((?:19|20)\d\d))$/), n = m && (m[2] || m[3]); if (n && +n <= new Date().getFullYear() + 2) { ano = n; t = m[1].replace(/[\s\-–|]+$/, ''); } while (FIM.test(t)) t = t.replace(FIM, ''); return { titulo: t.trim(), ano }; }

export function abrirLista(env, buscarWeb = fetch) {
  const bases = String(env.LISTA_ENDERECO || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean).slice(0, 4), segredos = [env.LISTA_USUARIO, env.LISTA_SENHA].map(s => String(s || '').trim());
  const pronta = bases.length > 0 && segredos.every(Boolean), hosts = bases.map(b => { try { return new URL(b).host; } catch (e) { return ''; } }), vaza = s => segredos.some(x => x && (s.includes(x) || s.includes(encodeURIComponent(x))));
  async function pedir(acao, extra = {}) { const p = new URLSearchParams({ username: segredos[0], password: segredos[1], action: acao, ...extra });
    for (const b of bases) { try { const r = await buscarWeb(`${b}/player_api.php?${p}`, { headers: { Accept: 'application/json', 'User-Agent': 'QuasarStudio/1.0' }, signal: AbortSignal.timeout(12000) }); if (!r.ok) continue; const j = await r.json(); if (j && j.user_info && j.user_info.auth === 0) continue; return j; } catch (e) {} }
    throw new Error('lista'); } // sem o endereço na mensagem
  const origemDaImagem = u => { try { const x = new URL(String(u)); return hosts.includes(x.host) ? 'lista' : x.host; } catch (e) { return ''; } };
  // imagem de fora: o endereço dela. Imagem guardada no servidor da lista: só o caminho, para o endereço da lista não aparecer. Do TMDB: fica de fora até haver licença
  function imagem(u) { let x; try { x = new URL(String(u || '')); } catch (e) { return null; } if (!/^https?:$/.test(x.protocol) || x.username || x.password || vaza(x.href)) return null;
    if (hosts.includes(x.host)) return caminhoServe(x.pathname) ? 'lista:' + x.pathname : null;
    if (/(^|\.)(tmdb|themoviedb)\.org$/i.test(x.hostname) && env.CARTAZES_TMDB !== 'sim') return null;
    return x.href; }
  const caminhoServe = p => /^\/[\w\-./%~+@ ]{1,300}\.(jpe?g|png|webp)$/i.test(p) && !p.includes('..') && !/%2e|%2f|%5c/i.test(p) && !vaza(p);
  const nota = i => { const n = parseFloat(String(i.rating ?? '').replace(',', '.')) || (parseFloat(i.rating_5based) || 0) * 2; return n > 0 && n <= 10 ? Math.round(n * 10) / 10 : 0; };
  const genero = g => texto(Array.isArray(g) ? g[0] : g, 80).split(/[,/|&]| e /)[0].trim().slice(0, 28), fundoDe = i => imagem(Array.isArray(i.backdrop_path) ? i.backdrop_path[0] : i.backdrop_path), dataDe = i => { const d = texto(i.releaseDate || i.releasedate || i.release_date, 12); return /^(19|20)\d\d/.test(d) ? d : ''; };
  function curto(x, serie) { const n = nomeLimpo(x.name || x.title), data = dataDe(x); return { id: +(serie ? x.series_id : x.stream_id) || 0, tipo: serie ? 'serie' : 'filme', titulo: n.titulo, ano: n.ano || data.slice(0, 4), genero: genero(x.genre), nota: nota(x), cartaz: imagem(x.stream_icon || x.cover), entrou: +(x.added || x.last_modified) || 0 }; }
  const ehSerie = t => t === 'serie';
  const categorias = async () => (await Promise.all(['filme', 'serie'].map(async t => { const l = await pedir(ehSerie(t) ? 'get_series_categories' : 'get_vod_categories'); return (Array.isArray(l) ? l : []).map(c => ({ id: String(c.category_id), tipo: t, nome: texto(c.category_name, 60) })).filter(c => /^\d{1,9}$/.test(c.id) && c.nome && !FORA.test(c.nome)); }))).flat();
  async function categoria(tipo, id) { const l = await pedir(ehSerie(tipo) ? 'get_series' : 'get_vod_streams', { category_id: id }), vistos = new Set(); return (Array.isArray(l) ? l : []).filter(x => String(x.is_adult || '0') === '0').map(x => curto(x, ehSerie(tipo))).filter(x => x.id && x.titulo && !vistos.has(x.titulo + x.ano) && vistos.add(x.titulo + x.ano)).sort((a, b) => b.entrou - a.entrou); }
  async function titulo(tipo, id) { const s = ehSerie(tipo), r = await pedir(s ? 'get_series_info' : 'get_vod_info', s ? { series_id: id } : { vod_id: id }), i = (r && r.info) || {}, seg = +i.duration_secs || 0, m = String(i.duration || '').match(/^(\d{1,2}):(\d\d)/); const data = dataDe(i);
    return { sinopse: texto(i.plot || i.description, 900), genero: genero(i.genre), ano: data.slice(0, 4), nota: nota(i), minutos: s ? 0 : Math.round(seg / 60) || (m ? +m[1] * 60 + +m[2] : 0), temporadas: s ? Object.keys(r.episodes || {}).filter(k => +k > 0).length : 0, cartaz: imagem(i.cover_big || i.movie_image || i.cover), fundo: fundoDe(i) }; }
  async function arquivo(caminho) { for (const b of bases) { try { const r = await buscarWeb(new URL(b).origin + caminho, { redirect: 'manual', signal: AbortSignal.timeout(12000) }); if (r.ok && /^image\/(jpe?g|png|webp)/i.test(r.headers.get('content-type') || '')) return r; } catch (e) {} } return null; }
  return { pronta, pedir, categorias, categoria, titulo, arquivo, caminhoServe, origemDaImagem };
}
