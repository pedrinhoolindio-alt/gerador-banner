// Quasar Studio: narração feita na hora com o texto que a pessoa montou. A chave do ElevenLabs fica só nos segredos do Supabase.
// Quem gera: só o login do dono. O plano dele não deixa dar acesso ao serviço de voz a outros, então conta de cliente nunca chama o ElevenLabs:
// ela só recebe gravações que o dono já fez, a fala do jogo e o final com o nome da empresa.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const SITES = ["https://studio.quasaria.com.br", "https://pedrinhoolindio-alt.github.io", "https://quasar-studio.pedrinhoolindio.workers.dev"];
const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
// quantas gravações novas por dia: falas de jogo e finais com o nome da empresa. Para trocar sem mexer no código, crie o segredo NARRACOES_POR_DIA no Supabase
const POR_DIA = Number(Deno.env.get("NARRACOES_POR_DIA")) || 10, NOMES_POR_DIA = 20, tetoDe = (t: string) => t.length <= 60 ? NOMES_POR_DIA : POR_DIA;
const LETRAS = 240, VERSAO = "v1", PASTA = "narracoes";
const BRIAN = "V4EwucLeOdud0GK978gm", LUCIANO = "BbljysVaBxL76YAmLikO";
const VOZES: Record<string, [string, string]> = { seria: [BRIAN, "[dramatically]"], engracada: [BRIAN, "[playful]"], empolgada: [BRIAN, "[shouting]"], cearense: [LUCIANO, "[strong Northeastern Brazilian accent] [playful]"] };

class Recusa extends Error { codigo: number; tipo: string; constructor(codigo: number, tipo: string, m: string) { super(m); this.codigo = codigo; this.tipo = tipo; } }
const vale = <T>(r: { data: T; error: unknown }) => { if (r.error) { console.error(r.error); throw new Recusa(500, "servidor", "Não deu certo agora. Tente de novo."); } return r.data; };
const resumo = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");

async function quem(req: Request) {
  const t = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""), { data } = t ? await adm.auth.getUser(t) : { data: { user: null } };
  if (!data.user) throw new Recusa(401, "sessao", "Entre de novo.");
  const c = vale(await adm.from("clientes").select("*").eq("id", data.user.id).maybeSingle());
  if (!c?.ativo) throw new Recusa(403, "bloqueado", "Seu acesso está pausado."); if (c.vence_em && new Date(c.vence_em) < new Date()) throw new Recusa(403, "vencido", "Seu plano venceu.");
  const plano = c.plano ?? "narracao"; // antes de os planos entrarem no banco, toda conta ativa tem tudo
  return { id: c.id as string, dono: c.papel === "dono", ouve: c.papel === "dono" || plano === "narracao" || (plano === "teste" && c.teste_som_ate && new Date(c.teste_som_ate) > new Date()) };
}
type Eu = Awaited<ReturnType<typeof quem>>;
const soDono = (eu: Eu) => { if (!eu.dono) throw new Recusa(403, "sem_voz", "Só o dono grava narrações."); };

// colchete é ordem para a voz e barra é pronúncia: a pessoa pode escrever pronúncia entre barras, mas não ordens
const limpar = (t: unknown) => String(t ?? "").replace(/[\[\]<>{}]/g, " ").replace(/\s+/g, " ").trim();
// na voz cearense, "Avia" sai com a força no lugar certo
const paraVoz = (voz: string, t: string) => voz === "cearense" ? t.replace(/(?<![\p{L}])Avia(?![\p{L}])/gu, "/aˈviːɐ/") : t;

// em que segundo começa cada letra do texto da pessoa. Compara com as letras que o ElevenLabs devolveu, pulando as ordens e a troca de pronúncia
function casar(texto: string, a?: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] }) {
  if (!a?.characters?.length) return null;
  const c = a.characters, junto = c.join("").toLowerCase(), pos: number[] = []; c.reduce((s, x, i) => { for (let k = 0; k < x.length; k++) pos.push(i); return s; }, 0);
  const r: number[] = Array(texto.length).fill(-1); let j = junto.lastIndexOf("] "); j = j < 0 ? 0 : j + 2;
  for (const m of texto.matchAll(/[^\s,.!?…]+/g)) { const p = m[0].toLowerCase(), k = junto.indexOf(p, j); if (k < 0 || k > j + 60) continue; r[m.index!] = a.character_start_times_seconds[pos[k]]; j = k + p.length; }
  return { inicios: r.map((v) => v < 0 ? null : Math.round(v * 1000) / 1000), fim: a.character_end_times_seconds[c.length - 1] };
}

async function elevenlabs(voz: string, texto: string) {
  const chave = Deno.env.get("ELEVENLABS_API_KEY")?.trim(); if (!chave) throw new Recusa(503, "sem_chave", "Falta guardar a chave do ElevenLabs.");
  const [id, ordem] = VOZES[voz], corpo = JSON.stringify({ text: `${ordem} ${paraVoz(voz, texto)}`, model_id: "eleven_v4", language_code: "pt" });
  const pedir = (fim: string) => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${id}${fim}?output_format=mp3_44100_128`, { method: "POST", headers: { "xi-api-key": chave, "Content-Type": "application/json" }, body: corpo, signal: AbortSignal.timeout(80000) });
  let r = await pedir("/with-timestamps"), comTempos = true, aviso = "";
  if ([400, 404, 422].includes(r.status)) { aviso = (await r.text()).slice(0, 300); console.warn("sem tempos", r.status, aviso); r = await pedir(""); comTempos = false; }
  if (!r.ok) { const d = await r.json().catch(() => ({})), s = String(d?.detail?.status ?? d?.detail?.code ?? ""), m = String(d?.detail?.message ?? "").slice(0, 300); console.error("elevenlabs", r.status, s, m);
    if (s === "missing_permissions") throw new Recusa(503, "sem_permissao", "A chave do ElevenLabs não tem permissão de texto para fala.");
    if (s === "quota_exceeded") throw new Recusa(402, "sem_creditos", "Os créditos do ElevenLabs acabaram, ou a chave chegou ao limite dela.");
    if (r.status === 401) throw new Recusa(503, "chave_errada", "O ElevenLabs não aceitou a chave.");
    if (r.status === 429) throw new Recusa(503, "ocupado", "O ElevenLabs está ocupado. Espere um pouco e tente de novo.");
    throw new Recusa(502, "voz_" + r.status, "A voz não saiu desta vez. Tente de novo."); }
  const creditos = Number(r.headers.get("character-cost")) || null;
  if (!comTempos) return { audio: new Uint8Array(await r.arrayBuffer()), creditos, tempos: null, aviso };
  const j = await r.json(); return { audio: Uint8Array.from(atob(j.audio_base64), (c) => c.charCodeAt(0)), creditos, tempos: casar(texto, j.alignment), aviso };
}

async function gerar(cliente: string | null, voz: string, texto: string, sozinha = false) {
  if (!Object.hasOwn(VOZES, voz)) throw new Recusa(400, "voz", "Escolha uma das vozes.");
  if (texto.length < 8) throw new Recusa(400, "curto", "Escreva a fala."); if (texto.length > LETRAS) throw new Recusa(400, "longo", `A fala passou de ${LETRAS} letras.`);
  const chave = await chaveDe(voz, texto), teto = tetoDe(texto);
  // o vídeo tenta cada fala uma vez por dia. Se falhou, só grava de novo quando a pessoa toca em Gravar a narração
  if (sozinha) { const f = vale(await adm.from("narracoes").select("chave").eq("chave", chave).eq("estado", "falhou").gt("pedida_em", new Date(Date.now() - 864e5).toISOString()).maybeSingle()); if (f) throw new Recusa(409, "ja_falhou", "Essa fala falhou há pouco. Toque em Narração para tentar de novo."); }
  const v = vale(await adm.rpc("reservar_narracao", { p_chave: chave, p_cliente: cliente, p_voz: voz, p_texto: texto, p_teto: teto }));
  if (v.estado === "teto") throw new Recusa(429, "teto", `Hoje já foram ${v.feitas} gravações, o limite por dia. Amanhã volta.`);
  if (v.estado === "fazendo") throw new Recusa(409, "fazendo", "Essa fala já está sendo gravada. Espere uns segundos.");
  if (v.estado === "pronta") { const b = vale(await adm.storage.from(PASTA).download(v.arquivo)); return { audio: new Uint8Array(await b!.arrayBuffer()), tempos: v.tempos, creditos: 0, guardada: true, restam: null }; }
  try { const r = await elevenlabs(voz, texto), arquivo = `${chave}.mp3`; await adm.from("narracoes").update({ creditos: r.creditos ?? 0 }).eq("chave", chave); // já custou: conta no teto mesmo que guardar falhe
    for (let i = 0; ; i++) { const u = await adm.storage.from(PASTA).upload(arquivo, r.audio, { contentType: "audio/mpeg", upsert: true }); if (!u.error) break; if (i === 3) vale(u); await new Promise((ok) => setTimeout(ok, 600 * (i + 1))); } // já foi paga: insiste antes de desistir de guardar
    vale(await adm.from("narracoes").update({ estado: "pronta", arquivo, tempos: r.tempos, creditos: r.creditos, erro: r.aviso || null, pronta_em: new Date().toISOString() }).eq("chave", chave)); return { ...r, guardada: false, restam: Math.max(0, teto - v.feitas) }; }
  catch (e) { await adm.from("narracoes").update({ estado: "falhou", erro: e instanceof Recusa ? e.tipo : String(e).slice(0, 200) }).eq("chave", chave); throw e; }
}
const b64 = (b: Uint8Array) => { let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const chaveDe = (voz: string, texto: string) => resumo([VERSAO, voz, texto].join("|"));
const finalDe = (e: { nome: string; fala: string | null }) => `Vem com a ${limpar(e.fala || e.nome)}!`;
const jogoDe = (v: unknown) => { const j = String(v ?? ""); if (!/^[\w.:-]{2,60}$/.test(j)) throw new Recusa(400, "pedido", "Pedido inválido."); return j; };
async function guardada(chave: string) { const n = vale(await adm.from("narracoes").select("arquivo,tempos,texto").eq("chave", chave).eq("estado", "pronta").maybeSingle()); if (!n) return null; const b = vale(await adm.storage.from(PASTA).download(n.arquivo)); return { audio: b64(new Uint8Array(await b!.arrayBuffer())), tempos: n.tempos, texto: n.texto }; }

const acoes: Record<string, (p: Record<string, unknown>, eu: Eu) => Promise<unknown>> = {
  // ---- dono: gera
  async gravar(p, eu) { soDono(eu); const r = await gerar(eu.id, String(p.voz), limpar(p.texto), p.sozinha === true); return { audio: b64(r.audio), tempos: r.tempos, creditos: r.creditos, guardada: r.guardada, restam: r.restam }; },
  // diz se a fala já está guardada e quantas gravações restam hoje. Não gasta nada
  async tem(p, eu) { soDono(eu); const texto = limpar(p.texto), n = vale(await adm.from("narracoes").select("estado").eq("chave", await chaveDe(String(p.voz), texto)).maybeSingle()), feitas = vale(await adm.rpc("narracoes_de_hoje", { p_curta: texto.length <= 60 })); return { pronta: n?.estado === "pronta", restam: Math.max(0, tetoDe(texto) - Number(feitas)), porDia: tetoDe(texto) }; },
  async jogo(p, eu) { soDono(eu); const jogo = jogoDe(p.jogo), voz = String(p.voz), texto = limpar(p.texto), c = (p.campos ?? {}) as Record<string, unknown>, campos = Object.fromEntries(["a", "b", "dia", "hora", "comp"].map((k) => [k, limpar(c[k]).slice(0, 60)])), r = await gerar(eu.id, voz, texto);
    vale(await adm.from("narracoes_jogos").upsert({ jogo, voz, chave: await chaveDe(voz, texto), texto, campos, gravada_em: new Date().toISOString() })); return { creditos: r.creditos, guardada: r.guardada }; },
  async nome(p, eu) { soDono(eu); const e = vale(await adm.from("narracoes_empresas").select("nome,fala").eq("cliente", String(p.cliente)).maybeSingle()); if (!e) throw new Recusa(404, "nao_achei", "Não achei esse nome.");
    if (p.fala !== undefined) { const fala = limpar(p.fala).slice(0, 40), novo = fala && fala !== e.nome ? fala : null; if (novo !== e.fala) { vale(await adm.from("narracoes_empresas").update({ fala: novo }).eq("cliente", String(p.cliente))); e.fala = novo; } }
    const r = await gerar(eu.id, String(p.voz), finalDe(e)); return { creditos: r.creditos, guardada: r.guardada }; },
  async painel(p, eu) { soDono(eu); const ids = (Array.isArray(p.jogos) ? p.jogos : []).slice(0, 80).map(jogoDe);
    const jogos = ids.length ? vale(await adm.from("narracoes_jogos").select("jogo,voz,texto").in("jogo", ids)) : [], es = vale(await adm.from("narracoes_empresas").select("cliente,nome,fala,pedida_em,clientes(nome,ativo)").order("pedida_em")) as unknown as { cliente: string; nome: string; fala: string | null; clientes: { nome: string; ativo: boolean } }[];
    const pares = await Promise.all(es.filter((e) => e.clientes?.ativo).flatMap((e) => Object.keys(VOZES).map(async (voz) => ({ e, voz, chave: await chaveDe(voz, finalDe(e)) })))), feitas = new Set(pares.length ? (vale(await adm.from("narracoes").select("chave").eq("estado", "pronta").in("chave", pares.map((x) => x.chave))) ?? []).map((x) => x.chave) : []);
    const nomes = es.filter((e) => e.clientes?.ativo).map((e) => ({ cliente: e.cliente, conta: e.clientes.nome, nome: e.nome, fala: e.fala, texto: finalDe(e), faltam: pares.filter((x) => x.e === e && !feitas.has(x.chave)).map((x) => x.voz) }));
    return { jogos, nomes }; },
  // ---- cliente: diz o nome da empresa e ouve o que já está gravado
  async empresa(p, eu) { const nome = limpar(p.nome).slice(0, 40), ja = vale(await adm.from("narracoes_empresas").select("nome").eq("cliente", eu.id).maybeSingle()); if (ja && ja.nome === nome) return { nome }; // o mesmo nome guarda o jeito de falar que o dono acertou
    if (nome.length < 2) { vale(await adm.from("narracoes_empresas").delete().eq("cliente", eu.id)); return { nome: "" }; } vale(await adm.from("narracoes_empresas").upsert({ cliente: eu.id, nome, fala: null, pedida_em: new Date().toISOString() })); return { nome }; },
  async prontas(p, eu) { const l = vale(await adm.from("narracoes_jogos").select("voz,texto,campos").eq("jogo", jogoDe(p.jogo))) ?? [], e = vale(await adm.from("narracoes_empresas").select("nome,fala").eq("cliente", eu.id).maybeSingle()); if (!e) return { vozes: l, nome: "", final: null, finais: [] };
    const f = finalDe(e), ks = await Promise.all(Object.keys(VOZES).map(async (voz) => [voz, await chaveDe(voz, f)])), ok = new Set((vale(await adm.from("narracoes").select("chave").eq("estado", "pronta").in("chave", ks.map((k) => k[1]))) ?? []).map((x) => x.chave)); return { vozes: l, nome: e.nome, final: f, finais: ks.filter((k) => ok.has(k[1])).map((k) => k[0]) }; },
  async pegar(p, eu) { if (!eu.ouve) throw new Recusa(403, "plano", "A narração faz parte do plano com narração."); const voz = String(p.voz); if (!Object.hasOwn(VOZES, voz)) throw new Recusa(400, "voz", "Escolha uma das vozes.");
    const j = vale(await adm.from("narracoes_jogos").select("chave,campos").eq("jogo", jogoDe(p.jogo)).eq("voz", voz).maybeSingle()), fala = j && await guardada(j.chave); if (!fala) throw new Recusa(404, "sem_gravacao", "Este jogo ainda não tem narração com os nomes.");
    const e = vale(await adm.from("narracoes_empresas").select("nome,fala").eq("cliente", eu.id).maybeSingle()); return { ...fala, campos: j!.campos, final: e ? await guardada(await chaveDe(voz, finalDe(e))) : null }; },
  // Eventos e Reality: checa se ElevenLabs e voz de referência estão prontos (aviso claro no Admin, sem nunca pedir chave no chat)
  async status(_p, eu) {
    if (!eu.dono) throw new Recusa(403, "dono", "Só o dono pode ver o status da voz.");
    const chave = !!Deno.env.get("ELEVENLABS_API_KEY")?.trim();
    const vozRef = !!Deno.env.get("VOZ_EVENTOS_ID")?.trim();
    return { ok: true, chave, vozRef, vozes: Object.keys(VOZES) };
  },
  // Gera chamada animada de locutor no ElevenLabs para Eventos/Reality (usa VOZ_EVENTOS_ID se configurada, senão voz selecionada)
  async evento(p, eu) {
    if (!eu.dono) throw new Recusa(403, "dono", "Só o dono gera locução de eventos.");
    const chave = Deno.env.get("ELEVENLABS_API_KEY")?.trim();
    if (!chave) throw new Recusa(503, "sem_chave", "Chave do ElevenLabs não configurada no servidor. A chamada ainda pode ser gerada com música.");
    const voz = Object.hasOwn(VOZES, String(p.voz || "")) ? String(p.voz) : "empolgada";
    const texto = String(p.texto ?? "").replace(/\s+/g, " ").trim().slice(0, LETRAS);
    if (!texto) throw new Recusa(400, "texto", "Escreva a chamada do locutor.");
    const vozRef = Deno.env.get("VOZ_EVENTOS_ID")?.trim();
    const [idPadrao, ordem] = VOZES[voz];
    const voiceId = vozRef || idPadrao;
    const corpo = JSON.stringify({ text: `${ordem} ${texto}`, model_id: "eleven_v4", language_code: "pt" });
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": chave, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: corpo,
      signal: AbortSignal.timeout(30000),
    });
    if (!r.ok) {
      const m = r.status === 401 ? "Chave do ElevenLabs inválida ou sem permissão." : r.status === 404 ? "Voz de referência não encontrada no ElevenLabs." : "O serviço de voz não respondeu agora.";
      throw new Recusa(502, "voz_erro", m);
    }
    const bytes = new Uint8Array(await r.arrayBuffer());
    let bin = ""; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return { ok: true, audio_b64: btoa(bin), mime: "audio/mpeg", tamanho: bytes.length, voz: vozRef ? "referencia" : voz };
  },
};

Deno.serve(async (req) => {
  const o = req.headers.get("origin") ?? "", h = { "Access-Control-Allow-Origin": SITES.includes(o) ? o : SITES[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST", "Vary": "Origin", "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  try {
    if (req.method !== "POST") throw new Recusa(405, "pedido", "Pedido inválido.");
    const eu = await quem(req), p = await req.json().catch(() => ({})), a = String(p.acao ?? "gravar"), f = Object.hasOwn(acoes, a) ? acoes[a] : null; if (!f) throw new Recusa(400, "pedido", "Pedido inválido.");
    return new Response(JSON.stringify(await f(p, eu)), { headers: h });
  } catch (e) {
    if (!(e instanceof Recusa)) console.error(e);
    return new Response(JSON.stringify(e instanceof Recusa ? { erro: e.message, tipo: e.tipo } : { erro: "Não deu certo agora. Tente de novo.", tipo: "servidor" }), { status: e instanceof Recusa ? e.codigo : 500, headers: h });
  }
});
