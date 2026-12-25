// ===== dash.js — KPI cards, chart registry (dashboards + stories share it), explorer =====
dash.calc('bkpi', {
  title: 'Budget and delivery KPIs', description: 'Current daily budget of active entities in scope, planned spend (daily budget × days run), utilisation (spend ÷ planned) and how many ads are delivering.', inputs: ['budget', 'fads'],
  fn: (budget, fads) => {
    const div = (a, b) => (a === null || a === undefined || !b ? null : a / b); const wb = budget.filter((r) => r.daily_budget);
    const planned = wb.reduce((s, r) => s + (r.planned || 0), 0), spent = wb.reduce((s, r) => s + r.spend, 0);
    return [{budget_active: budget.filter((r) => r.status === 'ACTIVE').reduce((s, r) => s + (r.daily_budget || 0), 0), planned, budget_spend: spent, utilisation: div(spent, planned),
      ads_active: fads.filter((r) => r.delivery === 'active').length, ads_total: fads.length, ads_spend: fads.filter((r) => r.spend > 0).length}];
  },
});

// ---------- KPI cards ----------
const DIMOK = ['spend', 'impressions', 'reach', 'frequency', 'link_clicks', 'clicks', 'installs', 'purchases', 'value', 'engagement', 'plays', 'thruplays', 'reactions', 'comments', 'cpm', 'ctr_link', 'cpc_link', 'roas', 'er', 'cpe', 'trials', 'trial_cac', 'purchase_cac', 'cpi', 'vcr', 'p100', 'trial_rate', 't2p', 'ctr_all', 'cpc_all'];
const dimOn = () => !!window.scope().used;
// card tooltips come from the one metric registry in core.js (METRICS)
const DEF = Object.fromEntries(Object.keys(window.METRICS).map((k) => [k, metricTip(k)]));
const SUMNOTE = {reach: (n) => 'Several are in scope, so this is the sum of their ' + n + ' Meta reach values: people reached by more than one are counted more than once.',
  frequency: (n) => 'Several are in scope, so this is impressions ÷ the summed reach of ' + n + ' rows (reads low when audiences overlap).',
  avg_watch: (n) => 'Several are in scope, so this is the plays-weighted average of ' + n + ' Meta values.'};
// keep a value's definition box inside the page: shift it left near the right edge, flip it above near the bottom
window.placeTip = (el) => {
  const r = el.getBoundingClientRect(), g = (el.closest('.gx') || document.body).getBoundingClientRect();
  const lo = Math.max(8, g.left + 8), hi = Math.min(window.innerWidth, g.right) - 8, w = Math.max(200, Math.min(340, window.innerWidth * 0.8, hi - lo));
  let x = 0; if (r.left + w > hi) x = hi - w - r.left; if (r.left + x < lo) x = lo - r.left;
  el.style.setProperty('--tip-x', Math.round(x) + 'px'); el.style.setProperty('--tip-w', Math.round(w) + 'px');
  const below = window.innerHeight - r.bottom; el.classList.toggle('tip-up', below < 240 && r.top > below);
};
dash.draw('kv', (el) => {
  const k = el.dataset.field, fmt = el.dataset.fmt || 'int';
  if (['budget_active', 'utilisation', 'ads_active', 'planned'].includes(k)) { const d = dash.data('bkpi'); if (d.status === 'loading') return; el.classList.remove('dash-skeleton'); el.textContent = d.status === 'ok' ? G.f[fmt](d.data[0][k]) : '—'; el.title = DEF[k] || ''; return; }
  const src = dimOn() && DIMOK.includes(k) ? 'kpidim' : 'kpi'; el.dataset.source = src;
  const d = dash.data(src); if (d.status === 'loading') return; el.classList.remove('dash-skeleton');
  if (d.status !== 'ok' || !d.data[0]) { el.textContent = '—'; return; }
  const row = d.data[0]; const v = dimOn() && !DIMOK.includes(k) ? null : row[k];
  el.textContent = G.f[fmt](v);
  let t = DEF[k] || '';
  if (SUMNOTE[k] && row.reach_mode === 'sum' && !G.nn(v)) { t += ' ' + SUMNOTE[k](row.reach_n); const s = document.createElement('small'); s.className = 'sumtag'; s.textContent = 'sum of ' + row.reach_n; el.append(s); }
  if (k === 'trials' && row.trials_derived > 0) t += ' In this scope ' + G.f.int(row.trials_derived) + ' of them are derived that way.';
  el.title = G.nn(v) ? 'Not available: ' + (dimOn() && !DIMOK.includes(k) ? 'Meta can’t give this with audience/platform filters.' : (METRICS[k] || {}).type === 'Calculated' || (METRICS[k] || {}).type === 'Dashboard-derived' ? 'its denominator is 0 or one side wasn’t reported by Meta for this selection.' : 'Meta returned no value for this in the selected scope (Meta leaves out actions with no events, so usually none were recorded).') + ' ' + t : t;
  el.tabIndex = 0; // keyboard and touch users can focus a value to read its definition
  if (!el.dataset.tipwired) { el.dataset.tipwired = '1'; el.addEventListener('focus', () => placeTip(el)); }
});
dash.draw('kd', (el) => {
  el.replaceChildren();
  if (dash.params().cmp === 'off') return;
  const d = dash.data('kpi'); if (d.status !== 'ok' || !d.data[0]) return;
  const k = el.dataset.k, c = d.data[0]['chg_' + k];
  if (dimOn() || G.nn(c)) { const zero = !dimOn() && d.data[0]['prev_' + k] === 0; const s = document.createElement('span'); s.className = 'delta flat';
    s.textContent = zero ? 'previous period: 0' : 'vs prev: n/a'; s.title = zero ? 'Nothing in the previous period of the same length, so there is no % change.' : dimOn() || window.scope().lower ? 'Comparison works with date and campaign-level filters.' : 'No comparison: one of the two periods has no reported value for this.'; el.append(s); return; }
  const good = el.dataset.dir === 'up' ? c > 0 : el.dataset.dir === 'down' ? c < 0 : null;
  const s = G.mark('span', 'kpi', 'chg_' + k, (c > 0 ? '▲ ' : c < 0 ? '▼ ' : '') + Math.abs(c * 100).toFixed(1) + '%');
  s.className = 'delta ' + (Math.abs(c) < 0.005 ? 'flat' : good === null ? 'flat' : good ? 'good' : 'bad');
  s.title = 'vs previous ' + G.f[el.dataset.fmt || 'int'](d.data[0]['prev_' + k]);
  const p = document.createElement('span'); p.className = 'muted'; p.textContent = ' vs previous ' + G.f[el.dataset.fmt || 'int'](d.data[0]['prev_' + k]);
  el.append(s, p);
});

// ---------- chart registry ----------
const xf = () => { const g = dash.params().tgrain || 'day'; return g === 'quarter' ? (d) => d : g === 'month' ? G.f.mon : g === 'week' ? (d) => 'Wk ' + G.f.day(d) : G.f.day; };
const partial = (r) => r.period === G.today();
const tsBase = (rows, prev, aria) => ({x: 'period', xfmt: xf(), prev: dash.params().cmp === 'off' ? [] : prev, partial, aria, xl: {day: 'Day', week: 'Week starting', month: 'Month', quarter: 'Quarter'}[dash.params().tgrain || 'day']});
// campaigns with delivery, or with trials, purchases or installs credited in the dates (Meta credits clicks from up to 7 days earlier, so a paused campaign can still report them)
const camRows = () => dash.data('fcamps').data.filter((c) => c.spend > 0 || c.impressions > 0 || c.trials > 0 || c.purchases > 0 || c.installs > 0);
const fx = {r: G.f.inr, r2: G.f.inr2, i: G.f.int, p: G.f.pct, p2: G.f.pct2, x: G.f.x2, s: G.f.sec};
window.CH = {
  // ---- Performance ----
  p_trend: {src: ['ftrend', 'ftrend_prev'], draw: (el) => { const r = dash.data('ftrend').data;
    if (!C.state(el, 'ok', !r.length)) return;
    C.ts(el, r, {...tsBase(r, dash.data('ftrend_prev').data, 'Spend bars and purchase value line by period'), yl: 'Spend (₹)', yr: 'Purchase value (₹)', prevKey: 'spend', prevLabel: 'Spend, previous period', prevFmt: fx.r,
      series: [{key: 'spend', label: 'Spend', type: 'bar', fmt: fx.r, tick: G.f.inrs}, {key: 'value', label: 'Purchase value', type: 'line', axis: 'r', fmt: fx.r, tick: G.f.inrs}], extra: [{key: 'roas', label: 'ROAS', fmt: fx.x}]}); }},
  p_clicks: {src: ['ftrend', 'ftrend_prev'], draw: (el) => { const r = dash.data('ftrend').data; if (!C.state(el, 'ok', !r.length)) return;
    C.ts(el, r, {...tsBase(r, dash.data('ftrend_prev').data, 'Link clicks and outbound clicks by period'), yl: 'Clicks', prevKey: 'link_clicks', prevLabel: 'Link clicks, previous period', prevFmt: fx.i,
      series: [{key: 'link_clicks', label: 'Link clicks', type: 'area', fmt: fx.i}, {key: 'outbound_clicks', label: 'Outbound clicks', type: 'line', fmt: fx.i}], extra: [{key: 'clicks', label: 'Clicks (all)', fmt: fx.i}]}); }},
  p_ctrcpc: {src: ['ftrend'], draw: (el) => { const r = dash.data('ftrend').data; if (!C.state(el, 'ok', !r.length)) return;
    C.ts(el, r, {...tsBase(r, [], 'Link CTR and cost per link click by period'), yl: 'Link CTR', yr: 'CPC, link (₹)',
      series: [{key: 'ctr_link', label: 'Link CTR', type: 'line', fmt: fx.p2, tick: (v) => (v * 100).toFixed(1) + '%'}, {key: 'cpc_link', label: 'CPC (link)', type: 'line', axis: 'r', fmt: fx.r2, tick: (v) => '₹' + v}],
      extra: [{key: 'ctr_all', label: 'CTR (all clicks)', fmt: fx.p2}, {key: 'cpc_all', label: 'CPC (all clicks)', fmt: fx.r2}]}); }},
  p_camp: {src: ['fcamps'], draw: (el) => { const r = camRows().map((c) => ({...c, cn: c.campaign_short || c.name})); if (!C.state(el, 'ok', !r.length)) return;
    C.gbar(el, r, {cat: 'cn', rot: true, h: 300, yl: '₹', tick: G.f.inrs, aria: 'Spend and purchase value by campaign', series: [{key: 'spend', label: 'Spend', fmt: fx.r}, {key: 'value', label: 'Purchase value', fmt: fx.r}],
      extra: [{key: 'trials', label: 'Trials', fmt: fx.i}, {key: 'purchases', label: 'Purchases', fmt: fx.i}, {key: 'roas', label: 'ROAS', fmt: fx.x}, {key: 'link_clicks', label: 'Link clicks', fmt: fx.i}, {key: 'ctr_link', label: 'Link CTR', fmt: fx.p2}]}); }},
  p_topcamp: {src: ['fcamps'], draw: (el) => { const r = camRows().filter((c) => c.trials > 0 || c.purchases > 0).sort((a, b) => b.trials - a.trials).slice(0, 10).map((c) => ({...c, cn: c.campaign_short || c.name})); if (!C.state(el, 'ok', !r.length && 'No campaign has trials or purchases in this range.')) return;
    C.gbar(el, r, {cat: 'cn', rot: true, h: 300, yl: 'Count', aria: 'Trials and purchases by campaign', series: [{key: 'trials', label: 'Trials started', fmt: fx.i}, {key: 'purchases', label: 'Purchases', fmt: fx.i}],
      extra: [{key: 'trial_cac', label: 'Cost per trial', fmt: fx.r}, {key: 'purchase_cac', label: 'Cost per purchase', fmt: fx.r}, {key: 'spend', label: 'Spend', fmt: fx.r}, {key: 'result_type', label: 'Optimised for', fmt: (v) => v || 'n/a'}]}); }},
  p_funnel: {src: ['kpi'], draw: (el) => { const k = dash.data('kpi').data[0]; if (!C.state(el, 'ok', !k)) return;
    C.funnel(el, [{label: 'Impressions', value: k.impressions}, {label: 'Link clicks', value: k.link_clicks}, {label: 'App installs', value: k.installs}, {label: 'Trials started', value: k.trials}, {label: 'Purchases', value: k.purchases}].map((s) => ({...s, na: G.nn(s.value)})), {aria: 'Funnel from impressions to purchases'}); }},
  p_eff: {src: ['fads'], draw: (el) => { const r = dash.data('fads').data.filter((a) => a.label !== 'Too early to say' && a.cpc_link && a.trial_cac).map((a) => ({...a, cpr: a.trial_cac}));
    if (!C.state(el, 'ok', !r.length && 'No ad past the minimum sample.')) return;
    const L = {Better: 'var(--color-ok)', 'Not performing': 'var(--color-bad)', Average: C.col(0), Mixed: 'var(--color-warn)'};
    C.scatter(el, r, {x: 'cpc_link', y: 'cpr', r: 'spend', color: (a) => L[a.label], xl: 'Cost per link click (₹)', yl: 'Cost per trial (₹)', xtick: (v) => '₹' + v, ytick: G.f.inrs,
      legend: Object.entries(L).map(([label, color]) => ({label, color})), label: (a) => a.promo_id || a.name, annotate: (rs) => [...rs].sort((a, b) => a.cpr - b.cpr).filter((_, i, s) => i < 2 || i >= s.length - 2),
      tip: [[(a) => a.campaign_short, 'Campaign'], ['trials', 'Trials', fx.i], ['cpr', 'Cost per trial', fx.r], ['purchases', 'Purchases', fx.i], ['cpc_link', 'CPC (link)', fx.r2], ['spend', 'Spend', fx.r], [(a) => a.label, 'Label']], aria: 'Ads by cost per link click and cost per trial, sized by spend'}); }},
  p_budget: {src: ['budget'], draw: (el) => { const r = dash.data('budget').data.filter((b) => b.daily_budget && (b.spend > 0 || b.status === 'ACTIVE')).slice(0, 12).map((b) => ({...b, nm: (b.name || '').replace(/^[^|]*\|/, '')}));
    if (!C.state(el, 'ok', !r.length && 'No daily budgets in scope.')) return;
    C.gbar(el, r, {cat: 'nm', rot: true, h: 300, yl: '₹', tick: G.f.inrs, aria: 'Planned (daily budget × days) vs actual spend', series: [{key: 'planned', label: 'Planned (today’s daily budget × days run)', fmt: fx.r, color: 'var(--cds-chart-muted)'}, {key: 'spend', label: 'Actual spend', fmt: fx.r}],
      extra: [{key: 'daily_budget', label: 'Daily budget (current)', fmt: fx.r}, {key: 'days', label: 'Days run in range', fmt: fx.i}, {key: 'utilisation', label: 'Utilisation', fmt: fx.p}]}); }},
  // ---- Engagement ----
  e_trend: {src: ['ftrend', 'ftrend_prev'], draw: (el) => { const r = dash.data('ftrend').data; if (!C.state(el, 'ok', !r.length)) return;
    C.ts(el, r, {...tsBase(r, dash.data('ftrend_prev').data, 'Post engagement and engagement rate by period'), yl: 'Post engagements', yr: 'Engagement rate', prevKey: 'engagement', prevLabel: 'Engagements, previous period', prevFmt: fx.i,
      series: [{key: 'engagement', label: 'Post engagements', type: 'area', fmt: fx.i}, {key: 'er', label: 'Engagement rate', type: 'line', axis: 'r', fmt: fx.p2, tick: (v) => (v * 100).toFixed(0) + '%'}], extra: [{key: 'reactions', label: 'Reactions', fmt: fx.i}, {key: 'thruplays', label: 'ThruPlays', fmt: fx.i}]}); }},
  e_breakdown: {src: ['kpi'], draw: (el) => { const k = dash.data('kpi').data[0]; if (!C.state(el, 'ok', !k)) return;
    const rows = [{label: 'Reactions', value: k.reactions}, {label: 'Comments', value: k.comments}, {label: 'Saves', value: k.saves}, ...(G.nn(k.shares) ? [] : [{label: 'Shares', value: k.shares}])].filter((r) => r.value > 0);
    if (!C.state(el, 'ok', !rows.length)) return;
    C.donut(el, rows, {fmt: fx.i, name: 'Actions', totalLabel: 'interactions', aria: 'Reactions, comments, saves and shares'});
    if (G.nn(k.shares)) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Shares are reported for campaigns and ad sets only, so they are left out when an ad set, ad, delivery or format filter is set.'; el.append(p); } }},
  e_reacts: {src: ['bd_reaction'], draw: (el) => { const a = dash.data('bd_reaction').data[0]; if (!C.state(el, 'ok', !a)) return;
    const r = [['Like', 'like'], ['Love', 'love'], ['Care', 'care'], ['Haha', 'haha'], ['Wow', 'wow'], ['Sad', 'sad'], ['Angry', 'angry']].map(([l, k]) => ({label: l, value: a[k]})).filter((x) => x.value > 0);
    C.hbar(el, r, {fmt: fx.i, aria: 'Reactions by type (account level)'}); }},
  e_camp: {src: ['fcamps'], draw: (el) => { const r = camRows().map((c) => ({...c, cn: c.campaign_short || c.name})); if (!C.state(el, 'ok', !r.length)) return;
    C.gbar(el, r, {cat: 'cn', stacked: true, rot: true, h: 300, yl: 'Interactions', aria: 'Reactions, comments, saves and shares by campaign',
      series: [{key: 'reactions', label: 'Reactions', fmt: fx.i}, {key: 'comments', label: 'Comments', fmt: fx.i}, {key: 'saves', label: 'Saves', fmt: fx.i}, {key: 'shares', label: 'Shares', fmt: fx.i}], extra: [{key: 'engagement', label: 'Post engagements', fmt: fx.i}, {key: 'er', label: 'Engagement rate', fmt: fx.p2}]}); }},
  e_top: {src: ['fads'], draw: (el) => { const r = dash.data('fads').data.filter((a) => a.impressions >= 1000).sort((a, b) => b.er - a.er).slice(0, 8); if (!C.state(el, 'ok', !r.length && 'No ad with 1,000+ impressions.')) return;
    C.leader(el, r, {main: ['er', fx.p2], mainLabel: 'engagement rate', subs: [['engagement', 'engagements', fx.i], ['thruplays', 'ThruPlays', fx.i], ['vcr', 'completion', fx.p], ['spend', 'spend', fx.r]]}); }},
  e_vfunnel: {src: ['kpi'], draw: (el) => { const k = dash.data('kpi').data[0]; if (!C.state(el, 'ok', !k || !k.plays)) return;
    C.funnel(el, [{label: 'Video plays', value: k.plays}, {label: 'Played to 25%', value: k.p25}, {label: '50%', value: k.p50}, {label: '75%', value: k.p75}, {label: '95%', value: k.p95}, {label: '100%', value: k.p100}], {aria: 'Video view funnel'}); }},
  e_retention: {src: ['fads'], draw: (el) => { const top = dash.data('fads').data.filter((a) => a.plays > 0).sort((a, b) => b.plays - a.plays).slice(0, 5); if (!C.state(el, 'ok', !top.length && 'No video plays in scope.')) return;
    const ms = [['p25', '25%'], ['p50', '50%'], ['p75', '75%'], ['p95', '95%'], ['p100', '100%']];
    const rows = ms.map(([k, l]) => Object.fromEntries([['m', l], ...top.map((a, i) => ['a' + i, a[k] / a.plays])]));
    C.ts(el, rows, {x: 'm', aria: 'Share of video plays reaching each point, top 5 ads by plays', xl: 'Point in the video', yl: 'Share of plays',
      series: top.map((a, i) => ({key: 'a' + i, label: (a.promo_id || a.name) + ' · ' + a.campaign_short, type: 'line', fmt: fx.p, tick: (v) => (v * 100).toFixed(0) + '%'}))}); }},
  e_platform: {src: ['fplace'], draw: (el) => { const g = G.group(dash.data('fplace').data, 'platform').filter((x) => x.impressions > 0).sort((a, b) => b.impressions - a.impressions); if (!C.state(el, 'ok', !g.length)) return;
    C.gbar(el, g.map((x) => ({...x, vpr: G.div(x.thruplays, x.plays)})), {cat: 'key', aria: 'Engagement rate and ThruPlay rate by platform', tick: (v) => (v * 100).toFixed(0) + '%', yl: 'Rate',
      series: [{key: 'er', label: 'Engagement rate', fmt: fx.p2}, {key: 'vpr', label: 'ThruPlays ÷ plays', fmt: fx.p2}], extra: [{key: 'impressions', label: 'Impressions', fmt: fx.i}, {key: 'engagement', label: 'Engagements', fmt: fx.i}, {key: 'spend', label: 'Spend', fmt: fx.r}]}); }},
  e_format: {src: ['fads'], draw: (el) => { const g = G.group(dash.data('fads').data, 'format').filter((x) => x.impressions > 0); if (!C.state(el, 'ok', !g.length)) return;
    C.hbar(el, g.map((x) => ({label: x.key.toLowerCase() + ' · ' + x.n + ' ads', value: x.er, sub: 'completion ' + G.f.pct(x.vcr) + ' · CPE ' + G.f.inr2(x.cpe),
      tip: [['Engagement rate', G.f.pct2(x.er)], ['Video completion', G.f.pct(x.vcr)], ['Cost per engagement', G.f.inr2(x.cpe)], ['Spend', G.f.inr(x.spend)]]})), {fmt: fx.p2, aria: 'Engagement rate by creative format'});
    if (g.length === 1) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Every ad in scope uses one format (' + g[0].key.toLowerCase() + '), so there is nothing to compare yet.'; el.append(p); } }},
  // ---- Delivery ----
  d_reach: {src: ['ftrend'], draw: (el) => { const r = dash.data('ftrend').data; if (!C.state(el, 'ok', !r.length)) return;
    C.ts(el, r, {...tsBase(r, [], 'Impressions and reach by period'), yl: 'People / impressions',
      series: [{key: 'impressions', label: 'Impressions', type: 'bar', fmt: fx.i}, {key: 'reach', label: 'Reach (account, per period)', type: 'line', fmt: fx.i}], extra: [{key: 'frequency', label: 'Frequency', fmt: fx.x}]});
    const p = document.createElement('p'); p.className = 'note';
    p.textContent = r.some((x) => x.reach_mode === 'sum') ? 'Several campaigns are selected, so each period’s reach is the sum of their Meta reach (not de-duplicated).' : r.every((x) => x.reach === null) ? 'Reach per quarter isn’t available: Meta reports it per month and it can’t be added.' : 'Reach is Meta’s de-duplicated value for each period.';
    el.append(p); }},
  d_freq: {src: ['ftrend'], draw: (el) => { const r = dash.data('ftrend').data; if (!C.state(el, 'ok', !r.length || r.every((x) => x.frequency === null) ? 'Frequency per quarter isn’t available: Meta reports reach per month and it can’t be added.' : false)) return;
    C.ts(el, r, {...tsBase(r, [], 'Frequency by period'), yl: 'Impressions per person', series: [{key: 'frequency', label: 'Frequency', type: 'line', fmt: fx.x, tick: (v) => v.toFixed(1)}], extra: [{key: 'reach', label: 'Reach', fmt: fx.i}]}); }},
  d_pacing: {src: ['ftrend', 'budget'], draw: (el) => { const p = dash.params(); const r = dash.data('ftrend').data; const b = dash.data('budget').data.filter((x) => x.daily_budget);
    if ((p.tgrain || 'day') !== 'day') { C.na(el, 'Switch the time grain to Daily to see spend pacing.'); return; }
    if (!C.state(el, 'ok', !r.length)) return;
    let cs = 0, cb = 0; const rows = r.map((x) => { const day = x.period; const bud = b.filter((e) => (!e.start || e.start <= day) && (!e.stop || e.stop >= day) && (e.status === 'ACTIVE' || e.spend > 0)).reduce((s, e) => s + e.daily_budget, 0);
      cs += x.spend; cb += bud; return {...x, cspend: cs, cbud: cb, dbud: bud}; });
    C.ts(el, rows, {...tsBase(rows, [], 'Cumulative spend vs cumulative daily budget'), yl: 'Cumulative ₹', series: [{key: 'cspend', label: 'Cumulative spend', type: 'area', fmt: fx.r, tick: G.f.inrs}, {key: 'cbud', label: 'Cumulative daily budget (today’s settings)', type: 'line', fmt: fx.r, tick: G.f.inrs}],
      extra: [{key: 'spend', label: 'Spend that day', fmt: fx.r}, {key: 'dbud', label: 'Daily budgets that day', fmt: fx.r}]}); }},
  d_platform: {src: ['fplace'], draw: (el) => { const g = G.group(dash.data('fplace').data, 'platform').filter((x) => x.impressions > 0).sort((a, b) => b.impressions - a.impressions); if (!C.state(el, 'ok', !g.length)) return;
    C.donut(el, g.map((x) => ({label: x.key, value: x.impressions})), {fmt: fx.i, name: 'Impressions', totalLabel: 'impressions', fmtTotal: G.f.ints, aria: 'Impressions by platform'}); }},
  d_place: {src: ['fplace'], draw: (el) => { const g = G.group(dash.data('fplace').data, (r) => r.platform + ' › ' + r.placement).filter((x) => x.spend > 0).sort((a, b) => b.spend - a.spend).slice(0, 12); if (!C.state(el, 'ok', !g.length)) return;
    C.hbar(el, g.map((x) => ({label: x.key, value: x.spend, sub: 'CPM ' + G.f.inr(x.cpm) + ' · CTR ' + G.f.pct2(x.ctr_link) + ' · CPI ' + G.f.inr(x.cpi),
      tip: [['Spend', G.f.inr(x.spend)], ['Impressions', G.f.int(x.impressions)], ['CPM', G.f.inr2(x.cpm)], ['Link CTR', G.f.pct2(x.ctr_link)], ['Installs', G.f.int(x.installs)], ['CPI', G.f.inr2(x.cpi)], ['Trial CAC', G.f.inr(x.trial_cac)]]})), {fmt: fx.r, aria: 'Spend by placement with CPM, CTR and CPI'}); }},
  d_demo: {src: ['fdemo'], draw: (el) => { const rows = dash.data('fdemo').data; if (!C.state(el, 'ok', !rows.length)) return;
    const ages = [...new Set(rows.map((r) => r.age))].sort(); const v = (a, g) => rows.filter((r) => r.age === a && r.gender === g).reduce((s, r) => s + r.impressions, 0);
    const data = ages.map((a) => { const s = G.ratios(G.sum(rows.filter((r) => r.age === a))); return {age: a, male: v(a, 'male'), female: v(a, 'female'), unknown: v(a, 'unknown'), cpi: s.cpi, spend: s.spend}; });
    C.gbar(el, data, {cat: 'age', yl: 'Impressions', aria: 'Impressions by age and gender', series: [{key: 'male', label: 'Male', fmt: fx.i}, {key: 'female', label: 'Female', fmt: fx.i}, {key: 'unknown', label: 'Unknown', fmt: fx.i}],
      extra: [{key: 'spend', label: 'Spend (all genders)', fmt: fx.r}, {key: 'cpi', label: 'CPI (all genders)', fmt: fx.r2}]}); }},
  d_device: {src: ['fplace'], draw: (el) => { const g = G.group(dash.data('fplace').data, 'device').filter((x) => x.impressions > 0).sort((a, b) => b.impressions - a.impressions); if (!C.state(el, 'ok', !g.length)) return;
    C.donut(el, g.map((x) => ({label: x.key.replace(/_/g, ' '), value: x.impressions})), {fmt: fx.i, name: 'Impressions', totalLabel: 'impressions', fmtTotal: G.f.ints, aria: 'Impressions by device'}); }},
  d_geo: {src: ['fregion', 'fcountry'], draw: (el) => { const rows = G.group(dash.data('fregion').data, 'region').map((x) => ({...x, region: x.key, value: x.spend})); if (!C.state(el, 'ok', !rows.length)) return;
    C.tiles(el, rows, {fmt: fx.r, short: G.f.inrs, aria: 'Spend by state (tile map)', tip: [['spend', 'Spend', fx.r], ['impressions', 'Impressions', fx.i], ['installs', 'Installs', fx.i]]});
    const cs = G.group(dash.data('fcountry').data, 'country'); const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Countries: ' + cs.map((c) => c.key + ' ' + G.f.inr(c.spend)).join(', ') + '. Tiles are placed roughly by location; no borders are drawn.'; el.append(p); }},
  d_heat: {src: ['fhour'], draw: (el) => { const r = dash.data('fhour').data; if (!C.state(el, 'ok', !r.length)) return; const m = dash.params().heat || 'spend';
    C.heat(el, r, {x: 'hour', y: 'date', v: m, yfmt: G.f.day, aria: 'Heatmap of ' + m + ' by day and hour', tip: [['spend', 'Spend', fx.r], ['impressions', 'Impressions', fx.i], ['cpm', 'CPM', fx.r2], ['installs', 'Installs', fx.i], ['trials', 'Trials', fx.i]]}); }},
  d_status: {src: ['fads'], draw: (el) => { const g = G.group(dash.data('fads').data, (r) => r.delivery || 'unknown'); if (!C.state(el, 'ok', !g.length)) return;
    C.donut(el, g.map((x) => ({label: x.key, value: x.n})), {fmt: fx.i, name: 'Ads', totalLabel: 'ads', aria: 'Ads by delivery status'}); }},
  d_device_platform: {src: ['fdevice'], draw: (el) => { const g = G.group(dash.data('fdevice').data, 'device_platform').filter((x) => x.impressions > 0); if (!C.state(el, 'ok', !g.length)) return;
    C.hbar(el, g.map((x) => ({label: x.key.replace(/_/g, ' '), value: x.impressions, sub: G.f.inr(x.spend)})), {fmt: fx.i, aria: 'Impressions by device platform'}); }},
};
dash.draw('ch', (el) => {
  const c = window.CH[el.dataset.k]; if (!c) return;
  const s = G.st(...c.src); if (!C.state(el, s)) return;
  try { c.draw(el); } catch (e) { el.replaceChildren(); el.textContent = 'This chart hit an error: ' + e.message; throw e; }
});
dash.draw('na', (el) => C.na(el, el.dataset.reason));

// ---------- tables ----------
const TBL = {
  ads: {src: 'fads', cols: [['name', 'l'], ['promo_id', 'l'], ['campaign_short', 'l'], ['adset', 'l'], ['delivery', 'l'], ['format', 'l'], ['label', 'label'], ['spend', 'inr', 'sortdef'], ['impressions', 'int'], ['reach', 'int'], ['link_clicks', 'int'], ['outbound_clicks', 'int'], ['ctr_link', 'pct2'], ['cpc_link', 'inr2'], ['cpm', 'inr2'], ['installs', 'int'], ['cpi', 'inr2'], ['result_type', 'l'], ['results', 'int'], ['cost_per_result', 'inr'], ['trials', 'int'], ['trial_cac', 'inr'], ['purchases', 'int'], ['purchase_cac', 'inr'], ['value', 'inr'], ['roas', 'x2'], ['engagement', 'int'], ['er', 'pct2'], ['thruplays', 'int'], ['vcr', 'pct']], key: (r) => r.id},
  place: {src: 'fplace', group: (r) => r.platform + ' › ' + r.placement, cols: [['key', 'l'], ['spend', 'inr', 'sortdef'], ['impressions', 'int'], ['cpm', 'inr2'], ['link_clicks', 'int'], ['ctr_link', 'pct2'], ['installs', 'int'], ['cpi', 'inr2'], ['trials', 'int'], ['trial_cac', 'inr'], ['engagement', 'int'], ['er', 'pct2']], key: (r) => r.key},
  budget: {src: 'budget', cols: [['name', 'l'], ['level', 'l'], ['status', 'l'], ['daily_budget', 'inr'], ['lifetime_budget', 'inr'], ['days', 'int'], ['planned', 'inr'], ['spend', 'inr', 'sortdef'], ['utilisation', 'pct']], key: (r) => r.id},
};
const tblRows = (id) => {
  const t = TBL[id], d = dash.data(t.src).data; const rows = t.group ? G.group(d, t.group).map(({rows: _r, ...x}) => x) : d;
  const q = String(dash.params()['tq_' + id] || '').toLowerCase();
  return q ? rows.filter((r) => t.cols.some(([k, kind]) => kind === 'l' && String(r[k] || '').toLowerCase().includes(q))) : rows;
};
// CSV of a table as filtered, searched and sorted on screen: every column, raw numbers, blank where Meta reported nothing
window.tableCsv = (id) => {
  const t = TBL[id];
  const cell = (v) => { if (G.nn(v)) return ''; let s = String(v); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }; // a leading = + - @ in a name must not run as a formula
  return [t.cols.map(([k]) => k), ...C.sorted(tblRows(id), id, t.cols).map((r) => t.cols.map(([k]) => r[k]))].map((r) => r.map(cell).join(',')).join('\r\n');
};
dash.draw('tbl', (tb) => {
  const t = TBL[tb.dataset.t]; const d = dash.data(t.src);
  if (d.status !== 'ok') { C.msgRow(tb, t.cols.length, d.status === 'loading' ? 'Loading from Meta Ads…' : 'Couldn’t load this from Meta Ads.'); return; }
  const rows = tblRows(tb.dataset.t);
  if (!rows.length) { C.msgRow(tb, t.cols.length, 'No rows match.'); return; }
  C.table(tb, rows, t.cols, tb.dataset.t, t.key);
});

// ---------- breakdown explorer ----------
dash.draw('xp', (el) => {
  const d = dash.data('explore'); if (!C.state(el, d.status, !d.data.length)) return;
  const p = dash.params(); const bd = [].concat(p.x_bd || []); const m = p.x_metric || 'spend';
  const dimKey = {age: 'age', gender: 'gender', country: 'country', region: 'region', publisher_platform: 'platform', platform_position: 'placement', impression_device: 'device', device_platform: 'device_platform', hourly_stats_aggregated_by_advertiser_time_zone: 'hour', action_device: 'action', action_reaction: 'action', action_destination: 'action'};
  const lab = (r) => [p.x_level !== 'ad_account' ? (r.promo_id || r.campaign_short || r.adset || r.name) : '', ...bd.map((b) => r[dimKey[b]]), p.x_grain !== 'all_days' ? r.date : ''].filter((x) => x !== '' && x !== null && x !== undefined).join(' · ');
  const rows = d.data.map((r) => ({...r, ...G.ratios(r), lab: lab(r)})).filter((r) => r[m] !== null && r[m] !== undefined);
  const fmt = {spend: G.f.inr, impressions: G.f.int, reach: G.f.int, link_clicks: G.f.int, installs: G.f.int, trials: G.f.int, purchases: G.f.int, engagement: G.f.int, plays: G.f.int, cpm: G.f.inr2, ctr_link: G.f.pct2, cpi: G.f.inr2, er: G.f.pct2}[m] || G.f.int;
  const top = [...rows].sort((a, b) => (b[m] || 0) - (a[m] || 0)).slice(0, 15);
  C.hbar(el, top.map((r) => ({label: r.lab || 'All', value: r[m], tip: [['Spend', G.f.inr(r.spend)], ['Impressions', G.f.int(r.impressions)], ['Reach', G.f.int(r.reach)], ['Link clicks', G.f.int(r.link_clicks)], ['Installs', G.f.int(r.installs)], ['CPM', G.f.inr2(r.cpm)], ['Link CTR', G.f.pct2(r.ctr_link)]]})), {fmt, aria: 'Top rows of the chosen breakdown'});
  const n = document.createElement('p'); n.className = 'note'; n.textContent = rows.length + ' rows returned' + (d.truncated ? ' (more exist; narrow the level or dates)' : '') + '. Top 15 by the chosen metric shown. Reach in breakdown rows can’t be added together.'; el.append(n);
});
