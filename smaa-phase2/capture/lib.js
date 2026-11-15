const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = __dirname + '/shots'; fs.mkdirSync(OUT, { recursive: true });
let browser;
async function open(acct) {
  browser = browser || await chromium.launch();
  const st = `${__dirname}/state_${acct}.json`;
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'ar-SA', timezoneId: 'Asia/Riyadh', ...(fs.existsSync(st) ? { storageState: st } : {}) });
  const p = await ctx.newPage();
  p.save = () => ctx.storageState({ path: st });
  p.dump = async (n, opt = {}) => {
    await p.waitForTimeout(opt.wait ?? 1500);
    await p.screenshot({ path: `${OUT}/${n}.png` });
    if (opt.full !== false) await p.screenshot({ path: `${OUT}/${n}_full.png`, fullPage: true });
    const d = await p.evaluate(() => ({ url: location.href, scrollY, text: document.body.innerText,
      buttons: [...document.querySelectorAll('button,a[href],[role=button]')].map(b => ({ t: (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60), href: b.getAttribute('href'), dis: b.disabled || undefined })).filter(x => x.t || x.href),
      inputs: [...document.querySelectorAll('input,select,textarea')].map(i => ({ type: i.type, ph: i.placeholder, val: i.value, opts: i.tagName === 'SELECT' ? [...i.options].map(o => o.text) : undefined })) }));
    fs.writeFileSync(`${OUT}/${n}.json`, JSON.stringify(d, null, 1));
    return d;
  };
  p.go = async (path, w = 5000) => { await p.goto('https://smaa.site' + path, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(w); };
  return p;
}
async function close() { if (browser) await browser.close(); }
module.exports = { open, close, OUT };
// layered capture: content (fixed hidden, full page), chrome (fixed only, transparent), viewport + target rects
async function layers(p, n, targets = []) {
  const OUTD = module.exports.OUT;
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${OUTD}/${n}.png` });
  const meta = await p.evaluate((targets) => {
    const fx = [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); return (s.position === 'fixed' || s.position === 'sticky') && e.getBoundingClientRect().height > 0; });
    fx.forEach(e => e.setAttribute('data-fx', '1'));
    const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const rects = {};
    for (const t of targets) {
      const els = [...document.querySelectorAll('button,a,label,span,p,h1,h2,h3,input,textarea,select,div,img')].filter(vis);
      let el = els.find(e => (e.placeholder || '') === t) || els.find(e => (e.getAttribute('aria-label') || '') === t) || els.find(e => ['BUTTON','A'].includes(e.tagName) && e.innerText.trim() === t) || els.find(e => e.innerText && e.innerText.trim() === t) || els.find(e => ['BUTTON','A'].includes(e.tagName) && e.innerText.includes(t));
      if (el) { const r = el.getBoundingClientRect(); rects[t] = { x: r.x, y: r.y + scrollY, w: r.width, h: r.height, fixed: !!el.closest('[data-fx]') }; }
    }
    return { scrollY, vw: innerWidth, vh: innerHeight, docH: document.documentElement.scrollHeight, rects, fixed: fx.map(e => { const r = e.getBoundingClientRect(); return { tag: e.tagName, cls: (e.className + '').slice(0, 60), x: r.x, y: r.y, w: r.width, h: r.height }; }) };
  }, targets);
  // content
  await p.addStyleTag({ content: '[data-fx]{visibility:hidden !important}', }).then(h => h.evaluate(e => e.id = 'hidefx'));
  const y = meta.scrollY;
  await p.screenshot({ path: `${OUTD}/${n}_content.png`, fullPage: true });
  await p.evaluate(() => document.getElementById('hidefx').remove());
  await p.evaluate(y => window.scrollTo(0, y), y);
  // chrome
  await p.addStyleTag({ content: 'html,body{background:transparent !important} body *{visibility:hidden !important} [data-fx],[data-fx] *{visibility:visible !important}' }).then(h => h.evaluate(e => e.id = 'onlyfx'));
  await p.screenshot({ path: `${OUTD}/${n}_chrome.png`, omitBackground: true });
  await p.evaluate(() => { document.getElementById('onlyfx').remove(); document.querySelectorAll('[data-fx]').forEach(e => e.removeAttribute('data-fx')); });
  require('fs').writeFileSync(`${OUTD}/${n}.meta.json`, JSON.stringify(meta, null, 1));
  return meta;
}
module.exports.layers = layers;
