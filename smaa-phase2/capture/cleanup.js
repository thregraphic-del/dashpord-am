const { open, close } = require('./lib');
(async () => {
  for (const acct of ['A','B']) {
    const p = await open(acct); await p.go('/my-books', 6000);
    const del = p.locator('button[aria-label*="حذف"]');
    console.log(acct, 'books with delete:', await del.count());
    if (await del.count()) {
      await del.first().click(); await p.waitForTimeout(1000);
      await p.getByRole('button', { name: 'حذف', exact: true }).last().click(); await p.waitForTimeout(3000);
      await p.go('/my-books', 5000);
      console.log(acct, 'after:', (await p.evaluate(()=>document.querySelector('main').innerText)).slice(0,160).replace(/\n/g,' | '));
    }
  }
  const g = await open('G'); await g.go('/', 9000);
  const t = await g.evaluate(()=>document.body.innerText); console.log('public home still lists test books:', /ضوء بين الصفحات|رسائل من الشمال/.test(t), (t.match(/(\d+) كتاب/)||[])[0]);
  await close(); })();
