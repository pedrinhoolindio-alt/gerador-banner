# As peças soltas do som, para o próprio aparelho montar a trilha de um vídeo com fala feita na hora (som.js).
# Uso: python3 ferramentas/pecas.py pasta --tempos tempos.json --grito arquivo   (tempos.json: qualquer um de Chegada.porVoz, só para medir)
# Sai: efeitos.mp3 (batidas, ar, brilhos, um atrás do outro), estadio.mp3 (torcida de fundo), fim.mp3 (o corte final com o grito já misturado à torcida) e pecas.json (onde está cada um).
import os, sys; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sons.py')).read().split("if __name__=='__main__':")[0])
P=1/SR; pecas=[]
def peca(nome,seg,f,pre=0.0):  # f põe os sons com por()/molhado; o eco entra junto
    global N; n0=N; N=int((seg+pre)*SR); fx=np.zeros((2,N)); eco=np.zeros(N)
    def som(x,t0,g,pan=0.0,molha=.25):
        x=np.asarray(x); por(fx,x,t0+pre,g,pan); i=max(0,int((t0+pre)*SR)); n=min(len(x),N-i); eco[i:i+n]+=g*molha*x[:n]
    f(som,fx,eco); fx=fx+sala(eco,1.8,6000,3)[:,:N]; k=int(.08*SR); fx[:,-k:]*=np.linspace(1,0,k); N=n0; pecas.append((nome,fx,pre)); return fx
CAM=corte_de_camera(); PESO=pancada(.8); BRA=metal(1.6,[(1318.5,.5),(1975.5,.45),(2637,.5),(3951,.25),(5274,.12)],3.2); VU=vush(.62,320,3400,.60,.6)
def abre(som,fx,eco):
    n0=int(ABRE*SR); u0=np.arange(n0)/n0; g0=np.sin(2*np.pi*np.cumsum(41+46*u0**2)/SR)*(.30+.70*u0**1.6)+.35*np.sin(2*np.pi*np.cumsum(82+92*u0**2)/SR)*u0**2; g0*=np.clip(u0/.05,0,1)*np.clip((1-u0)/.03,0,1); por(fx,.62*np.tanh(1.4*g0),0); eco[:n0]+=.12*g0; som(BRA,.10,.20,0,.6); por(fx,subida(.62),ABRE-.62,.46)
peca('abre',2.4,abre)
peca('camera',.9,lambda s,f,e: s(CAM,0,.55,.3,.25))                       # lado direito; o esquerdo é o mesmo com os canais trocados
for sg in (.30,.45,.60,.80): peca(f'ar{int(sg*100)}',sg+.8,lambda s,f,e: s(vush(min(.7,sg)+.10,900,2600,.35),0,.24,-.3,.15))
def chega(som,fx,eco): por(fx,VU,0,.80,np.linspace(1,.15,len(VU))); eco[:len(VU)]+=.20*VU; som(PESO,.62*.60,.66,.28,.30)
peca('chega',2.4,chega)                                                    # o ar e o peso do jogador que pousa; o peso cai em .372
peca('taca',3.2,lambda s,f,e:(s(subida(.42),-.42,.30,0,.3),s(brilho(),0,.34,0,.6),s(norm(grave(1.3,110,65,3.2)+.4*metal(1.3,[(196,1),(294,.7),(392,.5),(587,.35)],3.4)),0,.42,0,.4)),.42)
peca('bate',1.6,lambda s,f,e:(s(PESO,.02,.62,.3,.3),s(CAM,0,.40,.3,.3)))     # dia e hora
peca('toque',.9,lambda s,f,e: s(CAM,0,.24,0,.3))
peca('raio',2.0,lambda s,f,e:(s(estalo(),0,.62,0,.35),s(PESO,0,.50,0,.3)))
peca('assina',2.4,lambda s,f,e:(s(PESO,.05,.80,0,.4),s(BRA,.10,.30,0,.6)))
peca('titulo',2.4,lambda s,f,e:(s(pancada(1.2),.12,.85,0,.4),s(BRA,.14,.28,0,.6)))
peca('nome',1.6,lambda s,f,e: s(PESO,.12,.70,0,.4))
# o fim: do puxão antes do corte até o último quadro. Já sai no volume final, com o grito misturado
PRE=.45; FIM=4.94
def final(som,fx,eco):
    som(subida(.34),-.34,.34,0,.2); som(estalo(),0,1.15,0,.40); som(pancada(1.7),.25,1.0,0,.5); som(metal(1.1,[(174.6,1),(261,.6),(415,.5),(523,.35),(830,.25)],6),.25,.22,0,.5); v=vush(.34,700,4200,.6,.5)
    for q,l in ((.24,-1),(.34,1)): por(fx,v,PRE+q,.34,l*np.linspace(1,0,len(v))); som(pancada(.35),q+.21,.26,l*.3,.2)
f=peca('fim',FIM,final,PRE); pecas.pop(); m=np.arange(f.shape[1])/SR-PRE; dt=m-.25
env=.10+np.where(dt>0,.20*(1-np.exp(-np.clip(dt,0,9)*9))*np.exp(-np.clip(dt,0,9)*.5),0); baixa=1-np.where(dt>0,.45*np.exp(-np.clip(dt,0,9)*9),0)
x=.62*f+T_[:,:f.shape[1]]*env*baixa*.62*np.clip((m+.03)/.06,0,1); x*=np.clip((FIM-m)/.55,0,1)**1.3; x=np.tanh(x*.95)/np.tanh(.95); C=.74/np.abs(x).max(); x*=C
N=x.shape[1]; DUR=N/SR; x=limitar(com_grito(x,PRE+.08))
def grava(nome,x,taxa):
    k=.89/np.abs(x).max(); w=wave.open(f'{saida}/{nome}.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x.T*k*32767).astype('<i2').tobytes()); w.close(); subprocess.run(['ffmpeg','-y','-v','error','-i',f'{saida}/{nome}.wav','-c:a','libmp3lame','-b:a',taxa,f'{saida}/{nome}.mp3'],check=True); return round(float(1/k),5)
J={'C':round(float(C),5),'efeitos':{},'fim':{'pre':PRE,'g':grava('fim',x,'192k')}}; t=0; tudo=[]
for nome,p,pre in pecas:
    g=np.abs(p).max(); tudo+=[p/g,np.zeros((2,int(.06*SR)))]; J['efeitos'][nome]=[round(t/SR,5),round(p.shape[1]/SR,5),pre,round(float(g),5)]; t+=p.shape[1]+int(.06*SR)
k=grava('efeitos',np.concatenate(tudo,1),'160k')
for v in J['efeitos'].values(): v[3]=round(v[3]*k,5)
E=T_[:,:int(26*SR)]; k=int(.5*SR); u=np.linspace(0,np.pi/2,k); E=np.concatenate([E[:,-k:]*np.cos(u)+E[:,:k]*np.sin(u),E[:,k:-k]],1); J['estadio']={'g':grava('estadio',E,'96k'),'dur':E.shape[1]/SR}  # emenda sem marca: pode repetir
json.dump(J,open(f'{saida}/pecas.json','w'),separators=(',',':')); print(J)
