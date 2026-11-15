const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'ar-SA' });
  const page = await ctx.newPage();
  const visited = new Set(); const queue = ['/'];
  const report = [];
  while (queue.length && visited.size < 40) {
    const p = queue.shift(); if (visited.has(p)) continue; visited.add(p);
    try {
      await page.goto('https://smaa.site' + p, { waitUntil: 'load', timeout: 45000 });
    } catch (e) { report.push({ p, err: e.message }); continue; }
    await page.waitForTimeout(3500);
    const name = (p === '/' ? 'home' : p.replace(/\//g, '_').replace(/^_/, '')).slice(0, 60);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
    const info = await page.evaluate(() => ({
      url: location.href, title: document.title,
      links: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')),
      buttons: [...document.querySelectorAll('button')].map(b => (b.innerText || b.getAttribute('aria-label') || '').trim()).filter(Boolean),
      inputs: [...document.querySelectorAll('input,select,textarea')].map(i => ({ tag: i.tagName, type: i.type, name: i.name, ph: i.placeholder, aria: i.getAttribute('aria-label') })),
      text: document.body.innerText.slice(0, 4000),
    }));
    report.push({ p, ...info });
    for (const l of info.links) if (l && l.startsWith('/') && !l.startsWith('//') && !visited.has(l)) queue.push(l.split('#')[0]);
  }
  fs.writeFileSync(`${OUT}/crawl.json`, JSON.stringify(report, null, 2));
  await browser.close();
})();
