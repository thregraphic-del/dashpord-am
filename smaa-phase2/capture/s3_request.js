const { open, close, layers, OUT } = require('./lib');
(async () => {
  const p = await open('B'); await p.go('/', 9000);
  const HT = ['ابحث عن كتاب أو مؤلف...','المدينة','التصنيف','الحالة','الأحدث أولاً','الإشعارات','القائمة','الرئيسية','الطلبات','أضف كتاب','كتبي','الملف الشخصي','كتب مميزة'];
  await layers(p, 'B_home_01_top', HT);
  const card = p.locator('div.group').filter({ hasText: 'ضوء بين الصفحات' }).first();
  await card.scrollIntoViewIfNeeded(); await p.evaluate(()=>scrollBy(0,-120));
  await layers(p, 'B_home_02_card', ['ضوء بين الصفحات','طلب استعارة']);
  console.log(await card.evaluate(e=>e.innerText));
  await card.locator('img').nth(1).click({ force: true }); await p.waitForTimeout(2500);
  const m = await p.dump('B_modal_01_top', { full: false });
  console.log(JSON.stringify(m.buttons.filter(b=>!b.href || b.href.startsWith('/profile')).slice(-12)));
  await p.evaluate(() => { document.querySelectorAll('[role=dialog] *').forEach(e=>{ if(e.scrollHeight>e.clientHeight+50) e.scrollTop=e.scrollHeight; }); });
  const m2 = await p.dump('B_modal_02_bottom', { full: false });
  console.log(m2.text.slice(-400));
  await p.save(); await close(); })();
