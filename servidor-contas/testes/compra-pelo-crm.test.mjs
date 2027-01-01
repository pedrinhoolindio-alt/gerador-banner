// Testa a compra pelo robô do WhatsApp (plano, créditos, renovação, suporte) com o código de verdade, num Postgres local e vazio. Não usa internet nem chave real.
// Como rodar (Node 22.18 ou mais novo e psql):  PGURL=postgres://.../banco_vazio node --test servidor-contas/testes/compra-pelo-crm.test.mjs
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { execFile, execFileSync } from 'node:child_process';
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';

const PG = process.env.PGURL, AQUI = new URL('.', import.meta.url);
if (!PG || !/localhost|127\.0\.0\.1|%2F/i.test(PG)) throw new Error('Informe PGURL de um Postgres local e vazio.');
const psql = ['-XqAt', '-v', 'ON_ERROR_STOP=1', '-d', PG];
const sql = (q) => execFileSync('psql', psql, { input: q, encoding: 'utf8' }).trim();
const lit = (v) => v === null || v === undefined ? 'null' : "'" + String(typeof v === 'object' ? JSON.stringify(v) : v).replace(/'/g, "''") + "'";
const rodar = (q) => new Promise((ok) => {
  const f = execFile('psql', [...psql, '-v', 'VERBOSITY=terse'], (e, saida, erro) => e
    ? ok({ data: null, error: { message: /ERROR:\s+(.*)/.exec(erro)?.[1]?.trim() ?? erro } })
    : ok({ data: JSON.parse(saida.trim() || 'null'), error: null }));
  f.stdin.end(`set role service_role; ${q}`);
});
// o mínimo do cliente do Supabase que a função usa, em cima do Postgres
function tabela(nome) {
  const onde = []; let op = 'select', dados, um = false, contar = false, lim = '';
  const w = () => onde.length ? ' where ' + onde.join(' and ') : '';
  const q = {
    select(_c, o) { contar = Boolean(o?.count); return q; }, insert(d) { op = 'insert'; dados = d; return q; }, update(d) { op = 'update'; dados = d; return q; }, delete() { op = 'delete'; return q; },
    eq(c, v) { onde.push(`${c} = ${lit(v)}`); return q; }, is(c, v) { onde.push(`${c} is ${v}`); return q; }, gt(c, v) { onde.push(`${c} > ${lit(v)}`); return q; }, limit(n) { lim = ` limit ${n}`; return q; }, maybeSingle() { um = true; return q; },
    async then(ok, ruim) {
      const t = `public.${nome}`, k = dados && Object.keys(dados);
      const c = op === 'insert' ? `insert into ${t}(${k}) values (${k.map((x) => lit(dados[x]))})` : op === 'update' ? `update ${t} set ${k.map((x) => `${x} = ${lit(dados[x])}`)}${w()}` : op === 'delete' ? `delete from ${t}${w()}`
        : contar ? `select count(*) from ${t}${w()}` : `select coalesce(json_agg(x), '[]') from (select * from ${t}${w()}${lim}) x`;
      const r = await rodar(c);
      if (contar) return ok({ data: null, count: r.data, error: r.error });
      return Promise.resolve(um && r.data ? { ...r, data: r.data[0] ?? null } : r).then(ok, ruim);
    },
  };
  return q;
}
let quebra = null;
globalThis.__adm = {
  rpc: (n, d = {}) => quebra === n ? Promise.resolve({ data: null, error: { message: 'caiu' } }) : rodar(`select to_json(public.${n}(${Object.entries(d).map(([k, v]) => `${k} => ${lit(v)}`).join(', ')}));`),
  from: tabela,
  auth: { admin: {
    async createUser({ email, app_metadata }) { const id = randomUUID(); try { sql(`insert into auth.users(id, email, raw_app_meta_data) values ('${id}', ${lit(email)}, ${lit(app_metadata ?? {})})`); return { data: { user: { id } }, error: null }; } catch { return { data: {}, error: { code: 'email_exists' } }; } },
    async generateLink({ email }) { const id = sql(`select id from auth.users where email = ${lit(email)}`); return { data: { user: id ? { id } : null, properties: { hashed_token: 'passe' } }, error: null }; },
    async deleteUser(id) { sql(`delete from auth.users where id = '${id}'`); return { error: null }; },
  } },
};
registerHooks({ resolve: (s, c, n) => s.startsWith('npm:@supabase/supabase-js') ? { url: 'data:text/javascript,' + encodeURIComponent('export const createClient=()=>globalThis.__adm'), shortCircuit: true } : n(s, c) });

const chave = generateKeyPairSync('ed25519'), outra = generateKeyPairSync('ed25519');
const publica = chave.publicKey.export({ format: 'jwk' }).x;
const env = { SUPABASE_URL: 'https://projeto.teste', SUPABASE_SERVICE_ROLE_KEY: 'x', QUASAR_CRM_API_KEY: 'chave-antiga-do-crm', QUASAR_CRM_CHAVE_PUBLICA: publica };
let funcao; globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { funcao = f; } };
globalThis.fetch = async (u) => { throw new Error('não podia chamar ' + u); };
async function chamar(corpo, { com = chave.privateKey, quando = Date.now(), troca, cab = {} } = {}) {
  const bruto = JSON.stringify(corpo), a = com ? `${quando}.${sign(null, Buffer.from(`quasar-studio.${quando}.${bruto}`), com).toString('base64url')}` : '';
  const r = await funcao(new Request('https://funcao.teste/', { method: 'POST', headers: { ...(a ? { 'x-quasar-crm-assinatura': a } : {}), ...cab }, body: troca ?? bruto }));
  return { http: r.status, ...(await r.json()) };
}
const FONE = '5585999990001';
const comprar = (d = {}) => chamar({ acao: 'crm_comprar', tipo: 'plano', plano: 'video', meses: 1, nome: 'Ana Teste', email: 'ana@exemplo.test', fone: FONE, ...d });
let mp = 1000;
const pix = async (b) => { const id = String(++mp); assert.equal((await chamar({ acao: 'crm_guardar_pix', cobranca: b.cobranca, pagamento_id: id, pix_copia_cola: '00020126PIX-DE-MENTIRA-' + id, conversa: 'conversa-1' })).ok, true); return id; };
const pagou = (b, id, d = {}) => chamar({ acao: 'crm_pagamento', cobranca: b.cobranca, pagamento_id: id, situacao: 'approved', valor_centavos: b.valor_centavos, moeda: 'BRL', aprovado_em: new Date().toISOString(), ...d });
const fila = async () => (await chamar({ acao: 'crm_fila' })).avisos;
const conta = async (fone = FONE) => (await chamar({ acao: 'crm_conta', fone })).conta;
const dias = (d) => Math.round((Date.parse(d) - Date.now()) / 864e5);
const cadastro = (d = {}) => { const c = { nome: 'Ana', email: 'ana@exemplo.test', fone: '85999990001', plano: 'video', vence: "now() + interval '10 days'", senha: 'x', rev: false, de: null, ativo: true, ...d };
  const id = sql(`insert into auth.users(email, encrypted_password) values (${lit(c.email)}, ${lit(c.senha)}) returning id`);
  sql(`insert into public.clientes(id,nome,email,fone,plano,vence_em,revendedor,de,ativo) values ('${id}',${lit(c.nome)},${lit(c.email)},${lit(c.fone)},'${c.plano}',${c.vence},${c.rev},${lit(c.de)},${c.ativo})`); return id; };
const contas = () => Number(sql('select count(*) from public.clientes'));

before(async () => {
  sql(['base.sql', '../planos.sql', '../painel.sql', '../limites.sql', '../crm-integracao.sql', '../sub-revenda.sql', '../pagamentos.sql', '../revenda-segura.sql', '../venda-whatsapp.sql', '../venda-whatsapp.sql', '../link-cartao.sql', '../link-cartao.sql'].map((f) => `\\i '${new URL(f, AQUI).pathname}'`).join('\n'));
  sql(`create unique index on auth.users(email); create table private.liberados(email text primary key); grant usage on schema private to service_role;
    create function public.liberar_email(e text) returns void language sql security definer set search_path to '' as $$ insert into private.liberados(email) values (lower(trim(e))) on conflict do nothing $$;
    alter table public.convites add column if not exists criado_em timestamptz default now(); grant select, insert, update, delete on public.clientes, public.convites, public.extrato, public.regras, public.cobrancas to service_role;`);
  await import('../clientes.ts');
});
beforeEach(() => { quebra = null; sql('truncate public.testes, public.extrato, public.convites, public.pagamentos, public.avisos, public.cobrancas, public.lotes_credito, public.clientes cascade; delete from auth.users;'); });

test('sem conta: paga, a conta nasce já com o plano e o link da senha vai no aviso, uma vez só', async () => {
  const ver = await comprar({ so_ver: true }); assert.equal(ver.valor_centavos, 4990); assert.equal(dias(ver.vence_previsto) >= 28, true); assert.equal(sql('select count(*) from public.cobrancas'), '0');
  const b = await comprar(); assert.equal(b.valor_centavos, 4990); assert.equal(b.pagador.email, 'ana@exemplo.test');
  assert.equal((await comprar()).cobranca, b.cobranca, 'o mesmo pedido devolve a mesma cobrança');
  const id = await pix(b); assert.equal((await comprar()).pix.pagamento_id, id);
  assert.equal(contas(), 0, 'sem pagamento não há conta');
  const rs = await Promise.all([pagou(b, id), pagou(b, id), pagou(b, id)]);
  assert.equal(rs.filter((r) => r.situacao === 'liberado').length, 1, JSON.stringify(rs));
  assert.equal((await pagou(b, id)).situacao, 'repetido');
  assert.equal(contas(), 1); const c = await conta(); assert.equal(c.plano, 'video'); assert.equal(c.situacao, 'ativo'); assert.equal(c.email, 'an•••@exemplo.test'); assert.ok(dias(c.vence_em) >= 28 && dias(c.vence_em) <= 31);
  const a = await fila(); assert.equal(a.length, 1); assert.equal(a[0].evento, 'pagamento_aprovado'); assert.equal(a[0].conversa, 'conversa-1'); assert.match(a[0].link_acesso, /entrar\/#convite=[\w-]{43}$/);
  assert.equal((await fila()).length, 0, 'já entregue a esta rodada');
  sql("update public.avisos set proxima_em = now()"); assert.equal((await fila()).length, 1, 'sem confirmação, volta');
  await chamar({ acao: 'crm_fila_ok', id: a[0].id }); sql("update public.avisos set proxima_em = now()"); assert.equal((await fila()).length, 0);
});
test('renovar antes do fim soma; plano mais caro entra na proporção; mais barato não perde dias; a previsão é igual ao que libera', async () => {
  for (const [de, para, meses] of [['video', 'video', 1], ['imagem', 'narracao', 3], ['narracao', 'imagem', 1], ['teste', 'video', 6]]) {
    sql('truncate public.clientes, public.cobrancas, public.pagamentos, public.extrato cascade; delete from auth.users'); cadastro({ plano: de });
    const b = await comprar({ plano: para, meses }); assert.equal(b.renova, de === para); assert.equal(b.muda, de !== para && de !== 'teste');
    assert.equal((await pagou(b, await pix(b))).situacao, 'liberado'); const c = await conta();
    assert.ok(Math.abs(Date.parse(c.vence_em) - Date.parse(b.vence_previsto)) < 60_000, `${de} ${para}`);
    const so = Number(sql(`select extract(epoch from now() + interval '${meses} months' - now()) / 86400`));
    assert.equal(Math.round(dias(c.vence_em) - so), { 'video video': 10, 'imagem narracao': 4, 'narracao imagem': 10, 'teste video': 0 }[`${de} ${para}`], `${de} ${para}`);
  }
});
test('valor diferente, outra moeda ou outro pagamento: não libera, não abre conta e avisa o dono', async () => {
  const b = await comprar(), id = await pix(b);
  for (const d of [{ valor_centavos: 100 }, { moeda: 'USD' }]) { assert.equal((await pagou(b, id, d)).situacao, 'conferir'); assert.equal(contas(), 0); sql("update public.cobrancas set estado = 'aberta'"); }
  assert.equal((await pagou(b, '999999')).situacao, 'conferir'); assert.equal(contas(), 0);
  const a = await fila(); assert.ok(a.length && a.every((x) => x.evento === 'aviso_dono')); assert.equal(a.find((x) => x.pagamento_id === id).fone, '85999990001');
});
test('cobrança de fora do Studio não existe aqui, e Pix vencido fecha e dá lugar a outro', async () => {
  assert.equal((await pagou({ cobranca: randomUUID(), valor_centavos: 4990 }, '5')).situacao, 'desconhecida');
  const b = await comprar(), id = await pix(b); assert.equal((await chamar({ acao: 'crm_a_conferir' })).cobrancas.length, 1); assert.equal((await chamar({ acao: 'crm_a_conferir', fone: FONE })).cobrancas[0].id, b.cobranca);
  await chamar({ acao: 'crm_pagamento', cobranca: b.cobranca, pagamento_id: id, situacao: 'expired' }); assert.equal(sql('select estado from public.cobrancas'), 'vencida');
  assert.equal((await chamar({ acao: 'crm_a_conferir', fone: FONE })).cobrancas.length, 0);
  const novo = await comprar(); assert.notEqual(novo.cobranca, b.cobranca);
  assert.equal((await pagou(b, id)).situacao, 'liberado', 'pagou no último minuto: o dinheiro vale');
});
test('abriu o teste depois de gerar o Pix: paga na mesma conta; e-mail tomado por outro: fica para o dono', async () => {
  const b = await comprar(), id = await pix(b); await chamar({ acao: 'crm_abrir_teste', nome: 'Ana', email: 'outro@exemplo.test', fone: FONE });
  assert.equal((await pagou(b, id)).situacao, 'liberado'); assert.equal(contas(), 1); assert.equal((await conta()).situacao, 'ativo');
  const c = await comprar({ fone: '5585999990002', email: 'bia@exemplo.test' }), ic = await pix(c); cadastro({ email: 'bia@exemplo.test', fone: '85999990003', vence: 'now()' });
  const r = await pagou(c, ic); assert.equal(r.situacao, 'conferir'); assert.equal(r.motivo, 'sem_cadastro'); assert.equal((await conta('85999990003')).situacao, 'vencido', 'a conta do outro não muda');
});
test('caiu entre abrir a conta e liberar: a nova tentativa termina sem conta dobrada', async () => {
  const b = await comprar(), id = await pix(b);
  quebra = 'ligar_conta_nova'; assert.equal((await pagou(b, id)).http, 500); quebra = null;
  assert.equal((await pagou(b, id)).http, 409, 'em andamento por 1 minuto');
  sql(`update public.cobrancas set novo = novo || jsonb_build_object('abrindo', now() - interval '2 minutes')`);
  assert.equal((await pagou(b, id)).situacao, 'liberado'); assert.equal(contas(), 1);
});
test('caiu com só o login aberto: a mesma cobrança continua de onde parou', async () => {
  const b = await comprar(), id = await pix(b); sql(`insert into auth.users(email, raw_app_meta_data) values ('ana@exemplo.test', jsonb_build_object('cobranca', '${b.cobranca}'))`);
  assert.equal((await pagou(b, id)).situacao, 'liberado'); assert.equal(contas(), 1); assert.equal(sql('select count(*) from auth.users'), '1');
});
test('login de outra pessoa com o mesmo e-mail: quem paga não fica com ele, não recebe link, e o dono confere', async () => {
  const login = (marca) => sql(`insert into auth.users(email, encrypted_password, raw_app_meta_data) values ('ana@exemplo.test', 'senha dela', ${lit(marca)}) returning id`);
  login({}); assert.equal((await comprar()).motivo, 'email_em_uso', 'já havia o login: recusa antes de cobrar'); assert.equal((await comprar({ so_ver: true })).motivo, 'email_em_uso');
  sql('delete from auth.users');
  for (const marca of [{}, null, { cobranca: randomUUID() }]) { // apareceu entre o Pix e o pagamento, sem marca ou com a de outra cobrança
    const b = await comprar(), pg = await pix(b), dono = login(marca), r = await pagou(b, pg);
    assert.equal(r.situacao, 'conferir'); assert.equal(r.motivo, 'sem_cadastro'); assert.equal(contas(), 0);
    const avisos = await fila(); assert.equal(avisos.length, 1); assert.equal(avisos[0].evento, 'aviso_dono'); assert.equal(avisos[0].motivo, 'sem_cadastro'); assert.doesNotMatch(JSON.stringify(avisos), /convite/);
    assert.notEqual((await chamar({ acao: 'crm_recuperar', fone: FONE })).ok, true); assert.equal(await conta(), null);
    assert.equal(sql(`select encrypted_password from auth.users where id = '${dono}'`), 'senha dela');
    assert.equal((await pagou(b, pg)).link_acesso, undefined); assert.equal(contas(), 0, 'o aviso repetido também não abre');
    sql('truncate public.avisos, public.cobrancas, public.pagamentos cascade; delete from auth.users;');
  }
});
test('e-mail em uso, cliente de parceiro, bloqueado e sem prazo não compram', async () => {
  const p = cadastro({ rev: true, email: 'par@exemplo.test', fone: '85999990007' }); cadastro({ email: 'ana@exemplo.test', fone: '85999990008', de: p });
  assert.equal((await comprar()).motivo, 'email_em_uso'); assert.equal((await comprar({ email: 'ana@' })).motivo, 'email');
  assert.equal((await comprar({ fone: '85999990008' })).motivo, 'cliente_revendedor'); assert.equal((await conta('85999990008')).tipo, 'de_parceiro'); assert.equal((await conta('85999990008')).parceiro, 'Ana');
  cadastro({ email: 'blo@exemplo.test', fone: '85999990009', ativo: false }); assert.equal((await comprar({ fone: '85999990009', so_ver: true })).motivo, 'bloqueado');
  cadastro({ email: 'sem@exemplo.test', fone: '85999990010', vence: 'null' }); assert.equal((await comprar({ fone: '85999990010', so_ver: true })).motivo, 'sem_vencimento');
  assert.equal((await comprar({ plano: 'tudo' })).motivo, 'pedido'); assert.equal((await comprar({ meses: 2 })).motivo, 'pedido'); assert.equal(sql('select count(*) from public.cobrancas'), '0');
});
test('parceiro: mensalidade em dia, política aceita, só os planos liberados, mínimo de 10; pagou, o crédito entra uma vez', async () => {
  const id = cadastro({ rev: true }); const cr = (d = {}) => comprar({ tipo: 'creditos', plano: 'imagem', creditos: 10, ...d });
  assert.equal((await cr()).motivo, 'sem_aceite_politica'); assert.equal((await chamar({ acao: 'crm_politica', fone: FONE, versao: '0.9' })).motivo, 'politica_mudou');
  assert.ok((await chamar({ acao: 'crm_politica', fone: FONE, versao: '1.0' })).politica_aceita_em);
  assert.equal((await cr({ creditos: 9 })).motivo, 'minimo_creditos'); assert.equal((await cr({ plano: 'video' })).motivo, 'plano_nao_liberado');
  const b = await cr(); assert.equal(b.valor_centavos, 10000); const m = await pix(b); assert.equal((await pagou(b, m)).saldo, 10); assert.equal((await pagou(b, m)).situacao, 'repetido');
  const c = await conta(); assert.equal(c.tipo, 'parceiro'); assert.equal(c.creditos_por_plano.imagem, 10);
  const a = await fila(); assert.equal(a[0].tipo, 'creditos'); assert.equal(a[0].link_acesso, undefined);
  sql(`update public.clientes set vence_em = now() where id = '${id}'`); assert.equal((await cr()).motivo, 'mensalidade_vencida');
  sql(`update public.clientes set revendedor = false`); assert.equal((await cr()).motivo, 'nao_revendedor');
});
test('link perdido: só a conta do telefone, um a cada 10 minutos, 30 minutos para trocar senha; parceiro com senha não', async () => {
  cadastro(); const r = await chamar({ acao: 'crm_recuperar', fone: FONE }); assert.equal(r.trocar, true); assert.match(r.link_acesso, /convite=/); assert.equal(r.email, 'an•••@exemplo.test');
  assert.ok(Number(sql('select extract(epoch from vence_em - now()) / 60 from public.convites')) <= 30.1);
  assert.equal((await chamar({ acao: 'crm_recuperar', fone: FONE })).motivo, 'aguarde');
  assert.equal((await chamar({ acao: 'crm_recuperar', fone: '85999990099' })).motivo, 'nao_achei');
  cadastro({ rev: true, email: 'par@exemplo.test', fone: '85999990007' }); assert.equal((await chamar({ acao: 'crm_recuperar', fone: '85999990007' })).motivo, 'parceiro');
});
test('devolução avisa o dono e não tira o plano sozinha; sem assinatura nada abre', async () => {
  const b = await comprar(), id = await pix(b); await pagou(b, id); await fila();
  await chamar({ acao: 'crm_pagamento', cobranca: b.cobranca, pagamento_id: id, situacao: 'refunded', valor_centavos: 4990 }); const a = await fila(); assert.equal(a[0].motivo, 'devolucao'); assert.equal((await conta()).situacao, 'ativo');
  for (const acao of ['crm_conta', 'crm_comprar', 'crm_guardar_pix', 'crm_pagamento', 'crm_a_conferir', 'crm_fila', 'crm_fila_ok', 'crm_politica', 'crm_recuperar']) assert.equal((await chamar({ acao, fone: FONE }, { com: null, cab: { 'x-quasar-crm-key': 'chave-antiga-do-crm' } })).http, 401, acao);
});
const LINK_CARTAO = 'https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=111-aaaa-bbbb';
const pixECartao = async (b, d = {}) => { const id = String(++mp), r = await chamar({ acao: 'crm_guardar_pix', cobranca: b.cobranca, pagamento_id: id, pix_copia_cola: '00020126PIX-DE-MENTIRA-' + id, conversa: 'conversa-1', link_cartao: LINK_CARTAO, preferencia: '111-aaaa-bbbb', ...d }); return { id, cartao: r.cartao }; };
test('cartão: outra ordem de pagamento da mesma cobrança libera uma vez, e manda fechar o Pix', async () => {
  const b = await comprar(), { id, cartao } = await pixECartao(b); assert.equal(cartao, true); assert.equal((await comprar()).pix.link_cartao, LINK_CARTAO, 'pedir de novo devolve o mesmo link');
  assert.deepEqual((await chamar({ acao: 'crm_a_conferir' })).cobrancas, [{ id: b.cobranca, mp_id: id, cartao: true }]); assert.equal((await chamar({ acao: 'crm_a_conferir', fone: FONE })).cobrancas[0].cartao, true);
  for (const situacao of ['rejected', 'cancelled']) await chamar({ acao: 'crm_pagamento', cobranca: b.cobranca, pagamento_id: '500', situacao }); assert.equal(sql('select estado from public.cobrancas'), 'aberta', 'cartão recusado não fecha nada');
  assert.equal((await pagou(b, '501', { situacao: 'in_process' })).situacao, 'in_process'); assert.equal(contas(), 0, 'em análise não libera');
  const r = await pagou(b, '502'); assert.equal(r.situacao, 'liberado'); assert.deepEqual(r.fechar, { pagamento_id: id, preferencia: '111-aaaa-bbbb' }); assert.equal(contas(), 1);
  assert.equal((await pagou(b, '502')).situacao, 'repetido'); await chamar({ acao: 'crm_pagamento', cobranca: b.cobranca, pagamento_id: id, situacao: 'cancelled' }); assert.equal(sql('select estado from public.cobrancas'), 'paga');
  const vence = (await conta()).vence_em; assert.equal((await pagou(b, id)).motivo, 'pagamento_em_dobro'); assert.equal((await conta()).vence_em, vence, 'pagou os dois: libera uma vez');
  const a = await fila(); assert.deepEqual(a.map((x) => x.motivo ?? x.evento), ['pagamento_aprovado', 'pagamento_em_dobro']); assert.equal(a[0].conversa, 'conversa-1');
  await chamar({ acao: 'crm_pagamento', cobranca: b.cobranca, pagamento_id: '502', situacao: 'charged_back', valor_centavos: 4990 }); assert.equal((await fila()).at(-1).motivo, 'contestacao');
});
test('cartão: valor errado não libera; endereço de fora não é guardado; pago pelo Pix fecha o link; análise que passa do prazo ainda é conferida', async () => {
  const b = await comprar(), { id } = await pixECartao(b); assert.equal((await pagou(b, '601', { valor_centavos: 100 })).motivo, 'valor_diferente'); assert.equal(contas(), 0); sql("update public.cobrancas set estado = 'aberta'");
  const r = await pagou(b, id); assert.equal(r.situacao, 'liberado'); assert.deepEqual(r.fechar, { pagamento_id: null, preferencia: '111-aaaa-bbbb' });
  for (const link_cartao of ['https://exemplo.test/pagar', 'http://www.mercadopago.com.br/x', 'https://www.mercadopago.com.br.exemplo.test/x']) { const c = await comprar({ plano: 'imagem' }); const g = await pixECartao(c, { link_cartao }); assert.equal(g.cartao, false); assert.equal((await pagou(c, '999')).situacao, 'conferir'); sql('delete from public.cobrancas where estado = \'conferir\''); }
  const d = await comprar({ plano: 'narracao' }), g = await pixECartao(d); await chamar({ acao: 'crm_pagamento', cobranca: d.cobranca, pagamento_id: g.id, situacao: 'expired' });
  assert.equal((await chamar({ acao: 'crm_a_conferir' })).cobrancas.some((x) => x.id === d.cobranca), true); assert.equal((await pagou(d, '700')).situacao, 'liberado');
});
test('ordem de abrir a venda: vai junto na conferência geral, nunca na do cliente, e só com pedido assinado', async () => {
  assert.equal((await chamar({ acao: 'crm_a_conferir' })).ordem, null);
  sql(`insert into public.regras(chave, valor) values ('venda_whatsapp', '{"versao":1,"aberto":true}')`);
  assert.deepEqual((await chamar({ acao: 'crm_a_conferir' })).ordem, { versao: 1, aberto: true }); assert.equal('ordem' in await chamar({ acao: 'crm_a_conferir', fone: FONE }), false);
  const sem = await chamar({ acao: 'crm_a_conferir' }, { com: null }); assert.notEqual(sem.http, 200); assert.equal(sem.ordem, undefined); sql(`delete from public.regras where chave = 'venda_whatsapp'`);
});
