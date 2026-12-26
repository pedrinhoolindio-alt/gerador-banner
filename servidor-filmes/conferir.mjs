// Confere a lista antes de instalar. O registro do GitHub é público: aqui só saem contagens e o site onde as imagens estão, nunca o endereço da lista, títulos ou acesso.
import { abrirLista, servidor } from './lista.js';
const E = process.env, falta = ['LISTA_ENDERECO', 'LISTA_USUARIO', 'LISTA_SENHA'].filter(n => !String(E[n] || '').trim());
// esconde também os pedaços: o GitHub só esconde sozinho o valor inteiro
for (const v of String(E.LISTA_ENDERECO || '').split(/[,\s]+/).filter(Boolean)) { const b = servidor(v); if (b) { const u = new URL(b); [b, u.host, u.hostname].forEach(x => console.log('::add-mask::' + x)); } }
for (const v of [E.LISTA_USUARIO, E.LISTA_SENHA]) { const x = String(v || '').trim(); if (x.length > 2) { console.log('::add-mask::' + x); console.log('::add-mask::' + encodeURIComponent(x)); } }
const pesos = [], L = abrirLista(process.env, async (u, o) => { const r = await fetch(u, o), t = await r.text(); pesos.push(t.length); return new Response(t, { status: r.status, headers: r.headers }); });
if (falta.length) { console.log('Falta guardar: ' + falta.join(', ')); process.exit(1); } if (!L.pronta) { console.log('LISTA_ENDERECO não parece um endereço.'); process.exit(1); }
const pc = (n, t) => t ? Math.round(n / t * 100) + '%' : '0%', soma = (o, k) => { if (k) o[k] = (o[k] || 0) + 1; }, dizer = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} (${n})`).join(', ') || 'nenhuma';
try { const cs = await L.categorias();
  for (const tipo of ['filme', 'serie']) { const c = cs.filter(x => x.tipo === tipo), casas = {}, campos = { ano: 0, nota: 0, genero: 0, entrou: 0 }; let total = 0, maior = 0; const amostra = [];
    for (const x of c.slice(0, 80)) { pesos.length = 0; const bruto = await L.pedir(tipo === 'serie' ? 'get_series' : 'get_vod_streams', { category_id: x.id }); maior = Math.max(maior, ...pesos); (Array.isArray(bruto) ? bruto : []).forEach(b => soma(casas, L.origemDaImagem(b.stream_icon || b.cover))); const l = await L.categoria(tipo, x.id); total += l.length; l.forEach(i => Object.keys(campos).forEach(k => i[k] && campos[k]++)); if (l[0] && amostra.length < 10) amostra.push(l[0].id); }
    console.log(`\n${tipo === 'serie' ? 'Séries' : 'Filmes'}: ${c.length} categorias, ${total} títulos. Maior categoria: ${Math.round(maior / 1024)} KB`); console.log('Na lista:', Object.entries(campos).map(([k, n]) => `${k} ${pc(n, total)}`).join(', ')); console.log('Cartazes em:', dizer(casas));
    const tem = {}, fundos = {}; for (const id of amostra) { const r = await L.pedir(tipo === 'serie' ? 'get_series_info' : 'get_vod_info', tipo === 'serie' ? { series_id: id } : { vod_id: id }), f = r.info && r.info.backdrop_path; soma(fundos, L.origemDaImagem(Array.isArray(f) ? f[0] : f)); const t = await L.titulo(tipo, id); Object.keys(t).forEach(k => t[k] && soma(tem, k)); }
    console.log(`Ao abrir (${amostra.length} títulos):`, Object.entries(tem).map(([k, n]) => `${k} ${pc(n, amostra.length)}`).join(', ')); console.log('Artes largas em:', dizer(fundos)); }
} catch (e) { console.log('A lista não respondeu daqui: ' + (L.motivo.ultimo || 'erro ao ler') + '.'); process.exit(1); }
