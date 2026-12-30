// Catálogo da categoria Eventos e Reality (acervo R2 do dono + modelos de exemplo prontos para 1 clique)
const Eventos = (() => {
  const FILTROS = [
    ['todos', 'Todos'],
    ['estreia', 'Estreia'],
    ['episodio', 'Episódio'],
    ['paredao', 'Paredão'],
    ['votacao', 'Votação'],
    ['eliminacao', 'Eliminação'],
    ['lider', 'Prova do Líder'],
    ['festa', 'Festa'],
  ];

  // Exemplos prontos (usados quando o acervo R2 ainda está vazio, para nunca deixar a tela sem conteúdo)
  const EXEMPLOS = [
    {
      id: 'exemplo-bbb-estreia', titulo: 'BBB 26', variacao: 'estreia',
      chamada: 'VAI COMEÇAR!', subtitulo: 'Venha conhecer os participantes da nova temporada',
      data: 'SEG 12 JAN', hora: '22H25', local: 'TV GLOBO · GLOBOPLAY',
      participantes: ['Ana Clara', 'Lucas Silva', 'Marina Costa', 'Rafael Dias', 'Camila Luz', 'Bruno Reis'],
      cor: '#ff2d78', cor2: '#ffbe2e', exemplo: true, arquivos: {}
    },
    {
      id: 'exemplo-bbb-paredao', titulo: 'BBB 26', variacao: 'paredao',
      chamada: 'PAREDÃO FORMADO!', subtitulo: 'Três participantes na berlinda — quem você quer eliminar?',
      data: 'DOMINGO', hora: '23H10', local: 'AO VIVO · GLOBO',
      participantes: ['Lucas Silva', 'Marina Costa', 'Bruno Reis'],
      cor: '#ff3344', cor2: '#ff8a00', exemplo: true, arquivos: {}
    },
    {
      id: 'exemplo-bbb-votacao', titulo: 'BBB 26', variacao: 'votacao',
      chamada: 'VOTAÇÃO ABERTA!', subtitulo: 'Vote agora e decida quem continua na casa',
      data: 'HOJE', hora: '22H25', local: 'GSHOW · AO VIVO',
      participantes: ['Ana Clara', 'Rafael Dias', 'Camila Luz'],
      cor: '#a855f7', cor2: '#00e5ff', exemplo: true, arquivos: {}
    },
    {
      id: 'exemplo-bbb-eliminacao', titulo: 'BBB 26', variacao: 'eliminacao',
      chamada: 'NOITE DE ELIMINAÇÃO!', subtitulo: 'Hoje mais um participante se despede do prêmio',
      data: 'TERÇA-FEIRA', hora: '22H25', local: 'TV GLOBO · GLOBOPLAY',
      participantes: ['Lucas Silva', 'Marina Costa', 'Bruno Reis'],
      cor: '#e61938', cor2: '#ffb703', exemplo: true, arquivos: {}
    },
    {
      id: 'exemplo-bbb-lider', titulo: 'BBB 26', variacao: 'lider',
      chamada: 'PROVA DO LÍDER!', subtitulo: 'Quem conquista a coroa e o quarto do líder hoje?',
      data: 'QUINTA-FEIRA', hora: '22H25', local: 'AO VIVO · GLOBO',
      participantes: ['Ana Clara', 'Camila Luz', 'Rafael Dias', 'Lucas Silva'],
      cor: '#ffb703', cor2: '#ff6b00', exemplo: true, arquivos: {}
    },
    {
      id: 'exemplo-bbb-festa', titulo: 'BBB 26', variacao: 'festa',
      chamada: 'HOJE TEM FESTA!', subtitulo: 'Música ao vivo, luzes e muita emoção na casa',
      data: 'SÁBADO', hora: '22H30', local: 'GLOBO · GLOBOPLAY',
      participantes: [],
      cor: '#ff2e93', cor2: '#8b5cf6', exemplo: true, arquivos: {}
    },
  ];

  const estado = { status: '', itens: [], reais: 0, filtro: 'todos' };
  const base = () => (typeof SITES !== 'undefined' && SITES.filmes ? SITES.filmes.replace(/\/?$/, '') : '');
  const midiaUrl = k => k ? `${base()}/evento-midia?k=${encodeURIComponent(k)}` : '';

  function itemDe(ev) {
    const V = (Banner.evento && Banner.evento.VARIACOES[ev.variacao]) || { nome: 'Estreia', chamada: 'VAI COMEÇAR!', cor: '#ff2d78', cor2: '#ffbe2e' };
    const arq = ev.arquivos || {};
    const dadosEv = {
      ...ev,
      imagemUrl: ev.imagemUrl || midiaUrl(arq.imagem),
      logoUrl: ev.logoUrl || midiaUrl(arq.logo),
      videoUrl: ev.videoUrl || midiaUrl(arq.video),
      musicaUrl: ev.musicaUrl || midiaUrl(arq.musica),
      locucaoUrl: ev.locucaoUrl || midiaUrl(arq.locucao),
    };
    const nome = `${ev.titulo} · ${V.nome}`;
    return {
      id: 'ev_' + ev.id,
      tipo: 'evento',
      v: 1,
      nome,
      comp: V.nome.toUpperCase(),
      sin: ev.subtitulo || V.chamada,
      resumo: [ev.data, ev.hora, ev.local].filter(Boolean).join(' · ') || V.nome,
      dados: [
        ev.data && ['Data', ev.data],
        ev.hora && ['Horário', ev.hora],
        ev.local && ['Onde assistir', ev.local],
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

  async function carregar(cb) {
    estado.status = 'buscando';
    cb && cb();
    let reais = [];
    if (base()) {
      try {
        const r = await fetch(base() + '/eventos');
        if (r.ok) {
          const j = await r.json();
          if (j && Array.isArray(j.itens)) reais = j.itens;
        }
      } catch (e) { console.warn('eventos', e && e.message); }
    }
    estado.reais = reais.length;
    const lista = reais.length ? reais : EXEMPLOS;
    estado.itens = lista.map(itemDe);
    estado.status = 'pronto';
    cb && cb();
    return estado.itens;
  }

  function itens(filtro = estado.filtro) {
    if (!filtro || filtro === 'todos') return estado.itens;
    return estado.itens.filter(it => (it.d && it.d.variacao) === filtro);
  }

  return { FILTROS, EXEMPLOS, estado, carregar, itens, itemDe };
})();
