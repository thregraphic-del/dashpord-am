const { open, close, layers, OUT } = require('./lib');
const LID = '/loans/de7917a7-a2f5-4eb4-b7b3-3a9cf1118c5b';
(async () => {
  const p = await open('A'); await p.go('/loans', 6000);
  const T = ['تحتاج إجراءً','النشطة','المنتهية','موافقة','رفض','بانتظار موافقتك على الطلب','الطلبات','طلب','تقييم'];
  await layers(p, 'A_loans_02_pending', T);
  await p.getByRole('button', { name: 'موافقة', exact: true }).click();
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/A_accept_after_${i}.png` }); }
  const d = await p.dump('A_loans_03_after_accept', { full: false });
  console.log(d.url); console.log(d.text.slice(0, 900)); console.log(JSON.stringify(d.buttons.filter(x=>!x.href||x.href.startsWith('/loans/')).slice(0,20)));
  await layers(p, 'A_loans_03_accepted', ['فتح المحادثة','تمت الموافقة','حدّد مكان اللقاء وموعده','موعد']);
  await p.save(); await close(); })();
