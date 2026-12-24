// Loads index.html and its scripts into jsdom. With `answers` the page runs on those fixed answers (fixtures.js);
// with answers: null it runs on the demo generator, exactly as in the browser.
const fs = require('fs'), path = require('path');
const {JSDOM} = require('jsdom');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const html = () => read('index.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g, '');
const SCRIPTS = ['lib/d3.min.js', 'src/data/demo.js', 'src/runtime.js', 'src/core.js', 'src/charts.js', 'src/dash.js', 'src/story.js', 'src/ui.js'].map((f) => [f, read(f)]);
// the dates the fixture answers describe
const FIXED = {since: '2026-12-10', until: '2026-12-11', psince: '2026-12-08', puntil: '2026-12-09', tpl: 'perf-d'};

async function page({answers = require('./fixtures').ANSWERS, params = {}} = {}) {
  const dom = new JSDOM(html(), {runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://example.test/'});
  const w = dom.window;
  if (answers) { w.__ANSWERS = answers; w.__PARAMS = {...FIXED, ...params}; } else w.__PARAMS = params;
  w.matchMedia = () => ({matches: false, addListener() {}, removeListener() {}});
  for (const [name, src] of SCRIPTS) w.eval(src + '\n//# sourceURL=' + name);
  await w.dash.start();
  return w;
}
// the platform-free logic: G, calcs and loaders, run in a plain vm context (no DOM)
function logic() {
  const vm = require('vm');
  const ctx = {console, Intl, Date, Math, JSON, Promise, Map, Set};
  ctx.window = ctx; ctx.document = {createElement: () => ({dataset: {}})};
  const calcs = {}, loaders = {}; const P = {};
  ctx.dash = {params: () => P, setParams: (o) => Object.assign(P, o), loader: (id, d) => { loaders[id] = d.fn; }, calc: (id, d) => { calcs[id] = d; }, draw() {}, data: () => ({status: 'ok', data: []})};
  vm.createContext(ctx);
  vm.runInContext(read('src/core.js'), ctx, {filename: 'core.js'});
  return {ctx, G: ctx.G, calcs, loaders, P, setP: (o) => { for (const k of Object.keys(P)) delete P[k]; Object.assign(P, o); }};
}
module.exports = {page, logic, ROOT};
