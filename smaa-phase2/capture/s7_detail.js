const { open, close, layers, OUT } = require('./lib');
const LID = '/loans/de7917a7-a2f5-4eb4-b7b3-3a9cf1118c5b';
(async () => {
  const p = await open('A'); await p.go(LID, 7000);
  const T = ['تفاصيل الطلب','تمت الموافقة','حدّد موعد التسليم','مثال: مكتبة الملك فهد العامة','حفظ الموعد','المحادثة','اختر كتاباً للتبديل','اخترْ كتاباً للتبديل','اكتب رسالة...','إلغاء الطلب','إرسال'];
  const m = await layers(p, 'A_detail_01', T);
  console.log(JSON.stringify(Object.keys(m.rects)));
  const d = await p.dump('A_detail_01d'); console.log(d.text.slice(0, 1500));
  console.log(JSON.stringify(d.inputs)); console.log(JSON.stringify(d.buttons.filter(x=>!x.href).slice(0,40)));
  await close(); })();
