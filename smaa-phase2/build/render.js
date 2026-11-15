const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [a, b] = process.argv.slice(2).map(Number);
  const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + __dirname + '/stage.html'); await p.waitForTimeout(800); await p.evaluate(() => window.ready);
  if (a === 0) fs.writeFileSync(__dirname + '/plan_export.json', JSON.stringify(await p.evaluate(() => ({ sfx: window.PLAN.sfx, total: window.TL.total }))));
  const t0 = Date.now();
  for (let f = a; f < b; f++) {
    await p.evaluate(t => window.renderAt(t), f / 30);
    await p.screenshot({ path: `${__dirname}/frames/f${String(f).padStart(6, '0')}.jpg`, type: 'jpeg', quality: 92 });
    if (f % 300 === 0) console.log(a, f, ((Date.now() - t0) / (f - a + 1)).toFixed(0) + 'ms/f');
  }
  await br.close();
})();
