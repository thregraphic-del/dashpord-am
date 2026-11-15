import numpy as np, subprocess, sys
def load(f, sr=16000):
    raw = subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw, np.float32), sr
def f0(x, sr):
    hop=int(sr*0.01); win=int(sr*0.04); out=[]
    for i in range(0, len(x)-win, hop):
        fr=x[i:i+win]*np.hanning(win)
        if np.sqrt((fr**2).mean())<0.02: continue
        ac=np.correlate(fr,fr,'full')[win-1:]; lo=int(sr/400); hi=int(sr/120)
        k=lo+np.argmax(ac[lo:hi]);
        if ac[k]/ac[0]>0.45: out.append(sr/k)
    return np.array(out)
for f in sys.argv[1:]:
    x,sr=load(f); p=f0(x,sr)
    st=12*np.log2(p/np.median(p))
    rms=np.sqrt(np.convolve(x**2,np.ones(800)/800,'same'))
    voiced=(rms>0.02).mean()
    print(f"{f:16s} dur={len(x)/sr:5.2f}s  f0_med={np.median(p):5.0f}Hz  pitch_range(st, 10-90%)={np.percentile(st,90)-np.percentile(st,10):4.1f}  pitch_sd={st.std():4.2f}  voiced={voiced:.2f}  peak={np.abs(x).max():.2f}")
