// Testa o teste grátis liberado pelo WhatsApp com o código de verdade, num Postgres local e vazio. Não usa internet nem chave real.
// Como rodar (Node 22.18 ou mais novo e psql):  PGURL=postgres://.../banco_vazio node --test servidor-contas/testes/teste-pelo-crm.test.mjs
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
    async createUser({ email }) { const id = randomUUID(); try { sql(`insert into auth.users(id, email) values ('${id}', ${lit(email)})`); return { data: { user: { id } }, error: null }; } catch { return { data: {}, error: { code: 'email_exists' } }; } },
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
const abrir = (d = {}, o) => chamar({ acao: 'crm_abrir_teste', nome: 'Ana Teste', email: 'ana@exemplo.test', fone: '5585999990001', ...d }, o);
const contas = () => Number(sql('select count(*) from public.clientes'));

before(async () => {
  sql(['base.sql', '../planos.sql', '../painel.sql', '../limites.sql', '../crm-integracao.sql', '../sub-revenda.sql', '../pagamentos.sql', '../revenda-segura.sql'].map((f) => `\\i '${new URL(f, AQUI).pathname}'`).join('\n'));
  sql(`create unique index on auth.users(email); create table private.liberados(email text primary key); grant usage on schema private to service_role;
    create function public.liberar_email(e text) returns void language sql security definer set search_path to '' as $$ insert into private.liberados(email) values (lower(trim(e))) on conflict do nothing $$;
    grant select, insert, update, delete on public.clientes, public.convites, public.extrato, public.regras to service_role;`);
  await import('../clientes.ts');
});
beforeEach(() => { quebra = null; sql('truncate public.testes, public.extrato, public.convites, public.clientes cascade; delete from auth.users;'); });

test('abre a conta de 3 dias com 1 vídeo narrado e devolve o link da senha', async () => {
  const r = await abrir(); assert.equal(r.http, 200, JSON.stringify(r)); assert.equal(r.situacao, 'liberado');
  assert.match(r.link_acesso, /^https:\/\/studio\.quasaria\.com\.br\/entrar\/#convite=[\w-]{43}$/);
  assert.equal(r.teste_dias, 3); assert.equal(r.teste_narrados, 1);
  const horas = (Date.parse(r.vence_em) - Date.now()) / 3600_000; assert.ok(horas > 71.9 && horas < 72.1);
  assert.equal(sql("select plano || ' ' || fone || ' ' || coalesce(de::text, 'direto') || ' ' || revendedor from public.clientes"), 'teste 85999990001 direto false');
});
test('sem a assinatura certa nada acontece: sem ela, de outra chave, velha, com o corpo trocado ou só com a chave antiga', async () => {
  const velho = Date.now() - 6 * 60_000;
  for (const o of [{ com: null }, { com: outra.privateKey }, { quando: velho }, { troca: JSON.stringify({ acao: 'crm_abrir_teste', nome: 'X', email: 'x@exemplo.test', fone: '5585999990009' }) }, { com: null, cab: { 'x-quasar-crm-key': 'chave-antiga-do-crm' } }])
    assert.equal((await abrir({}, o)).http, 401);
  assert.equal(contas(), 0);
  // e a assinatura não abre as outras portas do CRM
  assert.equal((await chamar({ acao: 'crm_consultar', fone: '5585999990001' })).http, 401);
});
test('conferir diz se o telefone pode testar e não cria nada', async () => {
  assert.equal((await abrir({ conferir: true, email: undefined, nome: undefined })).situacao, 'pode'); assert.equal(contas(), 0);
});
test('pedido repetido: mesma conta, link novo; depois da senha criada, não', async () => {
  const a = await abrir(), b = await abrir(), c = await abrir({ conferir: true });
  assert.equal(b.id, a.id); assert.equal(c.id, a.id); assert.notEqual(b.link_acesso, a.link_acesso); assert.equal(b.vence_em && Date.parse(b.vence_em), Date.parse(a.vence_em)); assert.equal(c.email, 'ana@exemplo.test');
  assert.equal(contas(), 1); assert.equal(sql('select count(*) from public.convites'), '1');
  sql("update auth.users set encrypted_password = 'x'");
  assert.equal((await abrir({ conferir: true })).motivo, 'ja_cadastrado');
});
test('mesmo telefone escrito de outro jeito, com outro e-mail, não repete', async () => {
  await abrir(); sql("update auth.users set encrypted_password = 'x'");
  for (const fone of ['558599990001', '85 99999-0001', '85 9999-0001']) assert.equal((await abrir({ fone, email: 'bia@exemplo.test' })).http, 409);
  sql('truncate public.extrato; update public.testes set cliente = null; truncate public.convites; delete from public.clientes'); // conta apagada, o teste fica lembrado
  assert.equal((await abrir({ conferir: true })).motivo, 'ja_testou');
});
test('e-mail de outra pessoa: recusa sem devolver nada dela, e sem link', async () => {
  await abrir(); const r = await abrir({ fone: '5585999990002', email: 'ANA@exemplo.test ' });
  assert.deepEqual(r, { http: 409, erro: 'Este e-mail já está em uso.', motivo: 'email_em_uso' });
  await abrir({ fone: '5585999990003', email: 'caio.silva@gmail.com' });
  assert.equal((await abrir({ fone: '5585999990004', email: 'caiosilva+2@gmail.com' })).motivo, 'email_em_uso');
  assert.equal(contas(), 2);
});
test('cadastro feito por Pedro ou por revendedor: nunca devolve link pelo WhatsApp', async () => {
  const id = sql("insert into auth.users(email) values ('dora@exemplo.test') returning id");
  sql(`insert into public.clientes(id,nome,email,fone,plano,vence_em) values ('${id}','Dora','dora@exemplo.test','85999990005','teste',now() + interval '1 day')`);
  const r = await abrir({ fone: '5585999990005' }); assert.equal(r.motivo, 'ja_cadastrado'); assert.equal(r.link_acesso, undefined);
});
test('pedidos ao mesmo tempo no mesmo telefone criam uma conta só', async () => {
  const rs = await Promise.all(Array.from({ length: 6 }, (_, i) => abrir({ email: `p${i}@exemplo.test` })));
  assert.equal(rs.filter((r) => r.http === 200 && !r.repetido).length, 1, JSON.stringify(rs)); assert.equal(contas(), 1);
  assert.equal(sql('select count(*) from auth.users'), '1'); assert.equal(sql('select count(*) from public.testes'), '1');
});
test('se o banco cair no meio, a conta é desfeita', async () => {
  quebra = 'dar_teste'; assert.equal((await abrir()).http, 500); assert.equal(contas(), 0); assert.equal(sql('select count(*) from auth.users'), '0');
  quebra = null; assert.equal((await abrir()).situacao, 'liberado');
});
test('passou de 50 testes em 24 horas: para e deixa para uma pessoa', async () => {
  sql(`insert into public.clientes(nome,email) select 'n', 'z' || g || '@exemplo.test' from generate_series(1, 50) g; insert into public.extrato(conta,tipo,cliente,plano) select id, 'teste', id, 'teste' from public.clientes`);
  assert.equal((await abrir({ conferir: true })).motivo, 'limite_dia');
  sql("update public.extrato set em = now() - interval '25 hours' where id = (select min(id) from public.extrato)"); assert.equal((await abrir({ conferir: true })).situacao, 'pode');
});
test('e-mail e telefone incompletos', async () => {
  assert.equal((await abrir({ email: 'ana@' })).motivo, 'email'); assert.equal((await abrir({ fone: '' })).motivo, 'telefone'); assert.equal((await abrir({ nome: ' ' })).motivo, 'nome');
});
