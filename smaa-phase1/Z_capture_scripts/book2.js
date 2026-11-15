const { chromium, devices } = require('playwright');
const fs=require('fs'); const OUT=process.argv[2];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], locale:'ar-SA' }); const p = await ctx.newPage();
  await p.goto('https://smaa.site/', { waitUntil: 'load' }); await p.waitForTimeout(9000);
  const card = p.locator('article, li, div').filter({ hasText: 'قوة الفعل' }).filter({ has: p.locator('img') }).last();
  await card.scrollIntoViewIfNeeded(); await p.waitForTimeout(800);
  await card.screenshot({ path: `${OUT}/24_book_card_closeup.png` });
  console.log('card html', (await card.evaluate(e=>e.outerHTML)).slice(0,2500));
  await card.locator('img').first().click({force:true}); await p.waitForTimeout(3500);
  console.log('after img click', p.url());
  await p.screenshot({ path: `${OUT}/25_after_card_tap.png` });
  fs.writeFileSync(`${OUT}/25_after_card_tap.txt`, await p.evaluate(()=>document.body.innerText));
  await b.close(); })();
