// ===== demo.js — a seeded, fictional Meta Ads account in the Meta Ads connector's answer shape =====
// "Notely" is a made-up Android subscription app. Every number is generated: the same dates always give the same data.
// Answers come out as the page's loaders expect them from the connector (money as {value, unit}, counts as strings,
// structured results, actions with no events left out as null), so the real parsing code runs on them.
(function () {
  const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const add = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const span = (a, b) => { const out = []; for (let d = a; d <= b; d = add(d, 1)) out.push(d); return out; };
  // deterministic noise: the same key always gives the same number in [0, 1)
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rnd = (key) => { let t = hash(key) + 0x6d2b79f5; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const jitter = (key, amt) => 1 + (rnd(key) * 2 - 1) * amt;
  const T = today();
  const PRICE = {quarter: 399, year: 1499}; // the fictional app's plans, in rupees

  // ---- the fictional account ----
  const C = [ // id, short name, goal, budget/day (CBO) or null (ABO), start (days ago), stop (days ago or null), CPM, attribution
    ['2381000000000101', 'TrialScale_Notely', 'trial', 4000, 75, null, 62, '7d_click'],
    ['2381000000000102', 'CreativeTest_Notely', 'trial', null, 60, null, 48, '7d_click'],
    ['2381000000000103', 'PurchaseScale_Notely', 'purchase', 5000, 45, null, 118, '7d_click'],
    ['2381000000000104', 'Retarget_Notely', 'purchase', 1500, 40, null, 165, '7d_click'],
    ['2381000000000105', 'InstallBoost_Notely', 'install', 2500, 90, 25, 38, '7d_click'],
    ['2381000000000106', 'TrialScale2_Notely', 'trial', 3000, 18, null, 70, '7d_click'],
  ].map(([id, short, goal, budget, start, stop, cpm, attr], i) => ({id, short, goal, budget, cpm, attr, start: add(T, -start), stop: stop === null ? null : add(T, -stop),
    name: 'META|' + (budget ? 'CBO' : 'ABO') + '|IN|EN|android|app|subs|' + short + '|' + goal + '|' + add(T, -start).slice(5), idx: i}));
  const HOOKS = ['Notes from a lecture', 'Exam week plan', 'Messy desk, tidy notes', 'Scan a whiteboard', 'Study with me', 'Voice to notes', 'One app for class', 'Topper’s routine', 'Before and after', 'Free trial offer', 'Yearly plan saving', 'Student review', 'Come back offer', 'App tour', 'Install in 10 seconds', 'Works offline'];
  const CREATIVE = Array.from({length: 16}, (_, i) => { const n = 'NT' + String(i + 1).padStart(3, '0');
    return {code: n, name: 'Notely_android|' + n + '|' + HOOKS[i], ctr: 0.0035 + rnd('ctr' + n) * 0.006, inst: 0.25 + rnd('ins' + n) * 0.2, trial: 0.05 + rnd('tr' + n) * 0.09, video: i % 5 !== 3}; });
  // ad sets and ads: which creatives run in which campaign (several run in more than one, like a real account)
  const PLAN = {0: [[0, 1, 2, 5]], 1: [[0], [1], [2], [3], [4], [5], [6], [7], [8], [9]], 2: [[0, 2, 10, 11]], 3: [[2, 11, 12]], 4: [[13, 14, 15]], 5: [[0, 5, 6, 9]]};
  const ADSETS = [], ADS = [];
  C.forEach((c) => PLAN[c.idx].forEach((crs, j) => {
    const s = {id: String(BigInt(c.id) * 10n + BigInt(j)), campaign: c, name: c.budget ? 'Notely_android|' + c.short + '|broad' : CREATIVE[crs[0]].name, budget: c.budget ? null : 400 + Math.round(rnd('sb' + c.id + j) * 6) * 100};
    ADSETS.push(s);
    crs.forEach((k, m) => ADS.push({id: String(BigInt(s.id) * 100n + BigInt(m)), adset: s, campaign: c, cr: CREATIVE[k], weight: 0.5 + rnd('w' + s.id + k)}));
  }));
  // about one ad in five was switched off part-way: it stops spending that day and its budget moves to the ads still running
  for (const a of ADS) { const c = a.campaign, off = rnd('dl' + a.id) >= 0.8 && add(T, -(6 + Math.floor(rnd('off' + a.id) * 12))); a.stop = c.stop || (off && off > c.start ? off : null); }
  const runs = (a, d) => d >= a.campaign.start && (!a.stop || d <= a.stop) && d <= T;
  const shareOf = (a, d) => a.weight / ADS.filter((x) => (a.adset.budget ? x.adset === a.adset : x.campaign === a.campaign) && runs(x, d)).reduce((t, x) => t + x.weight, 0);
  for (const s of ADSETS) { const ads = ADS.filter((a) => a.adset === s); s.stop = ads.every((a) => a.stop) ? ads.map((a) => a.stop).sort().pop() : null; }
  const budgetOf = (a) => a.adset.budget || a.campaign.budget;

  // ---- one ad, one day: every count Meta would report ----
  const memo = new Map();
  const day = (a, d) => {
    const k = a.id + d; if (memo.has(k)) return memo.get(k);
    const c = a.campaign, live = runs(a, d), r = {};
    const lag = !live && a.stop && d > a.stop && d <= add(a.stop, 7); // conversions credited after the ad stopped
    if (live) {
      const dow = [0.9, 1.05, 1.05, 1, 1.05, 1.1, 0.95][new Date(d + 'T00:00:00Z').getUTCDay()];
      const part = d === T ? 0.45 : 1; // today is a part-day
      r.spend = Math.round(budgetOf(a) * shareOf(a, d) * 0.92 * dow * part * jitter('s' + k, 0.18) * 100) / 100;
      r.impressions = Math.round(r.spend / (c.cpm * jitter('m' + k, 0.15)) * 1000);
      r.link_click = Math.round(r.impressions * a.cr.ctr * jitter('l' + k, 0.2));
      r.clicks = Math.round(r.link_click * (1.15 + rnd('c' + k) * 0.15));
      r.outbound_clicks = Math.round(r.link_click * 0.99);
      r.mobile_app_install = Math.round(r.link_click * a.cr.inst * jitter('i' + k, 0.2));
      const tr = c.goal === 'trial' ? 1.15 : c.goal === 'purchase' ? 0.6 : 0.8;
      r.trials = Math.round(r.mobile_app_install * a.cr.trial * tr * jitter('t' + k, 0.35));
      r.omni_purchase = Math.round(r.trials * (c.goal === 'purchase' ? 0.55 : 0.28) * jitter('p' + k, 0.4) + (c.goal === 'purchase' && rnd('pp' + k) < 0.3 ? 1 : 0));
      r.value = r.omni_purchase * (rnd('v' + k) < 0.7 ? PRICE.quarter : PRICE.year);
      r.post_engagement = Math.round(r.impressions * (0.12 + rnd('e' + a.cr.code) * 0.08));
      r.post_reaction = Math.round(r.post_engagement * 0.016 * jitter('r' + k, 0.3));
      r.comment = rnd('cm' + k) < 0.12 ? 1 : 0; r.post_save = Math.round(r.post_engagement * 0.0004 * jitter('sv' + k, 0.5)); r.post_shares = Math.round(r.post_engagement * 0.002);
      if (a.cr.video) { r.plays = Math.round(r.impressions * 0.62); const keep = 0.08 + rnd('k' + a.cr.code) * 0.08; r.p25 = Math.round(r.plays * keep * 1.6); r.p50 = Math.round(r.p25 * 0.6); r.p75 = Math.round(r.p50 * 0.45); r.p95 = Math.round(r.p75 * 0.5); r.p100 = Math.round(r.p95 * 0.85);
        r.thru = Math.round(r.plays * keep * 0.9); r.plays3s = Math.round(r.plays * 0.25); r.watch = Math.round(3 + keep * 20); }
    } else if (lag) {
      const f = Math.max(0, 1 - (Date.parse(d) - Date.parse(a.stop)) / (8 * 864e5)), base = day(a, a.stop);
      r.spend = 0; r.impressions = 0; r.clicks = 0; r.mobile_app_install = Math.round((base.mobile_app_install || 0) * 0.08 * f); r.trials = Math.round((base.trials || 0) * 0.25 * f);
      r.omni_purchase = Math.round((base.omni_purchase || 0) * 0.4 * f + (rnd('lp' + k) < 0.4 * f ? 1 : 0)); r.value = r.omni_purchase * PRICE.quarter;
    }
    memo.set(k, r); return r;
  };
  const SUMK = ['spend', 'impressions', 'link_click', 'clicks', 'outbound_clicks', 'mobile_app_install', 'trials', 'omni_purchase', 'value', 'post_engagement', 'post_reaction', 'comment', 'post_save', 'post_shares', 'plays', 'p25', 'p50', 'p75', 'p95', 'p100', 'thru', 'plays3s'];
  const total = (ads, days) => { const t = {}; let w = 0, wp = 0;
    for (const a of ads) for (const d of days) { const r = day(a, d); for (const k of SUMK) if (r[k] !== undefined) t[k] = (t[k] || 0) + r[k]; if (r.watch) { w += r.watch * r.plays; wp += r.plays; } }
    for (const k of SUMK) if (t[k] !== undefined) t[k] = k === 'spend' || k === 'value' ? Math.round(t[k] * 100) / 100 : Math.round(t[k]);
    if (wp) t.watch = Math.round(w / wp); t.ndays = days.length; return t; };
  // reach is not additive: people see an ad more often the longer it runs, and audiences overlap across campaigns
  const reachOf = (t, key, overlap = 1) => (t.impressions ? Math.round(t.impressions / Math.min(6, (1.1 + 0.05 * Math.pow(t.ndays, 0.85)) * jitter('rf' + key, 0.12)) * overlap) : 0);

  // ---- rows in the connector's shape ----
  const inr = (v) => ({value: String(v), unit: 'INR'});
  const cnt = (v) => (v ? String(v) : null); // Meta leaves out actions with no events
  const WIN = {default: 1, '1d_click': 0.72, '7d_click': 1, '28d_click': 1.07, '1d_view': 0.16};
  const GOAL = {trial: ['conversions:start_trial_mobile_app', 'trials', 'In-app trials started'], purchase: ['actions:omni_purchase', 'omni_purchase', 'Purchases'], install: ['actions:mobile_app_install', 'mobile_app_install', 'App installs']};
  const row = (t, level, goal, wins, key) => {
    const o = {amount_spent: inr(t.spend || 0), impressions: String(t.impressions || 0), clicks: String(t.clicks || 0), link_click: cnt(t.link_click), outbound_clicks: cnt(t.outbound_clicks),
      mobile_app_install: cnt(t.mobile_app_install), omni_purchase: cnt(t.omni_purchase), omni_purchase_values: t.value ? inr(t.value) : null, post_engagement: cnt(t.post_engagement), post_reaction: cnt(t.post_reaction),
      comment: cnt(t.comment), post_save: cnt(t.post_save), video_play_actions: cnt(t.plays), video_thruplay_watched_actions: cnt(t.thru), video_avg_time_watched_actions: t.watch ? String(t.watch) : null,
      video_p25_watched_actions: cnt(t.p25), video_p50_watched_actions: cnt(t.p50), video_p75_watched_actions: cnt(t.p75), video_p95_watched_actions: cnt(t.p95), video_p100_watched_actions: cnt(t.p100)};
    const reach = reachOf(t, key); o.reach = String(reach); o.frequency = reach ? (t.impressions / reach).toFixed(6) : '0';
    if (level !== 'ad') { o.post_shares = cnt(t.post_shares); o['3_second_video_plays'] = cnt(t.plays3s); }
    if (level === 'campaign' && t.trials) o['conversions:start_trial_mobile_app'] = String(t.trials);
    if (level !== 'campaign' && level !== 'ad_account' && t.trials && t.spend) o['cost_per_conversion:start_trial_mobile_app'] = (t.spend / t.trials).toFixed(6);
    if (goal && level !== 'ad_account') {
      const [ind, k, label] = GOAL[goal], v = t[k] || 0, ws = ['default', ...wins.filter((w) => w !== 'default')];
      o.results = v || t.spend ? {indicator: ind, values: ws.map((w) => ({attribution_windows: [w], value: String(Math.round(v * WIN[w]))}))} : {indicator: ind, value: 'Not available'};
      o.cost_per_result = v ? {conversion_type: label, values: ws.map((w) => ({attribution_windows: [w], value: (t.spend / Math.max(1, Math.round(v * WIN[w]))).toFixed(2)}))} : {value: 'Not available (' + label + ')'};
    }
    return o;
  };
  const camInfo = (c) => ({id: c.id, name: c.name, objective: 'OUTCOME_APP_PROMOTION', effective_status: c.stop ? 'PAUSED' : 'ACTIVE', attribution_setting: c.attr, start_time: c.start + 'T00:00:00+0530',
    ...(c.stop ? {stop_time: c.stop + 'T23:59:59+0530'} : {}), ...(c.budget ? {daily_budget: inr(c.budget), budget_remaining: inr(c.budget)} : {})});
  const setInfo = (s) => ({id: s.id, name: s.name, campaign_id: s.campaign.id, campaign_name: s.campaign.name, effective_status: s.stop ? 'PAUSED' : 'ACTIVE', attribution_setting: s.campaign.attr,
    optimization_goal: {trial: 'APP_INSTALLS_AND_OFFSITE_CONVERSIONS', purchase: 'OFFSITE_CONVERSIONS', install: 'APP_INSTALLS'}[s.campaign.goal], start_time: s.campaign.start + 'T00:00:00+0530', ...(s.stop ? {end_time: s.stop + 'T23:59:59+0530'} : {}), ...(s.budget ? {daily_budget: inr(s.budget)} : {})});
  const adInfo = (a) => ({id: a.id, name: a.cr.name, campaign_id: a.campaign.id, campaign_name: a.campaign.name, adset_id: a.adset.id, adset_name: a.adset.name, creative_id: 'cr' + a.cr.code, objective: 'OUTCOME_APP_PROMOTION',
    attribution_setting: a.campaign.attr, effective_status: a.stop ? 'PAUSED' : 'ACTIVE', delivery: {status: a.stop ? 'inactive' : 'active'}});

  // ---- breakdown shares (each set adds up to 1) ----
  const SPLIT = {
    publisher_platform: [['facebook', 0.58], ['instagram', 0.34], ['audience_network', 0.06], ['messenger', 0.02]],
    platform_position: {facebook: [['feed', 0.55], ['facebook_reels', 0.3], ['story', 0.15]], instagram: [['instagram_reels', 0.55], ['feed', 0.25], ['instagram_stories', 0.2]], audience_network: [['an_classic', 1]], messenger: [['messenger_inbox', 1]]},
    impression_device: [['android_smartphone', 0.93], ['android_tablet', 0.05], ['other', 0.02]],
    device_platform: [['mobile_app', 0.97], ['mobile_web', 0.03]],
    age: [['18-24', 0.34], ['25-34', 0.38], ['35-44', 0.17], ['45-54', 0.07], ['55-64', 0.03], ['65+', 0.01]],
    gender: [['male', 0.62], ['female', 0.35], ['unknown', 0.03]],
    region: [['Maharashtra', 0.17], ['Uttar Pradesh', 0.13], ['Karnataka', 0.1], ['Tamil Nadu', 0.09], ['Delhi', 0.08], ['Gujarat', 0.07], ['West Bengal', 0.07], ['Telangana', 0.06], ['Rajasthan', 0.06], ['Bihar', 0.05], ['Kerala', 0.04], ['Madhya Pradesh', 0.04], ['Punjab', 0.04]],
    country: [['IN', 0.985], ['AE', 0.01], ['NP', 0.005]],
  };
  const combos = (bds) => { // every combination of the asked-for breakdowns with its share
    let out = [[{}, 1]];
    for (const b of bds) out = out.flatMap(([o, s]) => { const list = b === 'platform_position' ? SPLIT.platform_position[o.publisher_platform] || [['feed', 1]] : SPLIT[b]; return list.map(([v, w]) => [{...o, [b]: v}, s * w]); });
    return out;
  };
  // how well each breakdown value converts and engages: [[dims, share], …] -> [[dims, share, click factor, engagement factor], …],
  // scaled so the shares and the share-weighted factors add up to exactly 1
  const CLICKS = ['link_click', 'clicks', 'outbound_clicks', 'mobile_app_install', 'trials', 'omni_purchase'], ENGAGE = ['post_engagement', 'post_reaction', 'post_save', 'post_shares'];
  const quality = (list) => {
    const q = (kind, dims) => Object.entries(dims).reduce((x, [b, v]) => x * (0.72 + 0.6 * rnd(kind + b + (b === 'platform_position' ? dims.publisher_platform : '') + v)), 1);
    const W = list.reduce((x, r) => x + r[1], 0), rows = list.map(([dims, s]) => [dims, s / W, q('cq', dims), q('eq', dims)]);
    const mc = rows.reduce((x, r) => x + r[1] * r[2], 0), me = rows.reduce((x, r) => x + r[1] * r[3], 0); return rows.map(([o, s, c, e]) => [o, s, c / mc, e / me]); };
  // divide a total over breakdown rows; each row's rounding error is carried to the next, so the rows add back up to the total exactly
  const divide = (t, parts, key) => { const carry = Object.fromEntries(SUMK.map((k) => [k, k === 'spend' ? 0 : rnd('cy' + key + k) - 0.5]));
    return parts.map(([, s, c, e]) => { const o = {ndays: t.ndays, watch: t.watch};
      for (const k of SUMK) { if (t[k] === undefined || k === 'value') continue; const u = k === 'spend' ? 100 : 1, x = t[k] * s * (CLICKS.includes(k) ? c : ENGAGE.includes(k) ? e : 1) + carry[k]; o[k] = Math.round(x * u) / u; carry[k] = x - o[k]; }
      if (t.value !== undefined) o.value = t.omni_purchase ? Math.round(t.value * o.omni_purchase / t.omni_purchase * 100) / 100 : 0; // money follows the purchases
      return o; }); };
  const empty = (t) => SUMK.every((k) => !t[k]);
  const HOURS = Array.from({length: 24}, (_, h) => 0.4 + Math.sin(((h - 6) / 24) * Math.PI * 2) * 0.25 + (h >= 19 && h <= 23 ? 0.45 : 0) + (h < 6 ? -0.1 : 0));
  const HQ = quality(HOURS.map((s, h) => [{hour: h}, s]));

  // ---- periods: whole range, days, weeks or months ----
  const periods = (s, u, grain) => {
    const days = span(s, u);
    if (!grain || grain === 'all_days') return [[s, u, days]];
    if (grain === '1') return days.map((d) => [d, d, [d]]);
    if (grain === '7') { const out = []; for (let i = 0; i < days.length; i += 7) { const ch = days.slice(i, i + 7); out.push([ch[0], ch[ch.length - 1], ch]); } return out; }
    const m = new Map(); for (const d of days) { const k = d.slice(0, 7); if (!m.has(k)) m.set(k, []); m.get(k).push(d); } return [...m.values()].map((ch) => [ch[0], ch[ch.length - 1], ch]);
  };
  const ENT = {campaign: () => C.map((c) => [camInfo(c), ADS.filter((a) => a.campaign === c), c.goal, c.id]), adset: () => ADSETS.map((s) => [setInfo(s), ADS.filter((a) => a.adset === s), s.campaign.goal, s.id]),
    ad: () => ADS.map((a) => [adInfo(a), [a], a.campaign.goal, a.id]), ad_account: () => [[{id: 'act_demo', name: 'Notely (demo)', timezone_name: 'Asia/Kolkata'}, ADS, null, 'acct']]};
  // one dataset: level × period × breakdowns, like ads_get_ad_entities
  const report = ({level = 'campaign', since, until, grain, bds = [], wins = ['default'], overlap = 0.82}) => {
    const out = [];
    for (const [info, ads, goal, key] of ENT[level]()) for (const [ps, pu, days] of periods(since, until, grain)) {
      if (bds.includes('hourly_stats_aggregated_by_advertiser_time_zone')) {
        for (const d of days) divide(total(ads, [d]), HQ, key + d).forEach((t, h) => { if (empty(t)) return;
          out.push({...info, ...row(t, level, goal, wins, key + d + h), date_start: d, date_stop: d, hourly_stats_aggregated_by_advertiser_time_zone: String(h).padStart(2, '0') + ':00:00 - ' + String(h).padStart(2, '0') + ':59:59'}); });
        continue;
      }
      const parts = quality(combos(bds.filter((b) => b !== 'action_reaction')).map(([o, s]) => [o, s * jitter(key + JSON.stringify(o), 0.08)])), ts = divide(total(ads, days), parts, key + ps);
      for (const [i, [dims]] of parts.entries()) {
        const t = ts[i]; if (parts.length > 1 && empty(t)) continue;
        const r = {...info, ...row(t, level, goal, wins, key + ps + JSON.stringify(dims)), ...dims, date_start: ps, date_stop: pu};
        if (level === 'ad_account' && !bds.length) r.reach = String(Math.round(+r.reach * overlap)), r.frequency = +r.reach ? (t.impressions / +r.reach).toFixed(6) : '0';
        if (bds.includes('action_reaction')) for (const [rk, w] of [['like', 0.78], ['love', 0.12], ['care', 0.03], ['haha', 0.04], ['wow', 0.02], ['sad', 0.005], ['angry', 0.005]]) r['post_reaction:' + rk] = String(Math.round((t.post_reaction || 0) * w));
        out.push(r);
      }
    }
    return out;
  };
  const wrap = (rows) => JSON.stringify({ad_entities: JSON.stringify(rows)});
  const BD = {bd_demo: ['age', 'gender'], bd_place: ['publisher_platform', 'platform_position', 'impression_device'], bd_region: ['region'], bd_country: ['country'], bd_device: ['device_platform']};
  // dataset id -> [connector answer, loader args], for the dates and options in params
  const answers = (p) => {
    const s = p.since, u = p.until, ps = p.psince, pu = p.puntil, wins = [p.attr || 'default'], grain = p.grain || '1';
    const A = {}, put = (id, level, o) => { A[id] = [wrap(report({level, wins, ...o})), {level, action_attribution_windows: wins}]; };
    put('camps', 'campaign', {since: s, until: u}); put('camps_prev', 'campaign', {since: ps, until: pu});
    put('adsets', 'adset', {since: s, until: u}); put('ads', 'ad', {since: s, until: u});
    put('acct', 'ad_account', {since: s, until: u}); put('acct_prev', 'ad_account', {since: ps, until: pu});
    put('trend', 'campaign', {since: s, until: u, grain}); put('trend_prev', 'campaign', {since: ps, until: pu, grain}); put('trend_acct', 'ad_account', {since: s, until: u, grain});
    put('hourly', 'ad_account', {since: s, until: u, bds: ['hourly_stats_aggregated_by_advertiser_time_zone']});
    for (const [id, bds] of Object.entries(BD)) put(id, 'campaign', {since: s, until: u, bds});
    put('bd_reaction', 'ad_account', {since: s, until: u, bds: ['action_reaction']});
    const xb = [].concat(p.x_bd || []).filter((b) => b in SPLIT || b === 'hourly_stats_aggregated_by_advertiser_time_zone' || b === 'action_reaction');
    put('explore', p.x_level || 'campaign', {since: s, until: u, grain: p.x_grain || 'all_days', bds: xb});
    A.creatives = [JSON.stringify({ad_creatives: CREATIVE.map((c) => ({id: 'cr' + c.code, name: c.code, object_type: c.video ? 'VIDEO' : 'PHOTO'}))}), {}];
    return A;
  };
  window.DEMO = {generated: true, answers, today, add, campaigns: C, ads: ADS, creatives: CREATIVE};
})();
