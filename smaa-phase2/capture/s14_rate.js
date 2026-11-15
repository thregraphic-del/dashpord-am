const { open, close, layers, OUT } = require('./lib');
const LID = '/loans/de7917a7-a2f5-4eb4-b7b3-3a9cf1118c5b';
async function rate(p, who, comment) {
  await p.go(LID, 7000);
  let dlg = p.locator('[role=dialog]');
  if (!(await dlg.count()) || !(await dlg.first().isVisible())) { await p.getByRole('button', { name: 'تقييم التجربة' }).click(); await p.waitForTimeout(1500); }
  dlg = p.locator('[role=dialog]').first();
  console.log(who, 'dlg buttons', await dlg.evaluate(d => [...d.querySelectorAll('button')].map(b => (b.innerText || b.getAttribute('aria-label') || '').trim())));
  await p.screenshot({ path: `${OUT}/${who}_rate_01_open.png` });
  const ex = dlg.getByRole('button', { name: /ممتازة/ }); if (await ex.count()) await ex.click();
  await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${who}_rate_02_condition.png` });
  const stars = dlg.locator('button[aria-label*="5"], button[aria-label*="خمس"]');
  if (await stars.count()) await stars.first().click(); else console.log('no star aria');
  await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${who}_rate_03_stars.png` });
  const ta = dlg.locator('textarea'); const n = await ta.count();
  if (n) await ta.nth(n - 1).fill(comment);
  if (n > 1 && who === 'B') await ta.nth(0).fill('رواية جميلة وهادئة، أنصح فيها.');
  await dlg.evaluate(d => { d.querySelectorAll('*').forEach(e => { if (e.scrollHeight > e.clientHeight + 40) e.scrollTop = e.scrollHeight; }); });
  await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/${who}_rate_04_filled.png` });
  await dlg.getByRole('button', { name: 'إرسال التقييم' }).click();
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(600); await p.screenshot({ path: `${OUT}/${who}_rate_after_${i}.png` }); }
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1200);
  const d = await p.dump(`${who}_rate_05_done`);
  console.log(who, d.text.split('المحادثة')[0].slice(0, 700));
}
(async () => {
  const a = await open('A'); await rate(a, 'A', 'تعامل راقي والتزام بالموعد 🌷');
  const b = await open('B'); await rate(b, 'B', 'صاحبة الكتاب متعاونة جداً، شكراً لها!');
  await a.go(LID, 6000); const fin = await a.dump('A_final_done'); console.log('FINAL', fin.text.split('المحادثة')[0].slice(0, 500));
  await a.go('/loans', 6000); await layers(a, 'A_loans_04_finished_tab', ['المنتهية']);
  await close(); })();
