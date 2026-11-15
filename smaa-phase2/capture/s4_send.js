const { open, close, layers, OUT } = require('./lib');
(async () => {
  const p = await open('B'); await p.go('/', 9000);
  const card = p.locator('div.group').filter({ hasText: 'ضوء بين الصفحات' }).first();
  await card.scrollIntoViewIfNeeded();
  await card.locator('img').nth(1).click({ force: true }); await p.waitForTimeout(2500);
  await p.evaluate(() => { document.querySelectorAll('[role=dialog] *').forEach(e=>{ if(e.scrollHeight>e.clientHeight+50) e.scrollTop=e.scrollHeight; }); });
  await p.waitForTimeout(800);
  const btn = p.getByRole('dialog').getByRole('button', { name: 'طلب إعارة' });
  const bb = await btn.boundingBox(); console.log('btn', JSON.stringify(bb));
  await p.screenshot({ path: `${OUT}/B_req_00_before.png` });
  await btn.click();
  for (let i = 0; i < 8; i++) { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/B_req_01_after_${i}.png` }); }
  const d = await p.dump('B_req_02_state', { full: false });
  console.log(d.url); console.log(d.text.slice(0, 300)); console.log(JSON.stringify(d.buttons.filter(b=>!b.href).slice(0,30)));
  await p.save(); await close(); })();
