const { open, close, layers } = require('./lib');
const fs = require('fs');
(async () => {
  const acct = process.argv[2];
  const B = acct === 'A' ? { t: 'ضوء بين الصفحات', a: 'مؤلف تجريبي', c: 'روايات', city: 'الرياض', cond: 'جيد', f: 'cover_A.jpg', d: 'رواية هادئة عن قارئة تكتشف مدينتها من خلال الكتب. النسخة نظيفة وما فيها كتابة.' }
                    : { t: 'رسائل من الشمال', a: 'مؤلفة تجريبية', c: 'أدب', city: 'الرياض', cond: 'جديد', f: 'cover_B.jpg', d: 'مجموعة رسائل أدبية قصيرة، النسخة جديدة وما انقرت.' };
  const p = await open(acct); await p.go('/add-book');
  const T = ['اضغط لاختيار صورة الغلاف','مثال: مئة عام من العزلة','اسم المؤلف','جديد','جيد','مقبول','نبذة قصيرة عن الكتاب وحالته...','إضافة الكتاب','إضافة كتاب'];
  const pre = `${acct}_add`;
  await layers(p, `${pre}_01_empty`, T);
  await p.setInputFiles('input[type=file]', __dirname + '/' + B.f); await p.waitForTimeout(2500);
  await layers(p, `${pre}_02_cover`, T);
  await p.getByPlaceholder('مثال: مئة عام من العزلة').fill(B.t);
  await p.getByPlaceholder('اسم المؤلف').fill(B.a);
  await layers(p, `${pre}_03_title_author`, T);
  const sel = p.locator('select');
  await sel.nth(0).selectOption({ label: B.c }); await sel.nth(1).selectOption({ label: B.city });
  await layers(p, `${pre}_04_selects`, T);
  await p.getByRole('button', { name: B.cond, exact: true }).click();
  await p.getByPlaceholder('نبذة قصيرة عن الكتاب وحالته...').fill(B.d);
  await p.getByRole('button', { name: 'إضافة الكتاب' }).scrollIntoViewIfNeeded();
  await layers(p, `${pre}_05_filled`, T);
  await p.getByRole('button', { name: 'إضافة الكتاب' }).click();
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(700); await p.screenshot({ path: `${require('./lib').OUT}/${pre}_06_after_${i}.png` }); }
  const d = await p.dump(`${pre}_07_result`);
  console.log(acct, d.url); console.log(d.text.slice(0, 500));
  await p.save(); await close(); })();
