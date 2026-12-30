// Modelo "Eventos e Reality": palco, holofotes, logo grande do programa, participantes em destaque,
// variações (Estreia, Episódio, Paredão, Votação, Eliminação, Prova do Líder, Festa) e rodapé limpo para a marca do cliente.
(() => {
  const U = Banner.util, T = Banner.letra, X = Banner.texto, N = Banner.energia;
  const { por, cabe, altura, L } = T;

  const VARIACOES = {
    estreia:    { nome: 'Estreia',        selo: '★ ESTREIA · VAI COMEÇAR',   chamada: 'VAI COMEÇAR!',         cor: '#ff2d78', cor2: '#ffbe2e' },
    episodio:   { nome: 'Episódio',       selo: '● HOJE · AO VIVO',          chamada: 'NÃO PERCA HOJE!',      cor: '#00d4ff', cor2: '#3b82f6' },
    paredao:    { nome: 'Paredão',        selo: '🔥 PAREDÃO FORMADO',        chamada: 'QUEM VAI SAIR?',       cor: '#ff3344', cor2: '#ff8a00' },
    votacao:    { nome: 'Votação',        selo: '★ VOTAÇÃO ABERTA',          chamada: 'ESCOLHA SEU FAVORITO', cor: '#a855f7', cor2: '#00e5ff' },
    eliminacao: { nome: 'Eliminação',     selo: '⚡ NOITE DE ELIMINAÇÃO',    chamada: 'QUEM DEIXA A CASA?',   cor: '#e61938', cor2: '#ffb703' },
    lider:      { nome: 'Prova do Líder', selo: '★ PROVA DO LÍDER',          chamada: 'QUEM LEVA A COROA?',   cor: '#ffb703', cor2: '#ff6b00' },
    festa:      { nome: 'Festa',          selo: '★ FESTA NA CASA',           chamada: 'HOJE TEM FESTA!',      cor: '#ff2e93', cor2: '#8b5cf6' },
  };

  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function hexRgba(hex, a) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '#ff2d78');
    if (!m) return `rgba(255,45,120,${a})`;
    return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`;
  }

  // Palco cinematográfico com holofotes volumétricos e contraste de estúdio de TV
  function palco(c, W, H, cor, cor2, img, t = 0) {
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#050712');
    bg.addColorStop(0.45, '#0c0f22');
    bg.addColorStop(1, '#04050b');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    if (img && (img.naturalWidth || img.width)) {
      try {
        const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
        const k = Math.max(W / iw, H / ih), w = iw * k, h = ih * k;
        c.save();
        c.globalAlpha = 0.44;
        c.drawImage(img, (W - w) / 2, (H - h) * 0.25, w, h);
        c.restore();
      } catch (e) {}
    }

    // Grade de luz e feixes de holofotes vindos do topo (estúdio de TV)
    c.save();
    c.globalCompositeOperation = 'screen';
    const sway = Math.sin(t * 1.4) * W * 0.04;
    const beams = [
      [W * 0.12, 0, W * 0.40 + sway, H * 0.85, W * 0.26, cor, 0.38],
      [W * 0.88, 0, W * 0.60 - sway, H * 0.85, W * 0.26, cor2, 0.32],
      [W * 0.50, -H * 0.05, W * 0.50, H * 0.62, W * 0.38, cor, 0.24],
    ];
    for (const [x0, y0, x1, y1, larg, col, alp] of beams) {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, hexRgba(col, alp));
      g.addColorStop(0.65, hexRgba(col, alp * 0.24));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x0 - larg * 0.12, y0);
      c.lineTo(x0 + larg * 0.12, y0);
      c.lineTo(x1 + larg * 0.65, y1);
      c.lineTo(x1 - larg * 0.65, y1);
      c.closePath();
      c.fill();
    }
    c.restore();

    // Vinheta cinematográfica profunda para logo e textos saltarem com nitidez máxima
    const vg = c.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(4,6,14,0.82)');
    vg.addColorStop(0.26, 'rgba(4,6,14,0.48)');
    vg.addColorStop(0.54, 'rgba(4,6,14,0.62)');
    vg.addColorStop(0.78, 'rgba(4,6,14,0.88)');
    vg.addColorStop(1, 'rgba(4,6,14,0.97)');
    c.fillStyle = vg;
    c.fillRect(0, 0, W, H);

    // Vinheta lateral suave
    const rad = c.createRadialGradient(W * 0.5, H * 0.42, W * 0.18, W * 0.5, H * 0.45, Math.max(W, H) * 0.72);
    rad.addColorStop(0, 'rgba(0,0,0,0)');
    rad.addColorStop(1, 'rgba(3,5,12,0.72)');
    c.fillStyle = rad;
    c.fillRect(0, 0, W, H);
  }

  function desenhar(cv, d, formato, opts = {}) {
    const F0 = Banner.FORMATOS[formato] || Banner.FORMATOS.feed;
    const F = U.folga(F0, d.cliente);
    const W = F.w, H = F.h;
    const ehStory = formato === 'story', ehQuad = formato === 'quadrado';
    const vInfo = VARIACOES[d.variacao] || VARIACOES.estreia;
    const cor = N.acesa(d.cor || vInfo.cor);
    const cor2 = N.acesa(d.cor2 || vInfo.cor2);
    const tAnim = opts.t || 0;
    const semFundo = !!opts.semFundo;
    const m = W * 0.068;

    if (!semFundo) {
      cv.width = W; cv.height = H;
    }
    const c = opts.ctx || U.ctxDe(cv);
    if (!semFundo) {
      U.comecar();
      palco(c, W, H, cor, cor2, d.imagemImg, tAnim);
    }

    // Moldura luminosa de palco (discreta e elegante)
    if (N) {
      const x0 = W * 0.032, y0 = W * 0.032, x1 = W - x0, y1 = H - y0, ch = W * 0.062;
      N.borda(c, [[x0 + ch, y0], [x1, y0], [x1, y1 - ch], [x1 - ch, y1], [x0, y1], [x0, y0 + ch]], cor, { e: 3, forca: 0.78, quentes: [[x0 + ch, y0, 0.9], [x1 - ch, y1, 0.85]] });
      if (!semFundo) N.particulas(c, W, H, cor, cor2, H * 0.08, H * 0.86);
    }

    // 1. Selo da variação no topo
    const seloTxt = (d.selo || vInfo.selo).toUpperCase();
    const seloH = Math.round(W * (ehQuad ? 0.056 : 0.06));
    const seloFs = Math.round(seloH * 0.50);
    c.save();
    c.font = `800 ${seloFs}px "Archivo", system-ui, sans-serif`;
    const seloW = Math.min(W - 2 * m, c.measureText(seloTxt).width + seloH * 1.15);
    const seloX = (W - seloW) / 2;
    const seloY = H * (ehStory ? 0.068 : ehQuad ? 0.062 : 0.064);
    const sg = c.createLinearGradient(seloX, seloY, seloX + seloW, seloY + seloH);
    sg.addColorStop(0, cor);
    sg.addColorStop(1, cor2);
    c.shadowColor = hexRgba(cor, 0.65);
    c.shadowBlur = 24;
    rr(c, seloX, seloY, seloW, seloH, seloH / 2);
    c.fillStyle = sg;
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = '#070912';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(seloTxt, W / 2, seloY + seloH * 0.53);
    c.restore();

    // 2. Logo do programa GRANDE e proporcional (literal, sem deformar nem reinterpretar)
    const topoLogo = seloY + seloH + H * (ehStory ? 0.032 : 0.024);
    const maxLogoH = H * (opts.compacto ? 0.16 : ehStory ? 0.27 : ehQuad ? 0.25 : 0.26);
    const maxLogoW = W * 0.84;
    let yDepoisLogo = topoLogo;

    if (d.logoImg && (d.logoImg.naturalWidth || d.logoImg.width)) {
      const lw = d.logoImg.naturalWidth || d.logoImg.width;
      const lh = d.logoImg.naturalHeight || d.logoImg.height;
      const k = Math.min(maxLogoW / lw, maxLogoH / lh);
      const dw = lw * k, dh = lh * k;
      const lx = (W - dw) / 2, ly = topoLogo + (maxLogoH - dh) / 2;
      // Halo escuro suave atrás da logo para destaque limpo sobre qualquer foto
      c.save();
      const hl = c.createRadialGradient(W / 2, ly + dh / 2, dw * 0.08, W / 2, ly + dh / 2, Math.max(dw, dh) * 0.72);
      hl.addColorStop(0, 'rgba(4,6,14,0.78)');
      hl.addColorStop(0.65, 'rgba(4,6,14,0.35)');
      hl.addColorStop(1, 'rgba(4,6,14,0)');
      c.fillStyle = hl;
      c.fillRect(lx - dw * 0.25, ly - dh * 0.35, dw * 1.5, dh * 1.7);
      c.shadowColor = 'rgba(0,0,0,0.9)';
      c.shadowBlur = 24;
      c.shadowOffsetY = 6;
      c.drawImage(d.logoImg, lx, ly, dw, dh);
      c.restore();
      yDepoisLogo = ly + dh + H * 0.022;
    } else {
      const titulo = (d.titulo || 'EVENTO ESPECIAL').toUpperCase();
      const fTit = X.TEMA[d.nomes ?? 0].t;
      const pal = titulo.split(/\s+/);
      let ls = [titulo], sz = cabe(c, fTit, ls, W - 2 * m, maxLogoH * 0.68);
      for (let i = 1; i < pal.length; i++) {
        const a = [pal.slice(0, i).join(' '), pal.slice(i).join(' ')];
        const s2 = cabe(c, fTit, a, W - 2 * m, maxLogoH * 0.46);
        if (s2 > sz * 1.12) { sz = s2; ls = a; }
      }
      const alt = altura(c, fTit) * sz, lh = alt * 1.08;
      const yIni = topoLogo + alt * 0.72;
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.85)';
      c.shadowBlur = 32;
      c.shadowOffsetY = 8;
      ls.forEach((ln, idx) => {
        const yy = yIni + idx * lh;
        por(c, fTit, sz, ln, W / 2, yy, { ax: 0.5, e: 0.02, fill: '#ffffff' });
      });
      c.restore();
      yDepoisLogo = yIni + (ls.length - 1) * lh + alt * 0.65;
    }

    // 3. Base (ancorada acima do rodapé do cliente F.cliente.y)
    const yRodape = F.cliente.y - F.cliente.h * 0.68;

    // Barra de Data, Hora e Local/Canal (super legível)
    const infoItens = [
      d.data ? `📅 ${d.data.toUpperCase()}` : '',
      d.hora ? `🕒 ${d.hora.toUpperCase()}` : '',
      d.local ? `📺 ${d.local.toUpperCase()}` : '',
    ].filter(Boolean);
    const barH = Math.round(W * (ehQuad ? 0.068 : 0.072));
    const barY = yRodape - barH - H * 0.016;

    if (infoItens.length) {
      const barW = W - 2 * m;
      c.save();
      rr(c, m, barY, barW, barH, 16);
      c.fillStyle = 'rgba(7,11,22,0.88)';
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = hexRgba(cor, 0.55);
      c.stroke();

      const textoBar = infoItens.join('   ·   ');
      let fsBar = Math.round(barH * 0.42);
      c.font = `800 ${fsBar}px "Archivo", system-ui, sans-serif`;
      while (fsBar > 18 && c.measureText(textoBar).width > barW - 40) {
        fsBar -= 2;
        c.font = `800 ${fsBar}px "Archivo", system-ui, sans-serif`;
      }
      c.fillStyle = '#f8fafc';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(textoBar, W / 2, barY + barH * 0.52);
      c.restore();
    }

    // 4. Participantes em destaque (cartões com brilho de palco, entrando em cena)
    const parts = Array.isArray(d.participantes) ? d.participantes.filter(Boolean).slice(0, 6) : [];
    let yAcimaBase = (infoItens.length ? barY : yRodape) - H * 0.024;

    if (parts.length) {
      const cols = parts.length <= 3 ? parts.length : 3;
      const rows = Math.ceil(parts.length / cols);
      const gap = 14;
      const cardH = Math.round(W * (ehQuad ? 0.068 : 0.074));
      const totalH = rows * cardH + (rows - 1) * gap;
      const startY = yAcimaBase - totalH;
      const totalW = W - 2 * m;
      const cardW = (totalW - (cols - 1) * gap) / cols;

      // Rótulo discreto acima dos participantes
      const labFs = Math.round(W * 0.025);
      c.save();
      c.font = `800 ${labFs}px "Archivo", system-ui, sans-serif`;
      c.fillStyle = cor2;
      c.textAlign = 'center';
      c.fillText('PARTICIPANTES EM DESTAQUE', W / 2, startY - labFs * 0.85);
      c.restore();

      const vis = opts.progresso != null ? opts.progresso : 1;
      parts.forEach((nome, idx) => {
        const r = Math.floor(idx / cols), col = idx % cols;
        const itensLinha = r === rows - 1 ? parts.length - r * cols : cols;
        const rowW = itensLinha * cardW + (itensLinha - 1) * gap;
        const x = (W - rowW) / 2 + col * (cardW + gap);
        const y = startY + r * (cardH + gap);
        const pCard = Math.max(0, Math.min(1, (vis - idx * 0.07) / 0.25));
        const dy = (1 - pCard) * 26;

        c.save();
        c.globalAlpha = pCard;
        rr(c, x, y + dy, cardW, cardH, 14);
        const cg = c.createLinearGradient(x, y + dy, x + cardW, y + dy + cardH);
        cg.addColorStop(0, 'rgba(18,24,42,0.92)');
        cg.addColorStop(1, 'rgba(10,14,28,0.95)');
        c.fillStyle = cg;
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = idx % 2 === 0 ? hexRgba(cor, 0.72) : hexRgba(cor2, 0.72);
        c.stroke();

        // Barra lateral luminosa
        c.fillStyle = idx % 2 === 0 ? cor : cor2;
        rr(c, x + 8, y + dy + 10, 6, cardH - 20, 3);
        c.fill();

        // Nome do participante
        let fsN = Math.round(cardH * 0.38);
        c.font = `800 ${fsN}px "Archivo", system-ui, sans-serif`;
        const label = nome.toUpperCase();
        while (fsN > 16 && c.measureText(label).width > cardW - 36) {
          fsN -= 2;
          c.font = `800 ${fsN}px "Archivo", system-ui, sans-serif`;
        }
        c.fillStyle = '#ffffff';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, x + cardW / 2 + 4, y + dy + cardH * 0.52);
        c.restore();
      });

      yAcimaBase = startY - labFs * 2.1;
    }

    // 5. Chamada de impacto + subtítulo (ex.: "VAI COMEÇAR!" / "VENHA CONHECER...")
    const chamada = (d.chamada || vInfo.chamada || '').toUpperCase();
    const sub = (d.subtitulo || '').trim();
    const espacoMeio = yAcimaBase - yDepoisLogo;

    if (chamada && espacoMeio > 40) {
      const fCh = X.TEMA[0].t;
      const szCh = cabe(c, fCh, [chamada], W - 2 * m, Math.min(H * 0.082, espacoMeio * 0.52));
      const altCh = altura(c, fCh) * szCh;
      const yCh = opts.compacto
        ? yAcimaBase - (sub ? altCh * 0.95 : altCh * 0.42)
        : yDepoisLogo + espacoMeio * (sub ? 0.42 : 0.52);

      c.save();
      c.shadowColor = hexRgba(cor, 0.85);
      c.shadowBlur = 28;
      por(c, fCh, szCh, chamada, W / 2, yCh, {
        ax: 0.5, e: 0.02,
        fill: T.vertical(c, yCh, altCh, [[0, cor2], [0.5, '#ffffff'], [1, cor]])
      });
      c.restore();

      if (sub) {
        let fsS = Math.round(W * (ehQuad ? 0.032 : 0.034));
        c.save();
        c.font = `700 ${fsS}px "Archivo", system-ui, sans-serif`;
        while (fsS > 18 && c.measureText(sub).width > W - 2 * m) {
          fsS -= 2;
          c.font = `700 ${fsS}px "Archivo", system-ui, sans-serif`;
        }
        c.shadowColor = 'rgba(0,0,0,0.9)';
        c.shadowBlur = 12;
        c.fillStyle = '#e8eef7';
        c.textAlign = 'center';
        c.textBaseline = 'top';
        c.fillText(sub, W / 2, yCh + altCh * 0.74);
        c.restore();
      }
    }

    if (!semFundo) U.fechar(c, z => U.espacoCliente(z, F, { ...(d.cliente || {}), q: d.nomes ?? 0, ac: cor }));
    return cv;
  }

  Banner.evento = { desenhar, VARIACOES, palco };
})();
