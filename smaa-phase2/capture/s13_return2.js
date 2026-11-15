const { open, close, layers, OUT } = require('./lib');
const LID = '/loans/de7917a7-a2f5-4eb4-b7b3-3a9cf1118c5b';
const btns = async (p) => (await p.evaluate(() => [...document.querySelectorAll('main button')].map(b => b.innerText.trim()).filter(Boolean)));
const top = async (p) => (await p.evaluate(() => document.querySelector('main').innerText.split('المحادثة')[0]));
(async () => {
  const p = await open('A'); await p.go(LID, 7000);
  const N = 'تأكيد الإرجاع وإنهاء الإعارة';
  await p.getByRole('button', { name: N }).scrollIntoViewIfNeeded(); await p.evaluate(()=>scrollBy(0,-200));
  await layers(p, 'A_ret_01_before', ['إرجاع الكتاب', N]);
  await p.getByRole('button', { name: N }).click();
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(600); await p.screenshot({ path: `${OUT}/A_ret_after_${i}.png` }); }
  await p.waitForTimeout(1500);
  console.log('DIALOG?', await p.evaluate(()=>{const d=document.querySelector('[role=dialog]');return d?d.innerText:'none'}));
  await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(1000);
  const d = await p.dump('A_ret_02_returned'); console.log(await top(p)); console.log(await btns(p)); console.log(JSON.stringify(d.inputs));
  await close(); })();
