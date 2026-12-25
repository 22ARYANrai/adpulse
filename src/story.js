// ===== story.js — scrollyteller facts, insights and rule-based suggestions =====
const half = (rows, k, d) => { const full = rows.filter((r) => r.period !== G.today() && r.spend > 0); const m = Math.ceil(full.length / 2); const A = full.slice(0, m), B = full.slice(m);
  const s = (R, a, b) => { const x = R.reduce((t, r) => t + (r[a] || 0), 0), y = R.reduce((t, r) => t + (r[b] || 0), 0); return y ? x / y : null; };
  return {a: s(A, ...d), b: s(B, ...d), a_from: (A[0] || {}).period || '', a_to: (A[A.length - 1] || {}).period || '', n: Math.min(...[A, B].map((R) => R.reduce((t, r) => t + (r[d[1]] || 0), 0))), b_from: (B[0] || {}).period || '', b_to: (B[B.length - 1] || {}).period || ''}; };
const pick = (rows, k, low) => rows.filter((r) => !G.nn(r[k])).reduce((a, b) => (!a ? b : (low ? b[k] < a[k] : b[k] > a[k]) ? b : a), null) || {};

dash.calc('facts_p', {
  title: 'Performance story figures', description: 'Figures the Performance & Clicks story quotes: peak and average spend, best/worst periods, top campaigns and ads, revenue shares and half-period cost per trial.',
  inputs: ['kpi', 'ftrend', 'fcamps', 'fads'],
  fn: (kpi, ftrend, fcamps, fads) => {
    const k = kpi[0] || {}; const per = ftrend.filter((r) => r.spend > 0); const div = (a, b) => (a === null || a === undefined || !b ? null : a / b);
    const pk = pick(per, 'spend'), lc = pick(per.filter((r) => r.link_clicks >= 50), 'cpc_link', true), hc = pick(per.filter((r) => r.link_clicks >= 50), 'cpc_link');
    const cs = fcamps.filter((c) => c.trials > 0); const tc = pick(cs, 'trials'); const ec = pick(cs.filter((c) => c.spend >= 1000), 'trial_cac', true); const pc = pick(fcamps.filter((c) => c.purchases > 0), 'purchases');
    const el = fads.filter((a) => a.label !== 'Too early to say'); const ta = pick(fads.filter((a) => a.trials > 0), 'trials'); const ba = pick(el.filter((a) => a.trial_cac), 'trial_cac', true);
    const vc = pick(fcamps, 'value'); const tv = G.sum(fcamps, ['value']).value; const h = half(ftrend, 'trial_cac', ['spend', 'trials']);
    return [{spend: k.spend, chg_spend: k.chg_spend, periods: per.length, avg_spend: div(k.spend, per.length), peak_period: pk.period || '', peak_spend: pk.spend ?? null,
      impressions: k.impressions, reach: k.reach, frequency: k.frequency, ctr_link: k.ctr_link, chg_ctr: k.chg_ctr_link, link_clicks: k.link_clicks, outbound: k.outbound_clicks,
      cpc_link: k.cpc_link, chg_cpc: k.chg_cpc_link, cpm: k.cpm, lo_cpc_period: lc.period || '', lo_cpc: lc.cpc_link ?? null, hi_cpc_period: hc.period || '', hi_cpc: hc.cpc_link ?? null,
      installs: k.installs, trials: k.trials, purchases: k.purchases, inst_per_click: div(k.installs, k.link_clicks), trial_rate: k.trial_rate, t2p: k.t2p,
      top_camp: tc.campaign_short || tc.name || '', top_camp_trials: tc.trials ?? null, top_camp_cac: tc.trial_cac ?? null, top_pcamp: pc.campaign_short || pc.name || '', top_pcamp_purch: pc.purchases ?? null,
      eff_camp: ec.campaign_short || ec.name || '', eff_camp_cac: ec.trial_cac ?? null,
      top_ad: ta.promo_id || ta.name || '', top_ad_camp: ta.campaign_short || '', top_ad_trials: ta.trials ?? null,
      best_ad: ba.promo_id || ba.name || '', best_ad_camp: ba.campaign_short || '', best_ad_cac: ba.trial_cac ?? null, value: k.value, roas: k.roas,
      val_camp: vc.campaign_short || vc.name || '', val_camp_share: div(vc.value, tv), a_cac: h.a, b_cac: h.b, a_from: h.a_from, a_to: h.a_to, b_from: h.b_from, b_to: h.b_to}];
  },
});
dash.calc('facts_e', {
  title: 'Engagement story figures', description: 'Figures the Engagement story quotes: peak engagement period, reaction mix, top creatives, video drop-off, best platform and cost of engagement.',
  inputs: ['kpi', 'ftrend', 'fads', 'fplace', 'bd_reaction', 'fcamps'],
  fn: (kpi, ftrend, fads, fplace, bd_reaction, fcamps) => {
    const k = kpi[0] || {}; const div = (a, b) => (a === null || a === undefined || !b ? null : a / b); const r = bd_reaction[0] || {};
    const pk = pick(ftrend, 'engagement'); const big = fads.filter((a) => a.impressions >= 1000);
    const te = pick(big, 'er'), le = pick(big, 'er', true), tv = pick(fads.filter((a) => a.plays >= 1000), 'vcr');
    const pl = G.group(fplace, 'platform').filter((x) => x.impressions >= 1000); const bp = pick(pl, 'er'), wp = pick(pl, 'er', true);
    const cc = fcamps.filter((c) => c.engagement > 0).map((c) => ({...c, cpe: div(c.spend, c.engagement)})); const lc = pick(cc, 'cpe', true), hcp = pick(cc, 'cpe');
    const reacts = (r.like || 0) + (r.love || 0) + (r.care || 0) + (r.haha || 0) + (r.wow || 0) + (r.sad || 0) + (r.angry || 0);
    return [{engagement: k.engagement, er: k.er, chg_er: k.chg_er, reactions: k.reactions, comments: k.comments, saves: k.saves, shares: k.shares, react_share: div(k.reactions, k.engagement),
      peak_period: pk.period || '', peak_eng: pk.engagement ?? null, like_share: div(r.like, reacts), love: r.love || 0, reacts,
      top_er_ad: te.promo_id || te.name || '', top_er_camp: te.campaign_short || '', top_er: te.er ?? null, low_er_ad: le.promo_id || le.name || '', low_er: le.er ?? null,
      plays: k.plays, thruplays: k.thruplays, avg_watch: k.avg_watch, vcr: k.vcr, p25r: div(k.p25, k.plays), p50r: div(k.p50, k.plays), p75r: div(k.p75, k.plays), p100r: div(k.p100, k.plays),
      top_vcr_ad: tv.promo_id || tv.name || '', top_vcr: tv.vcr ?? null, best_pl: bp.key || '', best_pl_er: bp.er ?? null, worst_pl: wp.key || '', worst_pl_er: wp.er ?? null,
      cpe: k.cpe, cpthru: k.cpthru, lo_cpe_camp: lc.campaign_short || '', lo_cpe: lc.cpe ?? null, hi_cpe_camp: hcp.campaign_short || '', hi_cpe: hcp.cpe ?? null}];
  },
});
dash.calc('facts_d', {
  title: 'Delivery story figures', description: 'Figures the Delivery story quotes: reach, frequency, budget use, best hours, platforms, placements, audiences, states and devices.',
  inputs: ['kpi', 'bkpi', 'fhour', 'fplace', 'fdemo', 'fregion', 'fads'],
  fn: (kpi, bkpi, fhour, fplace, fdemo, fregion, fads) => {
    const k = kpi[0] || {}, b = bkpi[0] || {}; const div = (a, c) => (a === null || a === undefined || !c ? null : a / c);
    const hr = G.group(fhour, 'hour').filter((x) => x.installs >= 20); const lh = pick(hr, 'cpi', true), hh = pick(hr, 'cpi'); const ch = pick(G.group(fhour, 'hour').filter((x) => x.impressions > 0), 'cpm', true);
    const pf = G.group(fplace, 'platform'); const ti = pf.reduce((s, x) => s + x.impressions, 0); const tp = pick(pf, 'impressions');
    const pc = G.group(fplace, (r) => r.platform + ' › ' + r.placement).filter((x) => x.spend >= 1000); const lp = pick(pc, 'cpi', true), hp = pick(pc, 'cpi');
    const dm = G.group(fdemo, (r) => r.gender + ' ' + r.age); const tdm = pick(dm, 'impressions'); const ag = G.group(fdemo, 'age').filter((x) => x.installs >= 20); const la = pick(ag, 'cpi', true);
    const rg = G.group(fregion, 'region'); const tr = pick(rg, 'spend'); const ts = rg.reduce((s, x) => s + x.spend, 0); const lr = pick(rg.filter((x) => x.installs >= 50), 'cpi', true);
    const dv = G.group(fplace, 'device'); const td = pick(dv, 'impressions'); const tdi = dv.reduce((s, x) => s + x.impressions, 0);
    const fa = fads.filter((a) => a.impressions >= TH().freq_imp && a.reach).map((a) => ({...a, freq: a.impressions / a.reach}));
    const mf = pick(fa, 'freq');
    return [{reach: k.reach, reach_mode: k.reach_mode || '', impressions: k.impressions, frequency: k.frequency, chg_reach: k.chg_reach, spend: k.spend, cpm: k.cpm, budget_active: b.budget_active, utilisation: b.utilisation, planned: b.planned,
      lo_hour: lh.key ?? null, lo_hour_cpi: lh.cpi ?? null, hi_hour: hh.key ?? null, hi_hour_cpi: hh.cpi ?? null, cpm_hour: ch.key ?? null, cpm_hour_v: ch.cpm ?? null,
      top_pf: tp.key || '', top_pf_share: div(tp.impressions, ti), lo_pc: lp.key || '', lo_pc_cpi: lp.cpi ?? null, hi_pc: hp.key || '', hi_pc_cpi: hp.cpi ?? null,
      top_demo: tdm.key || '', top_demo_share: div(tdm.impressions, dm.reduce((s, x) => s + x.impressions, 0)), lo_age: la.key || '', lo_age_cpi: la.cpi ?? null,
      top_reg: tr.key || '', top_reg_share: div(tr.spend, ts), lo_reg: lr.key || '', lo_reg_cpi: lr.cpi ?? null, n_reg: rg.length,
      top_dev: (td.key || '').replace(/_/g, ' '), top_dev_share: div(td.impressions, tdi), max_freq_ad: mf.promo_id || mf.name || '', max_freq: mf.freq ?? null, n_freq3: fa.filter((a) => a.freq > TH().freq_max).length}];
  },
});

// ---- rule-based suggestions (each shows its rule and numbers) ----
dash.calc('rules_p', {
  title: 'Performance suggestions', description: 'Rules with editable thresholds (dashboard defaults, not Meta standards) applied to the campaigns, ads and periods in scope: costly campaigns, scale, review, check after install and rising cost per trial. Only campaigns and ads that are delivering are suggested.',
  inputs: ['fads', 'ftrend', 'fcamps', 'camps'],
  fn: (fads, ftrend, fcamps, camps) => {
    const out = []; const T = TH();
    // campaigns first: when a whole campaign is expensive, pausing its ads one by one is the wrong fix
    const all = G.ratios(G.sum(camps)), costly = fcamps.map((c) => ({...c, g: goalOf(c)})).filter((c) => { const avg = all[c.g.cost]; return c.status === 'ACTIVE' && c.spend >= T.min_spend && avg && c.spend >= T.min_conv * avg && (!c[c.g.n] || c[c.g.cost] > T.worse * avg); }).sort((a, b) => b.spend - a.spend);
    if (costly.length) out.push({id: 'camp', kind: 'bad', title: 'Campaigns costing too much', text: costly.slice(0, T.review_n).map((c) => c.campaign_short + ': ' + (c[c.g.n] ? G.f.inr(c[c.g.cost]) + ' per ' + c.g.per + ' against ' + G.f.inr(all[c.g.cost]) + ' for the account' : 'no ' + c.g.n + ' reported') + ', ROAS ' + G.f.x2(c.roas) + ', ' + G.f.pct(G.div(c.spend, all.spend)) + ' of spend').join('; '), rule: 'Active campaigns whose cost per result (what they optimise for) is above ' + T.worse + '× the account average. Check the audience, goal and budget here before pausing single ads.'});
    // then ads, one row per campaign they run in, because that is where you would scale or pause them
    const el = fads.flatMap((a) => a.parts || [a]).filter((a) => a.delivery === 'active').sort((a, b) => b.spend - a.spend);
    const good = el.filter((a) => a.label === 'Better' && !costly.some((c) => c.id === a.campaign_id)).slice(0, T.scale_n), bad = el.filter((a) => a.label === 'Not performing').slice(0, T.review_n);
    const nm = (a) => { const hook = (a.name.split('|')[2] || '').trim(); return (a.promo_id || a.name) + (hook ? ' “' + hook + '”' : '') + ' in ' + a.campaign_short; };
    const at = (a) => ': ' + (a[a.goal.n] ? G.f.inr(a[a.goal.cost]) + ' per ' + a.goal.per + ' (campaign average ' + G.f.inr(a.goal_avg) + ')' : 'no ' + a.goal.n + ' reported from ' + G.f.inr(a.spend));
    if (good.length) out.push({id: 'scale', kind: 'good', title: 'Candidates to scale', text: good.map((a) => nm(a) + at(a)).join('; '), rule: 'Delivering now, at ≤ ' + T.better + '× the average cost per result of its own campaign, with ' + T.min_conv + '+ results and the minimum sample; campaigns flagged as too expensive are left out.'});
    if (bad.length) out.push({id: 'review', kind: 'bad', title: 'Review or pause', text: bad.map((a) => nm(a) + at(a)).join('; '), rule: 'Delivering now, with no results or a cost per result above ' + T.worse + '× the average of its own campaign, after the minimum sample.'});
    const fl = el.filter((a) => a.funnel_flag).slice(0, T.review_n);
    if (fl.length) out.push({id: 'funnel', kind: 'warn', title: 'Check what happens after install', text: fl.map((a) => nm(a) + ': ' + a.installs + ' installs, ' + (a.trials || 0) + ' trials').join('; '), rule: T.fun_inst + '+ installs, CPI ≤ ' + T.fun_cpi + '× the account’s, but a trial rate under ' + T.fun_rate + '× the account’s.'});
    const h = half(ftrend, 'trial_cac', ['spend', 'trials']);
    if (h.a && h.b && h.n >= T.rise_n && h.b >= T.rise * h.a) out.push({id: 'rising', kind: 'warn', title: 'Cost per trial is rising', text: 'From ' + G.f.inr(h.a) + ' (' + G.f.day(h.a_from) + '–' + G.f.day(h.a_to) + ') to ' + G.f.inr(h.b) + ' (' + G.f.day(h.b_from) + '–' + G.f.day(h.b_to) + '). Recent days may still gain conversions (7-day click).', rule: 'Later half of the range at least ' + T.rise + '× the earlier half (each half = its spend ÷ its trials; ' + T.rise_n + '+ trials in each; today left out).'});
    if (!out.length) out.push({id: 'none', kind: 'flat', title: 'Nothing flagged', text: 'No ad or period crosses a rule in this selection.', rule: 'All rules checked.'});
    return out;
  },
});
dash.calc('rules_e', {
  title: 'Engagement insights', description: 'Rules with editable thresholds on engagement: best and weakest engagement rate (1,000+ impressions), early video drop-off (under 25% reach the halfway point), platform gaps (best platform 1.5× the weakest).',
  inputs: ['fads', 'fplace', 'kpi'],
  fn: (fads, fplace, kpi) => {
    const out = []; const T = TH(); const k = kpi[0] || {}; const big = fads.filter((a) => a.impressions >= 1000 && !G.nn(a.er)).sort((a, b) => b.er - a.er);
    if (big.length >= 2) out.push({id: 'er', kind: 'good', title: 'Most and least engaging', text: (big[0].promo_id || big[0].name) + ' engages ' + G.f.pct2(big[0].er) + ' of impressions; ' + (big[big.length - 1].promo_id || big[big.length - 1].name) + ' only ' + G.f.pct2(big[big.length - 1].er) + '.', rule: 'Engagement rate (post engagements ÷ impressions) among ads with 1,000+ impressions.'});
    const p50 = G.div(k.p50, k.plays);
    if (p50 !== null && p50 < T.drop) out.push({id: 'drop', kind: 'warn', title: 'Viewers leave early', text: 'Only ' + G.f.pct(p50) + ' of video plays reach the halfway point and ' + G.f.pct(G.div(k.p100, k.plays)) + ' reach the end.', rule: 'Under ' + G.f.pct(T.drop) + ' of plays reach 50% of the video.'});
    const pl = G.group(fplace, 'platform').filter((x) => x.impressions >= 1000 && !G.nn(x.er)).sort((a, b) => b.er - a.er);
    if (pl.length >= 2 && pl[0].er >= T.plat * pl[pl.length - 1].er) out.push({id: 'plat', kind: 'warn', title: 'Platforms engage very differently', text: pl[0].key + ' engages ' + G.f.pct2(pl[0].er) + ' vs ' + pl[pl.length - 1].key + ' at ' + G.f.pct2(pl[pl.length - 1].er) + '.', rule: 'Best platform’s engagement rate is at least ' + T.plat + '× the weakest (1,000+ impressions each).'});
    if (!G.nn(k.comments) && k.engagement && k.comments / k.engagement < T.talk) out.push({id: 'talk', kind: 'flat', title: 'Few conversations', text: G.f.int(k.comments) + ' comments from ' + G.f.int(k.engagement) + ' engagements.', rule: 'Comments under ' + G.f.pct2(T.talk) + ' of post engagements.'});
    if (!out.length) out.push({id: 'none', kind: 'flat', title: 'Nothing flagged', text: 'No engagement rule is crossed in this selection.', rule: 'All rules checked.'});
    return out;
  },
});
dash.calc('rules_d', {
  title: 'Delivery opportunities', description: 'Rules with editable thresholds on delivery: high frequency (above 3), cheap placements and hours (CPI 20%+ below average with volume), budgets under-used (below 70% of planned) and states with low CPI.',
  inputs: ['fads', 'fplace', 'fhour', 'budget', 'fregion', 'kpi'],
  fn: (fads, fplace, fhour, budget, fregion, kpi) => {
    const out = []; const T = TH(); const k = kpi[0] || {}; const avg = k.cpi;
    const fq = fads.filter((a) => a.delivery === 'active' && a.impressions >= T.freq_imp && a.reach && a.impressions / a.reach > T.freq_max);
    if (fq.length) out.push({id: 'freq', kind: 'warn', title: 'Ads shown too often', text: fq.slice(0, 4).map((a) => (a.promo_id || a.name) + ' (' + (a.impressions / a.reach).toFixed(1) + '×)').join(', '), rule: 'Frequency above ' + T.freq_max + ' impressions per person, ads with ' + G.f.int(T.freq_imp) + '+ impressions.'});
    const tc = k.trial_cac, holds = (x) => tc && x.trial_cac && x.trial_cac <= tc; // cheap installs only count when trials are no dearer
    const pc = G.group(fplace, (r) => r.platform + ' › ' + r.placement).filter((x) => x.installs >= T.pl_inst && avg && x.cpi <= T.pl_cpi * avg && holds(x)).sort((a, b) => a.cpi - b.cpi);
    if (pc.length) out.push({id: 'place', kind: 'good', title: 'Placements delivering cheaply', text: pc.slice(0, 3).map((x) => x.key + ' at ' + G.f.inr2(x.cpi) + ' per install and ' + G.f.inr(x.trial_cac) + ' per trial').join('; '), rule: 'CPI ≤ ' + T.pl_cpi + '× the scope average (' + G.f.inr2(avg) + ') with ' + T.pl_inst + '+ installs, and cost per trial no higher than the average (' + G.f.inr(tc) + ').'});
    const hr = G.group(fhour, 'hour').filter((x) => x.installs >= T.hr_inst); const ha = G.div(hr.reduce((s, x) => s + x.spend, 0), hr.reduce((s, x) => s + x.installs, 0));
    const ch = hr.filter((x) => ha && x.cpi <= T.hr_cpi * ha).sort((a, b) => a.cpi - b.cpi);
    if (ch.length) out.push({id: 'hours', kind: 'flat', title: 'Cheaper hours (IST)', text: ch.slice(0, 4).map((x) => G.f.hr(x.key) + ' (' + G.f.inr2(x.cpi) + ')').join(', ') + '. For information: check that your budget type allows ad scheduling before acting on it.', rule: 'Account-level CPI ≤ ' + T.hr_cpi + '× the all-hours average (' + G.f.inr2(ha) + ') with ' + T.hr_inst + '+ installs.'});
    const ub = budget.filter((b) => b.status === 'ACTIVE' && b.utilisation !== null && b.utilisation < T.bud_util && b.days >= T.bud_days);
    if (ub.length) out.push({id: 'budget', kind: 'warn', title: 'Budgets not being spent', text: ub.slice(0, 4).map((b) => (b.name || '').replace(/^[^|]*\|/, '') + ' ' + G.f.pct(b.utilisation)).join(', '), rule: 'Active entity spent under ' + G.f.pct(T.bud_util) + ' of today’s daily budget × days run (' + T.bud_days + '+ days).'});
    const rg = G.group(fregion, 'region').filter((x) => x.installs >= T.rg_inst && avg && x.cpi <= T.rg_cpi * avg && holds(x)).sort((a, b) => a.cpi - b.cpi);
    if (rg.length) out.push({id: 'geo', kind: 'good', title: 'States with cheaper installs', text: rg.slice(0, 4).map((x) => x.key + ' ' + G.f.inr2(x.cpi) + ' per install, ' + G.f.inr(x.trial_cac) + ' per trial').join('; '), rule: 'CPI ≤ ' + T.rg_cpi + '× the scope average with ' + T.rg_inst + '+ installs, and cost per trial no higher than the average.'});
    if (!out.length) out.push({id: 'none', kind: 'flat', title: 'Nothing flagged', text: 'No delivery rule is crossed in this selection.', rule: 'All rules checked.'});
    return out;
  },
});
dash.draw('rules', (el) => {
  const d = dash.data(el.dataset.k); if (!C.state(el, d.status, !d.data.length)) return;
  const k = dash.data('kpi').data[0] || {}, none = k.spend || k.impressions ? {id: 'none', kind: 'good', title: 'Nothing needs attention', text: 'No rule is crossed in this selection.', rule: 'thresholds are under “How every number is calculated”.'}
    : {id: 'empty', kind: 'warn', title: 'No data for this selection', text: 'Nothing was delivered for these dates and filters. Try a wider date range or clear a filter.'};
  const real = d.data.filter((r) => r.kind !== 'flat'); // the dashboard's short list leaves out notes that need no action
  el.replaceChildren(...(el.dataset.max ? (real.length ? real : [none]).slice(0, +el.dataset.max) : d.data).map((r) => { const c = document.createElement('div'); c.className = 'rule ' + r.kind; c.dataset.key = r.id;
    const h = document.createElement('b'); h.textContent = r.title; const li = r.text.split('; '), t = document.createElement(li.length > 1 ? 'ul' : 'p'); if (li.length > 1) t.append(...li.map((x) => { const i = document.createElement('li'); i.textContent = x; return i; })); else t.textContent = r.text; const s = document.createElement('small'); s.textContent = 'Rule: ' + r.rule; c.append(h, t); if (r.rule) c.append(s); return c; }));
});

// ---- extra story charts ----
Object.assign(window.CH, {
  s_cac: {src: ['ftrend', 'ftrend_prev'], draw: (el) => { const r = dash.data('ftrend').data; if (!C.state(el, 'ok', !r.length)) return;
    C.ts(el, r, {x: 'period', xfmt: (d) => G.f.day(d), partial: (x) => x.period === G.today(), prev: [], aria: 'Cost per trial and cost per install by period', yl: 'Cost per trial (₹)', yr: 'CPI (₹)',
      series: [{key: 'trial_cac', label: 'Cost per trial', type: 'line', fmt: G.f.inr, tick: G.f.inrs}, {key: 'cpi', label: 'CPI', type: 'line', axis: 'r', fmt: G.f.inr2, tick: (v) => '₹' + v}], extra: [{key: 'trials', label: 'Trials', fmt: G.f.int}, {key: 'spend', label: 'Spend', fmt: G.f.inr}]}); }},
  s_cpe: {src: ['fcamps'], draw: (el) => { const r = dash.data('fcamps').data.filter((c) => c.engagement > 0).map((c) => ({...c, cpe: G.div(c.spend, c.engagement)})).sort((a, b) => a.cpe - b.cpe); if (!C.state(el, 'ok', !r.length)) return;
    C.hbar(el, r.map((c) => ({label: c.campaign_short || c.name, value: c.cpe, sub: G.f.int(c.engagement) + ' engagements', tip: [['Cost per engagement', G.f.inr2(c.cpe)], ['Cost per ThruPlay', G.f.inr2(c.cpthru)], ['Spend', G.f.inr(c.spend)]]})), {fmt: G.f.inr2, aria: 'Cost per engagement by campaign'}); }},
  s_topeng: {src: ['fads'], draw: (el) => { const r = dash.data('fads').data.filter((a) => a.engagement > 0).sort((a, b) => b.engagement - a.engagement).slice(0, 10); if (!C.state(el, 'ok', !r.length)) return;
    C.hbar(el, r.map((a) => ({label: (a.promo_id || a.name) + ' · ' + a.campaign_short, value: a.engagement, sub: 'ER ' + G.f.pct2(a.er), tip: [['Engagements', G.f.int(a.engagement)], ['Reactions', G.f.int(a.reactions)], ['Comments', G.f.int(a.comments)], ['Saves', G.f.int(a.saves)], ['Engagement rate', G.f.pct2(a.er)]]})), {fmt: G.f.int, aria: 'Top ads by post engagements'}); }},
});

// ---- insight sentences ----
const F = (src, k, fmt) => { const r = (dash.data(src).data || [])[0] || {}; return G.mark('b', src, k, G.f[fmt](r[k])); };
const R = (src) => (dash.data(src).data || [])[0] || {};
const dir = (c, up, down) => (G.nn(c) ? '' : c > 0 ? up : down);
const chg = (src, k) => { const c = R(src)[k]; return G.nn(c) ? [] : [' (', G.mark('b', src, k, (c > 0 ? '+' : '') + (c * 100).toFixed(1) + '%'), ' vs the previous period)']; };
const INS = {
  ps1: ['facts_p', (s) => ['In this range, ', F(s, 'spend', 'inr'), ' bought ', F(s, 'installs', 'int'), ' installs, ', F(s, 'trials', 'int'), ' trials and ', F(s, 'purchases', 'int'), ' purchases worth ', F(s, 'value', 'inr'), ' (ROAS ', F(s, 'roas', 'x2'), ').']],
  ps2: ['facts_p', (s) => ['Spend was ', F(s, 'spend', 'inr'), ...chg(s, 'chg_spend'), ', about ', F(s, 'avg_spend', 'inr'), ' per period. The biggest period was ' + G.f.day(R(s).peak_period) + ' at ', F(s, 'peak_spend', 'inr'), '.']],
  ps3: ['facts_p', (s) => [F(s, 'impressions', 'int'), ' impressions reached ', F(s, 'reach', 'int'), ' people' + (R(s).reach_mode === 'sum' ? ' (summed across the selection, not de-duplicated)' : '') + ' (', F(s, 'frequency', 'x2'), ' each). ', F(s, 'link_clicks', 'int'), ' link clicks gave a link CTR of ', F(s, 'ctr_link', 'pct2'), ...chg(s, 'chg_ctr'), '.']],
  ps4: ['facts_p', (s) => ['A link click cost ', F(s, 'cpc_link', 'inr2'), ...chg(s, 'chg_cpc'), ' and a thousand impressions ', F(s, 'cpm', 'inr2'), '. ', ...(R(s).lo_cpc_period ? ['Clicks were cheapest on ' + G.f.day(R(s).lo_cpc_period) + ' (', F(s, 'lo_cpc', 'inr2'), ') and dearest on ' + G.f.day(R(s).hi_cpc_period) + ' (', F(s, 'hi_cpc', 'inr2'), ').'] : [])]],
  ps5: ['facts_p', (s) => ['For every link click Meta counted ', F(s, 'inst_per_click', 'x2'), ' installs. Trials equalled ', F(s, 'trial_rate', 'pct'), ' of installs and purchases equalled ', F(s, 't2p', 'pct'), ' of trials in the same dates. These are totals of attributed events, not the same people followed through.']],
  ps6: ['facts_p', (s) => R(s).top_camp ? [R(s).top_camp + ' brought the most trials: ', F(s, 'top_camp_trials', 'int'), ' at ', F(s, 'top_camp_cac', 'inr'), ' each. ', ...(R(s).top_pcamp ? [R(s).top_pcamp + ' brought the most purchases (', F(s, 'top_pcamp_purch', 'int'), '). '] : []), ...(R(s).eff_camp ? ['The cheapest trials among campaigns spending ₹1,000+ came from ' + R(s).eff_camp + ' (', F(s, 'eff_camp_cac', 'inr'), ' per trial).'] : [])] : ['No campaign recorded trials in this selection.']],
  ps7: ['facts_p', (s) => R(s).top_ad ? ['The ad with the most trials was ' + R(s).top_ad + ' in ' + R(s).top_ad_camp + ' (', F(s, 'top_ad_trials', 'int'), '). ', ...(R(s).best_ad ? ['The cheapest trials came from ' + R(s).best_ad + ' (', F(s, 'best_ad_cac', 'inr'), ' each).'] : [])] : ['No ad recorded results in this selection.']],
  ps8: ['facts_p', (s) => ['Meta recorded ', F(s, 'value', 'inr'), ' of purchase value (ROAS ', F(s, 'roas', 'x2'), '). ', ...(R(s).val_camp ? [R(s).val_camp + ' brought ', F(s, 'val_camp_share', 'pct'), ' of it.'] : [])]],
  ps9: ['facts_p', (s) => R(s).a_from && R(s).b_from ? ['A trial cost ', F(s, 'a_cac', 'inr'), ' across ' + G.f.day(R(s).a_from) + '–' + G.f.day(R(s).a_to) + ' and ', F(s, 'b_cac', 'inr'), ' across ' + G.f.day(R(s).b_from) + '–' + G.f.day(R(s).b_to) + ', ' + (R(s).b_cac > R(s).a_cac ? 'higher' : 'lower') + '.'] : ['Pick at least two full periods to compare.']],
  es1: ['facts_e', (s) => ['People engaged ', F(s, 'engagement', 'int'), ' times (Meta’s grouped count, which also includes link clicks and video plays), an engagement rate of ', F(s, 'er', 'pct2'), ...chg(s, 'chg_er'), '. Reactions made up ', F(s, 'react_share', 'pct'), ' of engagements.']],
  es2: ['facts_e', (s) => R(s).peak_period ? ['Engagement peaked on ' + G.f.day(R(s).peak_period) + ' with ', F(s, 'peak_eng', 'int'), ' engagements.'] : ['No engagement in this selection.']],
  es3: ['facts_e', (s) => R(s).reacts ? ['Likes were ', F(s, 'like_share', 'pct'), ' of all reactions (account level); loves numbered ', F(s, 'love', 'int'), '. There were ', F(s, 'comments', 'int'), ' comments and ', F(s, 'saves', 'int'), ' saves.'] : ['No reactions recorded.']],
  es4: ['facts_e', (s) => R(s).top_er_ad ? [R(s).top_er_ad + ' (' + R(s).top_er_camp + ') had the highest engagement rate at ', F(s, 'top_er', 'pct2'), '; the lowest was ' + R(s).low_er_ad + ' at ', F(s, 'low_er', 'pct2'), '.'] : ['No ad with 1,000+ impressions.']],
  es5: ['facts_e', (s) => [F(s, 'plays', 'int'), ' video plays led to ', F(s, 'thruplays', 'int'), ' ThruPlays. ' + (R(s).avg_watch === null || R(s).avg_watch === undefined ? 'Average play time isn’t available for this selection.' : 'Meta’s average play time was '), ...(R(s).avg_watch === null || R(s).avg_watch === undefined ? [] : [F(s, 'avg_watch', 'sec'), '.'])]],
  es6: ['facts_e', (s) => [F(s, 'p25r', 'pct'), ' of plays reached a quarter of the video, ', F(s, 'p50r', 'pct'), ' half, and ', F(s, 'p100r', 'pct'), ' the end. ', ...(R(s).top_vcr_ad ? ['Best completion: ' + R(s).top_vcr_ad + ' (', F(s, 'top_vcr', 'pct'), ').'] : [])]],
  es7: ['facts_e', (s) => R(s).best_pl ? [R(s).best_pl + ' engaged best at ', F(s, 'best_pl_er', 'pct2'), ' of impressions; ' + R(s).worst_pl + ' engaged least at ', F(s, 'worst_pl_er', 'pct2'), '.'] : ['Not enough platform data.']],
  es8: ['facts_e', (s) => ['An engagement cost ', F(s, 'cpe', 'inr2'), ' and a ThruPlay ', F(s, 'cpthru', 'inr2'), '. ', ...(R(s).lo_cpe_camp ? ['Cheapest campaign: ' + R(s).lo_cpe_camp + ' (', F(s, 'lo_cpe', 'inr2'), '); dearest: ' + R(s).hi_cpe_camp + ' (', F(s, 'hi_cpe', 'inr2'), ').'] : [])]],
  es9: ['facts_e', (s) => ['These ads drew the most engagements in the range. Rates beside each bar show engagements per impression.']],
  ds1: ['facts_d', (s) => [F(s, 'impressions', 'int'), ' impressions reached ', F(s, 'reach', 'int'), ' people' + (R(s).reach_mode === 'sum' ? ' (summed across the selection, not de-duplicated)' : ''), ...chg(s, 'chg_reach'), ', ', F(s, 'frequency', 'x2'), ' times each on average.']],
  ds2: ['facts_d', (s) => !G.nn(R(s).utilisation) ? ['Entities with a daily budget spent ', F(s, 'utilisation', 'pct'), ' of what today’s daily budgets would allow over the days they ran (', F(s, 'planned', 'inr'), ' planned). Active daily budgets now total ', F(s, 'budget_active', 'inr'), '.'] : ['No daily budgets in scope.']],
  ds3: ['facts_d', (s) => R(s).lo_hour !== null ? ['Installs were cheapest at ' + G.f.hr(R(s).lo_hour) + ' (', F(s, 'lo_hour_cpi', 'inr2'), ') and dearest at ' + G.f.hr(R(s).hi_hour) + ' (', F(s, 'hi_hour_cpi', 'inr2'), '). Impressions cost least at ' + G.f.hr(R(s).cpm_hour) + ' (CPM ', F(s, 'cpm_hour_v', 'inr2'), ').'] : ['Too few installs per hour to compare.']],
  ds4: ['facts_d', (s) => R(s).top_pf ? [R(s).top_pf + ' carried ', F(s, 'top_pf_share', 'pct'), ' of impressions.'] : ['No platform data.']],
  ds5: ['facts_d', (s) => R(s).lo_pc ? ['Among placements with ₹1,000+ spend, ' + R(s).lo_pc + ' delivered installs cheapest (', F(s, 'lo_pc_cpi', 'inr2'), ') and ' + R(s).hi_pc + ' dearest (', F(s, 'hi_pc_cpi', 'inr2'), ').'] : ['No placement spent ₹1,000+.']],
  ds6: ['facts_d', (s) => R(s).top_demo ? ['The largest group was ' + R(s).top_demo + ' with ', F(s, 'top_demo_share', 'pct'), ' of impressions. ', ...(R(s).lo_age ? ['Ages ' + R(s).lo_age + ' installed cheapest (', F(s, 'lo_age_cpi', 'inr2'), ').'] : [])] : ['No audience data.']],
  ds7: ['facts_d', (s) => R(s).top_reg ? ['Ads ran in ', F(s, 'n_reg', 'int'), ' regions; ' + R(s).top_reg + ' took ', F(s, 'top_reg_share', 'pct'), ' of spend. ', ...(R(s).lo_reg ? ['Cheapest installs (50+): ' + R(s).lo_reg + ' at ', F(s, 'lo_reg_cpi', 'inr2'), '.'] : [])] : ['No regional data.']],
  ds8: ['facts_d', (s) => R(s).top_dev ? [R(s).top_dev + ' received ', F(s, 'top_dev_share', 'pct'), ' of impressions.'] : ['No device data.']],
  ds9: ['facts_d', (s) => ['Overall frequency was ', F(s, 'frequency', 'x2'), '. ', F(s, 'n_freq3', 'int'), ' ads with 1,000+ impressions passed 3 per person', ...(R(s).max_freq_ad ? ['; the highest was ' + R(s).max_freq_ad + ' at ', F(s, 'max_freq', 'x2'), '.'] : ['.'])]],
};
dash.draw('ins', (el) => {
  const [src, fn] = INS[el.dataset.k] || []; if (!src) return;
  const d = dash.data(src); if (d.status === 'loading') return; el.classList.remove('dash-skeleton');
  if (d.status !== 'ok') { el.textContent = 'Couldn’t load this from Meta Ads.'; return; }
  el.replaceChildren(...fn(src));
});
