// Проверка в настоящем браузере без окна: открывает страницу как телефон, делает действия и снимки.
// Запуск:  node test/shot.mjs <порт> "<query>" <файл.png> [действия...]
// Действия: wait:мс | tap:x,y (логические координаты, ширина 390) | drag:x1,y1,x2,y2 | eval:js | shot:файл.png
// Пример:   node test/shot.mjs 8123 "?scene=catch&reset" /tmp/a.png wait:500 tap:195,400 wait:1000
import { createRequire } from 'node:module';
const require = createRequire('/home/Bakai/Projects/apartment3d/node_modules/');
const { chromium } = require('playwright-core');

const [port, query = '', out = 'shot.png', ...actions] = process.argv.slice(2);
const VW = +(process.env.VW || 390), VH = +(process.env.VH || 760);
const browser = await chromium.launch({
  executablePath: '/home/Bakai/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome',
  args: ['--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
await page.goto(`http://127.0.0.1:${port}/index.html${query}`);
await page.waitForTimeout(600);
const k = VW / 390;
for (const a of actions) {
  const [cmd, ...restParts] = a.split(':');
  const rest = restParts.join(':');
  if (cmd === 'wait') await page.waitForTimeout(+rest);
  else if (cmd === 'tap') { const [x, y] = rest.split(',').map(Number); await page.mouse.click(x * k, y * k); }
  else if (cmd === 'drag') {
    const [x1, y1, x2, y2] = rest.split(',').map(Number);
    await page.mouse.move(x1 * k, y1 * k); await page.mouse.down();
    for (let i = 1; i <= 8; i++) { await page.mouse.move((x1 + (x2 - x1) * i / 8) * k, (y1 + (y2 - y1) * i / 8) * k); await page.waitForTimeout(16); }
    await page.mouse.up();
  } else if (cmd === 'eval') { const r = await page.evaluate(rest); if (r !== undefined) console.log('eval →', JSON.stringify(r)); }
  else if (cmd === 'shot') await page.screenshot({ path: rest });
}
await page.screenshot({ path: out });
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
