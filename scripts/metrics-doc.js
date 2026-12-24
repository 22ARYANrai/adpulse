// Writes docs/METRICS.md from the METRICS registry in src/core.js, so the doc and the page never disagree.
// Run: node scripts/metrics-doc.js
const fs = require('fs'), path = require('path'), {logic} = require('../tests/harness');
const M = logic().ctx.METRICS, cell = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const rows = Object.entries(M).map(([k, m]) => `| ${cell(m.label)} | ${cell(m.type)} | \`${cell(m.api)}\` | ${cell(m.formula)} | ${cell(m.agg)} | ${cell(m.levels)} | ${cell(m.note)} |`);
const md = `# Metrics\n\nGenerated from the \`METRICS\` registry in [src/core.js](../src/core.js) by \`node scripts/metrics-doc.js\`. The page's "How every number is calculated" panel renders the same list.\n\n` +
  `**Meta** = the value Meta reports. **Calculated** = worked out on the page from Meta's totals (never averaged from row-level rates).\n\n` +
  `| Metric | Source | Meta API field | Formula | How rows combine | Levels | Note |\n|---|---|---|---|---|---|---|\n` + rows.join('\n') + '\n';
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'METRICS.md'), md); console.log(rows.length, 'metrics');
