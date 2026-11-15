const { open, close, layers, OUT } = require('./lib');
(async () => {
  const b = await open('B'); await b.go('/loans', 6000);
  const db = await b.dump('B_loans_01'); console.log('B LOANS', db.text.slice(0, 700));
  await b.go('/notifications', 5000); const nb = await b.dump('B_notif_01'); console.log('B NOTIF', nb.text.slice(0, 500));
  const p = await open('A'); await p.go('/', 7000);
  await layers(p, 'A_home_bell', ['الإشعارات']);
  await p.go('/notifications', 5000);
  const n = await layers(p, 'A_notif_01', ['الإشعارات']); const nd = await p.dump('A_notif_01d', { full: false });
  console.log('A NOTIF', nd.text.slice(0, 700)); console.log(JSON.stringify(nd.buttons.filter(x=>!x.href||x.href.startsWith('/loans')).slice(0,20)));
  await p.go('/loans', 6000);
  const l = await p.dump('A_loans_01'); console.log('A LOANS', l.text.slice(0, 900)); console.log(JSON.stringify(l.buttons.filter(x=>!x.href||x.href.startsWith('/loans')).slice(0,30)));
  await p.save(); await b.save(); await close(); })();
