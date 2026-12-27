// Quasar Studio: cobrança por Pix no Mercado Pago, só para quem compra direto do dono. Cliente de revendedor nunca entra aqui: cada revendedor cobra da sua forma.
// As contas ficam no banco (pagamentos.sql): lá a cobrança nasce com o preço da tabela, e o pagamento só libera se bater com ela.
// Ações do CRM (chave X-Quasar-Crm-Key): criar_pix, conferir (de tempos em tempos) e ja_paguei. Todo o resto é aviso do Mercado Pago, com assinatura.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const MP_API = "https://api.mercadopago.com", RUIM = "Não deu certo agora. Tente de novo.", ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const PLANOS: Record<string, string> = { imagem: "Plano Imagem", video: "Plano Imagem e vídeo", narracao: "Plano Completo" };

class Recusa extends Error { codigo: number; motivo?: string; constructor(codigo: number, m: string, motivo?: string) { super(m); this.codigo = codigo; this.motivo = motivo; } }
// recusas que o próprio banco dá
const DO_BANCO: Record<string, [number, string]> = {
  pedido: [400, "Pedido inválido."],
  nao_achei: [404, "Cadastro não encontrado."],
  bloqueado: [409, "Este acesso está pausado."],
  cliente_revendedor: [403, "Este cadastro é cuidado por um revendedor."],
  nao_revendedor: [403, "Apenas revendedores cadastrados pela Quasar IA podem comprar créditos."],
  mensalidade_vencida: [402, "Sua mensalidade precisa estar em dia para comprar créditos de revenda."],
  sem_aceite_politica: [409, "Aceite a Política de Uso de Revendedores no WhatsApp antes de comprar créditos."],
  plano_nao_liberado: [403, "Este tipo de crédito ainda não está liberado para a sua revenda."],
  minimo_creditos: [400, "Compra mínima de 10 créditos por pedido."],
  limite_mensal: [429, "Limite mensal de créditos atingido. Fale com a Quasar IA."],
  sem_preco: [409, "Esta opção ainda não está à venda."],
  sem_vencimento: [409, "Este cadastro já tem acesso sem prazo."]
};
// deno-lint-ignore no-explicit-any
type Json = any;
async function banco(nome: string, dados: Record<string, unknown> = {}): Promise<Json> {
  const { data, error } = await adm.rpc(nome, dados);
  if (error) { const m = DO_BANCO[error.message]; if (m) throw new Recusa(m[0], m[1], error.message); console.error(nome, error); throw new Recusa(500, RUIM); }
  return data;
}
const segredo = (nome: string) => Deno.env.get(nome)?.trim() ?? "";
const exigir = (nome: string) => { const v = segredo(nome); if (!v) { console.error("falta o segredo", nome); throw new Recusa(503, RUIM, "nao_configurado"); } return v; };

const igualConstante = (a: string, b: string) => {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
async function hmacHex(chave: string, mensagem: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(chave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(mensagem)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function conferirCrm(req: Request) {
  if (!igualConstante(exigir("QUASAR_CRM_API_KEY"), (req.headers.get("x-quasar-crm-key") ?? "").trim())) throw new Recusa(401, "Chave inválida.");
}
async function conferirAssinatura(req: Request, dataId: string) {
  const chave = exigir("MERCADOPAGO_WEBHOOK_SECRET"), pedido = req.headers.get("x-request-id") ?? "";
  const partes: Record<string, string> = Object.fromEntries((req.headers.get("x-signature") ?? "").split(",").map((s) => s.trim().split("=").map((x) => x.trim())).filter((x) => x.length === 2));
  const certa = partes.ts && partes.v1 && igualConstante(await hmacHex(chave, `id:${dataId.toLowerCase()};${pedido ? `request-id:${pedido};` : ""}ts:${partes.ts};`), partes.v1.toLowerCase());
  if (!certa) throw new Recusa(401, "Assinatura inválida.");
}

async function mp(caminho: string, opcoes: RequestInit = {}): Promise<{ status: number; corpo: Json }> {
  const r = await fetch(MP_API + caminho, { ...opcoes, headers: { Authorization: `Bearer ${exigir("MERCADOPAGO_ACCESS_TOKEN")}`, "Content-Type": "application/json", ...opcoes.headers }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  return { status: r?.status ?? 0, corpo: await r?.json().catch(() => null) };
}
// horário de Brasília com milissegundos, como o Mercado Pago pede
const dataMp = (d: string) => new Date(new Date(d).getTime() - 3 * 3600_000).toISOString().replace("Z", "-03:00");

async function criarPix(p: Record<string, unknown>) {
  if (!ID.test(String(p.cliente_id ?? ""))) throw new Recusa(400, "Pedido inválido.", "pedido");
  exigir("MERCADOPAGO_ACCESS_TOKEN"); exigir("MERCADOPAGO_WEBHOOK_SECRET"); // sem os dois a liberação não anda: melhor nem cobrar
  const n = (v: unknown) => v === undefined || v === null ? null : Number.isInteger(Number(v)) ? Number(v) : -1;
  const tipo = String(p.tipo ?? "");
  const c = await banco("abrir_cobranca", { alvo: p.cliente_id, t: tipo, p: p.plano ?? (tipo === "creditos" ? "imagem" : null), m: tipo === "plano" ? n(p.meses ?? 1) : null, q: n(p.creditos ?? p.quantos) });
  const descricao = "Quasar Studio: " + (c.tipo === "plano" ? `${PLANOS[c.plano]} (${c.meses === 12 ? "1 ano" : c.meses === 1 ? "1 mês" : `${c.meses} meses`})` : `${c.creditos} ${c.creditos === 1 ? "crédito" : "créditos"} ${PLANOS[c.plano || "imagem"]}`);
  let pix = c.pix;
  if (!pix) {
    const [nome = "Cliente", ...resto] = String(c.nome || "Cliente").trim().split(/\s+/);
    // a chave de repetição é a própria cobrança: dois toques seguidos dão o mesmo Pix
    const { status, corpo } = await mp("/v1/payments", { method: "POST", headers: { "X-Idempotency-Key": c.id }, body: JSON.stringify({
      transaction_amount: c.centavos / 100, description: descricao, payment_method_id: "pix", external_reference: `quasar:cobranca:${c.id}`,
      notification_url: segredo("MERCADOPAGO_WEBHOOK_URL") || `${segredo("SUPABASE_URL")}/functions/v1/mercado-pago`, date_of_expiration: dataMp(c.expira_em),
      payer: { email: c.email, first_name: nome, last_name: resto.join(" ") || "Quasar" } }) });
    const tx = corpo?.point_of_interaction?.transaction_data;
    if (status < 200 || status > 299 || !corpo?.id || !tx?.qr_code) {
      console.error("mp_criar_pix", status, corpo?.error, corpo?.message);
      if (status >= 400 && status < 500 && status !== 429) await banco("encerrar_cobranca", { cob: c.id, como: "cancelada" });
      throw new Recusa(502, "Não consegui gerar o Pix agora. Tente de novo.", "mercado_pago");
    }
    pix = { pix_copia_cola: tx.qr_code, qr_base64: tx.qr_code_base64 ?? null, ticket_url: tx.ticket_url ?? null, pagamento_id: String(corpo.id) };
    if (!(await banco("guardar_pix", { cob: c.id, mp: pix.pagamento_id, dados: pix }))) throw new Recusa(500, RUIM);
  }
  return { cobranca_id: c.id, status: "pending", valor_centavos: c.centavos, descricao, expira_em: c.expira_em, ...pix };
}

// Pergunta o pagamento ao Mercado Pago e faz o que a resposta mandar. É o único caminho que libera plano ou crédito
async function resolver(id: string) {
  const { status, corpo: pag } = await mp(`/v1/payments/${encodeURIComponent(id)}`);
  if (status === 404) return { ignorado: true };
  if (status < 200 || status > 299 || String(pag?.id ?? "") !== id) { console.error("mp_consultar", status); throw new Recusa(502, "O Mercado Pago não respondeu agora."); }
  const cob = /^quasar:cobranca:([0-9a-f-]{36})$/.exec(String(pag.external_reference ?? ""))?.[1];
  if (!cob || !ID.test(cob)) return { ignorado: true }; // pagamento de outro produto na mesma conta
  const valor = Math.round(Number(pag.transaction_amount) * 100), devolvido = Math.round(Number(pag.transaction_amount_refunded ?? 0) * 100);
  if (["refunded", "charged_back", "in_mediation"].includes(pag.status)) { await banco("devolver_pagamento", { cob, mp: id, como: pag.status === "refunded" ? "devolucao" : "contestacao", valor }); return { situacao: pag.status }; }
  if (pag.status === "approved") {
    const r = await banco("receber_pagamento", { cob, mp: id, valor, moeda: pag.currency_id ?? null, em: pag.date_approved ?? new Date().toISOString() });
    if (devolvido > 0) await banco("devolver_pagamento", { cob, mp: id, como: "devolucao_parcial", valor: devolvido });
    return r;
  }
  if (pag.status === "cancelled" || pag.status === "rejected") await banco("encerrar_cobranca", { cob, como: pag.status_detail === "expired" ? "vencida" : "cancelada" });
  return { situacao: pag.status };
}

// Manda ao CRM o que está na fila. O que não for confirmado fica para a próxima
async function entregar() {
  const url = segredo("CRM_WEBHOOK_URL"), chave = segredo("QUASAR_CRM_API_KEY"); let foram = 0;
  if (!url || !chave) return foram;
  for (const a of await banco("pegar_avisos", { n: 10 })) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "X-Quasar-Crm-Key": chave }, body: JSON.stringify(a.evento), signal: AbortSignal.timeout(8000) }).catch(() => null);
    const b = await r?.json().catch(() => null);
    if (r?.ok && b?.ok === true && !(a.evento.fone && b.whatsapp_enviado === false)) { await banco("aviso_entregue", { aviso: a.id }); foram++; }
    else console.error("crm_aviso", a.id, r?.status ?? "sem resposta");
  }
  return foram;
}
// a entrega nunca desfaz nem atrasa o que já foi liberado
const entregarSemFalhar = () => entregar().catch((e) => { console.error("entregar", e); return 0; });

async function conferirAbertas(alvo: string | null) {
  let falhas = 0;
  for (const c of await banco("cobrancas_a_conferir", { alvo })) await resolver(c.mp_id).catch((e) => { falhas++; console.error("conferir", e?.message); });
  return falhas;
}

async function avisoDoMp(req: Request, corpo: Record<string, unknown>) {
  const q = new URL(req.url).searchParams, tipo = String(corpo.type ?? corpo.topic ?? q.get("type") ?? q.get("topic") ?? "");
  const id = String(q.get("data.id") ?? (corpo.data as Record<string, unknown> | undefined)?.id ?? q.get("id") ?? "");
  await conferirAssinatura(req, id);
  if (tipo !== "payment" || !/^\d{1,30}$/.test(id)) return { ignorado: true };
  const r = await resolver(id); await entregarSemFalhar();
  return { ok: true, ...(r.ignorado ? { ignorado: true } : {}) };
}

const acoes: Record<string, (p: Record<string, unknown>) => Promise<unknown>> = {
  criar_pix: criarPix,
  // o CRM chama a cada poucos minutos: pega pagamento cujo aviso se perdeu e reenvia o que ficou na fila
  async conferir() { const falhas = await conferirAbertas(null); return { ok: true, falhas, avisos: await entregarSemFalhar() }; },
  // a pessoa disse que já pagou: confere na hora as cobranças dela
  async ja_paguei(p) {
    if (!ID.test(String(p.cliente_id ?? ""))) throw new Recusa(400, "Pedido inválido.", "pedido");
    if (await conferirAbertas(String(p.cliente_id))) throw new Recusa(502, "O Mercado Pago não respondeu agora.", "mercado_pago");
    await entregarSemFalhar(); return await banco("situacao_da_cobranca", { alvo: p.cliente_id });
  },
};

Deno.serve(async (req) => {
  const h = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  try {
    if (req.method !== "POST") throw new Recusa(405, "Pedido inválido.");
    const p = await req.json().catch(() => null), corpo = p && typeof p === "object" ? p as Record<string, unknown> : {};
    const acao = typeof corpo.acao === "string" ? corpo.acao : null;
    if (acao !== null) { conferirCrm(req); if (!Object.hasOwn(acoes, acao)) throw new Recusa(400, "Pedido inválido.", "pedido"); }
    return new Response(JSON.stringify(acao !== null ? await acoes[acao](corpo) : await avisoDoMp(req, corpo)), { headers: h });
  } catch (e) {
    if (!(e instanceof Recusa)) console.error(e);
    return new Response(JSON.stringify({ erro: e instanceof Recusa ? e.message : RUIM, motivo: e instanceof Recusa ? e.motivo : undefined }), { status: e instanceof Recusa ? e.codigo : 500, headers: h });
  }
});
