# Original score: 100 bpm, eight bars of 4.8 s to match the film's scenes.
import numpy as np, wave
R=48000; DUR=38.4; n=int(R*DUR); L=np.zeros(n+R*3); Rr=np.zeros(n+R*3); rng=np.random.default_rng(7)
f=lambda m:440*2**((m-69)/12)
def add(sig,t,g=1,p=0):
    i=int(t*R); L[i:i+len(sig)]+=sig[:len(L)-i]*g*np.cos((p+1)*np.pi/4); Rr[i:i+len(sig)]+=sig[:len(L)-i]*g*np.sin((p+1)*np.pi/4)
def pad(m,d):
    t=np.arange(int(R*(d+.8)))/R; e=np.minimum(1,t/.5)*np.minimum(1,(d+.8-t)/.8); s=0
    for c in (-.06,.05): s=s+sum(np.sin(2*np.pi*f(m+c)*k*t+k)*(.55**k) for k in range(1,5))
    return s*e
def pluck(m,d=1.1):
    t=np.arange(int(R*d))/R; return (np.sin(2*np.pi*f(m)*t)+.35*np.sin(2*np.pi*f(m)*3.01*t)*np.exp(-14*t)+.2*np.sin(2*np.pi*f(m)*2*t))*np.exp(-5*t)*np.minimum(1,t/.004)
def kick():
    t=np.arange(int(R*.35))/R; return np.sin(2*np.pi*(48*t+9*(1-np.exp(-28*t))/2.2))*np.exp(-11*t)
def hat():
    t=np.arange(int(R*.06))/R; x=rng.standard_normal(len(t)); return np.diff(x,prepend=0)*np.exp(-75*t)
def bass(m,d):
    t=np.arange(int(R*d))/R; return (np.sin(2*np.pi*f(m)*t)+.25*np.sin(4*np.pi*f(m)*t))*np.minimum(1,t/.01)*np.minimum(1,(d-t)/.06)*np.exp(-1.2*t)
C=[([57,60,64,71],45),([53,57,60,67],41),([60,64,67,74],48),([55,59,62,69],43)]
pat=[0,2,1,3,2,1,3,2]
for h in range(16):
    c,b=C[h%4]; t0=h*2.4; last=h>=14; c2=[53,57,60,64] if h==14 else [57,60,64,69] if h==15 else c; b=41 if h==14 else 45 if h==15 else b
    for i,m in enumerate(c2): add(pad(m,2.4),t0,.045,(-.6,.6,-.3,.3)[i])
    if h>=1:
        for k in range(8 if h<15 else 4): add(pluck(c2[pat[k]]+12),t0+k*.3,.10 if k%2 else .13,-.4+.8*(k%2))
    if 2<=h<15:
        for k in (0,.9,1.2): add(bass(b-(12 if b>44 else 0),.55),t0+k,.22)
        for k in range(4): add(kick(),t0+k*.6,.34)
        if h>=4:
            for k in range(4): add(hat(),t0+.3+k*.6,.05,.3)
x=np.stack([L,Rr],1)
for d,g in ((.31,.22),(.47,.15),(.73,.09)): k=int(d*R); y=np.zeros_like(x); y[k:]=x[:-k,::-1]*g; x=x+y
x=x[:n]; t=np.arange(n)/R; x*=np.minimum(1,t/.15)[:,None]*np.clip((DUR-t)/1.8,0,1)[:,None]
x=np.tanh(x*1.5/np.abs(x).max()*1.1)*.8
w=wave.open('music.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
