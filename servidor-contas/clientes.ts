// Quasar Studio: cadastro de clientes, planos e revendedores. Pedro (dono) pode tudo; o revendedor só mexe nos clientes dele e paga em créditos; o convidado usa o link uma vez para criar a própria senha.
// As contas de crédito e de vencimento acontecem no banco (planos.sql), numa operação só.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const SITES = ["https://pedrinhoolindio-alt.github.io", "https://quasar-studio.pedrinhoolindio.workers.dev"];
const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const SEMPRE = "876000h", RUIM = "Não deu certo agora. Tente de novo.";

const resumo = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");
class Recusa extends Error { codigo: number; motivo?: string; constructor(codigo: number, m: string, motivo?: string) { super(m); this.codigo = codigo; this.motivo = motivo; } }
// recusas que o próprio banco dá
const DO_BANCO: Record<string, [number, string]> = { sem_credito: [402, "Créditos insuficientes."], ja_testou: [409, "Este e-mail ou telefone já teve um teste grátis."], nao_achei: [404, "Cadastro não encontrado."], proibido: [403, "Você não pode fazer isso."], pedido: [400, "Pedido inválido."] };
// deno-lint-ignore no-explicit-any
const vale = (r: { data: any; error: any }) => { if (r.error) { const m = DO_BANCO[r.error.message]; if (m) throw new Recusa(m[0], m[1], r.error.message); console.error(r.error); throw new Recusa(500, RUIM); } return r.data; };
// deno-lint-ignore no-explicit-any
type Eu = { id: string; papel: string; revendedor: boolean; [k: string]: any };

async function novoLink(cliente: string) {
  vale(await adm.from("convites").delete().eq("cliente", cliente).is("usado_em", null)); // o link anterior deixa de valer
  const codigo = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  vale(await adm.from("convites").insert({ resumo: await resumo(codigo), cliente }));
  return codigo;
}
// quem está pedindo: o dono ou um revendedor com a conta em dia
async function quem(req: Request, soDono = false): Promise<Eu> {
  const t = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
  const { data } = t ? await adm.auth.getUser(t) : { data: { user: null } };
  if (!data.user) throw new Recusa(401, "Entre de novo.");
  const c = vale(await adm.from("clientes").select("id,papel,ativo,revendedor,vence_em").eq("id", data.user.id).maybeSingle());
  if (!c?.ativo || (c.papel !== "dono" && (soDono || !c.revendedor || (c.vence_em && new Date(c.vence_em) <= new Date())))) throw new Recusa(403, soDono ? "Só o dono pode fazer isso." : "Você não pode fazer isso.");
  return c;
}
// o cadastro em que se vai mexer: o revendedor só enxerga os dele
async function alvo(eu: Eu, id: unknown) {
  if (!/^[0-9a-f-]{36}$/.test(String(id))) throw new Recusa(404, "Cadastro não encontrado.");
  const c = vale(await adm.from("clientes").select("id,papel,ativo,revendedor,de").eq("id", String(id)).maybeSingle());
  if (!c || c.papel === "dono" || (eu.papel !== "dono" && c.de !== eu.id)) throw new Recusa(404, "Cadastro não encontrado."); return c;
}
const PLANOS = ["imagem", "video", "narracao"], meses = (m: unknown) => m === null ? null : [0, 1, 3, 6, 12].includes(m as number) ? m as number : (() => { throw new Recusa(400, "Escolha o período."); })();

async function criar(eu: Eu, p: Record<string, unknown>) {
  const dono = eu.papel === "dono", n = String(p.nome ?? "").trim().slice(0, 80), e = String(p.email ?? "").trim().toLowerCase(), f = String(p.fone ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, ""), antigo = dono && p.plano === undefined && p.fone === undefined, plano = antigo ? "narracao" : String(p.plano ?? "teste"), rev = dono && p.revendedor === true, m = plano === "teste" ? 0 : antigo ? null : meses(p.meses === undefined ? 1 : p.meses); // o Painel antigo só manda nome e e-mail: tudo liberado, como sempre foi
  if (!n) throw new Recusa(400, "Digite o nome.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) || e.length > 254) throw new Recusa(400, "E-mail incompleto. Confira o @ e o final.");
  if (!antigo && !/^[1-9]\d{9,10}$/.test(f)) throw new Recusa(400, "Telefone incompleto. Digite com o DDD.");
  if (plano !== "teste" && !PLANOS.includes(plano)) throw new Recusa(400, "Escolha o plano.");
  if (vale(await adm.from("clientes").select("id").eq("email", e).maybeSingle())) throw new Recusa(409, "Esse e-mail já está cadastrado.");
  // o que daria errado depois é conferido antes de abrir a conta
  if (plano === "teste" && !(dono && p.mesmo === true) && vale(await adm.rpc("ja_testou", { e, f }))) throw new Recusa(409, DO_BANCO.ja_testou[1], "ja_testou");
  if (!dono && plano !== "teste") { const d = vale(await adm.rpc("painel_de", { quem: eu.id })); if (!m || d.eu.creditos < (d.regras.creditos_por_mes[plano] ?? 1) * m) throw new Recusa(402, DO_BANCO.sem_credito[1], "sem_credito"); }
  vale(await adm.rpc("liberar_email", { e }));
  const { data, error } = await adm.auth.admin.createUser({ email: e, email_confirm: true });
  if (error || !data.user) { console.error(error); throw new Recusa(500, "Não consegui cadastrar agora. Tente de novo."); }
  const id = data.user.id, r = await adm.from("clientes").insert({ id, nome: n, email: e, fone: f || null, revendedor: rev, de: dono ? null : eu.id, plano: "imagem", vence_em: new Date().toISOString() }); // nasce vencida: só o plano ou o teste, logo abaixo, abre
  if (r.error) { console.error(r.error); await adm.auth.admin.deleteUser(id); throw new Recusa(500, "Não consegui cadastrar agora. Tente de novo."); }
  try { if (plano === "teste") vale(await adm.rpc("dar_teste", { quem: eu.id, alvo: id, mesmo: dono && p.mesmo === true })); else vale(await adm.rpc("dar_plano", { quem: eu.id, alvo: id, p: plano, m })); }
  catch (x) { await adm.from("clientes").delete().eq("id", id); await adm.auth.admin.deleteUser(id); throw x; }
  if (rev && Number.isInteger(p.creditos) && (p.creditos as number) > 0) vale(await adm.rpc("mexer_creditos", { quem: eu.id, alvo: id, q: p.creditos }));
  return { id, codigo: await novoLink(id) };
}

const acoes: Record<string, (p: Record<string, unknown>, req: Request) => Promise<unknown>> = {
  // público: troca o código do link por uma sessão, uma vez só
  async convite(p) {
    const ruim = new Recusa(410, "Este link já foi usado ou venceu. Peça outro a quem cadastrou você."), codigo = String(p.codigo ?? "");
    if (!/^[\w-]{43}$/.test(codigo)) throw ruim;
    const v = vale(await adm.from("convites").update({ usado_em: new Date().toISOString() }).eq("resumo", await resumo(codigo)).is("usado_em", null).gt("vence_em", new Date().toISOString()).select("cliente,clientes(email,ativo)").maybeSingle());
    if (!v?.clientes?.ativo) throw ruim;
    const g = vale(await adm.auth.admin.generateLink({ type: "recovery", email: v.clientes.email }));
    return { passe: g.properties!.hashed_token };
  },
  async listar(_p, req) { return vale(await adm.rpc("painel_de", { quem: (await quem(req)).id })); },
  async criar(p, req) { return await criar(await quem(req), p); },
  async link(p, req) {
    const c = await alvo(await quem(req), p.id); if (!c.ativo) throw new Recusa(409, "Libere o cliente antes de gerar o link.");
    return { codigo: await novoLink(c.id) };
  },
  async ativo(p, req) {
    const eu = await quem(req), c = await alvo(eu, p.id), v = p.ativo === true, ids = [c.id];
    if (eu.papel === "dono" && c.revendedor && p.clientes === true) ids.push(...vale(await adm.from("clientes").select("id").eq("de", c.id)).map((x: { id: string }) => x.id)); // os clientes dele só entram se Pedro marcar
    for (const id of ids) {
      vale(await adm.from("clientes").update({ ativo: v }).eq("id", id)); vale(await adm.auth.admin.updateUserById(id, { ban_duration: v ? "none" : SEMPRE }));
      if (!v) vale(await adm.from("convites").delete().eq("cliente", id).is("usado_em", null));
    }
    return { ativo: v };
  },
  async plano(p, req) { const eu = await quem(req), c = await alvo(eu, p.id); if (!PLANOS.includes(String(p.plano))) throw new Recusa(400, "Escolha o plano."); return vale(await adm.rpc("dar_plano", { quem: eu.id, alvo: c.id, p: p.plano, m: meses(p.meses) })); },
  async teste(p, req) { const eu = await quem(req, true), c = await alvo(eu, p.id); return { vence_em: vale(await adm.rpc("dar_teste", { quem: eu.id, alvo: c.id, mesmo: true })) }; },
  // devolve o vídeo grátis com narração a quem está em teste
  async narrado(p, req) { const eu = await quem(req, true), c = await alvo(eu, p.id); vale(await adm.from("clientes").update({ teste_videos: 0, teste_som_ate: null }).eq("id", c.id)); return { ok: true }; },
  async revendedor(p, req) { const eu = await quem(req, true), c = await alvo(eu, p.id); if (c.de) throw new Recusa(409, "Este cliente é de um revendedor."); vale(await adm.from("clientes").update({ revendedor: p.valor === true }).eq("id", c.id)); return { revendedor: p.valor === true }; },
  async creditos(p, req) { const eu = await quem(req, true), c = await alvo(eu, p.id), q = Number(p.quantos); if (!Number.isInteger(q) || !q) throw new Recusa(400, "Digite quantos créditos."); return { creditos: vale(await adm.rpc("mexer_creditos", { quem: eu.id, alvo: c.id, q })) }; },
  async extrato(p, req) { const eu = await quem(req), id = p.id && p.id !== eu.id ? (await alvo(eu, p.id)).id : eu.id; return { extrato: vale(await adm.rpc("extrato_de", { alvo: id })) }; },
  // os números do mês, só para Pedro. mes: "2026-12"
  async resumo(p, req) { const eu = await quem(req, true), m = /^20\d\d-(0[1-9]|1[0-2])$/.test(String(p.mes ?? "")) ? `${p.mes}-01` : null; return vale(await adm.rpc("resumo_do_dono", { quem: eu.id, mes: m })); },
  // limite de vídeos por mês em cada plano, só Pedro muda
  async limites(p, req) { const eu = await quem(req, true), n = [p.video, p.narracao, p.narrados]; if (!n.every(Number.isInteger)) throw new Recusa(400, "Digite números inteiros."); return vale(await adm.rpc("mudar_limites", { quem: eu.id, video: n[0], narracao: n[1], narrados: n[2] })); },
  // quanto resta no ElevenLabs: só Pedro vê. A chave fica nos segredos do Supabase; para ler a conta ela precisa da permissão de usuário, só leitura
  async vozes(_p, req) {
    await quem(req, true); const k = Deno.env.get("ELEVENLABS_API_KEY")?.trim(); if (!k) return { falta: "chave" };
    const r = await fetch("https://api.elevenlabs.io/v1/user/subscription", { headers: { "xi-api-key": k }, signal: AbortSignal.timeout(10000) }).catch(() => null), s = await r?.json().catch(() => null);
    if (r?.status === 401 && s?.detail?.status === "missing_permissions") return { falta: "permissao" };
    if (!r?.ok || !(s?.character_limit > 0)) { console.error("elevenlabs", r?.status, s?.detail?.status); throw new Recusa(502, r?.status === 401 ? "A chave do ElevenLabs não foi aceita." : "O ElevenLabs não respondeu agora."); }
    return { usado: s.character_count, total: s.character_limit, renova: s.next_character_count_reset_unix ? new Date(s.next_character_count_reset_unix * 1000).toISOString() : null };
  },
};

Deno.serve(async (req) => {
  const o = req.headers.get("origin") ?? "", h = { "Access-Control-Allow-Origin": SITES.includes(o) ? o : SITES[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST", "Vary": "Origin", "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  try {
    if (req.method !== "POST") throw new Recusa(405, "Pedido inválido.");
    const p = await req.json().catch(() => ({})), f = p && Object.hasOwn(acoes, p.acao) ? acoes[p.acao] : null;
    if (!f) throw new Recusa(400, "Pedido inválido.");
    return new Response(JSON.stringify(await f(p, req)), { headers: h });
  } catch (e) {
    if (!(e instanceof Recusa)) console.error(e);
    return new Response(JSON.stringify({ erro: e instanceof Recusa ? e.message : RUIM, motivo: e instanceof Recusa ? e.motivo : undefined }), { status: e instanceof Recusa ? e.codigo : 500, headers: h });
  }
});
