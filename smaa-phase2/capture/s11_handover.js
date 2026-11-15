const { open, close, layers, OUT } = require('./lib');
const LID = '/loans/de7917a7-a2f5-4eb4-b7b3-3a9cf1118c5b';
const btns = async (p) => (await p.evaluate(() => [...document.querySelectorAll('main button')].map(b => b.innerText.trim()).filter(Boolean)));
const sect = async (p) => (await p.evaluate(() => document.querySelector('main').innerText.split('المحادثة')[0].split('تقييم').slice(1).join('تقييم')));
(async () => {
  const p = await open('A'); await p.go(LID, 7000);
  const H = ['تسليم الكتاب','أكّد تسليم الكتاب','أكّد استلام الكتاب','لم يؤكّد','أكّد','تمت الموافقة','تم تحديد الموعد','قيد الإعارة'];
  await p.getByText('تسليم الكتاب', { exact: true }).scrollIntoViewIfNeeded(); await p.evaluate(()=>scrollBy(0,-60));
  await layers(p, 'A_hand_01_before', H);
  await p.getByRole('button', { name: 'أكّد تسليم الكتاب' }).click();
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/A_hand_after_${i}.png` }); }
  await layers(p, 'A_hand_02_confirmed', H);
  console.log('A after:', (await sect(p)).slice(0, 500)); console.log(await btns(p));
  const b = await open('B'); await b.go(LID, 7000);
  console.log('B sees:', (await sect(b)).slice(0, 600)); const bb = await btns(b); console.log(bb);
  const conf = bb.find(t => t.startsWith('أكّد'));
  if (conf) { await b.getByRole('button', { name: conf }).scrollIntoViewIfNeeded(); await b.evaluate(()=>scrollBy(0,-120));
    await layers(b, 'B_hand_01_before', H.concat([conf]));
    await b.getByRole('button', { name: conf }).click(); for (let i = 0; i < 4; i++) { await b.waitForTimeout(500); await b.screenshot({ path: `${OUT}/B_hand_after_${i}.png` }); }
    await b.evaluate(()=>scrollTo(0,0)); await b.waitForTimeout(1000);
    await layers(b, 'B_hand_02_loaned', ['قيد الإعارة','إعارة','إرجاع']);
    const d = await b.dump('B_hand_02d'); console.log('B after:', d.text.slice(0, 1500)); console.log(await btns(b)); }
  await close(); })();
