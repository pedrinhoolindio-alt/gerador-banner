// Arruma o que vem da lista: nome, ano, gênero, nota e sinopse. O servidor manda as linhas quase cruas, para gastar pouco, e quem limpa é o aparelho.
const MARCAS = /\s*[\[(](?:l|pt-?pt|pt-?br|leg|legendad[oa]s?|dub|dublad[oa]s?|dual|nacional|4k|uhd|fhd|hd|hdr|sdr|cam|h\.?26[45]|h[ií]brido|cinema|lan[çc]amento|novo|\d{3,4}p)(?:[ ./|-][^\])]*)?[\])]/gi, FIM = /\s+(?:4k|uhd|fhd|hd|hdr|legendad[oa]|dublad[oa]|dual|cam)$/i;
const NOMES = { amp: '&', quot: '"', apos: "'", lt: '', gt: '', nbsp: ' ' };
export const texto = (v, n) => (v == null ? '' : String(v)).replace(/<[^>]*>/g, ' ').replace(/https?:\/\/\S+/gi, '').replace(/&(?:#(\d{2,5})|(\w{2,4}));/g, (m, c, n) => c ? String.fromCharCode(+c) : n in NOMES ? NOMES[n] : m).replace(/\s+/g, ' ').trim().slice(0, n);

// "Nome do filme (2026) [L] 4K" vira título e ano
export function nomeLimpo(bruto) { let t = texto(bruto, 160).replace(/^(?:[@*•|~_=+-]+\s*)+(?=[\p{L}\p{N}])/u, '').replace(/^L\s+-\s+/, '').replace(/((?:19|20)\d\d)\s*[.,]\s*\)/, '$1)').replace(MARCAS, ''), ano = ''; while (FIM.test(t)) t = t.replace(FIM, ''); const m = t.match(/^(.+?)\s*(?:[(\[]\s*((?:19|20)\d\d)\s*[)\]]|[-–|]\s*((?:19|20)\d\d))$/), n = m && (m[2] || m[3]); if (n && +n <= new Date().getFullYear() + 2) { ano = n; t = m[1].replace(/[\s\-–|]+$/, ''); } while (FIM.test(t)) t = t.replace(FIM, ''); return { titulo: t.trim(), ano }; }

const GENEROS = { 'sci-fi': 'Ficção científica', 'science fiction': 'Ficção científica', 'sci-fi & fantasy': 'Ficção e fantasia', action: 'Ação', 'action & adventure': 'Ação e aventura', adventure: 'Aventura', comedy: 'Comédia', horror: 'Terror', thriller: 'Suspense', mystery: 'Mistério', romance: 'Romance', family: 'Família', kids: 'Infantil', animation: 'Animação', documentary: 'Documentário', war: 'Guerra', 'war & politics': 'Guerra', western: 'Faroeste', music: 'Música', history: 'História', fantasy: 'Fantasia', soap: 'Novela', reality: 'Reality', talk: 'Programa', cinema: '', series: '', serie: '', 'séries': '', filme: '', filmes: '' };
export const genero = g => { const l = texto(Array.isArray(g) ? g.join(', ') : g, 160).split(/[,/|]/).map(x => x.trim()).filter(Boolean); for (const x of l) { const k = x.toLowerCase(), t = k in GENEROS ? GENEROS[k] : x.split(/ & | e /)[0].slice(0, 28); if (t) return t; } return ''; };
export const nota = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return n > 0 && n <= 10 ? Math.round(n * 10) / 10 : 0; };
export const anoDe = d => { const m = /^(?:19|20)\d\d/.exec(texto(d, 12)); return m ? m[0] : ''; };

// linha: [id, nome, nota, entrou, cartaz, gênero, data, sinopse, fundo]
export function abrirLinha(x, tipo) { const n = nomeLimpo(x[1]); return { id: x[0], tipo, titulo: n.titulo, ano: n.ano || anoDe(x[6]), genero: genero(x[5]), nota: nota(x[2]), entrou: x[3] || 0, cartaz: x[4] || null, sinopse: texto(x[7], 320), fundo: x[8] || null }; }
