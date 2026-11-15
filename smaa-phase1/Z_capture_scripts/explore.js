const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const log = [];
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'ar-SA' });
  const page = await ctx.newPage();
  const shot = async (n, full=false) => { await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}/${n}.png`, fullPage: full }); log.push(n); };
  const txt = async () => page.evaluate(() => document.body.innerText);
  await page.goto('https://smaa.site/', { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(8000);
  await shot('01_home_intro_or_top');
  await page.waitForTimeout(3000);
  await shot('02_home_top');
  await shot('03_home_full', true);
  fs.writeFileSync(`${OUT}/home_text.txt`, await txt());
  // links on home
  const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))]);
  fs.writeFileSync(`${OUT}/home_links.json`, JSON.stringify(hrefs, null, 1));
  // filters
  for (const [i, label] of [['04','المدينة'],['05','التصنيف'],['06','الحالة'],['07','الأحدث أولاً']]) {
    try {
      await page.getByRole('button', { name: label }).first().click(); await page.waitForTimeout(800);
      await shot(`${i}_filter_${label}`);
      fs.writeFileSync(`${OUT}/${i}_filter_text.txt`, await txt());
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      await page.mouse.click(5, 400);
    } catch (e) { log.push('ERR ' + label + ' ' + e.message.split('\n')[0]); }
  }
  // search
  try { const s = page.getByPlaceholder('ابحث عن كتاب أو مؤلف...'); await s.fill('القائد'); await page.waitForTimeout(2500); await shot('08_search_result'); await s.fill(''); await page.waitForTimeout(1500);} catch(e){log.push('ERR search '+e.message)}
  // menu
  try { await page.getByRole('button', { name: 'القائمة' }).click(); await shot('09_side_menu_guest'); await page.getByRole('button', { name: 'إغلاق' }).first().click(); } catch(e){log.push('ERR menu '+e.message)}
  // book detail
  const bookLinks = hrefs.filter(h => h && /^\/(books?|book)\//.test(h));
  fs.writeFileSync(`${OUT}/book_links.json`, JSON.stringify(bookLinks));
  let i = 10;
  for (const b of bookLinks.slice(0, 3)) {
    await page.goto('https://smaa.site' + b, { waitUntil: 'load' }); await page.waitForTimeout(5000);
    await shot(`${i}_book_detail_top`); await shot(`${i}_book_detail_full`, true);
    fs.writeFileSync(`${OUT}/${i}_book_text.txt`, page.url() + '\n' + await txt());
    const l2 = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))]);
    const btns = await page.evaluate(() => [...document.querySelectorAll('button')].map(b => (b.innerText||b.getAttribute('aria-label')||'').trim()));
    fs.writeFileSync(`${OUT}/${i}_book_links.json`, JSON.stringify({l2, btns}, null, 1));
    const userLink = l2.find(h => h && /^\/(u|users?|profile)\//.test(h));
    if (userLink && i === 10) { await page.goto('https://smaa.site' + userLink, { waitUntil:'load' }); await page.waitForTimeout(5000); await shot('13_public_profile_top'); await shot('13_public_profile_full', true); fs.writeFileSync(`${OUT}/13_profile_text.txt`, page.url()+'\n'+await txt()); }
    i++;
  }
  fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
  await browser.close();
})();
