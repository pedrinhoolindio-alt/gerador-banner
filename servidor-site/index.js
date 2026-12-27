// Entrega o Quasar Studio só para quem fez login. A entrada (/entrar/) é aberta; todo o resto pede o cookie de acesso, conferido aqui no servidor.
// O cookie é assinado com SESSAO_SEGREDO, que só existe na Cloudflare, e vale 12 horas. Quem libera ou bloqueia é o cadastro no Supabase.
import V from './versao.js'; // montar.mjs escreve
const BASE = 'https://hwstdgykminhggfrkwhn.supabase.co', CHAVE = 'sb_publishable_uS_gYshRI2hjRAgMetdw3A_5vjgBnvi', NOME = '__Host-quasar', VALE = 12 * 3600;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const chaves = new Map, chaveDe = s => { let k = chaves.get(s); if (!k) chaves.set(s, k = crypto.subtle.importKey('raw', new TextEncoder().encode(s), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])); return k; };
const assinar = async (s, t) => b64(await crypto.subtle.sign('HMAC', await chaveDe(s), new TextEncoder().encode(t)));
async function confere(s, valor) { const m = /^([0-9a-f-]{36})\.(\d{10})\.([\w-]{43})$/.exec(valor || ''); if (!m || +m[2] * 1000 < Date.now()) return false;
  const a = Uint8Array.from(atob(m[3].replace(/-/g, '+').replace(/_/g, '/') + '='), c => c.charCodeAt(0)); return crypto.subtle.verify('HMAC', await chaveDe(s), a, new TextEncoder().encode(m[1] + '.' + m[2])); }
const doCookie = req => { const m = new RegExp('(?:^|;\\s*)' + NOME + '=([^;]*)').exec(req.headers.get('Cookie') || ''); return m && m[1]; };
const biscoito = (v, vale) => `${NOME}=${v}; Path=/; Max-Age=${vale}; HttpOnly; Secure; SameSite=Lax`;
const curta = (status, extra = {}) => new Response(null, { status, headers: { 'Cache-Control': 'no-store', ...extra } });

// quem é o dono do passe e se continua liberado
async function cliente(passe, base) { const h = { apikey: CHAVE, Authorization: 'Bearer ' + passe }, pega = async c => { const r = await fetch(base + c, { headers: h, signal: AbortSignal.timeout(8000) }); if (r.status === 401 || r.status === 403) throw 401; if (!r.ok) throw 502; return r.json(); };
  // as duas perguntas vão juntas para o Supabase; o número lido do passe só vale se o Supabase disser que o passe é mesmo dessa pessoa
  let de = ''; try { de = JSON.parse(atob(passe.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; } catch { /* passe estragado */ } if (!/^[0-9a-f-]{36}$/.test(de || '')) throw 401;
  const [{ id }, [c]] = await Promise.all([pega('/auth/v1/user'), pega('/rest/v1/clientes?select=ativo,vence_em&id=eq.' + de)]); if (id !== de) throw 401; if (!c || c.ativo !== true) throw 403; if (c.vence_em && Date.parse(c.vence_em) <= Date.now()) throw 402; return id; }

// sem o cookie, a página do gerador vira esta passagem, que não tem nada dele: quem já entrou neste aparelho renova o acesso aqui mesmo, e os outros vão para a entrada
const PASSAGEM = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Quasar Studio</title><meta name="color-scheme" content="dark"><meta name="theme-color" content="#04070d"><style>html{background:#04070d;color:#fff;font:16px sans-serif}</style></head><body><script>
(()=>{ const ir=()=>location.replace('/entrar/'+location.search+location.hash); if(/(?:type=recovery|convite=|error=)/.test(location.hash+location.search)) return ir(); let s; for(const l of ['localStorage','sessionStorage']) try{ s=s||window[l].getItem('quasar-acesso'); }catch{} if(!s) return ir(); window.quasarPassagem=1;
const a=document.createElement('script'); a.src='/entrar/acesso.js?v=${V}'; a.onerror=ir; a.onload=()=>QuasarAcesso.quem().then(()=>location.reload(),ir); document.head.append(a); })();
</script><noscript><a href="/entrar/" style="color:#fff">Entrar no Quasar Studio</a></noscript></body></html>`;
const passagem = () => new Response(PASSAGEM, { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex' } });

async function sessao(req, env, url) {
  if (req.method === 'GET') return curta(await confere(env.SESSAO_SEGREDO, doCookie(req)) ? 204 : 401);
  const de = req.headers.get('Origin'); if (de && de !== url.origin) return curta(403); // outro site não mexe no cookie: além disto, DELETE e Authorization pedem a licença do navegador, que nunca damos
  if (req.method === 'DELETE') return curta(204, { 'Set-Cookie': biscoito('', 0), 'Clear-Site-Data': '"cache"' });
  if (req.method !== 'POST') return curta(405);
  if (env.LIMITE) { const { success } = await env.LIMITE.limit({ key: req.headers.get('CF-Connecting-IP') || 'sem-ip' }); if (!success) return curta(429); }
  const m = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(req.headers.get('Authorization') || ''); if (!m || m[1].length > 4000) return curta(401);
  try { const t = `${await cliente(m[1], env.SUPABASE || BASE)}.${Math.floor(Date.now() / 1000) + VALE}`; return curta(204, { 'Set-Cookie': biscoito(`${t}.${await assinar(env.SESSAO_SEGREDO, t)}`, VALE) }); }
  catch (e) { return curta(typeof e === 'number' ? e : 502, e === 401 || e === 402 || e === 403 ? { 'Set-Cookie': biscoito('', 0) } : {}); } }

// o iPhone só toca vídeo se o servidor souber entregar um pedaço do arquivo
async function pedaco(req, r) { const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('Range') || ''); if (r.status !== 200 || !m || (!m[1] && !m[2])) return r; const b = await r.arrayBuffer(), n = b.byteLength, de = m[1] ? +m[1] : Math.max(0, n - +m[2]), ate = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1, h = new Headers(r.headers);
  if (de > ate || de >= n) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } }); h.set('Content-Range', `bytes ${de}-${ate}/${n}`); h.set('Content-Length', ate - de + 1); return new Response(b.slice(de, ate + 1), { status: 206, headers: h }); }

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname; if (!env.SESSAO_SEGREDO) return new Response('Site em preparação.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (p === '/sessao') return sessao(req, env, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return curta(405);
    if (p === '/entrar') return Response.redirect(url.origin + '/entrar/', 302);
    const aberta = (/^\/entrar\/[\w./-]*$/.test(p) && !p.includes('..')) || /^\/logo\/[\w-]+\.(svg|png|ico)$/.test(p); // a entrada mostra a logo
    if (!aberta && !await confere(env.SESSAO_SEGREDO, doCookie(req))) return (req.headers.get('Accept') || '').includes('text/html') || p === '/' ? passagem() : curta(401);
    let r = await env.ASSETS.fetch(req); if (/\.mp4$/.test(p)) r = await pedaco(req, r);
    const h = new Headers(r.headers), parado = /\.(webp|avif|woff2|mp4|png|jpe?g|svg)$/.test(p); if (/\.mp4$/.test(p)) h.set('Accept-Ranges', 'bytes');
    // com ?v= o endereço muda a cada versão, então o aparelho pode guardar de vez
    const vale = /\.(js|css)$/.test(p) ? /^\?v=\w+$/.test(url.search) ? '31536000, immutable' : '600, must-revalidate' : parado ? '86400, stale-while-revalidate=604800' : /\.json$/.test(p) ? '600, must-revalidate' : '0, must-revalidate';
    if (r.ok) h.set('Cache-Control', `${aberta ? 'public' : 'private'}, max-age=${vale}`);
    h.set('X-Content-Type-Options', 'nosniff'); h.set('X-Frame-Options', 'DENY'); h.set('Referrer-Policy', 'strict-origin-when-cross-origin'); if (!aberta) h.set('X-Robots-Tag', 'noindex');
    return new Response(r.body, { status: r.status, headers: h });
  }
};
