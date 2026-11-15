const { chromium } = require('playwright');
const F = '/home/user/dashpord-am/smaa-phase2/fonts/plex/files/ibm-plex-sans-arabic-arabic-';
const css = `@font-face{font-family:P;font-weight:700;src:url(file://${F}700-normal.woff2)}@font-face{font-family:P;font-weight:400;src:url(file://${F}400-normal.woff2)}`;
const cover = (title, author, c1, c2, motif) => `<html><head><style>${css}
body{margin:0;width:900px;height:1200px;background:#e9e4dc;display:flex;align-items:center;justify-content:center;font-family:P}
.b{width:600px;height:880px;border-radius:6px 14px 14px 6px;background:linear-gradient(160deg,${c1},${c2});box-shadow:30px 40px 60px rgba(0,0,0,.35), inset 14px 0 0 rgba(0,0,0,.12);position:relative;color:#fff;direction:rtl;text-align:center;overflow:hidden}
.t{position:absolute;top:150px;width:100%;font-size:84px;font-weight:700;line-height:1.25}
.a{position:absolute;bottom:90px;width:100%;font-size:34px;opacity:.85}
.m{position:absolute;top:430px;left:50%;transform:translateX(-50%);font-size:150px;opacity:.9}
.l{position:absolute;top:400px;left:120px;right:120px;height:2px;background:rgba(255,255,255,.5)}</style></head>
<body><div class="b"><div class="t">${title}</div><div class="l"></div><div class="m">${motif}</div><div class="a">${author}</div></div></body></html>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 1200 } });
  for (const [f, ...a] of [['cover_A.jpg','ضوء بين الصفحات','مؤلف تجريبي','#2b3a67','#0f1a3a','☾'],['cover_B.jpg','رسائل من الشمال','مؤلفة تجريبية','#b4553a','#6e2a1c','✦']]) {
    await p.setContent(cover(...a)); await p.waitForTimeout(500); await p.screenshot({ path: `/home/user/dashpord-am/smaa-phase2/capture/${f}`, type: 'jpeg', quality: 90 }); }
  await b.close(); })();
