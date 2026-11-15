const { chromium, devices } = require('playwright');
const fs=require('fs'); const OUT=process.argv[2];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], locale:'ar-SA' }); const p = await ctx.newPage();
  await p.goto('https://smaa.site/', { waitUntil: 'load' }); await p.waitForTimeout(9000);
  const card = p.locator('div.group').filter({ hasText: 'من الذي حرك' }).first();
  await card.scrollIntoViewIfNeeded(); await card.locator('img').nth(1).click({force:true}); await p.waitForTimeout(3000);
  const dlg = p.locator('[role=dialog]').first();
  console.log('dialog count', await dlg.count());
  const info = await p.evaluate(() => { const d=document.querySelector('[role=dialog]')||document.body; return {text:d.innerText, links:[...d.querySelectorAll('a[href]')].map(a=>[a.innerText.trim(),a.getAttribute('href')]), buttons:[...d.querySelectorAll('button')].map(b=>[(b.innerText||b.getAttribute('aria-label')||'').trim(), b.disabled])}; });
  fs.writeFileSync(`${OUT}/26_book_modal.json`, JSON.stringify(info,null,1)); console.log(JSON.stringify(info,null,1));
  await p.screenshot({ path: `${OUT}/26_book_modal_top.png` });
  // scroll inside modal
  await p.evaluate(() => { document.querySelectorAll('*').forEach(e=>{ if(e.scrollHeight>e.clientHeight+50 && getComputedStyle(e).overflowY.match(/auto|scroll/)) e.scrollTop=e.scrollHeight; }); });
  await p.waitForTimeout(1000); await p.screenshot({ path: `${OUT}/27_book_modal_bottom.png` });
  const pub = p.getByText('الملف العام').first();
  if (await pub.count()) { await pub.click(); await p.waitForTimeout(5000); console.log('profile url', p.url());
    await p.screenshot({ path: `${OUT}/28_public_profile.png` }); await p.screenshot({ path: `${OUT}/28_public_profile_full.png`, fullPage:true });
    fs.writeFileSync(`${OUT}/28_public_profile.txt`, p.url()+'\n'+await p.evaluate(()=>document.body.innerText)); }
  await b.close(); })();
