// O Painel: Pedro vê o resumo executivo, todos os clientes e os revendedores; o revendedor vê os clientes dele, o saldo e o extrato.
// Aqui é só a tela. Quem pode o quê, o vencimento e o desconto dos créditos são decididos no servidor (servidor-contas).
window.QuasarPainel=({A,dizer,eu,abriu})=>{ const $=i=>document.getElementById(i);
  const el=(t,o={},...f)=>{ const e=document.createElement(t); for(const [k,v] of Object.entries(o)) k in e?e[k]=v:e.setAttribute(k,v); e.append(...f.filter(x=>x!=null&&x!==false)); return e; };
  const PLANOS={teste:'Teste grátis',imagem:'Imagem',video:'Vídeo',narracao:'Narração'}, DIZ={teste:d=>`${d} dias com tudo liberado`,imagem:()=>'Só a imagem dos banners',video:()=>'Imagem e vídeo com som da torcida',narracao:()=>'Tudo, com narração no vídeo'}, MESES=[[1,'1 mês'],[3,'3 meses'],[6,'6 meses'],[12,'1 ano']];
  const FUSO={timeZone:'America/Fortaleza'}, dia=q=>new Date(q).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',...FUSO}), curto=q=>new Date(q).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',...FUSO}), plural=(n,a,b)=>`${n} ${n===1?a:b}`;
  const fone=f=>f?f.replace(/^(\d\d)(\d{4,5})(\d{4})$/,'($1) $2-$3'):'', faltam=q=>Math.ceil((new Date(q)-Date.now())/864e5), venceu=c=>!!c.vence_em&&new Date(c.vence_em)<=new Date();
  const iniciais=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase();
  let D=null, aba='clientes', aberto='', busca='', filtro='', R=null, V=null, mes='', primeira=true, dizLimite=''; const dono=()=>eu()?.papel==='dono', sub=()=>dono(), custo=(p,m)=>((D?.regras.creditos_por_mes||{})[p]??1)*m, recado=(t,bom)=>{ $('rClientes').textContent=t; $('rClientes').classList.toggle('bom',!!bom); };
  async function fazer(botao,f){ if(botao&&botao.disabled) return; if(botao) botao.disabled=true; recado(''); try{ await f(); }catch(e){ if(e.tipo==='sessao'){ location.reload(); return; } recado(dizer(e)); return e; } finally{ if(botao) botao.disabled=false; } }

  // Somente o dono (Pedro) cadastra revendedores e controla planos/créditos por plano (P1/P2/P3)
  const saldoDe=(c,p)=>c?.creditos_por_plano?Number(c.creditos_por_plano[p]??0):Number(c?.creditos??0);
  const resumoSaldos=c=>{ const cp=c?.creditos_por_plano; if(!cp) return plural(c.creditos,'crédito','créditos'); return `P1: ${cp.imagem??0} · P2: ${cp.video??0} · P3: ${cp.narracao??0}`; };

  // ---------- escolhas em fichas ----------
  const fichas=(rotulo,ops,atual,muda)=>{ const g=el('div',{className:'fichas',role:'radiogroup','aria-label':rotulo}), nome='f'+Math.random().toString(36).slice(2); for(const [v,t,s] of ops) g.append(el('label',{},el('input',{type:'radio',name:nome,checked:v===atual,onchange:()=>muda(v)}),el('span',{},el('b',{textContent:t}),s&&el('small',{textContent:s})))); return g; };
  // plano e período, iguais no cadastro e na troca. novo: conta que ainda não existe
  function escolherPlano(v,{novo,mudou}={}){ const caixa=el('div',{className:'planos'}); const pinta=()=>{ const liberados=dono()?['imagem','video','narracao']:(Array.isArray(D?.eu.planos_revenda)&&D.eu.planos_revenda.length?D.eu.planos_revenda:['imagem']); const ps=[...(novo||dono()?['teste']:[]),...liberados].map(p=>[p,PLANOS[p],DIZ[p](D?.regras.teste_dias??3)]), ms=[...(dono()&&!novo&&v.plano!=='teste'?[[0,'Manter a data']]:[]),...MESES,...(dono()?[[null,'Sem vencimento']]:[])]; if(!ps.some(x=>x[0]===v.plano)) v.plano=ps[0][0]; if(!ms.some(m=>m[0]===v.meses)) v.meses=1;
      const doPlano=!dono()&&v.plano!=='teste'?custo(v.plano,v.meses):0, saldo=v.plano==='teste'?(D?.eu.creditos??0):saldoDe(D?.eu,v.plano), travado=!dono()&&(D?.eu.mensalidade_em_dia===false||D?.eu.politica_aceita===false);
      const aviso=dono()?null:D?.eu.mensalidade_em_dia===false?'Sua mensalidade está vencida. Renove sua assinatura para voltar a ativar clientes.':D?.eu.politica_aceita===false?'Responda ACEITO à Política de Uso no WhatsApp antes de ativar clientes.':v.plano==='teste'?'O teste não gasta crédito.':doPlano>saldo?`Faltam créditos de ${PLANOS[v.plano]}: precisa de ${doPlano} e você tem ${saldo}.`:`Gasta ${plural(doPlano,'crédito','créditos')} de ${PLANOS[v.plano]}. Você tem ${saldo}.`;
      caixa.replaceChildren(fichas('Plano',ps,v.plano,p=>{ v.plano=p; pinta(); }),...(v.plano==='teste'?[]:[fichas('Período',ms,v.meses,m=>{ v.meses=m; pinta(); })]),...(aviso?[el('p',{className:'gasto'+(travado||doPlano>saldo?' falta':''),textContent:aviso})]:[])); mudou&&mudou(!dono()&&(travado||doPlano>saldo)); }; pinta(); caixa.pinta=pinta; return caixa; }

  // ---------- cadastro ----------
  const credInic=()=>dono()&&$('cEhRevenda').checked?Math.max(0,Math.floor(+$('cCreditos').value||0)):0, novo={plano:'teste',meses:1}, cad=$('cadastrar'); let insistir=false;
  const abrirCad=v=>{ cad.hidden=!v; $('abrirCadastro').setAttribute('aria-expanded',v); if(v){ $('novoLink').hidden=true; $('cNome').focus(); $('clientes').scrollTo({top:0,behavior:'smooth'}); } };
  function montarCadastro(){ $('cPlano').replaceChildren(escolherPlano(novo,{novo:true,mudou:t=>{ $('bCadastrar').disabled=t; }})); $('cRevenda').hidden=!dono(); $('cCreditosCampo').hidden=!dono()||!$('cEhRevenda').checked; $('cRevenda').querySelector('.marca').lastChild.textContent='Cadastrar como revendedor'; $('cCreditosCampo').querySelector('label').textContent='Créditos iniciais (P1 Imagem)'; }
  $('cEhRevenda').addEventListener('change',()=>{ $('cCreditosCampo').hidden=!$('cEhRevenda').checked; $('cPlano').firstChild?.pinta(); }); $('cCreditos').addEventListener('input',()=>$('cPlano').firstChild?.pinta());
  $('abrirCadastro').addEventListener('click',()=>abrirCad(cad.hidden));
  $('cancelarCadastro').addEventListener('click',()=>abrirCad(false));
  $('fecharLink').addEventListener('click',()=>{ $('novoLink').hidden=true; });
  ['cFone','cEmail'].forEach(i=>$(i).addEventListener('input',()=>{ insistir=false; $('bCadastrar').firstElementChild.textContent='Cadastrar e gerar o link'; }));
  cad.addEventListener('submit',e=>{ e.preventDefault(); const n=$('cNome').value.trim(), m=$('cEmail').value.trim(), f=$('cFone').value.replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,''), foca=(i,t)=>{ recado(t); $(i).focus(); }; if(!n) return foca('cNome','Digite o nome.'); if(!/^[1-9]\d{9,10}$/.test(f)) return foca('cFone','Telefone incompleto. Digite com o DDD.'); if(!/^\S+@\S+\.\S{2,}$/.test(m)) return foca('cEmail','E-mail incompleto. Confira o @ e o final.');
    const rev=dono()&&$('cEhRevenda').checked; fazer($('bCadastrar'),async()=>{ try{ const {codigo}=await A.clientes('criar',{nome:n,email:m,fone:f,plano:novo.plano,meses:novo.plano==='teste'?0:novo.meses,revendedor:rev,creditos:credInic(),mesmo:insistir}); cad.reset(); insistir=false; novo.plano='teste'; novo.meses=1; abrirCad(false); aba=rev?'revendedores':'clientes'; await listar(); darLink(n,codigo); $('bCadastrar').firstElementChild.textContent='Cadastrar e gerar o link'; }
      catch(x){ if(x.motivo==='ja_testou'&&dono()){ insistir=true; $('bCadastrar').firstElementChild.textContent='Dar outro teste mesmo assim'; } throw x; } }); });
  function darLink(nome,codigo){ const u=new URL(location.pathname,location.origin).href+'#convite='+codigo; $('linkConvite').value=u; $('tLink').textContent=`Link de acesso pronto para ${nome}`; $('copiarLink').firstElementChild.textContent='Copiar'; $('zapLink').href='https://wa.me/?text='+encodeURIComponent(`Seu acesso ao Quasar Studio está pronto. Abra este link para criar a sua senha. Ele vale por 7 dias e só uma vez:\n${u}`); $('novoLink').hidden=false; $('novoLink').scrollIntoView({block:'nearest',behavior:'smooth'}); }
  $('copiarLink').addEventListener('click',async()=>{ try{ await navigator.clipboard.writeText($('linkConvite').value); $('copiarLink').firstElementChild.textContent='Copiado!'; }catch{ $('linkConvite').select(); } });

  // ---------- lista de clientes e revendedores ----------
  const situacao=c=>!c.ativo?['nao','Bloqueado']:c.plano==='teste'?(venceu(c)?['nao','Teste acabou']:[c.senha_criada?'sim':'meio',`Teste · ${(n=>n<=1?'último dia':`${n}d restantes`)(faltam(c.vence_em))}`]):venceu(c)?['nao',`Venceu em ${curto(c.vence_em)}`]:[c.vence_em&&faltam(c.vence_em)<=5?'meio':'sim',c.vence_em?`Ativo até ${dia(c.vence_em)}`:'Sem vencimento'];
  const detalhes=c=>[!c.senha_criada&&c.ativo&&(c.link_ate?'Aguardando criar senha':'Link venceu antes de criar senha'),c.ativo&&!venceu(c)&&c.cota&&c.cota.limite>0&&`${c.cota.usados} de ${plural(c.cota.limite,'vídeo','vídeos')} no mês${c.cota.limite_narrados==null?'':`, ${c.cota.narrados} de ${c.cota.limite_narrados} com narração`}`,c.plano==='teste'&&(c.teste_videos?'Vídeo narrado grátis usado':'Vídeo narrado grátis disponível'),c.revendedor&&`${resumoSaldos(c)} · ${plural(c.clientes,'cliente','clientes')}`,c.revendedor&&(c.politica_aceita?`Política v${c.politica_versao||'1.0'} aceita`:'Aguardando aceite da política'),c.de&&`Revendedor: ${c.de}`,c.ultimo_acesso&&`Último acesso: ${curto(c.ultimo_acesso)}`].filter(Boolean).join(' · ');
  function linha(c){ const [cor,texto]=situacao(c), b=(t,f,classe='')=>{ const x=el('button',{type:'button',className:'p-btn '+classe,textContent:t}); x.addEventListener('click',()=>f(x)); return x; }, abre=k=>()=>{ aberto=aberto===k+c.id?'':k+c.id; pintar(); }, exp=(x,k)=>{ x.setAttribute('aria-expanded',aberto===k+c.id); return x; };
    let certeza=0; const trava=b(c.ativo?'Bloquear':'Liberar',x=>{ if(c.ativo&&!certeza){ x.textContent='Confirmar bloqueio?'; certeza=setTimeout(()=>{ certeza=0; x.textContent='Bloquear'; },4000); return; } clearTimeout(certeza); fazer(x,async()=>{ await A.clientes('ativo',{id:c.id,ativo:!c.ativo}); await listar(); if(c.ativo&&c.revendedor&&c.clientes) recado(`${c.nome} está bloqueado. Os clientes dele continuam entrando.`,true); }); },c.ativo?'perigo':'zap');
    const zap=c.fone?el('a',{className:'p-btn zap',href:'https://wa.me/55'+c.fone.replace(/\D/g,''),target:'_blank',rel:'noopener',textContent:'WhatsApp'}):null;
    const info=detalhes(c);
    const li=el('li',{id:'c'+c.id},
      el('div',{className:'c-row'},
        el('div',{className:'c-id'},
          el('div',{className:'c-ava '+cor,'aria-hidden':'true',textContent:iniciais(c.nome)}),
          el('div',{className:'quem'},
            el('div',{className:'c-nome-linha'},
              el('b',{textContent:c.nome}),
              el('span',{className:'c-tag plano',textContent:PLANOS[c.plano]||c.plano}),
              el('span',{className:'c-tag '+cor},el('i'),texto)),
            el('span',{className:'c-meta',textContent:[c.email,fone(c.fone)].filter(Boolean).join(' · ')}),
            info&&el('span',{className:'c-meta mais',textContent:info}))),
        el('div',{className:'acoes'},
          c.revendedor&&dono()&&exp(b('Créditos',abre('c')),'c'),
          exp(b('Plano',abre('p')),'p'),
          c.ativo&&b('Link',x=>fazer(x,async()=>{ const {codigo}=await A.clientes('link',{id:c.id}); await listar(); darLink(c.nome,codigo); })),
          zap,
          trava)));
    if(aberto==='p'+c.id) li.append(abaPlano(c)); if(aberto==='c'+c.id) li.append(abaCreditos(c)); return li; }

  function abaPlano(c){ const v={plano:c.plano==='teste'?'imagem':c.plano,meses:1}, salvar=el('button',{type:'button',className:'cheio'},el('span',{className:'agora',textContent:'Salvar plano'})), d=el('div',{className:'gaveta'},escolherPlano(v,{mudou:t=>{ salvar.disabled=t; salvar.firstChild.textContent=v.plano==='teste'?'Dar outro teste':'Salvar plano'; }}));
    salvar.addEventListener('click',()=>fazer(salvar,async()=>{ if(v.plano==='teste') await A.clientes('teste',{id:c.id}); else await A.clientes('plano',{id:c.id,plano:v.plano,meses:v.meses}); aberto=''; await listar(); recado(`Pronto. ${c.nome} está no plano ${PLANOS[v.plano]}.`,true); }));
    const extras=[];
    if(dono()&&!c.de){ const cx=el('input',{type:'checkbox',checked:c.revendedor}); cx.addEventListener('change',()=>fazer(cx,async()=>{ await A.clientes('revendedor',{id:c.id,valor:cx.checked}); aba=cx.checked?'revendedores':'clientes'; await listar(); recado(cx.checked?`${c.nome} agora é revendedor. Ponha créditos para ele ativar clientes.`:`${c.nome} deixou de ser revendedor.`,true); })); extras.push(el('label',{className:'marca'},cx,'Revendedor')); }
    if(dono()&&c.plano==='teste'&&c.teste_videos>0){ const n=el('button',{type:'button',className:'p-btn',textContent:'Liberar outro vídeo narrado'}); n.addEventListener('click',()=>fazer(n,async()=>{ await A.clientes('narrado',{id:c.id}); aberto=''; await listar(); recado(`${c.nome} pode fazer mais um vídeo com narração.`,true); })); extras.push(n); }
    d.append(el('div',{className:'gav-foot'},el('div',{className:'acoes'},...extras),salvar)); return d; }

  // extrato: cada entrada e cada uso, com o saldo depois
  const oQue=x=>x.tipo==='entrada'?(x.pagamento?`Compra MP${x.plano?` (${PLANOS[x.plano]})`:''}`:`Créditos recebidos${x.plano?` (${PLANOS[x.plano]})`:''}`):x.tipo==='retirada'?`Créditos retirados/estornados${x.plano?` (${PLANOS[x.plano]})`:''}`:`${x.cliente||'Cliente'} · ${PLANOS[x.plano]} (${x.meses===12?'1 ano':plural(x.meses,'mês','meses')})`;
  async function extrato(id,ul){ ul.replaceChildren(el('li',{textContent:'Buscando extrato...'})); try{ const l=(await A.clientes('extrato',id?{id}:{})).extrato.filter(x=>x.creditos); ul.replaceChildren(...(l.length?l.map(x=>el('li',{},el('time',{textContent:curto(x.em)}),el('span',{textContent:oQue(x)}),el('b',{className:x.creditos>0?'mais':'',textContent:(x.creditos>0?'+':'−')+Math.abs(x.creditos)}),el('small',{textContent:`saldo ${x.saldo}`}))):[el('li',{textContent:'Nenhuma movimentação de créditos ainda.'})])); }catch(e){ ul.replaceChildren(el('li',{textContent:dizer(e)})); } }
  function abaCreditos(c){
    let planoCred='imagem';
    const q=el('input',{type:'number',min:1,step:1,inputMode:'numeric',id:'q'+c.id,placeholder:'Ex.: 10'}), ul=el('ul',{className:'extrato'});
    const vai=s=>x=>{ const n=Math.floor(+q.value); if(!(n>0)){ recado('Digite quantos créditos.'); q.focus(); return; } fazer(x.currentTarget,async()=>{ const r=await A.clientes('creditos',{id:c.id,plano:planoCred,quantos:n*s}); await listar(); recado(`${c.nome} está com ${plural(r.creditos,'crédito','créditos')} no total.`,true); }); };
    const poe=el('button',{type:'button',className:'cheio'},el('span',{className:'agora',textContent:'Adicionar créditos'})), tira=el('button',{type:'button',className:'p-btn perigo',textContent:'Estornar / retirar'});
    poe.addEventListener('click',vai(1)); tira.addEventListener('click',vai(-1)); extrato(c.id,ul);
    const seletorPlano=fichas('Tipo de crédito',[['imagem','P1 · Imagem',`Saldo: ${saldoDe(c,'imagem')}`],['video','P2 · Vídeo',`Saldo: ${saldoDe(c,'video')}`],['narracao','P3 · Narração',`Saldo: ${saldoDe(c,'narracao')}`]],planoCred,p=>{ planoCred=p; });
    const liberados=new Set(Array.isArray(c.planos_revenda)&&c.planos_revenda.length?c.planos_revenda:['imagem']);
    const checks=['imagem','video','narracao'].map(p=>{ const cx=el('input',{type:'checkbox',checked:liberados.has(p)}); cx.addEventListener('change',()=>{ cx.checked?liberados.add(p):liberados.delete(p); if(!liberados.size){ liberados.add('imagem'); cx.checked=true; } fazer(cx,async()=>{ await A.clientes('config_revenda',{id:c.id,planos:[...liberados],limite:c.limite_creditos_mes??null}); await listar(); recado(`Planos liberados para ${c.nome} atualizados.`,true); }); }); return el('label',{className:'marca'},cx,`Liberar ${PLANOS[p]}`); });
    return el('div',{className:'gaveta'},seletorPlano,el('div',{className:'por'},el('div',{className:'campo'},el('label',{htmlFor:'q'+c.id,textContent:`Saldos: ${resumoSaldos(c)}${c.creditos_valem_ate?` · Validade até ${dia(c.creditos_valem_ate)}`:''}`}),el('div',{className:'caixa'},q)),poe,tira),el('div',{className:'gav-foot'},el('div',{className:'acoes'},...checks)),ul);
  }

  // ---------- resumo executivo: só o dono ----------
  const reais=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}), num=n=>(+n||0).toLocaleString('pt-BR'), nomeMes=m=>{ const t=new Date(m+'T12:00:00Z').toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}); return t[0].toUpperCase()+t.slice(1); }, outroMes=(m,n)=>{ const d=new Date(m+'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth()+n); return d.toISOString().slice(0,7); };
  const situa=c=>!c.ativo?'bloqueados':venceu(c)?'vencidos':c.plano==='teste'?'teste':'plano';
  const FILTROS={plano:['Com plano',c=>situa(c)==='plano'],teste:['Em teste',c=>situa(c)==='teste'],vencidos:['Vencidos',c=>situa(c)==='vencidos'],bloqueados:['Bloqueados',c=>!c.ativo],gratis:['Vídeo grátis usado',c=>situa(c)==='teste'&&c.teste_videos>0]};
  const irPara=(f,b='',a='clientes')=>{ aba=a; filtro=f; busca=b; $('buscar').value=b; aberto=''; pintar(); $('clientes').scrollTo({top:0,behavior:'smooth'}); };
  const card=(t,sub,classe,...f)=>el('section',{className:'p-card '+classe},el('div',{className:'p-card-head'},el('h3',{textContent:t}),sub&&el('small',{textContent:sub})),...f);
  const par=(a,b,s)=>el('li',{},el('span',{},a,s&&el('small',{textContent:s})),el('b',{textContent:b})), P=(t,c='')=>el('p',{textContent:t,className:c});
  async function buscarResumo(m){ try{ const r=await A.clientes('resumo',m?{mes:m}:{}); R=r; mes=r.mes; }catch(e){ if(e.tipo==='sessao') return location.reload(); R={erro:dizer(e)}; } if(aba==='resumo') pintarResumo(); }
  async function buscarVoz(){ try{ V=await A.clientes('vozes'); }catch(e){ V={erro:dizer(e)}; } if(aba==='resumo'&&R) pintarResumo(); }

  function pintarResumo(){ const x=$('resumo'); if(!R) return x.replaceChildren(el('div',{className:'p-card'},P('Carregando indicadores do mês...'))); if(R.erro) return x.replaceChildren(el('div',{className:'p-card'},P(R.erro)));
    const v=R.vendas, c=R.clientes, k=R.revenda, n=R.nps, atual=R.mes===R.agora;
    const seta=(classe,rotulo,q,off)=>{ const b=el('button',{type:'button',className:classe,disabled:off},el('i')); b.setAttribute('aria-label',rotulo); b.addEventListener('click',()=>{ b.disabled=true; buscarResumo(outroMes(R.mes,q)); }); return b; };
    const kpi=(rot,val,sub,dot,acao)=>{ const tag=acao?'button':'div'; const e=el(tag,{className:'kpi',...(acao?{type:'button'}:{})},el('span',{className:'kpi-rot'},rot,el('i',{className:'kpi-dot '+dot})),el('strong',{textContent:val}),sub&&el('small',{textContent:sub})); if(acao) e.addEventListener('click',acao); return e; };

    const splitPagos=['imagem','video','narracao'].filter(p=>c[p]).map(p=>`${PLANOS[p]} ${c[p]}`).join(' · ');
    const kpis=el('div',{className:'kpis'},
      kpi('Recebido no mês',reais(v.centavos),v.quantas?`${plural(v.quantas,'pagamento','pagamentos')} · Mercado Pago`:'Sem pagamentos no mês','verde'),
      kpi('Com plano ativo',num(c.pagos),splitPagos||'Nenhum plano pago ainda','verde',()=>irPara('plano')),
      kpi('Em teste grátis',num(c.teste),c.teste?`${c.gratis_usado} de ${c.teste} usaram vídeo narrado`:'Nenhum teste ativo','',()=>irPara('teste')),
      kpi('Vencidos / bloqueados',num(c.vencidos+c.bloqueados),`${c.vencidos} vencidos · ${c.bloqueados} bloqueados`,c.vencidos+c.bloqueados?'vermelho':'ouro',()=>irPara(c.vencidos?'vencidos':'bloqueados')));

    const linhas=['imagem','video','narracao','creditos'].filter(p=>R.por_plano[p]).map(p=>par(p==='creditos'?'Créditos de revendedor':PLANOS[p],reais(R.por_plano[p].centavos),plural(R.por_plano[p].quantas,'pgto','pgtos')));
    const lib=['imagem','video','narracao','teste'].filter(p=>R.liberados[p]).map(p=>`${PLANOS[p]}: ${R.liberados[p]}`);
    const vendas=card('Vendas e liberações','Mercado Pago e manuais','',
      ...(v.quantas?[P(`${plural(v.novas,'venda nova','vendas novas')}, ${plural(v.renovacoes,'renovação','renovações')}${v.mudancas?`, ${plural(v.mudancas,'troca','trocas')}`:''}${v.creditos?`, ${plural(v.creditos,'recarga','recargas')}`:''}. Valor bruto.`),el('ul',{className:'pares'},...linhas)]:[P(R.ja_vendeu?'Nenhum pagamento registrado neste mês.':'Os pagamentos aparecem aqui automaticamente quando a venda pelo WhatsApp estiver ligada.')]),
      lib.length>0&&P(`Liberações totais no mês: ${lib.join(' · ')}.`),
      c.teste>0&&el('ul',{className:'pares'},el('li',{},el('button',{type:'button',onclick:()=>irPara('gratis')},el('span',{textContent:'Clientes que usaram o vídeo grátis narrado'}),el('b',{textContent:`${c.gratis_usado} de ${c.teste}`})))));

    const vence=card('Vencimentos próximos','Próximos 7 dias','',
      ...(R.vencendo.length?[el('ul',{className:'pares'},...R.vencendo.map(q=>{ const b=el('button',{type:'button'},el('span',{},q.nome,el('small',{textContent:PLANOS[q.plano]+(q.de?` · ${q.de}`:'')})),el('span',{className:'c-tag meio',textContent:curto(q.vence_em)})); b.addEventListener('click',()=>{ irPara('','',q.revendedor?'revendedores':'clientes'); aberto='p'+q.id; pintar(); document.getElementById('c'+q.id)?.scrollIntoView({block:'center'}); }); return el('li',{},b); }))]:[P('Ninguém vence nos próximos 7 dias.')]));

    const rev=card('Revendedores',k.quantos?`${plural(k.quantos,'ativo','ativos')}`:'','',
      ...(k.quantos?[el('div',{className:'p-mini-grid'},
        el('div',{className:'p-mini'},el('span',{textContent:'Revendedores'}),el('b',{textContent:num(k.quantos)})),
        el('div',{className:'p-mini'},el('span',{textContent:'Clientes deles'}),el('b',{textContent:num(k.clientes)})),
        el('div',{className:'p-mini'},el('span',{textContent:'Créditos em saldo'}),el('b',{textContent:num(k.saldo)})),
        el('div',{className:'p-mini'},el('span',{textContent:'Usados no mês'}),el('b',{textContent:num(k.usados)}))),
        el('button',{type:'button',className:'p-btn',textContent:'Ver revendedores',onclick:()=>irPara('','','revendedores')})]:[P('Nenhum revendedor cadastrado ainda.')]));

    const resta=V&&V.total?Math.max(0,V.total-V.usado):0, pouco=V&&V.total&&resta<=V.total*.2, barra=()=>{ const i=el('i'); i.style.width=Math.min(100,V.usado/V.total*100)+'%'; return el('div',{className:'medida'+(pouco?' pouco':'')},i); };
    const voz=card('Créditos do ElevenLabs','Narração com voz','',
      ...(!V?[P('Consultando saldo na ElevenLabs...')]:V.total?[el('p',{className:'grande'},num(resta),el('small',{textContent:'restantes'})),barra(),P(`Usados ${num(V.usado)} de ${num(V.total)} (${Math.round(V.usado/V.total*100)}%)${V.renova?` · Renova em ${dia(V.renova)}`:''}.`),pouco&&P('Atenção: resta menos de 20% dos créditos.','alerta')]:V.falta==='permissao'?[P('Falta permissão de leitura na chave da ElevenLabs.'),el('p',{},el('a',{href:'https://elevenlabs.io/app/settings/api-keys',target:'_blank',rel:'noopener',textContent:'Abrir chaves do ElevenLabs'}),' → edite a chave Quasar Studio → marque User (Read) e salve.')]:[P(V.falta?'A chave da ElevenLabs não está configurada.':V.erro)]),
      P(R.voz.falas?`Gerado pelo site no mês: ${plural(R.voz.falas,'fala','falas')} (${num(R.voz.creditos)} créditos).`:'Nenhuma narração gerada pelo site neste mês.'));

    const pct=q=>`width:${n.respostas?q/n.respostas*100:0}%`, faixa=(q,cl)=>{ const i=el('i',{className:cl}); i.style.cssText=pct(q); return i; }, nota=n.respostas?Math.round((n.bons-n.ruins)/n.respostas*100):null;
    const nps=card('Satisfação dos clientes (NPS)',n.respostas?`${plural(n.respostas,'avaliação','avaliações')}`:'','larga',
      ...(n.respostas?[el('p',{className:'grande'},String(nota),el('small',{textContent:'escala de -100 a 100'})),el('div',{className:'medida'},faixa(n.bons,'bom'),faixa(n.neutros,'meio'),faixa(n.ruins,'ruim')),P(`Promotores (9–10): ${n.bons} · Neutros (7–8): ${n.neutros} · Detratores (0–6): ${n.ruins}.`),R.notas.length>0&&el('ul',{className:'falas'},...R.notas.map(q=>el('li',{},el('b',{textContent:q.nota}),el('span',{},q.motivo||'Sem comentário',el('small',{textContent:[q.nome,curto(q.em)].filter(Boolean).join(' · ')})))))]:[P('Nenhuma avaliação neste mês. As notas entram aqui conforme os clientes respondem à pesquisa.')]));

    // os limites valem para todos os clientes do plano, na hora
    const lim=D.regras.videos_mes, campoN=(t,v)=>{ const i=el('input',{type:'number',min:0,max:9999,step:1,inputMode:'numeric',value:v}); return [el('label',{},t,i),i]; }, limites=()=>{ if(!lim) return null; const av=el('p',{role:'status',className:'dizLimite',textContent:dizLimite,hidden:!dizLimite}), diz=t=>{ av.textContent=t; av.hidden=!t; }; dizLimite=''; const [a,ia]=campoN('Plano Vídeo',lim.video), [b,ib]=campoN('Plano Narração',lim.narracao), [c2,ic]=campoN('Com narração, dentro desses',D.regras.narrados_mes), ok=el('button',{type:'button',className:'p-btn prim',textContent:'Salvar limites'}), n2=i=>i.value.trim()===''?NaN:Math.floor(+i.value);
      ok.addEventListener('click',()=>{ const p={video:n2(ia),narracao:n2(ib),narrados:n2(ic)}; if(Object.values(p).some(q=>!(q>=0&&q<=9999))) return diz('Digite números de 0 a 9999.'); if(p.narrados>p.narracao) return diz('Os vídeos com narração não podem passar do total do plano Narração.'); diz(''); fazer(ok,async()=>{ try{ Object.assign(D.regras,await A.clientes('limites',p)); }catch(e){ if(e.tipo!=='sessao') diz(dizer(e)); throw e; } dizLimite='Limites salvos. Já valem para todos os clientes.'; pintarResumo(); }); });
      return card('Limite de vídeos por mês','Por cliente','larga',el('div',{className:'limites'},a,b,c2,ok),av,P('Conta um vídeo por jogo. Baixar o mesmo jogo em outro formato não gasta outro. O teste segue o plano Vídeo, e o seu login não tem limite.')); };

    x.replaceChildren(
      el('div',{className:'res-topo'},el('h3',{textContent:'Visão geral'}),el('div',{className:'doMes'},seta('','Mês anterior',-1,R.mes<='2026-12-01'),el('b',{textContent:nomeMes(R.mes)}),seta('ir','Próximo mês',1,atual))),
      kpis,
      el('div',{className:'p-grid'},vence,vendas,rev,voz,nps,...[limites()].filter(Boolean))); }

  function pintar(){ if(!D) return; const t=D.clientes, rs=sub()?t.filter(c=>c.revendedor):[], cs=sub()?t.filter(c=>!c.revendedor):t, abas=dono()?[['resumo','Resumo',null],['clientes','Clientes',cs.length],['revendedores','Revendedores',rs.length]]:[['clientes','Clientes',cs.length],...(sub()?[['revendedores','Sub-revendedores',rs.length]]:[]),['extrato','Extrato',null]]; if(!abas.some(a=>a[0]===aba)) aba='clientes';
    $('tClientes').textContent=dono()?'Painel Administrativo':'Painel de Revenda';
    $('saldo').hidden=dono(); $('saldo').replaceChildren(el('b',{textContent:D.eu.creditos_por_plano?resumoSaldos(D.eu):D.eu.creditos}),D.eu.creditos_por_plano?'':(D.eu.creditos===1?' crédito':' créditos'));
    $('abas').replaceChildren(...abas.map(([k,n,q])=>{ const b=el('button',{type:'button',role:'tab'},n,q!=null&&el('em',{textContent:q})); b.setAttribute('aria-selected',k===aba); b.addEventListener('click',()=>{ aba=k; filtro=''; aberto=''; recado(''); pintar(); }); return b; }));
    const ul=$('listaClientes'), ext=aba==='extrato', res=aba==='resumo';
    $('resumo').hidden=!res; $('pTools').hidden=res||ext; $('meuExtrato').hidden=!ext; ul.hidden=res||ext;
    if(res){ $('vazioClientes').hidden=true; pintarResumo(); if(!R) buscarResumo(); if(!V) buscarVoz(); return; }
    if(ext){ extrato('',$('meuExtrato')); $('vazioClientes').hidden=true; return; }

    const base=aba==='revendedores'?rs:cs;
    const chips=[['','Todos',base.length],['plano','Com plano',base.filter(FILTROS.plano[1]).length],['teste','Em teste',base.filter(FILTROS.teste[1]).length],['vencidos','Vencidos',base.filter(FILTROS.vencidos[1]).length],['bloqueados','Bloqueados',base.filter(FILTROS.bloqueados[1]).length],...(filtro==='gratis'?[['gratis','Vídeo grátis usado',base.filter(FILTROS.gratis[1]).length]]:[])];
    $('filtrosRapidos').replaceChildren(...chips.map(([k,n,q])=>{ const b=el('button',{type:'button',className:'f-chip','aria-pressed':String(filtro===k)},n,el('em',{textContent:q})); b.addEventListener('click',()=>{ filtro=k; aberto=''; pintar(); }); return b; }));

    const q=busca.toLowerCase(), l=base.filter(c=>!filtro||FILTROS[filtro][1](c)).filter(c=>!q||[c.nome,c.email,c.fone,c.de].some(x=>(x||'').toLowerCase().includes(q)));
    ul.replaceChildren(...l.map(linha));
    $('vazioClientes').hidden=!!l.length;
    $('vazioClientes').textContent=q?'Ninguém encontrado com esse nome, e-mail ou telefone.':filtro?'Nenhum cadastro nesta situação.':aba==='revendedores'?(dono()?'Nenhum revendedor ainda. Clique em "+ Novo cliente" e marque Revendedor.':'Nenhum sub-revendedor ainda. Clique em "+ Novo cliente" e marque Sub-revendedor.'):'Nenhum cliente ainda. Clique em "+ Novo cliente" acima para começar.'; }

  $('buscar').addEventListener('input',e=>{ busca=e.target.value.trim(); pintar(); });
  async function listar(){ try{ D=await A.clientes('listar'); }catch(e){ if(e.tipo==='sessao') return location.reload(); recado(dizer(e)); return; } if(primeira){ primeira=false; if(dono()) aba='resumo'; } if(dono()&&R) buscarResumo(mes.slice(0,7)); pintar(); montarCadastro(); }
  return { mostrar(v){ abriu(v); if(v){ $('tClientes').focus({preventScroll:true}); aberto=''; filtro=''; if(dono()) aba='resumo'; R=V=null; listar(); } else { abrirCad(false); $('novoLink').hidden=true; $('linkConvite').value=''; recado(''); } } }; };
