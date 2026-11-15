const { open, close, layers, OUT } = require('./lib');
(async () => {
  const p = await open('A');
  const NAV = ['الإشعارات','القائمة','الرئيسية','الطلبات','أضف كتاب','كتبي','الملف الشخصي'];
  await p.go('/notifications', 5000); await layers(p, 'A_notif_02_all', ['تعليم الكل كمقروء', ...NAV]);
  await p.go('/settings', 5000); const s = await p.dump('A_settings_01'); await layers(p, 'A_settings_01L', []);
  console.log('SETTINGS', s.text.split('صُنع')[0].slice(0, 1200)); console.log(JSON.stringify(s.inputs), JSON.stringify(s.buttons.filter(x=>!x.href).map(x=>x.t).slice(0,30)));
  await p.go('/profile', 6000); const pr = await p.dump('A_profile_01'); await layers(p, 'A_profile_01L', ['تعديل','ملفي العام','كتبي','متاح الآن','تبادلاتي','تقييمي','معاملاتي', ...NAV]);
  console.log('PROFILE', pr.text.slice(0, 700)); console.log(JSON.stringify(pr.buttons.filter(x=>x.href&&x.href.startsWith('/')).map(x=>x.t+'|'+x.href).slice(0,30)));
  await p.getByText('تعديل', { exact: true }).first().click().catch(e=>console.log('no edit')); await p.waitForTimeout(4000);
  const ed = await p.dump('A_profile_edit_01'); await layers(p, 'A_profile_edit_01L', ['إضافة صورة','رجوع للملف الشخصي']);
  console.log('EDIT', ed.url, ed.text.slice(0, 1200)); console.log(JSON.stringify(ed.inputs));
  await p.go('/my-books', 6000); const mb = await layers(p, 'A_mybooks_01', ['كتبي المضافة','تعديل','تم التبادل','المفضّلة','إضافة كتاب', ...NAV]);
  const del = p.locator('button[aria-label*="حذف"]'); console.log('del count', await del.count());
  if (await del.count()) { await del.first().click(); await p.waitForTimeout(1200); const dd = await p.dump('A_mybooks_02_delete_dialog', {full:false}); console.log('DELDLG', await p.evaluate(()=>{const d=document.querySelector('[role=dialog],[role=alertdialog]');return d?d.innerText:'none'}));
    const c = p.getByRole('button', { name: /إلغاء|تراجع/ }).last(); if (await c.count()) await c.click(); await p.waitForTimeout(800); }
  await p.getByRole('button', { name: 'تعديل' }).first().click().catch(()=>{}); await p.waitForTimeout(3500);
  const eb = await p.dump('A_mybooks_03_edit'); console.log('EDITBOOK', eb.url, eb.text.slice(0, 400));
  await p.go('/my-books', 5000); await p.getByRole('button', { name: 'تم التبادل' }).first().click(); await p.waitForTimeout(1200);
  console.log('SWAPDONE dlg', await p.evaluate(()=>{const d=document.querySelector('[role=dialog],[role=alertdialog]');return d?d.innerText:'none'}));
  await p.screenshot({ path: `${OUT}/A_mybooks_04_swapdone_dialog.png` });
  const c2 = p.getByRole('button', { name: /إلغاء|تراجع|لا/ }).last(); if (await c2.count()) { await c2.click(); } else { await p.keyboard.press('Escape'); }
  await p.go('/', 7000);
  await p.getByRole('button', { name: 'القائمة' }).click(); await p.waitForTimeout(1200); await p.screenshot({ path: `${OUT}/A_menu_01.png` });
  await p.getByRole('button', { name: 'إغلاق' }).first().click(); await p.waitForTimeout(800);
  await layers(p, 'A_home_01_top', ['ابحث عن كتاب أو مؤلف...','المدينة','التصنيف','الحالة','الأحدث أولاً', ...NAV]);
  for (const [k, lab] of [['city','المدينة'],['cat','التصنيف'],['status','الحالة'],['sort','الأحدث أولاً']]) {
    await p.getByRole('button', { name: lab }).first().click(); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/A_home_dd_${k}.png` });
    await p.keyboard.press('Escape'); await p.mouse.click(10, 140); await p.waitForTimeout(500); }
  const s1 = p.getByPlaceholder('ابحث عن كتاب أو مؤلف...');
  for (const [i, t] of [[1,'ا'],[2,'القا'],[3,'القائد']]) { await s1.fill(t); await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/A_home_search_${i}.png` }); }
  await s1.fill(''); await p.waitForTimeout(1200);
  await p.getByRole('button', { name: 'التصنيف' }).first().click(); await p.waitForTimeout(600); await p.getByRole('option', { name: 'روايات' }).click().catch(async()=>{await p.getByText('روايات',{exact:true}).first().click()}); await p.waitForTimeout(1500);
  await layers(p, 'A_home_filtered_novels', ['إلغاء الفلاتر','التصنيف']);
  await p.go('/profile/58d6b16d-5fd1-4aa6-934b-5a033d22a31b', 0).catch(()=>{});
  await close(); })();
