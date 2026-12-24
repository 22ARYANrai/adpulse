// Synthetic Meta Ads answers in the connector's own shape (ad_entities as a JSON string, money as {value, unit},
// counts as strings, structured results, actions Meta leaves out as null). Numbers are chosen so every expected
// figure below can be worked out by hand.
const inr = (v) => ({value: String(v), unit: 'INR'});
const res = (indicator, v) => ({indicator, values: [{value: String(v), attribution_windows: ['default']}]});
const cpr = (type, v) => ({conversion_type: type, values: [{value: String(v), attribution_windows: ['default']}]});
const CN = {
  c1: 'META|CBO|IN|EN|android|app|subs|TrialCamp_Notely|trial|Dec 1',
  c2: 'META|CBO|IN|EN|android|app|subs|PurchaseCamp_Notely|Purchase|Dec 1',
  c3: 'META|CBO|IN|EN|android|app|subs|IdleCamp_Notely|trial|Dec 9',
};
const vid = (plays, p25, p50, p75, p95, p100, thru, avg) => ({video_play_actions: String(plays), video_p25_watched_actions: String(p25), video_p50_watched_actions: String(p50),
  video_p75_watched_actions: String(p75), video_p95_watched_actions: String(p95), video_p100_watched_actions: String(p100), video_thruplay_watched_actions: String(thru), video_avg_time_watched_actions: String(avg)});
const camp = {
  c1: {id: 'c1', name: CN.c1, objective: 'OUTCOME_APP_PROMOTION', effective_status: 'ACTIVE', daily_budget: inr(500), start_time: '2026-12-01T00:00:00+0530', attribution_setting: '7d_click',
    amount_spent: inr(1000), impressions: '100000', reach: '60000', frequency: '1.666667', clicks: '500', link_click: '400', outbound_clicks: '390', mobile_app_install: '100',
    omni_purchase: '5', omni_purchase_values: inr(745), 'conversions:start_trial_mobile_app': '20', results: res('actions:start_trial_mobile_app', 20), cost_per_result: cpr('start_trial', 50),
    post_engagement: '3000', post_reaction: '50', comment: '2', post_save: '3', post_shares: '4', '3_second_video_plays': '9000', ...vid(20000, 10000, 6000, 3000, 1500, 1000, 4000, 6)},
  c2: {id: 'c2', name: CN.c2, objective: 'OUTCOME_APP_PROMOTION', effective_status: 'ACTIVE', daily_budget: inr(1000), start_time: '2026-12-01T00:00:00+0530', attribution_setting: '7d_click',
    amount_spent: inr(2000), impressions: '100000', reach: '50000', frequency: '2', clicks: '800', link_click: '600', outbound_clicks: '590', mobile_app_install: '150',
    omni_purchase: '10', omni_purchase_values: inr(1490), 'conversions:start_trial_mobile_app': '30', results: res('actions:omni_purchase', 10), cost_per_result: cpr('purchase', 200),
    post_engagement: '5000', post_reaction: '30', comment: '0', post_save: '1', post_shares: '2', '3_second_video_plays': '15000', ...vid(30000, 12000, 6000, 2000, 1000, 600, 5000, 4)},
  c3: {id: 'c3', name: CN.c3, objective: 'OUTCOME_APP_PROMOTION', effective_status: 'PAUSED', start_time: '2026-12-09T00:00:00+0530', attribution_setting: '7d_click',
    amount_spent: inr(0), impressions: '0', reach: '0', frequency: '0', clicks: '0', link_click: null, outbound_clicks: null, mobile_app_install: null, omni_purchase: null, omni_purchase_values: null,
    results: null, cost_per_result: null, post_engagement: null, post_reaction: null, comment: null, post_save: null, post_shares: null, '3_second_video_plays': null,
    video_play_actions: null, video_thruplay_watched_actions: null, video_avg_time_watched_actions: null},
};
const ad = (id, name, c, s, o) => ({id, name, campaign_id: c, campaign_name: CN[c], adset_id: s, adset_name: 'Notely_android|' + s, creative_id: 'cr_' + id, effective_status: 'ACTIVE', delivery: {status: o.delivery || 'active'}, objective: 'OUTCOME_APP_PROMOTION', attribution_setting: '7d_click', ...o});
const ads = [
  ad('1201', 'Notely_android|NT010', 'c1', 's1', {amount_spent: inr(600), impressions: '60000', reach: '40000', frequency: '1.5', clicks: '300', link_click: '240', outbound_clicks: '230', mobile_app_install: '60', omni_purchase: '3', omni_purchase_values: inr(447),
    'cost_per_conversion:start_trial_mobile_app': '30', results: res('actions:start_trial_mobile_app', 20), cost_per_result: cpr('start_trial', 30), post_engagement: '1800', post_reaction: '30', comment: '1', post_save: '2', ...vid(12000, 6000, 3600, 1800, 900, 600, 2400, 6), delivery: 'inactive'}),
  ad('1203', 'Notely_android|NT006', 'c1', 's1', {amount_spent: inr(400), impressions: '40000', reach: '30000', frequency: '1.333333', clicks: '200', link_click: '160', outbound_clicks: '160', mobile_app_install: '40', omni_purchase: '2', omni_purchase_values: inr(298),
    'cost_per_conversion:start_trial_mobile_app': null, results: res('actions:start_trial_mobile_app', 0), cost_per_result: cpr('start_trial', 0), post_engagement: '1200', post_reaction: '20', comment: '1', post_save: '1', ...vid(8000, 4000, 2400, 1200, 600, 400, 1600, 6)}),
  ad('1202', 'Notely_android|NT010', 'c2', 's2', {amount_spent: inr(1500), impressions: '60000', reach: '35000', frequency: '1.714286', clicks: '600', link_click: '450', outbound_clicks: '445', mobile_app_install: '120', omni_purchase: '8', omni_purchase_values: inr(1192),
    'cost_per_conversion:start_trial_mobile_app': '50', results: res('actions:omni_purchase', 8), cost_per_result: cpr('purchase', 187.5), post_engagement: '3000', post_reaction: '20', comment: '0', post_save: '1', ...vid(18000, 7200, 3600, 1200, 600, 360, 3000, 4)}),
  ad('1204', 'Notely_android|NT005', 'c2', 's2', {amount_spent: inr(500), impressions: '40000', reach: '25000', frequency: '1.6', clicks: '200', link_click: '150', outbound_clicks: '145', mobile_app_install: '30', omni_purchase: '2', omni_purchase_values: inr(298),
    'cost_per_conversion:start_trial_mobile_app': null, results: res('actions:omni_purchase', 2), cost_per_result: cpr('purchase', 250), post_engagement: '2000', post_reaction: '10', comment: '0', post_save: '0', ...vid(12000, 4800, 2400, 800, 400, 240, 2000, 4)}),
];
const adsets = [
  {id: 's1', name: 'Notely_android|s1', campaign_id: 'c1', campaign_name: CN.c1, effective_status: 'ACTIVE', attribution_setting: '7d_click', amount_spent: inr(1000), impressions: '100000', reach: '60000', frequency: '1.666667', 'cost_per_conversion:start_trial_mobile_app': '50'},
  {id: 's2', name: 'Notely_android|s2', campaign_id: 'c2', campaign_name: CN.c2, effective_status: 'ACTIVE', attribution_setting: '7d_click', amount_spent: inr(2000), impressions: '100000', reach: '50000', frequency: '2', 'cost_per_conversion:start_trial_mobile_app': '66.666667'},
];
const acct = [{id: 'act', name: 'Notely (test)', timezone_name: 'Asia/Calcutta', amount_spent: inr(3000), impressions: '200000', reach: '95000', frequency: '2.105263', clicks: '1300', link_click: '1000', mobile_app_install: '250', omni_purchase: '15', video_avg_time_watched_actions: '4.8'}];
const acctPrev = [{id: 'act', amount_spent: inr(2500), impressions: '180000', reach: '90000', frequency: '2', clicks: '1000', link_click: '800'}];
const campsPrev = [
  {id: 'c1', name: CN.c1, objective: 'OUTCOME_APP_PROMOTION', effective_status: 'ACTIVE', amount_spent: inr(800), impressions: '90000', reach: '55000', clicks: '400', link_click: '320', mobile_app_install: '80', 'conversions:start_trial_mobile_app': '16', omni_purchase: null, omni_purchase_values: null},
  {id: 'c2', name: CN.c2, objective: 'OUTCOME_APP_PROMOTION', effective_status: 'ACTIVE', amount_spent: inr(1700), impressions: '90000', reach: '45000', clicks: '600', link_click: '480', mobile_app_install: '120', 'conversions:start_trial_mobile_app': '24', omni_purchase: '0', omni_purchase_values: inr(0)},
];
// two days, campaign × day; each campaign's days add up to its totals
const half = (c, d, f) => { const o = {id: c.id, name: c.name, date_start: d, date_stop: d}; for (const k of ['impressions', 'reach', 'clicks', 'link_click', 'outbound_clicks', 'mobile_app_install', 'omni_purchase', 'conversions:start_trial_mobile_app', 'post_engagement', 'video_play_actions']) o[k] = c[k] == null ? null : String(Math.round(+c[k] * f));
  o.amount_spent = inr(+c.amount_spent.value * f); o.omni_purchase_values = c.omni_purchase_values ? inr(+c.omni_purchase_values.value * f) : null; return o; };
const trend = [half(camp.c1, '2026-12-10', 0.4), half(camp.c1, '2026-12-11', 0.6), half(camp.c2, '2026-12-10', 0.5), half(camp.c2, '2026-12-11', 0.5)];
const trendAcct = [{id: 'act', date_start: '2026-12-10', date_stop: '2026-12-10', amount_spent: inr(1400), impressions: '90000', reach: '50000'}, {id: 'act', date_start: '2026-12-11', date_stop: '2026-12-11', amount_spent: inr(1600), impressions: '110000', reach: '60000'}];
const place = [
  {id: 'c1', name: CN.c1, publisher_platform: 'facebook', platform_position: 'feed', impression_device: 'android_smartphone', amount_spent: inr(600), impressions: '60000', link_click: '240', mobile_app_install: '60', post_engagement: '1500', 'conversions:start_trial_mobile_app': '12'},
  {id: 'c1', name: CN.c1, publisher_platform: 'instagram', platform_position: 'reels', impression_device: 'android_smartphone', amount_spent: inr(400), impressions: '40000', link_click: '160', mobile_app_install: '40', post_engagement: '1500', 'conversions:start_trial_mobile_app': '8'},
  {id: 'c2', name: CN.c2, publisher_platform: 'facebook', platform_position: 'feed', impression_device: 'android_smartphone', amount_spent: inr(2000), impressions: '100000', link_click: '600', mobile_app_install: '150', post_engagement: '5000', 'conversions:start_trial_mobile_app': '30'},
];
const creatives = [{id: 'cr_1201', name: 'v1', object_type: 'VIDEO'}, {id: 'cr_1202', name: 'v2', object_type: 'VIDEO'}, {id: 'cr_1203', name: 'v3', object_type: 'VIDEO'}, {id: 'cr_1204', name: 'v4', object_type: 'VIDEO'}];
const wrap = (rows) => JSON.stringify({ad_entities: JSON.stringify(rows)});
// dataset id -> [connector answer, loader args]
const ANSWERS = {
  camps: [wrap(Object.values(camp)), {level: 'campaign'}], camps_prev: [wrap(campsPrev), {level: 'campaign'}], adsets: [wrap(adsets), {level: 'adset'}], ads: [wrap(ads), {level: 'ad'}],
  acct: [wrap(acct), {level: 'ad_account'}], acct_prev: [wrap(acctPrev), {level: 'ad_account'}], trend: [wrap(trend), {level: 'campaign'}], trend_prev: [wrap([]), {level: 'campaign'}],
  trend_acct: [wrap(trendAcct), {level: 'ad_account'}], hourly: [wrap([]), {level: 'ad_account'}], bd_demo: [wrap([]), {level: 'campaign'}], bd_place: [wrap(place), {level: 'campaign'}],
  bd_region: [wrap([]), {level: 'campaign'}], bd_country: [wrap([]), {level: 'campaign'}], bd_device: [wrap([]), {level: 'campaign'}], bd_reaction: [wrap([]), {level: 'ad_account'}],
  explore: [wrap([]), {level: 'campaign'}], creatives: [JSON.stringify({ad_creatives: creatives}), {}],
};
// the figures a person would work out by hand from the rows above (no filters, 2 days)
const EXPECT = {spend: 3000, impressions: 200000, reach: 95000, trials: 50, trial_cac: 60, purchases: 15, purchase_cac: 200, value: 2235, roas: 0.745, installs: 250, cpi: 12,
  link_clicks: 1000, ctr_link: 0.005, clicks: 1300, ctr_all: 0.0065, cpm: 15, trial_rate: 0.2, t2p: 0.3, prev_spend: 2500, prev_trials: 40, prev_purchases: 0};
module.exports = {ANSWERS, EXPECT, CN, camp, ads};
