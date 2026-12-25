// Saves README screenshots of index.html (demo data) to docs/img/. Run: npm run screenshots
const path = require('path'), {chromium} = require('playwright-core');
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'docs', 'img');
(async () => {
  const b = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const shot = async (name, {width = 1280, height = 900, dark = false, full = false, act} = {}) => {
    const p = await b.newPage({viewport: {width, height}});
    await p.goto('file://' + path.join(ROOT, 'index.html')); await p.waitForSelector('html[data-ready="1"]');
    if (dark) await p.click('#theme');
    if (act) await act(p);
    await p.waitForTimeout(600); await p.screenshot({path: path.join(OUT, name), fullPage: full}); await p.close();
  };
  const tab = (name) => async (p) => p.getByRole('button', {name, exact: true}).first().click();
  await shot('dashboard.png');
  await shot('engagement.jpg', {act: tab('Engagement'), full: true});
  await shot('delivery.jpg', {act: tab('Delivery'), full: true});
  await shot('story.png', {act: async (p) => { await tab('Story')(p); await p.mouse.wheel(0, 500); }});
  await shot('dark.png', {dark: true});
  await shot('mobile.jpg', {width: 390, height: 844, full: true});
  await b.close(); console.log('saved to', OUT);
})();
