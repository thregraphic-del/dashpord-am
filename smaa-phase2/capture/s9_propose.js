const { open, close, layers, OUT } = require('./lib');
const LID = '/loans/de7917a7-a2f5-4eb4-b7b3-3a9cf1118c5b';
(async () => {
  const p = await open('A'); await p.go(LID, 7000);
  await p.getByPlaceholder('اكتب رسالة...').scrollIntoViewIfNeeded();
  await p.getByRole('button', { name: 'اختر كتاباً للتبديل' }).click(); await p.waitForTimeout(1500);
  const S = ['اختر كتاباً للتبديل','رسائل من الشمال','عرض كل كتب نورة','اقترح التبديل','إلغاء'];
  await layers(p, 'A_swap_02_sheet', S);
  await p.getByRole('dialog').getByText('رسائل من الشمال').click(); await p.waitForTimeout(900);
  await layers(p, 'A_swap_03_selected', S);
  await p.getByRole('button', { name: 'اقترح التبديل' }).click();
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/A_swap_after_${i}.png` }); }
  await p.getByPlaceholder('اكتب رسالة...').scrollIntoViewIfNeeded(); await p.evaluate(()=>scrollBy(0,150));
  const m = await layers(p, 'A_swap_04_in_chat', ['اكتب رسالة...','اختر كتاباً للتبديل','رسائل من الشمال']);
  const d = await p.dump('A_swap_04d', { full: false });
  const chat = d.text.split('المحادثة')[1] || ''; console.log('CHAT', chat.slice(0, 700));
  console.log(JSON.stringify(d.buttons.filter(x=>!x.href).slice(0,30)));
  const b = await open('B'); await b.go(LID, 7000);
  await b.getByPlaceholder('اكتب رسالة...').scrollIntoViewIfNeeded(); await b.evaluate(()=>scrollBy(0,150));
  await layers(b, 'B_detail_01_swap_received', ['اكتب رسالة...','رسائل من الشمال','موافق','قبول','اختر كتاباً للتبديل']);
  const bd = await b.dump('B_detail_01d'); console.log('B TEXT', bd.text.slice(0, 1600)); console.log(JSON.stringify(bd.buttons.filter(x=>!x.href).slice(0,30)));
  await b.go('/notifications', 4000); const bn = await b.dump('B_notif_02', {full:false}); console.log('B NOTIF', bn.text.slice(0, 600));
  await close(); })();
