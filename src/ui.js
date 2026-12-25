// ===== ui.js — template switcher, global filters, explorer controls, expand, scroll reveal =====
const P = () => dash.params();
const $$ = (sel) => document.querySelectorAll(sel);
const LABEL = {campaign: 'Campaign', adset: 'Ad set', ad: 'Ad', objective: 'Objective', cstatus: 'Campaign status', dstatus: 'Delivery status', format: 'Creative format', platform: 'Platform', placement: 'Placement', device: 'Device', age: 'Age', gender: 'Gender', country: 'Country', region: 'Region'};

// ---- dates: presets, custom range, previous period of equal length ----
const setRange = (s, u) => {
  const t = G.today(); if (u > t) u = t; if (s > u) s = u;
  const n = G.days(s, u); dash.setParams({since: s, until: u, psince: G.addDays(s, -n), puntil: G.addDays(s, -1)}); syncDates();
};
const PRESET = {l7: () => [G.addDays(G.today(), -6), G.today()], l14: () => [G.addDays(G.today(), -13), G.today()], l30: () => [G.addDays(G.today(), -29), G.today()],
  mtd: () => [G.today().slice(0, 8) + '01', G.today()], lm: () => { const d = new Date(G.today().slice(0, 8) + '01T00:00:00Z'); d.setUTCDate(0); const e = d.toISOString().slice(0, 10); return [e.slice(0, 8) + '01', e]; }};
const syncDates = () => {
  const [s, u] = G.range();
  $$('#d-since').forEach((el) => { if (document.activeElement !== el) el.value = s; });
  $$('#d-until').forEach((el) => { if (document.activeElement !== el) el.value = u; });
  const hit = Object.keys(PRESET).find((k) => PRESET[k]().join('|') === s + '|' + u);
  $$('#d-preset').forEach((el) => { el.value = hit || 'custom'; });
};
{ const [s, u] = G.range(); const n = G.days(s, u); if (P().psince !== G.addDays(s, -n) || P().puntil !== G.addDays(s, -1)) dash.setParams({psince: G.addDays(s, -n), puntil: G.addDays(s, -1)}); }
syncDates();
$$('#d-preset').forEach((el) => el.addEventListener('change', () => { if (PRESET[el.value]) setRange(...PRESET[el.value]()); }));
for (const id of ['d-since', 'd-until']) $$('#' + id).forEach((el) => {
  el.addEventListener('change', () => { if (!(el.value && el.validity.valid)) return; const [s, u] = G.range(); id === 'd-since' ? setRange(el.value, u) : setRange(s, el.value); });
  el.addEventListener('blur', syncDates);
});

// ---- simple selects bound to params ----
const GRAIN = {day: '1', week: '7', month: 'monthly', quarter: 'monthly'};
const SIMPLE = [['f-grain', 'tgrain', 'day'], ['f-attr', 'attr', 'default'], ['f-cmp', 'cmp', 'on'], ['f-heat', 'heat', 'spend']];
const syncSimple = () => { for (const [id, k, d] of SIMPLE) $$('#' + id).forEach((el) => { el.value = P()[k] || d; }); };
syncSimple();
for (const [id, k] of SIMPLE) $$('#' + id).forEach((el) => el.addEventListener('change', () => { dash.setParams(k === 'tgrain' ? {tgrain: el.value, grain: GRAIN[el.value]} : {[k]: el.value}); syncSimple(); }));

// ---- data-driven filter options ----
const OPT = {
  campaign: {src: 'camps', v: (r) => r.id, l: (r) => r.campaign_short || r.name},
  adset: {src: 'adsets', v: (r) => r.id, l: (r) => r.name, f: (r, p) => G.ok(p, 'campaign', r.campaign_id)},
  ad: {src: 'ads', v: (r) => r.name, l: (r) => r.promo_id ? r.promo_id + ' · ' + r.name : r.name, f: (r, p) => G.ok(p, 'campaign', r.campaign_id) && G.ok(p, 'adset', r.adset_id), count: 'campaign_id', unit: ['campaign', 'campaigns']}, // one choice per unique ad, across campaigns
  objective: {src: 'camps', v: (r) => r.objective, l: (r) => r.objective.replace(/_/g, ' ').toLowerCase()},
  cstatus: {src: 'camps', v: (r) => r.status, l: (r) => r.status.toLowerCase()},
  dstatus: {src: 'ads', v: (r) => r.delivery, l: (r) => r.delivery},
  format: {src: 'creatives', v: (r) => r.format, l: (r) => r.format.toLowerCase()},
  platform: {src: 'bd_place', v: (r) => r.platform, l: (r) => r.platform},
  placement: {src: 'bd_place', v: (r) => r.placement, l: (r) => r.placement.replace(/_/g, ' '), f: (r, p) => G.ok(p, 'platform', r.platform)},
  device: {src: 'bd_place', v: (r) => r.device, l: (r) => r.device.replace(/_/g, ' ')},
  age: {src: 'bd_demo', v: (r) => r.age, l: (r) => r.age}, gender: {src: 'bd_demo', v: (r) => r.gender, l: (r) => r.gender},
  country: {src: 'bd_country', v: (r) => r.country, l: (r) => r.country}, region: {src: 'bd_region', v: (r) => r.region, l: (r) => r.region},
};
const optLabel = (k, v) => { const o = OPT[k], d = dash.data(o.src); const r = d.status === 'ok' && d.data.find((x) => String(o.v(x)) === v); return r ? o.l(r) : v; };
// multi-select dropdown: <details> with one checkbox per value; an empty selection means All
// a redraw (after every tick) must not close the list, clear its search or jump its scroll
const MS = {open: new Set(), q: {}, top: {}};
// open a filter list to the left of its box when it would run off the right edge
const placePop = (box) => { const pop = box.querySelector('.ms-pop'); if (!pop || !box.open) return; pop.style.left = ''; pop.style.right = '';
  const r = pop.getBoundingClientRect(), g = (box.closest('.gx') || document.body).getBoundingClientRect(); if (r.right > Math.min(window.innerWidth, g.right) - 8) { pop.style.left = 'auto'; pop.style.right = '0'; } };
dash.draw('opt', (box) => {
  const k = box.dataset.p, o = OPT[k], d = dash.data(o.src), p = P();
  let cur = G.sel(p, k);
  if (k === 'ad' && d.status === 'ok' && cur.some((v) => /^\d+$/.test(v))) { // older links saved ad IDs: switch them to ad names
    const nm = new Map(d.data.map((r) => [r.id, r.name])); const names = [...new Set(cur.map((v) => nm.get(v) || v))]; dash.setParams({ad: names}); return; }
  if (!box.dataset.wired) { box.dataset.wired = '1'; box.addEventListener('toggle', () => { if (box.open) { MS.open.add(k); placePop(box); $$('details.ms[open]').forEach((x) => { if (x !== box) x.open = false; }); } else MS.open.delete(k); }); }
  const seen = new Map(), cnt = new Map(); if (d.status === 'ok') for (const r of d.data) { const v = o.v(r); if (!v || (o.f && !o.f(r, p))) continue; const key = String(v); if (!seen.has(key)) seen.set(key, o.l(r)); if (o.count) { if (!cnt.has(key)) cnt.set(key, new Set()); cnt.get(key).add(r[o.count]); } }
  if (o.count) for (const [key, l] of seen) { const n = cnt.get(key).size; if (n > 1) seen.set(key, l + ' · ' + n + ' ' + o.unit[1]); }
  for (const v of cur) if (!seen.has(v)) seen.set(v, optLabel(k, v));
  const opts = [...seen].sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  const set = (vals) => dash.setParams({[k]: vals.length ? vals : null});
  const sum = document.createElement('summary'); sum.setAttribute('aria-label', (LABEL[k] || k) + ' filter');
  sum.textContent = !cur.length ? 'All' : cur.length === 1 ? String(seen.get(cur[0]) || '').split(' · ')[0] : cur.length + ' selected';
  box.open = MS.open.has(k);
  const pop = document.createElement('div'); pop.className = 'ms-pop';
  if (d.status === 'loading') { pop.textContent = 'Loading…'; box.replaceChildren(sum, pop); placePop(box); return; }
  if (!opts.length) { pop.textContent = 'No values in this range.'; box.replaceChildren(sum, pop); placePop(box); return; }
  const bar = document.createElement('div'); bar.className = 'ms-bar';
  const all = document.createElement('button'); all.type = 'button'; all.textContent = 'Select all'; all.onclick = () => set(opts.map(([v]) => v));
  const none = document.createElement('button'); none.type = 'button'; none.textContent = 'Clear'; none.onclick = () => set([]);
  bar.append(all, none);
  const list = document.createElement('div'); list.className = 'ms-list'; list.addEventListener('scroll', () => { MS.top[k] = list.scrollTop; });
  for (const [v, l] of opts) {
    const lab = document.createElement('label'); const cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = v; cb.checked = cur.includes(v);
    cb.onchange = () => set(cb.checked ? [...cur, v] : cur.filter((x) => x !== v));
    const t = document.createElement('span'); t.textContent = l; lab.append(cb, t); list.append(lab);
  }
  let q = null;
  if (opts.length > 8) {
    q = document.createElement('input'); q.type = 'search'; q.placeholder = 'Search'; q.setAttribute('aria-label', 'Search ' + (LABEL[k] || k)); q.value = MS.q[k] || '';
    const run = () => { MS.q[k] = q.value; const t = q.value.toLowerCase(); for (const lab of list.children) lab.hidden = !lab.textContent.toLowerCase().includes(t); };
    q.oninput = run; run(); pop.append(q);
    all.textContent = 'Select shown'; all.onclick = () => set([...new Set([...cur, ...[...list.children].filter((l) => !l.hidden).map((l) => l.querySelector('input').value)])]);
  }
  const done = document.createElement('button'); done.type = 'button'; done.textContent = 'Done'; done.className = 'ms-done'; done.onclick = () => { box.open = false; }; bar.append(done);
  pop.append(bar, list); const hadFocus = document.activeElement && box.contains(document.activeElement) && document.activeElement.type === 'search';
  box.replaceChildren(sum, pop); list.scrollTop = MS.top[k] || 0; if (hadFocus && q) q.focus(); placePop(box);
});
// close an open dropdown when clicking elsewhere
document.addEventListener('click', (e) => { if (!e.target.isConnected) return; $$('details.ms[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('details.ms[open]').forEach((d) => { d.open = false; d.querySelector('summary')?.focus(); }); });
// All ads: one row per unique ad (combined across campaigns) or one per campaign
const syncAdg = () => $$('[data-adg]').forEach((b) => { const on = (P().adg || 'name') === b.dataset.adg; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
syncAdg(); $$('[data-adg]').forEach((b) => b.addEventListener('click', () => { dash.setParams({adg: b.dataset.adg}); syncAdg(); }));
// All ads: key columns (default) or every column
$$('[data-cols]').forEach((b) => b.addEventListener('click', () => { const key = b.dataset.cols === 'key'; $$('#ads-tw').forEach((t) => t.classList.toggle('keycols', key));
  $$('[data-cols]').forEach((x) => { const on = x.dataset.cols === b.dataset.cols; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); }));
// ---- light / dark: light unless the visitor switches ----
const isDark = () => document.documentElement.dataset.theme === 'dark';
const syncTheme = () => $$('#theme').forEach((b) => { b.setAttribute('aria-pressed', String(isDark())); b.textContent = isDark() ? '☀ Light' : '☾ Dark'; });
$$('#theme').forEach((b) => b.addEventListener('click', () => {
  const t = isDark() ? 'light' : 'dark'; document.documentElement.dataset.theme = t; syncTheme();
  try { sessionStorage.setItem('theme', t); } catch { /* storage blocked: the switch still works */ }
}));
syncTheme();
$$('#more').forEach((b) => b.addEventListener('click', () => { $$('#adv').forEach((a) => { a.hidden = !a.hidden; b.setAttribute('aria-expanded', String(!a.hidden)); }); }));
$$('#clear').forEach((b) => b.addEventListener('click', () => dash.setParams(Object.fromEntries(Object.keys(LABEL).map((k) => [k, null])))));

// ---- active filter chips + scope notes ----
// one chip per filter (names when 1–2 values, a count beyond); click the name to edit, × to clear that filter
dash.draw('chips', (el) => {
  const p = P(); el.replaceChildren();
  for (const k of Object.keys(LABEL)) { const vs = G.sel(p, k); if (!vs.length) continue;
    const names = vs.map((v) => String(optLabel(k, v)).split(' · ')[0]);
    const c = document.createElement('span'); c.className = 'fchip';
    const e = document.createElement('button'); e.type = 'button'; e.className = 'fchip-l'; e.textContent = LABEL[k] + ': ' + (vs.length <= 2 ? names.join(', ') : vs.length + ' selected'); e.title = names.join('\n');
    e.onclick = () => { const d = document.querySelector('details.ms[data-p="' + k + '"]'); if (!d) return; if (d.closest('#adv') && document.getElementById('adv').hidden) document.getElementById('more').click(); d.open = true; d.querySelector('summary')?.focus(); };
    const x = document.createElement('button'); x.type = 'button'; x.className = 'fchip-x'; x.textContent = '×'; x.setAttribute('aria-label', 'Clear ' + LABEL[k] + ' filter'); x.onclick = () => dash.setParams({[k]: null});
    c.append(e, x); el.append(c); }
});
// collapsed filter bar: a one-line summary with Edit; it folds by itself once you scroll into the results
dash.draw('fsum', (el) => {
  const p = P(), [s, u] = G.range(); const bits = [G.f.day(s) + ' – ' + G.f.day(u)];
  for (const k of Object.keys(LABEL)) { const n = G.sel(p, k).length; if (n) bits.push(LABEL[k] + ': ' + (n === 1 ? String(optLabel(k, G.sel(p, k)[0])).split(' · ')[0] : n + ' selected')); }
  if (bits.length === 1) bits.push('All campaigns, ad sets and ads');
  const t = document.createElement('span'); t.className = 'fsum-t'; t.textContent = bits.join(' · ');
  const b = document.createElement('button'); b.type = 'button'; b.className = 'chip fsum-b'; const bar = document.getElementById('filters'); const folded = bar && bar.classList.contains('folded');
  b.textContent = folded ? 'Edit filters' : 'Hide filters'; b.setAttribute('aria-expanded', String(!folded)); b.setAttribute('aria-controls', 'filters');
  b.onclick = () => { const f = !bar.classList.contains('folded'); FOLD.manual = true; FOLD.at = window.scrollY; bar.classList.toggle('folded', f); dash.draw('fsum'); };
  el.replaceChildren(t, b);
});
const FOLD = {manual: false, at: 0};
window.addEventListener('scroll', () => {
  const bar = document.getElementById('filters'); if (!bar || bar.querySelector('details.ms[open]')) return; // never fold while a list is open
  const y = window.scrollY; let f = bar.classList.contains('folded');
  if (FOLD.manual) { if (Math.abs(y - FOLD.at) > 240) FOLD.manual = false; else return; }
  if (!f && y > 420) f = true; else if (f && y < 120) f = false; else return;
  bar.classList.toggle('folded', f); dash.draw('fsum');
}, {passive: true});
dash.draw('scopenote', (el) => {
  const s = window.scope(), p = P(); const out = [];
  if (s.ignored.length) out.push('Meta can’t combine ' + s.ignored.map((k) => LABEL[k]).join(', ') + ' with ' + DIMS[s.used].filter((k) => G.on(p, k)).map((k) => LABEL[k]).join(', ') + ' in one report, so ' + s.ignored.map((k) => LABEL[k]).join(', ') + ' is ignored.');
  if (s.used) out.push('Audience/platform filters apply to the KPI cards and breakdown charts; trend charts and ad tables use only campaign-level and entity filters.');
  if (s.lower) out.push('Ad set, ad, delivery status and format filters apply to KPIs and ad-level charts; trends, breakdowns and the previous-period comparison stay at campaign level.');
  if (p.attr && p.attr !== 'default') out.push('Attribution: Results and Cost per result use ' + p.attr.replace('_', '-') + '; every other conversion count uses each ad set’s own setting (7-day click).');
  const at = dash.data('attrchk'); const af = at.status === 'ok' && at.data[0] ? at.data[0] : null;
  if (af && af.mixed) out.push('Ad sets in scope use different attribution settings (' + af.settings + '), so trial and purchase totals mix attribution windows. Filter to campaigns with one setting to compare like with like.');
  if (af && af.timezone && !['Asia/Calcutta', 'Asia/Kolkata'].includes(af.timezone)) out.push('The account time zone is ' + af.timezone + ', not India time: hour charts are in that time zone.');
  if (G.range()[1] >= G.today()) out.push('The range includes today, a part-day; the last 7 days can still gain trials and purchases as the 7-day click window closes.');
  if (p.tgrain === 'quarter') out.push('Quarters are grouped from Meta’s monthly rows; reach isn’t shown per quarter because it can’t be added.');
  el.replaceChildren(...out.map((t) => { const d = document.createElement('div'); d.textContent = t; return d; }));
  el.classList.toggle('empty', !out.length);
});

// ---- template switcher ----
const TPL = ['perf-d', 'eng-d', 'del-d', 'perf-s', 'eng-s', 'del-s'];
const showTpl = () => {
  const t = TPL.includes(P().tpl) ? P().tpl : 'perf-d';
  $$('section.tpl').forEach((s) => { s.hidden = s.id !== 't-' + t; });
  $$('[data-view]').forEach((b) => b.classList.toggle('on', t.endsWith(b.dataset.view)));
  $$('[data-tpl]').forEach((b) => { b.classList.toggle('on', t.startsWith(b.dataset.tpl)); b.setAttribute('aria-pressed', String(t.startsWith(b.dataset.tpl))); });
  $$('.only-dash').forEach((x) => { x.hidden = !t.endsWith('-d'); });
};
const goto = (t) => { dash.setParams({tpl: t}); showTpl(); dash.draw('ch'); revealScan(); window.scrollTo({top: 0}); };
$$('[data-tpl]').forEach((b) => b.addEventListener('click', () => goto(b.dataset.tpl + '-' + (P().tpl || 'perf-d').slice(-1))));
$$('[data-view]').forEach((b) => b.addEventListener('click', () => goto((P().tpl || 'perf-d').slice(0, -2) + '-' + b.dataset.view)));
{ const h = (location.hash || '').replace('#t-', ''); if (TPL.includes(h) && h !== P().tpl) dash.setParams({tpl: h}); }
showTpl();

// ---- table search, thresholds, expand ----
$$('.tq').forEach((el) => { el.value = P()['tq_' + el.dataset.t] || ''; let t; el.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => dash.setParams({['tq_' + el.dataset.t]: el.value.trim() || null}), 250); }); });
$$('table[data-sortable] th[data-sort]').forEach((th) => th.addEventListener('click', () => {
  const id = th.closest('table').dataset.sortable, k = th.dataset.sort, s = window.TS[id] || {};
  window.TS[id] = {k, d: s.k === k ? -(s.d || -1) : ['name', 'promo_id', 'campaign_short', 'adset', 'delivery', 'format', 'label', 'result_type', 'key', 'level', 'status'].includes(k) ? 1 : -1};
  th.closest('table').querySelectorAll('th[data-sort]').forEach((h) => h.setAttribute('aria-sort', h === th ? (window.TS[id].d > 0 ? 'ascending' : 'descending') : 'none'));
  dash.draw('tbl');
}));
const THR = window.THD; // every rule threshold, defaults from core.js
for (const k of Object.keys(THR)) $$('#t-' + k).forEach((el) => { el.value = P()[k] ?? THR[k]; el.addEventListener('change', () => { const v = Number(el.value); if (el.value !== '' && Number.isFinite(v) && v >= 0) dash.setParams({[k]: v}); else el.value = P()[k] ?? THR[k]; }); });
$$('.xbtn').forEach((b) => b.addEventListener('click', () => { const c = b.closest('.card'); c.classList.toggle('xl'); b.setAttribute('aria-pressed', String(c.classList.contains('xl'))); b.setAttribute('aria-label', c.classList.contains('xl') ? 'Collapse chart' : 'Expand chart'); dash.draw('ch'); dash.draw('xp'); }));

// ---- breakdown explorer controls (Meta's combination rules) ----
const XG = {age: 'demo', gender: 'demo', publisher_platform: 'place', platform_position: 'place', impression_device: 'place'};
const xSync = () => {
  const p = P(); const bd = [].concat(p.x_bd || ['publisher_platform']);
  $$('.x-bd').forEach((b) => { const on = bd.includes(b.dataset.bd); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    const g = XG[b.dataset.bd]; const cur = XG[bd[0]]; b.classList.toggle('soft', !on && !(g && g === cur)); });
  $$('.x-level').forEach((s) => { s.value = p.x_level || 'campaign'; });
  $$('.x-grain').forEach((s) => { s.value = p.x_grain || 'all_days'; s.disabled = (p.x_level || 'campaign') === 'ad'; });
  $$('.x-metric').forEach((s) => { s.value = p.x_metric || 'spend'; });
};
xSync();
$$('.x-bd').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.bd; let bd = [].concat(P().x_bd || ['publisher_platform']);
  if (bd.includes(k)) bd = bd.filter((x) => x !== k); else if (XG[k] && XG[k] === XG[bd[0]]) bd = [...bd, k]; else bd = [k];
  if (bd.includes('platform_position') && !bd.includes('publisher_platform')) bd.unshift('publisher_platform');
  if (!bd.length) bd = ['publisher_platform'];
  dash.setParams({x_bd: bd}); xSync();
}));
$$('.x-level').forEach((s) => s.addEventListener('change', () => { dash.setParams(s.value === 'ad' ? {x_level: s.value, x_grain: 'all_days'} : {x_level: s.value}); xSync(); }));
$$('.x-grain').forEach((s) => s.addEventListener('change', () => { dash.setParams({x_grain: s.value}); xSync(); }));
$$('.x-metric').forEach((s) => s.addEventListener('change', () => { dash.setParams({x_metric: s.value}); xSync(); }));
dash.draw('xnote', (el) => {
  const p = P(); const bd = [].concat(p.x_bd || ['publisher_platform']);
  el.textContent = 'Request: level ' + (p.x_level || 'campaign') + ', breakdowns ' + bd.join(' + ') + ', time ' + ({all_days: 'whole range', 1: 'daily', 7: 'weekly', monthly: 'monthly'}[p.x_grain || 'all_days']) + '. Faded options can’t be combined with your current choice; picking one starts a new breakdown.';
});

// ---- story: reveal sections as they scroll into view ----
window.revealScan = () => {
  if (!window.IntersectionObserver || C.reduce()) { $$('.sx').forEach((s) => s.classList.add('in')); return; }
  window.gIO = window.gIO || new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); window.gIO.unobserve(e.target); } }, {root: document, rootMargin: '0px 0px -15% 0px'});
  $$('.sx:not(.in)').forEach((s) => window.gIO.observe(s));
};
revealScan();
window.addEventListener('beforeprint', () => $$('.sx').forEach((s) => s.classList.add('in')));
