const { open, close, layers, OUT } = require('./lib');
(async () => {
  const p = await open('A');
  const NAV = ['الإشعارات','القائمة','الرئيسية','الطلبات','أضف كتاب','كتبي','الملف الشخصي'];
  await p.go('/my-books', 6000);
  const txt = await p.evaluate(()=>document.querySelector('main').innerText); console.log(txt.slice(0,200));
  if (txt.includes('إعادة الإدراج')) { await p.getByRole('button', { name: 'إعادة الإدراج' }).click(); await p.waitForTimeout(2500); await p.go('/my-books', 5000); }
  await layers(p, 'A_mybooks_10_available', ['تعديل','تم التبادل','إضافة كتاب','المفضّلة', ...NAV]);
  await p.getByRole('button', { name: 'تم التبادل' }).click();
  for (let i = 0; i < 3; i++) { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/A_mybooks_11_marked_${i}.png` }); }
  await p.getByRole('button', { name: 'إعادة الإدراج' }).click(); await p.waitForTimeout(2000);
  await p.go('/', 7000);
  await p.getByRole('button', { name: 'القائمة' }).click(); await p.waitForTimeout(1200); await p.screenshot({ path: `${OUT}/A_menu_01.png` });
  await p.locator('button[aria-label="إغلاق"]').first().click({ force: true }).catch(()=>{}); await p.keyboard.press('Escape'); await p.waitForTimeout(800);
  await p.go('/', 7000);
  await layers(p, 'A_home_01_top', ['ابحث عن كتاب أو مؤلف...','المدينة','التصنيف','الحالة','الأحدث أولاً', ...NAV]);
  for (const [k, lab] of [['city','المدينة'],['cat','التصنيف'],['status','الحالة'],['sort','الأحدث أولاً']]) {
    await p.getByRole('button', { name: lab }).first().click(); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/A_home_dd_${k}.png` });
    await p.getByRole('button', { name: lab }).first().click(); await p.waitForTimeout(600); }
  const s1 = p.getByPlaceholder('ابحث عن كتاب أو مؤلف...');
  for (const [i, t] of [[1,'ا'],[2,'القا'],[3,'القائد']]) { await s1.fill(t); await p.waitForTimeout(1600); await p.screenshot({ path: `${OUT}/A_home_search_${i}.png` }); }
  await s1.fill(''); await p.waitForTimeout(1500);
  await p.getByRole('button', { name: 'التصنيف' }).first().click(); await p.waitForTimeout(700);
  await p.locator('[role=listbox] >> text=روايات').first().click().catch(async()=>{ await p.getByText('روايات',{exact:true}).first().click(); });
  await p.waitForTimeout(1600); await p.screenshot({ path: `${OUT}/A_home_filtered_novels.png` });
  const b = await open('B'); await b.go('/profile/26786787-cdff-4672-ad12-51badf771c0d', 6000);
  await layers(b, 'B_view_A_public_profile', ['آراء عن التعامل']);
  await b.go('/', 7000); await b.getByRole('button', { name: 'القائمة' }).click(); await b.waitForTimeout(1200); await b.screenshot({ path: `${OUT}/B_menu_01.png` });
  await close(); })();
