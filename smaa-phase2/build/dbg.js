const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage();
  p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => console.log('CONSOLE', m.text()));
  await p.goto('file://' + __dirname + '/stage.html'); await p.waitForTimeout(2000); await b.close(); })();
