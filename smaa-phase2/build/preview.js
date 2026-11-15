const { chromium } = require('playwright');
(async () => {
  const ts = process.argv.slice(2).map(Number);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + __dirname + '/stage.html'); await p.waitForTimeout(1500); console.log('pre', errs); await p.evaluate(() => window.ready);
  for (const t of ts) { await p.evaluate(t => window.renderAt(t), t); await p.waitForTimeout(50); await p.screenshot({ path: `/tmp/claude-0/-home-user-dashpord-am/82044453-1785-58ee-bea2-84a8ae2fd017/scratchpad/pv_${t}.jpg`, type: 'jpeg', quality: 80 }); }
  console.log('errors', errs.slice(0, 10)); await b.close(); })();
