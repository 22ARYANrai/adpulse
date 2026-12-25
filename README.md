# AdPulse — Meta Ads performance dashboard & data stories

A marketing analytics dashboard for a subscription app running Meta (Facebook/Instagram) app-install campaigns. It answers the questions a growth team asks every morning — *what did we spend, what did it buy, which ads are working, where is delivery going* — as a filterable **dashboard** and as a scrolling **data story**.

**[Live demo →](https://22ARYANrai.github.io/adpulse/)** · runs on a seeded, fictional account for an app called "Notely". No real company data is included.

![Dashboard](docs/img/dashboard.png)

| Story view | Dark mode (toggle in the header) |
|---|---|
| ![Story](docs/img/story.png) | ![Dark](docs/img/dark.png) |

More: [Engagement](docs/img/engagement.jpg) · [Delivery](docs/img/delivery.jpg) · [Mobile](docs/img/mobile.jpg)

## What it does

- **Starts with what to do.** Each dashboard lists up to three suggestions (costly campaigns, ads to scale or review, cheaper placements…), only for what is delivering now, each showing the rule and the numbers behind it.
- **Three lenses, two formats.** Performance & Clicks, Engagement and Delivery, each as a dashboard and as a 10-section story — six templates from one set of numbers.
- **Funnel to revenue.** Spend → impressions → link clicks → installs → trials → purchases, with cost per trial, cost per purchase, ROAS and trial → purchase rate.
- **Filters that behave.** Date presets and custom ranges, multi-select campaign / ad set / ad lists that stay open while you pick, one chip per filter, comparison to the previous period, attribution window.
- **Ads compared fairly.** The same creative running in several campaigns is combined by name (with a per-campaign toggle), ranked, and labelled *Better / Average / Not performing* inside each campaign, on what that campaign optimises for. An ad that wins in one campaign and loses in another is *Mixed*. Thresholds are editable.
- **Made to be shared.** The view, dates, filters and thresholds live in the address, so *Copy link* reopens the same selection. Tables download as CSV with every column and raw numbers.
- **Breakdowns.** Placement, device, age × gender, region, country, hour of day, reactions; a free "explore" panel for any breakdown and grain.
- **Every number explains itself.** Each card carries a *Meta* or *Calculated* tag and a definition popover; a built-in panel lists all 44 metrics ([docs/METRICS.md](docs/METRICS.md)).

## Decisions worth calling out

These are where marketing dashboards usually go quietly wrong:

| Problem | What AdPulse does |
|---|---|
| Averaging CTRs across rows gives the wrong answer | Every rate is computed from totals (Σclicks ÷ Σimpressions) |
| Missing data shown as 0 makes a campaign look dead | "Not reported" stays `null` and shows as **n/a**; Meta's "Not available" too |
| Trials only counted in trial-optimised campaigns | Trials and purchases are counted across **all** campaigns, with a documented fallback order |
| Reach added up across campaigns double-counts people | Meta's de-duplicated reach for one selection; several selections are summed **and tagged** "sum of N" |
| Ad sets on different attribution windows mixed silently | A warning appears in the scope note |
| Stopped campaigns vanish while still receiving credited conversions | Kept in charts and tables |
| Calculated metrics drifting from Meta's | CTR, CPC, CPM, cost per result, ROAS and frequency use Meta's formulas and are tested on hand-worked examples |
| Ads blamed for a campaign's problem | Ads are compared within their campaign; expensive campaigns are flagged separately, first |

## Architecture

Plain JavaScript, no framework or build step, d3 for charts. A ~60-line reactive runtime runs the page: **params → loaders → calcs → draws**. The data layer is an adapter that returns answers in the shape of a Meta Ads connector — the demo generator here. A real source needs an adapter that returns the same shape, straight away or as a promise; it has not been run on a live account. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
index.html   src/runtime.js   src/core.js (loaders, metrics, rules)   src/charts.js   src/dash.js   src/story.js   src/ui.js   src/data/demo.js
```

## Run it

```bash
npm start            # serves the folder at http://localhost:8080 (or just open index.html)
```

## Test it

67 tests across three layers:

```bash
npm install
npm test             # all
npm run test:unit         # helpers, loaders, formulas, formats, thresholds (Node)
npm run test:integration  # answers → loaders → calcs → DOM in jsdom; Meta shapes; demo data consistency
npm run test:e2e          # real headless Chrome: filters, shared links, CSV, keyboard, clipped labels at 3 widths, WCAG A/AA checks (axe)
```

E2E tests use Chrome at `/usr/bin/google-chrome`, or the path in the `CHROME` environment variable. CI runs everything on each push ([.github/workflows/test.yml](.github/workflows/test.yml)); `npm run screenshots` refreshes the images above.

## Use with real data

Write an adapter returning the same answers as `DEMO.answers(params)` (it may be async and paged) from your own backend (never put a Meta access token in the browser). Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#plugging-in-real-data).

## Built with

Vanilla JS · d3 v7 · CSS glassmorphism with light/dark tokens · Node test runner · jsdom · Playwright.

## License

MIT — see [LICENSE](LICENSE). d3 is © Mike Bostock, ISC licence ([lib/d3-LICENSE](lib/d3-LICENSE)). Inter and Source Serif 4 are under the SIL Open Font License ([lib/fonts](lib/fonts)).
