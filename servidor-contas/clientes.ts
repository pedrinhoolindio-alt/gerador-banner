// Quasar Studio: cadastro de clientes, planos, revendedores/sub-revendedores e API segura de integração com o CRM.
// Pedro (dono) enxerga e controla TODOS os cadastros. O revendedor só mexe nos clientes e sub-revendedores dele, pagando/transferindo do próprio saldo de créditos.
// As contas de crédito, transferência e vencimento acontecem no banco (planos.sql + crm-integracao.sql), numa operação só.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const SITES = ["https://pedrinhoolindio-alt.github.io", "https://quasar-studio.pedrinhoolindio.workers.dev"];
const SITE_CONVITE = (Deno.env.get("QUASAR_SITE_URL") ?? "https://quasar-studio.pedrinhoolindio.workers.dev/entrar/").replace(/\/?$/, "/");
const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const SEMPRE = "876000h", RUIM = "Não deu certo agora. Tente de novo.";

const resumo = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const igualConstante = (a: string, b: string) => {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
const normFone = (v: unknown) => {
  const x = String(v ?? "").replace(/\D/g, "");
  const d = (x.length === 12 || x.length === 13) && x.startsWith("55") ? x.slice(2) : x.replace(/^0+/, "");
  return d.length === 10 && /^[6-9]/.test(d[2]) ? d.slice(0, 2) + "9" + d.slice(2) : d;
};
const normEmail = (v: unknown) => {
  const e = String(v ?? "").trim().toLowerCase();
  const [nome = "", dom = ""] = e.split("@");
  if (!nome || !dom) return e;
  const limpo = nome.split("+")[0];
  return dom === "gmail.com" || dom === "googlemail.com" ? `${limpo.replace(/\./g, "")}@gmail.com` : `${limpo}@${dom}`;
};

class Recusa extends Error { codigo: number; motivo?: string; constructor(codigo: number, m: string, motivo?: string) { super(m); this.codigo = codigo; this.motivo = motivo; } }
// recusas que o próprio banco dá
const DO_BANCO: Record<string, [number, string]> = { sem_credito: [402, "Créditos insuficientes."], ja_testou: [409, "Este e-mail ou telefone já teve um teste grátis."], nao_achei: [404, "Cadastro não encontrado."], proibido: [403, "Você não pode fazer isso."], pedido: [400, "Pedido inválido."], um_nivel: [409, "Quem é cliente de um sub-revendedor não pode ser revendedor."], tem_credito: [409, "Recolha os créditos dele antes de tirar a revenda."], tem_clientes: [409, "Ele ainda tem clientes. Bloqueie o cadastro em vez de tirar a revenda."] };
// deno-lint-ignore no-explicit-any
const vale = (r: { data: any; error: any }) => { if (r.error) { const m = DO_BANCO[r.error.message]; if (m) throw new Recusa(m[0], m[1], r.error.message); console.error(r.error); throw new Recusa(500, RUIM); } return r.data; };
// deno-lint-ignore no-explicit-any
type Eu = { id: string; papel: string; revendedor: boolean; creditos?: number; [k: string]: any };

async function novoLink(cliente: string) {
  vale(await adm.from("convites").delete().eq("cliente", cliente).is("usado_em", null)); // o link anterior deixa de valer
  const codigo = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  vale(await adm.from("convites").insert({ resumo: await resumo(codigo), cliente }));
  return codigo;
}

// autenticação servidor ↔ servidor usada pelo CRM (WhatsApp-CRM-Teste)
function conferirCrm(req: Request) {
  const segredo = Deno.env.get("QUASAR_CRM_API_KEY")?.trim() ?? "";
  if (!segredo) throw new Recusa(503, "Integração do CRM não configurada.");
  const recebido = (req.headers.get("x-quasar-crm-key") ?? "").trim();
  if (!igualConstante(segredo, recebido)) throw new Recusa(401, "Chave do CRM inválida.");
}

// quem está pedindo no painel: o dono ou um revendedor com a conta em dia
async function quem(req: Request, soDono = false): Promise<Eu> {
  const t = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
  const { data } = t ? await adm.auth.getUser(t) : { data: { user: null } };
  if (!data.user) throw new Recusa(401, "Entre de novo.");
  const c = vale(await adm.from("clientes").select("id,papel,ativo,revendedor,vence_em,creditos").eq("id", data.user.id).maybeSingle());
  // o mesmo que pode_revender no banco: com saldo, o revendedor cuida dos clientes mesmo com o próprio plano vencido
  const vencido = !!c?.vence_em && new Date(c.vence_em) <= new Date();
  if (!c?.ativo || (c.papel !== "dono" && (soDono || !c.revendedor))) throw new Recusa(403, soDono ? "Só o dono pode fazer isso." : "Você não pode fazer isso.");
  if (vencido && (c.papel === "dono" || !(c.creditos > 0))) throw new Recusa(403, "Seu plano venceu e os créditos acabaram. Fale com quem cadastrou você.");
  return c;
}

// o cadastro em que se vai mexer: Pedro enxerga TODOS; o revendedor só enxerga os dele
async function alvo(eu: Eu, id: unknown) {
  if (!/^[0-9a-f-]{36}$/.test(String(id))) throw new Recusa(404, "Cadastro não encontrado.");
  const c = vale(await adm.from("clientes").select("id,papel,ativo,revendedor,de,plano,vence_em").eq("id", String(id)).maybeSingle());
  if (!c || c.papel === "dono" || (eu.papel !== "dono" && c.de !== eu.id)) throw new Recusa(404, "Cadastro não encontrado.");
  return c;
}

// garante que ações comerciais automáticas do CRM só afetem clientes diretos do dono (revendedores cobram à parte)
async function alvoDireto(id: unknown) {
  if (!/^[0-9a-f-]{36}$/.test(String(id))) throw new Recusa(404, "Cadastro não encontrado.");
  const c = vale(await adm.from("clientes").select("id,nome,email,fone,papel,ativo,revendedor,de,plano,vence_em").eq("id", String(id)).maybeSingle());
  if (!c || c.papel === "dono") throw new Recusa(404, "Cadastro não encontrado.");
  if (c.de) throw new Recusa(403, "Este cadastro pertence a um revendedor e deve ser tratado com ele.", "cliente_revendedor");
  return c;
}

const PLANOS = ["imagem", "video", "narracao"], meses = (m: unknown) => m === null ? null : [0, 1, 3, 6, 12].includes(m as number) ? m as number : (() => { throw new Recusa(400, "Escolha o período."); })();

async function criar(eu: Eu, p: Record<string, unknown>) {
  const dono = eu.papel === "dono", n = String(p.nome ?? "").trim().slice(0, 80), e = String(p.email ?? "").trim().toLowerCase(), f = normFone(p.fone), antigo = dono && p.plano === undefined && p.fone === undefined, plano = antigo ? "narracao" : String(p.plano ?? "teste"), rev = p.revendedor === true, m = plano === "teste" ? 0 : antigo ? null : meses(p.meses === undefined ? 1 : p.meses), cred = rev && Number.isInteger(p.creditos) && (p.creditos as number) > 0 ? p.creditos as number : 0; // o Painel antigo só manda nome e e-mail: tudo liberado, como sempre foi
  if (!n) throw new Recusa(400, "Digite o nome.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) || e.length > 254) throw new Recusa(400, "E-mail incompleto. Confira o @ e o final.");
  if (!antigo && !/^[1-9]\d{9,10}$/.test(f)) throw new Recusa(400, "Telefone incompleto. Digite com o DDD.");
  if (plano !== "teste" && !PLANOS.includes(plano)) throw new Recusa(400, "Escolha o plano.");
  if (vale(await adm.from("clientes").select("id").eq("email", e).maybeSingle())) throw new Recusa(409, "Esse e-mail já está cadastrado.");
  // o que daria errado depois é conferido antes de abrir a conta
  if (plano === "teste" && !(dono && p.mesmo === true) && vale(await adm.rpc("ja_testou", { e, f }))) throw new Recusa(409, DO_BANCO.ja_testou[1], "ja_testou");
  if (!dono) {
    if (plano !== "teste" && !m) throw new Recusa(400, "Escolha o período.");
    const d = vale(await adm.rpc("painel_de", { quem: eu.id })), custo = plano === "teste" ? 0 : (d.regras.creditos_por_mes[plano] ?? 1) * (m ?? 0);
    if (rev && !d.regras.sub_revenda) throw new Recusa(403, "Você não pode cadastrar revendedores.");
    if (d.eu.creditos < custo + cred) throw new Recusa(402, DO_BANCO.sem_credito[1], "sem_credito");
  }
  vale(await adm.rpc("liberar_email", { e }));
  const { data, error } = await adm.auth.admin.createUser({ email: e, email_confirm: true });
  if (error || !data.user) { console.error(error); throw new Recusa(500, "Não consegui cadastrar agora. Tente de novo."); }
  const id = data.user.id, r = await adm.from("clientes").insert({ id, nome: n, email: e, fone: f || null, revendedor: false, de: dono ? null : eu.id, plano: "imagem", vence_em: new Date().toISOString() }); // nasce vencida: só o plano ou o teste, logo abaixo, abre
  if (r.error) { console.error(r.error); await adm.auth.admin.deleteUser(id); throw new Recusa(500, "Não consegui cadastrar agora. Tente de novo."); }
  // plano, revenda e créditos iniciais entram juntos: se um falhar, nada é gasto e o cadastro é desfeito
  try { vale(await adm.rpc("abrir_conta", { quem: eu.id, alvo: id, p: plano, m, rev, cred, mesmo: dono && p.mesmo === true })); }
  catch (x) { await adm.from("clientes").delete().eq("id", id); await adm.auth.admin.deleteUser(id); throw x; }
  return { id, codigo: await novoLink(id) };
}

async function enviarEmailOtp(email: string, nome: string, codigo: string) {
  const apiKey = Deno.env.get("RESEND_API_KEY")?.trim() ?? "";
  const de = Deno.env.get("EMAIL_REMETENTE")?.trim() || "Quasar Studio <onboarding@resend.dev>";
  if (!apiKey) throw new Recusa(503, "Envio de e-mail OTP não configurado (RESEND_API_KEY).", "sem_provedor_email");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: de,
      to: [email],
      subject: `${codigo} é o seu código de verificação — Quasar Studio`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#070d19;color:#eef4fa;border-radius:12px"><h2 style="margin:0 0 12px;color:#fff">Olá${nome ? ", " + nome.replace(/[<>&]/g, "") : ""}!</h2><p style="color:#b8c7d8;line-height:1.5">Use o código abaixo no WhatsApp para confirmar seu e-mail e liberar seu teste grátis de 3 dias no <strong>Quasar Studio</strong>:</p><div style="margin:20px 0;padding:16px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;background:#101c33;border:1px solid #2b4570;border-radius:10px;color:#fff">${codigo}</div><p style="color:#8fa3b8;font-size:13px">Este código vale por 15 minutos. Se você não pediu um teste, pode ignorar esta mensagem.</p></div>`,
    }),
    signal: AbortSignal.timeout(12000),
  }).catch(() => null);
  if (!r?.ok) {
    console.error("resend", r?.status, await r?.text().catch(() => ""));
    throw new Recusa(502, "Não foi possível enviar o código no e-mail agora. Tente novamente.");
  }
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
  // Pedro marca qualquer cadastro; o revendedor marca só os dele. As regras estão em sub-revenda.sql
  async revendedor(p, req) { const eu = await quem(req), c = await alvo(eu, p.id); return { revendedor: vale(await adm.rpc("marcar_revendedor", { quem: eu.id, alvo: c.id, v: p.valor === true })) }; },
  // Pedro cria e retira créditos; o revendedor passa do próprio saldo para um sub-revendedor dele, ou recolhe
  async creditos(p, req) {
    const eu = await quem(req), c = await alvo(eu, p.id), q = Number(p.quantos); if (!Number.isInteger(q) || !q) throw new Recusa(400, "Digite quantos créditos.");
    if (eu.papel === "dono") return { creditos: vale(await adm.rpc("mexer_creditos", { quem: eu.id, alvo: c.id, q })) };
    const r = vale(await adm.rpc("transferir_creditos", { quem: eu.id, alvo: c.id, q })); return { creditos: r.alvo_creditos, meu_saldo: r.eu_creditos };
  },
  // o revendedor vê o próprio extrato inteiro; o de um sub-revendedor, só o que passou entre os dois
  async extrato(p, req) {
    const eu = await quem(req); if (!p.id || p.id === eu.id) return { extrato: vale(await adm.rpc("extrato_de", { alvo: eu.id })) };
    const c = await alvo(eu, p.id); return { extrato: vale(eu.papel === "dono" ? await adm.rpc("extrato_de", { alvo: c.id }) : await adm.rpc("extrato_entre", { quem: eu.id, alvo: c.id })) };
  },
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

  // ---------- API de integração do CRM (WhatsApp-CRM-Teste) ----------
  async crm_catalogo(_p, req) {
    conferirCrm(req);
    const linhas = vale(await adm.from("regras").select("chave,valor"));
    const regras = Object.fromEntries(linhas.map((x: { chave: string; valor: unknown }) => [x.chave, x.valor]));
    return {
      app: "quasar-studio",
      teste_dias: Number(regras.teste_dias ?? 3),
      teste_narrados: Number(regras.teste_narrados ?? 1),
      precos: regras.precos ?? {},
      preco_credito_centavos: Number(regras.preco_credito_centavos ?? 1000),
      pacotes_creditos: regras.pacotes_creditos ?? [],
      creditos_por_mes: regras.creditos_por_mes ?? { imagem: 1, video: 1, narracao: 1 },
    };
  },

  async crm_consultar(p, req) {
    conferirCrm(req);
    const e = String(p.email ?? "").trim().toLowerCase() || null;
    const f = normFone(p.fone) || null;
    return vale(await adm.rpc("buscar_cliente_crm", { e, f }));
  },

  async crm_enviar_codigo(p, req) {
    conferirCrm(req);
    const n = String(p.nome ?? "").trim().slice(0, 80);
    const e = String(p.email ?? "").trim().toLowerCase();
    const f = normFone(p.fone);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) || e.length > 254) throw new Recusa(400, "E-mail inválido.");
    if (!/^[1-9]\d{9,10}$/.test(f)) throw new Recusa(400, "Telefone inválido (envie com DDD).");
    if (vale(await adm.from("clientes").select("id").eq("email", e).maybeSingle())) throw new Recusa(409, "Este e-mail já está cadastrado.", "ja_cadastrado");
    if (vale(await adm.rpc("ja_testou", { e, f }))) throw new Recusa(409, DO_BANCO.ja_testou[1], "ja_testou");

    // limita reenvio a 1 código por minuto para o mesmo e-mail/fone
    const en = normEmail(e);
    const recente = vale(await adm.from("verificacoes_email").select("id,criado_em").eq("email_norm", en).eq("fone", f).is("usado_em", null).gt("criado_em", new Date(Date.now() - 60_000).toISOString()).order("criado_em", { ascending: false }).limit(1).maybeSingle());
    if (recente) throw new Recusa(429, "Aguarde 1 minuto antes de pedir outro código.");

    const num = (crypto.getRandomValues(new Uint32Array(1))[0] % 900000) + 100000;
    const codigo = String(num);
    const expira = new Date(Date.now() + 15 * 60_000).toISOString();
    vale(await adm.from("verificacoes_email").insert({ email: e, email_norm: en, fone: f, codigo_hash: await resumo(`${en}:${f}:${codigo}`), expira_em: expira }));
    await enviarEmailOtp(e, n, codigo);
    return { enviado: true, expira_em: expira };
  },

  async crm_confirmar_teste(p, req) {
    conferirCrm(req);
    const n = String(p.nome ?? "").trim().slice(0, 80);
    const e = String(p.email ?? "").trim().toLowerCase();
    const f = normFone(p.fone);
    const cod = String(p.codigo ?? "").replace(/\D/g, "");
    if (!n) throw new Recusa(400, "Digite o nome.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) || e.length > 254) throw new Recusa(400, "E-mail inválido.");
    if (!/^[1-9]\d{9,10}$/.test(f)) throw new Recusa(400, "Telefone inválido.");
    if (!/^\d{6}$/.test(cod)) throw new Recusa(400, "Código inválido. Digite os 6 números enviados no e-mail.");

    const en = normEmail(e);
    const reg = vale(await adm.from("verificacoes_email").select("id,codigo_hash,tentativas,expira_em").eq("email_norm", en).eq("fone", f).is("usado_em", null).order("criado_em", { ascending: false }).limit(1).maybeSingle());
    if (!reg || new Date(reg.expira_em) <= new Date()) throw new Recusa(410, "Código vencido. Peça um novo código.", "codigo_vencido");
    if (reg.tentativas >= 5) throw new Recusa(429, "Muitas tentativas. Peça um novo código.", "codigo_bloqueado");

    const esperado = await resumo(`${en}:${f}:${cod}`);
    if (!igualConstante(reg.codigo_hash, esperado)) {
      vale(await adm.from("verificacoes_email").update({ tentativas: reg.tentativas + 1 }).eq("id", reg.id));
      throw new Recusa(400, "Código incorreto. Confira o e-mail e tente novamente.", "codigo_errado");
    }

    if (vale(await adm.from("clientes").select("id").eq("email", e).maybeSingle())) throw new Recusa(409, "Este e-mail já está cadastrado.", "ja_cadastrado");
    if (vale(await adm.rpc("ja_testou", { e, f }))) throw new Recusa(409, DO_BANCO.ja_testou[1], "ja_testou");

    vale(await adm.rpc("liberar_email", { e }));
    const { data, error } = await adm.auth.admin.createUser({ email: e, email_confirm: true });
    if (error || !data.user) { console.error(error); throw new Recusa(500, "Não consegui cadastrar agora. Tente de novo."); }
    const id = data.user.id;
    const r = await adm.from("clientes").insert({ id, nome: n, email: e, fone: f, revendedor: false, de: null, plano: "imagem", vence_em: new Date().toISOString() });
    if (r.error) { console.error(r.error); await adm.auth.admin.deleteUser(id); throw new Recusa(500, "Não consegui cadastrar agora. Tente de novo."); }
    let vence_em: string;
    try {
      vence_em = vale(await adm.rpc("dar_teste", { quem: null, alvo: id, mesmo: false }));
    } catch (x) {
      await adm.from("clientes").delete().eq("id", id);
      await adm.auth.admin.deleteUser(id);
      throw x;
    }
    vale(await adm.from("verificacoes_email").update({ usado_em: new Date().toISOString() }).eq("id", reg.id));
    const codigo_convite = await novoLink(id);
    const dias = vale(await adm.from("regras").select("valor").eq("chave", "teste_dias").maybeSingle())?.valor ?? 3;
    const narrados = vale(await adm.from("regras").select("valor").eq("chave", "teste_narrados").maybeSingle())?.valor ?? 1;
    return { id, codigo_convite, link_acesso: `${SITE_CONVITE}#convite=${codigo_convite}`, vence_em, teste_dias: Number(dias), teste_narrados: Number(narrados) };
  },

  async crm_link(p, req) {
    conferirCrm(req);
    const c = await alvoDireto(p.id);
    if (!c.ativo) throw new Recusa(409, "Cliente está bloqueado.");
    const codigo_convite = await novoLink(c.id);
    return { id: c.id, codigo_convite, link_acesso: `${SITE_CONVITE}#convite=${codigo_convite}` };
  },

  async crm_ativar_plano(p, req) {
    conferirCrm(req);
    const c = await alvoDireto(p.id);
    const plano = String(p.plano ?? "");
    const m = meses(p.meses ?? 1);
    if (!PLANOS.includes(plano) || !m || m < 1) throw new Recusa(400, "Plano ou período inválido.");
    const ref = p.ref ? String(p.ref).slice(0, 120) : null;
    const res = vale(await adm.rpc("dar_plano", { quem: null, alvo: c.id, p: plano, m, r: ref }));
    const centavos = Number(p.centavos ?? 0);
    if (ref && Number.isInteger(centavos) && centavos > 0 && !res?.repetido) {
      const origem = c.plano === "teste" ? "venda" : c.plano === plano ? "renovacao" : "mudanca";
      await adm.from("pagamentos").upsert({ id: ref, origem, cliente: c.id, plano, meses: m, centavos, pago_em: new Date().toISOString() }, { onConflict: "id", ignoreDuplicates: true });
    }
    return { id: c.id, ...res };
  },

  async crm_creditar_revendedor(p, req) {
    conferirCrm(req);
    const c = await alvoDireto(p.id);
    const q = Number(p.creditos ?? p.quantos);
    const ref = String(p.ref ?? "").trim().slice(0, 120);
    if (!Number.isInteger(q) || q < 1 || q > 10000 || !ref) throw new Recusa(400, "Informe quantidade de créditos válida e referência única.");
    if (!c.revendedor) vale(await adm.from("clientes").update({ revendedor: true }).eq("id", c.id));
    const saldo = vale(await adm.rpc("mexer_creditos", { quem: null, alvo: c.id, q, r: ref }));
    const centavos = Number(p.centavos ?? 0);
    if (Number.isInteger(centavos) && centavos > 0) {
      await adm.from("pagamentos").upsert({ id: ref, origem: "credito", cliente: c.id, creditos: q, centavos, pago_em: new Date().toISOString() }, { onConflict: "id", ignoreDuplicates: true });
    }
    return { id: c.id, revendedor: true, creditos: saldo };
  },

  async crm_avisos(_p, req) {
    conferirCrm(req);
    return { clientes: vale(await adm.rpc("clientes_para_aviso")) };
  },

  async crm_nota(p, req) {
    conferirCrm(req);
    const atendimento = String(p.atendimento ?? "").trim().slice(0, 120);
    const nota = Number(p.nota);
    const motivo = p.motivo ? String(p.motivo).trim().slice(0, 1000) : null;
    const fone = normFone(p.fone) || null;
    const cliente = /^[0-9a-f-]{36}$/.test(String(p.cliente_id ?? "")) ? String(p.cliente_id) : null;
    if (!atendimento || !Number.isInteger(nota) || nota < 0 || nota > 10) throw new Recusa(400, "Dados de avaliação inválidos.");
    vale(await adm.from("notas").upsert({ atendimento, nota, motivo, fone, cliente }, { onConflict: "atendimento" }));
    return { ok: true };
  },
};

Deno.serve(async (req) => {
  const o = req.headers.get("origin") ?? "", h = { "Access-Control-Allow-Origin": SITES.includes(o) ? o : SITES[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-quasar-crm-key", "Access-Control-Allow-Methods": "POST", "Vary": "Origin", "Content-Type": "application/json", "Cache-Control": "no-store" };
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
