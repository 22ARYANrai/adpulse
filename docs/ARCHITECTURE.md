# Architecture

No framework and no build step: one HTML page, a ~70-line reactive runtime, and plain scripts. d3 is the only library; the two fonts are bundled in `lib/fonts`, so the page makes no third-party requests.

```
index.html          markup, styles (light + dark tokens), script tags
src/runtime.js      the `dash` runtime: params → loaders → calcs → draws
src/data/demo.js    seeded fictional account, answers in the Meta Ads connector's shape
src/core.js         loaders (parse Meta answers), shared helpers G, METRICS registry, thresholds, calcs
src/charts.js       d3 charts (bars, lines, funnel, heatmap, donut…)
src/dash.js         dashboard templates: KPI cards, tables, chart panels
src/story.js        the same templates told as scrolling data stories
src/ui.js           filter bar, multi-select lists, chips, popovers, column toggles
```

## Data flow

```
params (filters, dates, attribution)
   │  a data key changed (dates, attribution, breakdown…)
   ▼
adapter.answers(params) ──► { datasetId: [answerJSON, args] }      (demo.js, or your own)
   ▼
loaders  metaLoader(answer) ──► rows                                (core.js)
   ▼
calcs    calc(id, {inputs, fn}) ──► derived tables, run in dependency order
   ▼
draws    draw(name, fn) on every [data-draw="name"] element
```

Changing a filter that doesn't need new data (campaign, ad, a threshold) only re-runs calcs and draws.

## The `dash` contract

| Call | What it does |
|---|---|
| `dash.params()` / `dash.setParams(o)` | Read / change filters. Changing a data key refetches; anything else recomputes. |
| `dash.loader(id, {fn})` | `fn({answer, args})` turns one dataset's answer into `{data: rows}`. |
| `dash.calc(id, {inputs, fn})` | Derived table from named inputs (loaders or other calcs). |
| `dash.draw(name, fn)` | Render function for `[data-draw=name]` elements. |
| `dash.data(id)` | `{status: 'loading' \| 'ok' \| 'error', data}` |
| `dash.errors` | Every loader, calc or draw error (tests assert it stays empty). |

## Shareable links

`ui.js` writes every non-default setting to the address hash after each `setParams` and reads it back on load. Presets are stored by name (`range=l7`), so a shared "last 7 days" stays current; custom dates are stored as dates. Values are checked against the page's own controls, and anything unknown is ignored.

## Plugging in real data

Write an adapter that returns the same answers as `DEMO.answers(params)` — the JSON a Meta Ads connector returns (entity fields, `amount_spent`, actions as `action:breakdown` keys, `results` /
`cost_per_result` objects) — and set it as `window.DEMO` (or `window.__ANSWERS` for a fixed set). It can return a promise, and an answer
with a `pagination.next_cursor` is followed through the adapter's `call(tool, args)`. A missing or failed answer shows as an error, never as zero.
This is not the raw Graph API shape: Insights uses other names (`spend`, an `actions[]` array), so your backend has to map it.
The parsing code is the code that runs on the demo answers, and `tests/integration.test.js` pins down the shapes,
including Meta's "Not available" values. Keep tokens server-side; a static page should call your own small proxy, never
the Meta API with a token in the browser.

## Campaign names

Campaigns follow a pipe-separated naming convention, `CHANNEL|BUDGET|GEO|LANG|PLATFORM|OBJECTIVE|PRODUCT|NAME|GOAL|LAUNCH`, and the page shows the 8th part (`NAME`) as the short name (`src/core.js`, `split('|')[7]`); names without pipes are shown whole. Change that one line for your own convention. Ad names can carry a readable title as a third part (`APP|CODE|Title`), which the suggestions show.

## Rules the code enforces

- **Rates come from totals**, never averaged row rates: CTR = Σclicks ÷ Σimpressions.
- **Not reported ≠ 0.** An action Meta leaves out, or returns as "Not available", is `null` and shows as n/a; helpers `G.sum`, `G.div` carry nulls through.
- **Trials and purchases count across every campaign**, not just campaigns optimised for them. Trials prefer Meta's count, then trial-optimised results, then spend ÷ cost per trial (marked as derived).
- **Reach**: Meta's de-duplicated value for one entity; summed and tagged "sum of N" for several.
- **Attribution check**: a warning when the ad sets in view use different attribution windows.
- **Every metric is defined once** in `METRICS` (core.js); the definitions panel and `docs/METRICS.md` are generated from it.
