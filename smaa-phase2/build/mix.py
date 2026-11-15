import numpy as np, subprocess, json
ROOT='/home/user/dashpord-am/smaa-phase2'; SR=48000
def load(f):
    raw=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.float32).reshape(-1,2).copy()
TL=json.load(open('timeline.json')); P=json.load(open('plan_export.json'))
N=int(TL['total']*SR)+SR
voice=np.zeros((N,2),np.float32)
for s in TL['scenes']:
    a=load(f"{ROOT}/audio/narration/scene_{s['n']:02d}.mp3"); i=int(s['vs']*SR); voice[i:i+len(a)]+=a[:N-i]
# voice level: target RMS (active parts) -19 dBFS
act=np.abs(voice).max(1)>0.01
rms=np.sqrt((voice[act]**2).mean()); voice*=10**(-19/20)/rms
# music
m=load(f"{ROOT}/audio/music/smaa_bg_music_300s.mp3")[:N]
if len(m)<N: m=np.concatenate([m,np.zeros((N-len(m),2),np.float32)])
mr=np.sqrt((m[SR*5:SR*200]**2).mean()); m*=10**(-27/20)/mr
# ducking envelope from voice activity
env=np.abs(voice).mean(1); win=int(.25*SR)
sm=np.convolve(env,np.ones(win)/win,'same'); active=(sm>0.004).astype(np.float32)
att=int(.15*SR); rel=int(.6*SR); g=np.zeros(N,np.float32); cur=0.
# smooth with asymmetric one-pole (vectorized via loop on decimated grid)
dec=480; a_=active[::dec]; out=np.zeros_like(a_); c=0.
for k,v in enumerate(a_):
    c=c+(v-c)*(0.35 if v>c else 0.08); out[k]=c
duck=np.repeat(out,dec)[:N]; duck=np.pad(duck,(0,N-len(duck)),'edge')
mg=10**((-9*duck)/20)  # -9 dB under voice
m*=mg[:,None]
T=TL['total']; fi=int(1.5*SR); fo=int(3.5*SR); e=int(T*SR)
m[:fi]*=np.linspace(0,1,fi)[:,None]; m[e-fo:e]*=np.linspace(1,0,fo)[:,None]; m[e:]=0
# sfx
sfx={}
for n in ['tap','whoosh','typing','success_chime','notification','page_turn','book_slide']:
    a=load(f"{ROOT}/audio/sfx/{n}.mp3"); amp=np.abs(a).max(1)
    idx=np.where(amp>0.02*amp.max())[0]; a=a[max(0,idx[0]-200):idx[-1]+2000] if len(idx) else a
    a=a/np.abs(a).max()*10**(-6/20); sfx[n]=a
BASE={'tap':-17,'whoosh':-20,'typing':-21,'success_chime':-18,'notification':-17,'page_turn':-16,'book_slide':-15}
fx=np.zeros((N,2),np.float32)
for ev in P['sfx']:
    a=sfx[ev['name']]
    if ev['name']=='typing' and ev.get('len'):
        L=int(ev['len']*SR); a=np.tile(a,(L//len(a)+1,1))[:L].copy(); fl=int(.08*SR); a[-fl:]*=np.linspace(1,0,fl)[:,None]
    i=int(ev['t']*SR)
    if i>=N: continue
    seg=a[:N-i]*(10**(BASE[ev['name']]/20))*ev.get('g',1)
    fx[i:i+len(seg)]+=seg
mix=voice+m+fx
pk=np.abs(mix).max(); print('peak',pk)
# soft limiter
lim=0.89; over=np.abs(mix)>lim
mix=np.where(over,np.sign(mix)*(lim+(1-lim)*np.tanh((np.abs(mix)-lim)/(1-lim))),mix)
mix=mix[:int((T+0.05)*SR)]
def save(x,f):
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-',f],input=np.clip(x,-1,1).astype(np.float32).tobytes())
save(mix,f'{ROOT}/audio/final_mix.wav')
save(voice[:len(mix)],f'{ROOT}/audio/narration_full_timeline.wav')
save(m[:len(mix)],f'{ROOT}/audio/music_ducked.wav')
save(fx[:len(mix)],f'{ROOT}/audio/sfx_track.wav')
print('done', len(mix)/SR)
