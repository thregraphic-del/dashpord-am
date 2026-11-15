const { open, close, layers, OUT } = require('./lib');
const LID = '/loans/de7917a7-a2f5-4eb4-b7b3-3a9cf1118c5b';
(async () => {
  const b = await open('B'); await b.go(LID, 7000);
  const bi = b.getByPlaceholder('اكتب رسالة...'); await bi.scrollIntoViewIfNeeded();
  await bi.fill('حلو! موافقة على التبديل، والخميس العصر يناسبني 🌷'); await b.getByRole('button', { name: 'إرسال' }).click(); await b.waitForTimeout(2500);
  const p = await open('A'); await p.go(LID, 7000);
  const F = ['حدّد موعد التسليم','مثال: مكتبة الملك فهد العامة','التاريخ','الوقت','مدة الإعارة','حفظ الموعد'];
  await p.getByText('حدّد موعد التسليم').scrollIntoViewIfNeeded(); await p.evaluate(()=>scrollBy(0,-80));
  await layers(p, 'A_sched_01_empty', F);
  await p.getByPlaceholder('مثال: مكتبة الملك فهد العامة').fill('مكتبة الملك فهد العامة');
  await layers(p, 'A_sched_02_place', F);
  await p.locator('input[type=date]').fill('2026-11-19');
  const sels = p.locator('select'); await sels.nth(0).selectOption({ label: '4:30 م' });
  await layers(p, 'A_sched_03_datetime', F);
  await sels.nth(1).selectOption({ label: 'أسبوعان' });
  await layers(p, 'A_sched_04_duration', F);
  await p.getByRole('button', { name: 'حفظ الموعد' }).click();
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/A_sched_after_${i}.png` }); }
  await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(800);
  const d = await p.dump('A_sched_05_saved'); console.log(d.text.slice(0, 1400)); console.log(JSON.stringify(d.buttons.filter(x=>!x.href).slice(0,30)));
  await layers(p, 'A_sched_05_saved_layers', ['تم تحديد الموعد','موعد','تأكيد التسليم','سلّمت الكتاب','استلمت الكتاب']);
  await close(); })();
