// Unit tests: each helper and rule on its own, with hand-worked inputs. Run: node --test
const test = require('node:test'), assert = require('node:assert/strict');
const {logic} = require('./harness');
const L = logic(); const {G, calcs, setP} = L; const W = L.ctx;
const load = async (rows, level, attr = 'default') => (await W.metaLoader({answer: JSON.stringify({ad_entities: JSON.stringify(rows)}), args: {level, action_attribution_windows: [attr]}, call: async () => { throw new Error('no page'); }})).data;
const J = (x) => JSON.parse(JSON.stringify(x)); // values from the vm realm, compared by content
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, a + ' ≠ ' + b);

test('loader: money, counts and names are parsed from Meta’s shapes', async () => {
  const [r] = await load([{id: '1', name: 'META|CBO|IN|EN|android|app|subs|TrialScale_Notely|purchase|Dec 1', amount_spent: {value: '8250.5', unit: 'INR'}, impressions: '204300', clicks: '812', link_click: '640', reach: '131500', frequency: '1.553612'}], 'campaign');
  assert.equal(r.spend, 8250.5); assert.equal(r.impressions, 204300); assert.equal(r.link_clicks, 640); assert.equal(r.campaign_short, 'TrialScale_Notely'); assert.equal(r.campaign_id, '1'); assert.equal(r.frequency, 1.553612);
});
test('loader: an action Meta leaves out is not reported (null), an explicit 0 stays 0', async () => {
  const [r] = await load([{id: '5', amount_spent: {value: '50'}, impressions: '900', clicks: '0', link_click: '0', omni_purchase: null}], 'ad');
  assert.equal(r.link_clicks, 0); assert.equal(r.clicks, 0); assert.equal(r.purchases, null); assert.equal(r.installs, null); assert.equal(r.shares, null); assert.equal(r.avg_watch, null);
});
test('loader: trials — Meta count first, then trial results, then spend ÷ cost per trial (flagged), else not reported', async () => {
  const [c] = await load([{id: '1', amount_spent: {value: '6000'}, 'conversions:start_trial_mobile_app': '24', 'cost_per_conversion:start_trial_mobile_app': '250', results: {indicator: 'actions:omni_purchase', values: [{attribution_windows: ['default'], value: '19'}]}}], 'campaign');
  assert.deepEqual([c.trials, c.trials_derived, c.results, c.result_type], [24, 0, 19, 'Purchases']);
  const [d] = await load([{id: '2', amount_spent: {value: '12000'}, 'cost_per_conversion:start_trial_mobile_app': '363.636364'}], 'ad');
  assert.deepEqual([d.trials, d.trials_derived], [33, 33]);
  const [t] = await load([{id: '3', amount_spent: {value: '10'}, results: {indicator: 'actions:start_trial_mobile_app', values: [{attribution_windows: ['default'], value: '4'}, {attribution_windows: ['1d_click'], value: '2'}]}}], 'ad', '1d_click');
  assert.equal(t.trials, 4, 'trials keep the ad set’s own window even when the results window picker changes'); assert.equal(t.results, 2);
  const [z] = await load([{id: '4', amount_spent: {value: '0'}, 'cost_per_conversion:start_trial_mobile_app': '0'}], 'ad'); assert.equal(z.trials, null);
  const [n] = await load([{id: '6', amount_spent: {value: '100'}}], 'ad'); assert.equal(n.trials, null);
});
test('loader: action breakdowns become one row per value; promo IDs come from the ad name', async () => {
  const rows = await load([{id: '6', amount_spent: {value: '1'}, 'link_click:mobile_app': '3', 'link_click:desktop': '1'}], 'campaign');
  assert.deepEqual(J(rows.map((x) => [x.action, x.link_clicks])), [['mobile_app', 3], ['desktop', 1]]);
  const [a] = await load([{id: '7', name: 'Notely_android|NT010'}], 'ad'); assert.equal(a.promo_id, 'NT010');
});
test('loader: errors and pagination', async () => {
  await assert.rejects(W.metaLoader({answer: JSON.stringify({error: {message: 'rate limited'}}), args: {}}), /rate limited/);
  await assert.rejects(W.metaLoader({answer: 'not json at all', args: {}}), /not json/);
  let pages = 0; const call = async (_t, a) => { pages++; return JSON.stringify({ad_entities: JSON.stringify([{id: 'p' + pages}]), pagination: pages < 3 ? {next_cursor: 'x'} : {}}); };
  const r = await W.metaLoader({answer: JSON.stringify({ad_entities: JSON.stringify([{id: 'p0'}]), pagination: {next_cursor: 'x'}}), args: {level: 'ad'}, call});
  assert.deepEqual(J(r.data.map((x) => x.id)), ['p0', 'p1', 'p2', 'p3']); assert.equal(r.truncated, false);
});
test('G.div: null numerator or zero/absent denominator gives null, never 0% or Infinity', () => {
  assert.equal(G.div(null, 5), null); assert.equal(G.div(undefined, 5), null); assert.equal(G.div(0, 5), 0); assert.equal(G.div(5, 0), null); assert.equal(G.div(5, null), null); assert.equal(G.div(6, 3), 2);
});
test('G.sum: totals only what was reported; all-missing stays null; spend rounds to paise', () => {
  assert.equal(G.sum([{purchases: null}, {purchases: null}]).purchases, null);
  assert.equal(G.sum([{purchases: null}, {purchases: 4}]).purchases, 4);
  assert.equal(G.sum([{spend: 0.1}, {spend: 0.2}]).spend, 0.3);
  assert.equal(G.sum([]).spend, 0, 'no rows = 0, not null');
});
test('G.ratios: every rate from totals (not averaged), matching Meta’s formulas', () => {
  const r = G.ratios(G.sum([{spend: 100, impressions: 1000, link_clicks: 10, clicks: 20, installs: 5, trials: 2, purchases: 1, value: 149}, {spend: 300, impressions: 1000, link_clicks: 0, clicks: 10, installs: 15, trials: 6, purchases: 1, value: 149}]));
  assert.equal(r.cpc_link, 40); assert.equal(r.cpm, 200); assert.equal(r.ctr_link, 0.005); assert.equal(r.cpc_all, 400 / 30); assert.equal(r.cpi, 20); assert.equal(r.trial_cac, 50); assert.equal(r.purchase_cac, 200);
  close(r.roas, 0.745); assert.equal(r.trial_rate, 0.4); assert.equal(r.t2p, 0.25);
  assert.equal(G.ratios(G.sum([])).cpm, null);
});
test('G.group, G.sel, G.ok, G.on: multi-select filters (empty = all)', () => {
  assert.ok(G.ok({campaign: ['1', '2']}, 'campaign', '2')); assert.ok(!G.ok({campaign: ['1']}, 'campaign', '2')); assert.ok(G.ok({campaign: ''}, 'campaign', '9')); assert.ok(G.ok({}, 'campaign', 9));
  assert.deepEqual(J(G.sel({campaign: '5'}, 'campaign')), ['5']); assert.equal(G.on({campaign: []}, 'campaign'), false);
  const g = G.group([{k: 'a', spend: 1}, {k: 'b', spend: 2}, {k: 'a', spend: 3}], 'k');
  assert.deepEqual(J(g.map((x) => [x.key, x.n, x.spend])), [['a', 2, 4], ['b', 1, 2]]);
});
test('G.f: Indian number formats and n/a for missing', () => {
  assert.equal(G.f.inr(254321.4), '₹2,54,321'); assert.equal(G.f.inr2(9.87), '₹9.87'); assert.equal(G.f.int(1234567), '12,34,567'); assert.equal(G.f.pct(0.4537), '45.4%'); assert.equal(G.f.pct2(0.0055), '0.55%');
  assert.equal(G.f.inr(null), 'n/a'); assert.equal(G.f.int(Infinity), 'n/a'); assert.equal(G.f.inrs(150000), '₹1.5L'); assert.equal(G.f.inrs(25000000), '₹2.5Cr'); assert.equal(G.f.day('2026-12-05'), '5 Dec');
});
test('dates: inclusive day counts and previous period of the same length', () => {
  assert.equal(G.days('2026-11-10', '2026-12-09'), 30); assert.equal(G.addDays('2026-12-01', -1), '2026-11-30'); assert.equal(G.addDays('2026-12-31', 1), '2027-01-01');
  assert.match(G.today(), /^\d{4}-\d\d-\d\d$/);
});
test('reachOf: Meta’s value for one row; sum, impressions ÷ sum and plays-weighted time for several', () => {
  const one = W.reachOf([{impressions: 300, reach: 100, frequency: 2.9, avg_watch: 5, plays: 10}]);
  assert.deepEqual([one.reach, one.frequency, one.reach_mode], [100, 2.9, 'meta']);
  const two = W.reachOf([{impressions: 300, reach: 100, avg_watch: 5, plays: 10}, {impressions: 100, reach: 100, avg_watch: 2, plays: 30}, {impressions: 0, reach: 0}]);
  assert.deepEqual([two.reach, two.frequency, two.avg_watch, two.reach_mode, two.reach_n], [200, 2, 2.75, 'sum', 2]);
  assert.equal(W.reachOf([]).reach, null);
});
test('thresholds: defaults are the spec’s section 8 values and params override them', () => {
  setP({}); const T = W.TH();
  assert.deepEqual([T.min_impr, T.min_spend, T.min_installs, T.better, T.worse, T.min_conv, T.fun_inst, T.fun_cpi, T.fun_rate, T.rise, T.drop, T.plat, T.talk, T.freq_imp, T.freq_max, T.pl_inst, T.hr_inst, T.bud_util, T.rg_inst],
    [1000, 1000, 10, 0.8, 1.25, 3, 20, 1.1, 0.5, 1.2, 0.25, 1.5, 0.001, 1000, 3, 50, 30, 0.7, 50]);
  setP({worse: 2, better: ''}); assert.equal(W.TH().worse, 2); assert.equal(W.TH().better, 0.8, 'a blank box falls back to the default'); setP({});
  for (const k of Object.keys(W.THD)) assert.ok(W.THL[k], 'every threshold has an on-page label: ' + k);
});
test('metric registry: every card metric has a type, Meta field, how rows combine and a tooltip', () => {
  const cards = ['spend', 'impressions', 'reach', 'frequency', 'cpm', 'trials', 'trial_cac', 'purchases', 'purchase_cac', 'value', 'roas', 'link_clicks', 'ctr_link', 'cpc_link', 'outbound_clicks', 'clicks', 'ctr_all', 'cpc_all', 'installs', 'cpi', 'trial_rate', 't2p', 'engagement', 'er', 'cpe', 'thruplays', 'cpthru', 'reactions', 'comments', 'saves', 'shares', 'plays', 'plays3s', 'avg_watch', 'vcr', 'budget_active', 'utilisation', 'planned', 'ads_active'];
  for (const k of cards) { const m = W.METRICS[k]; assert.ok(m && m.type && m.api && m.agg && m.levels, 'registry entry for ' + k); assert.ok(W.metricTip(k).includes(m.label)); }
  assert.match(W.METRICS.reach.type, /estimated/); assert.match(W.METRICS.roas.note, /purchase_roas/);
});
test('scope: which filter groups are active, and which breakdown group wins', () => {
  setP({platform: ['facebook'], age: ['18-24']}); const s = W.scope(); assert.equal(s.used, 'place'); assert.deepEqual(J(s.ignored), ['age']);
  setP({ad: ['x']}); assert.equal(W.scope().lower, true);
  setP({ad: ['x'], platform: ['facebook']}); assert.equal(W.scope().used, null, 'breakdowns are per campaign: an ad filter wins'); assert.deepEqual(J(W.scope().ignored), ['platform']); setP({});
});
test('attribution check: mixed settings among ad sets that spent are flagged', () => {
  setP({}); const f = calcs.attrchk.fn;
  const r = f([{id: 'a', campaign_id: '1', spend: 5, attribution_setting: '7d_click'}, {id: 'b', campaign_id: '1', spend: 5, attribution_setting: '1d_click'}, {id: 'c', campaign_id: '1', spend: 0, attribution_setting: '28d_click'}], [{timezone: 'Asia/Calcutta'}])[0];
  assert.deepEqual([r.settings, r.mixed, r.timezone], ['1d_click, 7d_click', 1, 'Asia/Calcutta']);
  assert.equal(f([{id: 'a', campaign_id: '1', spend: 5, attribution_setting: '7d_click'}], [{}])[0].mixed, 0);
});
test('labels: Too early / Not performing / Better / Average vs the ad’s own campaign', () => {
  setP({}); const camps = [{id: '1', status: 'ACTIVE', objective: 'X'}];
  const ads = [{id: 'x', name: 'x', campaign_id: '1', spend: 2000, impressions: 5000, installs: 20, trials: null}, {id: 'y', name: 'y', campaign_id: '1', spend: 2000, impressions: 5000, installs: 20, trials: 10},
    {id: 'w', name: 'w', campaign_id: '1', spend: 10, impressions: 50, installs: 0, trials: 0}, {id: 'v', name: 'v', campaign_id: '1', spend: 3000, impressions: 5000, installs: 20, trials: 6}];
  const lab = Object.fromEntries(calcs.fads.fn(ads, [], camps).map((a) => [a.id, a.label]));
  // campaign average = 7010 / 16 = 438.1; y = 200 (≤ 0.8×) Better; v = 500 (between) Average; x no trials; w too small
  assert.deepEqual(lab, {x: 'Not performing', y: 'Better', w: 'Too early to say', v: 'Average'});
  setP({worse: 1.1}); assert.equal(calcs.fads.fn(ads, [], camps).find((a) => a.id === 'v').label, 'Not performing'); setP({});
});
test('labels: each campaign’s ads are judged on its own goal; a combined ad whose campaigns disagree is Mixed', () => {
  setP({}); const camps = [{id: 't', status: 'ACTIVE'}, {id: 'p', status: 'ACTIVE'}]; const base = {impressions: 5000, installs: 50, delivery: 'active'};
  const ads = [{...base, id: '1', name: 'A', campaign_id: 't', result_type: 'Trials', spend: 2000, trials: 20, purchases: 1}, {...base, id: '2', name: 'B', campaign_id: 't', result_type: 'Trials', spend: 2000, trials: 5, purchases: 9},
    {...base, id: '3', name: 'A', campaign_id: 'p', result_type: 'Purchases', spend: 6000, trials: 40, purchases: 3}, {...base, id: '4', name: 'C', campaign_id: 'p', result_type: 'Purchases', spend: 6000, trials: 2, purchases: 12}];
  // t averages ₹160 a trial: A 100 Better, B 400 Not performing. p averages ₹800 a purchase: A 2,000 Not performing, C 500 Better although it has 2 trials
  setP({adg: 'id'}); assert.deepEqual(Object.fromEntries(calcs.fads.fn(ads, [], camps).map((a) => [a.id, a.label])), {1: 'Better', 2: 'Not performing', 3: 'Not performing', 4: 'Better'});
  setP({}); const A = calcs.fads.fn(ads, [], camps).find((a) => a.name === 'A'); assert.equal(A.label, 'Mixed'); assert.equal(A.parts.length, 2); assert.equal(A.spend, 8000);
});
