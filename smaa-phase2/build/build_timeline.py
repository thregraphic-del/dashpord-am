import json, subprocess, re, glob, os
ROOT='/home/user/dashpord-am/smaa-phase2'
LEAD, GAP, TAIL = 2.2, 1.0, 4.0
TITLES={1:'تبادل الكتب',2:'إنشاء حساب',3:'تسجيل الدخول',4:'جولة في الواجهة',5:'البحث والفلاتر',6:'تفاصيل الكتاب',7:'طلب الكتاب',8:'إضافة كتاب',9:'كتبي',10:'الطلبات',11:'تحديد الموعد',12:'المحادثة',13:'التبادل',14:'التسليم والإرجاع والتقييم',15:'الملف الشخصي والإشعارات',16:'اقرأ. شارك. استمتع.'}
def dur(f): return float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
scenes=[]; t=LEAD
for n in range(1,17):
    d=dur(f'{ROOT}/audio/narration/scene_{n:02d}.mp3')
    words=json.load(open(f'{ROOT}/audio/words/words_{n:02d}.json'))['words']
    words=[{'t':w['text'],'s':round(t+w['start'],3),'e':round(t+min(w['end'],d),3)} for w in words if w.get('type','word')=='word']
    scenes.append({'n':n,'title':TITLES[n],'vs':round(t,3),'dur':round(d,3),'ve':round(t+d,3),'words':words})
    t+=d+GAP
total=round(scenes[-1]['ve']+TAIL,3)
for i,s in enumerate(scenes):
    s['start']= 0 if i==0 else round(s['vs']-0.5,3)
    s['end']= total if i==15 else round(scenes[i+1]['vs']-0.5,3)
# subtitles
def disp(w):
    return w.replace('سَما دوت سايت','smaa.site')
subs=[]
for s in scenes:
    ws=s['words']; i=0
    # merge "سَما دوت سايت" tokens
    toks=[]
    j=0
    while j<len(ws):
        if ws[j]['t']=='سَما' and j+2<len(ws) and ws[j+1]['t']=='دوت':
            toks.append({'t':'smaa.site'+re.sub(r'^سايت','',ws[j+2]['t']),'s':ws[j]['s'],'e':ws[j+2]['e']}); j+=3
        else:
            toks.append(dict(ws[j])); j+=1
    # emphasis
    emph=False
    for k,w in enumerate(toks):
        w['em']=emph
        if re.search(r'(اضغط|ويضغط|واضغط|من|في):$',w['t']) and k+1<len(toks): emph=True; continue
        if emph and re.search(r'[،.؟!…]$',w['t']): w['em']=True; emph=False
    for w in toks:
        w['t']=w['t'].replace('سَما','سما')
        if w['t'].endswith(':') and k is not None: pass
    for w in toks:
        if re.search(r'(اضغط|ويضغط|واضغط|من|في):$',w['t']): w['t']=w['t'][:-1]
    chunk=[]
    def flush():
        if chunk: subs.append({'scene':s['n'],'s':chunk[0]['s'],'e':chunk[-1]['e'],'words':[{'t':c['t'],'em':c['em']} for c in chunk]}); chunk.clear()
    for k,w in enumerate(toks):
        chunk.append(w)
        n=len(chunk); end=re.search(r'[.؟!]$|…$',w['t']); comma=re.search(r'[،]$',w['t'])
        nxt_end = k+1<len(toks) and re.search(r'[.؟!…]$',toks[k+1]['t'])
        weak = w['t'] in ('في','من','مع','على','أو') or w['t'].endswith(':')
        if end or (n>=7 and not nxt_end and not weak) or n>=9 or (comma and n>=4): flush()
    flush()
# merge tiny chunks (1 word) into previous if same scene
out=[]
for c in subs:
    if out and len(c['words'])==1 and out[-1]['scene']==c['scene'] and len(out[-1]['words'])<=6 and c['s']-out[-1]['e']<0.6:
        out[-1]['words']+=c['words']; out[-1]['e']=c['e']
    else: out.append(c)
for c in out:
    c['hold_e']=c['e']
for a,b in zip(out,out[1:]):
    a['hold_e']=round(min(b['s']-0.05, a['e']+0.6),3)
json.dump({'total':total,'fps':30,'scenes':scenes,'subs':out},open(f'{ROOT}/build/timeline.json','w'),ensure_ascii=False,indent=1)
# SRT
def ts(x):
    ms=int(round(x*1000)); h=ms//3600000; m=ms//60000%60; s_=ms//1000%60; return f'{h:02d}:{m:02d}:{s_:02d},{ms%1000:03d}'
lines=[]
for i,c in enumerate(out,1):
    txt=' '.join(w['t'].rstrip(':') if w['em'] or True else w['t'] for w in c['words'])
    # mark emphasized button names with «»
    parts=[];buf=[]
    for w in c['words']:
        t=w['t']
        if w['em']: buf.append(t)
        else:
            if buf: parts.append('«'+' '.join(buf).rstrip('،.')+'»'+(buf[-1][-1] if buf[-1][-1] in '،.' else '')); buf=[]
            parts.append(t)
    if buf: parts.append('«'+' '.join(buf).rstrip('،.')+'»'+(buf[-1][-1] if buf[-1][-1] in '،.' else ''))
    txt=' '.join(parts)
    lines.append(f'{i}\n{ts(c["s"])} --> {ts(c["hold_e"])}\n‫{txt}‬\n')
open(f'{ROOT}/build/smaa_tutorial_ar.srt','w').write('\n'.join(lines))
print('total',total,'subs',len(out))
for s in scenes: print(s['n'],s['start'],s['vs'],s['ve'],s['end'])
