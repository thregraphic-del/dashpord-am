const { open, close } = require('./lib');
(async () => {
  const p = await open('A'); await p.go('/add-book');
  const d = await p.dump('A_add_00_empty');
  console.log(JSON.stringify(d.inputs), JSON.stringify(d.buttons.slice(0,40)));
  console.log(await p.evaluate(()=>[...document.querySelectorAll('input[type=file]')].map(i=>i.accept)));
  await close(); })();
