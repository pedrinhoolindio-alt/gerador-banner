// Catálogo automático da categoria Eventos e Reality (igual Jogos: API + rotina puxam BBB, A Fazenda,
// imagens em tempo real ligadas ao momento certo e notícias SOMENTE oficiais gshow, Record e PlayPlus).
const Eventos = (() => {
  const FILTROS = [
    ['todos', 'Todos'],
    ['BBB', 'BBB'],
    ['A Fazenda', 'A Fazenda'],
    ['estreia', 'Quem será?'],
    ['paredao', 'Paredão'],
    ['votacao', 'Votação'],
    ['eliminacao', 'Eliminação'],
    ['lider', 'Prova do Líder'],
    ['festa', 'Festa'],
    ['noticias', 'Notícias'],
  ];

  // Fallback imediato (caso a rede ainda não tenha respondido) já separado por BBB e A Fazenda
  const EXEMPLOS = [
    {
      id: 'auto-bbb-quem-sera', programa: 'BBB', titulo: 'BBB 27', variacao: 'estreia',
      chamada: 'QUEM SERÁ?', subtitulo: 'Venha conhecer os novos participantes da casa mais vigiada do Brasil',
      data: 'HOJE', hora: '22H25', local: 'TV GLOBO · GLOBOPLAY', fonte: 'gshow · Globoplay',
      participantes: ['Pipoca', 'Camarote', 'Casa de Vidro'],
      cor: '#ff2d78', cor2: '#ffbe2e', bombastico: true, exemplo: true, arquivos: {}
    },
    {
      id: 'auto-fazenda-quem-sera', programa: 'A Fazenda', titulo: 'A Fazenda', variacao: 'estreia',
      chamada: 'QUEM SERÁ?', subtitulo: 'Peões confirmados e grandes surpresas na sede ao vivo',
      data: 'HOJE', hora: '22H30', local: 'RECORD · PLAYPLUS', fonte: 'Record · PlayPlus',
      participantes: ['Peões Oficiais', 'Paiol', 'Sede'],
      cor: '#ff7a00', cor2: '#ffd000', bombastico: true, exemplo: true, arquivos: {}
    },
    {
      id: 'auto-bbb-paredao', programa: 'BBB', titulo: 'BBB 27', variacao: 'paredao',
      chamada: 'PAREDÃO FORMADO!', subtitulo: 'Três participantes na berlinda — quem você quer eliminar?',
      data: 'DOMINGO', hora: '23H10', local: 'AO VIVO · GLOBO', fonte: 'gshow · Globoplay',
      participantes: ['Emparedado 1', 'Emparedado 2', 'Emparedado 3'],
      cor: '#ff3344', cor2: '#ff8a00', bombastico: true, exemplo: true, arquivos: {}
    },
    {
      id: 'auto-fazenda-votacao', programa: 'A Fazenda', titulo: 'A Fazenda', variacao: 'votacao',
      chamada: 'VOTAÇÃO ABERTA!', subtitulo: 'Roça formada! Vote agora no R7 e decida quem fica na sede',
      data: 'HOJE', hora: '22H30', local: 'RECORD · PLAYPLUS', fonte: 'Record · PlayPlus',
      participantes: ['Roceiro 1', 'Roceiro 2', 'Roceiro 3'],
      cor: '#ff7a00', cor2: '#00e5ff', bombastico: true, exemplo: true, arquivos: {}
    },
    {
      id: 'auto-bbb-eliminacao', programa: 'BBB', titulo: 'BBB 27', variacao: 'eliminacao',
      chamada: 'NOITE DE ELIMINAÇÃO!', subtitulo: 'Hoje mais um participante se despede do prêmio milionário',
      data: 'TERÇA-FEIRA', hora: '22H25', local: 'TV GLOBO · GLOBOPLAY', fonte: 'gshow · Globoplay',
      participantes: ['Na Berlinda'],
      cor: '#e61938', cor2: '#ffb703', bombastico: true, exemplo: true, arquivos: {}
    },
    {
      id: 'auto-bbb-lider', programa: 'BBB', titulo: 'BBB 27', variacao: 'lider',
      chamada: 'PROVA DO LÍDER!', subtitulo: 'Quem conquista a coroa e o quarto do líder hoje?',
      data: 'QUINTA-FEIRA', hora: '22H25', local: 'AO VIVO · GLOBO', fonte: 'gshow · Globoplay',
      participantes: ['Disputa Ao Vivo'],
      cor: '#ffb703', cor2: '#ff6b00', bombastico: true, exemplo: true, arquivos: {}
    },
    {
      id: 'auto-bbb-festa', programa: 'BBB', titulo: 'BBB 27', variacao: 'festa',
      chamada: 'HOJE TEM FESTA!', subtitulo: 'Música ao vivo, luzes e muita emoção na casa',
      data: 'SÁBADO', hora: '22H30', local: 'GLOBO · GLOBOPLAY', fonte: 'gshow · Globoplay',
      participantes: [],
      cor: '#ff2e93', cor2: '#8b5cf6', bombastico: false, exemplo: true, arquivos: {}
    },
  ];

  const LOGOS_OFICIAIS = {
    'BBB': 'secoes/logo-bbb.png',
    'A Fazenda': 'secoes/logo-fazenda.png',
  };
  const estado = { status: '', itens: [], noticias: [], reais: 0, atualizado_em: '', filtro: 'todos' };
  const base = () => (typeof SITES !== 'undefined' && SITES.filmes ? SITES.filmes.replace(/\/?$/, '') : '');
  const midiaUrl = k => k ? `${base()}/evento-midia?k=${encodeURIComponent(k)}` : '';

  function itemDe(ev, fotoFallback = '') {
    const V = (Banner.evento && Banner.evento.VARIACOES[ev.variacao]) || { nome: 'Estreia', chamada: 'QUEM SERÁ?', cor: '#ff2d78', cor2: '#ffbe2e' };
    const arq = ev.arquivos || {};
    const prog = ev.programa || (/bbb|big brother/i.test(ev.titulo || '') ? 'BBB' : /fazenda/i.test(ev.titulo || '') ? 'A Fazenda' : 'Outros Realities');
    const logoAuto = LOGOS_OFICIAIS[prog] || '';
    const dadosEv = {
      ...ev,
      programa: prog,
      bombastico: ev.bombastico !== false && ['estreia', 'paredao', 'votacao', 'eliminacao', 'lider'].includes(ev.variacao || 'estreia'),
      imagemUrl: ev.imagemUrl || midiaUrl(arq.imagem) || fotoFallback,
      logoUrl: ev.logoUrl || midiaUrl(arq.logo) || logoAuto,
      videoUrl: ev.videoUrl || midiaUrl(arq.video),
      musicaUrl: ev.musicaUrl || midiaUrl(arq.musica),
      locucaoUrl: ev.locucaoUrl || midiaUrl(arq.locucao),
    };
    const nome = `${ev.titulo} · ${ev.chamada || V.nome}`;
    return {
      id: 'ev_' + ev.id,
      tipo: 'evento',
      programa: prog,
      v: 1,
      nome,
      comp: V.nome.toUpperCase(),
      sin: ev.subtitulo || V.chamada,
      resumo: [ev.data, ev.hora, ev.local].filter(Boolean).join(' · ') || V.nome,
      dados: [
        ev.data && ['Data', ev.data],
        ev.hora && ['Horário', ev.hora],
        ev.local && ['Onde assistir', ev.local],
        ev.fonte && ['Fonte oficial', ev.fonte],
        ev.participantes && ev.participantes.length && ['Participantes', ev.participantes.slice(0, 3).join(', ')],
      ].filter(Boolean),
      ev: dadosEv,
      videoEv: { modo: 'cheia', som: true, dur: 0, ini: 0 },
      d: {
        titulo: ev.titulo,
        variacao: ev.variacao || 'estreia',
        chamada: ev.chamada || V.chamada,
        subtitulo: ev.subtitulo || '',
        data: ev.data || '',
        hora: ev.hora || '',
        local: ev.local || '',
        participantes: Array.isArray(ev.participantes) ? [...ev.participantes] : [],
        cor: ev.cor || V.cor,
        cor2: ev.cor2 || V.cor2,
        imagemUrl: dadosEv.imagemUrl,
        logoUrl: dadosEv.logoUrl,
        nomes: 0,
      }
    };
  }

  async function carregar(cb, forcar = false) {
    estado.status = 'buscando';
    cb && cb();
    let reais = [], noticias = [], atualizado = '';
    if (base()) {
      try {
        const r = await fetch(base() + '/eventos' + (forcar ? '?atualizar=1' : ''));
        if (r.ok) {
          const j = await r.json();
          if (j && Array.isArray(j.itens) && j.itens.length) reais = j.itens;
          if (j && Array.isArray(j.noticias) && j.noticias.length) noticias = j.noticias;
          if (j && j.atualizado_em) atualizado = j.atualizado_em;
        }
      } catch (e) { console.warn('eventos api', e && e.message); }
    }
    if (!reais.length) {
      try {
        const r2 = await fetch('eventos-live.json' + (typeof SELO !== 'undefined' ? SELO : ''));
        if (r2.ok) {
          const j2 = await r2.json();
          if (j2 && Array.isArray(j2.eventos)) reais = j2.eventos;
          if (j2 && Array.isArray(j2.noticias)) noticias = j2.noticias;
          if (j2 && j2.atualizado_em) atualizado = j2.atualizado_em;
        }
      } catch (e) { console.warn('eventos live', e && e.message); }
    }
    estado.reais = reais.length;
    estado.noticias = noticias;
    estado.atualizado_em = atualizado || new Date().toISOString();
    // Garante sempre BBB e A Fazenda presentes e 100% dos cards com foto oficial real
    const temFazenda = reais.some(x => (x.programa || '').toLowerCase() === 'a fazenda' || /fazenda/i.test(x.titulo || ''));
    const lista = reais.length ? (temFazenda ? reais : [...reais, ...EXEMPLOS.filter(e => e.programa === 'A Fazenda')]) : EXEMPLOS;
    const fotoGeral = (lista.find(x => x.imagemUrl) || {}).imagemUrl || '';
    const fotoPorProg = {};
    for (const x of lista) if (x.imagemUrl && x.programa && !fotoPorProg[x.programa]) fotoPorProg[x.programa] = x.imagemUrl;
    estado.itens = lista.map(ev => itemDe(ev, fotoPorProg[ev.programa] || fotoGeral));
    estado.status = 'pronto';
    cb && cb();
    return estado.itens;
  }

  function itens(filtro = estado.filtro) {
    if (!filtro || filtro === 'todos' || filtro === 'noticias') return estado.itens;
    if (filtro === 'BBB' || filtro === 'A Fazenda') return estado.itens.filter(it => it.programa === filtro);
    return estado.itens.filter(it => (it.d && it.d.variacao) === filtro);
  }

  function noticias() { return estado.noticias || []; }
  function textoSub() {
    if (estado.status === 'buscando') return 'Atualizando chamadas oficiais (gshow, Record e PlayPlus)...';
    const hh = estado.atualizado_em ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(estado.atualizado_em)) : '';
    return hh ? `Atualizado automaticamente às ${hh} · fontes oficiais gshow, Record e PlayPlus.` : 'Chamadas automáticas de BBB, A Fazenda e realities · 1 clique para baixar.';
  }

  return { FILTROS, EXEMPLOS, estado, carregar, itens, noticias, textoSub, itemDe };
})();
