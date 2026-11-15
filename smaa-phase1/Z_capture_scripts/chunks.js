const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage();
  const urls = new Set(); p.on('request', r => { if (r.url().includes('/_next/static/')) urls.add(r.url()); });
  for (const u of ['/', '/login', '/signup', '/forgot-password', '/reset-password', '/profile/58d6b16d-5fd1-4aa6-934b-5a033d22a31b']) { await p.goto('https://smaa.site'+u, {waitUntil:'load'}); await p.waitForTimeout(5000); }
  console.log([...urls].join('\n')); await b.close(); })();
