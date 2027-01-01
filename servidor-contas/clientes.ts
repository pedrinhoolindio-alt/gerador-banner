// Quasar Studio: cadastro de clientes, planos, revendedores/sub-revendedores e API segura de integração com o CRM.
// Pedro (dono) enxerga e controla TODOS os cadastros. O revendedor só mexe nos clientes e sub-revendedores dele, pagando/transferindo do próprio saldo de créditos.
// As contas de crédito, transferência e vencimento acontecem no banco (planos.sql + crm-integracao.sql), numa operação só.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const SITES = ["https://studio.quasaria.com.br", "https://pedrinhoolindio-alt.github.io", "https://quasar-studio.pedrinhoolindio.workers.dev"];
const SITE_CONVITE = (Deno.env.get("QUASAR_SITE_URL") ?? "https://studio.quasaria.com.br/entrar/").replace(/\/?$/, "/");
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
const DO_BANCO: Record<string, [number, string]> = {
  sem_credito: [402, "Créditos insuficientes para este plano."],
  ja_testou: [409, "Este e-mail ou telefone já teve um teste grátis."],
  nao_achei: [404, "Cadastro não encontrado."],
  proibido: [403, "Você não pode fazer isso."],
  pedido: [400, "Pedido inválido."],
  so_dono_revenda: [403, "Somente a Quasar IA pode cadastrar revendedores."],
  nao_revendedor: [403, "Cadastro de revenda inválido. Somente revendedores cadastrados pela Quasar IA podem operar."],
  mensalidade_vencida: [402, "Sua mensalidade está vencida. Renove sua assinatura para voltar a comprar créditos e ativar clientes."],
  sem_aceite_politica: [409, "Aceite a Política de Uso de Revendedores no WhatsApp antes de ativar clientes ou comprar créditos."],
  auto_uso: [403, "Proibido usar crédito de revenda na própria conta, no mesmo telefone/e-mail ou em outro revendedor."],
  duplicado: [409, "Este e-mail ou telefone já possui outro cadastro ativo neste período."],
  plano_nao_liberado: [403, "Este plano ainda não está liberado para a sua revenda."],
  credito_vencido: [402, "Seus créditos venceram e não podem mais ser utilizados."],
  limite_mensal: [429, "Limite mensal de créditos atingido."],
  um_nivel: [409, "Somente a Quasar IA pode cadastrar revendedores."],
  tem_credito: [409, "Recolha os créditos dele antes de tirar a revenda."],
  // compra pelo robô do WhatsApp
  bloqueado: [409, "Este acesso está pausado."],
  cliente_revendedor: [403, "Este cadastro é cuidado por um parceiro."],
  sem_preco: [409, "Esta opção ainda não está à venda."],
  sem_vencimento: [409, "Este cadastro já tem acesso sem prazo."],
  minimo_creditos: [400, "A compra fica abaixo do mínimo de créditos."],
  ja_cadastrado: [409, "Este telefone já tem cadastro."],
  email_em_uso: [409, "Este e-mail já está em uso."],
  tem_clientes: [409, "Ele ainda tem clientes. Bloqueie o cadastro em vez de tirar a revenda."],
};
// deno-lint-ignore no-explicit-any
const vale = (r: { data: any; error: any }) => { if (r.error) { const m = DO_BANCO[r.error.message]; if (m) throw new Recusa(m[0], m[1], r.error.message); console.error(r.error); throw new Recusa(500, RUIM); } return r.data; };
// deno-lint-ignore no-explicit-any
type Eu = { id: string; papel: string; revendedor: boolean; de?: string | null; creditos?: number; [k: string]: any };

async function novoLink(cliente: string, minutos?: number) {
  vale(await adm.from("convites").delete().eq("cliente", cliente).is("usado_em", null)); // o link anterior deixa de valer
  const codigo = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  vale(await adm.from("convites").insert({ resumo: await resumo(codigo), cliente, ...(minutos ? { vence_em: new Date(Date.now() + minutos * 60_000).toISOString() } : {}) }));
  return codigo;
}

// autenticação servidor ↔ servidor usada pelo CRM (WhatsApp-CRM-Teste)
function conferirCrm(req: Request) {
  const segredo = Deno.env.get("QUASAR_CRM_API_KEY")?.trim() ?? "";
  if (!segredo) throw new Recusa(503, "Integração do CRM não configurada.");
  const recebido = (req.headers.get("x-quasar-crm-key") ?? "").trim();
  if (!igualConstante(segredo, recebido)) throw new Recusa(401, "Chave do CRM inválida.");
}

// O CRM que está no ar assina cada pedido com uma chave que só existe no disco dele. Aqui fica a parte pública, que só confere:
// não é segredo e com ela ninguém assina nada. É a que o CRM mostra no registro quando liga ("Chave pública deste CRM").
const CRM_PUBLICA = Deno.env.get("QUASAR_CRM_CHAVE_PUBLICA")?.trim() || "F5VNxQlXm25ohsE9qc3UqQLFF785Ythv5nkkZ6Iw3nw";
const de64 = (t: string) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function conferirAssinatura(req: Request, bruto: string) {
  if (!CRM_PUBLICA) throw new Recusa(503, "Integração do CRM não configurada.", "desligado");
  const [quando = "", assinatura = ""] = (req.headers.get("x-quasar-crm-assinatura") ?? "").split(".");
  const ruim = new Recusa(401, "Assinatura do CRM inválida.", "assinatura");
  if (!/^\d{13}$/.test(quando) || Math.abs(Date.now() - Number(quando)) > 5 * 60_000 || !/^[\w-]{86}$/.test(assinatura)) throw ruim;
  const chave = await crypto.subtle.importKey("raw", de64(CRM_PUBLICA), { name: "Ed25519" }, false, ["verify"]);
  if (!await crypto.subtle.verify({ name: "Ed25519" }, chave, de64(assinatura), new TextEncoder().encode(`quasar-studio.${quando}.${bruto}`))) throw ruim;
}

// quem está pedindo no painel: o dono ou um revendedor cadastrado pelo dono (de IS NULL)
async function quem(req: Request, soDono = false): Promise<Eu> {
  const t = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
  const { data } = t ? await adm.auth.getUser(t) : { data: { user: null } };
  if (!data.user) throw new Recusa(401, "Entre de novo.");
  const c = vale(await adm.from("clientes").select("id,nome,email,fone,papel,ativo,revendedor,de,plano,vence_em,creditos").eq("id", data.user.id).maybeSingle());
  if (!c?.ativo || (c.papel !== "dono" && (soDono || !c.revendedor || c.de !== null))) {
    throw new Recusa(403, soDono ? "Só o dono pode fazer isso." : "Você não pode fazer isso.");
  }
  const vencido = !!c?.vence_em && new Date(c.vence_em) <= new Date();
  if (c.papel === "dono" && vencido) throw new Recusa(403, "Sessão expirada.");
  return c;
}

const MOTIVOS_ALERTA_REVENDA = new Set([
  "auto_uso",
  "duplicado",
  "so_dono_revenda",
  "plano_nao_liberado",
  "credito_vencido",
  "mensalidade_vencida",
]);

function crmWebhookConfig() {
  const url = (Deno.env.get("CRM_WEBHOOK_URL") ?? "").trim();
  const key = (Deno.env.get("QUASAR_CRM_API_KEY") ?? "").trim();
  return { url, key };
}

function crmBaseUrl() {
  const explicit = (Deno.env.get("CRM_BASE_URL") ?? "").trim().replace(/\/+$/, "");
  if (explicit) return explicit;
  const wh = (Deno.env.get("CRM_WEBHOOK_URL") ?? "").trim();
  if (!wh) return "";
  try {
    return new URL(wh).origin;
  } catch {
    return "";
  }
}

async function notificarUsoIndevido(eu: Eu, motivo: string, detalhe?: string) {
  if (eu.papel === "dono" || !MOTIVOS_ALERTA_REVENDA.has(motivo)) return;
  const { url, key } = crmWebhookConfig();
  if (!url || !key) return;
  const alertaId = `${eu.id.slice(0, 8)}:${motivo}:${Math.floor(Date.now() / 600_000)}`;
  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Quasar-Crm-Key": key },
    body: JSON.stringify({
      evento: "alerta_uso_indevido",
      app: "quasar-studio",
      alerta_id: alertaId,
      motivo,
      cliente_id: eu.id,
      nome: eu.nome ?? "Revendedor",
      email: eu.email ?? null,
      fone: eu.fone ?? null,
      detalhe: detalhe ?? null,
    }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => {});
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
  const dono = eu.papel === "dono", n = String(p.nome ?? "").trim().slice(0, 80), e = String(p.email ?? "").trim().toLowerCase(), f = normFone(p.fone), antigo = dono && p.plano === undefined && p.fone === undefined, plano = antigo ? "narracao" : String(p.plano ?? "teste"), rev = p.revendedor === true, m = plano === "teste" ? 0 : antigo ? null : meses(p.meses === undefined ? 1 : p.meses), cred = dono && rev && Number.isInteger(p.creditos) && (p.creditos as number) > 0 ? p.creditos as number : 0; // o Painel antigo só manda nome e e-mail: tudo liberado, como sempre foi
  if (!n) throw new Recusa(400, "Digite o nome.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) || e.length > 254) throw new Recusa(400, "E-mail incompleto. Confira o @ e o final.");
  if (!antigo && !/^[1-9]\d{9,10}$/.test(f)) throw new Recusa(400, "Telefone incompleto. Digite com o DDD.");
  if (plano !== "teste" && !PLANOS.includes(plano)) throw new Recusa(400, "Escolha o plano.");
  if (!dono && rev) {
    await notificarUsoIndevido(eu, "so_dono_revenda", `Tentativa de cadastrar sub-revendedor (${e})`);
    throw new Recusa(403, DO_BANCO.so_dono_revenda[1], "so_dono_revenda");
  }
  if (vale(await adm.from("clientes").select("id").eq("email", e).maybeSingle())) throw new Recusa(409, "Esse e-mail já está cadastrado.");
  // o que daria errado depois é conferido antes de abrir a conta
  if (plano === "teste" && !(dono && p.mesmo === true) && vale(await adm.rpc("ja_testou", { e, f }))) throw new Recusa(409, DO_BANCO.ja_testou[1], "ja_testou");
  if (!dono) {
    if (plano !== "teste" && !m) throw new Recusa(400, "Escolha o período.");
    const d = vale(await adm.rpc("painel_de", { quem: eu.id })), custo = plano === "teste" ? 0 : (d.regras.creditos_por_mes[plano] ?? 1) * (m ?? 0);
    if (d.eu.mensalidade_em_dia === false) {
      await notificarUsoIndevido(eu, "mensalidade_vencida", `Tentativa de cadastrar cliente (${e}) com mensalidade vencida`);
      throw new Recusa(402, DO_BANCO.mensalidade_vencida[1], "mensalidade_vencida");
    }
    if (d.eu.politica_aceita === false) throw new Recusa(409, DO_BANCO.sem_aceite_politica[1], "sem_aceite_politica");
    const saldoPlano = d.eu.creditos_por_plano ? Number(d.eu.creditos_por_plano[plano] ?? 0) : Number(d.eu.creditos ?? 0);
    if (plano !== "teste" && saldoPlano < custo) throw new Recusa(402, DO_BANCO.sem_credito[1], "sem_credito");
  }
  vale(await adm.rpc("liberar_email", { e }));
  const { data, error } = await adm.auth.admin.createUser({ email: e, email_confirm: true });
  if (error || !data.user) { console.error(error); throw new Recusa(500, "Não consegui cadastrar agora. Tente de novo."); }
  const id = data.user.id, r = await adm.from("clientes").insert({ id, nome: n, email: e, fone: f || null, revendedor: false, de: dono ? null : eu.id, plano: "imagem", vence_em: new Date().toISOString() }); // nasce vencida: só o plano ou o teste, logo abaixo, abre
  if (r.error) { console.error(r.error); await adm.auth.admin.deleteUser(id); throw new Recusa(500, "Não consegui cadastrar agora. Tente de novo."); }
  // plano, revenda e créditos iniciais entram juntos: se um falhar, nada é gasto e o cadastro é desfeito
  try { vale(await adm.rpc("abrir_conta", { quem: eu.id, alvo: id, p: plano, m, rev, cred, mesmo: dono && p.mesmo === true })); }
  catch (x) {
    await adm.from("clientes").delete().eq("id", id);
    await adm.auth.admin.deleteUser(id);
    if (!dono && x instanceof Recusa && x.motivo) await notificarUsoIndevido(eu, x.motivo, `Cadastro bloqueado (${e})`);
    throw x;
  }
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

// teste grátis pedido pelo WhatsApp: abre a conta, começa o teste e devolve o link de criar a senha
async function abrirTeste(n: string, e: string, f: string) {
  vale(await adm.rpc("liberar_email", { e }));
  const { data, error } = await adm.auth.admin.createUser({ email: e, email_confirm: true });
  if (error?.code === "email_exists") throw new Recusa(409, "Este e-mail já está cadastrado.", "ja_cadastrado");
  if (error || !data.user) { console.error(error); throw new Recusa(500, "Não consegui cadastrar agora. Tente de novo."); }
  const id = data.user.id;
  const r = await adm.from("clientes").insert({ id, nome: n, email: e, fone: f, revendedor: false, de: null, plano: "imagem", vence_em: new Date().toISOString() });
  if (r.error) { console.error(r.error); await adm.auth.admin.deleteUser(id); throw new Recusa(500, "Não consegui cadastrar agora. Tente de novo."); }
  try {
    return { id, vence_em: vale(await adm.rpc("dar_teste", { quem: null, alvo: id, mesmo: false })) as string };
  } catch (x) {
    await adm.from("clientes").delete().eq("id", id);
    await adm.auth.admin.deleteUser(id);
    throw x;
  }
}
async function entregaDoTeste(id: string, vence_em: string) {
  const codigo_convite = await novoLink(id);
  const dias = vale(await adm.from("regras").select("valor").eq("chave", "teste_dias").maybeSingle())?.valor ?? 3;
  const narrados = vale(await adm.from("regras").select("valor").eq("chave", "teste_narrados").maybeSingle())?.valor ?? 1;
  return { id, codigo_convite, link_acesso: `${SITE_CONVITE}#convite=${codigo_convite}`, vence_em, teste_dias: Number(dias), teste_narrados: Number(narrados) };
}
// ---------- compra pelo robô do WhatsApp (Pedro, 01/01) ----------
// Quem fala com o Mercado Pago é o CRM, que já tem a chave e confere cada pagamento lá. Aqui ficam o preço, a cobrança e a liberação, uma vez só.
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const foneDe = (v: unknown) => { const f = normFone(v); if (!/^[1-9]\d{9,10}$/.test(f)) throw new Recusa(400, "Telefone inválido.", "telefone"); return f; };
const emailDe = (v: unknown) => { const e = String(v ?? "").trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) || e.length > 254) throw new Recusa(400, "E-mail inválido.", "email"); return e; };
const cobranca = (v: unknown) => { if (!ID.test(String(v ?? ""))) throw new Recusa(400, "Pedido inválido.", "pedido"); return String(v); };
const pagamentoId = (v: unknown) => { if (!/^\d{1,30}$/.test(String(v ?? ""))) throw new Recusa(400, "Pedido inválido.", "pedido"); return String(v); };
const inteiro = (v: unknown) => Number.isInteger(v) ? v as number : -1;
// o telefone pode ser velho e estar com outra pessoa: o e-mail volta só com o começo
const esconder = (e: string) => e.replace(/^(.{1,2})[^@]*/, "$1•••");
// deno-lint-ignore no-explicit-any
const doFone = async (f: string): Promise<any> => vale(await adm.rpc("buscar_cliente_crm", { e: null, f })).cliente ?? null;
const emUso = async (e: string) => vale(await adm.rpc("buscar_cliente_crm", { e, f: null })).encontrado || !!vale(await adm.from("clientes").select("id").eq("email", e).maybeSingle());

// Pagou sem ter conta: a conta nasce agora, vencida, e o pagamento logo abaixo abre o plano. Pode ser chamada de novo se cair no meio
async function contaDaCompra(cob: string) {
  const d = vale(await adm.rpc("reservar_conta_nova", { cob }));
  if (!d) { if (vale(await adm.from("cobrancas").select("cliente").eq("id", cob).maybeSingle())?.cliente) return; throw new Recusa(409, "A conta já está sendo aberta.", "em_andamento"); }
  const c = await doFone(d.fone); // abriu um teste, ou foi cadastrado, depois de gerar o Pix
  if (c) { if (c.eh_direto) vale(await adm.rpc("ligar_conta_nova", { cob, conta: c.id })); return; }
  if (await emUso(d.email)) return; // o e-mail virou de outro cadastro: fica para Pedro conferir, sem mexer na conta de ninguém
  vale(await adm.rpc("liberar_email", { e: d.email }));
  const novo = await adm.auth.admin.createUser({ email: d.email, email_confirm: true, app_metadata: { cobranca: cob } }); // a marca só o servidor escreve
  let id = novo.data?.user?.id;
  if (!id && novo.error?.code === "email_exists") {
    id = vale(await adm.rpc("usuario_da_cobranca", { cob })); // caiu no meio da outra vez: só serve o login que esta mesma cobrança criou
    if (!id) return; // o login é de outra pessoa: sem conta e sem link, e o pagamento vai para Pedro conferir
  }
  if (!id) { console.error(novo.error); throw new Recusa(500, RUIM); }
  vale(await adm.from("clientes").insert({ id, nome: d.nome, email: d.email, fone: d.fone, revendedor: false, de: null, plano: "imagem", vence_em: new Date().toISOString() }));
  vale(await adm.rpc("ligar_conta_nova", { cob, conta: id }));
}
const LINK_SENHA_MINUTOS = 30; // link de trocar senha pedido pelo WhatsApp: vale pouco e um de cada vez
const TESTES_POR_DIA = 50; // testes abertos pelo WhatsApp em 24 horas; passou disso, uma pessoa libera

const acoes: Record<string, (p: Record<string, unknown>, req: Request, bruto: string) => Promise<unknown>> = {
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
  async plano(p, req) {
    const eu = await quem(req), c = await alvo(eu, p.id);
    if (!PLANOS.includes(String(p.plano))) throw new Recusa(400, "Escolha o plano.");
    try {
      return vale(await adm.rpc("dar_plano", { quem: eu.id, alvo: c.id, p: p.plano, m: meses(p.meses) }));
    } catch (x) {
      if (eu.papel !== "dono" && x instanceof Recusa && x.motivo) {
        await notificarUsoIndevido(eu, x.motivo, `Ativação bloqueada para cliente ${c.id.slice(0, 8)} (${String(p.plano)})`);
      }
      throw x;
    }
  },
  async teste(p, req) { const eu = await quem(req, true), c = await alvo(eu, p.id); return { vence_em: vale(await adm.rpc("dar_teste", { quem: eu.id, alvo: c.id, mesmo: true })) }; },
  // devolve o vídeo grátis com narração a quem está em teste
  async narrado(p, req) { const eu = await quem(req, true), c = await alvo(eu, p.id); vale(await adm.from("clientes").update({ teste_videos: 0, teste_som_ate: null }).eq("id", c.id)); return { ok: true }; },
  // Somente o dono cadastra/desmarca revendedores (decisão Pedro 27/12)
  async revendedor(p, req) { const eu = await quem(req, true), c = await alvo(eu, p.id); return { revendedor: vale(await adm.rpc("marcar_revendedor", { quem: eu.id, alvo: c.id, v: p.valor === true })) }; },
  // Somente o dono adiciona ou estorna/retira créditos por plano (P1/P2/P3)
  async creditos(p, req) {
    const eu = await quem(req, true), c = await alvo(eu, p.id), q = Number(p.quantos);
    const plano = p.plano ? String(p.plano) : "imagem";
    if (!Number.isInteger(q) || !q) throw new Recusa(400, "Digite quantos créditos.");
    if (!PLANOS.includes(plano)) throw new Recusa(400, "Escolha o plano dos créditos.");
    return vale(await adm.rpc("mexer_creditos_plano", { quem: eu.id, alvo: c.id, p: plano, q }));
  },
  // Somente o dono libera quais planos (P1/P2/P3) e limite mensal o revendedor pode usar
  async config_revenda(p, req) {
    const eu = await quem(req, true), c = await alvo(eu, p.id);
    const planos = Array.isArray(p.planos) ? p.planos.map(String).filter((x) => PLANOS.includes(x)) : ["imagem"];
    const limite = p.limite === null || p.limite === undefined || p.limite === "" ? null : Number(p.limite);
    if (limite !== null && (!Number.isInteger(limite) || limite < 0)) throw new Recusa(400, "Limite mensal inválido.");
    return vale(await adm.rpc("configurar_revendedor", { quem: eu.id, alvo: c.id, planos: planos.length ? planos : ["imagem"], limite }));
  },
  // o revendedor vê apenas o próprio extrato; o dono vê o de qualquer conta
  async extrato(p, req) {
    const eu = await quem(req); if (!p.id || p.id === eu.id) return { extrato: vale(await adm.rpc("extrato_de", { alvo: eu.id })) };
    if (eu.papel !== "dono") throw new Recusa(403, "Só o dono pode ver o extrato de outra conta.");
    const c = await alvo(eu, p.id); return { extrato: vale(await adm.rpc("extrato_de", { alvo: c.id })) };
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

  // Ponte segura do WhatsApp no Admin do Quasar Studio (só o dono). O revendedor não entra: ele mesmo digita o telefone dos clientes dele,
  // então bastaria cadastrar o número de outra pessoa para ler a conversa dela
  async whatsapp(p, req) {
    const eu = await quem(req, true);
    const base = crmBaseUrl();
    const key = (Deno.env.get("QUASAR_CRM_API_KEY") ?? "").trim();
    if (!base || !key) return { nao_configurado: true, erro: "Conecte CRM_WEBHOOK_URL e QUASAR_CRM_API_KEY no Supabase para gerir o WhatsApp aqui." };
    const op = String(p.op ?? "");
    const callCrm = async (path: string, method = "GET", body?: Record<string, unknown>) => {
      const r = await fetch(`${base}/api/apps/quasar-studio/inbox${path}`, {
        method,
        headers: { "Content-Type": "application/json", "X-Quasar-Crm-Key": key },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15000),
      }).catch(() => null);
      if (!r) throw new Recusa(502, "Não foi possível conectar ao servidor do WhatsApp agora.");
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Recusa(r.status, data?.error || "Falha ao falar com o WhatsApp.");
      return data;
    };
    const cid = String(p.conversationId ?? "").trim();
    if (op === "listar") {
      return await callCrm("/conversations");
    }
    if (op === "mensagens") {
      if (!cid) throw new Recusa(400, "Informe a conversa.");
      return await callCrm(`/conversations/${encodeURIComponent(cid)}/messages`);
    }
    if (op === "midia") {
      const mid = String(p.mediaId ?? "").trim();
      if (!/^[a-zA-Z0-9._-]{4,80}$/.test(mid)) throw new Recusa(400, "Mídia inválida.");
      return await callCrm(`/media/${encodeURIComponent(mid)}`);
    }
    if (op === "enviar") {
      return await callCrm("/send", "POST", {
        conversationId: cid || undefined,
        phone: p.phone,
        text: p.text,
        media: p.media,
        pauseBot: p.pauseBot !== false,
        actor: eu.nome || eu.email || eu.id,
      });
    }
    if (op === "robo") {
      if (!cid) throw new Recusa(400, "Informe a conversa.");
      return await callCrm(`/conversations/${encodeURIComponent(cid)}/bot`, "POST", {
        paused: p.paused === true,
        actor: eu.nome || "Pedro",
      });
    }
    if (op === "meta") {
      if (!cid) throw new Recusa(400, "Informe a conversa.");
      return await callCrm(`/conversations/${encodeURIComponent(cid)}/meta`, "PUT", {
        tags: Array.isArray(p.tags) ? p.tags : undefined,
        funnelStage: typeof p.funnelStage === "string" ? p.funnelStage : undefined,
      });
    }
    if (op === "agendados") {
      return await callCrm("/scheduled");
    }
    if (op === "agendar") {
      return await callCrm("/scheduled", "POST", {
        conversationId: cid || undefined,
        phone: p.phone,
        text: p.text,
        sendAt: p.sendAt,
        actor: eu.nome || "Pedro",
      });
    }
    if (op === "cancelar_agendamento") {
      const sid = String(p.id ?? "").trim();
      if (!sid) throw new Recusa(400, "Informe o agendamento.");
      return await callCrm(`/scheduled/${encodeURIComponent(sid)}`, "DELETE");
    }
    throw new Recusa(400, "Operação de WhatsApp inválida.");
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
      preco_credito_centavos: Number(regras.preco_credito_centavos) || null,
      precos_creditos_centavos: regras.precos_creditos_centavos ?? null,
      politica_revenda_versao: String(regras.politica_revenda_versao ?? "1.0"),
      creditos_validade_dias: Number(regras.creditos_validade_dias ?? 90),
      creditos_minimo_compra: Number(regras.creditos_minimo_compra ?? 10),
      pacotes_creditos: regras.pacotes_creditos ?? [],
      creditos_por_mes: regras.creditos_por_mes ?? { imagem: 1, video: 1, narracao: 1 },
    };
  },

  async crm_aceitar_politica(p, req) {
    conferirCrm(req);
    const c = await alvoDireto(p.id ?? p.cliente_id);
    if (!c.revendedor) throw new Recusa(403, DO_BANCO.nao_revendedor[1], "nao_revendedor");
    const versao = String(p.versao ?? "1.0").trim().slice(0, 20);
    const fone = normFone(p.fone ?? c.fone) || null;
    return vale(await adm.rpc("registrar_aceite_politica", { alvo: c.id, versao, fone }));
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

    const { id, vence_em } = await abrirTeste(n, e, f);
    vale(await adm.from("verificacoes_email").update({ usado_em: new Date().toISOString() }).eq("id", reg.id));
    return await entregaDoTeste(id, vence_em);
  },

  // Teste liberado sozinho pelo robô do WhatsApp (pedido de Pedro, 01/01). Sem código por e-mail: o telefone vem da conversa do WhatsApp,
  // que já prova de quem é. Só entra com a assinatura do CRM; a chave x-quasar-crm-key não abre esta porta.
  // conferir: true só diz se este telefone pode testar, antes de pedir o e-mail à pessoa.
  async crm_abrir_teste(p, req, bruto) {
    await conferirAssinatura(req, bruto);
    const f = normFone(p.fone);
    if (!/^[1-9]\d{9,10}$/.test(f)) throw new Recusa(400, "Telefone inválido.", "telefone");
    const achado = vale(await adm.rpc("buscar_cliente_crm", { e: null, f })), c = achado.cliente;
    if (achado.encontrado) {
      // pediu de novo antes de criar a senha (o link se perdeu, ou a resposta não chegou ao CRM): mesma conta, link novo
      const doRobo = c.eh_direto && c.situacao === "teste" && !c.senha_criada
        && vale(await adm.from("extrato").select("id").eq("cliente", c.id).eq("tipo", "teste").is("por", null).limit(1).maybeSingle());
      if (doRobo) return { situacao: "liberado", repetido: true, nome: c.nome, email: c.email, ...await entregaDoTeste(c.id, c.vence_em) };
      throw new Recusa(409, "Este telefone já tem cadastro.", "ja_cadastrado");
    }
    if (achado.ja_testou) throw new Recusa(409, DO_BANCO.ja_testou[1], "ja_testou");
    const hoje = await adm.from("extrato").select("id", { count: "exact", head: true }).eq("tipo", "teste").is("por", null).gt("em", new Date(Date.now() - 24 * 3600_000).toISOString());
    vale(hoje);
    if ((hoje.count ?? 0) >= TESTES_POR_DIA) throw new Recusa(429, "Limite de testes do dia.", "limite_dia");
    if (p.conferir === true) return { situacao: "pode" };

    const n = String(p.nome ?? "").trim().slice(0, 80), e = String(p.email ?? "").trim().toLowerCase();
    if (!n) throw new Recusa(400, "Digite o nome.", "nome");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) || e.length > 254) throw new Recusa(400, "E-mail inválido.", "email");
    // nada do dono do e-mail volta para quem digitou: só que ele está em uso
    const emUso = new Recusa(409, "Este e-mail já está em uso.", "email_em_uso");
    if (vale(await adm.from("clientes").select("id").eq("email", e).maybeSingle())) throw emUso;
    const doEmail = vale(await adm.rpc("buscar_cliente_crm", { e, f: null }));
    if (doEmail.encontrado || doEmail.ja_testou) throw emUso;
    try {
      const { id, vence_em } = await abrirTeste(n, e, f);
      return { situacao: "liberado", nome: n, email: e, ...await entregaDoTeste(id, vence_em) };
    } catch (x) { throw x instanceof Recusa && x.motivo === "ja_cadastrado" ? emUso : x; }
  },

  // Tudo que o robô precisa saber deste telefone, e os preços de hoje
  async crm_conta(p, req, bruto) {
    await conferirAssinatura(req, bruto);
    const f = foneDe(p.fone), c = await doFone(f), linhas = vale(await adm.from("regras").select("chave,valor"));
    const regras = Object.fromEntries(linhas.map((x: { chave: string; valor: unknown }) => [x.chave, x.valor]));
    return {
      precos: regras.precos ?? {}, videos_mes: regras.videos_mes ?? {}, narrados_mes: regras.narrados_mes ?? 30,
      credito: { precos: regras.precos_creditos_centavos ?? {}, minimo: Number(regras.creditos_minimo_compra ?? 10), maximo: 100, validade_dias: Number(regras.creditos_validade_dias ?? 90) },
      politica_versao: String(regras.politica_revenda_versao ?? "1.0"),
      conta: !c ? null : {
        tipo: !c.eh_direto ? "de_parceiro" : c.revendedor ? "parceiro" : "cliente", nome: c.nome, email: esconder(c.email), parceiro: c.eh_direto ? null : c.revendedor_pai,
        plano: c.plano, vence_em: c.vence_em, situacao: c.situacao, senha_criada: c.senha_criada,
        ...(c.revendedor ? { planos_revenda: c.planos_revenda, mensalidade_em_dia: c.mensalidade_em_dia, politica_aceita: c.politica_aceita, creditos: c.creditos, creditos_por_plano: c.creditos_por_plano, creditos_valem_ate: c.creditos_valem_ate } : {}),
      },
    };
  },
  // Plano para o dono do telefone, com ou sem conta, ou créditos para o parceiro. so_ver: mostra valor e vencimento e não cria nada
  async crm_comprar(p, req, bruto) {
    await conferirAssinatura(req, bruto);
    const f = foneDe(p.fone), c = await doFone(f), plano = String(p.plano ?? ""), m = inteiro(p.meses), creditos = p.tipo === "creditos";
    if (!PLANOS.includes(plano)) throw new Recusa(400, "Escolha o plano.", "pedido");
    if (!creditos && ![1, 3, 6, 12].includes(m)) throw new Recusa(400, "Escolha o período.", "pedido");
    if (c && !c.eh_direto) throw new Recusa(403, DO_BANCO.cliente_revendedor[1], "cliente_revendedor");
    if (!c && creditos) throw new Recusa(403, DO_BANCO.nao_revendedor[1], "nao_revendedor");
    const nome = String(p.nome ?? "").trim().slice(0, 80), e = c ? null : emailDe(p.email);
    if (!c && !nome) throw new Recusa(400, "Digite o nome.", "nome");
    if (e && (await emUso(e) || vale(await adm.rpc("login_existe", { e })))) throw new Recusa(409, DO_BANCO.email_em_uso[1], "email_em_uso");
    const vence_previsto = creditos ? null : vale(await adm.rpc("previsao_plano", { alvo: c?.id ?? null, p: plano, m }));
    const resta = !creditos && c && c.situacao === "ativo" && c.vence_em, volta = { vence_previsto, renova: !!resta && c.plano === plano, muda: !!resta && c.plano !== plano };
    if (p.so_ver === true) {
      if (c?.situacao === "bloqueado") throw new Recusa(409, DO_BANCO.bloqueado[1], "bloqueado");
      if (c && !creditos && !c.vence_em) throw new Recusa(409, DO_BANCO.sem_vencimento[1], "sem_vencimento");
      const precos = vale(await adm.from("regras").select("valor").eq("chave", "precos").maybeSingle())?.valor;
      return { ...volta, valor_centavos: creditos ? null : Math.round(Number(precos?.[plano]?.[m]) * 100) || null };
    }
    const b = vale(c ? await adm.rpc("abrir_cobranca", { alvo: c.id, t: creditos ? "creditos" : "plano", p: plano, m: creditos ? null : m, q: creditos ? inteiro(p.creditos) : null }) : await adm.rpc("abrir_cobranca_nova", { n: nome, e, f, p: plano, m }));
    return { ...volta, cobranca: b.id, valor_centavos: b.centavos, plano: b.plano, meses: b.meses, creditos: b.creditos, expira_em: b.expira_em, pix: b.pix, pagador: { nome: b.nome, email: b.email } };
  },
  async crm_guardar_pix(p, req, bruto) {
    await conferirAssinatura(req, bruto);
    const cob = cobranca(p.cobranca), mp = pagamentoId(p.pagamento_id), codigo = String(p.pix_copia_cola ?? "");
    if (codigo.length < 20 || codigo.length > 2000) throw new Recusa(400, "Pedido inválido.", "pedido");
    // o link do cartão é da mesma cobrança. Só vale endereço do próprio Mercado Pago
    const link = String(p.link_cartao ?? ""), preferencia = String(p.preferencia ?? ""), cartao = /^https:\/\/(www|sandbox)\.mercadopago\.com(\.br)?\/\S{1,400}$/.test(link) && /^[\w-]{5,100}$/.test(preferencia);
    if (!vale(await adm.rpc("guardar_pix", { cob, mp, dados: { pix_copia_cola: codigo, pagamento_id: mp, ...(cartao ? { link_cartao: link, preferencia, parcelas: Math.min(12, Math.max(1, inteiro(p.parcelas) || 1)) } : {}) } }))) throw new Recusa(409, "Esta cobrança já tem outro Pix.", "pedido");
    vale(await adm.from("cobrancas").update({ conversa: String(p.conversa ?? "").slice(0, 200) || null }).eq("id", cob));
    return { ok: true, cartao };
  },
  // O que o Mercado Pago respondeu ao CRM sobre um pagamento. Valor e cobrança são conferidos no banco, e o mesmo pagamento não libera duas vezes
  async crm_pagamento(p, req, bruto) {
    await conferirAssinatura(req, bruto);
    const cob = cobranca(p.cobranca), mp = pagamentoId(p.pagamento_id), valor = inteiro(p.valor_centavos), como = String(p.situacao ?? "");
    if (["refunded", "charged_back", "in_mediation"].includes(como)) { vale(await adm.rpc("devolver_pagamento", { cob, mp, como: como === "refunded" ? "devolucao" : "contestacao", valor })); return { situacao: como }; }
    if (["cancelled", "rejected", "expired"].includes(como)) { vale(await adm.rpc("encerrar_cobranca", { cob, como: como === "expired" ? "vencida" : "cancelada", mp })); return { situacao: como }; }
    if (como !== "approved") return { situacao: como };
    const b = vale(await adm.from("cobrancas").select("cliente,novo,centavos,mp_id,estado,pix").eq("id", cob).maybeSingle());
    if (b && !b.cliente && b.novo && b.centavos === valor && p.moeda === "BRL" && (!b.mp_id || b.mp_id === mp || b.pix?.link_cartao) && b.estado !== "paga") await contaDaCompra(cob);
    const r = vale(await adm.rpc("receber_pagamento", { cob, mp, valor, moeda: p.moeda ?? null, em: p.aprovado_em ?? new Date().toISOString() }));
    if (inteiro(p.devolvido_centavos) > 0) vale(await adm.rpc("devolver_pagamento", { cob, mp, como: "devolucao_parcial", valor: p.devolvido_centavos }));
    // pagou por um lado: o CRM fecha o outro no Mercado Pago, para ninguém pagar duas vezes
    return ["liberado", "repetido"].includes(r.situacao) && b?.pix ? { ...r, fechar: { pagamento_id: b.pix.pagamento_id !== mp ? b.pix.pagamento_id ?? null : null, preferencia: b.pix.preferencia ?? null } } : r;
  },
  // cobranças abertas para o CRM perguntar ao Mercado Pago. Com fone: a pessoa disse que já pagou
  async crm_a_conferir(p, req, bruto) {
    await conferirAssinatura(req, bruto);
    const cobrancas = vale(await adm.rpc("cobrancas_do_robo", { f: p.fone ? foneDe(p.fone) : null }));
    // ligar ou abrir a venda no CRM sem publicar de novo: {versao, assinar, parceiro, suporte, aberto}. O CRM aplica cada versão uma vez
    return p.fone ? { cobrancas } : { cobrancas, ordem: vale(await adm.from("regras").select("valor").eq("chave", "venda_whatsapp").maybeSingle())?.valor ?? null };
  },
  // o que falta contar ao cliente e a Pedro. Cada aviso só sai da fila quando o CRM diz que entregou
  async crm_fila(_p, req, bruto) {
    await conferirAssinatura(req, bruto);
    const avisos = [];
    for (const a of vale(await adm.rpc("pegar_avisos", { n: 10 }))) {
      const ev = a.evento, b = ev.pagamento_id ? vale(await adm.from("cobrancas").select("conversa,novo").eq("mp_id", String(ev.pagamento_id)).maybeSingle()) : null;
      const c = ev.evento === "pagamento_aprovado" && ev.tipo === "plano" && ev.cliente_id ? vale(await adm.rpc("buscar_cliente_crm", { e: ev.email, f: null })).cliente : null;
      const link = c?.id === ev.cliente_id && c.ativo && !c.senha_criada ? `${SITE_CONVITE}#convite=${await novoLink(c.id)}` : null; // quem ainda não criou a senha já recebe por onde entrar
      avisos.push({ id: a.id, ...ev, nome: ev.nome ?? b?.novo?.nome ?? null, fone: ev.fone ?? b?.novo?.fone ?? null, conversa: b?.conversa ?? null, ...(link ? { link_acesso: link } : {}) });
    }
    return { avisos };
  },
  async crm_fila_ok(p, req, bruto) {
    await conferirAssinatura(req, bruto);
    if (!Number.isInteger(p.id)) throw new Recusa(400, "Pedido inválido.", "pedido");
    vale(await adm.rpc("aviso_entregue", { aviso: p.id })); return { ok: true };
  },
  async crm_politica(p, req, bruto) {
    await conferirAssinatura(req, bruto);
    const f = foneDe(p.fone), c = await doFone(f);
    if (!c?.revendedor) throw new Recusa(403, DO_BANCO.nao_revendedor[1], "nao_revendedor");
    const atual = String(vale(await adm.from("regras").select("valor").eq("chave", "politica_revenda_versao").maybeSingle())?.valor ?? "1.0");
    if (p.versao !== atual) throw new Recusa(409, "A política mudou. Leia a versão nova.", "politica_mudou"); // só vale o aceite do texto que a pessoa leu
    return vale(await adm.rpc("registrar_aceite_politica", { alvo: c.id, versao: atual, fone: f }));
  },
  // Perdeu o acesso: link novo, só para a conversa do telefone do cadastro. Parceiro com senha criada mexe em créditos: esse fica com uma pessoa
  async crm_recuperar(p, req, bruto) {
    await conferirAssinatura(req, bruto);
    const c = await doFone(foneDe(p.fone));
    if (!c) throw new Recusa(404, DO_BANCO.nao_achei[1], "nao_achei");
    if (!c.eh_direto) throw new Recusa(403, DO_BANCO.cliente_revendedor[1], "cliente_revendedor");
    if (!c.ativo) throw new Recusa(409, DO_BANCO.bloqueado[1], "bloqueado");
    if (c.revendedor && c.senha_criada) throw new Recusa(403, "Conta de parceiro: uma pessoa confere antes.", "parceiro");
    if (vale(await adm.from("convites").select("resumo").eq("cliente", c.id).gt("criado_em", new Date(Date.now() - 10 * 60_000).toISOString()).limit(1).maybeSingle())) throw new Recusa(429, "Acabei de mandar um link.", "aguarde");
    return { link_acesso: `${SITE_CONVITE}#convite=${await novoLink(c.id, c.senha_criada ? LINK_SENHA_MINUTOS : undefined)}`, trocar: c.senha_criada, minutos: c.senha_criada ? LINK_SENHA_MINUTOS : null, email: esconder(c.email) };
  },

  async crm_link(p, req) {
    conferirCrm(req);
    const c = await alvoDireto(p.id);
    if (!c.ativo) throw new Recusa(409, "Cliente está bloqueado.");
    const codigo_convite = await novoLink(c.id);
    return { id: c.id, codigo_convite, link_acesso: `${SITE_CONVITE}#convite=${codigo_convite}` };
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
    const bruto = await req.text(), p = (() => { try { return JSON.parse(bruto); } catch { return {}; } })(), f = p && Object.hasOwn(acoes, p.acao) ? acoes[p.acao] : null;
    if (!f) throw new Recusa(400, "Pedido inválido.");
    return new Response(JSON.stringify(await f(p, req, bruto)), { headers: h });
  } catch (e) {
    if (!(e instanceof Recusa)) console.error(e);
    return new Response(JSON.stringify({ erro: e instanceof Recusa ? e.message : RUIM, motivo: e instanceof Recusa ? e.motivo : undefined }), { status: e instanceof Recusa ? e.codigo : 500, headers: h });
  }
});
