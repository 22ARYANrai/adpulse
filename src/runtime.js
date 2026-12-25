// ===== runtime.js — the small reactive runtime the page runs on =====
// The page talks to a global `dash`: params (filters), loaders (turn a data source's answer into rows), calcs (derived
// tables with named inputs) and draws (render functions bound to [data-draw] elements). This file implements that
// contract in ~70 lines. Data comes from an adapter: window.DEMO (generated data) here; a real Meta Ads adapter only has
// to return the same answers (see docs/ARCHITECTURE.md).
(function () {
  const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const add = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const T = today(), S = add(T, -29);
  const P = Object.assign({since: S, until: T, psince: add(S, -30), puntil: add(S, -1), attr: 'default', cmp: 'on', tgrain: 'day', grain: '1', heat: 'spend', adg: 'name',
    x_bd: ['publisher_platform'], x_grain: 'all_days', x_level: 'campaign', x_metric: 'spend'}, window.__PARAMS || {});
  const DATA_KEYS = ['since', 'until', 'psince', 'puntil', 'attr', 'grain', 'x_bd', 'x_grain', 'x_level']; // changing these refetches
  const loaders = {}, calcs = {}, draws = {}, data = {}, errors = [];
  let ready = false;
  const status = (id) => data[id] || {status: 'loading', data: []};
  const runCalcs = () => {
    for (const id of Object.keys(calcs)) delete data[id];
    let left = Object.keys(calcs), guard = 0;
    while (left.length && guard++ < 50) left = left.filter((id) => {
      const c = calcs[id], ins = c.inputs.map(status);
      if (ins.some((d) => d.status === 'loading')) return true;
      if (ins.some((d) => d.status !== 'ok')) { data[id] = {status: 'error', data: []}; return false; }
      try { data[id] = {status: 'ok', data: c.fn(...ins.map((d) => d.data))}; } catch (e) { errors.push(id + ': ' + e.message); console.error(e); data[id] = {status: 'error', data: []}; }
      return false;
    });
  };
  const drawAll = (only) => {
    for (const [name, fn] of Object.entries(draws)) {
      if (only && name !== only) continue;
      document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { try { fn(el); } catch (e) { errors.push('draw ' + name + ': ' + e.message); console.error(e); } });
    }
  };
  // the adapter: answers(params) gives {datasetId: [answer, args]}, now or as a promise; call(tool, args) fetches further pages
  let seq = 0;
  const fetchAll = async () => {
    const src = window.__ANSWERS ? {answers: () => window.__ANSWERS} : window.DEMO, call = src.call || (async () => { throw new Error('the adapter has no call() for further pages'); });
    for (const id of Object.keys(loaders)) data[id] = {status: 'loading', data: []};
    const next = {}, fail = (id, e) => { errors.push('loader ' + id + ': ' + e.message); next[id] = {status: 'error', data: []}; };
    let A; try { A = await src.answers({...P}); } catch (e) { for (const id of Object.keys(loaders)) fail(id, e); return next; }
    await Promise.all(Object.entries(loaders).map(async ([id, fn]) => {
      try { if (!A[id]) throw new Error('the adapter returned no answer'); // an error on the page, never a silent zero
        const [answer, args] = A[id], r = await fn({answer, args: args || {}, call}); next[id] = {status: 'ok', data: r.data, truncated: r.truncated}; }
      catch (e) { fail(id, e); }
    }));
    return next;
  };
  const refresh = async (refetch) => {
    if (refetch) { const my = ++seq, next = await fetchAll(); if (my !== seq) return; Object.assign(data, next); } // a newer request wins over a slower, older one
    runCalcs(); drawAll();
  };
  window.dash = {
    params: () => P,
    setParams(o) {
      let refetch = false;
      for (const [k, v] of Object.entries(o)) { if (JSON.stringify(P[k]) !== JSON.stringify(v) && DATA_KEYS.includes(k)) refetch = true; if (v === null || v === undefined) delete P[k]; else P[k] = v; }
      if (ready) return refresh(refetch);
    },
    loader(id, def) { loaders[id] = def.fn; },
    calc(id, def) { calcs[id] = def; },
    draw(name, fn) { if (fn) draws[name] = fn; else if (ready) drawAll(name); },
    data: status,
    colors: ['#5b6cff', '#00b3a4', '#ff6b9a', '#f5a524', '#8b5cf6', '#22c55e', '#0ea5e9', '#ef4444'],
    errors,
    async start() { ready = true; await refresh(true); document.documentElement.dataset.ready = '1'; },
  };
})();
