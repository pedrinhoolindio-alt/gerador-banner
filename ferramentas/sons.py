# Trilha da Chegada, feita só com contas (nenhuma gravação, nenhuma música). Uma trilha para cada combinação de cortes e taça.
# Uso: python3 ferramentas/sons.py pasta_de_saida [--grito arquivo] [--voz arquivo --fala tempos]  (precisa de numpy e ffmpeg).
# --grito: gravação ou som com licença que explode junto com o VS; o vídeo ganha 2 s de quadro final e as trilhas saem com "g" no nome (ligue GRITO em config.js).
# --luta LC (logo e categoria, 0 ou 1): os tempos das lutas, os mesmos de ringue() em chegada.js. --voz-em e --grito-em: em que segundo do vídeo cada um começa.
# --voz: narração numa faixa separada; os outros sons abaixam enquanto ela fala. Com --fala '{"casa":..}' os cortes seguem a voz, como narrado() em chegada.js. Os tempos são os mesmos de tempos() em chegada.js.
# --tempos: arquivo com os tempos de Chegada.porVoz (fala livre e longa), já em segundos do vídeo.
import sys, os, json, subprocess, wave, numpy as np
SR=48000; ABRE=.90; opcao=lambda n,k=1: sys.argv[sys.argv.index(n)+k] if n in sys.argv else None; GRITO=opcao('--grito'); VOZ=opcao('--voz'); FALA=json.loads(opcao('--fala') or 'null'); VOZ_EM=ABRE-FALA['casa'] if FALA else 0; LUTA=opcao('--luta'); VOZ_EM=float(opcao('--voz-em') or VOZ_EM); GRITO_EM=float(opcao('--grito-em') or 0); SEGURA=2.0 if GRITO else 0; DUR=ABRE+FALA['fim']-FALA['casa']-.02+3.34+1.6 if FALA else 6.0+ABRE+SEGURA; N=int(round(SR*DUR)); saida=sys.argv[1]; os.makedirs(saida,exist_ok=True); VOO=.26; CORTES=[.21,.23,.17]
TEMPOS=json.load(open(opcao('--tempos'))) if opcao('--tempos') else None
if TEMPOS: DUR=TEMPOS['total']; N=int(round(SR*DUR))
def ringue(logo,cat):
    D=3.36; data=D+(1.66 if cat else .60); hora=data+.46; comp=hora+.62; assina=comp+1.12; corte=assina+1.26 if logo else comp+1.0
    T=dict((k,v+ABRE) for k,v in dict(iE=0,E=2.80,iD=1.02,D=D,taca=corte,corte=corte,vs=corte+.12,pE=corte+.24,pD=corte+.34,data=data,hora=hora,comp=comp,**({'assina':assina} if logo else {}),**({'titulo':D+.56} if cat else {})).items())
    T['cenas']=[(a+ABRE,s,l) for a,s,l in ((0,1.02,-1),(1.02,1.02,1),(2.04,.21,-1),(2.25,.18,-1),(2.43,.19,-1),(2.62,.21,1),(2.83,.18,1),(3.01,.19,1))]; return T
def narrado(f):
    z=lambda k:f[k]-f['casa']; E=z('jogCasa')+.56; D=z('jogFora')+.74; hora=z('hora') if 'hora' in f else z('data')+.75; corte=z('fim')-.02
    T=dict((k,v+ABRE) for k,v in dict(iE=0,E=E,iD=z('jogFora')-.03,D=D,taca=z('data')-.20,corte=corte,vs=corte+.12,pE=corte+.24,pD=corte+.34,data=z('data')+.03,hora=hora,comp=z('comp'),**({'assina':z('assina')-.04} if 'assina' in f else {})).items())
    T['cenas']=[(a+ABRE,s,l) for a,s,l in ((0,z('fora'),-1),(z('fora'),z('jogCasa')-.03-z('fora'),1),(z('jogCasa')-.03,.21,-1),(z('jogCasa')+.18,.21,-1),(z('jogCasa')+.39,.17,-1),(z('jogFora')-.03,.21,1),(z('jogFora')+.18,.22,1),(z('jogFora')+.40,.17,1),(z('jogFora')+.57,.17,1))]; return T
def tempos(e,d,tc):
    if LUTA: return ringue(*map(int,LUTA))
    if TEMPOS: return {**TEMPOS,'cenas':[tuple(c) for c in TEMPOS['cenas']]}
    if FALA: return narrado(FALA)
    s=sum(CORTES); E=s if e else .10; D=E+VOO+.26+(s if d else 0); corte=D+VOO+(.66 if tc else .34)
    return dict((k,v+ABRE) for k,v in dict(iE=0,E=E,iD=E+VOO+.26,D=D,taca=D+VOO+.14,corte=corte,vs=corte+.12,pE=corte+.24,pD=corte+.34,data=corte+.54,comp=corte+.60).items())
if LUTA: DUR=ringue(*map(int,LUTA))['corte']+3.0; N=int(round(SR*DUR))
rng=np.random.default_rng(26)
def filtro(x,f0,f1,ordem=2):  # passa-faixa suave, por FFT
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR)+1e-9; X*=1/np.sqrt(1+(f0/f)**(2*ordem))/np.sqrt(1+(f/f1)**(2*ordem)); return np.fft.irfft(X,len(x))
def ruido(n): return rng.standard_normal(n)
def tempo(s): return np.arange(int(s*SR))/SR
def norm(x): return x/(np.abs(x).max()+1e-9)
def por(mix,x,t0,g=1.0,pan=0.0):  # x mono ou estéreo; pan -1 a 1, número ou curva
    i=int(round(t0*SR)); 
    if x.ndim==1:
        p=(np.asarray(pan)*np.ones(len(x))+1)*np.pi/4; x=np.stack([x*np.cos(p),x*np.sin(p)])*1.18
    a=max(0,-i); n=min(x.shape[1]-a,N-max(0,i))
    if n>0: mix[:,max(0,i):max(0,i)+n]+=g*x[:,a:a+n]
def sala(x,seg=1.6,claro=5200,semente=1):  # eco de estádio
    r=np.random.default_rng(semente); n=int(seg*SR); t=np.arange(n)/SR; L=[]
    for c in range(2):
        h=filtro(r.standard_normal(n),180,claro,1)*np.exp(-t*4.2/seg); h[:int(.018*SR)]*=.2; m=len(x)+n; f=1<<int(np.ceil(np.log2(m))); L.append(np.fft.irfft(np.fft.rfft(x,f)*np.fft.rfft(h,f),f)[:m]/np.sqrt((h**2).sum()))
    return np.stack(L)
# ---- torcida: centenas de vozes soltas em "ô", "ê" e "á", com altura e tempo diferentes, mais o rumor do estádio
VOG=[[(430,90,1),(830,110,.55),(2500,200,.10)],[(560,100,1),(1750,160,.42),(2550,220,.16)],[(740,120,1),(1220,140,.7),(2600,240,.16)]]
def voz(seg,f0,v):
    t=tempo(seg); vib=1+.012*np.sin(2*np.pi*(4.5+rng.random()*2)*t+rng.random()*6); curva=1+.10*np.sin(np.pi*np.minimum(1,t/seg))-.06*(t/seg); fase=2*np.pi*np.cumsum(f0*vib*curva)/SR; x=np.zeros(len(t))
    for h in range(1,int(3400/f0)):
        f=h*f0; g=sum(a/(1+((f-c)/b)**2) for c,b,a in VOG[v])/h**.35
        if g>.004: x+=g*np.sin(h*fase+rng.random()*6)
    x+=.35*filtro(ruido(len(t)),500,2600)*np.abs(x).mean(); sobe=min(.25,seg*.3); return x*np.clip(t/sobe,0,1)*np.clip((seg-t)/(seg*.45),0,1)
def torcida():
    tot=N+SR; b=np.zeros((2,tot))
    for k in range(420):
        seg=.6+rng.random()*1.5; x=voz(seg,(95+rng.random()*110) if rng.random()<.72 else (190+rng.random()*130),rng.integers(3)); i=int(rng.random()*(tot-len(x))); p=rng.random()*np.pi/2; g=.25+rng.random()**2; b[0,i:i+len(x)]+=g*np.cos(p)*x; b[1,i:i+len(x)]+=g*np.sin(p)*x
    out=np.zeros((2,N))
    for c in range(2):
        e=sala(b[c],2.2,3600,5+c); out+=(.45*np.stack([b[c]*(c==0),b[c]*(c==1)])[:,:N]+.95*e[:,:N]*np.array([[1.0 if c==0 else .5],[1.0 if c==1 else .5]]))
    out/=np.sqrt((out**2).mean())
    for c in range(2): r=filtro(ruido(N),110,900,1); r/=np.sqrt((r**2).mean()); out[c]+=.55*r
    return out/np.sqrt((out**2).mean())
# ---- efeitos
def vush(seg,f_de,f_ate,pico=.62,larg=.55):  # ar passando rápido
    n=int(seg*SR); t=np.arange(n)/n; x=ruido(n); y=np.zeros(n); passos=24; b=n//passos
    for k in range(passos+1):  # faixas que andam, somadas com janelas sobrepostas
        c=k/passos; f=f_de*(f_ate/f_de)**c; w=np.clip(1-np.abs(t*passos-k),0,1); y+=filtro(x,f*(1-larg),f*(1+larg),2)*w
    env=np.where(t<pico,(t/pico)**2.4,np.exp(-(t-pico)*7.5)); return norm(y*env)
def grave(seg,f0,f1,queda=7): t=tempo(seg); f=f1+(f0-f1)*np.exp(-t*16); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*queda)*np.clip(t/.002,0,1)
def pancada(seg=1.4,forca=1.0):
    t=tempo(seg); x=grave(seg,150,42,4.6); x=np.tanh(2.0*x)*.9; est=filtro(ruido(len(t)),90,2400)*np.exp(-t*24); cl=filtro(ruido(len(t)),1800,9000)*np.exp(-t*90); return norm(x+.5*norm(est)+.30*norm(cl))*forca
def metal(seg,fs,queda): t=tempo(seg); return norm(sum(a*np.sin(2*np.pi*f*t+i)*np.exp(-t*queda*(1+i*.22)) for i,(f,a) in enumerate(fs)))*np.clip(t/.003,0,1)
def estalo():  # descarga elétrica: estouro seco, crepitar e zumbido que some
    seg=1.05; t=tempo(seg); n=len(t); x=filtro(ruido(n),900,12000,1)*np.exp(-t*34)*1.5; cre=np.zeros(n)
    for _ in range(95):
        i=int(rng.random()**2.0*(n-900)); m=int(60+rng.random()*700); cre[i:i+m]+=(ruido(m)*np.exp(-np.arange(m)/(m*.18)))*(.2+rng.random())*np.exp(-i/SR*3.4)
    zum=sum(np.sign(np.sin(2*np.pi*f*t))/k for k,f in enumerate((100,200,302),1)); zum=filtro(zum*(.6+.4*np.sign(np.sin(2*np.pi*31*t))),300,5200,1)*np.exp(-t*5.5); return norm(norm(x)+.62*norm(filtro(cre,1400,11000,1))+.24*norm(zum))
def corte_de_camera(): t=tempo(.16); return norm(filtro(ruido(len(t)),700,5200)*np.exp(-t*46)+.55*grave(.16,190,85,26))
def brilho(): return metal(2.2,[(1318.5,.7),(1975.5,.5),(2637,.6),(3322,.35),(3951,.3),(5274,.2),(6645,.10)],2.6)
def subida(seg): n=int(seg*SR); t=np.arange(n)/n; return norm(vush(seg,350,5200,.96,.4)*t**1.4)
T_=torcida(); SECOS={}
def seco(k,f):
    if k not in SECOS: SECOS[k]=f()
    return SECOS[k]
def trilha(e,d,tc):
    T=tempos(e,d,tc); fx=np.zeros((2,N)); eco=np.zeros(N); m=np.arange(N)/SR; pousaE=T['E']+VOO-.085; pousaD=T['D']+VOO-.085
    def som(nome,f,t0,g,pan=0.0,molha=.25):
        x=seco(nome,f); por(fx,x,t0,g,pan); i=max(0,int(t0*SR)); n=min(len(x),N-i); eco[i:i+n]+=g*molha*x[:n]
    # abertura: grave que sobe, um brilho leve da taça ou da logo e o ar que puxa para o primeiro corte
    n0=int(ABRE*SR); u0=np.arange(n0)/n0; g0=np.sin(2*np.pi*np.cumsum(41+46*u0**2)/SR)*(.30+.70*u0**1.6)+.35*np.sin(2*np.pi*np.cumsum(82+92*u0**2)/SR)*u0**2; g0*=np.clip(u0/.05,0,1)*np.clip((1-u0)/.03,0,1); por(fx,.62*np.tanh(1.4*g0),0); eco[:n0]+=.12*g0
    som('brilhoA',lambda:metal(1.6,[(1318.5,.5),(1975.5,.45),(2637,.5),(3951,.25),(5274,.12)],3.2),.10,.20,0,.6); sA=seco('subidaA',lambda:subida(.62)); por(fx,sA,ABRE-.62,.46)
    if 'cenas' in T:
        for a,sg,lado in T['cenas']: k=min(2,int(sg/.25)); som('camera',corte_de_camera,a,.55,lado*.3,.25); som(f'ar{sg:.2f}',lambda sg=sg:vush(min(.7,sg)+.10,900,2600,.35),a,.24,-lado*.3,.15)
    else:
        for on,ini,lado in ((e,T['iE'],-1),(d,T['iD'],1)):
            if on:
                a=ini
                for k,s in enumerate(CORTES): som('camera',corte_de_camera,a,.42+.08*k,lado*(.35-.3*k),.25); som('ar%d'%k,lambda s=s:vush(s+.10,900,2600,.35),a,.26,lado*(-.4+.4*k),.15); a+=s
    for P,pouso,lado in ((T['E'],pousaE,-1),(T['D'],pousaD,1)):  # vush de um lado para o outro e o peso da chegada
        v=seco('vush',lambda:vush(.62,320,3400,.60,.6)); ini=pouso-.62*.60; por(fx,v,ini,.80,lado*np.linspace(1,.15,len(v))); i=int(max(0,ini)*SR); a=max(0,int(-ini*SR)); q=v[a:]; q=q[:N-i]; eco[i:i+len(q)]+=.20*q; som('peso',lambda:pancada(.8),pouso,.66,lado*.28,.30)
    if tc: sb=seco('subidaT',lambda:subida(.42)); som('subidaT',lambda:sb,T['taca']-.42,.30,0,.3); som('brilho',brilho,T['taca'],.34,0,.6); som('gongo',lambda:norm(grave(1.3,110,65,3.2)+.4*metal(1.3,[(196,1),(294,.7),(392,.5),(587,.35)],3.4)),T['taca'],.42,0,.4)
    som('subidaC',lambda:subida(.34),T['corte']-.34,.34,0,.2); som('estalo',estalo,T['corte'],1.15,0,.40)
    som('vs',lambda:pancada(1.7),T['vs']+.13,1.0,0,.5); som('vsm',lambda:metal(1.1,[(174.6,1),(261,.6),(415,.5),(523,.35),(830,.25)],6),T['vs']+.13,.22,0,.5)
    for k,(q,l) in enumerate(((T['pE'],-1),(T['pD'],1))): v=seco('placa',lambda:vush(.34,700,4200,.6,.5)); por(fx,v,q,.34,l*np.linspace(1,0,len(v))); som('peso2',lambda:pancada(.35),q+.21,.26,l*.3,.2)
    som('camera',corte_de_camera,T['data']+.05,.22,0,.3); som('camera',corte_de_camera,T['comp']+.10,.24,0,.3)
    if 'hora' in T:
        for a in T.get('estalos') or (T['cenas'][1][0],T['cenas'][5][0]): som('estalo',estalo,a,.62,0,.35); som('peso',lambda:pancada(.8),a,.50,0,.3)
        for a,l in ((T['data'],-.3),(T['hora'],.3)): som('peso',lambda:pancada(.8),a+.12,.62,l,.3); som('camera',corte_de_camera,a+.10,.40,l,.3)
    if 'titulo' in T: som('pesao',lambda:pancada(1.2),T['titulo']+.12,.85,0,.4); som('brilhoA',lambda:0,T['titulo']+.14,.28,0,.6)
    if LUTA: som('peso',lambda:pancada(.8),T['comp']+.12,.70,0,.4)
    if 'assina' in T: som('peso',lambda:pancada(.8),T['assina']+.05,.80,0,.4); som('brilhoA',lambda:0,T['assina']+.10,.30,0,.6)
    fx+=1.0*sala(eco,1.8,6000,3)[:,:N]
    # a torcida cresce em cada chegada e explode no VS
    env=.055+.045*np.clip(m/pousaD,0,1); 
    for q,g,k in ((pousaE,.045,1.6),(pousaD,.055,1.6),(T['taca'] if tc else 9,.08,1.1),(T['vs']+.13,.20,.50)): dt=m-q; env=env+np.where(dt>0,g*(1-np.exp(-np.clip(dt,0,9)*9))*np.exp(-np.clip(dt,0,9)*k),0)
    baixa=np.ones(N)
    for q in (pousaE,pousaD,T['vs']+.13): dt=m-q; baixa*=1-np.where(dt>0,.45*np.exp(-np.clip(dt,0,9)*9),0)  # abre espaço para a pancada
    x=.62*fx+T_*env*baixa*.62; x*=np.clip(m/.03,0,1)*np.clip((DUR-m)/.55,0,1)**1.3
    x=np.tanh(x*.95)/np.tanh(.95); x=x*.74/np.abs(x).max()
    if GRITO: x=com_grito(x,GRITO_EM or round((T['vs']+.13)*30)/30)  # no quadro em que o VS pousa
    if VOZ: v=ler(VOZ); x=sob(x,v,VOZ_EM); por(x,v,VOZ_EM,.62/np.abs(v).max())
    return (limitar(x) if GRITO or VOZ else x),T
# ---- som de fora: o grito de gol e a narração
def ler(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2).T.astype(float)
def nivel(x,s=.02): n=int(s*SR); e=np.convolve((x**2).mean(0),np.ones(n)/n,'same'); return np.sqrt(e+1e-12)
def explosao(x):  # o instante em que o grito abre de vez: a maior subida de força em 30 ms, já perto do máximo
    e=20*np.log10(nivel(x,.02)); d=int(.03*SR); alto=np.percentile(e,97); k=np.arange(d,len(e)-d); sobe=e[k+d//2]-e[k-d//2]; ok=(e[k+d//2]>alto-3); return int(k[ok][np.argmax(sobe[ok])])
def com_grito(x,quando):
    g=ler(GRITO); i=explosao(g); t=(np.arange(g.shape[1])-i)/SR; print('grito: abre em',round(i/SR,3),'s do arquivo; no vídeo, em',round(quando,3))
    env=np.convolve(20*np.log10(nivel(g,.12)),np.ones(4801)/4801,'same'); topo=env[i:i+int(.6*SR)].max()
    sustenta=np.where(t>0,np.clip((topo-2.2*np.clip(t,0,9)-env)*.75,0,9),0)  # o grito fica forte por mais tempo, sem mudar o começo
    antes=np.where(t<0,-11*np.clip(-t/.012,0,1),0); g=g*10**((sustenta+antes)/20)*np.clip((t+.42)/.16,0,1)  # a subida entra baixa, por trás, e abre no quadro do VS
    fim=DUR-quando; g*=np.where(t<fim-1.5,1,np.cos(np.clip((t-(fim-1.5))/1.44,0,1)*np.pi/2)**1.4); g*=10**(-10.0/20)/np.sqrt((g[:,i:i+int(.5*SR)]**2).mean())
    m=np.arange(N)/SR-quando; x=x*np.where(m<.10,1,10**(-15*np.clip((m-.10)/.12,0,1)/20)); por(x,g,quando-i/SR,1.0); return x
def sob(x,v,t0): m=np.arange(N)/SR-t0; f=v.shape[1]/SR; return x*10**(-13*np.clip((m+.18)/.18,0,1)*np.clip((f+.35-m)/.35,0,1)/20)
def limitar(x,teto=.80):  # segura os picos sem estourar, olhando 4 ms à frente
    n=int(.004*SR); p=np.abs(x).max(0); q=np.lib.stride_tricks.sliding_window_view(np.pad(p,(n,n)),2*n+1).max(1); g=np.minimum(1,teto/np.maximum(q,1e-9)); k=np.hanning(2*n+1); g=np.convolve(np.pad(g,(n,n),'edge'),k/k.sum(),'valid'); return np.clip(x*g,-teto,teto)
if __name__=='__main__':
    for e in (0,1):
        for d in (0,1):
            for tc in (0,1):
                if opcao('--so') and opcao('--so')!=f'{e}{d}{tc}': continue
                x,T=trilha(e,d,tc); nome=opcao('--nome') or ('narrado' if FALA else f'chegada-{e}{d}{tc}'+('g' if GRITO else '')); w=wave.open(f'{saida}/{nome}.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x.T,-1,1)*32767).astype('<i2').tobytes()); w.close(); subprocess.run(['ffmpeg','-y','-v','error','-i',f'{saida}/{nome}.wav','-c:a','aac','-b:a','128k','-f','adts',f'{saida}/{nome}.aac'],check=True); print(nome,{k:round(v,2) for k,v in T.items() if k!='cenas'})
