// Rotina automática de Eventos e Reality — SOMENTE fontes oficiais: gshow (Globo/Globoplay), Record/R7 e PlayPlus.
// Classifica programa (BBB, A Fazenda, etc.), momento exato (Quem será?, Paredão, Votação, Eliminação, Prova do Líder, Festa),
// liga a imagem oficial em tempo real ao momento certo e marca momentos bombásticos para cortes dinâmicos de vídeo.

export const FONTES_OFICIAIS = [
  { id: 'gshow-bbb', fonte: 'gshow · Globoplay', programaPadrao: 'BBB', url: 'https://gshow.globo.com/rss/gshow/realities/bbb/' },
  { id: 'gshow-realities', fonte: 'gshow · Globoplay', programaPadrao: '', url: 'https://gshow.globo.com/rss/gshow/realities/' },
  { id: 'record-r7', fonte: 'Record · PlayPlus', programaPadrao: '', url: 'https://record.r7.com/arc/outboundfeeds/rss/?outputType=xml' },
];

const HOSTS_IMG_OK = /(^|\.)(glbimg\.com|globo\.com|r7\.com|recordtv\.com\.br|playplus\.com|cloudfront\.net)$/i;
const HOSTS_LINK_OK = /(^|\.)(gshow\.globo\.com|globoplay\.globo\.com|r7\.com|record\.r7\.com|recordtv\.r7\.com|playplus\.com)$/i;

export function urlImgOficialOk(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol !== 'https:') return false;
    if (/^\d+\.\d+\.\d+\.\d+$|^\[|localhost$/i.test(u.hostname)) return false;
    return HOSTS_IMG_OK.test(u.hostname);
  } catch { return false; }
}

function urlLinkOficialOk(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    return u.protocol === 'https:' && HOSTS_LINK_OK.test(u.hostname);
  } catch { return false; }
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…' };
function decHtml(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (_, k) => {
      if (k[0] === '#') {
        const n = k[1].toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : '';
      }
      return ENT[k.toLowerCase()] ?? ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function pegarTag(bloco, tag) {
  const m = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i').exec(bloco);
  return m ? decHtml(m[1]) : '';
}

function pegarImg(bloco) {
  const padrões = [
    /<media:content[^>]+url=["'](https:\/\/[^"']+)["']/i,
    /<media:thumbnail[^>]+url=["'](https:\/\/[^"']+)["']/i,
    /<enclosure[^>]+url=["'](https:\/\/[^"']+)["']/i,
    /src=["'](https:\/\/[^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i,
  ];
  for (const rx of padrões) {
    const m = rx.exec(bloco);
    if (m && urlImgOficialOk(m[1])) return m[1].replace(/&amp;/g, '&');
  }
  return '';
}

function detectarPrograma(texto, link, padrao) {
  const t = `${texto} ${link}`.toLowerCase();
  if (/\bbbb\b|big brother|bbb-\d+|bbb\s*\d+/.test(t)) {
    const num = /bbb[\s-]*(\d{2})/i.exec(t);
    return { programa: 'BBB', titulo: num ? `BBB ${num[1]}` : 'BBB', local: 'TV GLOBO · GLOBOPLAY', cor: '#ff2d78', cor2: '#ffbe2e' };
  }
  if (/a fazenda|a-fazenda|pe[aã]o|pe[oõ]es|ro[cç]a|fazendeiro/.test(t)) {
    const num = /fazenda[\s-]*(\d{2})/i.exec(t);
    return { programa: 'A Fazenda', titulo: num ? `A Fazenda ${num[1]}` : 'A Fazenda', local: 'RECORD · PLAYPLUS', cor: '#ff7a00', cor2: '#ffd000' };
  }
  if (/power couple|estrela da casa|ilha record|a grande conquista|masterchef|acerte ou caia/.test(t)) {
    const nome = /power couple/i.test(t) ? 'Power Couple'
      : /estrela da casa/i.test(t) ? 'Estrela da Casa'
      : /grande conquista/i.test(t) ? 'A Grande Conquista'
      : /acerte ou caia/i.test(t) ? 'Acerte ou Caia!'
      : 'Reality Oficial';
    const ehRecord = /r7\.com|record|playplus/.test(t);
    return { programa: 'Outros Realities', titulo: nome, local: ehRecord ? 'RECORD · PLAYPLUS' : 'TV GLOBO · GLOBOPLAY', cor: '#a855f7', cor2: '#00e5ff' };
  }
  if (padrao === 'BBB') return { programa: 'BBB', titulo: 'BBB', local: 'TV GLOBO · GLOBOPLAY', cor: '#ff2d78', cor2: '#ffbe2e' };
  return null;
}

function detectarMomento(texto) {
  const t = texto.toLowerCase();
  if (/pared[aã]o|berlinda|ro[cç]a|indica[cç][aã]o|contragolpe|bate e volta/.test(t)) {
    return { variacao: 'paredao', chamada: 'PAREDÃO FORMADO!', bombastico: true };
  }
  if (/elimina[cç][aã]o|eliminad[oa]|saiu da casa|deixa o programa|despedida/.test(t)) {
    return { variacao: 'eliminacao', chamada: 'NOITE DE ELIMINAÇÃO!', bombastico: true };
  }
  if (/vota[cç][aã]o|vote agora|enquete|quem voc[eê] quer/.test(t)) {
    return { variacao: 'votacao', chamada: 'VOTAÇÃO ABERTA!', bombastico: true };
  }
  if (/l[ií]der|lideran[cç]a|prova do l[ií]der|fazendeiro|prova do anjo/.test(t)) {
    return { variacao: 'lider', chamada: 'PROVA DO LÍDER!', bombastico: true };
  }
  if (/festa|show|balada|pista de dan[cç]a/.test(t)) {
    return { variacao: 'festa', chamada: 'HOJE TEM FESTA!', bombastico: false };
  }
  if (/estreia|participantes|quem ser[aá]|elenco|camarote|pipoca|casa de vidro|big day|chamada|confirmad|novo visual/.test(t)) {
    return { variacao: 'estreia', chamada: 'QUEM SERÁ?', bombastico: true };
  }
  const bomb = /briga|treta|bomba|reviravolta|expuls|desist|urgente|ao vivo|choque|pol[eê]mica/.test(t);
  return { variacao: 'episodio', chamada: bomb ? 'BOMBA NA CASA!' : 'HOJE AO VIVO!', bombastico: bomb };
}

function extrairParticipantes(titulo, subtitulo) {
  const txt = `${titulo}. ${subtitulo}`;
  const proibidos = new Set(['Big Brother', 'Brasil', 'Globo', 'Globoplay', 'Record', 'PlayPlus', 'Prova', 'Líder', 'Paredão', 'Festa', 'Hoje', 'Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Internet', 'Brasil', 'Clone', 'Harry Potter', 'Cidade', 'Deus', 'Acerte', 'Caia', 'Fazenda']);
  const achados = [];
  const rx = /\b([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]{2,16}\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]{2,16})\b/g;
  let m;
  while ((m = rx.exec(txt)) && achados.length < 6) {
    const n = m[1].trim();
    if (!proibidos.has(n) && !n.split(' ').some(p => proibidos.has(p)) && !achados.includes(n)) achados.push(n);
  }
  return achados;
}

function slug(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'evento';
}

function formatarDataBR(pubDate) {
  try {
    const d = new Date(pubDate);
    if (isNaN(d.getTime())) return { data: 'HOJE', hora: '22H25', iso: new Date().toISOString() };
    const agora = new Date();
    const mesmoDia = d.toISOString().slice(0, 10) === agora.toISOString().slice(0, 10);
    const data = mesmoDia ? 'HOJE' : new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: 'short' }).format(d).replace('.', '').toUpperCase();
    return { data, hora: '22H25', iso: d.toISOString() };
  } catch {
    return { data: 'HOJE', hora: '22H25', iso: new Date().toISOString() };
  }
}

export async function coletarRealities(proxyBase = '') {
  const resultados = await Promise.all(FONTES_OFICIAIS.map(async f => {
    try {
      const r = await fetch(f.url, { headers: { 'User-Agent': 'QuasarStudio/1.0 (+https://studio.quasaria.com.br)' }, signal: AbortSignal.timeout(7000) });
      if (!r.ok) return [];
      const xml = await r.text();
      const itens = [];
      const rx = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
      let m;
      while ((m = rx.exec(xml)) && itens.length < 24) {
        const bloco = m[1];
        const titulo = pegarTag(bloco, 'title');
        const link = pegarTag(bloco, 'link');
        if (!titulo || !urlLinkOficialOk(link)) continue;
        const sub = pegarTag(bloco, 'atom:subtitle') || pegarTag(bloco, 'description').slice(0, 140);
        const pub = pegarTag(bloco, 'pubDate');
        const img = pegarImg(bloco);
        const prog = detectarPrograma(`${titulo} ${sub}`, link, f.programaPadrao);
        if (!prog) continue;
        const mom = detectarMomento(`${titulo} ${sub}`);
        const dt = formatarDataBR(pub);
        const parts = extrairParticipantes(titulo, sub);
        itens.push({
          fonte: f.fonte,
          link,
          tituloNoticia: titulo,
          subtitulo: (sub || titulo).slice(0, 110),
          imgOficial: img,
          imagemUrl: img && proxyBase ? `${proxyBase}/evento-img?u=${encodeURIComponent(img)}` : img,
          ...prog,
          ...mom,
          ...dt,
          participantes: parts,
        });
      }
      return itens;
    } catch {
      return [];
    }
  }));

  const vistos = new Set();
  const todas = [];
  for (const lista of resultados) {
    for (const it of lista) {
      if (vistos.has(it.link)) continue;
      vistos.add(it.link);
      todas.push(it);
    }
  }
  todas.sort((a, b) => String(b.iso).localeCompare(String(a.iso)));

  // Seleciona os melhores cards automáticos (separando BBB e A Fazenda no topo + variações)
  const eventos = [];
  const chavesEv = new Set();
  for (const n of todas) {
    const k = `${n.programa}:${n.variacao}`;
    if (chavesEv.has(k) && eventos.length >= 8) continue;
    chavesEv.add(k);
    const SUBS_TV = {
      estreia: n.programa === 'A Fazenda' ? 'Peões confirmados e grandes surpresas na sede!' : 'A casa mais vigiada do Brasil está chegando!',
      paredao: 'Quem você quer eliminar? A disputa começou!',
      votacao: 'Seu voto decide quem continua no jogo!',
      eliminacao: 'Hoje mais um participante se despede do prêmio!',
      lider: 'Quem vai conquistar a coroa e o poder hoje?',
      festa: 'Música ao vivo, luzes e muita emoção na casa!',
      episodio: n.tituloNoticia.length <= 58 ? n.tituloNoticia : 'Tudo ao vivo com emoção do começo ao fim!',
    };
    const subCurto = SUBS_TV[n.variacao] || 'Acompanhe tudo ao vivo!';
    eventos.push({
      id: `auto-${slug(n.titulo)}-${n.variacao}-${eventos.length + 1}`,
      auto: true,
      programa: n.programa,
      titulo: n.titulo,
      variacao: n.variacao,
      chamada: n.chamada,
      subtitulo: subCurto,
      data: n.data,
      hora: n.hora,
      local: n.local,
      participantes: n.participantes,
      cor: n.cor,
      cor2: n.cor2,
      bombastico: n.bombastico,
      imagemUrl: n.imagemUrl,
      fonte: n.fonte,
      linkOficial: n.link,
      atualizado_em: n.iso,
      textoVoz: `${n.chamada} ${n.titulo}! ${subCurto}`,
      arquivos: {},
    });
    if (eventos.length >= 14) break;
  }

  const noticias = todas.slice(0, 20).map(n => ({
    titulo: n.tituloNoticia,
    resumo: n.subtitulo,
    link: n.link,
    fonte: n.fonte,
    programa: n.programa,
    variacao: n.variacao,
    bombastico: n.bombastico,
    quando: n.iso,
    imagemUrl: n.imagemUrl,
  }));

  return { atualizado_em: new Date().toISOString(), fontes: ['gshow', 'Record', 'PlayPlus'], eventos, noticias };
}
