import json,glob,os
S='/home/user/dashpord-am/smaa-phase2/capture/shots'
st={}
for f in sorted(glob.glob(S+'/*.png')):
    n=os.path.basename(f)[:-4]
    if n.endswith('_content') or n.endswith('_chrome') or n.endswith('_full'): continue
    m=S+'/'+n+'.meta.json'
    if os.path.exists(m):
        mm=json.load(open(m))
        st[n]={'type':'layer','content':f'{S}/{n}_content.png','chrome':f'{S}/{n}_chrome.png','flat':f,'sy':mm['scrollY'],'docH':mm['docH'],
               'rects':{k:[v['x'],v['y']-(mm['scrollY'] if v['fixed'] else mm['scrollY']),v['w'],v['h']] for k,v in mm['rects'].items()}}
    else:
        st[n]={'type':'flat','flat':f}
json.dump(st,open('states.json','w'),ensure_ascii=False)
print(len(st))
