const { open, close, layers, OUT } = require('./lib');
(async () => {
  const p = await open('G');
  await p.go('/', 9000);
  await layers(p, 'G_home_top', ['إنشاء حساب','القائمة','ابحث عن كتاب أو مؤلف...']);
  await p.go('/signup', 5000);
  const S = ['الاسم الكامل','you@example.com','05xxxxxxxx','ذكر','أنثى','6 أحرف على الأقل','إنشاء الحساب'];
  await layers(p, 'G_signup_01_empty', S);
  await p.getByPlaceholder('الاسم الكامل').fill('ريم'); await layers(p, 'G_signup_02_name', S);
  await p.getByPlaceholder('you@example.com').fill('reem@example.com'); await layers(p, 'G_signup_03_email', S);
  await p.getByPlaceholder('05xxxxxxxx').fill('0500000000'); await p.getByRole('button',{name:'أنثى'}).click(); await layers(p, 'G_signup_04_phone_gender', S);
  await p.getByPlaceholder('6 أحرف على الأقل').fill('Reem#2026'); await p.getByRole('button',{name:'إنشاء الحساب'}).scrollIntoViewIfNeeded(); await layers(p, 'G_signup_05_password', S);
  await p.go('/login', 5000);
  const L = ['you@example.com','كلمة المرور','نسيت كلمة المرور؟','دخول'];
  await layers(p, 'G_login_01_empty', L);
  await p.getByPlaceholder('you@example.com').fill('reem@example.com'); await layers(p, 'G_login_02_email', L);
  await p.getByPlaceholder('كلمة المرور').fill('Reem#2026'); await layers(p, 'G_login_03_password', L);
  await p.go('/forgot-password', 5000);
  const F = ['you@example.com','إرسال رابط الاستعادة','العودة لتسجيل الدخول'];
  await layers(p, 'G_forgot_01_empty', F);
  await p.getByPlaceholder('you@example.com').fill('reem@example.com'); await layers(p, 'G_forgot_02_email', F);
  // test book modal with review, as B
  const b = await open('B'); await b.go('/', 9000);
  const card = b.locator('div.group').filter({ hasText: 'ضوء بين الصفحات' }).first(); await card.scrollIntoViewIfNeeded(); await b.evaluate(()=>scrollBy(0,-140));
  await layers(b, 'B_home_03_card', ['ضوء بين الصفحات']);
  await card.locator('img').nth(1).click({ force: true }); await b.waitForTimeout(2500);
  await b.screenshot({ path: `${OUT}/B_modal_10_top.png` });
  const steps = await b.evaluate(() => { const el=[...document.querySelectorAll('[role=dialog] *')].find(e=>e.scrollHeight>e.clientHeight+50); return el? el.scrollHeight-el.clientHeight : 0; });
  for (const [i,f] of [[1,0.35],[2,0.7],[3,1]]) { await b.evaluate((f)=>{const el=[...document.querySelectorAll('[role=dialog] *')].find(e=>e.scrollHeight>e.clientHeight+50); el.scrollTop=(el.scrollHeight-el.clientHeight)*f;}, f); await b.waitForTimeout(500); await b.screenshot({ path: `${OUT}/B_modal_1${i}_scroll.png` }); }
  console.log('scrollable', steps, await b.evaluate(()=>document.querySelector('[role=dialog]').innerText.slice(0,700)));
  await close(); })();
