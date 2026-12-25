// Builds tests/e2e/page.html: index.html running on the fixture answers (fixtures.js) instead of the demo generator,
// so browser tests can check exact, hand-worked numbers. Scripts are referenced from the repo, not copied.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const {ANSWERS} = require('../fixtures');
const PARAMS = {since: '2026-12-10', until: '2026-12-11', psince: '2026-12-08', puntil: '2026-12-09', tpl: 'perf-d', ...JSON.parse(process.env.E2E_PARAMS || '{}')};
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  .replace(/src="(lib|src)\//g, 'src="../../$1/')
  .replace(/url\(lib\//g, 'url(../../lib/')
  .replace('<script src="../../lib/d3.min.js">', '<script>window.__ANSWERS = ' + JSON.stringify(ANSWERS).replace(/<\/script/g, '<\\/script') + '; window.__PARAMS = ' + JSON.stringify(PARAMS) + ';</script>\n<script src="../../lib/d3.min.js">');
const file = path.join(__dirname, 'page.html'); fs.writeFileSync(file, html); module.exports = file;
if (require.main === module) console.log(file, html.length);
