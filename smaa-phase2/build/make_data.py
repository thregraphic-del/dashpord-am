import json
TL=json.load(open('timeline.json')); ST=json.load(open('states.json'))
open('data.js','w').write('window.TL='+json.dumps(TL,ensure_ascii=False)+';\nwindow.ST='+json.dumps(ST,ensure_ascii=False)+';\n')
