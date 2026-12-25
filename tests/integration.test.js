// Integration tests: Meta answers → the page's loaders → calcs → drawings, in a DOM (jsdom) with the stand-in runtime;
// plus Meta's answer shapes and formulas, and the demo generator. Run: node --test
const test = require('node:test'), assert = require('node:assert/strict');
const {page, logic} = require('./harness');
const {EXPECT, CN} = require('./fixtures');
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, a + ' ≠ ' + b);
const kv = (w, sec, field) => w.document.querySelector('#' + sec + ' [data-draw="kv"][data-field="' + field + '"]');
const kpi = (w) => w.dash.data('kpi').data[0];

test('whole page builds from Meta answers with no errors in any loader, calc or drawing', async () => {
  const w = await page();
  assert.deepEqual([...w.dash.errors], []);
  for (const id of ['fcamps', 'fads', 'kpi', 'ftrend', 'budget', 'rules_p', 'rules_e', 'rules_d', 'facts_p', 'attrchk']) assert.equal(w.dash.data(id).status, 'ok', id);
});
test('KPIs with no filter equal the hand-worked totals (rates from totals, trials across every campaign)', async () => {
  const k = kpi(await page());
  for (const [f, v] of Object.entries(EXPECT)) if (typeof v === 'number') close(k[f], v, 1e-9);
  assert.equal(k.reach_mode, 'meta', 'no filter: the account’s own de-duplicated reach');
});
test('cards print the figures in Indian format with their definitions', async () => {
  const w = await page();
  assert.equal(kv(w, 't-perf-d', 'spend').textContent, '₹3,000'); assert.equal(kv(w, 't-perf-d', 'trials').textContent, '50'); assert.equal(kv(w, 't-perf-d', 'trial_cac').textContent, '₹60');
  assert.equal(kv(w, 't-perf-d', 'purchases').textContent, '15'); assert.equal(kv(w, 't-perf-d', 'roas').textContent, '0.74'); assert.equal(kv(w, 't-perf-d', 't2p').textContent, '30.0%');
  assert.equal(kv(w, 't-del-d', 'reach').textContent, '95,000');
  const t = kv(w, 't-perf-d', 'purchases'); assert.match(t.title, /omni_purchase/); assert.equal(t.tabIndex, 0);
});
test('previous period: % change from totals; a zero previous value says so instead of dividing', async () => {
  const w = await page(); const k = kpi(w);
  close(k.chg_spend, 3000 / 2500 - 1); close(k.chg_trials, 50 / 40 - 1); assert.equal(k.chg_purchases, null);
  const kd = (f) => w.document.querySelector('#t-perf-d [data-draw="kd"][data-k="' + f + '"]').textContent;
  assert.match(kd('spend'), /20\.0%/); assert.match(kd('purchases'), /previous period: 0/);
});
test('two campaigns ticked: reach is summed and tagged; one campaign: Meta’s own value', async () => {
  let w = await page({params: {campaign: ['c1', 'c2']}});
  assert.equal(kpi(w).reach, 110000); assert.equal(kpi(w).reach_mode, 'sum'); assert.match(kv(w, 't-del-d', 'reach').textContent, /1,10,000.*sum of 2/);
  close(kpi(w).frequency, 200000 / 110000);
  w = await page({params: {campaign: ['c1']}}); assert.deepEqual([kpi(w).reach, kpi(w).frequency, kpi(w).reach_mode], [60000, 1.666667, 'meta']);
});
test('a campaign with no delivery: actions show n/a (not reported), not 0', async () => {
  const w = await page({params: {campaign: ['c3']}});
  assert.equal(kpi(w).purchases, null); assert.equal(kpi(w).installs, null); assert.equal(kv(w, 't-perf-d', 'purchases').textContent, 'n/a');
  assert.match(kv(w, 't-perf-d', 'purchases').title, /^Not available/); assert.equal(kpi(w).spend, 0);
});
test('ads combined across campaigns by name; per campaign shows one row each; ad filter by name', async () => {
  let w = await page();
  const fa = [...w.dash.data('fads').data]; const n10 = fa.find((a) => a.name === 'Notely_android|NT010');
  assert.equal(fa.length, 3); assert.deepEqual([n10.spend, n10.trials, n10.campaign_short, n10.n_ids, n10.result_type, n10.results, n10.label], [2100, 50, '2 campaigns', 2, 'Mixed', null, 'Average']);
  const rows = w.document.querySelectorAll('tbody[data-t="ads"] tr'); assert.equal(rows.length, 3);
  w = await page({params: {adg: 'id'}}); assert.equal(w.dash.data('fads').data.length, 4);
  w = await page({params: {ad: ['Notely_android|NT010']}}); assert.equal(kpi(w).spend, 2100); assert.equal(kpi(w).trials, 50); assert.equal(kpi(w).trials_derived, 30, 'only the ad whose campaign does not optimise for trials is derived');
  assert.match(kv(w, 't-perf-d', 'trials').title, /30 of them are derived/);
});
test('ad filter options list each ad once with its campaign count; chips stay one per filter', async () => {
  const w = await page({params: {ad: ['Notely_android|NT010', 'Notely_android|NT006', 'Notely_android|NT005']}});
  const opts = [...w.document.querySelectorAll('details[data-p="ad"] .ms-list label')].map((l) => l.textContent);
  assert.deepEqual(opts, ['NT005 · Notely_android|NT005', 'NT006 · Notely_android|NT006', 'NT010 · Notely_android|NT010 · 2 campaigns']);
  const chips = [...w.document.querySelectorAll('[data-draw="chips"] .fchip-l')].map((c) => c.textContent); assert.deepEqual(chips, ['Ad: 3 selected']);
  assert.match(w.document.querySelector('[data-draw="fsum"] .fsum-t').textContent, /Ad: 3 selected/);
});
test('old links that saved ad IDs are switched to ad names', async () => {
  const w = await page({params: {ad: ['1201', '1202']}});
  assert.deepEqual([...w.dash.params().ad], ['Notely_android|NT010']);
});
test('ticking an option keeps the list open (a redraw must not close it)', async () => {
  const w = await page(); const box = w.document.querySelector('details[data-p="campaign"]');
  box.open = true; box.dispatchEvent(new w.Event('toggle'));
  const cb = box.querySelector('.ms-list input'); cb.checked = true; cb.dispatchEvent(new w.Event('change'));
  const box2 = w.document.querySelector('details[data-p="campaign"]'); assert.equal(box2.open, true); assert.equal(w.dash.params().campaign.length, 1);
});
test('stories: sentences use the same numbers as the cards, with the right caveats', async () => {
  const w = await page({params: {campaign: ['c1', 'c2']}});
  const ins = (k) => w.document.querySelector('[data-draw="ins"][data-k="' + k + '"]').textContent;
  assert.match(ins('ps5'), /20\.0%.*30\.0%.*not the same people/s); assert.match(ins('ds1'), /summed across the selection, not de-duplicated/);
  assert.match(ins('es1'), /grouped count/);
});
test('suggestions quote the thresholds in use, and editing a threshold changes labels and rules', async () => {
  let w = await page(); const scale = () => [...w.dash.data('rules_p').data].find((r) => r.id === 'scale'), label = () => [...w.dash.data('fads').data].find((a) => a.name === 'Notely_android|NT010').label;
  // NT010 delivers in the purchase campaign only: ₹1,500 ÷ 8 = ₹187.5 a purchase against the campaign's ₹2,000 ÷ 10 = ₹200
  assert.equal(label(), 'Average'); assert.equal(scale(), undefined);
  w = await page({params: {better: 0.95}}); assert.equal(label(), 'Better'); assert.match(scale().text, /₹188 per purchase \(campaign average ₹200\)/); assert.match(scale().rule, /0\.95× the average/);
});
test('registry table and account facts render from the one metric list', async () => {
  const w = await page(); const reg = w.document.querySelector('[data-draw="reg"]');
  assert.ok(reg.querySelectorAll('tbody tr').length >= 40); assert.match(reg.textContent, /Asia\/Calcutta/); assert.match(reg.textContent, /7d_click/); assert.match(reg.textContent, /Graph API version: not available/);
});
test('mixed attribution among ad sets puts a warning in the scope note', async () => {
  const {ANSWERS} = require('./fixtures'); const a = {...ANSWERS};
  const sets = JSON.parse(JSON.parse(a.adsets[0]).ad_entities); sets[1].attribution_setting = '1d_click'; a.adsets = [JSON.stringify({ad_entities: JSON.stringify(sets)}), {level: 'adset'}];
  const w = await page({answers: a}); assert.match(w.document.querySelector('[data-draw="scopenote"]').textContent, /different attribution settings \(1d_click, 7d_click\)/);
});

// ---- Meta answer shapes and Meta's own formulas (invented figures) ----
// Rows in the shape the Meta Ads API returns, with its reported ctr / cpc / cpm / cost_per_* fields worked out by hand,
// so the page's calculated rates can be compared with what Meta would show.
const META_ROWS = [
  {id: '9001', name: 'META|CBO|IN|EN|android|app|subs|Alpha_Notely|purchase|Dec 1', amount_spent: {value: '8000', unit: 'INR'}, impressions: '200000', clicks: '800', link_click: '640', reach: '125000', frequency: '1.6',
    ctr: '0.4%', cpc: {value: '10'}, cpm: {value: '40'}, cost_per_link_click: {value: '12.5'}, video_thruplay_watched_actions: '6400', cost_per_thruplay: {value: '1.25'}, omni_purchase: null},
  {id: '9002', name: 'META|CBO|IN|EN|android|app|subs|Beta_Notely|purchase|Dec 1', amount_spent: {value: '15000', unit: 'INR'}, impressions: '120000', clicks: '1000', link_click: '750', reach: '96000', frequency: '1.25',
    ctr: '0.83%', cpc: {value: '15'}, cpm: {value: '125'}, cost_per_link_click: {value: '20'}, video_thruplay_watched_actions: '10000', cost_per_thruplay: {value: '1.5'},
    omni_purchase: '20', omni_purchase_values: {value: '4000'}, cost_per_omni_purchase: {value: '750'}, purchase_roas: '0.266667'},
  {id: '9003', name: 'META|CBO|IN|EN|android|app|subs|Idle_Notely|purchase|Dec 1', amount_spent: {value: '0'}, impressions: '0', clicks: '0', link_click: null, reach: '0', frequency: '0', omni_purchase: null,
    results: {indicator: 'actions:omni_purchase', value: 'Not available'}, cost_per_result: {value: 'Not available (Purchases)'}},
  {id: '9004', name: 'META|CBO|IN|EN|android|app|subs|Stopped_Notely|purchase|Dec 1', amount_spent: {value: '0'}, impressions: '0', clicks: '0', link_click: null, reach: '0', frequency: '0', mobile_app_install: '5', omni_purchase: '12', omni_purchase_values: {value: '2400'},
    results: {indicator: 'actions:omni_purchase', values: [{attribution_windows: ['default'], value: '12'}]}, cost_per_result: {value: '0', conversion_type: 'Purchases'}},
];
const META_RAW = JSON.stringify({ad_entities: JSON.stringify(META_ROWS)});
test('page formulas reproduce hand-worked ctr, cpc, cpm, cost per link click, cost per ThruPlay, cost per purchase, ROAS and frequency', async () => {
  const L = logic(); const rows = (await L.ctx.metaLoader({answer: META_RAW, args: {level: 'campaign'}})).data;
  const money = (x) => (x && typeof x === 'object' ? +x.value : x == null ? null : +x); let checked = 0;
  for (const r of rows) {
    const m = META_ROWS.find((x) => x.id === r.id); const q = L.G.ratios({...r, cpthru: undefined});
    if (!r.impressions) { assert.equal(q.ctr_link, null); continue; }
    close(+(q.ctr_all * 100).toFixed(2), parseFloat(m.ctr), 0.006); close(+q.cpc_all.toFixed(2), money(m.cpc), 0.006); close(+q.cpm.toFixed(2), money(m.cpm), 0.006);
    close(+q.cpc_link.toFixed(2), money(m.cost_per_link_click), 0.006); close(+(r.spend / r.thruplays).toFixed(2), money(m.cost_per_thruplay), 0.006); close(r.impressions / r.reach, +m.frequency, 2e-6);
    if (m.omni_purchase) { close(+q.purchase_cac.toFixed(2), money(m.cost_per_omni_purchase), 0.006); close(q.roas, +m.purchase_roas, 2e-6); } else assert.equal(r.purchases, null);
    checked++;
  }
  assert.equal(checked, 2);
});
test('Meta’s “Not available” shapes are not reported (not 0); a stopped campaign’s credited purchases are kept and charted', async () => {
  const L = logic(); const rows = (await L.ctx.metaLoader({answer: META_RAW, args: {level: 'campaign', action_attribution_windows: ['default']}})).data;
  const by = (s) => rows.find((r) => r.name.includes(s));
  assert.equal(by('Idle').results, null); assert.equal(by('Idle').cost_per_result, null); assert.equal(by('Idle').purchases, null);
  assert.deepEqual([by('Stopped').spend, by('Stopped').purchases, by('Stopped').results, by('Stopped').installs], [0, 12, 12, 5]);
  const {ANSWERS} = require('./fixtures'); const w = await page({answers: {...ANSWERS, camps: [META_RAW, {level: 'campaign'}]}});
  assert.equal(kpi(w).purchases, 32);
  const cats = [...w.document.querySelectorAll('#c-p_topcamp svg text')].map((x) => x.textContent); assert.ok(cats.includes('Stopped_Notely'));
  assert.deepEqual([...w.dash.errors], []);
});

// ---- the demo account (what visitors see) ----
test('demo data: same dates give the same answers, and the levels add up', async () => {
  const w = await page({answers: null}); const D = w.DEMO, p = {...w.dash.params()};
  assert.equal(JSON.stringify(D.answers(p)), JSON.stringify(D.answers(p)), 'deterministic');
  const d = (id) => [...w.dash.data(id).data]; const sum = (rows, k) => rows.reduce((s, r) => s + (+r[k] || 0), 0);
  const camps = d('camps'), ads = d('ads'), acct = d('acct')[0];
  close(sum(camps, 'spend'), acct.spend, 1); close(sum(ads, 'spend'), acct.spend, 1);
  for (const k of ['impressions', 'installs', 'purchases', 'link_clicks']) assert.ok(Math.abs(sum(camps, k) - acct[k]) <= camps.length, k);
  const hours = JSON.parse(JSON.parse(D.answers(p).hourly[0]).ad_entities).map((r) => +r.amount_spent.value);
  assert.ok(Math.min(...hours) > 0, 'every hour spends something, never a negative amount: ' + Math.min(...hours));
  assert.ok(Math.abs(hours.reduce((a, b) => a + b, 0) - acct.spend) < 5, 'the hours add up to the account spend');
  assert.ok(acct.reach < sum(camps, 'reach'), 'account reach is de-duplicated, so below the campaigns’ sum');
  assert.deepEqual([...w.dash.errors], []);
});
test('suggestions: costly campaigns come first, and only what is delivering is scaled or paused', async () => {
  const w = await page({answers: null}); const d = (id) => [...w.dash.data(id).data]; const rs = d('rules_p');
  assert.equal(rs[0].id, 'camp'); assert.match(rs[0].text, /PurchaseScale_Notely: ₹[\d,]+ per purchase/);
  const sc = rs.find((r) => r.id === 'scale'); assert.ok(sc && !/PurchaseScale|Retarget/.test(sc.text), 'never scale an ad inside a campaign that is itself too expensive');
  assert.ok(d('ads').some((a) => a.delivery === 'inactive' && a.spend > 0), 'the demo has ads that were switched off part-way');
  const y = w.DEMO.add(w.DEMO.today(), -1); w.dash.setParams({since: y, until: y}); await new Promise((r) => setTimeout(r, 200));
  for (const a of d('ads')) if (a.delivery === 'inactive') assert.equal(a.spend, 0, a.name + ' is off, so it spends nothing');
  w.dash.setParams({cstatus: ['PAUSED']}); for (const r of d('rules_p')) assert.ok(!['camp', 'scale', 'review'].includes(r.id), 'nothing to scale or pause among stopped campaigns: ' + r.id);
  w.dash.setParams({cstatus: null, campaign: ['nope']}); await new Promise((r) => setTimeout(r, 50));
  assert.match(w.document.querySelector('.attn [data-k="rules_p"]').textContent, /No data for this selection/);
});
test('an ad filter with a platform filter: cards keep the ad’s own figures and the note says platform is ignored', async () => {
  const w = await page(); await w.dash.setParams({ad: ['Notely_android|NT010']}); const want = kv(w, 't-perf-d', 'spend').textContent;
  await w.dash.setParams({platform: ['facebook']}); assert.equal(kv(w, 't-perf-d', 'spend').textContent, want); assert.match(w.document.querySelector('[data-draw="scopenote"]').textContent, /Platform is ignored/);
});
test('a real adapter: promises, paged answers and slow replies work; a missing or failed answer is an error, never zero', async () => {
  const w = await page({answers: null}); const D = w.DEMO, sync = D.answers, spend = () => w.dash.data('kpi').data[0].spend, T = D.today(); const s30 = spend();
  const wk = {since: D.add(T, -6), until: T, psince: D.add(T, -13), puntil: D.add(T, -7)}, mo = {since: D.add(T, -29), until: T, psince: D.add(T, -59), puntil: D.add(T, -30)};
  // ads arrive in two pages, everything arrives late, and the 30-day answer arrives after the newer 7-day one
  let rest; D.answers = async (p) => { const A = sync(p), rows = JSON.parse(JSON.parse(A.ads[0]).ad_entities); rest = rows.slice(5);
    A.ads = [JSON.stringify({ad_entities: JSON.stringify(rows.slice(0, 5)), pagination: {next_cursor: 'p2'}}), {level: 'ad'}]; await new Promise((r) => setTimeout(r, p.since === mo.since ? 150 : 10)); return A; };
  D.call = async (tool, args) => { assert.equal(args.cursor, 'p2'); return JSON.stringify({ad_entities: JSON.stringify(rest)}); };
  await w.dash.setParams(wk); const s7 = spend(); assert.ok(s7 > 0 && s7 < s30); close([...w.dash.data('ads').data].reduce((s, a) => s + a.spend, 0), s7, 1);
  const slow = w.dash.setParams(mo), quick = w.dash.setParams(wk); await Promise.all([slow, quick]); assert.equal(spend(), s7, 'the newer request wins'); assert.deepEqual([...w.dash.errors], []);
  const quiet = w.console.error; w.console.error = () => {};
  D.answers = async (p) => { const A = sync(p); delete A.camps; return A; }; await w.dash.setParams(mo); assert.equal(w.dash.data('camps').status, 'error'); assert.equal(kv(w, 't-perf-d', 'spend').textContent, '—');
  D.answers = async () => { throw new Error('offline'); }; await w.dash.setParams(wk); assert.equal(w.dash.data('kpi').status, 'error'); w.console.error = quiet;
});
test('demo data: breakdowns differ from each other but keep the account’s totals', async () => {
  const w = await page({answers: null}); const rows = w.dash.data('bd_place').data, acct = w.dash.data('acct').data[0];
  const g = w.G.group(rows, (r) => r.platform + r.placement).filter((x) => x.installs > 100); const cpi = g.map((x) => x.cpi);
  assert.ok(Math.max(...cpi) > 1.3 * Math.min(...cpi), 'placements have different costs per install');
  for (const id of ['bd_place', 'bd_demo', 'bd_region', 'bd_country', 'bd_device', 'hourly']) for (const k of ['spend', 'impressions', 'installs', 'link_clicks', 'purchases', 'value']) {
    const s = w.dash.data(id).data.reduce((a, r) => a + (r[k] || 0), 0); close(s, acct[k], k === 'value' ? 1 : 0.5); }
});
test('what needs attention: at most three suggestions with their rules, and none of the “nothing to do” notes', async () => {
  const w = await page({answers: null});
  for (const k of ['rules_p', 'rules_e', 'rules_d']) { const el = w.document.querySelector('.attn [data-k="' + k + '"]'); const rs = [...el.querySelectorAll('.rule')];
    assert.ok(rs.length >= 1 && rs.length <= 3, k); for (const r of rs) { assert.match(r.textContent, /Rule: /); assert.ok(!r.classList.contains('flat'), k); } }
});
test('CSV: every column, the sort and search on screen, blanks for n/a, and names can’t run as formulas', async () => {
  const w = await page(); const lines = () => w.tableCsv('ads').split('\r\n');
  const head = lines()[0].split(','); assert.equal(head[0], 'name'); assert.ok(head.includes('roas'));
  assert.equal(lines().length - 1, w.document.querySelectorAll('tbody[data-t="ads"] tr').length, 'same rows as the table');
  assert.ok(!w.tableCsv('ads').includes('n/a'));
  const row = w.dash.data('fads').data[0]; row.name = '=HYPERLINK("x","y")'; assert.ok(w.tableCsv('ads').includes('"\'=HYPERLINK(""x"",""y"")"'));
});
test('demo data reacts to the date range and the attribution window', async () => {
  const w = await page({answers: null}); const spend = () => w.dash.data('kpi').data[0].spend; const res = () => w.dash.data('camps').data.reduce((s, c) => s + (c.results || 0), 0);
  const s0 = spend(), r0 = res(), T = w.DEMO.today();
  await w.dash.setParams({attr: '1d_click'}); assert.ok(res() < r0, '1-day click credits fewer results than 7-day click');
  await w.dash.setParams({since: w.DEMO.add(T, -6), until: T, psince: w.DEMO.add(T, -13), puntil: w.DEMO.add(T, -7)}); assert.ok(spend() < s0, '7 days cost less than 30');
  assert.deepEqual([...w.dash.errors], []);
});
