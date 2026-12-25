// ===== core.js — Meta answer loader, shared helpers, filters and calculations =====
window.metaLoader = async ({answer, call, args}) => {
  const parse = (a) => {
    if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 400)); } }
    if (!a) throw new Error('Empty answer from Meta Ads');
    if (a.error) throw new Error(typeof a.error === 'string' ? a.error : (a.error.message || 'Meta Ads error'));
    let rows = a.ad_entities;
    if (typeof rows === 'string') rows = JSON.parse(rows);
    if (!Array.isArray(rows)) throw new Error('Meta Ads answer had no ad_entities');
    return [rows, a.pagination && a.pagination.next_cursor];
  };
  let [rows, cur] = parse(answer); let pages = 1;
  while (cur && pages < 10) { const [r, c] = parse(await call('ads_get_ad_entities', {...args, cursor: cur})); rows = rows.concat(r); cur = c; pages++; }
  const attr = (args.action_attribution_windows || ['default'])[0];
  const num = (x) => (x === null || x === undefined || x === 'Not available' ? 0 : +(typeof x === 'object' ? x.value : x) || 0);
  // actions Meta leaves out come back null: keep them null (not reported), not 0
  const act = (x) => (x === null || x === undefined || x === '' || x === 'Not available' ? null : num(x));
  // Meta writes "Not available" or "Not available (In-app purchases)" where it has no value: that is not reported, not 0
  const na = (x) => typeof x === 'string' && x.startsWith('Not available');
  const win = (o) => { // pick the value for the chosen attribution window from results / cost_per_result
    if (!o) return null;
    if (!o.values) return o.value === undefined || na(o.value) ? null : num(o.value);
    const v = o.values.find((w) => (w.attribution_windows || []).includes(attr)) || o.values[0];
    return v && !na(v.value) ? num(v.value) : null;
  };
  const M = ['link_click', 'mobile_app_install', 'post_reaction', 'post_engagement', 'video_play_actions', 'video_thruplay_watched_actions', 'omni_purchase', 'clicks'];
  // action breakdowns come back wide ("link_click:<value>"): turn them into one row per value
  const out = [];
  for (const x of rows) {
    const split = {};
    for (const k of Object.keys(x)) { const i = k.indexOf(':'); if (i > 0 && M.includes(k.slice(0, i))) { (split[k.slice(i + 1)] ||= {})[k.slice(0, i)] = x[k]; } }
    const keys = Object.keys(split);
    if (keys.length) for (const a of keys) out.push({...x, ...Object.fromEntries(M.map((m) => [m, split[a][m] ?? null])), action: a});
    else out.push(x);
  }
  const data = out.map((x) => {
    const spend = num(x.amount_spent);
    const res = x.results || null, ind = (res && res.indicator) || '';
    const results = win(res);
    // trials (start_trial_mobile_app), always on the ad set's own window (7-day click), in this order:
    // 1) Meta count conversions:start_trial_mobile_app (campaign level), 2) Meta results when the row optimises for trials,
    // 3) derived: spend ÷ Meta's cost_per_conversion:start_trial_mobile_app (ad set and ad level, where Meta gives no count)
    const winD = (o) => { if (!o || !o.values) return o && o.value !== undefined && !na(o.value) ? num(o.value) : null; const v = o.values.find((w) => (w.attribution_windows || []).includes('default')) || o.values[0]; return v && !na(v.value) ? num(v.value) : null; };
    const cv = x['conversions:start_trial_mobile_app'], cpt = x['cost_per_conversion:start_trial_mobile_app'];
    let trials, trials_derived = 0;
    if (cv !== undefined && cv !== null && cv !== 'Not available') trials = num(cv);
    else if (ind.includes('start_trial')) trials = winD(res);
    else if (cpt === undefined || cpt === null || cpt === 'Not available') trials = null;
    else if (+cpt === 0) trials = null;
    else { trials = Math.round(spend / +cpt); trials_derived = trials; }
    const cpr = x.cost_per_result || null;
    const h = x.hourly_stats_aggregated_by_advertiser_time_zone;
    const camp = x.campaign_name || (args.level === 'campaign' ? x.name : '') || '';
    return {
      id: String(x.id || ''), name: x.name || '', date: x.date_start || '', date_stop: x.date_stop || '', hour: h ? +h.slice(0, 2) : null,
      campaign_id: String(x.campaign_id || (args.level === 'campaign' ? x.id : '') || ''), campaign: camp, campaign_short: camp.split('|')[7] || camp,
      adset_id: String(x.adset_id || (args.level === 'adset' ? x.id : '') || ''), adset: x.adset_name || (args.level === 'adset' ? x.name : ''),
      promo_id: ((x.name || '').match(/\b[A-Z]{2,5}\d{2,4}\b/) || [''])[0], objective: x.objective || '', status: x.effective_status || '',
      delivery: (x.delivery && x.delivery.status) || '', creative_id: String(x.creative_id || ''), optimization_goal: x.optimization_goal || '',
      attribution_setting: x.attribution_setting || '', daily_budget: x.daily_budget ? num(x.daily_budget) : null, lifetime_budget: x.lifetime_budget ? num(x.lifetime_budget) : null,
      budget_remaining: x.budget_remaining ? num(x.budget_remaining) : null, start: (x.start_time || '').slice(0, 10), stop: (x.stop_time || x.end_time || '').slice(0, 10),
      age: x.age || '', gender: x.gender || '', country: x.country || '', region: x.region || '', platform: x.publisher_platform || '', placement: x.platform_position || '',
      device: x.impression_device || '', device_platform: x.device_platform || '', action: x.action || '', timezone: x.timezone_name || '',
      result_type: ind.includes('purchase') ? 'Purchases' : ind.includes('start_trial') ? 'Trials' : ind ? (cpr && cpr.conversion_type) || ind : '',
      results: res ? results : null, cost_per_result: cpr ? win(cpr) : null,
      spend, impressions: num(x.impressions), reach: num(x.reach), frequency: num(x.frequency), clicks: num(x.clicks), link_clicks: act(x.link_click),
      outbound_clicks: act(x.outbound_clicks), lpv: act(x.omni_landing_page_view), leads: act(x.lead), purchases: act(x.omni_purchase), value: act(x.omni_purchase_values),
      installs: act(x.mobile_app_install), trials, trials_derived, engagement: act(x.post_engagement), reactions: act(x.post_reaction), comments: act(x.comment), saves: act(x.post_save),
      shares: act(x.post_shares), plays: act(x.video_play_actions), plays3s: act(x['3_second_video_plays']),
      thruplays: act(x.video_thruplay_watched_actions), avg_watch: act(x.video_avg_time_watched_actions),
      p25: act(x.video_p25_watched_actions), p50: act(x.video_p50_watched_actions), p75: act(x.video_p75_watched_actions), p95: act(x.video_p95_watched_actions), p100: act(x.video_p100_watched_actions),
      like: act(x['post_reaction:like']), love: act(x['post_reaction:love']), haha: act(x['post_reaction:haha']), wow: act(x['post_reaction:wow']), sad: act(x['post_reaction:sad']), angry: act(x['post_reaction:angry']), care: act(x['post_reaction:care']),
    };
  });
  return {data, truncated: !!cur};
};
window.creativeLoader = async ({answer, call, args}) => {
  if (typeof answer === 'string') answer = JSON.parse(answer);
  if (!answer || answer.error) throw new Error((answer && (answer.error.message || answer.error)) || 'Meta Ads creatives error');
  let list = answer.ad_creatives || []; let cur = answer.next_cursor; let n = 1;
  while (cur && n < 5) { let a = await call('ads_get_creatives', {...args, cursor: cur}); if (typeof a === 'string') a = JSON.parse(a); list = list.concat(a.ad_creatives || []); cur = a.next_cursor; n++; }
  return {data: list.map((c) => ({creative_id: String(c.id), creative_name: c.name || '', format: c.object_type || 'UNKNOWN', video_id: String(c.video_id || '')})), truncated: !!cur};
};
window.metaLoaderNote = 'Parses Meta Ads rows. Results and cost per result use the chosen attribution window. Trials = Meta conversions:start_trial_mobile_app (campaign level), else Meta results where the row optimises for trials, else spend ÷ cost_per_conversion:start_trial_mobile_app (marked derived). Actions Meta leaves out stay not reported (null), not 0. Action breakdowns (metric:value) become one row per value.';
for (const id of ['ads', 'camps', 'adsets', 'acct', 'acct_prev', 'camps_prev', 'trend', 'trend_prev', 'trend_acct', 'hourly', 'bd_demo', 'bd_place', 'bd_region', 'bd_country', 'bd_device', 'bd_reaction', 'explore'])
  dash.loader(id, {description: window.metaLoaderNote, fn: window.metaLoader});
dash.loader('creatives', {description: 'Lists the ad account’s creatives with their format (object_type).', fn: window.creativeLoader});

// ===== helpers =====
window.G = (() => {
  const IN0 = new Intl.NumberFormat('en-IN', {maximumFractionDigits: 0});
  const IN2 = new Intl.NumberFormat('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const nn = (v) => v === null || v === undefined || Number.isNaN(v) || v === Infinity;
  const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const short = (v) => (nn(v) ? '' : Math.abs(v) >= 1e7 ? (v / 1e7).toFixed(1) + 'Cr' : Math.abs(v) >= 1e5 ? (v / 1e5).toFixed(1) + 'L' : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : String(Math.round(v * 10) / 10));
  const f = {
    inr: (v) => (nn(v) ? 'n/a' : '₹' + IN0.format(v)), inr2: (v) => (nn(v) ? 'n/a' : '₹' + IN2.format(v)), inrs: (v) => (nn(v) ? 'n/a' : '₹' + short(v)),
    int: (v) => (nn(v) ? 'n/a' : IN0.format(v)), ints: (v) => (nn(v) ? 'n/a' : short(v)), pct: (v) => (nn(v) ? 'n/a' : (v * 100).toFixed(1) + '%'),
    pct2: (v) => (nn(v) ? 'n/a' : (v * 100).toFixed(2) + '%'), x2: (v) => (nn(v) ? 'n/a' : (+v).toFixed(2)), sec: (v) => (nn(v) ? 'n/a' : (+v).toFixed(0) + 's'),
    day: (d) => (d ? +d.slice(8, 10) + ' ' + MO[+d.slice(5, 7) - 1] : ''), mon: (d) => (d ? MO[+d.slice(5, 7) - 1] + ' ' + d.slice(2, 4) : ''),
    hr: (h) => String(h).padStart(2, '0') + ':00', short,
  };
  const div = (a, b) => (a === null || a === undefined || !b ? null : a / b);
  const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
  const range = () => { const p = dash.params(); return [p.since || addDays(today(), -29), p.until || today()]; };
  const st = (...ids) => { const s = ids.map((i) => dash.data(i).status); return s.includes('loading') ? 'loading' : s.every((x) => x === 'ok') ? 'ok' : s.find((x) => x !== 'ok'); };
  const mark = (tag, src, field, text, where) => { const s = document.createElement(tag); s.dataset.source = src; s.dataset.field = field; if (where) s.dataset.where = where; else s.dataset.row = '0'; s.textContent = text; return s; };
  const ADD = ['spend', 'impressions', 'clicks', 'link_clicks', 'outbound_clicks', 'lpv', 'leads', 'purchases', 'value', 'installs', 'trials', 'trials_derived', 'engagement', 'reactions', 'comments', 'saves', 'plays', 'thruplays', 'p25', 'p50', 'p75', 'p95', 'p100'];
  // a total is null (not reported) only when no row returned a value; rows Meta left out add nothing
  const sum = (rows, keys = ADD) => { const o = {}; for (const k of keys) { let t = 0, seen = !rows.length; for (const r of rows) { const v = r[k]; if (v !== null && v !== undefined && v !== '') { t += +v || 0; seen = true; } } o[k] = seen ? t : null; }
    if (o.spend !== null && o.spend !== undefined) o.spend = Math.round(o.spend * 100) / 100; return o; };
  const ratios = (o) => ({...o, ctr_link: div(o.link_clicks, o.impressions), ctr_all: div(o.clicks, o.impressions), cpc_link: div(o.spend, o.link_clicks), cpc_all: div(o.spend, o.clicks),
    cpm: div(o.spend * 1000, o.impressions), cpi: div(o.spend, o.installs), trial_cac: div(o.spend, o.trials), purchase_cac: div(o.spend, o.purchases), roas: div(o.value, o.spend),
    er: div(o.engagement, o.impressions), cpe: div(o.spend, o.engagement), vcr: div(o.p100, o.plays), cpthru: div(o.spend, o.thruplays), trial_rate: div(o.trials, o.installs), t2p: div(o.purchases, o.trials)});
  const group = (rows, key, keys = ADD) => { const m = new Map(); for (const r of rows) { const k = typeof key === 'function' ? key(r) : r[key]; if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return [...m].map(([k, rs]) => ({key: k, n: rs.length, ...ratios(sum(rs, keys)), rows: rs})); };
  // multi-select filters: a param holds a list of values (or nothing); a row passes when the list is empty or contains its value
  const sel = (p, k) => [].concat(p[k] ?? []).filter((x) => x !== '' && x !== null).map(String);
  const on = (p, k) => sel(p, k).length > 0;
  const ok = (p, k, v) => { const s = sel(p, k); return !s.length || s.includes(String(v)); };
  return {f, nn, div, today, addDays, days, range, st, mark, sum, ratios, group, ADD, sel, on, ok};
})();

// ===== filter scope =====
// dimension filters live in breakdown groups that Meta can't combine; the first active group wins
window.DIMS = {place: ['platform', 'placement', 'device'], demo: ['age', 'gender'], region: ['region'], country: ['country']};
window.DIMSRC = {place: 'bd_place', demo: 'bd_demo', region: 'bd_region', country: 'bd_country'};
window.scope = () => {
  const p = dash.params();
  const active = Object.entries(DIMS).filter(([, ks]) => ks.some((k) => G.on(p, k)));
  const lower = ['adset', 'ad', 'dstatus', 'format'].some((k) => G.on(p, k));
  const used = active[0] && !lower ? active[0][0] : null; // breakdowns load per campaign, so an ad-level filter wins over them
  const ignored = active.slice(used ? 1 : 0).flatMap(([, ks]) => ks.filter((k) => G.on(p, k)));
  const campf = ['campaign', 'objective', 'cstatus'].some((k) => G.on(p, k));
  return {used, ignored, lower, campf, any: lower || campf || !!used};
};

dash.calc('fcamps', {
  title: 'Campaigns in scope', description: 'Campaign rows for the dates, filtered by campaign, objective and campaign status.', inputs: ['camps'],
  fn: (camps) => { const p = dash.params(); return camps.filter((c) => G.ok(p, 'campaign', c.id) && G.ok(p, 'objective', c.objective) && G.ok(p, 'cstatus', c.status)).map((c) => ({...c, ...G.ratios(c)})); },
});
// what a row's campaign optimises for decides which result it is judged on
window.goalOf = (r) => (r.result_type === 'Purchases' ? {n: 'purchases', cost: 'purchase_cac', per: 'purchase'} : {n: 'trials', cost: 'trial_cac', per: 'trial'});
dash.calc('fads', {
  title: 'Ads in scope',
  description: 'Ad rows for the dates, filtered by every entity filter. By default one row per unique ad (same ad name) combined across its campaigns and ad sets: counts summed, reach summed (not de-duplicated), rates recomputed from the totals. Labels are judged inside each campaign, on what that campaign optimises for (cost per purchase or cost per trial, against the campaign’s own average); a combined ad whose campaigns disagree is Mixed. “Per campaign” keeps one row per ad ID.',
  inputs: ['ads', 'creatives', 'camps'],
  fn: (ads, creatives, camps) => {
    const p = dash.params(); const div = (a, b) => (a === null || a === undefined || !b ? null : a / b);
    const fmt = new Map(creatives.map((c) => [c.creative_id, c.format])); const cs = new Map(camps.map((c) => [c.id, c]));
    // the account baseline: every ad row in the dates, before filters
    const T = G.ratios(G.sum(ads)), avgI = T.cpi, avgR = T.trial_rate;
    const own = new Map(G.group(ads, 'campaign_id').map((g) => [g.key, g])); // each campaign's own totals, before filters
    const H = TH();
    // an ad is judged against the other ads of its campaign, on what that campaign buys; no result reported by Meta counts as none here
    const judge = (a) => { const r = {...a, ...G.ratios(a)}, g = goalOf(a), avg = own.get(a.campaign_id)[g.cost], n = a[g.n] || 0, cost = r[g.cost];
      const early = a.impressions < H.min_impr || a.spend < H.min_spend || (a.installs || 0) < H.min_installs || (avg && a.spend < H.min_conv * avg); // the last: too little spend to expect min_conv results
      r.label = early ? 'Too early to say' : !n || cost > H.worse * avg ? 'Not performing' : cost <= H.better * avg && n >= H.min_conv ? 'Better' : 'Average';
      r.goal = g; r.goal_avg = avg;
      r.funnel_flag = (a.installs || 0) >= H.fun_inst && r.cpi !== null && r.cpi <= H.fun_cpi * avgI && (r.trial_rate || 0) < H.fun_rate * avgR ? 'Check funnel' : '';
      return r; };
    const agree = (rs) => { const on = rs.filter((r) => r.delivery === 'active'), ls = [...new Set((on.length ? on : rs).map((r) => r.label))].filter((l) => l !== 'Too early to say'); return !ls.length ? 'Too early to say' : ls.length > 1 ? 'Mixed' : ls[0]; }; const adSel = G.sel(p, 'ad');
    let rows = ads.map((a) => { const c = cs.get(a.campaign_id) || {}; return {...a, format: fmt.get(a.creative_id) || 'UNKNOWN', campaign_status: c.status || '', objective: a.objective || c.objective || '', n_ids: 1, n_camps: 1}; })
      .filter((r) => G.ok(p, 'campaign', r.campaign_id) && G.ok(p, 'adset', r.adset_id) && (!adSel.length || adSel.includes(r.name) || adSel.includes(r.id)) && G.ok(p, 'objective', r.objective)
        && G.ok(p, 'cstatus', r.campaign_status) && G.ok(p, 'dstatus', r.delivery) && G.ok(p, 'format', r.format)).map(judge);
    if (p.adg !== 'id') { // one row per unique ad, combined across campaigns
      const uniq = (rs, k) => [...new Set(rs.map((r) => r[k]).filter((x) => x !== '' && x !== null && x !== undefined))];
      const by = new Map(); for (const r of rows) { if (!by.has(r.name)) by.set(r.name, []); by.get(r.name).push(r); }
      rows = [...by.values()].map((rs) => {
        const f = rs[0]; if (rs.length === 1) return f;
        const ca = uniq(rs, 'campaign_id'), as = uniq(rs, 'adset_id'), fm = uniq(rs, 'format'), rt = uniq(rs, 'result_type'), res = G.sum(rs, ['results']).results;
        return {...f, ...G.ratios(G.sum(rs, [...G.ADD, 'plays3s', 'shares'])), ...reachOf(rs), parts: rs, label: agree(rs), id: 'ad:' + f.name, n_ids: rs.length, n_camps: ca.length,
          campaign_id: ca.length > 1 ? '' : f.campaign_id, campaign_short: ca.length > 1 ? ca.length + ' campaigns' : f.campaign_short, campaign: ca.length > 1 ? ca.length + ' campaigns' : f.campaign,
          adset_id: as.length > 1 ? '' : f.adset_id, adset: as.length > 1 ? as.length + ' ad sets' : f.adset, delivery: rs.some((r) => r.delivery === 'active') ? 'active' : f.delivery,
          format: fm.join(' + ') || 'UNKNOWN', result_type: rt.length > 1 ? 'Mixed' : f.result_type, results: rt.length > 1 ? null : res, cost_per_result: rt.length > 1 ? null : div(G.sum(rs, ['spend']).spend, res)};
      });
    }
    return rows.sort((x, y) => y.spend - x.spend);
  },
});
dash.calc('fdim', {
  title: 'Breakdown rows in scope', description: 'Rows of the breakdown Meta allows for the active audience/platform filters, filtered by campaign filters and those dimensions.',
  inputs: ['bd_place', 'bd_demo', 'bd_region', 'bd_country', 'camps'],
  fn: (bd_place, bd_demo, bd_region, bd_country, camps) => {
    const p = dash.params(); const used = window.scope().used; if (!used) return [];
    const ok = new Set(camps.filter((c) => G.ok(p, 'campaign', c.id) && G.ok(p, 'objective', c.objective) && G.ok(p, 'cstatus', c.status)).map((c) => c.id));
    const rows = {place: bd_place, demo: bd_demo, region: bd_region, country: bd_country}[used];
    return rows.filter((r) => ok.has(r.campaign_id) && DIMS[used].every((k) => G.ok(p, k, r[k])));
  },
});
// reach, frequency and average play time for a set of rows: Meta's own value for one row; for several rows (the user's rule)
// reach is summed (not de-duplicated), frequency = impressions ÷ that sum, play time = plays-weighted average
window.reachOf = (rows) => {
  const div = (a, b) => (a === null || a === undefined || !b ? null : a / b); rows = rows.filter((r) => r.impressions > 0);
  if (!rows.length) return {reach: null, frequency: null, avg_watch: null, reach_mode: '', reach_n: 0};
  if (rows.length === 1) { const r = rows[0]; return {reach: r.reach, frequency: r.frequency || div(r.impressions, r.reach), avg_watch: r.avg_watch ?? null, reach_mode: 'meta', reach_n: 1}; }
  const reach = rows.reduce((s, r) => s + (r.reach || 0), 0), imp = rows.reduce((s, r) => s + r.impressions, 0);
  const wr = rows.filter((r) => r.avg_watch !== null && r.avg_watch !== undefined && r.plays > 0), pl = wr.reduce((s, r) => s + r.plays, 0);
  return {reach, frequency: div(imp, reach), avg_watch: pl ? wr.reduce((s, r) => s + r.avg_watch * r.plays, 0) / pl : null, reach_mode: 'sum', reach_n: rows.length};
};
dash.calc('kpi', {
  title: 'KPIs for the selected scope',
  description: 'Totals for the scope: campaign rows when only campaign-level filters are set (trials are Meta counts), ad rows when ad set/ad/delivery/format filters are set (trials partly derived). Ratios are recomputed from the totals. Reach, frequency and average play time: account value with no filter, Meta value for one entity, sum (not de-duplicated) for several. Previous period comes from campaign rows.',
  inputs: ['fads', 'fcamps', 'acct', 'adsets', 'camps_prev', 'acct_prev'],
  fn: (fads, fcamps, acct, adsets, camps_prev, acct_prev) => {
    const p = dash.params(); const {used: dim, lower, campf} = window.scope();
    const cur = G.ratios(G.sum(lower ? fads : fcamps));
    const a0 = acct[0] || {}, ap = acct_prev[0] || {};
    const acctR = (a) => ({reach: a.reach ?? null, frequency: a.frequency || (a.reach ? a.impressions / a.reach : null), avg_watch: a.avg_watch ?? null, reach_mode: a.reach ? 'meta' : '', reach_n: 1});
    let rv;
    if (!lower && !campf) rv = acctR(a0);
    else if (lower && G.on(p, 'adset') && !G.on(p, 'ad') && !G.on(p, 'dstatus') && !G.on(p, 'format')) rv = reachOf(adsets.filter((r) => G.ok(p, 'adset', r.id) && G.ok(p, 'campaign', r.campaign_id)));
    else rv = reachOf(lower ? fads : fcamps);
    Object.assign(cur, rv);
    Object.assign(cur, lower ? {shares: null, plays3s: null} : G.sum(fcamps, ['shares', 'plays3s']));
    cur.ads_n = fads.length; cur.ads_spend = fads.filter((r) => r.spend > 0).length;
    // previous period (campaign-level filters only)
    let prev = null;
    if (!lower && !dim) {
      const pc = camps_prev.filter((c) => G.ok(p, 'campaign', c.id) && G.ok(p, 'objective', c.objective) && G.ok(p, 'cstatus', c.status));
      prev = G.ratios(G.sum(pc)); Object.assign(prev, campf ? reachOf(pc) : acctR(ap));
      Object.assign(prev, G.sum(pc, ['shares', 'plays3s']));
    }
    const out = {...cur, dim_note: dim ? 'dim' : ''};
    for (const k of Object.keys(cur)) if (typeof cur[k] === 'number' || cur[k] === null) { out['prev_' + k] = prev ? prev[k] ?? null : null; out['chg_' + k] = prev && !G.nn(prev[k]) && prev[k] && !G.nn(cur[k]) ? cur[k] / prev[k] - 1 : null; }
    return [out];
  },
});
dash.calc('kpidim', {
  title: 'KPIs for audience/platform filters', description: 'Sums of the breakdown rows in scope with ratios recomputed from totals; reach is Meta’s for one row, summed (not de-duplicated) for several.', inputs: ['fdim'],
  fn: (fdim) => { const o = G.ratios(G.sum(fdim)); Object.assign(o, reachOf(fdim)); o.rows = fdim.length; return [o]; },
});
dash.calc('ftrend', {
  title: 'Trend for the selected scope', description: 'Campaign × period rows filtered by campaign filters, summed per period (quarters are grouped from months). Reach/frequency: the account’s own per-period values with no campaign filter; Meta value for one campaign, sum (not de-duplicated) for several.',
  inputs: ['trend', 'trend_acct', 'camps'],
  fn: (trend, trend_acct, camps) => {
    const p = dash.params(); const div = (a, b) => (a === null || a === undefined || !b ? null : a / b);
    const ok = new Set(camps.filter((c) => G.ok(p, 'campaign', c.id) && G.ok(p, 'objective', c.objective) && G.ok(p, 'cstatus', c.status)).map((c) => c.id));
    const q = (d) => d.slice(0, 4) + '-Q' + (Math.floor((+d.slice(5, 7) - 1) / 3) + 1);
    const key = (d) => (p.tgrain === 'quarter' ? q(d) : d);
    const rows = G.group(trend.filter((r) => ok.has(r.campaign_id)), (r) => key(r.date));
    const acc = new Map(G.group(trend_acct, (r) => key(r.date)).map((g) => [g.key, g]));
    const unf = !['campaign', 'objective', 'cstatus'].some((k) => G.on(p, k));
    return rows.sort((a, b) => (a.key < b.key ? -1 : 1)).map((g, i) => {
      const a = acc.get(g.key); let rv = {reach: null, frequency: null, reach_mode: ''};
      if (unf) { if (a && a.rows.length === 1) rv = {reach: a.rows[0].reach, frequency: div(a.rows[0].impressions, a.rows[0].reach), reach_mode: 'meta'}; }
      else rv = reachOf(g.rows);
      const {rows: _r, ...o} = g;
      return {...o, period: g.key, idx: i, reach: rv.reach, frequency: rv.frequency, reach_mode: rv.reach_mode, stop: (g.rows[0] || {}).date_stop || ''};
    });
  },
});
dash.calc('ftrend_prev', {
  title: 'Previous-period trend', description: 'The same trend for the previous period of equal length, aligned by position.', inputs: ['trend_prev', 'camps_prev'],
  fn: (trend_prev, camps_prev) => {
    const p = dash.params();
    const ok = new Set(camps_prev.filter((c) => G.ok(p, 'campaign', c.id) && G.ok(p, 'objective', c.objective) && G.ok(p, 'cstatus', c.status)).map((c) => c.id));
    const q = (d) => d.slice(0, 4) + '-Q' + (Math.floor((+d.slice(5, 7) - 1) / 3) + 1);
    return G.group(trend_prev.filter((r) => ok.has(r.campaign_id)), (r) => (p.tgrain === 'quarter' ? q(r.date) : r.date)).sort((a, b) => (a.key < b.key ? -1 : 1)).map((g, i) => { const {rows: _r, ...o} = g; return {...o, period: g.key, idx: i}; });
  },
});
for (const [id, src, dims] of [['fplace', 'bd_place', ['platform', 'placement', 'device']], ['fdemo', 'bd_demo', ['age', 'gender']], ['fregion', 'bd_region', ['region']], ['fcountry', 'bd_country', ['country']], ['fdevice', 'bd_device', []]]) {
  dash.calc(id, {
    title: 'Breakdown: ' + src.slice(3), description: 'Breakdown rows for the dates filtered by campaign filters and by this breakdown’s own filters (' + (dims.join(', ') || 'none') + ').', inputs: [src, 'camps'],
    fn: new Function('rows', 'camps', `const p = dash.params(); const dims = ${JSON.stringify(dims)};
      const ok = new Set(camps.filter((c) => G.ok(p, 'campaign', c.id) && G.ok(p, 'objective', c.objective) && G.ok(p, 'cstatus', c.status)).map((c) => c.id));
      return rows.filter((r) => ok.has(r.campaign_id) && dims.every((k) => G.ok(p, k, r[k]))).map((r) => ({...r, ...G.ratios(r)}));`),
  });
}
dash.calc('fhour', {
  title: 'Hour of day (IST)', description: 'Account day × hour rows; account level, so campaign and ad filters don’t apply.', inputs: ['hourly'],
  fn: (hourly) => hourly.map((r) => ({...r, ...G.ratios(r)})),
});
dash.calc('budget', {
  title: 'Budgets and pacing',
  description: 'Current daily budgets of campaigns (CBO) and ad sets (ABO) in scope, the days each ran in the range, planned spend (daily budget × days) and actual spend. Budgets are today’s settings, so earlier changes are not reflected.',
  inputs: ['fcamps', 'adsets'],
  fn: (fcamps, adsets) => {
    const [s, u] = G.range(); const out = [];
    const daysIn = (st, sp) => { const a = st && st > s ? st : s, b = sp && sp < u ? sp : u; return b >= a ? G.days(a, b) : 0; };
    for (const c of fcamps) {
      if (c.daily_budget || c.lifetime_budget) out.push({level: 'Campaign (CBO)', id: c.id, name: c.campaign_short || c.name, status: c.status, daily_budget: c.daily_budget, lifetime_budget: c.lifetime_budget, days: daysIn(c.start, c.stop), start: c.start, stop: c.stop, spend: c.spend});
      else for (const a of adsets.filter((x) => x.campaign_id === c.id)) out.push({level: 'Ad set (ABO)', id: a.id, name: a.name, campaign: c.campaign_short || c.name, status: a.status, daily_budget: a.daily_budget, lifetime_budget: a.lifetime_budget, days: daysIn(a.start, a.stop), start: a.start, stop: a.stop, spend: a.spend});
    }
    return out.map((r) => ({...r, planned: r.daily_budget ? r.daily_budget * r.days : null, utilisation: r.daily_budget && r.days ? r.spend / (r.daily_budget * r.days) : null}))
      .sort((a, b) => b.spend - a.spend);
  },
});

// ===== thresholds: dashboard defaults (not Meta standards), editable in "Rules and thresholds" =====
window.THD = {min_impr: 1000, min_spend: 1000, min_installs: 10, better: 0.8, worse: 1.25, min_conv: 3, scale_n: 4, review_n: 4, fun_inst: 20, fun_cpi: 1.1, fun_rate: 0.5,
  rise: 1.2, rise_n: 20, drop: 0.25, plat: 1.5, talk: 0.001, freq_imp: 1000, freq_max: 3, pl_cpi: 0.8, pl_inst: 50, hr_cpi: 0.8, hr_inst: 30, bud_util: 0.7, bud_days: 2, rg_cpi: 0.85, rg_inst: 50};
window.TH = () => { const p = dash.params(); return Object.fromEntries(Object.entries(THD).map(([k, d]) => { const v = p[k]; return [k, v === null || v === undefined || v === '' || Number.isNaN(+v) ? d : +v]; })); };
window.THL = {min_impr: 'Too early: under this many impressions', min_spend: 'Too early: under this spend (₹)', min_installs: 'Too early: under this many installs', better: 'Better: cost per trial or purchase ≤ this × its campaign’s average', worse: 'Not performing: cost per trial or purchase > this × its campaign’s average (campaigns: × the account’s)', min_conv: 'Enough to judge: at least this many trials or purchases expected',
  scale_n: 'Candidates to scale: up to this many ads', review_n: 'Review or pause: up to this many ads', fun_inst: 'Check after install: at least this many installs', fun_cpi: 'Check after install: CPI ≤ this × account CPI', fun_rate: 'Check after install: trial rate under this × account rate',
  rise: 'Cost per trial rising: later half ≥ this × earlier half', rise_n: 'Cost per trial rising: at least this many trials in each half', drop: 'Viewers leave early: under this share of plays reach 50%', plat: 'Platform difference: best engagement rate ≥ this × weakest', talk: 'Few conversations: comments under this share of engagements',
  freq_imp: 'Shown too often: ads with at least this many impressions', freq_max: 'Shown too often: frequency above this', pl_cpi: 'Cheap placements: CPI ≤ this × scope CPI', pl_inst: 'Cheap placements: at least this many installs', hr_cpi: 'Cheaper hours: CPI ≤ this × all-hours CPI', hr_inst: 'Cheaper hours: at least this many installs',
  bud_util: 'Budgets not spent: utilisation under this', bud_days: 'Budgets not spent: run at least this many days', rg_cpi: 'Cheaper states: CPI ≤ this × scope CPI', rg_inst: 'Cheaper states: at least this many installs'};

// ===== metric registry: one place for every number's definition (drives card tooltips and the "How every number is calculated" table) =====
// [label, type, Meta field / action, formula, how rows combine, levels, note]
{ const ALL = 'account, campaign, ad set, ad', SUM = 'summed across rows', RAT = 'recomputed from summed numerator ÷ summed denominator', NA = 'n/a when the denominator is 0 or either side is not reported';
  const ACT = 'Not reported (n/a) when no row in scope returned the action; Meta leaves out actions with no events, so this usually means none were recorded';
  const CHK = 'Same formula as Meta’s own field; tested on hand-worked examples.';
  const M = {
    spend: ['Spend', 'Meta', 'amount_spent (spend)', '—', SUM, ALL, 'Account currency INR, as Meta returns it.'],
    impressions: ['Impressions', 'Meta', 'impressions', '—', SUM, ALL, ''],
    reach: ['Reach', 'Meta (estimated)', 'reach', '—', 'Meta’s de-duplicated value for the account or one selection; summed when several are selected (a deliberate choice, tagged “sum of N”: not de-duplicated, so people may be counted twice)', ALL, 'Meta describes reach as an estimate.'],
    frequency: ['Frequency', 'Meta (estimated)', 'frequency', 'impressions ÷ reach', 'Meta’s value for one selection; impressions ÷ summed reach for several', ALL, CHK],
    clicks: ['Clicks (all)', 'Meta', 'clicks', '—', SUM, ALL, ''],
    link_clicks: ['Link clicks', 'Meta action', 'link_click (actions)', '—', SUM, ALL, ACT],
    outbound_clicks: ['Outbound clicks', 'Meta action', 'outbound_clicks', '—', SUM, ALL, ACT],
    ctr_link: ['Link CTR', 'Calculated', 'link_click; impressions', 'link clicks ÷ impressions', RAT, ALL, 'Meta’s inline_link_click_ctr is not available through the connection. ' + NA],
    cpc_link: ['CPC (link)', 'Calculated', 'amount_spent; link_click', 'spend ÷ link clicks', RAT, ALL, CHK + ' (cost_per_link_click)'],
    ctr_all: ['CTR (all)', 'Calculated', 'clicks; impressions', 'clicks (all) ÷ impressions', RAT, ALL, CHK + ' (ctr)'],
    cpc_all: ['CPC (all)', 'Calculated', 'amount_spent; clicks', 'spend ÷ clicks (all)', RAT, ALL, CHK + ' (cpc)'],
    cpm: ['CPM', 'Calculated', 'amount_spent; impressions', 'spend ÷ impressions × 1,000', RAT, ALL, CHK + ' (cpm)'],
    installs: ['App installs', 'Meta action', 'mobile_app_install (actions)', '—', SUM, ALL, ACT],
    cpi: ['CPI', 'Calculated', 'amount_spent; mobile_app_install', 'spend ÷ installs', RAT, ALL, NA],
    trials: ['Trials started (all campaigns)', 'Meta action', 'start_trial_mobile_app: conversions:start_trial_mobile_app at campaign level; at ad set and ad level spend ÷ cost_per_conversion:start_trial_mobile_app, rounded (derived)', '—', SUM, 'campaign (Meta count); ad set, ad (derived)', 'Counted for every campaign whatever it optimises for. Derived counts are marked on the card. ' + ACT],
    trial_cac: ['Cost per trial', 'Calculated', 'amount_spent; trials', 'spend ÷ trials', RAT, ALL, NA],
    purchases: ['Purchases (all campaigns)', 'Meta action', 'omni_purchase (actions)', '—', SUM, ALL, 'Grouped purchase action; may include renewals depending on what the app sends. ' + ACT],
    purchase_cac: ['Cost per purchase', 'Calculated', 'amount_spent; omni_purchase', 'spend ÷ purchases', RAT, ALL, CHK + ' (cost_per_omni_purchase)'],
    value: ['Purchase value', 'Meta action value', 'omni_purchase_values (action_values)', '—', SUM, ALL, ACT],
    roas: ['ROAS (custom)', 'Calculated', 'omni_purchase_values; amount_spent', 'purchase value ÷ spend', RAT, ALL, 'Custom formula, not read from Meta’s purchase_roas, but ' + CHK.charAt(0).toLowerCase() + CHK.slice(1) + ' (purchase_roas)'],
    trial_rate: ['Install → trial', 'Dashboard-derived', 'trials; mobile_app_install', 'trials ÷ installs, same dates', RAT, ALL, 'Event totals, not a user cohort. ' + NA],
    t2p: ['Trial → purchase', 'Dashboard-derived', 'omni_purchase; trials', 'purchases ÷ trials, same dates', RAT, ALL, 'Purchases per trial event in the selected dates; not a cohort, can exceed 100%.'],
    inst_per_click: ['Installs per link click', 'Dashboard-derived', 'mobile_app_install; link_click', 'installs ÷ link clicks', RAT, ALL, 'Can exceed 1: different attribution paths.'],
    engagement: ['Post engagements', 'Meta action', 'post_engagement (actions)', '—', SUM, ALL, 'Grouped action that also includes link clicks and video plays. ' + ACT],
    er: ['Engagement rate', 'Calculated', 'post_engagement; impressions', 'post engagements ÷ impressions', RAT, ALL, NA],
    cpe: ['Cost per engagement', 'Calculated', 'amount_spent; post_engagement', 'spend ÷ post engagements', RAT, ALL, NA],
    reactions: ['Reactions', 'Meta action', 'post_reaction (actions)', '—', SUM, ALL, ACT],
    comments: ['Comments', 'Meta action', 'comment (actions)', '—', SUM, ALL, ACT],
    saves: ['Saves', 'Meta action', 'post_save (actions)', '—', SUM, ALL, ACT],
    shares: ['Shares', 'Meta action', 'post_shares', '—', SUM, 'account, campaign, ad set', 'Not available with ad set, ad, delivery or format filters: Meta doesn’t report it per ad.'],
    plays: ['Video plays', 'Meta', 'video_play_actions', '—', SUM, ALL, 'Starts, including autoplay. ' + ACT],
    plays3s: ['3-second plays', 'Meta', '3_second_video_plays', '—', SUM, 'account, campaign, ad set', 'Not available per ad.'],
    thruplays: ['ThruPlays', 'Meta', 'video_thruplay_watched_actions', '—', SUM, ALL, 'Played to the end or 15+ seconds. ' + ACT],
    cpthru: ['Cost per ThruPlay', 'Calculated', 'amount_spent; video_thruplay_watched_actions', 'spend ÷ ThruPlays', RAT, ALL, CHK + ' (cost_per_thruplay)'],
    avg_watch: ['Average play time', 'Meta', 'video_avg_time_watched_actions', '—', 'Meta’s value for one selection; weighted by plays for several', ALL, ''],
    vcr: ['Completion rate', 'Calculated', 'video_p100_watched_actions; video_play_actions', '100% plays ÷ plays', RAT, ALL, 'Not the ThruPlay rate. ' + NA],
    p100: ['Video quartiles', 'Meta', 'video_p25/p50/p75/p95/p100_watched_actions', '—', SUM, ALL, 'Play counts, not unique viewers.'],
    results: ['Meta results', 'Meta (structured)', 'results', '—', 'shown per row only: each row’s own optimisation result', 'campaign, ad set, ad', 'Tied to what each ad set optimises for; never used as all-campaign trials or purchases.'],
    cost_per_result: ['Meta cost per result', 'Meta (structured)', 'cost_per_result', '—', 'per row only', 'campaign, ad set, ad', 'Compare only between rows with the same result type and attribution.'],
    budget_active: ['Active daily budgets', 'Dashboard', 'daily_budget; effective_status', 'today’s daily budgets of active CBO campaigns + active ad sets of ABO campaigns', SUM, 'campaign, ad set', 'Today’s settings, not a history.'],
    planned: ['Planned spend', 'Dashboard', 'daily_budget; start/stop time', 'today’s daily budget × days run in the range', SUM, 'campaign, ad set', 'Estimate: budget changes in the past aren’t known.'],
    utilisation: ['Budget utilisation', 'Dashboard', 'amount_spent; planned spend', 'spend ÷ planned spend', RAT, 'campaign, ad set', 'Estimate, see planned spend.'],
    ads_active: ['Ads delivering', 'Dashboard', 'delivery.status', 'count of ads whose delivery status is active', 'count', 'ad', ''],
    chg: ['▲/▼ vs previous', 'Dashboard', 'same fields, previous period', 'current ÷ previous − 1', 'previous period = same length, just before', 'campaign-level filters only', 'Shows “previous period: 0” instead of dividing by zero.'],
  };
  window.METRICS = Object.fromEntries(Object.entries(M).map(([k, a]) => [k, {label: a[0], type: a[1], api: a[2], formula: a[3], agg: a[4], levels: a[5], note: a[6]}]));
  window.metricTip = (k) => { const m = METRICS[k]; if (!m) return ''; return m.label + ' (' + m.type + '). Meta field: ' + m.api + '.' + (m.formula !== '—' ? ' Formula: ' + m.formula + '.' : '') + ' Across rows: ' + m.agg + '.' + (m.note ? ' ' + m.note : ''); };
}

// attribution settings of the ad sets that spent in scope: rows with different settings must not be mixed silently
dash.calc('attrchk', {
  title: 'Attribution settings in scope', description: 'Distinct attribution_setting values of the ad sets that spent in the dates and campaign filters.', inputs: ['adsets', 'acct'],
  fn: (adsets, acct) => { const p = dash.params(); const s = [...new Set(adsets.filter((a) => a.spend > 0 && G.ok(p, 'campaign', a.campaign_id) && G.ok(p, 'adset', a.id)).map((a) => a.attribution_setting || 'unknown'))].sort();
    return [{settings: s.join(', '), mixed: s.length > 1 ? 1 : 0, timezone: (acct[0] || {}).timezone || ''}]; },
});

// the registry, account facts and thresholds as a table on the page
dash.draw('reg', (el) => {
  const a = dash.data('attrchk'); const f = a.status === 'ok' && a.data[0] ? a.data[0] : {}; const T = TH();
  const mk = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  const facts = mk('ul', undefined, 'regfacts');
  for (const t of [...((window.DEMO || {}).generated ? ['This page runs on generated demo data: no Meta account is connected.'] : []), 'Account time zone: ' + (f.timezone || 'loading…') + '. Hours on the page are in this time zone.', 'Currency: INR, as Meta returns spend and budgets.',
    'Attribution setting of the ad sets that spent in scope: ' + (f.settings || 'loading…') + (f.mixed ? ' — mixed: trials and purchases add up different windows.' : '.'),
    'Meta Graph API version: not available — the data source doesn’t report one.',
    'Action report time (action_report_time): not available — the data source doesn’t expose it.',
    'Estimated metrics: Meta describes reach and frequency as estimates. The data source returns no estimated or in-development flag for other fields.',
    'End date: the last day you pick is included.']) facts.append(mk('li', t));
  const tbl = mk('table', undefined, 'gx reg'); const th = mk('thead'); const hr = mk('tr');
  for (const h of ['Metric', 'Type', 'Meta field / action', 'Formula', 'Across rows', 'Levels', 'Notes']) hr.append(mk('th', h)); th.append(hr);
  const tb = mk('tbody'); for (const m of Object.values(METRICS)) { const tr = mk('tr'); for (const v of [m.label, m.type, m.api, m.formula, m.agg, m.levels, m.note]) tr.append(mk('td', v, 'l')); tb.append(tr); }
  tbl.append(th, tb); const wrap = mk('div', undefined, 'tscroll'); wrap.append(tbl);
  const rules = mk('ul', undefined, 'regfacts'); for (const [k, l] of Object.entries(THL)) rules.append(mk('li', l + ': ' + T[k] + (T[k] !== THD[k] ? ' (default ' + THD[k] + ')' : '')));
  el.replaceChildren(mk('h4', 'Account and connection'), facts, mk('h4', 'Rules and thresholds in use (dashboard defaults, not Meta standards; edit them under Rules and thresholds)'), rules, mk('h4', 'Every metric'), wrap);
});
