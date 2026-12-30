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
    return el('div',{className:'gaveta'},seletorPlano,el('div',{className:'por'},el('div',{className:'campo'},el('label',{htmlFor:'q'+c.id,textContent:`Saldos: ${resumoSaldos(c)}${c.creditos_valem_ate?` · ${plural(c.creditos_vencendo??c.creditos,'vence','vencem')} em ${dia(c.creditos_valem_ate)}`:''}`}),el('div',{className:'caixa'},q)),poe,tira),el('div',{className:'gav-foot'},el('div',{className:'acoes'},...checks)),ul);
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

  // ---------- WhatsApp unificado dentro do app (só para o dono) ----------
  const FUNIL_LABELS={novo:'Novo',teste:'Teste',negociacao:'Negociação',cliente:'Cliente',revendedor:'Revendedor',suporte:'Suporte',perdido:'Perdido'};
  const RAPIDAS=['Olá! Como posso ajudar você hoje?','Seu acesso ao Quasar Studio já foi liberado!','Pode enviar o comprovante por aqui para eu conferir na hora.'];
  let Z={carregando:false,conectado:false,naoConfig:false,erro:'',conversas:[],sel:'',chat:null,agendados:[],busca:'',filtro:'',anexo:null,timer:0};
  const lerArquivoBase64=arq=>new Promise((ok,err)=>{ const r=new FileReader(); r.onload=()=>{ const s=String(r.result||''); ok(s.includes(',')?s.split(',')[1]:s); }; r.onerror=()=>err(new Error('Falha ao ler arquivo.')); r.readAsDataURL(arq); });
  const tipoMidia=mime=>mime.startsWith('image/')?'image':mime.startsWith('video/')?'video':mime.startsWith('audio/')?'audio':'document';
  async function carregarZap(silencioso=false){
    if(!silencioso){ Z.carregando=true; pintarZap(); }
    try{
      const r=await A.clientes('whatsapp',{op:'listar'});
      Z.carregando=false; Z.naoConfig=!!r.nao_configurado; Z.erro=r.erro||''; Z.conectado=!!r.connected;
      Z.conversas=Array.isArray(r.conversations)?r.conversations:[];
      if(!Z.sel&&Z.conversas.length) Z.sel=Z.conversas[0].id;
      if(Z.sel&&!Z.conversas.some(c=>c.id===Z.sel)) Z.sel=Z.conversas[0]?.id||'';
      if(dono()&&!Z.naoConfig){ const ag=await A.clientes('whatsapp',{op:'agendados'}).catch(()=>({scheduled:[]})); Z.agendados=Array.isArray(ag.scheduled)?ag.scheduled:[]; }
      if(Z.sel) await abrirChatZap(Z.sel,true);
      else { Z.chat=null; pintarZap(); }
    }catch(e){ Z.carregando=false; Z.erro=dizer(e); pintarZap(); }
  }
  async function abrirChatZap(cid,silencioso=false){
    Z.sel=cid; if(!silencioso) pintarZap();
    try{ Z.chat=await A.clientes('whatsapp',{op:'mensagens',conversationId:cid}); Z.conectado=!!Z.chat.connected; }
    catch(e){ Z.erro=dizer(e); }
    pintarZap();
  }
  function pararTimerZap(){ if(Z.timer){ clearInterval(Z.timer); Z.timer=0; } }
  function iniciarTimerZap(){ pararTimerZap(); Z.timer=setInterval(()=>{ if(aba==='whatsapp'&&!document.hidden) carregarZap(true); },12000); }

  function pintarZap(){
    const box=$('zapPainel'); if(!box) return;
    if(Z.naoConfig){ box.replaceChildren(el('div',{className:'p-card larga'},el('h3',{textContent:'WhatsApp ainda não conectado neste ambiente'}),P(Z.erro||'Configure CRM_WEBHOOK_URL e QUASAR_CRM_API_KEY nos segredos do Supabase para controlar todas as conversas por aqui.'))); return; }
    const listaFiltrada=Z.conversas.filter(c=>{
      if(Z.filtro==='nao_lidas'&&!(c.unread>0)) return false;
      if(Z.filtro==='humano'&&!c.botPaused) return false;
      if(Z.filtro==='robo'&&c.botPaused) return false;
      if(!Z.busca) return true;
      const q=Z.busca.toLowerCase();
      return [c.name,c.phone,c.lastMessage,c.funnelStage,...(c.tags||[])].some(v=>String(v||'').toLowerCase().includes(q));
    });
    const bAtualizar=el('button',{type:'button',className:'p-btn',textContent:Z.carregando?'Atualizando...':'Atualizar',disabled:Z.carregando});
    bAtualizar.addEventListener('click',()=>carregarZap());
    const inBusca=el('input',{type:'search',value:Z.busca,placeholder:'Buscar conversa, número ou etiqueta...'});
    inBusca.addEventListener('input',e=>{ Z.busca=e.target.value; pintarZap(); });
    const fBtns=[['','Todas'],['nao_lidas','Não lidas'],['humano','Humano'],['robo','Robô']].map(([k,t])=>{ const b=el('button',{type:'button',className:'f-chip','aria-pressed':String(Z.filtro===k),textContent:t}); b.addEventListener('click',()=>{ Z.filtro=k; pintarZap(); }); return b; });
    const ul=el('ul',{className:'z-lista'},...(listaFiltrada.length?listaFiltrada.map(c=>{
      const b=el('button',{type:'button',className:'z-item'+(c.id===Z.sel?' sel':'')},
        el('div',{className:'z-item-top'},el('b',{textContent:c.name||fone(c.phone)||c.phone}),el('time',{textContent:c.time||''})),
        el('span',{className:'z-item-prev',textContent:c.lastMessage||'Sem mensagens'}),
        el('div',{className:'z-badges'},
          el('span',{className:'c-tag '+(c.botPaused?'meio':'sim'),textContent:c.botPaused?'Humano':'Robô'}),
          c.funnelStage&&el('span',{className:'c-tag plano',textContent:FUNIL_LABELS[c.funnelStage]||c.funnelStage}),
          c.unread>0&&el('span',{className:'c-tag nao',textContent:`${c.unread} nova${c.unread>1?'s':''}`}),
          ...(c.tags||[]).slice(0,2).map(tg=>el('span',{className:'c-tag',textContent:tg}))));
      b.addEventListener('click',()=>abrirChatZap(c.id));
      return el('li',{},b);
    }):[el('li',{className:'z-vazio',textContent:Z.carregando?'Carregando conversas...':'Nenhuma conversa encontrada.'})]));
    const colEsq=el('div',{className:'z-col'},
      el('div',{className:'z-head'},el('div',{},el('b',{textContent:'Caixa de entrada'}),el('small',{textContent:Z.conectado?'WhatsApp conectado':'WhatsApp desconectado'})),bAtualizar),
      el('div',{className:'z-busca'},inBusca,el('div',{className:'z-filtros'},...fBtns)),
      ul);

    const colDir=el('div',{className:'z-col'});
    if(!Z.chat||!Z.chat.conversation){
      colDir.append(el('div',{className:'z-vazio',textContent:Z.erro||'Selecione uma conversa à esquerda para ver o histórico e responder direto pelo app.'}));
    }else{
      const cv=Z.chat.conversation, bt=Z.chat.bot||{paused:false}, mt=Z.chat.meta||{tags:[],funnelStage:'novo'};
      const bRobo=dono()?el('button',{type:'button',className:'p-btn '+(bt.paused?'zap':'meio'),textContent:bt.paused?'Reativar robô':'Assumir conversa (pausar robô)'}):null;
      if(bRobo) bRobo.addEventListener('click',()=>fazer(bRobo,async()=>{ await A.clientes('whatsapp',{op:'robo',conversationId:cv.id,paused:!bt.paused}); await carregarZap(true); recado(bt.paused?'Robô reativado nesta conversa.':'Robô pausado. Você assumiu o atendimento.',true); }));
      colDir.append(el('div',{className:'z-head'},
        el('div',{},el('b',{textContent:cv.name||cv.phone}),el('small',{textContent:`${fone(cv.phone)||cv.phone} · ${bt.paused?'🙋 Atendimento humano':'🤖 Robô ativo'}`})),
        el('div',{className:'acoes'},bRobo)));

      const corpo=el('div',{className:'z-chat-body'},...(Z.chat.messages||[]).map(m=>{
        const bolha=el('div',{className:'z-msg '+(m.fromMe?'out':'in')},m.text||'');
        if(m.attachment?.id){
          const bVer=el('button',{type:'button',className:'p-btn',textContent:`Abrir ${m.attachment.kind==='image'?'imagem':m.attachment.kind==='video'?'vídeo':m.attachment.kind==='audio'?'áudio':'arquivo'} (${m.attachment.originalName||'anexo'})`});
          bVer.addEventListener('click',()=>fazer(bVer,async()=>{
            const md=await A.clientes('whatsapp',{op:'midia',mediaId:m.attachment.id});
            const src=`data:${md.mimetype};base64,${md.dataBase64}`;
            if(md.kind==='image') bVer.replaceWith(el('img',{src,alt:md.originalName}));
            else if(md.kind==='video') bVer.replaceWith(el('video',{src,controls:true}));
            else if(md.kind==='audio') bVer.replaceWith(el('audio',{src,controls:true}));
            else { const a=el('a',{href:src,download:md.originalName,className:'p-btn prim',textContent:`Baixar ${md.originalName}`}); bVer.replaceWith(a); }
          }));
          bolha.append(el('div',{style:'margin-top:6px'},bVer));
        }
        bolha.append(el('small',{textContent:[m.time,m.fromMe&&m.deliveryStatus].filter(Boolean).join(' · ')}));
        return bolha;
      }));
      colDir.append(corpo);
      requestAnimationFrame(()=>{ corpo.scrollTop=corpo.scrollHeight; });

      if(dono()){
        const selFunil=el('select',{'aria-label':'Etapa do funil'},...Object.entries(FUNIL_LABELS).map(([k,v])=>el('option',{value:k,textContent:v,selected:mt.funnelStage===k})));
        const inTags=el('input',{value:(mt.tags||[]).join(', '),placeholder:'Etiquetas separadas por vírgula (ex.: VIP, P2)'});
        const bMeta=el('button',{type:'button',className:'p-btn prim',textContent:'Salvar funil/etiquetas'});
        bMeta.addEventListener('click',()=>fazer(bMeta,async()=>{ await A.clientes('whatsapp',{op:'meta',conversationId:cv.id,funnelStage:selFunil.value,tags:inTags.value.split(',').map(s=>s.trim()).filter(Boolean)}); await carregarZap(true); recado('Funil e etiquetas salvos.',true); }));
        colDir.append(el('div',{className:'z-meta-bar'},el('small',{textContent:'Funil:'}),selFunil,inTags,bMeta));
      }

      const txt=el('textarea',{placeholder:'Escreva sua mensagem para enviar pelo WhatsApp...'});
      const inArq=el('input',{type:'file',accept:'image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.txt',hidden:true});
      const bAnexo=el('button',{type:'button',className:'p-btn',textContent:Z.anexo?`📎 ${Z.anexo.fileName}`:'📎 Mídia'});
      bAnexo.addEventListener('click',()=>inArq.click());
      inArq.addEventListener('change',async()=>{ const f=inArq.files?.[0]; if(!f) return; if(f.size>10*1024*1024){ recado('Escolha um arquivo de até 10 MB.'); return; } Z.anexo={kind:tipoMidia(f.type||''),mimetype:f.type||'application/octet-stream',fileName:f.name,dataBase64:await lerArquivoBase64(f)}; bAnexo.textContent=`📎 ${f.name}`; });
      const bEnviar=el('button',{type:'button',className:'p-btn prim',textContent:'Enviar'});
      bEnviar.addEventListener('click',()=>fazer(bEnviar,async()=>{
        const t=txt.value.trim(); if(!t&&!Z.anexo){ recado('Digite uma mensagem ou anexe uma mídia.'); return; }
        await A.clientes('whatsapp',{op:'enviar',conversationId:cv.id,phone:cv.phone,text:t,media:Z.anexo||undefined,pauseBot:true});
        txt.value=''; Z.anexo=null; await carregarZap(true); recado('Mensagem enviada no WhatsApp.',true);
      }));
      const quick=el('div',{className:'z-quick'},...RAPIDAS.map(r=>{ const b=el('button',{type:'button',className:'f-chip',textContent:r.slice(0,32)+(r.length>32?'…':'')}); b.addEventListener('click',()=>{ txt.value=r; txt.focus(); }); return b; }));
      colDir.append(el('div',{className:'z-composer'},quick,el('div',{className:'z-comp-row'},txt,inArq,bAnexo,bEnviar)));

      if(dono()){
        const dt=el('input',{type:'datetime-local'}); const txAg=el('input',{placeholder:'Mensagem para agendar...',style:'flex:1 1 180px'});
        const bAg=el('button',{type:'button',className:'p-btn',textContent:'Agendar envio'});
        bAg.addEventListener('click',()=>fazer(bAg,async()=>{
          if(!dt.value||!txAg.value.trim()){ recado('Informe data/hora e texto para agendar.'); return; }
          await A.clientes('whatsapp',{op:'agendar',conversationId:cv.id,phone:cv.phone,text:txAg.value.trim(),sendAt:new Date(dt.value).toISOString()});
          txAg.value=''; dt.value=''; await carregarZap(true); recado('Mensagem agendada com sucesso.',true);
        }));
        const agChat=Z.agendados.filter(a=>a.status==='pending'&&(a.conversationId===cv.id||a.phone===cv.phone.replace(/\D/g,'')));
        colDir.append(el('div',{className:'z-sched'},
          el('div',{className:'z-sched-row'},el('small',{textContent:'Agendar:'}),dt,txAg,bAg),
          agChat.length>0&&el('ul',{className:'z-sched-list'},...agChat.map(a=>{
            const bc=el('button',{type:'button',className:'p-btn perigo',textContent:'Cancelar'});
            bc.addEventListener('click',()=>fazer(bc,async()=>{ await A.clientes('whatsapp',{op:'cancelar_agendamento',id:a.id}); await carregarZap(true); }));
            return el('li',{},el('span',{textContent:`🕒 ${new Date(a.sendAt).toLocaleString('pt-BR',FUSO)} — ${a.text}`}),bc);
          }))));
      }
    }
    box.replaceChildren(colEsq,colDir);
  }

  // ---------- Últimos lançamentos: filmes novos da lista e pedidos de clientes, um trailer por filme. Somente o dono ----------
  const FILMES_API='https://quasar-filmes.pedrinhoolindio.workers.dev';
  const semAc=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const fmtMB=b=>`${((+b||0)/1048576).toFixed(1).replace('.',',')} MB`;
  // mexidos: o que ele acabou de subir ou tirar continua no lugar, com a situação nova, até a fila ser aberta de novo
  const T={carregando:false,erro:'',acervo:new Map(),marcas:new Map(),pedidos:[],cats:[],catSel:'',busca:'',buscando:false,resultados:[],lancamentos:[],mexidos:new Set(),modo:'pend',ate:30,vendo:0,progresso:'',enviando:new Map()};
  const chaveTr=it=>it.chave||`${it.tipo}_${it.id}.mp4`;
  // a situação de cada filme: vale o que o dono marcou; sem marca, com arquivo está concluído e sem arquivo está pendente. Pedido de cliente feito depois da marca volta a ser pendente
  function situTr(it){ const k=chaveTr(it), m=T.marcas.get(k); if(m&&!(it.ultimo_em&&it.ultimo_em>m.em)) return m.estado; return T.acervo.has(k)?'feito':'pend'; }
  // pedidos na frente, depois os mais novos. Um filme aparece uma vez só
  const todosTr=()=>{ const ped=new Map(T.pedidos.map(p=>[p.chave,p])), l=T.lancamentos.map(x=>{ const p=ped.get(chaveTr(x)); return p?{...x,pedidos:p.pedidos,ultimo_em:p.ultimo_em}:x; }), tem=new Set(l.map(chaveTr)); return [...l.filter(x=>x.pedidos),...T.pedidos.filter(p=>!tem.has(p.chave)),...l.filter(x=>!x.pedidos)]; };
  const pendentes=()=>todosTr().filter(x=>['pend','aberto'].includes(situTr(x)));
  async function apiFilmes(caminho,opts={}){
    const p=await A.passe();
    const r=await fetch(FILMES_API+caminho,{...opts,headers:{Authorization:'Bearer '+p,...(opts.headers||{})}});
    const j=await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(j.erro||('erro '+r.status));
    return j;
  }
  function pintarAlertaLancamentos(){
    const box=$('alertaLancamentos'); if(!box) return;
    const pend=pendentes(), nPed=pend.filter(x=>x.pedidos).length;
    if(!dono()||!pend.length||aba==='trailers'){ box.hidden=true; return; }
    box.hidden=false;
    box.replaceChildren(el('div',{className:'tr-alerta'},
      el('div',{},el('b',{textContent:plural(pend.length,'lançamento sem trailer','lançamentos sem trailer')+(nPed?`, ${plural(nPed,'pedido por cliente','pedidos por clientes')}`:'')}),el('small',{textContent:pend.slice(0,3).map(x=>x.titulo).join(', ')+(pend.length>3?'…':'')})),
      el('button',{type:'button',className:'p-btn prim',textContent:'Ver lançamentos',onclick:()=>{ aba='trailers'; T.modo='pend'; T.ate=30; recado(''); pintar(); carregarAcervoTrailers(); }})));
  }
  const ehCine=t=>/[\[(]\s*(?:cinema|cam|ts)\b/i.test(t), itemTr=(x,c)=>({tipo:c.tipo,id:String(x[0]),titulo:String(x[1]||'').trim(),entrou:Number(x[3]||0),linha:x,cine:/cinema/i.test(c.nome||'')||ehCine(String(x[1]||''))});
  async function carregarAcervoTrailers(silencioso=false){
    if(!dono()||T.carregando) return;
    T.carregando=true; T.erro=''; if(!silencioso&&aba==='trailers') pintarTrailers();
    try{
      const [ac,pd,fr,ct]=await Promise.all([apiFilmes('/admin/trailers'),apiFilmes('/admin/pedidos-trailer').catch(()=>({itens:[]})),apiFilmes('/admin/fila').catch(()=>({itens:[]})),T.cats.length?{itens:T.cats}:apiFilmes('/categorias?v=7').catch(()=>({itens:[]}))]);
      if(!T.enviando.size) T.mexidos.clear();
      T.acervo=new Map((ac.itens||[]).map(x=>[x.chave,x])); T.marcas=new Map((fr.itens||[]).map(x=>[x.chave,x])); T.pedidos=(pd.itens||[]).filter(x=>!T.acervo.has(x.chave)); T.cats=ct.itens||[];
      // as categorias de lançamento vêm inteiras e na hora; das outras, só o que entrou nos últimos 60 dias
      const fs=T.cats.filter(c=>c.tipo==='filme'), ehNova=c=>/lan[çc]amento|novidade|estreia|cinema|rec[eé]m|20(2[6-9]|3\d)/i.test(c.nome||''), corte=Date.now()/1000-60*86400, achados=new Map();
      const ler=async(c,nova)=>{ const x=await apiFilmes(`/categoria/${c.tipo}/${c.id}?v=7${nova?'&novo=1':''}`); for(const i of x.itens||[]){ const it=itemTr(i,c); if(it.id&&it.titulo&&(nova||it.entrou>corte)) { const k=chaveTr(it); it.cine=it.cine||!!achados.get(k)?.cine; achados.set(k,it); } } }, junta=()=>{ T.lancamentos=[...achados.values()].sort((a,b)=>b.entrou-a.entrou); };
      const vez=++T.vendo, ls=await Promise.allSettled(fs.filter(ehNova).map(c=>ler(c,true))); if(achados.size) junta();
      const resto=fs.filter(c=>!ehNova(c)); if(resto.length){ T.vindo=true; const um=async()=>{ while(resto.length&&T.vendo===vez) await ler(resto.shift(),false).catch(()=>0); }; Promise.all([um(),um(),um()]).then(()=>{ if(T.vendo!==vez) return; T.vindo=false; if(achados.size) junta(); if(!T.enviando.size&&D){ pintarAlertaLancamentos(); aba==='trailers'?pintarTrailers():pintar(); } }); }
      else if(!achados.size&&!silencioso) T.erro='A lista de filmes não abriu agora. Toque em Atualizar daqui a pouco.';
    }catch(e){ if(!silencioso) T.erro='Não abriu agora. Toque em Atualizar para tentar de novo.'; }
    finally{ T.carregando=false; pintarAlertaLancamentos(); if(aba==='trailers') pintarTrailers(); else if(D) pintar(); }
  }
  // marcar (feito, aberto ou fora) e desmarcar (''). Não apaga nada: o filme segue no catálogo e o arquivo, se houver, no acervo. Fica no servidor e vale em qualquer aparelho
  async function marcarTr(it,estado,btn){
    const k=chaveTr(it); btn.disabled=true; recado('');
    try{
      await apiFilmes('/admin/fila?'+new URLSearchParams({chave:k,titulo:it.titulo,estado}),{method:estado?'PUT':'DELETE'});
      T.mexidos.add(k); if(estado) T.marcas.set(k,{chave:k,titulo:it.titulo,estado,em:new Date().toISOString()}); else T.marcas.delete(k);
      pintarAlertaLancamentos(); pintar();
    }catch(e){ recado('Não deu certo agora. Toque de novo.'); btn.disabled=false; }
  }
  async function carregarCategoriaTrailers(sel){
    if(!sel) return;
    const [tipo,id]=sel.split('/'); if(!tipo||!id) return;
    T.modo='busca'; T.ate=30; T.buscando=true; T.progresso='Carregando categoria...'; pintarTrailers();
    try{
      const r=await apiFilmes(`/categoria/${tipo}/${id}?v=7`);
      const itens=(r.itens||[]).slice(0,80).map(x=>itemTr(x,T.cats.find(c=>c.tipo===tipo&&c.id===id)||{tipo})).filter(x=>x.id&&x.titulo);
      T.resultados=itens; T.progresso='';
    }catch(e){ T.progresso='Não abriu agora. Tente de novo.'; }
    finally{ T.buscando=false; if(aba==='trailers') pintarTrailers(); }
  }
  async function buscarCatalogoTrailers(termo){
    const q=semAc(termo).trim();
    if(!q){ T.modo='pend'; T.resultados=[]; T.progresso=''; return pintarTrailers(); }
    T.modo='busca'; T.ate=30; T.buscando=true; T.resultados=[]; T.progresso='Procurando no catálogo...'; pintarTrailers();
    const fila=[...T.cats], achados=[], vistos=new Set(); let feitas=0;
    const worker=async()=>{
      while(fila.length&&achados.length<40){
        const c=fila.shift();
        try{
          const r=await apiFilmes(`/categoria/${c.tipo}/${c.id}?v=7`);
          for(const x of r.itens||[]){
            const tit=String(x[1]||'').trim(), id=String(x[0]||'');
            if(!tit||!id) continue;
            const k=`${c.tipo}_${id}`;
            if(semAc(tit).includes(q)&&!vistos.has(k)){ vistos.add(k); achados.push(itemTr(x,c)); }
          }
        }catch(e){}
        feitas++;
        if(feitas%5===0&&aba==='trailers'){ T.resultados=[...achados]; T.progresso=`Procurando... ${Math.round(feitas/Math.max(1,T.cats.length)*100)}% (${achados.length} encontrados)`; pintarTrailers(); }
      }
    };
    await Promise.all([worker(),worker(),worker(),worker()]);
    T.resultados=achados; T.buscando=false; T.progresso=achados.length?'':`Nada encontrado com "${termo}".`;
    if(aba==='trailers') pintarTrailers();
  }
  const abreVideo=f=>new Promise(ok=>{ const v=document.createElement('video'), u=URL.createObjectURL(f), fim=r=>{ clearTimeout(t); URL.revokeObjectURL(u); v.removeAttribute('src'); ok(r); }, t=setTimeout(()=>fim(false),12000); v.muted=true; v.preload='metadata'; v.onloadedmetadata=()=>fim(v.duration>0&&v.videoWidth>0); v.onerror=()=>fim(false); v.src=u; });
  // só entra o que toca em todo celular: MP4 ou MOV com imagem H.264 comum e som AAC, até 1080p. O resto é recusado aqui, e não na mão do cliente
  let leitorMp4=null; const abreLeitor=()=>window.AbrirMp4?Promise.resolve():leitorMp4||(leitorMp4=new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='../abrir-mp4.js?v='+VERSAO; s.onload=ok; s.onerror=()=>{ leitorMp4=null; no(new Error('leitor')); }; document.head.append(s); }));
  async function recusa(f){ await abreLeitor(); const t=await AbrirMp4.tipos(f);
    if(!t||!t.imagem) return await abreVideo(f)?'esse tipo não abre em todo celular. Escolha um MP4.':'esse arquivo não abre como vídeo. Escolha outro.';
    if(!/^avc[13]$/.test(t.imagem)||t.perfil>100) return 'esse vídeo não abre em todo celular. Baixe em MP4 comum (H.264).';
    if(t.som&&t.som!=='mp4a') return 'o som desse vídeo não toca em todo celular. Escolha outro MP4.';
    if(Math.max(t.w,t.h)>1920) return 'esse vídeo é grande demais. Escolha em 1080p ou 720p.';
    return await abreVideo(f)?'':'esse arquivo não abre como vídeo. Escolha outro.'; }
  async function enviarTrailerR2(it,file){
    const k=chaveTr(it); if(!file||T.enviando.has(k)) return; recado('');
    if(file.size>100*1024*1024) return recado('Esse vídeo passa de 100 MB. Escolha um menor.');
    T.enviando.set(k,0); pintarTrailers();
    try{
      const nao=await recusa(file); if(nao) throw Object.assign(new Error('formato'),{diz:nao});
      const p=await A.passe(), qs=new URLSearchParams({tipo:it.tipo,id:it.id,titulo:it.titulo});
      const j=await new Promise((ok,nao)=>{ const x=new XMLHttpRequest; x.open('PUT',`${FILMES_API}/admin/trailer?${qs}`); x.setRequestHeader('Authorization','Bearer '+p); x.setRequestHeader('Content-Type','video/mp4');
        x.upload.onprogress=e=>{ if(!e.lengthComputable) return; const n=Math.min(99,Math.round(e.loaded/e.total*100)); T.enviando.set(k,n); const b=document.querySelector(`[data-envia="${k}"]`); if(b) b.textContent=`Enviando ${n}%`; };
        x.onload=()=>{ let r={}; try{ r=JSON.parse(x.responseText); }catch{ /* sem corpo */ } x.status===200&&r.ok?ok(r):nao(new Error(r.erro||'envio')); }; x.onerror=()=>nao(new Error('envio')); x.send(file); });
      T.acervo.set(j.chave,{chave:j.chave,tamanho:j.tamanho||file.size,titulo:it.titulo,enviado_em:new Date().toISOString()}); T.mexidos.add(j.chave); T.marcas.delete(j.chave);
      recado(`${it.titulo}: concluído. O cliente já faz o vídeo com um toque.`,true);
    }catch(e){ recado(e.diz?`${it.titulo}: ${e.diz}`:`${it.titulo}: não enviou. Toque de novo.`); }
    finally{ T.enviando.delete(k); pintarAlertaLancamentos(); pintar(); }
  }
  // o que o catálogo sabe do título (arte, ano e o vídeo do trailer), buscado só quando precisa
  const FICHAS=new Map(), fichaTr=it=>{ const k=chaveTr(it); if(!FICHAS.has(k)) FICHAS.set(k,apiFilmes(`/titulo/${it.tipo}/${it.id}`).then(r=>(Array.isArray(r.itens)?r.itens[0]:r.itens)||{}).catch(()=>{ FICHAS.delete(k); return null; })); return FICHAS.get(k); };
  // Ver trailer: abre a página normal do YouTube em outra aba, só para assistir. É o vídeo que o catálogo traz para o filme; sem ele, a busca pelo nome
  async function verTrailer(it){
    const w=window.open('about:blank','_blank'); if(!w) return recado('O navegador não deixou abrir outra aba. Libere para este site.'); w.opener=null;
    const t=await Promise.race([fichaTr(it),new Promise(ok=>setTimeout(ok,5000))])||{}, {nomeLimpo}=await limpador(), n=nomeLimpo(it.titulo);
    w.location.replace(/^[\w-]{11}$/.test(t.youtube||'')?'https://www.youtube.com/watch?v='+t.youtube:'https://www.youtube.com/results?'+new URLSearchParams({search_query:[n.titulo||it.titulo,n.ano||t.ano,'trailer oficial'].filter(Boolean).join(' ')}));
  }

  // miniatura do banner: o mesmo desenho do gerador, com a marca dele, feito fora da tela principal e só para o filme que apareceu. Um por vez
  let limpa=null; const limpador=()=>limpa||(limpa=import('../servidor-filmes/limpar.js')), MINIS=new Map(), filaMini=[], VERSAO=document.documentElement.dataset.v||''; let pincel=null, vezMini=0, pintando=false; const esperaMini=new Map();
  const guardado=k=>{ for(const p of ['gb2m_','qs_']) try{ const v=localStorage.getItem(p+k); if(v!=null) return JSON.parse(v); }catch{ /* sem marca guardada */ } return null; };
  function comPincel(){ if(pincel||!self.OffscreenCanvas) return pincel; pincel=new Worker('../desenhista.js?v='+VERSAO); pincel.onmessage=e=>{ const f=esperaMini.get(e.data.n); if(f){ esperaMini.delete(e.data.n); f(e.data.r); } }; pincel.onerror=()=>{ for(const f of esperaMini.values()) f(null); esperaMini.clear(); };
    pincel.postMessage({marca:{logo:guardado('logo'),telefone:guardado('telefone')||'',redes:guardado('redes')||{},lugares:guardado('lugares')||{},livre:!!guardado('livre')}}); return pincel; }
  const capaDe=(u,w)=>!u?null:u.startsWith('tmdb:/')&&[300,342].includes(w)?`https://image.tmdb.org/t/p/w${w}${u.slice(5)}`:u.startsWith('lista:')?FILMES_API+'/imagem?c='+encodeURIComponent(u.slice(6)):`https://wsrv.nl/?output=${w>500?'webp':'jpg'}&q=88&we&w=${w}&url=${encodeURIComponent((u.startsWith('tmdb:/')?`https://image.tmdb.org/t/p/original${u.slice(5)}`:u.replace(/^fora:/,'')).replace(/^https?:\/\//,m=>m==='https://'?'ssl:':''))}`;
  async function banner(it,grande){
    const w=comPincel(); if(!w) return null; const {abrirLinha}=await limpador(), l=it.linha?abrirLinha(it.linha,it.tipo):abrirLinha([it.id,it.titulo,0,0,null],it.tipo); let arte=l.cartaz, fundo=l.fundo; if(!arte||grande){ const t=await fichaTr(it); if(t){ arte=arte||t.cartaz; fundo=t.fundo||fundo; l.sinopse=t.sinopse||l.sinopse; l.genero=t.genero||l.genero; l.ano=l.ano||t.ano; l.nota=t.nota||l.nota; } }
    const nt=l.nota?l.nota.toFixed(1).replace('.',','):'', f={id:l.id,real:true,titulo:l.titulo||it.titulo,tipo:it.tipo==='serie'?'Série':'Filme',genero:l.genero||'',ano:l.ano||'',dur:'',nota:nt,sinopse:l.sinopse||'',cartaz:capaDe(arte,grande?1200:342),cartazMeio:capaDe(arte,342),cartazMini:capaDe(arte,342),fundo:capaDe(fundo,300),fundoMeio:capaDe(fundo,300),fundoMini:capaDe(fundo,300),limpo:null};
    const n=++vezMini, r=await new Promise(ok=>{ const t=setTimeout(()=>{ esperaMini.delete(n); ok(null); },25000); esperaMini.set(n,x=>{ clearTimeout(t); ok(x); }); w.postMessage({n,p:{tipo:'filme',d:{f,nomes:1,cor:null,modelo:f.cartaz?'cartaz':'arte'},formato:'feed',pagina:0,menor:grande?[864,1080]:[200,250],q:.84}}); });
    return r&&r.blob?URL.createObjectURL(r.blob):null;
  }
  async function pintarMinis(){ if(pintando) return; pintando=true; try{ while(filaMini.length){ const {it,k}=filaMini.shift(); if(MINIS.has(k)||!document.querySelector(`[data-chave="${k}"] .tr-mini`)) continue; const u=await banner(it).catch(()=>null); MINIS.set(k,u); if(u) porMini(document.querySelector(`[data-chave="${k}"] .tr-mini`),u); } } finally{ pintando=false; } }
  const porMini=(b,u)=>{ if(b) b.replaceChildren(el('img',{src:u,alt:'',width:56,height:70})); };
  const olho=self.IntersectionObserver?new IntersectionObserver(es=>{ for(const e of es) if(e.isIntersecting){ olho.unobserve(e.target); if(!MINIS.has(e.target._k)) filaMini.push({it:e.target._it,k:e.target._k}); } pintarMinis(); },{rootMargin:'120px'}):null;
  async function verBanner(it){
    const d=el('dialog',{className:'tr-ver','aria-label':`Banner de ${it.titulo}`}), im=el('div',{className:'tr-ver-c'},MINIS.get(chaveTr(it))?el('img',{src:MINIS.get(chaveTr(it)),alt:''}):'Desenhando...'); d.append(im,el('button',{type:'button',className:'p-btn',textContent:'Fechar',onclick:()=>d.close()})); d.onclick=e=>{ if(e.target===d) d.close(); }; let u=null; d.onclose=()=>{ d.remove(); if(u) URL.revokeObjectURL(u); }; document.body.append(d); d.showModal();
    u=await banner(it,true).catch(()=>null); if(u&&d.open) im.replaceChildren(el('img',{src:u,alt:`Banner de ${it.titulo}`})); else if(!u&&!MINIS.get(chaveTr(it))) im.textContent='Não deu para desenhar agora.';
  }
  let certoApagar='';
  async function removerTrailerR2(it,btn){
    const k=chaveTr(it); if(certoApagar!==k){ certoApagar=k; btn.textContent='Apagar o arquivo?'; setTimeout(()=>{ if(certoApagar===k){ certoApagar=''; if(btn.isConnected) btn.textContent='Apagar'; } },4000); return; } certoApagar='';
    btn.disabled=true; recado('');
    try{ await apiFilmes('/admin/trailer?chave='+encodeURIComponent(k),{method:'DELETE'}); T.acervo.delete(k); recado(`${it.titulo}: arquivo apagado. O filme voltou a ficar sem trailer.`,true); pintarAlertaLancamentos(); pintar(); }
    catch(e){ recado('Não deu certo agora. Toque de novo.'); btn.disabled=false; }
  }
  function linhaTrailer(it){
    const k=chaveTr(it), s=situTr(it), tem=T.acervo.get(k), feito=s==='feito', fora=s==='fora', envio=T.enviando.has(k), b=(t,c,f,o={})=>el('button',{type:'button',className:'p-btn '+c,textContent:t,onclick:f,...o}), marca=(t,c,e)=>b(t,c,ev=>marcarTr(it,e,ev.currentTarget),{disabled:envio});
    const arq=el('input',{type:'file',accept:'video/mp4,video/quicktime,.mp4,.mov',hidden:true,'aria-label':`Vídeo de ${it.titulo}`}); arq.addEventListener('change',()=>{ const f=arq.files&&arq.files[0]; arq.value=''; if(f) enviarTrailerR2(it,f); });
    const subir=b(envio?(T.enviando.get(k)?`Enviando ${T.enviando.get(k)}%`:'Enviando...'):tem?'Trocar vídeo':'Subir vídeo',tem?'':'prim',()=>arq.click(),{disabled:envio}); subir.dataset.envia=k;
    const mini=el('button',{type:'button',className:'tr-mini','aria-label':`Ver o banner de ${it.titulo}`,onclick:()=>verBanner(it)}); if(MINIS.get(k)) porMini(mini,MINIS.get(k)); else if(olho&&!MINIS.has(k)){ mini._it=it; mini._k=k; olho.observe(mini); }
    const conta=[it.entrou&&`Entrou em ${dia(it.entrou*1000)}`,it.tipo==='serie'&&'Série',it.pedidos&&plural(it.pedidos,'cliente pediu','clientes pediram'),tem?`vídeo de ${fmtMB(tem.tamanho)}`:feito&&'sem vídeo'].filter(Boolean).join(' · ');
    const canto=fora?null:feito?tem&&b('Apagar vídeo','tr-leve',e=>removerTrailerR2(it,e.currentTarget)):marca('Tirar da fila','tr-leve','fora');
    return el('li',{className:'tr-item'+(feito?' ok':fora?' fora':''),'data-chave':k},mini,
      el('div',{className:'tr-info'},el('button',{type:'button',className:'tr-nome',title:'Ver o trailer no YouTube',textContent:it.titulo,onclick:()=>verTrailer(it)}),el('small',{textContent:conta||'Filme'}),
        el('div',{className:'tr-sit'},el('span',{className:'c-tag '+(feito?'sim':fora?'nao':'meio')},el('i'),feito?'Concluído':fora?'Fora da fila':'Pendente'),canto)),
      el('div',{className:'tr-acoes'},arq,b('Ver trailer','',()=>verTrailer(it)),...(fora?[marca('Desfazer','','')]:[subir,feito?marca('Desmarcar','',tem?'aberto':''):marca('Concluir','feitoB',tem?'':'feito')])));
  }
  function pintarTrailers(){
    const box=$('trailersPainel'); if(!box) return;
    const todos=todosTr(), tem=new Set(todos.map(chaveTr)), avulso=x=>{ const m=/^(filme|serie)_(\d+)\.mp4$/.exec(x.chave); return {chave:x.chave,tipo:m?m[1]:'filme',id:m?m[2]:'',titulo:x.titulo||x.chave}; };
    // o que já tem arquivo ou marca e saiu da lista de novos também conta
    for(const x of [...T.acervo.values(),...T.marcas.values()]) if(!tem.has(x.chave)){ tem.add(x.chave); todos.push(avulso(x)); }
    const de=m=>m==='todos'?todos.filter(x=>situTr(x)!=='fora'):m==='cine'?todos.filter(x=>x.cine&&situTr(x)!=='fora'):todos.filter(x=>({pend:['pend','aberto'],feito:['feito'],fora:['fora']})[m].includes(situTr(x))), nFora=de('fora').length, nCine=de('cine').length;
    const chip=(m,t)=>el('button',{type:'button',className:'f-chip','aria-pressed':String(T.modo===m),textContent:t,onclick:()=>{ T.modo=m; T.ate=30; T.mexidos.clear(); pintarTrailers(); }});
    const topo=el('section',{className:'p-card'},el('div',{className:'tr-bar'},
      el('div',{},el('h3',{textContent:'Últimos lançamentos'}),el('small',{textContent:'Os filmes da sua lista, do mais novo para o mais antigo. Subiu o vídeo, ele fica concluído sozinho.'})),
      el('button',{type:'button',className:'p-btn',textContent:T.carregando?'Atualizando...':'Atualizar',disabled:T.carregando,onclick:()=>carregarAcervoTrailers()})),
      el('div',{className:'tr-chips',style:'margin-top:12px'},chip('pend',`Pendentes (${de('pend').length})`),chip('feito',`Concluídos (${de('feito').length})`),chip('todos',`Todos (${de('todos').length})`),(nCine>0||T.modo==='cine')&&chip('cine',`Cinema (${nCine})`),nFora>0&&chip('fora',`Fora da fila (${nFora})`),T.resultados.length>0&&chip('busca',`Busca (${T.resultados.length})`)),
      T.erro&&el('p',{className:'tr-aviso erro',textContent:T.erro}));
    const inBusca=el('input',{type:'search',value:T.busca,placeholder:'Procurar outro filme ou série','aria-label':'Procurar outro filme ou série'});
    inBusca.addEventListener('input',e=>{ T.busca=e.target.value; });
    inBusca.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); buscarCatalogoTrailers(T.busca); } });
    const selCat=el('select',{'aria-label':'Categoria do catálogo'},el('option',{value:'',textContent:'Escolher categoria'}),...T.cats.map(c=>el('option',{value:`${c.tipo}/${c.id}`,textContent:`${c.tipo==='serie'?'Série':'Filme'}: ${c.nome}`,selected:T.catSel===`${c.tipo}/${c.id}`})));
    selCat.addEventListener('change',e=>{ T.catSel=e.target.value; T.busca=''; carregarCategoriaTrailers(T.catSel); });
    const procura=el('section',{className:'p-card'},el('div',{className:'tr-busca'},inBusca,el('button',{type:'button',className:'p-btn',textContent:T.buscando?'Procurando...':'Procurar',disabled:T.buscando,onclick:()=>buscarCatalogoTrailers(T.busca)}),selCat),T.progresso&&el('p',{className:'tr-aviso',textContent:T.progresso}));
    const certo=T.modo==='busca'?null:new Set(de(T.modo).map(chaveTr)), itens=T.modo==='busca'?T.resultados:todos.filter(x=>certo.has(chaveTr(x))||T.mexidos.has(chaveTr(x))), mostra=itens.slice(0,T.ate), falta=itens.length-mostra.length;
    box.replaceChildren(topo,el('ul',{className:'tr-lista'},...(mostra.length?mostra.map(linhaTrailer):[el('li',{className:'tr-item'},el('span',{className:'tr-aviso',textContent:T.carregando||T.buscando||T.vindo?'Carregando...':T.modo==='feito'?'Nenhum concluído ainda.':'Nada para fazer aqui.'}))])),
      ...(falta>0?[el('button',{type:'button',className:'p-btn tr-mais',textContent:`Mostrar mais (${falta})`,onclick:()=>{ T.ate+=30; pintarTrailers(); }})]:[]),...(T.vindo?[el('p',{className:'tr-aviso',textContent:'Procurando mais filmes novos nas outras categorias...'})]:[]),procura);
  }

  // ---------- Eventos e Reality (Admin: acervo R2 + ElevenLabs) ----------
  const EV_VARS=[['estreia','Estreia'],['episodio','Episódio'],['paredao','Paredão'],['votacao','Votação'],['eliminacao','Eliminação'],['lider','Prova do Líder'],['festa','Festa']];
  const EV_VOZES=[['empolgada','Empolgada (padrão)'],['cearense','Cearense'],['seria','Séria'],['engracada','Engraçada']];
  const EV_CHAMADA={estreia:'VAI COMEÇAR',episodio:'HOJE TEM EPISÓDIO',paredao:'NOITE DE PAREDÃO',votacao:'VOTAÇÃO ABERTA',eliminacao:'DIA DE ELIMINAÇÃO',lider:'PROVA DO LÍDER',festa:'NOITE DE FESTA'};
  const EV_SLOTS=[
    {tipo:'logo',tit:'Logo do programa',desc:'PNG ou WebP oficial (ex.: logo do BBB). Entra grande e proporcional no topo.',btn:'Subir logo',accept:'image/png,image/webp,image/*',destaque:true},
    {tipo:'imagem',tit:'Imagem de fundo',desc:'Foto oficial do programa ou cenário.',btn:'Subir imagem',accept:'image/*'},
    {tipo:'video',tit:'Vídeo oficial (MP4)',desc:'Chamada ou trecho oficial para o vídeo do banner.',btn:'Subir vídeo',accept:'video/mp4,video/quicktime,.mp4,.mov'},
    {tipo:'musica',tit:'Música oficial (MP3)',desc:'Trilha oficial que toca por baixo do locutor.',btn:'Subir música',accept:'audio/*,.mp3,.m4a,.wav'}
  ];
  const EV={itens:[],carregando:false,erro:'',vozStatus:null,enviando:new Map(),gerandoVoz:new Set(),
    form:{titulo:'',variacao:'estreia',chamada:'QUEM SERÁ?',subtitulo:'',data:'HOJE',hora:'22:25',local:'AO VIVO',participantes:'',textoVoz:'',voz:'empolgada'},
    formArq:{logo:null,imagem:null,video:null,musica:null},formPrev:{logo:'',imagem:''}};
  const textoVozPadrao=f=>{ const p=String(f.participantes||'').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean).slice(0,4); const nomes=p.length?` Com ${p.join(', ')}.`:''; return `${f.chamada||'Vai começar'}! ${f.titulo||'O grande reality'}! Venha conhecer tudo ao vivo ${f.data||'hoje'}${f.hora?' às '+f.hora:''}!${nomes}`; };
  const urlMidiaEv=k=>k?`${FILMES_API}/evento-midia?k=${encodeURIComponent(k)}`:'';
  function limparFormArq(){ for(const k of ['logo','imagem']) if(EV.formPrev[k]){ try{ URL.revokeObjectURL(EV.formPrev[k]); }catch{} EV.formPrev[k]=''; } EV.formArq={logo:null,imagem:null,video:null,musica:null}; }
  function escolherArqForm(tipo,file){
    if(!file) return;
    EV.formArq[tipo]=file;
    if(tipo==='logo'||tipo==='imagem'){
      if(EV.formPrev[tipo]) try{ URL.revokeObjectURL(EV.formPrev[tipo]); }catch{}
      EV.formPrev[tipo]=URL.createObjectURL(file);
    }
    pintarEventos();
  }
  async function carregarEventos(){
    if(!dono()||EV.carregando) return; EV.carregando=true; EV.erro=''; if(aba==='eventos') pintarEventos();
    try{
      const [res,vs]=await Promise.all([apiFilmes('/admin/eventos'),A.narrar('status').catch(e=>({erro:dizer(e)}))]);
      EV.itens=Array.isArray(res.itens)?res.itens:[];
      EV.vozStatus=vs&&!vs.erro?vs:{chave:false,vozRef:false,aviso:vs?.erro||''};
    }catch(e){ EV.erro='Não consegui carregar os eventos agora. Toque em Atualizar.'; }
    finally{ EV.carregando=false; if(aba==='eventos') pintarEventos(); }
  }
  async function salvarNovoEvento(btn){
    const f=EV.form; if(!f.titulo.trim()) return recado('Digite o nome do evento ou reality (ex.: BBB 26).');
    await fazer(btn,async()=>{
      const body={...f,titulo:f.titulo.trim(),chamada:f.chamada.trim()||EV_CHAMADA[f.variacao]||'VAI COMEÇAR',textoVoz:f.textoVoz.trim()||textoVozPadrao(f)};
      const r=await apiFilmes('/admin/evento',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      let item=r&&r.item;
      if(item) EV.itens=[item,...EV.itens.filter(x=>x.id!==item.id)];
      const pend=EV_SLOTS.map(s=>[s.tipo,EV.formArq[s.tipo]]).filter(([,fl])=>!!fl);
      limparFormArq();
      EV.form={titulo:'',variacao:'estreia',chamada:'QUEM SERÁ?',subtitulo:'',data:'HOJE',hora:'22:25',local:'AO VIVO',participantes:'',textoVoz:'',voz:'empolgada'};
      pintarEventos();
      if(item&&pend.length){
        for(const [tipo,file] of pend) await subirMidiaEvento(item,tipo,file);
        recado(`${item.titulo}: salvo com todos os arquivos no acervo! Agora você já pode gerar a voz ElevenLabs ou marcar concluído.`,true);
      } else {
        recado('Evento criado! Suba logo, imagem, vídeo e música nos botões abaixo.',true);
      }
      pintarEventos();
    });
  }
  async function subirMidiaEvento(ev,tipo,file){
    if(!file) return; const k=`${ev.id}:${tipo}`; if(EV.enviando.has(k)) return; recado('');
    if(tipo==='video'&&file.size>100*1024*1024) return recado('Esse vídeo passa de 100 MB. Escolha um menor.');
    if(tipo!=='video'&&file.size>25*1024*1024) return recado('Arquivo muito grande (máx. 25 MB).');
    EV.enviando.set(k,0); pintarEventos();
    try{
      if(tipo==='video'){ const nao=await recusa(file); if(nao) throw Object.assign(new Error('formato'),{diz:nao}); }
      const p=await A.passe(), qs=new URLSearchParams({id:ev.id,tipo});
      const r=await new Promise((ok,nao)=>{ const x=new XMLHttpRequest; x.open('PUT',`${FILMES_API}/admin/evento-arquivo?${qs}`); x.setRequestHeader('Authorization','Bearer '+p); x.setRequestHeader('Content-Type',file.type||'application/octet-stream');
        x.upload.onprogress=e=>{ if(!e.lengthComputable) return; const n=Math.min(99,Math.round(e.loaded/e.total*100)); EV.enviando.set(k,n); const b=document.querySelector(`[data-evup="${k}"]`); if(b) b.textContent=`Enviando ${n}%`; };
        x.onload=()=>{ let j={}; try{ j=JSON.parse(x.responseText); }catch{} x.status===200&&j.ok?ok(j):nao(new Error(j.erro||'envio')); }; x.onerror=()=>nao(new Error('envio')); x.send(file); });
      if(r&&r.item){ const i=EV.itens.findIndex(x=>x.id===ev.id); if(i>=0) EV.itens[i]=r.item; }
      const nomeTipo=tipo==='logo'?'Logo':tipo==='imagem'?'Imagem':tipo==='video'?'Vídeo':'Música';
      recado(`${ev.titulo}: ${nomeTipo} salva no acervo com nome automático.`,true);
    }catch(e){ recado(e.diz?`${ev.titulo}: ${e.diz}`:`${ev.titulo}: não enviou (${tipo}). Toque de novo.`); }
    finally{ EV.enviando.delete(k); pintarEventos(); }
  }
  async function gerarVozEvento(ev,btn){
    if(EV.gerandoVoz.has(ev.id)) return; EV.gerandoVoz.add(ev.id); if(btn) btn.disabled=true; recado(''); pintarEventos();
    try{
      const texto=(ev.textoVoz||'').trim()||textoVozPadrao(ev);
      const r=await A.narrar('evento',{texto,voz:ev.voz||'empolgada'});
      if(!r||!r.audio_b64) throw new Error('sem_audio');
      const bin=atob(r.audio_b64), bytes=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
      const blob=new Blob([bytes],{type:r.mime||'audio/mpeg'});
      const p=await A.passe(), qs=new URLSearchParams({id:ev.id,tipo:'locucao'});
      const up=await fetch(`${FILMES_API}/admin/evento-arquivo?${qs}`,{method:'PUT',headers:{Authorization:'Bearer '+p,'Content-Type':'audio/mpeg'},body:blob});
      const j=await up.json().catch(()=>({}));
      if(!up.ok||!j.ok) throw new Error(j.erro||'upload');
      if(j.item){ const i=EV.itens.findIndex(x=>x.id===ev.id); if(i>=0) EV.itens[i]=j.item; }
      recado(`${ev.titulo}: voz ElevenLabs gerada e salva no acervo!`,true);
    }catch(e){ recado(dizer(e)||'Não consegui gerar a voz ElevenLabs agora. A chamada continua funcionando com música.'); }
    finally{ EV.gerandoVoz.delete(ev.id); pintarEventos(); }
  }
  async function alternarConcluidoEv(ev,btn){
    await fazer(btn,async()=>{
      const r=await apiFilmes('/admin/evento',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:ev.id,concluido:!ev.concluido})});
      if(r&&r.item){ const i=EV.itens.findIndex(x=>x.id===ev.id); if(i>=0) EV.itens[i]=r.item; }
      recado(ev.concluido?`${ev.titulo} voltou para pendente.`:`${ev.titulo} marcado como concluído e pronto para os clientes!`,true);
      pintarEventos();
    });
  }
  let certoApagarEv='';
  async function excluirEvento(ev,btn){
    if(certoApagarEv!==ev.id){ certoApagarEv=ev.id; btn.textContent='Confirmar exclusão?'; setTimeout(()=>{ if(certoApagarEv===ev.id){ certoApagarEv=''; if(btn.isConnected) btn.textContent='Excluir'; } },4000); return; }
    certoApagarEv='';
    await fazer(btn,async()=>{
      await apiFilmes('/admin/evento?id='+encodeURIComponent(ev.id),{method:'DELETE'});
      EV.itens=EV.itens.filter(x=>x.id!==ev.id);
      recado(`${ev.titulo} excluído do acervo.`,true);
      pintarEventos();
    });
  }
  function slotArquivoForm(s){
    const file=EV.formArq[s.tipo], prevUrl=EV.formPrev[s.tipo];
    const arq=el('input',{type:'file',accept:s.accept,hidden:true,'aria-label':s.tit});
    arq.addEventListener('change',()=>{ const fl=arq.files&&arq.files[0]; arq.value=''; if(fl) escolherArqForm(s.tipo,fl); });
    const prev=s.tipo==='logo'||s.tipo==='imagem'
      ?el('div',{className:'ev-slot-prev'+(s.tipo==='imagem'?' foto':'')},prevUrl?el('img',{src:prevUrl,alt:s.tit}):(s.tipo==='logo'?'A logo oficial aparece aqui':'A foto de fundo aparece aqui'))
      :el('div',{className:'ev-slot-prev'},file?`${file.name} (${fmtMB(file.size)})`:(s.tipo==='video'?'Nenhum vídeo MP4 escolhido':'Nenhuma música MP3 escolhida'));
    const b=el('button',{type:'button',className:'p-btn '+(file?'zap':'prim'),textContent:file?`✓ Trocar ${s.tipo}`:s.btn,onclick:()=>arq.click()});
    return el('div',{className:'ev-slot'+(s.destaque?' destaque':'')+(file?' ok':'')},
      el('div',{className:'ev-slot-head'},el('b',{textContent:s.tit}),el('small',{textContent:file?'Pronto para enviar':'Opcional'})),
      el('span',{className:'ev-slot-desc',textContent:s.desc}),
      prev,arq,b);
  }
  function slotArquivoCard(ev,s){
    const arqs=ev.arquivos||{}, tem=!!arqs[s.tipo], k=`${ev.id}:${s.tipo}`, env=EV.enviando.has(k);
    const arq=el('input',{type:'file',accept:s.accept,hidden:true,'aria-label':`${s.tit} de ${ev.titulo}`});
    arq.addEventListener('change',()=>{ const fl=arq.files&&arq.files[0]; arq.value=''; if(fl) subirMidiaEvento(ev,s.tipo,fl); });
    const prev=s.tipo==='logo'||s.tipo==='imagem'
      ?el('div',{className:'ev-slot-prev'+(s.tipo==='imagem'?' foto':'')},tem?el('img',{src:urlMidiaEv(arqs[s.tipo]),alt:`${s.tit} de ${ev.titulo}`}):(s.tipo==='logo'?'Sem logo ainda':'Sem imagem ainda'))
      :el('div',{className:'ev-slot-prev'},tem?(s.tipo==='video'?'✓ Vídeo oficial salvo no acervo':'✓ Música oficial salva no acervo'):(s.tipo==='video'?'Sem vídeo ainda':'Sem música ainda'));
    const b=el('button',{type:'button',className:'p-btn '+(tem?'zap':'prim'),textContent:env?`Enviando ${EV.enviando.get(k)}%`:(tem?`✓ Trocar ${s.tipo}`:s.btn),disabled:env,onclick:()=>arq.click()});
    b.dataset.evup=k;
    return el('div',{className:'ev-slot'+(s.destaque?' destaque':'')+(tem?' ok':'')},
      el('div',{className:'ev-slot-head'},el('b',{textContent:s.tit}),el('small',{textContent:tem?'Salvo no acervo':'Pendente'})),
      prev,arq,b);
  }
  function pintarEventos(){
    const box=$('eventosPainel'); if(!box) return;
    const vs=EV.vozStatus;
    const statusBar=el('div',{className:'ev-status'+(vs&&vs.chave?'':' alerta')},
      el('span',{textContent:!vs?'Verificando ElevenLabs...':vs.chave?(vs.vozRef?'🎙️ ElevenLabs ativo com voz de referência configurada.':'🎙️ ElevenLabs ativo (usando voz animada padrão; opcional definir VOZ_EVENTOS_ID no servidor).'):'⚠️ ElevenLabs não configurado no servidor. Você pode montar e publicar eventos normalmente com música; quando a chave estiver ativa, o botão Gerar voz funciona na hora.'}),
      el('button',{type:'button',className:'p-btn',textContent:EV.carregando?'Atualizando...':'Atualizar',disabled:EV.carregando,onclick:()=>carregarEventos()}));
    const f=EV.form;
    const inp=(rot,k,ph='')=>{ const i=el('input',{value:f[k]||'',placeholder:ph}); i.addEventListener('input',e=>{ f[k]=e.target.value; }); return el('label',{},rot,i); };
    const selVar=el('select',{},...EV_VARS.map(([v,n])=>el('option',{value:v,textContent:n,selected:f.variacao===v})));
    selVar.addEventListener('change',e=>{ f.variacao=e.target.value; f.chamada=EV_CHAMADA[f.variacao]||'VAI COMEÇAR'; pintarEventos(); });
    const selVoz=el('select',{},...EV_VOZES.map(([v,n])=>el('option',{value:v,textContent:n,selected:f.voz===v})));
    selVoz.addEventListener('change',e=>{ f.voz=e.target.value; });
    const txVoz=el('textarea',{value:f.textoVoz||'',placeholder:'Deixe em branco para montar automático: "Quem será?! BBB 26! Venha conhecer..."'}); txVoz.addEventListener('input',e=>{ f.textoVoz=e.target.value; });
    const criarBtn=el('button',{type:'button',className:'p-btn prim',style:'height:46px;padding:0 22px;font-size:15px;font-weight:700',textContent:'+ Salvar evento no acervo',onclick:e=>salvarNovoEvento(e.currentTarget)});
    const formCard=card('Novo evento ou reality','Preencha e suba logo, imagem, vídeo e música oficiais aqui mesmo — salvos com nome automático no acervo','',
      el('div',{className:'ev-form'},
        inp('Nome do programa','titulo','Ex.: BBB 26, A Fazenda, UFC Rio'),
        el('label',{},'Variação',selVar),
        inp('Chamada principal','chamada','Ex.: QUEM SERÁ? / VAI COMEÇAR'),
        inp('Subtítulo','subtitulo','Ex.: Venha conhecer os novos participantes'),
        inp('Data','data','Ex.: HOJE · 19/01'),
        inp('Horário','hora','Ex.: 22:25'),
        inp('Canal / Local','local','Ex.: GLOBO · GLOBOPLAY'),
        inp('Participantes (separados por vírgula)','participantes','Ex.: Ana, Carlos, Bia, Diego'),
        el('label',{},'Voz do locutor (ElevenLabs)',selVoz),
        el('label',{className:'inteiro'},'Texto da locução (opcional — preenchido automático)',txVoz),
        el('div',{className:'inteiro'},
          el('p',{className:'ev-sec-tit',textContent:'Arquivos oficiais do programa (Logo, Imagem, Vídeo e Música)'}),
          el('div',{className:'ev-arquivos'},...EV_SLOTS.map(slotArquivoForm))),
        el('div',{className:'inteiro',style:'display:flex;justify-content:flex-end;margin-top:4px'},criarBtn)));
    const cards=EV.itens.map(ev=>{
      const arqs=ev.arquivos||{}, varNome=(EV_VARS.find(v=>v[0]===ev.variacao)||['','Estreia'])[1], gerando=EV.gerandoVoz.has(ev.id);
      const thumb=el('div',{className:'ev-thumb'},arqs.logo?el('img',{src:urlMidiaEv(arqs.logo),alt:ev.titulo,style:'object-fit:contain;padding:4px'}):arqs.imagem?el('img',{src:urlMidiaEv(arqs.imagem),alt:ev.titulo}):'Sem logo');
      const badges=el('div',{className:'ev-badges'},
        el('span',{className:'c-tag plano',textContent:varNome}),
        el('span',{className:'c-tag '+(ev.concluido?'sim':'meio')},el('i'),ev.concluido?'Concluído':'Em preparo'),
        arqs.logo&&el('span',{className:'c-tag sim',textContent:'Logo OK'}),
        arqs.imagem&&el('span',{className:'c-tag sim',textContent:'Imagem OK'}),
        arqs.video&&el('span',{className:'c-tag sim',textContent:'Vídeo OK'}),
        arqs.musica&&el('span',{className:'c-tag sim',textContent:'Música OK'}),
        arqs.locucao&&el('span',{className:'c-tag sim',textContent:'Voz OK'}));
      const bVoz=el('button',{type:'button',className:'p-btn'+(arqs.locucao?' zap':' prim'),textContent:gerando?'Gerando voz...':arqs.locucao?'🎙️ Regerar voz ElevenLabs':'🎙️ Gerar voz ElevenLabs',disabled:gerando,onclick:e=>gerarVozEvento(ev,e.currentTarget)});
      const bConc=el('button',{type:'button',className:'p-btn'+(ev.concluido?'':' zap'),textContent:ev.concluido?'Reabrir':'Marcar concluído',onclick:e=>alternarConcluidoEv(ev,e.currentTarget)});
      const bDel=el('button',{type:'button',className:'p-btn perigo',textContent:'Excluir',onclick:e=>excluirEvento(ev,e.currentTarget)});
      return el('li',{className:'ev-card'+(ev.concluido?' ok':'')},
        el('div',{className:'ev-topo'},
          el('div',{className:'ev-id'},thumb,el('div',{className:'quem'},
            el('b',{textContent:`${ev.titulo} · ${ev.chamada||varNome}`}),
            el('span',{className:'c-meta',textContent:[ev.data,ev.hora,ev.local].filter(Boolean).join(' · ')||'Sem horário'}),
            ev.participantes&&ev.participantes.length?el('span',{className:'c-meta mais',textContent:'Participantes: '+ev.participantes.join(', ')}):null,
            badges)),
          el('div',{className:'acoes'},bConc,bDel)),
        el('div',{className:'ev-arquivos'},...EV_SLOTS.map(s=>slotArquivoCard(ev,s))),
        el('div',{className:'ev-voz-row'},bVoz),
        arqs.locucao&&el('audio',{className:'ev-audio',controls:true,preload:'none',src:urlMidiaEv(arqs.locucao)}));
    });
    box.replaceChildren(statusBar,EV.erro&&el('p',{className:'tr-aviso erro',textContent:EV.erro}),formCard,
      el('ul',{className:'ev-lista'},...(cards.length?cards:[el('li',{className:'ev-card'},el('p',{textContent:EV.carregando?'Carregando eventos...':'Nenhum evento cadastrado no acervo ainda. Crie o primeiro acima (ex.: BBB 26).'}))])));
  }

  function pintar(){ if(!D) return; const t=D.clientes, rs=sub()?t.filter(c=>c.revendedor):[], cs=sub()?t.filter(c=>!c.revendedor):t, pend=pendentes().length, abas=dono()?[['resumo','Resumo',null],['clientes','Clientes',cs.length],['revendedores','Revendedores',rs.length],['whatsapp','WhatsApp',Z.conversas.reduce((s,c)=>s+(c.unread||0),0)||null],['trailers','Lançamentos',pend||null],['eventos','Eventos',EV.itens.length||null]]:[['clientes','Clientes',cs.length],['extrato','Extrato',null]]; if(!abas.some(a=>a[0]===aba)) aba='clientes';
    $('tClientes').textContent=dono()?'Painel Administrativo':'Painel de Revenda';
    $('saldo').hidden=dono(); $('saldo').replaceChildren(el('b',{textContent:D.eu.creditos_por_plano?resumoSaldos(D.eu):D.eu.creditos}),D.eu.creditos_por_plano?'':(D.eu.creditos===1?' crédito':' créditos'));
    $('abas').replaceChildren(...abas.map(([k,n,q])=>{ const b=el('button',{type:'button',role:'tab'},n,q!=null&&el('em',{textContent:q})); b.setAttribute('aria-selected',k===aba); b.addEventListener('click',()=>{ aba=k; filtro=''; aberto=''; recado(''); if(k==='whatsapp'){ iniciarTimerZap(); carregarZap(); } else { pararTimerZap(); } if(k==='trailers'){ carregarAcervoTrailers(false); } if(k==='eventos'){ carregarEventos(); } pintar(); }); return b; }));
    { const a=$('abas'), b=a.querySelector('[aria-selected=true]'); if(b&&(b.offsetLeft<a.scrollLeft||b.offsetLeft+b.offsetWidth>a.scrollLeft+a.clientWidth)) a.scrollLeft=b.offsetLeft-a.clientWidth/2+b.offsetWidth/2; }
    const ul=$('listaClientes'), ext=aba==='extrato', res=aba==='resumo', zap=aba==='whatsapp', tr=aba==='trailers', evAba=aba==='eventos';
    $('resumo').hidden=!res; $('zapPainel').hidden=!zap; if($('trailersPainel')) $('trailersPainel').hidden=!tr; if($('eventosPainel')) $('eventosPainel').hidden=!evAba; $('pTools').hidden=res||ext||zap||tr||evAba; $('meuExtrato').hidden=!ext; ul.hidden=res||ext||zap||tr||evAba;
    pintarAlertaLancamentos();
    if(res){ $('vazioClientes').hidden=true; pintarResumo(); if(!R) buscarResumo(); if(!V) buscarVoz(); return; }
    if(zap){ $('vazioClientes').hidden=true; pintarZap(); return; }
    if(tr){ $('vazioClientes').hidden=true; pintarTrailers(); return; }
    if(evAba){ $('vazioClientes').hidden=true; pintarEventos(); return; }
    if(ext){ extrato('',$('meuExtrato')); $('vazioClientes').hidden=true; return; }

    const base=aba==='revendedores'?rs:cs;
    const chips=[['','Todos',base.length],['plano','Com plano',base.filter(FILTROS.plano[1]).length],['teste','Em teste',base.filter(FILTROS.teste[1]).length],['vencidos','Vencidos',base.filter(FILTROS.vencidos[1]).length],['bloqueados','Bloqueados',base.filter(FILTROS.bloqueados[1]).length],...(filtro==='gratis'?[['gratis','Vídeo grátis usado',base.filter(FILTROS.gratis[1]).length]]:[])];
    $('filtrosRapidos').replaceChildren(...chips.map(([k,n,q])=>{ const b=el('button',{type:'button',className:'f-chip','aria-pressed':String(filtro===k)},n,el('em',{textContent:q})); b.addEventListener('click',()=>{ filtro=k; aberto=''; pintar(); }); return b; }));

    const q=busca.toLowerCase(), l=base.filter(c=>!filtro||FILTROS[filtro][1](c)).filter(c=>!q||[c.nome,c.email,c.fone,c.de].some(x=>(x||'').toLowerCase().includes(q)));
    ul.replaceChildren(...l.map(linha));
    $('vazioClientes').hidden=!!l.length;
    $('vazioClientes').textContent=q?'Ninguém encontrado com esse nome, e-mail ou telefone.':filtro?'Nenhum cadastro nesta situação.':aba==='revendedores'?'Nenhum revendedor ainda. Clique em "+ Novo cliente" e marque Revendedor.':'Nenhum cliente ainda. Clique em "+ Novo cliente" acima para começar.'; }

  $('buscar').addEventListener('input',e=>{ busca=e.target.value.trim(); pintar(); });
  async function listar(){ try{ D=await A.clientes('listar'); }catch(e){ if(e.tipo==='sessao') return location.reload(); recado(dizer(e)); return; } if(primeira){ primeira=false; if(dono()){ aba='resumo'; carregarAcervoTrailers(true); } } if(dono()&&R) buscarResumo(mes.slice(0,7)); pintar(); montarCadastro(); }
  return { mostrar(v){ abriu(v); if(v){ $('tClientes').focus({preventScroll:true}); aberto=''; filtro=''; if(dono()) aba='resumo'; R=V=null; listar(); } else { pararTimerZap(); abrirCad(false); $('novoLink').hidden=true; $('linkConvite').value=''; recado(''); } } }; };
