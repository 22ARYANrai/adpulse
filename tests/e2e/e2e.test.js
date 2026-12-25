// End-to-end tests in real Chrome: the live page's markup, styles and scripts, driven the way a person uses it.
// Run: node --test e2e/   (needs /usr/bin/google-chrome)
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path');
const {chromium} = require('playwright-core');
const file = require('./build');
let browser;
test.before(async () => { browser = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']}); });
test.after(async () => { await browser.close(); });
async function open({width = 1280, height = 900, reduced = false} = {}) {
  const ctx = await browser.newContext({viewport: {width, height}, reducedMotion: reduced ? 'reduce' : 'no-preference'});
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.errors.push(m.text()));
  await p.goto('file://' + file); await p.waitForSelector('html[data-ready="1"]');
  return p;
}
const txt = (p, sel) => p.locator(sel).first().innerText();
const shot = (p, name) => p.screenshot({path: path.join(__dirname, 'shots', name + '.png')});

test('page opens on Performance & Clicks with every card filled and no script errors', async () => {
  const p = await open();
  assert.equal(await p.locator('section.tpl:not([hidden])').getAttribute('id'), 't-perf-d');
  assert.equal(await p.locator('#t-perf-d .dash-skeleton[data-draw="kv"]').count(), 0, 'no card left loading');
  assert.equal(await txt(p, '#t-perf-d [data-field="spend"]'), '₹3,000'); assert.equal(await txt(p, '#t-perf-d .v[data-field="trials"]'), '50');
  assert.equal(await p.locator('#t-perf-d [data-draw="ch"] svg').count() >= 6, true, 'charts drew');
  assert.deepEqual(p.errors, []); assert.equal(await p.evaluate(() => dash.errors.length), 0);
  await shot(p, '01-open'); await p.context().close();
});
test('“More filters” is closed until asked for, and opens and closes on click', async () => {
  const p = await open();
  assert.equal(await p.locator('#adv').isVisible(), false, 'advanced filters hidden at first');
  await p.click('#more'); assert.equal(await p.locator('#adv').isVisible(), true); assert.equal(await p.getAttribute('#more', 'aria-expanded'), 'true');
  await p.click('#more'); assert.equal(await p.locator('#adv').isVisible(), false);
  await p.context().close();
});
test('multi-select: the list stays open while ticking several campaigns; Esc closes it; one chip for the filter', async () => {
  const p = await open();
  await p.click('details[data-p="campaign"] summary');
  const items = p.locator('details[data-p="campaign"] .ms-list label');
  await items.nth(0).click(); assert.equal(await p.locator('details[data-p="campaign"]').evaluate((d) => d.open), true, 'still open after the first tick');
  await items.nth(1).click(); assert.equal(await p.locator('details[data-p="campaign"]').evaluate((d) => d.open), true, 'still open after the second tick');
  assert.equal(await txt(p, 'details[data-p="campaign"] summary'), '2 selected');
  await p.keyboard.press('Escape'); assert.equal(await p.locator('details[data-p="campaign"]').evaluate((d) => d.open), false);
  assert.equal(await p.locator('[data-draw="chips"] .fchip').count(), 1); assert.match(await txt(p, '[data-draw="chips"] .fchip-l'), /^Campaign: /);
  await shot(p, '02-two-campaigns');
  // the same by keyboard: focus stays on the ticked box, so the next one is a Tab away; Esc also closes an enlarged chart
  await p.click('#clear'); await p.focus('details[data-p="campaign"] summary'); await p.keyboard.press('Enter'); await items.nth(0).locator('input').focus();
  await p.keyboard.press('Space'); await p.keyboard.press('Tab'); await p.keyboard.press('Space'); assert.equal(await txt(p, 'details[data-p="campaign"] summary'), '2 selected'); await p.keyboard.press('Escape');
  // a tick that lands before the browser's (late) toggle event must not close the list
  await p.click('#clear'); assert.equal(await p.evaluate(() => { const d = document.querySelector('details[data-p="campaign"]'); d.open = true; d.querySelector('.ms-list input').click(); return d.open; }), true); await p.keyboard.press('Escape');
  await p.click('#c-p_trend .xbtn'); assert.equal(await p.locator('.card.xl').count(), 1); await p.keyboard.press('Escape'); assert.equal(await p.locator('.card.xl').count(), 0);
  await p.context().close();
});
test('two campaigns: reach on Delivery is summed and tagged “sum of 2”', async () => {
  const p = await open();
  await p.evaluate(() => dash.setParams({campaign: ['c1', 'c2']}));
  await p.click('[data-tpl="del"]'); assert.equal(await p.locator('#t-del-d').isVisible(), true);
  assert.match(await txt(p, '#t-del-d .v[data-field="reach"]'), /1,10,000\s*sum of 2/);
  await p.context().close();
});
test('the Ad filter lists each ad once across campaigns; the table combines it, and Per campaign splits it', async () => {
  const p = await open();
  await p.click('details[data-p="ad"] summary');
  const labels = await p.locator('details[data-p="ad"] .ms-list label').allInnerTexts(); assert.equal(labels.length, 3); const i = labels.findIndex((l) => /NT010 .* 2 campaigns/.test(l)); assert.ok(i >= 0, 'NT010 listed once with its 2 campaigns');
  await p.locator('details[data-p="ad"] .ms-list label').nth(i).click(); await p.keyboard.press('Escape');
  const rows = p.locator('tbody[data-t="ads"] tr'); assert.equal(await rows.count(), 1);
  assert.match(await rows.nth(0).innerText(), /2 campaigns/); assert.match(await rows.nth(0).innerText(), /Average/);
  await p.click('[data-adg="id"]'); assert.equal(await rows.count(), 2);
  await p.context().close();
});
test('All ads: key columns by default, every column on request', async () => {
  const p = await open();
  const promo = p.locator('#ads-tw th[data-field="promo_id"]'), cpt = p.locator('#ads-tw th[data-field="trial_cac"]');
  assert.equal(await promo.isVisible(), false); assert.equal(await cpt.isVisible(), true);
  await p.click('[data-cols="all"]'); assert.equal(await promo.isVisible(), true);
  const n = await p.locator('#ads-tw thead th').count(), m = await p.locator('#ads-tw tbody tr').first().locator('td').count(); assert.equal(n, m, 'header and body columns line up');
  await p.click('[data-cols="key"]'); assert.equal(await promo.isVisible(), false);
  await p.context().close();
});
test('sorting the table by a header click', async () => {
  const p = await open();
  await p.click('[data-adg="id"]'); await p.click('[data-cols="all"]');
  await p.click('#ads-tw th[data-sort="spend"]'); const a = await p.getAttribute('#ads-tw th[data-sort="spend"]', 'aria-sort');
  const col = (await p.locator('#ads-tw thead th').allInnerTexts()).findIndex((t) => /^Spend/.test(t));
  const vals = await p.locator('#ads-tw tbody tr').evaluateAll((trs, i) => trs.map((tr) => +tr.children[i].textContent.replace(/[^\d.]/g, '')), col);
  const sorted = [...vals].sort((x, y) => (a === 'ascending' ? x - y : y - x)); assert.deepEqual(vals, sorted);
  await p.context().close();
});
test('filter bar folds to one line while reading results and opens again with Edit filters', async () => {
  const p = await open();
  await p.evaluate(() => dash.setParams({campaign: ['c1']}));
  await p.mouse.wheel(0, 1600);
  await p.waitForFunction(() => document.getElementById('filters').classList.contains('folded'), null, {timeout: 3000}); // scrolling settles at its own pace
  const h = await p.locator('#filters').evaluate((e) => e.getBoundingClientRect().height); assert.ok(h < 80, 'folded bar is one line, got ' + h + 'px');
  assert.match(await txt(p, '.fsum-t'), /Campaign: TrialCamp_Notely/); await shot(p, '03-folded');
  await p.click('.fsum-b'); assert.equal(await p.locator('#filters').evaluate((e) => e.classList.contains('folded')), false);
  await p.mouse.wheel(0, -4000); await p.waitForFunction(() => window.scrollY === 0, null, {timeout: 3000}); await p.waitForTimeout(150); assert.equal(await p.locator('#filters').evaluate((e) => e.classList.contains('folded')), false);
  await p.context().close();
});
test('a number’s definition opens on click, sits above every other card and stays inside the screen', async () => {
  for (const width of [1280, 900, 420]) {
    const p = await open({width});
    for (const f of ['spend', 't2p', 'trial_rate', 'installs', 'roas']) {
      const v = p.locator('#t-perf-d [data-draw="kv"][data-field="' + f + '"]').first(); await v.scrollIntoViewIfNeeded(); await v.click();
      const g = await v.evaluate((el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el), a = getComputedStyle(el, '::after');
        const x = parseFloat(cs.getPropertyValue('--tip-x') || '0'), w = parseFloat(a.width); const tile = el.closest('.glass');
        return {left: r.left + x, right: r.left + x + w, vw: innerWidth, content: a.content.length, z: getComputedStyle(tile).zIndex, up: el.classList.contains('tip-up')}; });
      assert.ok(g.content > 10, f + ': definition box shown'); assert.equal(g.z, '1000', f + ': its card is lifted above the others');
      assert.ok(g.left >= 0 && g.right <= g.vw, f + ' at ' + width + 'px: box ' + Math.round(g.left) + '–' + Math.round(g.right) + ' within 0–' + g.vw);
    }
    if (width === 1280) await shot(p, '04-definition');
    await p.context().close();
  }
});
test('filter lists near the right edge open towards the left and stay on screen', async () => {
  const p = await open({width: 900});
  await p.click('#more');
  for (const k of ['region', 'country', 'gender', 'ad']) {
    await p.click('details[data-p="' + k + '"] summary'); await p.waitForTimeout(50); // the list places itself when it opens
    const r = await p.locator('details[data-p="' + k + '"] .ms-pop').evaluate((e) => { const b = e.getBoundingClientRect(); return [b.left, b.right, innerWidth]; });
    assert.ok(r[0] >= 0 && r[1] <= r[2], k + ': list ' + Math.round(r[0]) + '–' + Math.round(r[1]) + ' within the screen ' + r[2]);
    await p.keyboard.press('Escape');
  }
  await p.context().close();
});
test('templates and story views switch, and story sections show their sentences', async () => {
  const p = await open();
  for (const [t, id] of [['eng', 't-eng-d'], ['del', 't-del-d'], ['perf', 't-perf-d']]) { await p.click('[data-tpl="' + t + '"]'); assert.equal(await p.locator('#' + id).isVisible(), true, id); }
  await p.click('[data-view="s"]'); assert.equal(await p.locator('#t-perf-s').isVisible(), true);
  assert.match(await txt(p, '[data-k="ps5"][data-draw="ins"]'), /not the same people/);
  assert.ok((await p.locator('#t-perf-s .rule').count()) >= 1, 'suggestions listed');
  await shot(p, '05-story'); await p.context().close();
});
test('thresholds: changing one on the page re-labels ads', async () => {
  const p = await open();
  await p.click('.regbox summary');
  const before = await p.locator('tbody[data-t="ads"] .pill').allInnerTexts();
  await p.fill('#t-better', '0.95'); await p.locator('#t-better').dispatchEvent('change');
  const after = await p.locator('tbody[data-t="ads"] .pill').allInnerTexts();
  assert.notDeepEqual(after, before); assert.match(await txt(p, '[data-draw="reg"]'), /Better: cost per trial or purchase ≤ this × its campaign’s average: 0\.95 \(default 0\.8\)/);
  await p.context().close();
});
test('Clear filters empties every filter and the chips', async () => {
  const p = await open();
  await p.evaluate(() => dash.setParams({campaign: ['c1'], ad: ['Notely_android|NT010']})); assert.equal(await p.locator('.fchip').count(), 2);
  await p.click('#clear'); assert.equal(await p.locator('.fchip').count(), 0); assert.equal(await txt(p, '#t-perf-d [data-field="spend"]'), '₹3,000');
  await p.context().close();
});
test('keyboard: every control shows a focus ring and Tab reaches the cards’ definitions', async () => {
  const p = await open();
  await p.focus('[data-tpl="eng"]'); await p.keyboard.press('Tab');
  const ring = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle); assert.notEqual(ring, 'none');
  const tab = await p.locator('#t-perf-d [data-draw="kv"][data-field="spend"]').getAttribute('tabindex'); assert.equal(tab, '0');
  await p.context().close();
});
test('reduced motion: no animations run', async () => {
  const p = await open({reduced: true});
  const n = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length); assert.equal(n, 0);
  await p.context().close();
});
test('phone width: no sideways scrolling of the page itself', async () => {
  const p = await open({width: 390, height: 844});
  const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 1, 'page wider than the screen by ' + over + 'px');
  await shot(p, '06-phone'); await p.context().close();
});

test('theme: opens light even on a dark system; the toggle switches it, a reload keeps it, a fresh tab is light again', async () => {
  const ctx = await browser.newContext({colorScheme: 'dark', viewport: {width: 390, height: 844}});
  const load = async () => { const p = await ctx.newPage(); await p.goto('file://' + file); await p.waitForSelector('html[data-ready="1"]'); return p; };
  const bg = (p) => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const LIGHT = 'rgb(246, 245, 242)', DARK = 'rgb(18, 18, 22)';
  const p = await load(); assert.equal(await bg(p), LIGHT);
  await p.click('#theme'); assert.equal(await bg(p), DARK); assert.equal(await p.getAttribute('#theme', 'aria-label'), 'Light mode');
  await p.reload(); await p.waitForSelector('html[data-ready="1"]'); assert.equal(await bg(p), DARK); assert.equal(await p.getAttribute('#theme', 'aria-label'), 'Light mode');
  const fresh = await load(); assert.equal(await bg(fresh), LIGHT);
  await p.click('#theme'); assert.equal(await bg(p), LIGHT);
  for (const width of [320, 390, 768, 1024, 1280, 1366, 1440, 1536, 1920, 2560]) {
    await fresh.setViewportSize({width, height: 844});
    const hits = await fresh.evaluate(() => { const a = document.querySelector('#theme').getBoundingClientRect();
      return [...document.querySelectorAll('#top .live, #top h1, #top .muted, #top .seg')].filter((e) => { const b = e.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }).map((e) => e.className || e.tagName); });
    assert.deepEqual(hits, [], 'toggle overlaps nothing in the header at ' + width + 'px');
  }
  await ctx.close();
});

// ---- layout, sharing and access, on demo data ----
const INDEX = 'file://' + path.join(__dirname, '..', '..', 'index.html');
const demo = async (ctx, hash = '') => { const p = await ctx.newPage(); await p.goto(INDEX + hash); await p.waitForSelector('html[data-ready="1"]'); return p; };
const views = ['perf-d', 'eng-d', 'del-d', 'perf-s', 'eng-s', 'del-s'];
for (const width of [390, 1024, 1440]) test('layout at ' + width + 'px: no chart label, button or field is cut off, in any view', async () => {
  const ctx = await browser.newContext({viewport: {width, height: 900}, reducedMotion: 'reduce'}); const p = await demo(ctx);
  for (const v of views) {
    await p.click('[data-tpl="' + v.split('-')[0] + '"]'); await p.click('[data-view="' + v.slice(-1) + '"]'); await p.waitForTimeout(150);
    const cut = await p.evaluate(() => { const out = [], vis = (e) => e.getClientRects().length > 0;
      for (const c of document.querySelectorAll('.glass')) { if (!vis(c)) continue; const B = c.getBoundingClientRect();
        for (const e of c.querySelectorAll('button, select, input, h3, p')) { if (!vis(e) || e.closest('.tw, .ms-pop')) continue; const r = e.getBoundingClientRect(); if (r.right > B.right + 1 || r.left < B.left - 1) out.push(e.textContent.slice(0, 30) || e.id); }
        for (const s of c.querySelectorAll('svg')) { const S = s.getBoundingClientRect(); for (const e of s.querySelectorAll('text')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > S.right + 2 || r.left < S.left - 2 || r.bottom > S.bottom + 3)) out.push(c.id + ': ' + e.textContent.slice(0, 30)); } } }
      return out; });
    assert.deepEqual(cut, [], v);
  }
  await ctx.close();
});
for (const dark of [false, true]) test('accessibility in ' + (dark ? 'dark' : 'light') + ' mode: no WCAG 2.1 A or AA failures that axe can detect, in any view', async () => {
  const ctx = await browser.newContext({viewport: {width: 1280, height: 900}, reducedMotion: 'reduce'}); const p = await demo(ctx); if (dark) await p.click('#theme');
  await p.addScriptTag({path: require.resolve('axe-core/axe.min.js')});
  for (const v of views) {
    await p.click('[data-tpl="' + v.split('-')[0] + '"]'); await p.click('[data-view="' + v.slice(-1) + '"]'); await p.waitForTimeout(100);
    const bad = await p.evaluate(async () => (await axe.run(document, {runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']})).violations.map((x) => x.id + ': ' + x.nodes[0].target));
    assert.deepEqual(bad, [], v);
  }
  await ctx.close();
});
test('shared link: view, dates, filters and thresholds open exactly as they were; bad values are ignored', async () => {
  const ctx = await browser.newContext({viewport: {width: 1280, height: 900}}); const p = await demo(ctx);
  await p.click('[data-tpl="del"]'); await p.selectOption('#d-preset', 'l7');
  const id = await p.evaluate(() => dash.data('camps').data[0].id); await p.evaluate((c) => dash.setParams({campaign: [c], better: 0.6}), id);
  const hash = new URL(p.url()).hash, spend = await txt(p, '#t-del-d [data-field="spend"]');
  const q = await demo(ctx, hash); assert.equal(await q.locator('#t-del-d').isVisible(), true); assert.equal(await txt(q, '#t-del-d [data-field="spend"]'), spend);
  assert.equal(await q.locator('#d-preset').inputValue(), 'l7'); assert.equal(await q.locator('.fchip').count(), 1); assert.equal(await q.locator('#t-better').inputValue(), '0.6');
  await p.fill('#d-since', '2025-10-01'); await p.locator('#d-since').dispatchEvent('change'); const far = await demo(ctx, new URL(p.url()).hash); assert.equal(await far.locator('#d-since').inputValue(), '2025-10-01', 'a range the picker allows also opens from a link');
  const bad = await demo(ctx, '#tpl=nope&since=2026-99-99&until=x&attr=zzz&better=-4&x_bd=evil'); assert.equal(await bad.locator('#t-perf-d').isVisible(), true);
  assert.equal(await bad.locator('#d-preset').inputValue(), 'l30'); assert.equal(await bad.locator('#f-attr').inputValue(), 'default'); assert.deepEqual(await bad.evaluate(() => [...dash.errors]), []);
  await ctx.close();
});
test('download, keyboard sort and resize: the CSV saves, Enter sorts a column, charts follow the window', async () => {
  const ctx = await browser.newContext({viewport: {width: 1280, height: 900}}); const p = await demo(ctx);
  assert.equal(await p.locator('#ads-tw th[data-sort="results"]').isVisible(), false); await p.selectOption('#f-attr', '1d_click'); assert.equal(await p.locator('#ads-tw th[data-sort="results"]').isVisible(), true, 'the window you pick shows its columns');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-csv="ads"]')]); assert.match(d.suggestedFilename(), /^adpulse-ads-\d{4}-\d\d-\d\d-to-\d{4}-\d\d-\d\d\.csv$/);
  const th = p.locator('#ads-tw th[data-sort="roas"]'); await th.focus(); await p.keyboard.press('Enter'); assert.equal(await th.getAttribute('aria-sort'), 'descending');
  await p.setViewportSize({width: 420, height: 900}); await p.waitForTimeout(500);
  assert.ok(await p.evaluate(() => document.querySelector('#c-p_trend svg').getBoundingClientRect().right <= innerWidth), 'chart redrawn to the narrow width');
  await ctx.close();
});

// ---- the published page itself, on demo data ----
test('index.html on demo data: loads with no errors, every template and both views draw', async () => {
  const ctx = await browser.newContext({viewport: {width: 1280, height: 900}}); const p = await ctx.newPage(); const errors = [];
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto('file://' + path.join(__dirname, '..', '..', 'index.html')); await p.waitForSelector('html[data-ready="1"]');
  assert.match(await p.textContent('body'), /Notely/);
  for (const name of ['Engagement', 'Delivery', 'Performance & Clicks']) { await p.getByRole('button', {name, exact: true}).first().click(); await p.waitForTimeout(150); }
  await p.getByRole('button', {name: 'Story', exact: true}).first().click(); await p.waitForTimeout(300);
  assert.ok(await p.locator('svg').count() > 3, 'charts drawn');
  assert.deepEqual(await p.evaluate(() => [...dash.errors]), []); assert.deepEqual(errors, []);
  await ctx.close();
});
