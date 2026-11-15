const { chromium, devices } = require('playwright');
(async () => {
  const [email, name] = process.argv.slice(2);
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], locale:'ar-SA' }); const p = await ctx.newPage();
  await p.goto('https://smaa.site/signup', { waitUntil: 'load' }); await p.waitForTimeout(5000);
  await p.getByPlaceholder('الاسم الكامل').fill(name);
  await p.getByPlaceholder('you@example.com').fill(email);
  await p.getByPlaceholder('6 أحرف على الأقل').fill('SmaaTest#2026');
  await p.getByRole('button', { name: 'إنشاء الحساب' }).click();
  await p.waitForTimeout(7000);
  console.log('URL', p.url());
  console.log((await p.evaluate(() => document.body.innerText)).slice(0, 600));
  await p.screenshot({ path: 'signup_result.png' });
  await b.close(); })();
