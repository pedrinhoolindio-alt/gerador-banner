// Intermediário de narração e pacotes do Quasar Studio (ElevenLabs + Supabase).
// A chave da ElevenLabs e a service_role do Supabase ficam em segredo na Cloudflare e nunca vão para o navegador.
// Somente o dono cadastra/clona vozes e ajusta planos ou créditos; clientes ativos usam as vozes liberadas conforme o saldo.

const BASE = 'https://hwstdgykminhggfrkwhn.supabase.co';
const CHAVE_PUB = 'sb_publishable_uS_gYshRI2hjRAgMetdw3A_5vjgBnvi';
const ELEVEN = 'https://api.elevenlabs.io/v1';
const UUID = /^[0-9a-f-]{36}$/i;
const PLANOS = new Set(['teste', 'estatico', 'video', 'audio']);
const CATEGORIAS = new Set(['geral', 'futebol', 'marketing']);
const LIMITE_TEXTO = 500;
const LIMITE_TEXTO_DONO = 800;
const LIMITE_AUDIO = 15 * 1024 * 1024;

const num = (v, min, max, pad) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : pad; };
const limpo = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);

async function sb(env, caminho, { metodo = 'GET', corpo, headers = {} } = {}) {
  const srv = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!srv) throw Object.assign(new Error('sem_banco'), { status: 503 });
  const r = await fetch((env.SUPABASE || BASE) + caminho, {
    method: metodo,
    headers: { apikey: srv, Authorization: 'Bearer ' + srv, ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  const txt = await r.text();
  let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
  if (!r.ok) throw Object.assign(new Error((j && (j.message || j.error || j.hint)) || 'banco_' + r.status), { status: r.status, dados: j });
  return j;
}

async function usuario(request, env) {
  const m = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(request.headers.get('Authorization') || '');
  if (!m || m[1].length > 4000) return { erro: 'sessao', status: 401 };
  const base = env.SUPABASE || BASE;
  const r = await fetch(base + '/auth/v1/user', {
    headers: { apikey: CHAVE_PUB, Authorization: 'Bearer ' + m[1] },
    signal: AbortSignal.timeout(6000),
  }).catch(() => null);
  if (!r || !r.ok) return { erro: 'sessao', status: 401 };
  const u = await r.json().catch(() => null);
  if (!u || !UUID.test(u.id || '')) return { erro: 'sessao', status: 401 };
  let rows;
  try { rows = await sb(env, '/rest/v1/clientes?select=*&id=eq.' + u.id); }
  catch (e) { return { erro: e.message === 'sem_banco' ? 'sem_banco' : 'servidor', status: e.status === 503 ? 503 : 502 }; }
  const c = Array.isArray(rows) ? rows[0] : null;
  if (!c || c.ativo !== true) return { erro: 'bloqueado', status: 403 };
  const vencido = c.papel !== 'dono' && c.teste_ate && Date.parse(c.teste_ate) <= Date.now();
  if (vencido) return { erro: 'teste_vencido', status: 403 };
  return {
    ok: true,
    u: {
      id: c.id,
      nome: c.nome || '',
      papel: c.papel || 'cliente',
      ativo: true,
      plano: c.papel === 'dono' ? 'audio' : (PLANOS.has(c.plano) ? c.plano : 'video'),
      teste_ate: c.teste_ate || null,
      creditos_voz: Number.isFinite(+c.creditos_voz) ? +c.creditos_voz : 0,
    },
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const permitidas = String(env.ORIGENS || 'https://pedrinhoolindio-alt.github.io').split(',').map(s => s.trim());
    const origem = request.headers.get('Origin') || '';
    if (!permitidas.includes(origem)) return new Response('Origem não permitida', { status: 403 });

    const cab = {
      'Access-Control-Allow-Origin': origem,
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'authorization, content-type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin, Authorization',
      'X-Content-Type-Options': 'nosniff',
    };
    const resp = (dados, status = 200) => new Response(JSON.stringify(dados), {
      status,
      headers: { ...cab, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cab });
    if (env.LIMITE) {
      const { success } = await env.LIMITE.limit({ key: 'v:' + (request.headers.get('CF-Connecting-IP') || 'sem-ip') });
      if (!success) return resp({ erro: 'limite', recado: 'Muitas tentativas seguidas. Espere um minuto.' }, 429);
    }

    const partes = url.pathname.split('/').filter(Boolean);
    const rota = partes.join('/');

    const auth = await usuario(request, env);
    if (!auth.ok) return resp({ erro: auth.erro }, auth.status);
    const me = auth.u;
    const dono = me.papel === 'dono';

    try {
      // ---------- rotas do cliente autenticado ----------
      if (request.method === 'GET' && rota === 'eu') {
        return resp({ ...me, ilimitado: dono, elevenPronta: !!env.ELEVENLABS_API_KEY });
      }

      if (request.method === 'GET' && rota === 'vozes') {
        const vozes = await sb(env, '/rest/v1/vozes?select=id,nome,descricao,categoria,stability,similarity,style&ativa=eq.true&order=criado_em.asc');
        return resp({ vozes: vozes || [], creditos: me.creditos_voz, plano: me.plano, teste_ate: me.teste_ate, ilimitado: dono });
      }

      if (request.method === 'POST' && rota === 'narrar') {
        if (!env.ELEVENLABS_API_KEY) return resp({ erro: 'sem_voz', recado: 'Servidor de voz ainda não configurado (falta ELEVENLABS_API_KEY).' }, 503);
        const body = await request.json().catch(() => null);
        if (!body || !UUID.test(body.vozId || '')) return resp({ erro: 'voz_invalida', recado: 'Escolha uma voz válida.' }, 400);
        const maxTexto = dono ? LIMITE_TEXTO_DONO : LIMITE_TEXTO;
        const texto = String(body.texto || '').replace(/\s+/g, ' ').trim();
        if (!texto) return resp({ erro: 'texto_vazio', recado: 'Digite o texto da narração.' }, 400);
        if (texto.length > maxTexto) return resp({ erro: 'texto_longo', recado: `O texto pode ter no máximo ${maxTexto} caracteres por geração.` }, 400);
        const tipo = ['jogo', 'marketing', 'filme', 'teste'].includes(body.tipo) ? body.tipo : 'jogo';

        const filtroVoz = dono ? `id=eq.${body.vozId}` : `id=eq.${body.vozId}&ativa=eq.true`;
        const [voz] = await sb(env, `/rest/v1/vozes?select=*&${filtroVoz}`) || [];
        if (!voz) return resp({ erro: 'voz_nao_encontrada', recado: 'Essa voz não está disponível.' }, 404);

        const [deb] = await sb(env, '/rest/v1/rpc/consumir_credito_voz', { metodo: 'POST', corpo: { p_cliente: me.id } }) || [];
        if (!deb || !deb.ok) {
          const m = deb && deb.motivo;
          const recados = {
            sem_creditos: 'Seus créditos de narração acabaram. Fale com o suporte para contratar um pacote.',
            sem_plano: 'Seu plano atual é de banners estáticos. Fale com o suporte para liberar vídeos com narração.',
            teste_vencido: 'Seu período de teste de 7 dias terminou. Fale com o suporte para ativar um plano.',
            bloqueado: 'Seu acesso está pausado.',
          };
          return resp({ erro: m || 'sem_creditos', recado: recados[m] || recados.sem_creditos, creditos: deb ? deb.creditos : 0 }, m === 'bloqueado' || m === 'teste_vencido' ? 403 : 402);
        }

        const estornar = () => !deb.ilimitado && sb(env, '/rest/v1/rpc/devolver_credito_voz', { metodo: 'POST', corpo: { p_cliente: me.id } }).catch(() => 0);

        let r11;
        try {
          r11 = await fetch(`${ELEVEN}/text-to-speech/${encodeURIComponent(voz.eleven_id)}/with-timestamps?output_format=mp3_44100_128`, {
            method: 'POST',
            headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              text: texto,
              model_id: env.ELEVENLABS_MODELO || 'eleven_multilingual_v2',
              language_code: 'pt',
              voice_settings: {
                stability: num(voz.stability, 0, 1, 0.45),
                similarity_boost: num(voz.similarity, 0, 1, 0.80),
                style: num(voz.style, 0, 1, 0.35),
                use_speaker_boost: true,
              },
            }),
            signal: AbortSignal.timeout(45000),
          });
        } catch (e) {
          await estornar();
          return resp({ erro: 'eleven_rede', recado: 'O serviço de voz demorou para responder. Seu crédito foi devolvido.' }, 502);
        }

        if (!r11.ok) {
          await estornar();
          const errTxt = await r11.text().catch(() => '');
          let detalhe = '';
          try { const ej = JSON.parse(errTxt); detalhe = ej?.detail?.message || ej?.detail?.status || ''; } catch (e) {}
          return resp({ erro: 'eleven_' + r11.status, recado: 'Não consegui gerar o áudio agora. Seu crédito foi devolvido.' + (dono && detalhe ? ` (${detalhe})` : '') }, 502);
        }

        const data = await r11.json();
        const logP = sb(env, '/rest/v1/uso_voz', {
          metodo: 'POST',
          headers: { Prefer: 'return=minimal' },
          corpo: { cliente_id: me.id, voz_id: voz.id, tipo, caracteres: texto.length },
        }).catch(() => 0);
        if (ctx && ctx.waitUntil) ctx.waitUntil(logP); else await logP;

        return resp({
          audio: data.audio_base64,
          alignment: data.normalized_alignment || data.alignment || null,
          creditos: deb.creditos,
          ilimitado: deb.ilimitado,
          voz: voz.nome,
        });
      }

      // ---------- rotas exclusivas do dono ----------
      if (partes[0] === 'admin') {
        if (!dono) return resp({ erro: 'proibido' }, 403);

        if (request.method === 'GET' && rota === 'admin/clientes') {
          const cs = await sb(env, '/rest/v1/clientes?select=id,nome,papel,ativo,plano,teste_ate,creditos_voz');
          return resp({ clientes: cs || [] });
        }

        if (request.method === 'POST' && rota === 'admin/cliente') {
          const body = await request.json().catch(() => null);
          if (!body || !UUID.test(body.id || '')) return resp({ erro: 'cliente_invalido' }, 400);
          const patch = {};
          if (body.plano !== undefined) {
            if (!PLANOS.has(body.plano)) return resp({ erro: 'plano_invalido' }, 400);
            patch.plano = body.plano;
            if (body.plano !== 'teste' && body.teste_dias === undefined) patch.teste_ate = null;
          }
          if (body.teste_dias !== undefined) {
            const dias = Number(body.teste_dias);
            patch.teste_ate = dias > 0 ? new Date(Date.now() + Math.min(365, dias) * 86400000).toISOString() : null;
          }
          if (body.creditos !== undefined) {
            patch.creditos_voz = Math.max(0, Math.min(100000, Math.floor(Number(body.creditos) || 0)));
          }
          let atualizado = null;
          if (Object.keys(patch).length) {
            const rows = await sb(env, '/rest/v1/clientes?id=eq.' + body.id, {
              metodo: 'PATCH',
              headers: { Prefer: 'return=representation' },
              corpo: patch,
            });
            atualizado = Array.isArray(rows) ? rows[0] : null;
          }
          if (body.somar_creditos !== undefined && Number(body.somar_creditos) !== 0) {
            const delta = Math.max(-10000, Math.min(10000, Math.trunc(Number(body.somar_creditos))));
            const novoSaldo = await sb(env, '/rest/v1/rpc/ajustar_creditos_voz', { metodo: 'POST', corpo: { p_cliente: body.id, p_delta: delta } });
            if (atualizado) atualizado.creditos_voz = novoSaldo;
            else atualizado = { id: body.id, creditos_voz: novoSaldo };
          }
          return resp({ ok: true, cliente: atualizado });
        }

        if (request.method === 'GET' && rota === 'admin/vozes') {
          const vozes = await sb(env, '/rest/v1/vozes?select=*&order=criado_em.desc') || [];
          let conta = null;
          if (url.searchParams.get('conta') === '1' && env.ELEVENLABS_API_KEY) {
            const r11 = await fetch(`${ELEVEN}/voices`, {
              headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, Accept: 'application/json' },
              signal: AbortSignal.timeout(12000),
            }).catch(() => null);
            if (r11 && r11.ok) {
              const j = await r11.json().catch(() => ({}));
              conta = (j.voices || []).map(v => ({
                eleven_id: v.voice_id,
                nome: v.name,
                categoria: v.category || '',
                previa: v.preview_url || '',
              }));
            }
          }
          return resp({ vozes, conta, elevenPronta: !!env.ELEVENLABS_API_KEY });
        }

        if (request.method === 'POST' && rota === 'admin/vozes/clonar') {
          if (!env.ELEVENLABS_API_KEY) return resp({ erro: 'sem_voz', recado: 'Configure ELEVENLABS_API_KEY nos segredos do repositório.' }, 503);
          const form = await request.formData().catch(() => null);
          if (!form) return resp({ erro: 'formulario' }, 400);
          const nome = limpo(form.get('nome'), 60);
          const descricao = limpo(form.get('descricao'), 160);
          const categoria = CATEGORIAS.has(form.get('categoria')) ? form.get('categoria') : 'geral';
          const arquivos = form.getAll('audio').filter(f => f && typeof f.arrayBuffer === 'function' && f.size > 0);
          if (!nome) return resp({ erro: 'nome', recado: 'Digite um nome para a voz.' }, 400);
          if (!arquivos.length) return resp({ erro: 'audio', recado: 'Envie pelo menos um arquivo de áudio de amostra.' }, 400);
          const totalBytes = arquivos.reduce((s, f) => s + f.size, 0);
          if (totalBytes > LIMITE_AUDIO) return resp({ erro: 'grande', recado: 'Os arquivos juntos passam de 15 MB.' }, 400);

          const envio = new FormData();
          envio.append('name', nome);
          if (descricao) envio.append('description', descricao);
          envio.append('remove_background_noise', 'true');
          for (const f of arquivos.slice(0, 5)) envio.append('files', f, f.name || 'amostra.mp3');

          const r11 = await fetch(`${ELEVEN}/voices/add`, {
            method: 'POST',
            headers: { 'xi-api-key': env.ELEVENLABS_API_KEY },
            body: envio,
            signal: AbortSignal.timeout(45000),
          });
          const j11 = await r11.json().catch(() => ({}));
          if (!r11.ok || !j11.voice_id) {
            return resp({ erro: 'eleven_clonar', recado: j11?.detail?.message || 'A ElevenLabs recusou o clone. Confira se o plano tem Instant Voice Cloning e se o áudio está limpo.' }, 502);
          }

          const [criada] = await sb(env, '/rest/v1/vozes', {
            metodo: 'POST',
            headers: { Prefer: 'return=representation' },
            corpo: {
              nome,
              eleven_id: j11.voice_id,
              descricao,
              categoria,
              stability: num(form.get('stability'), 0, 1, 0.45),
              similarity: num(form.get('similarity'), 0, 1, 0.80),
              style: num(form.get('style'), 0, 1, 0.35),
              ativa: true,
            },
          }) || [];
          return resp({ ok: true, voz: criada });
        }

        if (request.method === 'POST' && rota === 'admin/vozes') {
          const body = await request.json().catch(() => null);
          if (!body) return resp({ erro: 'corpo' }, 400);
          if (body.id) {
            if (!UUID.test(body.id)) return resp({ erro: 'id_invalido' }, 400);
            const patch = {};
            if (body.nome !== undefined) patch.nome = limpo(body.nome, 60);
            if (body.descricao !== undefined) patch.descricao = limpo(body.descricao, 160);
            if (body.categoria !== undefined && CATEGORIAS.has(body.categoria)) patch.categoria = body.categoria;
            if (body.stability !== undefined) patch.stability = num(body.stability, 0, 1, 0.45);
            if (body.similarity !== undefined) patch.similarity = num(body.similarity, 0, 1, 0.80);
            if (body.style !== undefined) patch.style = num(body.style, 0, 1, 0.35);
            if (body.ativa !== undefined) patch.ativa = !!body.ativa;
            const [upd] = await sb(env, '/rest/v1/vozes?id=eq.' + body.id, {
              metodo: 'PATCH',
              headers: { Prefer: 'return=representation' },
              corpo: patch,
            }) || [];
            return resp({ ok: true, voz: upd });
          }
          const nome = limpo(body.nome, 60);
          const eleven_id = limpo(body.eleven_id, 80);
          if (!nome || !/^[\w-]{6,80}$/.test(eleven_id)) return resp({ erro: 'dados', recado: 'Informe o nome e o ID da voz na ElevenLabs.' }, 400);
          const [nova] = await sb(env, '/rest/v1/vozes', {
            metodo: 'POST',
            headers: { Prefer: 'return=representation' },
            corpo: {
              nome,
              eleven_id,
              descricao: limpo(body.descricao, 160),
              categoria: CATEGORIAS.has(body.categoria) ? body.categoria : 'geral',
              stability: num(body.stability, 0, 1, 0.45),
              similarity: num(body.similarity, 0, 1, 0.80),
              style: num(body.style, 0, 1, 0.35),
              ativa: body.ativa !== false,
            },
          }) || [];
          return resp({ ok: true, voz: nova });
        }

        if (request.method === 'DELETE' && partes[0] === 'admin' && partes[1] === 'vozes' && UUID.test(partes[2] || '')) {
          await sb(env, '/rest/v1/vozes?id=eq.' + partes[2], { metodo: 'DELETE', headers: { Prefer: 'return=minimal' } });
          return resp({ ok: true });
        }
      }

      return resp({ erro: 'rota' }, 404);
    } catch (e) {
      return resp({ erro: 'servidor', recado: dono ? String(e && e.message || e) : 'Não deu certo agora. Tente de novo.' }, e.status >= 400 && e.status < 600 ? e.status : 502);
    }
  },
};
