// Quasar Studio: cobrança PIX via Mercado Pago (exclusivo para clientes e revendedores diretos do dono) e webhook de confirmação automática.
// Clientes/sub-revendedores de revendedores (de IS NOT NULL) nunca entram neste fluxo: cada revendedor cobra da sua forma.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const MP_API = "https://api.mercadopago.com";
const PLANOS_ROTULO: Record<string, string> = { imagem: "Plano Imagem (P1)", video: "Plano Vídeo (P2)", narracao: "Plano Narração (P3)" };
const RUIM = "Não deu certo agora. Tente de novo.";

class Recusa extends Error { codigo: number; motivo?: string; constructor(codigo: number, m: string, motivo?: string) { super(m); this.codigo = codigo; this.motivo = motivo; } }
// deno-lint-ignore no-explicit-any
const vale = (r: { data: any; error: any }) => { if (r.error) { console.error(r.error); throw new Recusa(500, RUIM); } return r.data; };

const igualConstante = (a: string, b: string) => {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

async function hmacHex(segredo: string, mensagem: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(mensagem));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function conferirCrm(req: Request) {
  const segredo = Deno.env.get("QUASAR_CRM_API_KEY")?.trim() ?? "";
  if (!segredo) throw new Recusa(503, "Integração do CRM não configurada.");
  const recebido = (req.headers.get("x-quasar-crm-key") ?? "").trim();
  if (!igualConstante(segredo, recebido)) throw new Recusa(401, "Chave do CRM inválida.");
}

async function conferirAssinaturaMp(req: Request, dataId: string) {
  const segredo = Deno.env.get("MERCADOPAGO_WEBHOOK_SECRET")?.trim() ?? "";
  if (!segredo) return true; // se não configurado, ainda validamos consultando a API oficial do MP pelo paymentId
  const xSig = req.headers.get("x-signature") ?? "";
  const xReq = req.headers.get("x-request-id") ?? "";
  const partes = Object.fromEntries(xSig.split(",").map((s) => s.trim().split("=").map((x) => x.trim())));
  const ts = partes.ts ?? "", v1 = partes.v1 ?? "";
  if (!ts || !v1) return false;
  const manifesto = `id:${dataId.toLowerCase()};request-id:${xReq};ts:${ts};`;
  const esperado = await hmacHex(segredo, manifesto);
  return igualConstante(esperado, v1.toLowerCase());
}

async function lerRegras() {
  const linhas = vale(await adm.from("regras").select("chave,valor"));
  return Object.fromEntries(linhas.map((x: { chave: string; valor: unknown }) => [x.chave, x.valor]));
}

async function criarPix(p: Record<string, unknown>, req: Request) {
  conferirCrm(req);
  const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN")?.trim() ?? "";
  if (!mpToken) throw new Recusa(503, "MERCADOPAGO_ACCESS_TOKEN não configurado.");

  const clienteId = String(p.cliente_id ?? "");
  if (!/^[0-9a-f-]{36}$/.test(clienteId)) throw new Recusa(400, "cliente_id inválido.");

  const c = vale(await adm.from("clientes").select("id,nome,email,fone,papel,ativo,revendedor,de,plano").eq("id", clienteId).maybeSingle());
  if (!c || c.papel === "dono") throw new Recusa(404, "Cadastro não encontrado.");
  if (c.de) throw new Recusa(403, "Este cliente pertence a um revendedor e deve acertar diretamente com ele.", "cliente_revendedor");

  const tipo = String(p.tipo ?? "");
  const regras = await lerRegras();
  let centavos = 0;
  let descricao = "";
  let externalRef = "";

  if (tipo === "plano") {
    const plano = String(p.plano ?? "");
    const meses = Number(p.meses ?? 1);
    if (!["imagem", "video", "narracao"].includes(plano) || ![1, 3, 6, 12].includes(meses)) {
      throw new Recusa(400, "Plano ou período inválido.");
    }
    const valorReais = Number((regras.precos as Record<string, Record<string, number>>)?.[plano]?.[String(meses)]);
    if (!(valorReais > 0)) throw new Recusa(400, "Preço não configurado para este plano/período.");
    centavos = Math.round(valorReais * 100);
    descricao = `Quasar Studio — ${PLANOS_ROTULO[plano]} (${meses === 12 ? "1 ano" : meses === 1 ? "1 mês" : `${meses} meses`})`;
    externalRef = `quasar:plano:${c.id}:${plano}:${meses}`;
  } else if (tipo === "creditos") {
    const qtd = Number(p.creditos ?? p.quantos);
    if (!Number.isInteger(qtd) || qtd < 1 || qtd > 1000) throw new Recusa(400, "Quantidade de créditos inválida.");
    const pacotes = Array.isArray(regras.pacotes_creditos) ? regras.pacotes_creditos as Array<{ creditos: number; centavos: number }> : [];
    const pacote = pacotes.find((x) => Number(x.creditos) === qtd);
    const unit = Number(regras.preco_credito_centavos ?? 1000);
    centavos = pacote?.centavos ? Number(pacote.centavos) : qtd * unit;
    if (!(centavos > 0)) throw new Recusa(400, "Preço de crédito inválido.");
    descricao = `Quasar Studio — ${qtd} ${qtd === 1 ? "crédito" : "créditos"} de revenda`;
    externalRef = `quasar:creditos:${c.id}:${qtd}:0`;
  } else {
    throw new Recusa(400, "Informe tipo 'plano' ou 'creditos'.");
  }

  const webhookUrl = Deno.env.get("MERCADOPAGO_WEBHOOK_URL")?.trim() || `${Deno.env.get("SUPABASE_URL")}/functions/v1/mercado-pago`;
  const idempotencyKey = crypto.randomUUID();
  const [firstName = "Cliente", ...restName] = String(c.nome || "Cliente").trim().split(/\s+/);
  const expira = new Date(Date.now() + 30 * 60_000).toISOString();

  const resp = await fetch(`${MP_API}/v1/payments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${mpToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      transaction_amount: Number((centavos / 100).toFixed(2)),
      description: descricao,
      payment_method_id: "pix",
      external_reference: externalRef,
      notification_url: webhookUrl,
      date_of_expiration: expira,
      payer: {
        email: c.email,
        first_name: firstName,
        last_name: restName.join(" ") || "Quasar",
      },
    }),
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);

  const mp = await resp?.json().catch(() => null);
  if (!resp?.ok || !mp?.id) {
    console.error("mp_criar_pix", resp?.status, mp);
    throw new Recusa(502, "Não foi possível gerar o PIX no Mercado Pago agora.");
  }

  const tx = mp.point_of_interaction?.transaction_data ?? {};
  return {
    pagamento_id: String(mp.id),
    status: mp.status,
    valor_centavos: centavos,
    descricao,
    pix_copia_cola: tx.qr_code ?? null,
    qr_base64: tx.qr_code_base64 ?? null,
    ticket_url: tx.ticket_url ?? null,
    expira_em: mp.date_of_expiration ?? expira,
  };
}

async function avisarCrm(evento: Record<string, unknown>) {
  const url = Deno.env.get("CRM_WEBHOOK_URL")?.trim() ?? "";
  const chave = Deno.env.get("QUASAR_CRM_API_KEY")?.trim() ?? "";
  if (!url || !chave) return;
  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Quasar-Crm-Key": chave },
    body: JSON.stringify(evento),
    signal: AbortSignal.timeout(10000),
  }).catch((e) => console.error("crm_webhook_erro", e));
}

async function processarWebhookMp(req: Request, body: Record<string, unknown>) {
  const url = new URL(req.url);
  const tipo = String(body.type ?? body.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "");
  const dataId = String((body.data as Record<string, unknown> | undefined)?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (!dataId || (tipo && tipo !== "payment" && tipo !== "payment.updated" && tipo !== "payment.created")) {
    return { ignorado: true };
  }

  if (!(await conferirAssinaturaMp(req, dataId))) {
    throw new Recusa(401, "Assinatura do Mercado Pago inválida.");
  }

  const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN")?.trim() ?? "";
  if (!mpToken) throw new Recusa(503, "MERCADOPAGO_ACCESS_TOKEN não configurado.");

  const resp = await fetch(`${MP_API}/v1/payments/${encodeURIComponent(dataId)}`, {
    headers: { Authorization: `Bearer ${mpToken}` },
    signal: AbortSignal.timeout(12000),
  }).catch(() => null);
  const pag = await resp?.json().catch(() => null);
  if (!resp?.ok || !pag?.id) {
    console.error("mp_consultar", resp?.status, pag);
    throw new Recusa(502, "Não foi possível consultar o pagamento no Mercado Pago.");
  }

  const ref = `mp:${pag.id}`;
  if (pag.status === "refunded" || pag.status === "charged_back") {
    await adm.from("pagamentos").update({ devolvido_em: new Date().toISOString() }).eq("id", ref);
    return { ok: true, status: pag.status };
  }
  if (pag.status !== "approved") return { ok: true, aguardando: pag.status };

  const ext = String(pag.external_reference ?? "");
  const m = /^quasar:(plano|creditos):([0-9a-f-]{36}):(imagem|video|narracao|\d+):(\d+)$/.exec(ext);
  if (!m) return { ignorado: true, motivo: "referencia_desconhecida" };

  const [, modo, clienteId, detalhe, mesesStr] = m;
  const c = vale(await adm.from("clientes").select("id,nome,email,fone,ativo,revendedor,de,plano").eq("id", clienteId).maybeSingle());
  if (!c || c.de) return { ignorado: true, motivo: "cliente_invalido_ou_revenda" };

  const centavos = Math.round(Number(pag.transaction_amount ?? 0) * 100);
  const pagoEm = pag.date_approved || new Date().toISOString();

  if (modo === "plano") {
    const meses = Number(mesesStr);
    const res = vale(await adm.rpc("dar_plano", { quem: null, alvo: c.id, p: detalhe, m: meses, r: ref }));
    if (res?.repetido) return { ok: true, repetido: true };
    const origem = c.plano === "teste" ? "venda" : c.plano === detalhe ? "renovacao" : "mudanca";
    if (centavos > 0) {
      await adm.from("pagamentos").upsert({ id: ref, origem, cliente: c.id, plano: detalhe, meses, centavos, pago_em: pagoEm }, { onConflict: "id", ignoreDuplicates: true });
    }
    await avisarCrm({ evento: "pagamento_aprovado", app: "quasar-studio", tipo: "plano", pagamento_id: String(pag.id), cliente_id: c.id, nome: c.nome, email: c.email, fone: c.fone, plano: detalhe, meses, vence_em: res.vence_em, valor_centavos: centavos });
    return { ok: true, ativado: "plano", vence_em: res.vence_em };
  }

  const creditos = Number(detalhe);
  const jaExiste = vale(await adm.from("extrato").select("id").eq("ref", ref).maybeSingle());
  if (jaExiste) return { ok: true, repetido: true };
  if (!c.revendedor) vale(await adm.from("clientes").update({ revendedor: true }).eq("id", c.id));
  const saldo = vale(await adm.rpc("mexer_creditos", { quem: null, alvo: c.id, q: creditos, r: ref }));
  if (centavos > 0) {
    await adm.from("pagamentos").upsert({ id: ref, origem: "credito", cliente: c.id, creditos, centavos, pago_em: pagoEm }, { onConflict: "id", ignoreDuplicates: true });
  }
  await avisarCrm({ evento: "pagamento_aprovado", app: "quasar-studio", tipo: "creditos", pagamento_id: String(pag.id), cliente_id: c.id, nome: c.nome, email: c.email, fone: c.fone, creditos, saldo, valor_centavos: centavos });
  return { ok: true, ativado: "creditos", saldo };
}

Deno.serve(async (req) => {
  const h = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  try {
    if (req.method !== "POST") throw new Recusa(405, "Pedido inválido.");
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const resultado = body?.acao === "criar_pix"
      ? await criarPix(body, req)
      : await processarWebhookMp(req, body);
    return new Response(JSON.stringify(resultado), { headers: h });
  } catch (e) {
    if (!(e instanceof Recusa)) console.error(e);
    return new Response(JSON.stringify({ erro: e instanceof Recusa ? e.message : RUIM, motivo: e instanceof Recusa ? e.motivo : undefined }), { status: e instanceof Recusa ? e.codigo : 500, headers: h });
  }
});
