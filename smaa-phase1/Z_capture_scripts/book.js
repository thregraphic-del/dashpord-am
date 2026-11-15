const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'ar-SA' });
  const page = await ctx.newPage();
  const txt = () => page.evaluate(() => document.body.innerText);
  const dump = async (n) => { await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/${n}.png` }); await page.screenshot({ path: `${OUT}/${n}_full.png`, fullPage: true });
    const d = await page.evaluate(() => ({ url: location.href, links: [...new Set([...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')))], buttons: [...document.querySelectorAll('button')].map(b=>(b.innerText||b.getAttribute('aria-label')||'').trim()) , text: document.body.innerText}));
    fs.writeFileSync(`${OUT}/${n}.json`, JSON.stringify(d, null, 1)); return d; };
  await page.goto('https://smaa.site/', { waitUntil: 'load', timeout: 60000 }); await page.waitForTimeout(9000);
  // scroll to all books grid
  await page.evaluate(() => window.scrollTo(0, 1100)); await dump('20_home_book_grid');
  await page.getByText('قوة الفعل').first().click(); await page.waitForTimeout(4000);
  const d = await dump('21_book_detail');
  console.log('detail url', d.url);
  // try owner link
  const owner = d.links.find(h => h && /^\/(u|user|users)\//.test(h));
  console.log('owner', owner, d.links.filter(h=>h && h.startsWith('/')));
  if (owner) { await page.goto('https://smaa.site'+owner,{waitUntil:'load'}); await page.waitForTimeout(5000); await dump('22_public_profile'); }
  await page.goto(d.url, {waitUntil:'load'}); await page.waitForTimeout(5000);
  for (const t of ['سجّل الدخول للطلب','اطلب','طلب استعارة']) { const el = page.getByText(t).first(); if (await el.count()) { await el.click(); await page.waitForTimeout(3000); await dump('23_after_request_tap'); break; } }
  await browser.close();
})();
