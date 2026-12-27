// Quasar Studio: Suporte interno por Tickets de Atendimento dentro do aplicativo.
// Qualquer cliente logado abre um ticket com número de protocolo (#QS-X), acompanha o status e responde sem sair do app.
(() => {
  const A = window.QuasarAcesso;
  if (!A) return;

  const CATS = [
    ['duvida', 'Dúvida de uso'],
    ['tecnico', 'Problema técnico'],
    ['video', 'Vídeo / Narração'],
    ['plano', 'Plano / Acesso'],
    ['revenda', 'Revenda'],
    ['outro', 'Outro']
  ];
  const STATUS = {
    aberto: ['Aberto', '#fbbf24', 'rgba(251,191,36,.16)'],
    em_atendimento: ['Em atendimento', '#60a5fa', 'rgba(96,165,250,.16)'],
    aguardando_cliente: ['Respondido', '#34d399', 'rgba(52,211,153,.16)'],
    resolvido: ['Resolvido', '#94a3b8', 'rgba(148,163,184,.16)']
  };
  const CAT_LABEL = Object.fromEntries(CATS);
  const el = (t, o = {}, ...f) => {
    const e = document.createElement(t);
    for (const [k, v] of Object.entries(o)) k in e ? (e[k] = v) : e.setAttribute(k, v);
    e.append(...f.filter((x) => x != null && x !== false));
    return e;
  };
  const dataBr = (iso) =>
    iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' }) : '';

  const style = el('style', {
    textContent: `
      #qsSupBtn{position:fixed;right:16px;bottom:16px;z-index:85;display:inline-flex;align-items:center;gap:7px;height:40px;padding:0 15px;border-radius:999px;border:1px solid rgba(124,187,255,.38);background:rgba(9,16,30,.92);color:#eef4fa;font:600 13.5px/1 system-ui,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.45);backdrop-filter:blur(10px);cursor:pointer;transition:transform .16s,border-color .16s,background .16s}
      #qsSupBtn:hover{transform:translateY(-1px);border-color:rgba(124,187,255,.75);background:#122240}
      #qsSupFundo{position:fixed;inset:0;z-index:94;background:rgba(2,6,14,.72);backdrop-filter:blur(6px)}
      #qsSupModal{position:fixed;right:16px;bottom:16px;z-index:95;width:min(460px,calc(100vw - 24px));max-height:min(82vh,640px);display:flex;flex-direction:column;border-radius:16px;border:1px solid rgba(255,255,255,.12);background:linear-gradient(180deg,#101a2e,#09101d);color:#eef4fa;box-shadow:0 24px 64px rgba(0,0,0,.62);font:400 14px/1.45 system-ui,sans-serif;overflow:hidden}
      #qsSupModal[hidden],#qsSupFundo[hidden]{display:none}
      .qs-sh{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;border-bottom:1px solid rgba(255,255,255,.09);background:rgba(5,9,18,.6)}
      .qs-sh h3{margin:0;font-size:15.5px;font-weight:700;color:#fff}.qs-sh small{display:block;font-size:12px;color:#93a4b8}
      .qs-sb{padding:14px 16px;overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:12px}
      .qs-btn{height:34px;padding:0 12px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#eef4fa;font:600 13px/1 system-ui,sans-serif;cursor:pointer}
      .qs-btn:hover:not(:disabled){background:rgba(255,255,255,.12)}.qs-btn:disabled{opacity:.5;cursor:default}
      .qs-btn.prim{background:#1268f0;border-color:#4f9bff;color:#fff}.qs-btn.prim:hover:not(:disabled){background:#1c74ff}
      .qs-msg{margin:0;padding:9px 12px;border-radius:9px;font-size:13px;background:rgba(248,113,113,.14);border:1px solid rgba(248,113,113,.3);color:#fecaca}
      .qs-msg.ok{background:rgba(52,211,153,.14);border-color:rgba(52,211,153,.3);color:#a7f3d0}
      .qs-msg:empty{display:none}
      .qs-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
      .qs-item{width:100%;text-align:left;padding:11px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.03);color:#eef4fa;cursor:pointer;display:flex;flex-direction:column;gap:4px}
      .qs-item:hover{border-color:rgba(124,187,255,.45);background:rgba(18,104,240,.1)}
      .qs-item-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .qs-badge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700}
      .qs-form{display:flex;flex-direction:column;gap:10px}
      .qs-form label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:#b8c7d8}
      .qs-form input,.qs-form select,.qs-form textarea{border-radius:8px;border:1px solid rgba(255,255,255,.15);background:#070d19;color:#fff;padding:8px 10px;font:inherit;font-size:13.5px;outline:0}
      .qs-form input:focus,.qs-form select:focus,.qs-form textarea:focus{border-color:#4f9bff}
      .qs-chat{display:flex;flex-direction:column;gap:8px;max-height:270px;overflow-y:auto;padding:8px;border-radius:10px;background:rgba(4,8,16,.65);border:1px solid rgba(255,255,255,.07)}
      .qs-b{max-width:86%;padding:9px 11px;border-radius:10px;font-size:13.5px;white-space:pre-wrap;word-break:break-word}
      .qs-b.cliente{align-self:flex-end;background:rgba(18,104,240,.28);border:1px solid rgba(79,155,255,.35)}
      .qs-b.dono{align-self:flex-start;background:#15223b;border:1px solid rgba(255,255,255,.1)}
      .qs-b small{display:block;margin-top:4px;font-size:11px;color:#93a4b8}
      @media (max-width:520px){#qsSupModal{right:8px;left:8px;bottom:8px;width:auto;max-height:86vh}#qsSupBtn{right:10px;bottom:10px;height:36px;padding:0 12px;font-size:12.5px}}
    `
  });
  document.head.append(style);

  const btn = el('button', { id: 'qsSupBtn', type: 'button', 'aria-label': 'Abrir suporte por ticket' }, '🎫 Suporte');
  const fundo = el('div', { id: 'qsSupFundo', hidden: true });
  const modal = el('section', { id: 'qsSupModal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Suporte Quasar Studio', hidden: true });
  document.body.append(btn, fundo, modal);

  let estado = { modo: 'lista', tickets: [], atual: null, carregando: false, aviso: '', ok: false };
  const dizer = (t, ok = false) => { estado.aviso = t; estado.ok = ok; };
  const fechar = () => { modal.hidden = true; fundo.hidden = true; };

  async function carregarLista() {
    estado.carregando = true;
    pintar();
    try {
      const r = await A.clientes('ticket_listar');
      estado.tickets = Array.isArray(r.tickets) ? r.tickets : [];
    } catch (e) {
      dizer(e.message || 'Não consegui carregar seus tickets agora.');
    } finally {
      estado.carregando = false;
      pintar();
    }
  }

  async function abrirDetalhe(id) {
    estado.modo = 'ver';
    estado.atual = null;
    estado.carregando = true;
    dizer('');
    pintar();
    try {
      estado.atual = await A.clientes('ticket_ver', { id });
    } catch (e) {
      dizer(e.message || 'Não consegui abrir o ticket agora.');
    } finally {
      estado.carregando = false;
      pintar();
    }
  }

  function badge(st) {
    const [rot, cor, bg] = STATUS[st] || [st, '#cbd5e1', 'rgba(255,255,255,.08)'];
    const s = el('span', { className: 'qs-badge', textContent: rot });
    s.style.color = cor;
    s.style.background = bg;
    return s;
  }

  function pintar() {
    const header = el(
      'div',
      { className: 'qs-sh' },
      el('div', {}, el('h3', { textContent: 'Suporte Quasar Studio' }), el('small', { textContent: 'Atendimento por ticket dentro do app' })),
      el(
        'div',
        { style: 'display:flex;gap:6px' },
        estado.modo !== 'lista' &&
          el('button', {
            type: 'button',
            className: 'qs-btn',
            textContent: 'Voltar',
            onclick: () => {
              estado.modo = 'lista';
              dizer('');
              carregarLista();
            }
          }),
        el('button', { type: 'button', className: 'qs-btn', textContent: 'Fechar', onclick: fechar })
      )
    );

    const corpo = el('div', { className: 'qs-sb' });
    corpo.append(el('p', { className: 'qs-msg' + (estado.ok ? ' ok' : ''), textContent: estado.aviso }));

    if (estado.modo === 'lista') {
      const bNovo = el('button', {
        type: 'button',
        className: 'qs-btn prim',
        textContent: '+ Abrir novo ticket',
        onclick: () => {
          estado.modo = 'novo';
          dizer('');
          pintar();
        }
      });
      corpo.append(el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px' }, el('strong', { textContent: 'Meus tickets' }), bNovo));
      if (estado.carregando) {
        corpo.append(el('p', { style: 'color:#93a4b8;margin:8px 0', textContent: 'Carregando seus tickets...' }));
      } else if (!estado.tickets.length) {
        corpo.append(el('p', { style: 'color:#93a4b8;margin:12px 0;text-align:center', textContent: 'Você ainda não abriu nenhum ticket. Clique em "+ Abrir novo ticket" para falar com nossa equipe.' }));
      } else {
        corpo.append(
          el(
            'ul',
            { className: 'qs-list' },
            ...estado.tickets.map((t) =>
              el(
                'li',
                {},
                el(
                  'button',
                  { type: 'button', className: 'qs-item', onclick: () => abrirDetalhe(t.id) },
                  el('div', { className: 'qs-item-top' }, el('strong', { textContent: `${t.protocolo} · ${t.assunto}` }), badge(t.status)),
                  el('small', { style: 'color:#93a4b8', textContent: `${CAT_LABEL[t.categoria] || t.categoria} · ${dataBr(t.atualizado_em)}` })
                )
              )
            )
          )
        );
      }
    } else if (estado.modo === 'novo') {
      const selCat = el('select', {}, ...CATS.map(([v, t]) => el('option', { value: v, textContent: t })));
      const inAss = el('input', { maxlength: 120, placeholder: 'Ex.: Dúvida ao gerar vídeo com narração' });
      const inMsg = el('textarea', { rows: 4, maxlength: 2000, placeholder: 'Explique o que aconteceu ou o que você precisa...' });
      const bEnv = el('button', { type: 'submit', className: 'qs-btn prim', textContent: 'Abrir ticket' });
      const form = el(
        'form',
        {
          className: 'qs-form',
          onsubmit: async (ev) => {
            ev.preventDefault();
            const ass = inAss.value.trim();
            const msg = inMsg.value.trim();
            if (ass.length < 3) { dizer('Digite um assunto curto (mínimo 3 letras).'); pintar(); return; }
            if (!msg) { dizer('Descreva sua solicitação.'); pintar(); return; }
            bEnv.disabled = true;
            try {
              const r = await A.clientes('ticket_abrir', { categoria: selCat.value, assunto: ass, mensagem: msg });
              dizer(`Ticket ${r.protocolo} aberto com sucesso! Nossa equipe vai responder por aqui.`, true);
              await abrirDetalhe(r.id);
            } catch (e) {
              dizer(e.message || 'Não foi possível abrir o ticket agora.');
              pintar();
            } finally {
              bEnv.disabled = false;
            }
          }
        },
        el('label', {}, 'Assunto / Categoria', selCat),
        el('label', {}, 'Resumo do pedido', inAss),
        el('label', {}, 'Detalhes', inMsg),
        bEnv
      );
      corpo.append(form);
    } else if (estado.modo === 'ver') {
      if (estado.carregando || !estado.atual?.ticket) {
        corpo.append(el('p', { style: 'color:#93a4b8;margin:8px 0', textContent: 'Carregando ticket...' }));
      } else {
        const tk = estado.atual.ticket;
        const msgs = estado.atual.mensagens || [];
        corpo.append(
          el(
            'div',
            { style: 'display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap' },
            el('div', {}, el('strong', { textContent: `${tk.protocolo} — ${tk.assunto}` }), el('div', { style: 'font-size:12px;color:#93a4b8', textContent: `${CAT_LABEL[tk.categoria] || tk.categoria} · Aberto em ${dataBr(tk.criado_em)}` })),
            badge(tk.status)
          )
        );
        const chat = el(
          'div',
          { className: 'qs-chat' },
          ...msgs.map((m) =>
            el(
              'div',
              { className: 'qs-b ' + m.papel },
              m.mensagem,
              el('small', { textContent: `${m.papel === 'dono' ? 'Suporte Quasar IA' : 'Você'} · ${dataBr(m.criado_em)}` })
            )
          )
        );
        corpo.append(chat);
        requestAnimationFrame(() => { chat.scrollTop = chat.scrollHeight; });

        const tx = el('textarea', { rows: 2, maxlength: 2000, placeholder: 'Escreva uma resposta para este ticket...' });
        const bResp = el('button', { type: 'submit', className: 'qs-btn prim', textContent: 'Enviar resposta' });
        const bResolv = tk.status !== 'resolvido'
          ? el('button', {
              type: 'button',
              className: 'qs-btn',
              textContent: 'Marcar resolvido',
              onclick: async () => {
                bResolv.disabled = true;
                try {
                  await A.clientes('ticket_status', { id: tk.id, status: 'resolvido' });
                  dizer('Ticket marcado como resolvido.', true);
                  await abrirDetalhe(tk.id);
                } catch (e) {
                  dizer(e.message || 'Não foi possível atualizar o status.');
                  pintar();
                } finally {
                  bResolv.disabled = false;
                }
              }
            })
          : null;
        const form = el(
          'form',
          {
            className: 'qs-form',
            onsubmit: async (ev) => {
              ev.preventDefault();
              const msg = tx.value.trim();
              if (!msg) return;
              bResp.disabled = true;
              try {
                await A.clientes('ticket_responder', { id: tk.id, mensagem: msg });
                tx.value = '';
                dizer('Resposta enviada.', true);
                await abrirDetalhe(tk.id);
              } catch (e) {
                dizer(e.message || 'Não foi possível enviar sua resposta.');
                pintar();
              } finally {
                bResp.disabled = false;
              }
            }
          },
          tx,
          el('div', { style: 'display:flex;gap:8px;justify-content:flex-end' }, bResolv, bResp)
        );
        corpo.append(form);
      }
    }

    modal.replaceChildren(header, corpo);
  }

  btn.addEventListener('click', () => {
    modal.hidden = false;
    fundo.hidden = false;
    estado.modo = 'lista';
    dizer('');
    carregarLista();
  });
  fundo.addEventListener('click', fechar);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) fechar(); });
})();
