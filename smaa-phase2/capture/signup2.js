const { open, close } = require('./lib');
(async () => {
  for (const [acct, email, name] of [['A','smaa.demo.reader1@example.com',null],['B','smaa.demo.reader2@example.com','نورة']]) {
    const p = await open(acct);
    if (!name) { await p.go('/login'); await p.getByPlaceholder('you@example.com').fill(email); await p.getByPlaceholder('كلمة المرور').fill('SmaaTest#2026'); await p.getByRole('button',{name:'دخول'}).click(); }
    else { await p.go('/signup'); await p.getByPlaceholder('الاسم الكامل').fill(name); await p.getByPlaceholder('you@example.com').fill(email); await p.getByRole('button',{name:'أنثى'}).click(); await p.getByPlaceholder('6 أحرف على الأقل').fill('SmaaTest#2026'); await p.dump('B_signup_filled',{full:false}); await p.getByRole('button',{name:'إنشاء الحساب'}).click(); }
    await p.waitForTimeout(6000); console.log(acct, p.url()); await p.save();
  }
  await close(); })();
