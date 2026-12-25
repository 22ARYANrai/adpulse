// ===== ui.js — template switcher, global filters, explorer controls, expand, scroll reveal =====
const P = () => dash.params();
const $$ = (sel) => document.querySelectorAll(sel);
const GRAIN = {day: '1', week: '7', month: 'monthly', quarter: 'monthly'};
const LABEL = {campaign: 'Campaign', adset: 'Ad set', ad: 'Ad', objective: 'Objective', cstatus: 'Campaign status', dstatus: 'Delivery status', format: 'Creative format', platform: 'Platform', placement: 'Placement', device: 'Device', age: 'Age', gender: 'Gender', country: 'Country', region: 'Region'};

// ---- shareable links: the view and filters live in the address (#tpl=eng-d&campaign=…) ----
const URL_ONE = {attr: '#f-attr', cmp: '#f-cmp', tgrain: '#f-grain', heat: '#f-heat', x_level: '.x-level', x_grain: '.x-grain', x_metric: '.x-metric'}; // values must be one of the control's options
const URL_DEF = {attr: 'default', cmp: 'on', tgrain: 'day', heat: 'spend', x_level: 'campaign', x_grain: 'all_days', x_metric: 'spend', adg: 'name', tpl: 'perf-d'};
const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const readUrl = () => {
  const h = location.hash.slice(1); if (!h.includes('=')) return; const q = new URLSearchParams(h), o = {};
  for (const [k, sel] of Object.entries(URL_ONE)) { const el = document.querySelector(sel); if (q.has(k) && el && [...el.options].some((x) => x.value === q.get(k))) o[k] = q.get(k); }
  for (const k of Object.keys(LABEL)) if (q.has(k)) o[k] = q.getAll(k).slice(0, 200);
  for (const k of Object.keys(window.THD)) { const v = Number(q.get(k)); if (q.get(k) && Number.isFinite(v) && v >= 0) o[k] = v; }
  const bd = q.getAll('x_bd').filter((b) => [...$$('.x-bd')].some((x) => x.dataset.bd === b)); if (bd.length) o.x_bd = bd;
  if (q.get('adg') === 'id') o.adg = 'id';
  if (/^(perf|eng|del)-[ds]$/.test(q.get('tpl') || '')) o.tpl = q.get('tpl');
  if (o.tgrain) o.grain = GRAIN[o.tgrain];
  const r = q.get('range'); let d = PRESET[r] ? PRESET[r]() : [q.get('since') || '', q.get('until') || ''];
  if (isDate(d[0]) && isDate(d[1]) && d[0] <= d[1] && d[1] <= G.today() && d[0] >= document.getElementById('d-since').min) [o.since, o.until] = d;
  dash.setParams(o);
};
const writeUrl = () => {
  const p = P(), q = new URLSearchParams(), [s, u] = G.range(), hit = Object.keys(PRESET).find((k) => PRESET[k]().join('|') === s + '|' + u);
  if (!hit) { q.set('since', s); q.set('until', u); } else if (hit !== 'l30') q.set('range', hit);
  for (const [k, d] of Object.entries(URL_DEF)) if (p[k] && p[k] !== d) q.set(k, p[k]);
  for (const k of Object.keys(LABEL)) for (const v of G.sel(p, k)) q.append(k, v);
  for (const [k, d] of Object.entries(window.THD)) if (p[k] !== undefined && p[k] !== d) q.set(k, p[k]);
  const bd = [].concat(p.x_bd || []); if (bd.join() !== 'publisher_platform') bd.forEach((b) => q.append('x_bd', b));
  try { history.replaceState(null, '', location.pathname + location.search + (q.size ? '#' + q : '')); } catch { /* embedded page without history access */ }
};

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
readUrl();
{ const [s, u] = G.range(); const n = G.days(s, u); if (P().psince !== G.addDays(s, -n) || P().puntil !== G.addDays(s, -1)) dash.setParams({psince: G.addDays(s, -n), puntil: G.addDays(s, -1)}); }
syncDates();
$$('#d-preset').forEach((el) => el.addEventListener('change', () => { if (PRESET[el.value]) setRange(...PRESET[el.value]()); }));
for (const id of ['d-since', 'd-until']) $$('#' + id).forEach((el) => {
  el.addEventListener('change', () => { if (!(el.value && el.validity.valid)) return; const [s, u] = G.range(); id === 'd-since' ? setRange(el.value, u) : setRange(s, el.value); });
  el.addEventListener('blur', syncDates);
});

// ---- simple selects bound to params ----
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
  const sum = document.createElement('summary');
  sum.textContent = !cur.length ? 'All' : cur.length === 1 ? String(seen.get(cur[0]) || '').split(' · ')[0] : cur.length + ' selected';
  sum.setAttribute('aria-label', (LABEL[k] || k) + ' filter: ' + sum.textContent); // the spoken name includes the current choice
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
  pop.append(bar, list); const was = box.contains(document.activeElement) ? document.activeElement : null; // the redraw replaces the focused control: put focus back on its twin
  box.replaceChildren(sum, pop); list.scrollTop = MS.top[k] || 0; placePop(box);
  if (was) (was.type === 'search' ? q : was.type === 'checkbox' ? [...list.querySelectorAll('input')].find((i) => i.value === was.value) : was.tagName === 'BUTTON' ? [...bar.children].find((b) => b.textContent === was.textContent) : sum)?.focus({preventScroll: true});
});
// close an open dropdown when clicking elsewhere
document.addEventListener('click', (e) => { if (!e.target.isConnected) return; $$('details.ms[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('.card.xl .xbtn').forEach((b) => { b.click(); b.focus(); }); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('details.ms[open]').forEach((d) => { d.open = false; d.querySelector('summary')?.focus(); }); });
// All ads: one row per unique ad (combined across campaigns) or one per campaign
const syncAdg = () => $$('[data-adg]').forEach((b) => { const on = (P().adg || 'name') === b.dataset.adg; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
syncAdg(); $$('[data-adg]').forEach((b) => b.addEventListener('click', () => { dash.setParams({adg: b.dataset.adg}); syncAdg(); }));
// All ads: key columns (default) or every column
$$('[data-cols]').forEach((b) => b.addEventListener('click', () => { const key = b.dataset.cols === 'key'; $$('#ads-tw').forEach((t) => t.classList.toggle('keycols', key));
  $$('[data-cols]').forEach((x) => { const on = x.dataset.cols === b.dataset.cols; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); }));
// an attribution window only changes the Results columns, so picking one shows them
const showResults = () => { if (P().attr && P().attr !== 'default') document.querySelector('[data-cols="all"]').click(); };
$$('#f-attr').forEach((el) => el.addEventListener('change', showResults)); showResults();
// ---- light / dark: light unless the visitor switches ----
const isDark = () => document.documentElement.dataset.theme === 'dark';
const syncTheme = () => $$('#theme').forEach((b) => { b.setAttribute('aria-label', isDark() ? 'Light mode' : 'Dark mode'); b.textContent = isDark() ? '☀ Light' : '☾ Dark'; });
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
// on phones the filters start folded, so the numbers come first
const small = () => window.innerWidth <= 760; if (small()) $$('#filters').forEach((b) => b.classList.add('folded'));
window.addEventListener('scroll', () => {
  const bar = document.getElementById('filters'); if (!bar || bar.querySelector('details.ms[open]')) return; // never fold while a list is open
  const y = window.scrollY; let f = bar.classList.contains('folded');
  if (FOLD.manual) { if (Math.abs(y - FOLD.at) > 240) FOLD.manual = false; else return; }
  if (!f && y > 420) f = true; else if (f && y < 120 && !small()) f = false; else return;
  bar.classList.toggle('folded', f); dash.draw('fsum');
}, {passive: true});
dash.draw('scopenote', (el) => {
  const s = window.scope(), p = P(); const out = [];
  if (s.ignored.length && s.lower) out.push(s.ignored.map((k) => LABEL[k]).join(', ') + ' is ignored in the cards and ad tables while an ad set, ad, delivery status or format filter is on: breakdowns are loaded per campaign, not per ad.');
  else if (s.ignored.length) out.push('Meta can’t combine ' + s.ignored.map((k) => LABEL[k]).join(', ') + ' with ' + DIMS[s.used].filter((k) => G.on(p, k)).map((k) => LABEL[k]).join(', ') + ' in one report, so ' + s.ignored.map((k) => LABEL[k]).join(', ') + ' is ignored.');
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
  $$('[data-view]').forEach((b) => { b.classList.toggle('on', t.endsWith(b.dataset.view)); b.setAttribute('aria-pressed', String(t.endsWith(b.dataset.view))); });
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
$$('table[data-sortable] th[data-sort]').forEach((th) => { th.tabIndex = 0; th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); th.click(); } }); });
$$('.tw').forEach((t) => { t.tabIndex = 0; t.setAttribute('role', 'region'); t.setAttribute('aria-label', (t.closest('.card')?.querySelector('h3')?.textContent || 'Table') + ', scrollable'); }); // keyboard users can scroll it
$$('[data-csv]').forEach((b) => b.addEventListener('click', () => { const [s, u] = G.range(), a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + window.tableCsv(b.dataset.csv)], {type: 'text/csv;charset=utf-8'})); a.download = 'adpulse-' + b.dataset.csv + '-' + s + '-to-' + u + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }));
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

// ---- keep the address in step with the page; Copy link shares exactly this view ----
{ const set = dash.setParams; dash.setParams = (o) => { const r = set(o); writeUrl(); return r; }; }
window.addEventListener('hashchange', () => location.reload()); // a link pasted into an open tab
$$('#share').forEach((b) => b.addEventListener('click', async () => { writeUrl(); let ok = true; try { await navigator.clipboard.writeText(location.href); } catch { ok = false; }
  b.textContent = ok ? 'Copied ✓' : 'Copy it from the address bar'; setTimeout(() => { b.textContent = 'Copy link'; }, 2000); }));

// ---- charts are drawn to their card's width: redraw when that changes (rotating a phone, resizing) ----
{ let w = window.innerWidth, t; window.addEventListener('resize', () => { if (window.innerWidth === w) return; w = window.innerWidth; clearTimeout(t); t = setTimeout(() => { dash.draw('ch'); dash.draw('xp'); }, 150); }); }
