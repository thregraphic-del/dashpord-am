const { open, close, layers, OUT } = require('./lib');
const LID = '/loans/de7917a7-a2f5-4eb4-b7b3-3a9cf1118c5b';
(async () => {
  const p = await open('A'); await p.go(LID, 7000);
  const inp = p.getByPlaceholder('اكتب رسالة...'); await inp.scrollIntoViewIfNeeded();
  await p.evaluate(()=>scrollBy(0,120));
  await layers(p, 'A_chat_01_empty', ['اكتب رسالة...','إرسال','اختر كتاباً للتبديل','إلغاء الطلب','المحادثة']);
  await inp.fill('هلا نورة! يناسبك نتقابل في مكتبة الملك فهد يوم الخميس العصر؟');
  await layers(p, 'A_chat_02_typed', ['اكتب رسالة...','إرسال']);
  await p.getByRole('button', { name: 'إرسال' }).click(); await p.waitForTimeout(2500);
  await layers(p, 'A_chat_03_sent', ['اكتب رسالة...','إرسال','اختر كتاباً للتبديل']);
  await p.getByRole('button', { name: 'اختر كتاباً للتبديل' }).click();
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(600); await p.screenshot({ path: `${OUT}/A_swap_open_${i}.png` }); }
  const d = await p.dump('A_swap_01_open', { full: false });
  console.log(d.url); console.log(d.text.slice(0, 1200)); console.log(JSON.stringify(d.buttons.filter(x=>!x.href).slice(0,40)));
  const dlg = await p.evaluate(()=>{ const d=document.querySelector('[role=dialog]'); return d? d.innerText : 'NO DIALOG'; }); console.log('DLG', dlg);
  await p.save(); await close(); })();
