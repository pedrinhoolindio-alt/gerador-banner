// Testa a cobrança com o código de verdade, num Postgres local e vazio, com Mercado Pago e CRM de mentira. Não usa internet nem chave real.
// Como rodar (Node 22.18 ou mais novo e psql):  PGURL=postgres://.../banco_vazio node --test servidor-contas/testes/pagamento.test.mjs
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { execFile, execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';

const PG = process.env.PGURL, AQUI = new URL('.', import.meta.url), CRM = 'chave-de-teste-do-crm', ASSINA = 'assinatura-de-teste';
if (!PG || !/localhost|127\.0\.0\.1|%2F/i.test(PG)) throw new Error('Informe PGURL de um Postgres local e vazio.');
const psql = ['-XqAt', '-v', 'ON_ERROR_STOP=1', '-d', PG];
const sql = (q) => execFileSync('psql', psql, { input: q, encoding: 'utf8' }).trim();
const json = (q) => JSON.parse(sql(`select to_json(x) from (${q}) x`) || 'null');
const lit = (v) => v === null || v === undefined ? 'null' : "'" + String(typeof v === 'object' ? JSON.stringify(v) : v).replace(/'/g, "''") + "'";
globalThis.__rpc = (nome, dados) => new Promise((ok) => {
  const f = execFile('psql', [...psql, '-v', 'VERBOSITY=terse'], (e, saida, erro) => e
    ? ok({ data: null, error: { message: /ERROR:\s+(.*)/.exec(erro)?.[1]?.trim() ?? erro } })
    : ok({ data: JSON.parse(saida.trim() || 'null'), error: null }));
  f.stdin.end(`set role service_role; select to_json(public.${nome}(${Object.entries(dados).map(([k, v]) => `${k} => ${lit(v)}`).join(', ')}));`);
});
registerHooks({ resolve: (s, c, n) => s.startsWith('npm:@supabase/supabase-js') ? { url: 'data:text/javascript,' + encodeURIComponent('export const createClient=()=>({rpc:(n,d={})=>globalThis.__rpc(n,d)})'), shortCircuit: true } : n(s, c) });

const env = {}; let funcao, mp, crm, criados;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { funcao = f; } };
globalThis.fetch = async (url, o = {}) => {
  const r = (status, corpo) => new Response(JSON.stringify(corpo), { status });
  if (String(url).startsWith('https://crm.teste/')) { const e = JSON.parse(o.body); crm.recebidos.push(e); assert.equal(o.headers['X-Quasar-Crm-Key'], CRM); if (crm.fora) throw new TypeError('sem conexão'); return r(crm.status, crm.resposta); }
  assert.ok(String(url).startsWith('https://api.mercadopago.com/v1/payments'), String(url));
  if (mp.fora) return r(500, {});
  if (o.method === 'POST') {
    const chave = o.headers['X-Idempotency-Key'], c = JSON.parse(o.body); if (mp.recusa) return r(400, { message: 'recusado' });
    if (!criados.has(chave)) { const id = String(900000 + mp.pagamentos.size); criados.set(chave, id); mp.pagamentos.set(id, { id: Number(id), status: 'pending', currency_id: 'BRL', transaction_amount: c.transaction_amount, external_reference: c.external_reference, corpo: c }); }
    const id = criados.get(chave); return r(201, { id: Number(id), point_of_interaction: { transaction_data: { qr_code: 'PIX-' + id } } });
  }
  const p = mp.pagamentos.get(String(url).split('/').pop()); return p ? r(200, p) : r(404, {});
};
const chamar = async (corpo, cab = {}, q = '') => { const r = await funcao(new Request('https://funcao.teste/' + q, { method: 'POST', headers: cab, body: JSON.stringify(corpo) })); return { status: r.status, ...(await r.json()) }; };
const doCrm = (acao, d = {}) => chamar({ acao, ...d }, { 'x-quasar-crm-key': CRM });
const aviso = (id, { assinatura, corpoId = id } = {}) => { const ts = '1766800000', rid = randomUUID(), v1 = createHmac('sha256', ASSINA).update(`id:${id};request-id:${rid};ts:${ts};`).digest('hex');
  return chamar({ type: 'payment', data: { id: corpoId } }, { 'x-request-id': rid, ...(assinatura === null ? {} : { 'x-signature': assinatura ?? `ts=${ts},v1=${v1}` }) }, `?data.id=${id}&type=payment`); };
const pagar = (id, d = {}) => Object.assign(mp.pagamentos.get(id), { status: 'approved', date_approved: '2026-12-27T10:00:00.000-03:00' }, d);
const cliente = (d = {}) => { const c = { nome: 'Ana Teste', plano: 'teste', vence: "now() + interval '1 day'", ativo: true, revendedor: false, creditos: 0, de: null, ...d };
  return sql(`insert into public.clientes(nome,email,fone,plano,vence_em,ativo,revendedor,creditos,de) values (${lit(c.nome)}, '${randomUUID()}@exemplo.test', '85900000000', '${c.plano}', ${c.vence}, ${c.ativo}, ${c.revendedor}, ${c.creditos}, ${lit(c.de)}) returning id`); };
const ver = (id) => json(`select *, round(extract(epoch from vence_em - now()) / 86400) dias from public.clientes where id = '${id}'`);
const conta = (t, w = 'true') => Number(sql(`select count(*) from public.${t} where ${w}`));

before(async () => {
  sql(`${['base.sql', '../planos.sql', '../painel.sql', '../limites.sql', '../crm-integracao.sql', '../sub-revenda.sql', '../pagamentos.sql', '../pagamentos.sql', '../revenda-segura.sql', '../revenda-segura.sql'].map((f) => `\\i '${new URL(f, AQUI).pathname}'`).join('\n')}`); // os dois últimos duas vezes: rodar de novo não pode dar erro
  Object.assign(env, { SUPABASE_URL: 'https://projeto.teste', SUPABASE_SERVICE_ROLE_KEY: 'x' });
  await import('../mercado-pago.ts');
});
beforeEach(() => {
  sql(`truncate public.avisos, public.cobrancas, public.pagamentos, public.extrato, public.clientes cascade; delete from public.regras where chave = 'preco_credito_centavos'; update public.regras set valor = '{"imagem":1000,"video":1500,"narracao":2500}' where chave = 'precos_creditos_centavos';`);
  Object.assign(env, { QUASAR_CRM_API_KEY: CRM, MERCADOPAGO_ACCESS_TOKEN: 'token-de-teste', MERCADOPAGO_WEBHOOK_SECRET: ASSINA, CRM_WEBHOOK_URL: 'https://crm.teste/api/apps/webhook/quasar-studio' });
  criados = new Map(); mp = { pagamentos: new Map() }; crm = { recebidos: [], status: 200, resposta: { ok: true, whatsapp_enviado: true } };
});

test('plano pago: libera, registra e avisa uma vez, mesmo com o aviso repetido', async () => {
  const id = cliente(), pix = await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'video', meses: 3 });
  assert.equal(pix.status, 'pending'); assert.equal(pix.valor_centavos, 13470); assert.match(pix.pix_copia_cola, /^PIX-/);
  assert.match(mp.pagamentos.get(pix.pagamento_id).corpo.date_of_expiration, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.000-03:00$/);
  await aviso(pix.pagamento_id); assert.equal(ver(id).plano, 'teste', 'pendente não libera');
  pagar(pix.pagamento_id); assert.equal((await aviso(pix.pagamento_id)).status, 200);
  const c = ver(id); assert.equal(c.plano, 'video'); assert.ok(c.dias >= 89 && c.dias <= 92);
  for (let i = 0; i < 3; i++) await aviso(pix.pagamento_id);
  assert.equal(ver(id).vence_em, c.vence_em); assert.equal(conta('pagamentos', "centavos = 13470 and origem = 'venda'"), 1); assert.equal(crm.recebidos.length, 1); assert.equal(crm.recebidos[0].evento, 'pagamento_aprovado');
});
test('dez avisos ao mesmo tempo liberam uma vez só', async () => {
  const id = cliente(), pix = await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'imagem' }); pagar(pix.pagamento_id);
  const rs = await Promise.all(Array.from({ length: 10 }, () => aviso(pix.pagamento_id))); assert.ok(rs.every((r) => r.status === 200), JSON.stringify(rs));
  assert.ok(ver(id).dias <= 31); assert.equal(conta('pagamentos'), 1); assert.equal(conta('extrato'), 1); assert.equal(crm.recebidos.length, 1);
});
test('valor ou moeda diferente não libera e chama o dono', async () => {
  for (const d of [{ transaction_amount: 1 }, { transaction_amount: 29.89 }, { transaction_amount: 500 }, { currency_id: 'ARS' }]) {
    const id = cliente(), pix = await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'imagem' }); pagar(pix.pagamento_id, d); await aviso(pix.pagamento_id); await aviso(pix.pagamento_id);
    assert.equal(ver(id).plano, 'teste'); assert.equal(conta('cobrancas', `cliente = '${id}' and estado = 'conferir'`), 1);
  }
  assert.equal(conta('pagamentos'), 0); assert.deepEqual(crm.recebidos.map((e) => [e.evento, e.motivo]), Array(4).fill(['aviso_dono', 'valor_diferente']));
});
test('preço mudou depois do Pix: vale o preço da cobrança', async () => {
  const id = cliente(), pix = await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'imagem' });
  sql(`update public.regras set valor = jsonb_set(valor, '{imagem,1}', '35') where chave = 'precos'`); pagar(pix.pagamento_id); await aviso(pix.pagamento_id);
  assert.equal(ver(id).plano, 'imagem'); assert.equal((await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'imagem' })).valor_centavos, 3500);
  sql(`update public.regras set valor = jsonb_set(valor, '{imagem,1}', '29.90') where chave = 'precos'`);
});
test('aviso sem assinatura, com assinatura errada ou sem o segredo é recusado', async () => {
  const id = cliente(), pix = await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'imagem' }); pagar(pix.pagamento_id);
  assert.equal((await aviso(pix.pagamento_id, { assinatura: null })).status, 401); assert.equal((await aviso(pix.pagamento_id, { assinatura: 'ts=1,v1=' + 'a'.repeat(64) })).status, 401);
  assert.equal((await chamar({ type: 'payment', data: { id: pix.pagamento_id } })).status, 401);
  env.MERCADOPAGO_WEBHOOK_SECRET = ''; assert.equal((await aviso(pix.pagamento_id)).status, 503); assert.equal(ver(id).plano, 'teste');
  assert.equal((await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'video' })).status, 503, 'sem o segredo, nem cobra');
});
test('pagamento de outro produto ou de cobrança que não existe é ignorado', async () => {
  const id = cliente(); mp.pagamentos.set('5', { id: 5, status: 'approved', currency_id: 'BRL', transaction_amount: 29.9, external_reference: `quasar:plano:${id}:narracao:12` });
  mp.pagamentos.set('6', { id: 6, status: 'approved', currency_id: 'BRL', transaction_amount: 29.9, external_reference: `quasar:cobranca:${randomUUID()}` });
  assert.equal((await aviso('5')).status, 200); assert.equal((await aviso('6')).status, 200); assert.equal((await aviso('7')).status, 200); assert.equal(ver(id).plano, 'teste'); assert.equal(conta('pagamentos'), 0);
});
test('CRM fora do ar: o plano libera e o aviso fica na fila até ele confirmar', async () => {
  const id = cliente(), pix = await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'imagem' }); pagar(pix.pagamento_id); crm.fora = true;
  assert.equal((await aviso(pix.pagamento_id)).status, 200); assert.equal(ver(id).plano, 'imagem'); assert.equal(conta('avisos', 'entregue_em is null'), 1);
  await doCrm('conferir'); assert.equal(crm.recebidos.length, 1, 'espera a vez antes de tentar de novo');
  const passou = () => sql(`update public.avisos set proxima_em = now() where entregue_em is null`);
  crm.fora = false; crm.resposta = { ok: true, whatsapp_enviado: false }; passou(); await doCrm('conferir'); assert.equal(conta('avisos', 'entregue_em is null'), 1, 'WhatsApp não saiu: não conta como entregue');
  crm.status = 500; passou(); await doCrm('conferir'); assert.equal(conta('avisos', 'entregue_em is null'), 1);
  crm.status = 200; crm.resposta = { ok: true, whatsapp_enviado: true }; passou(); assert.equal((await doCrm('conferir')).avisos, 1); passou(); await doCrm('conferir'); assert.equal(crm.recebidos.length, 4);
});
test('aviso do Mercado Pago perdido: a conferência e o "já paguei" resolvem', async () => {
  const a = cliente(), b = cliente(), pa = await doCrm('criar_pix', { cliente_id: a, tipo: 'plano', plano: 'imagem' }), pb = await doCrm('criar_pix', { cliente_id: b, tipo: 'plano', plano: 'video' });
  assert.equal((await doCrm('ja_paguei', { cliente_id: b })).situacao, 'aberta'); assert.equal(ver(b).plano, 'teste');
  pagar(pb.pagamento_id); assert.equal((await doCrm('ja_paguei', { cliente_id: b })).situacao, 'paga'); assert.equal(ver(b).plano, 'video');
  pagar(pa.pagamento_id); mp.fora = true; assert.equal((await doCrm('conferir')).falhas, 1); mp.fora = false; await doCrm('conferir'); assert.equal(ver(a).plano, 'imagem');
});
test('conta bloqueada não gera cobrança; bloqueada depois do Pix, o pagamento vale e o dono é avisado', async () => {
  const x = cliente({ ativo: false }), r = await doCrm('criar_pix', { cliente_id: x, tipo: 'plano', plano: 'imagem' }); assert.equal(r.status, 409); assert.equal(r.motivo, 'bloqueado'); assert.equal(criados.size, 0);
  const id = cliente(), pix = await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'imagem' }); sql(`update public.clientes set ativo = false where id = '${id}'`); pagar(pix.pagamento_id); await aviso(pix.pagamento_id);
  assert.equal(ver(id).ativo, false); assert.equal(conta('pagamentos'), 1); assert.ok(crm.recebidos.some((e) => e.motivo === 'pagou_bloqueado'));
});
test('quem não pode comprar aqui: cliente de revendedor, conta sem prazo e o dono', async () => {
  const rev = cliente({ revendedor: true }), dono = cliente(); sql(`update public.clientes set papel = 'dono' where id = '${dono}'`);
  for (const [id, motivo] of [[cliente({ de: rev }), 'cliente_revendedor'], [cliente({ plano: 'narracao', vence: 'null' }), 'sem_vencimento'], [dono, 'nao_achei'], [randomUUID(), 'nao_achei'], ['x', 'pedido']]) assert.equal((await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'imagem' })).motivo, motivo);
  for (const d of [{ plano: 'ouro' }, { meses: 2 }, { meses: 'abc' }, { plano: null }]) assert.equal((await doCrm('criar_pix', { cliente_id: rev, tipo: 'plano', plano: 'imagem', ...d })).motivo, 'pedido'); assert.equal(criados.size, 0);
});
// revendedor cadastrado pelo dono, com mensalidade em dia e política aceita; lotes: [plano, quantos, dias até vencer]
const revenda = (d = {}, lotes = []) => { const id = cliente({ revendedor: true, plano: 'imagem', vence: "now() + interval '20 days'", ...d });
  sql(`update public.clientes set politica_versao = '1.0', politica_aceita_em = now(), planos_revenda = array['imagem','video','narracao'] where id = '${id}';` + lotes.map(([p, q, dias]) => `insert into public.lotes_credito(conta, plano, comprados, resta, vale_ate) values ('${id}', '${p}', ${q}, ${q}, now() + interval '${dias} days');`).join('') + `select private.acertar_creditos('${id}');`); return id; };
const doRev = (r, d = {}) => { const id = cliente({ de: r, ...d }); if (!d.mesmoFone) sql(`update public.clientes set fone = '859${String(Math.random()).slice(2, 10)}' where id = '${id}'`); return id; };
const saldos = (id) => JSON.parse(sql(`select private.saldos('${id}')`));
const rpc = (n, d) => globalThis.__rpc(n, d), usar = (quem, alvo, p = 'imagem', m = 1) => rpc('dar_plano', { quem, alvo, p, m }), erro = async (x) => (await x).error?.message ?? null;
const comprar = async (id, creditos, plano = 'imagem') => { const pix = await doCrm('criar_pix', { cliente_id: id, tipo: 'creditos', plano, creditos }); pagar(pix.pagamento_id); await aviso(pix.pagamento_id); return pix; };

test('compra de crédito: preço de cada plano, mínimo de 10 e soma uma vez', async () => {
  const id = revenda(); for (const [plano, valor] of [['imagem', 10000], ['video', 15000], ['narracao', 25000]]) { const pix = await comprar(id, 10, plano); assert.equal(pix.valor_centavos, valor); await aviso(pix.pagamento_id); }
  assert.deepEqual(saldos(id).creditos_por_plano, { imagem: 10, video: 10, narracao: 10 }); assert.equal(ver(id).creditos, 30); assert.equal(crm.recebidos.at(-1).saldo, 30);
  const pedir = async (q) => (await doCrm('criar_pix', { cliente_id: id, tipo: 'creditos', creditos: q })).motivo; assert.equal(await pedir(9), 'minimo_creditos'); for (const q of [0, 101, 10.5, -1]) assert.equal(await pedir(q), 'pedido');
  sql(`update public.regras set valor = '{}' where chave = 'precos_creditos_centavos'`); assert.equal(await pedir(10), 'sem_preco');
});
test('quem não pode comprar crédito', async () => {
  const pedir = async (id, plano) => (await doCrm('criar_pix', { cliente_id: id, tipo: 'creditos', creditos: 10, plano })).motivo, id = revenda();
  assert.equal(await pedir(cliente()), 'nao_revendedor'); assert.equal(await pedir(revenda({ vence: "now() - interval '1 day'" })), 'mensalidade_vencida');
  sql(`update public.clientes set planos_revenda = default where id = '${id}'`); assert.equal(await pedir(id, 'video'), 'plano_nao_liberado');
  sql(`update public.clientes set politica_versao = null where id = '${id}'`); assert.equal(await pedir(id), 'sem_aceite_politica');
  const r = await rpc('registrar_aceite_politica', { alvo: id, versao: '1.0', fone: '5585911112222' }); assert.equal(r.error, null); assert.equal(ver(id).politica_aceite_fone, '85911112222'); assert.equal(await pedir(id), undefined);
});
test('comprar de novo não renova os créditos antigos, e o que vence primeiro é gasto primeiro', async () => {
  const id = revenda({}, [['imagem', 5, 3]]), antes = saldos(id).creditos_valem_ate; await comprar(id, 10);
  assert.equal(saldos(id).creditos_valem_ate, antes); assert.equal(saldos(id).creditos_vencendo, 5); assert.equal(sql(`select round(extract(epoch from max(vale_ate) - now()) / 86400) from public.lotes_credito where conta = '${id}'`), '90');
  assert.equal(await erro(usar(id, doRev(id), 'imagem', 6)), null); const s = saldos(id); assert.equal(s.creditos, 9); assert.equal(s.creditos_vencendo, 9);
});
test('crédito vencido sai do saldo, não volta com compra nova e fica no extrato', async () => {
  const id = revenda({}, [['imagem', 8, 5]]); sql(`update public.lotes_credito set vale_ate = now() - interval '1 hour'`);
  assert.equal(saldos(id).creditos, 0); assert.equal(await erro(usar(id, doRev(id))), 'credito_vencido'); assert.equal(await erro(usar(id, doRev(id), 'video')), 'sem_credito');
  const [a] = (await rpc('clientes_para_aviso', {})).data; assert.equal(a.creditos_vencidos, 8); assert.equal(a.creditos, 0); assert.equal(conta('extrato', "ref like 'vencido:%' and creditos = -8"), 1);
  await comprar(id, 10); assert.equal(ver(id).creditos, 10); assert.equal(saldos(id).creditos, 10); await rpc('clientes_para_aviso', {}); assert.equal(conta('extrato', "ref like 'vencido:%'"), 1);
});
test('devolução tira só o que aquele pagamento colocou, uma vez', async () => {
  const id = revenda({}, [['imagem', 12, 60]]), pix = await comprar(id, 10); assert.equal(ver(id).creditos, 22);
  mp.pagamentos.set('77', { ...mp.pagamentos.get(pix.pagamento_id), id: 77 }); await aviso('77'); pagar('77', { status: 'refunded' }); await aviso('77'); assert.equal(ver(id).creditos, 22, 'pagamento em dobro nunca virou crédito');
  const errado = await doCrm('criar_pix', { cliente_id: id, tipo: 'creditos', creditos: 15 }); pagar(errado.pagamento_id, { transaction_amount: 1 }); await aviso(errado.pagamento_id); pagar(errado.pagamento_id, { status: 'refunded' }); await aviso(errado.pagamento_id); assert.equal(ver(id).creditos, 22, 'valor errado nunca virou crédito');
  for (const status of ['in_mediation', 'charged_back', 'refunded']) { pagar(pix.pagamento_id, { status }); await aviso(pix.pagamento_id); } assert.equal(ver(id).creditos, 12);
  const outro = revenda(), p2 = await comprar(outro, 10); await usar(outro, doRev(outro), 'imagem', 6); pagar(p2.pagamento_id, { status: 'charged_back' }); await aviso(p2.pagamento_id); assert.equal(ver(outro).creditos, 0, 'nunca fica negativo');
});
test('auto-uso, duplicidade e outras travas da ativação', async () => {
  const id = revenda({}, [['imagem', 20, 60]]), outro = revenda({}, [['imagem', 20, 60]]); sql(`update public.clientes set fone = '85988887777' where id = '${outro}'`);
  assert.equal(await erro(usar(id, id)), 'nao_achei'); assert.equal(await erro(usar(id, doRev(id, { mesmoFone: true }))), 'auto_uso'); assert.equal(await erro(usar(id, doRev(id, { revendedor: true }))), 'auto_uso'); assert.equal(await erro(usar(id, doRev(outro))), 'nao_achei');
  const a = doRev(id), b = doRev(outro); sql(`update public.clientes set fone = '85977776666' where id in ('${a}', '${b}')`);
  const rs = await Promise.all([erro(usar(id, a)), erro(usar(outro, b))]); assert.deepEqual(rs.sort(), ['duplicado', null].sort(), 'as duas ao mesmo tempo: só uma passa'); assert.equal(ver(id).creditos + ver(outro).creditos, 39);
  const v = revenda({ vence: "now() - interval '1 day'" }, [['imagem', 5, 60]]); assert.equal(await erro(usar(v, doRev(v))), 'mensalidade_vencida'); assert.equal((await rpc('pode_revender', { quem: v })).data, false);
});
test('só o dono cadastra revendedor e mexe em crédito à mão', async () => {
  const dono = cliente({ vence: 'null' }), r = revenda({}, [['imagem', 10, 60]]), c = cliente(), f = doRev(r); sql(`update public.clientes set papel = 'dono' where id = '${dono}'`);
  assert.equal(await erro(rpc('marcar_revendedor', { quem: r, alvo: f, v: true })), 'so_dono_revenda'); assert.equal(await erro(rpc('marcar_revendedor', { quem: dono, alvo: f, v: true })), 'so_dono_revenda'); assert.equal(await erro(rpc('transferir_creditos', { quem: r, alvo: f, q: 1 })), 'so_dono_revenda');
  assert.equal(await erro(rpc('marcar_revendedor', { quem: dono, alvo: c, v: true })), null); assert.deepEqual(ver(c).planos_revenda, ['imagem']); assert.equal(await erro(rpc('mexer_creditos_plano', { quem: r, alvo: r, p: 'imagem', q: 5 })), 'proibido');
  assert.equal((await rpc('mexer_creditos_plano', { quem: dono, alvo: r, p: 'imagem', q: -4 })).data.creditos, 6); assert.equal(await erro(rpc('mexer_creditos_plano', { quem: dono, alvo: r, p: 'imagem', q: -7 })), 'sem_credito'); assert.equal((await rpc('mexer_creditos', { quem: dono, alvo: r, q: 3 })).data, 9);
  sql(`insert into auth.users(id, email) select id, email from public.clientes on conflict do nothing`); const p = (await rpc('painel_de', { quem: r })).data; assert.equal(p.eu.creditos, 9); assert.equal((await rpc('buscar_cliente_crm', { e: ver(r).email })).data.cliente.creditos_por_plano.imagem, 9);
});
test('dois toques seguidos dão o mesmo Pix; recusa e queda do Mercado Pago não prendem a pessoa', async () => {
  const id = cliente(), p = { cliente_id: id, tipo: 'plano', plano: 'imagem' }, [a, b] = await Promise.all([doCrm('criar_pix', p), doCrm('criar_pix', p)]); assert.equal(a.pagamento_id, b.pagamento_id); assert.equal(conta('cobrancas'), 1);
  const x = { ...p, plano: 'video' }; mp.fora = true; assert.equal((await doCrm('criar_pix', x)).status, 502); mp.fora = false; mp.recusa = true; assert.equal((await doCrm('criar_pix', x)).status, 502); mp.recusa = false; assert.equal((await doCrm('criar_pix', x)).status, 'pending');
});
test('devolução e contestação avisam o dono uma vez e não tiram o acesso', async () => {
  for (const [d, motivo, marca] of [[{ status: 'refunded' }, 'devolucao', 1], [{ status: 'charged_back' }, 'contestacao', 1], [{ transaction_amount_refunded: 10 }, 'devolucao_parcial', 0]]) {
    const id = cliente(), pix = await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'imagem' }); pagar(pix.pagamento_id); await aviso(pix.pagamento_id); pagar(pix.pagamento_id, d); await aviso(pix.pagamento_id); await aviso(pix.pagamento_id);
    assert.equal(crm.recebidos.filter((e) => e.motivo === motivo).length, 1, motivo); assert.equal(ver(id).plano, 'imagem'); assert.equal(conta('pagamentos', `cliente = '${id}' and devolvido_em is not null`), marca);
  }
});
test('Pix vencido fecha a cobrança; as ações do CRM pedem a chave', async () => {
  const id = cliente(), pix = await doCrm('criar_pix', { cliente_id: id, tipo: 'plano', plano: 'imagem' }); Object.assign(mp.pagamentos.get(pix.pagamento_id), { status: 'cancelled', status_detail: 'expired' }); await doCrm('conferir'); assert.equal(conta('cobrancas', "estado = 'vencida'"), 1);
  for (const acao of ['criar_pix', 'conferir', 'ja_paguei', 'outra', '']) assert.equal((await chamar({ acao, cliente_id: id })).status, 401); assert.equal((await doCrm('constructor')).status, 400);
});
test('ninguém de fora chama as funções nem lê as tabelas', () => {
  for (const papel of ['anon', 'authenticated']) for (const q of ['select * from public.cobrancas', 'select * from public.avisos', "select public.pegar_avisos(1)", "select public.receber_pagamento(gen_random_uuid(), '1', 1, 'BRL', now())", "select public.pode_revender(gen_random_uuid())", "select * from public.lotes_credito", "select public.clientes_para_aviso()", "select public.mexer_creditos_plano(null, gen_random_uuid(), 'imagem', 10, 'x')"]) assert.throws(() => execFileSync('psql', psql, { input: `set role ${papel}; ${q};`, stdio: 'pipe' }), /permission denied/);
});
