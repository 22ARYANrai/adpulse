// ===== charts.js — reusable chart components (d3) =====
window.C = (() => {
  const col = (i) => dash.colors[i % dash.colors.length];
  const W0 = (el) => Math.max(260, el.clientWidth || 600);
  const H0 = (el, h) => (el.closest('.card.xl') ? Math.max(h, Math.round(window.innerHeight * 0.62)) : h); // an expanded card gets a taller chart
  const tw = (s) => String(s ?? '').length * 6.9; // label width estimate (px at the chart font size), a little generous
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // loading / error / empty / not-available states; returns true when the chart can draw
  const state = (el, s, empty) => {
    if (s === 'ok' && !empty) return true;
    el.replaceChildren();
    const d = document.createElement('div'); d.className = 'cstate' + (s === 'loading' ? ' load' : '');
    d.textContent = s === 'loading' ? 'Loading from Meta Ads…' : s === 'ok' ? (empty === true ? 'No data for this selection.' : empty) : s === 'connect' || s === 'declined' ? 'Waiting for Meta Ads access.' : 'Couldn’t load this from Meta Ads.';
    el.append(d); return false;
  };
  const na = (el, reason) => { el.replaceChildren(); const d = document.createElement('div'); d.className = 'cstate na'; const b = document.createElement('b'); b.textContent = 'Not available'; const s = document.createElement('span'); s.textContent = reason; d.append(b, s); el.append(d); };
  const legend = (el, items) => {
    const lg = document.createElement('div'); lg.className = 'legend';
    for (const it of items) { const s = document.createElement('span'); s.style.setProperty('--sw', it.color); if (it.dash) s.className = 'dash'; s.textContent = it.label; lg.append(s); }
    el.append(lg);
  };
  const tipper = (el, W) => {
    const tip = d3.select(el).append('div').attr('class', 'tip').style('display', 'none');
    return {
      show: (ev, build) => { tip.style('display', null).html(null); build(tip); const [mx, my] = d3.pointer(ev, el); const tw = tip.node().offsetWidth; tip.style('left', Math.min(Math.max(0, mx + 14), W - tw - 4) + 'px').style('top', Math.max(0, my - 12) + 'px'); },
      hide: () => tip.style('display', 'none'),
      row: (tp, label, value, color) => { const r = tp.append('div'); if (color) r.append('i').style('background', color); r.append('span').attr('class', 'm').text(label + ': '); r.append('span').text(value); },
    };
  };
  const axisStyle = (g) => g.call((s) => s.select('.domain').attr('class', 'base')).call((s) => s.selectAll('.tick line').attr('class', 'grid'));

  // time series: bars / lines / areas, left + right axes, optional previous-period overlay
  const ts = (el, rows, o) => {
    el.replaceChildren();
    const series = o.series; const prev = o.prev || [];
    legend(el, [...series.map((s, i) => ({label: s.label + (s.axis === 'r' ? ' (right axis)' : ''), color: s.color || col(i)})), ...(prev.length && o.prevKey ? [{label: o.prevLabel || 'Previous period', color: 'var(--cds-chart-muted)', dash: true}] : [])]);
    const W = W0(el), H = H0(el, o.h || 270), m = {l: 66, r: series.some((s) => s.axis === 'r') ? 76 : 14, t: 10, b: 38};
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria);
    const x = d3.scaleBand().domain(rows.map((r) => r[o.x])).range([m.l, W - m.r]).padding(0.25);
    const ax = (side) => { const ss = series.filter((s) => (s.axis || 'l') === side); if (!ss.length) return null; const mx = d3.max([...rows, ...(side === 'l' && o.prevKey ? prev : [])], (r) => d3.max(ss, (s) => r[s.key] || 0)) || 1; return {ss, y: d3.scaleLinear().domain([0, mx]).nice(4).range([H - m.b, m.t]), fmt: ss[0].fmt}; };
    const L = ax('l'), R = ax('r');
    if (L) svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(L.y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => L.ss[0].tick ? L.ss[0].tick(v) : G.f.short(v))).call(axisStyle);
    if (R) svg.append('g').attr('transform', `translate(${W - m.r},0)`).call(d3.axisRight(R.y).ticks(4).tickFormat((v) => R.ss[0].tick ? R.ss[0].tick(v) : G.f.short(v))).call(axisStyle);
    const step = Math.max(1, Math.ceil((rows.length * (o.tickW || 52)) / (W - m.l - m.r)));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(x.domain().filter((_, i) => i % step === 0)).tickFormat(o.xfmt || ((d) => d))).call(axisStyle);
    if (o.xl) svg.append('text').attr('class', 'atitle').attr('x', (m.l + W - m.r) / 2).attr('y', H - 4).attr('text-anchor', 'middle').text(o.xl);
    if (L && o.yl) svg.append('text').attr('class', 'atitle').attr('transform', `translate(12,${(H - m.b + m.t) / 2}) rotate(-90)`).attr('text-anchor', 'middle').text(o.yl);
    if (R && o.yr) svg.append('text').attr('class', 'atitle').attr('transform', `translate(${W - 14},${(H - m.b + m.t) / 2}) rotate(90)`).attr('text-anchor', 'middle').text(o.yr);
    const bars = series.filter((s) => s.type === 'bar'); const bw = x.bandwidth() / Math.max(1, bars.length);
    series.forEach((s, i) => {
      const A = (s.axis || 'l') === 'r' ? R : L; const c = s.color || col(i); const cx = (r) => x(r[o.x]) + x.bandwidth() / 2;
      const ok = rows.filter((r) => !G.nn(r[s.key]));
      if (s.type === 'bar') svg.append('g').selectAll('rect').data(ok).join('rect').attr('class', 'bar').attr('rx', Math.min(4, bw / 3))
        .attr('x', (r) => x(r[o.x]) + bars.indexOf(s) * bw).attr('width', Math.max(1, bw - 1)).attr('y', (r) => A.y(r[s.key])).attr('height', (r) => H - m.b - A.y(r[s.key]))
        .style('fill', c).style('opacity', (r) => (o.partial && o.partial(r) ? 0.45 : 0.9));
      else {
        if (s.type === 'area') svg.append('path').datum(ok).attr('class', 'area').attr('d', d3.area().x(cx).y0(H - m.b).y1((r) => A.y(r[s.key]))).style('fill', c).style('fill-opacity', 0.16);
        svg.append('path').datum(ok).attr('class', 'line').attr('d', d3.line().x(cx).y((r) => A.y(r[s.key]))).style('fill', 'none').style('stroke', c).style('stroke-width', 2.4);
        svg.append('g').selectAll('circle').data(ok).join('circle').attr('cx', cx).attr('cy', (r) => A.y(r[s.key])).attr('r', rows.length > 40 ? 0 : 3).style('fill', c);
      }
    });
    if (o.prevKey && prev.length && L) {
      const pts = rows.map((r, i) => ({r, p: prev[i]})).filter((d) => d.p && !G.nn(d.p[o.prevKey]));
      svg.append('path').datum(pts).attr('class', 'line').attr('d', d3.line().x((d) => x(d.r[o.x]) + x.bandwidth() / 2).y((d) => L.y(d.p[o.prevKey])))
        .style('fill', 'none').style('stroke', 'var(--cds-chart-muted)').style('stroke-width', 2).style('stroke-dasharray', '5 4');
    }
    const t = tipper(el, W); const guide = svg.append('line').attr('class', 'guide').attr('y1', m.t).attr('y2', H - m.b).style('display', 'none');
    svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (r) => x(r[o.x]) - (x.step() * x.paddingInner()) / 2).attr('width', x.step()).attr('y', m.t).attr('height', H - m.b - m.t).style('fill', 'transparent')
      .on('pointerenter pointermove', (ev, r) => {
        guide.style('display', null).attr('x1', x(r[o.x]) + x.bandwidth() / 2).attr('x2', x(r[o.x]) + x.bandwidth() / 2);
        t.show(ev, (tp) => { tp.append('b').text((o.xtip || o.xfmt || ((d) => d))(r[o.x], r) + (o.partial && o.partial(r) ? ' (partial)' : ''));
          series.forEach((s, i) => t.row(tp, s.label, s.fmt(r[s.key]), s.color || col(i)));
          if (o.prevKey) { const p = prev[rows.indexOf(r)]; t.row(tp, (o.prevLabel || 'Previous period') + (p ? ' (' + (o.xfmt || ((d) => d))(p[o.x] || p.period) + ')' : ''), p ? o.prevFmt(p[o.prevKey]) : 'n/a', 'var(--cds-chart-muted)'); }
          (o.extra || []).forEach((e) => t.row(tp, e.label, e.fmt(r[e.key]))); });
      }).on('pointerleave', () => { t.hide(); guide.style('display', 'none'); });
  };

  // horizontal bars with labels above each bar
  const hbar = (el, rows, o) => {
    el.replaceChildren(); if (o.legend) legend(el, o.legend);
    const val = (r) => (r.value === null ? 'n/a' : o.fmt(r.value)), full = (r) => val(r) + (r.sub ? '  ·  ' + r.sub : '');
    const W = W0(el), below = d3.max(rows, (r) => tw(full(r))) > W * 0.4 && rows.some((r) => r.sub), rh = below ? 52 : 36, H = rows.length * rh + (o.ref ? 22 : 6);
    const room = d3.max(rows, (r) => tw(below ? val(r) : full(r))) + 12; const mx = d3.max(rows, (r) => r.value ?? 0) || 1;
    const x = d3.scaleLinear().domain([0, Math.max(mx, o.ref || 0)]).range([0, Math.max(60, W - room)]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria);
    const t = tipper(el, W);
    const g = svg.selectAll('g.r').data(rows).join('g').attr('class', 'r').attr('transform', (_, i) => `translate(0,${i * rh})`);
    g.append('text').attr('class', 'plabel').attr('x', 0).attr('y', 11).text((r) => r.label);
    g.append('rect').attr('class', 'hb').attr('x', 0).attr('y', 16).attr('height', 12).attr('rx', 6).attr('width', (r) => Math.max(2, x(r.value ?? 0))).style('fill', (r, i) => r.color || o.color || col(0)).style('opacity', (r) => (r.value === null ? 0.25 : 0.9));
    g.append('text').attr('class', 'vlabel').attr('x', (r) => x(r.value ?? 0) + 6).attr('y', 26).text((r) => (below ? val(r) : full(r)));
    if (below) g.append('text').attr('class', 'atitle').attr('x', 0).attr('y', 42).text((r) => r.sub || '');
    g.append('rect').attr('width', W).attr('height', rh).style('fill', 'transparent').on('pointerenter pointermove', (ev, r) => t.show(ev, (tp) => { tp.append('b').text(r.label); (r.tip || [[o.name || 'Value', o.fmt(r.value)]]).forEach(([a, b]) => t.row(tp, a, b)); })).on('pointerleave', t.hide);
    if (o.ref) { svg.append('line').attr('class', 'ref').attr('x1', x(o.ref)).attr('x2', x(o.ref)).attr('y1', 12).attr('y2', H - 16); svg.append('text').attr('class', 'atitle').attr('x', Math.min(x(o.ref) + 4, W - 140)).attr('y', H - 3).text(o.refLabel); }
  };

  // vertical grouped or stacked bars
  const gbar = (el, rows, o) => {
    el.replaceChildren(); legend(el, o.series.map((s, i) => ({label: s.label, color: s.color || col(i)})));
    const W = W0(el), names = rows.map((r) => (o.xfmt || ((d) => d))(r[o.cat])), long = d3.max(names, tw) || 0;
    const rot = long + 8 > (W - 72) / Math.max(1, rows.length); // too wide to sit side by side
    const m = {l: rot ? Math.max(62, Math.ceil(tw(names[0]) * 0.82 - (W - 72) / rows.length / 2) + 12) : 62, r: 10, t: 10, b: rot ? Math.ceil(long * 0.58) + 24 : 34}, H = H0(el, (o.h || 270) + (rot ? Math.max(0, m.b - 70) : 0));
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria);
    const x = d3.scaleBand().domain(rows.map((r) => r[o.cat])).range([m.l, W - m.r]).padding(0.22);
    const mx = o.stacked ? d3.max(rows, (r) => d3.sum(o.series, (s) => r[s.key] || 0)) : d3.max(rows, (r) => d3.max(o.series, (s) => r[s.key] || 0));
    const y = d3.scaleLinear().domain([0, mx || 1]).nice(4).range([H - m.b, m.t]);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(o.tick || G.f.short)).call(axisStyle);
    const xa = svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickFormat(o.xfmt || ((d) => d))).call(axisStyle);
    if (rot) xa.selectAll('text').attr('transform', 'rotate(-35)').attr('text-anchor', 'end').attr('dx', '-0.4em').attr('dy', '0.5em');
    if (o.yl) svg.append('text').attr('class', 'atitle').attr('transform', `translate(12,${(H - m.b + m.t) / 2}) rotate(-90)`).attr('text-anchor', 'middle').text(o.yl);
    const n = o.series.length, bw = o.stacked ? x.bandwidth() : x.bandwidth() / n;
    rows.forEach((r) => { let acc = 0; o.series.forEach((s, i) => { const v = r[s.key] || 0;
      const y0 = o.stacked ? y(acc + v) : y(v), hh = o.stacked ? y(acc) - y(acc + v) : H - m.b - y(v);
      svg.append('rect').attr('class', 'bar').attr('x', x(r[o.cat]) + (o.stacked ? 0 : i * bw)).attr('width', Math.max(1, bw - (o.stacked ? 0 : 1))).attr('y', y0).attr('height', Math.max(0, hh)).attr('rx', o.stacked ? 0 : 3).style('fill', s.color || col(i)).style('opacity', 0.9);
      acc += v; }); });
    const t = tipper(el, W);
    svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (r) => x(r[o.cat])).attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.b - m.t).style('fill', 'transparent')
      .on('pointerenter pointermove', (ev, r) => t.show(ev, (tp) => { tp.append('b').text((o.xfmt || ((d) => d))(r[o.cat])); o.series.forEach((s, i) => t.row(tp, s.label, s.fmt(r[s.key]), s.color || col(i))); (o.extra || []).forEach((e) => t.row(tp, e.label, e.fmt(r[e.key]))); }))
      .on('pointerleave', t.hide);
  };

  const donut = (el, rows, o) => {
    el.replaceChildren();
    const W = W0(el), H = Math.min(260, Math.max(200, W * 0.5)), R = Math.min(H / 2 - 8, W / 4);
    const tot = d3.sum(rows, (r) => r.value);
    const wrap = d3.select(el).append('div').attr('class', 'donut');
    const svg = wrap.append('svg').attr('width', R * 2 + 16).attr('height', H).attr('role', 'img').attr('aria-label', o.aria);
    const g = svg.append('g').attr('transform', `translate(${R + 8},${H / 2})`);
    const arcs = d3.pie().sort(null).value((r) => r.value)(rows);
    const t = tipper(el, W);
    g.selectAll('path').data(arcs).join('path').attr('class', 'arc').attr('d', d3.arc().innerRadius(R * 0.62).outerRadius(R).padAngle(0.012).cornerRadius(3)).style('fill', (d, i) => d.data.color || col(i))
      .on('pointerenter pointermove', (ev, d) => t.show(ev, (tp) => { tp.append('b').text(d.data.label); t.row(tp, o.name || 'Value', o.fmt(d.data.value)); t.row(tp, 'Share', G.f.pct(G.div(d.data.value, tot))); })).on('pointerleave', t.hide);
    g.append('text').attr('class', 'dnum').attr('text-anchor', 'middle').attr('y', 2).text(o.fmtTotal ? o.fmtTotal(tot) : o.fmt(tot));
    g.append('text').attr('class', 'atitle').attr('text-anchor', 'middle').attr('y', 20).text(o.totalLabel || 'Total');
    const ul = wrap.append('ul').attr('class', 'dlist');
    rows.forEach((r, i) => { const li = ul.append('li'); li.append('i').style('background', r.color || col(i)); li.append('span').text(r.label); li.append('b').text(G.f.pct(G.div(r.value, tot))); li.append('em').text(o.fmt(r.value)); });
  };

  const funnel = (el, st, o) => {
    el.replaceChildren();
    const W = W0(el), rh = 54, H = st.length * rh + 6; const top = d3.max(st, (s) => s.value) || 1;
    const x = d3.scaleSqrt().domain([0, top]).range([0, W - 8]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria);
    st.forEach((s, i) => { const w = Math.max(6, x(s.value || 0)), y = i * rh;
      svg.append('rect').attr('class', 'hb').attr('x', (W - w) / 2).attr('y', y + 20).attr('width', w).attr('height', 26).attr('rx', 13).style('fill', s.na ? 'var(--cds-chart-muted)' : col(i)).style('opacity', 0.9);
      svg.append('text').attr('class', 'plabel').attr('x', W / 2).attr('y', y + 14).attr('text-anchor', 'middle')
        .text(s.label + ' · ' + (s.na ? 'not reported' : (s.fmt || G.f.int)(s.value)) + (i && !s.na && st[i - 1].value ? ' · ' + G.f.pct2(G.div(s.value, st[i - 1].value)) + ' of previous' : '')); });
  };

  const heat = (el, rows, o) => {
    el.replaceChildren();
    const ys = [...new Set(rows.map((r) => r[o.y]))].sort(); const W = W0(el), ml = 56, mt = 18, ch = 24, cw = (W - ml) / 24, H = mt + ys.length * ch + 6;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria);
    const mx = d3.max(rows, (r) => r[o.v]) || 1;
    svg.append('g').selectAll('text').data(d3.range(0, 24, cw < 20 ? 3 : 1)).join('text').attr('x', (h) => ml + h * cw + cw / 2).attr('y', 12).attr('text-anchor', 'middle').text((h) => String(h).padStart(2, '0'));
    svg.append('g').selectAll('text').data(ys).join('text').attr('x', 0).attr('y', (_, i) => mt + i * ch + ch / 2 + 4).text(o.yfmt || ((d) => d));
    const t = tipper(el, W);
    svg.append('g').selectAll('rect').data(rows).join('rect').attr('class', 'cell').attr('rx', 4).attr('x', (r) => ml + r[o.x] * cw + 1).attr('y', (r) => mt + ys.indexOf(r[o.y]) * ch + 1).attr('width', Math.max(1, cw - 2)).attr('height', ch - 2)
      .style('fill', o.color || col(0)).style('fill-opacity', (r) => (G.nn(r[o.v]) ? 0 : 0.08 + (0.7 * r[o.v]) / mx))
      .on('pointerenter pointermove', (ev, r) => t.show(ev, (tp) => { tp.append('b').text((o.yfmt || ((d) => d))(r[o.y]) + ' · ' + G.f.hr(r[o.x])); (o.tip || []).forEach(([k, lab, f]) => t.row(tp, lab, f(r[k]))); })).on('pointerleave', t.hide);
    if (cw >= 34) svg.append('g').selectAll('text').data(rows.filter((r) => !G.nn(r[o.v]))).join('text').attr('x', (r) => ml + r[o.x] * cw + cw / 2).attr('y', (r) => mt + ys.indexOf(r[o.y]) * ch + ch / 2 + 4)
      .attr('text-anchor', 'middle').style('fill', 'var(--color-fg)').text((r) => G.f.short(r[o.v]));
  };

  const scatter = (el, rows, o) => {
    el.replaceChildren(); if (o.legend) legend(el, o.legend);
    const W = W0(el), H = H0(el, o.h || 380), m = {l: 66, r: 44, t: 10, b: 40};
    const x = d3.scaleLinear().domain([0, (d3.max(rows, (r) => r[o.x]) || 1) * 1.1]).nice().range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, (d3.max(rows, (r) => r[o.y]) || 1) * 1.08]).nice().range([H - m.b, m.t]);
    const rr = d3.scaleSqrt().domain([0, d3.max(rows, (r) => r[o.r]) || 1]).range([3, 20]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria);
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(W / 90))).tickFormat(o.xtick)).call(axisStyle);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(o.ytick)).call(axisStyle);
    svg.append('text').attr('class', 'atitle').attr('x', (m.l + W - m.r) / 2).attr('y', H - 4).attr('text-anchor', 'middle').text(o.xl);
    svg.append('text').attr('class', 'atitle').attr('transform', `translate(12,${(H - m.b + m.t) / 2}) rotate(-90)`).attr('text-anchor', 'middle').text(o.yl);
    if (o.refX) svg.append('line').attr('class', 'ref').attr('x1', x(o.refX)).attr('x2', x(o.refX)).attr('y1', m.t).attr('y2', H - m.b);
    if (o.refY) svg.append('line').attr('class', 'ref').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(o.refY)).attr('y2', y(o.refY));
    const t = tipper(el, W);
    svg.append('g').selectAll('circle').data([...rows].sort((a, b) => b[o.r] - a[o.r])).join('circle').attr('class', 'dot').attr('cx', (r) => x(r[o.x])).attr('cy', (r) => y(r[o.y])).attr('r', (r) => rr(r[o.r]))
      .style('fill', o.color).style('fill-opacity', 0.5).style('stroke', o.color)
      .on('pointerenter pointermove', (ev, r) => t.show(ev, (tp) => { tp.append('b').text(o.label(r)); o.tip.forEach(([k, lab, f]) => t.row(tp, lab, typeof k === 'function' ? k(r) : f(r[k]))); })).on('pointerleave', t.hide);
    if (o.annotate) svg.append('g').selectAll('text').data(o.annotate(rows)).join('text').attr('class', 'plabel').attr('x', (r) => x(r[o.x]) + rr(r[o.r]) + 3).attr('y', (r) => y(r[o.y]) + 4).text(o.label);
  };

  // India state tile map (no borders drawn: one tile per state / UT)
  const TILES = {'Jammu and Kashmir': ['JK', 2, 0], Ladakh: ['LA', 3, 0], Punjab: ['PB', 1, 1], 'Punjab region': ['PB', 1, 1], 'Himachal Pradesh': ['HP', 2, 1], Uttarakhand: ['UK', 3, 1], Sikkim: ['SK', 6, 1], 'Arunachal Pradesh': ['AR', 8, 1],
    Chandigarh: ['CH', 1, 2], Haryana: ['HR', 2, 2], Delhi: ['DL', 3, 2], 'Uttar Pradesh': ['UP', 4, 2], Bihar: ['BR', 5, 2], Assam: ['AS', 7, 2], Nagaland: ['NL', 8, 2],
    Rajasthan: ['RJ', 1, 3], 'Madhya Pradesh': ['MP', 3, 3], Jharkhand: ['JH', 4, 3], 'West Bengal': ['WB', 5, 3], Meghalaya: ['ML', 7, 3], Manipur: ['MN', 8, 3],
    Gujarat: ['GJ', 0, 4], 'Dadra and Nagar Haveli': ['DN', 1, 4], 'Daman and Diu': ['DN', 1, 4], 'Dadra and Nagar Haveli and Daman and Diu': ['DN', 1, 4], Maharashtra: ['MH', 2, 4], Chhattisgarh: ['CT', 3, 4], Odisha: ['OD', 4, 4], Tripura: ['TR', 7, 4], Mizoram: ['MZ', 8, 4],
    Goa: ['GA', 1, 5], Karnataka: ['KA', 2, 5], Telangana: ['TG', 3, 5], 'Andhra Pradesh': ['AP', 4, 5],
    Lakshadweep: ['LD', 0, 6], Kerala: ['KL', 2, 6], 'Tamil Nadu': ['TN', 3, 6], Puducherry: ['PY', 4, 6], 'Andaman and Nicobar Islands': ['AN', 6, 6]};
  const tiles = (el, rows, o) => {
    el.replaceChildren();
    const W = W0(el), cs = Math.min(64, (W - 8) / 9.2), H = cs * 7 + 8;
    const by = new Map(); const miss = [];
    for (const r of rows) { const t = TILES[r.region]; if (!t) { miss.push(r); continue; } const k = t[0]; const e = by.get(k) || {code: k, c: t[1], r: t[2], names: [], value: 0, rows: []}; e.names.push(r.region); e.value += r.value || 0; e.rows.push(r); by.set(k, e); }
    const cells = [...by.values()]; const mx = d3.max(cells, (c) => c.value) || 1;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria);
    const t = tipper(el, W);
    const g = svg.selectAll('g').data(cells).join('g').attr('transform', (c) => `translate(${4 + c.c * cs},${4 + c.r * cs})`);
    g.append('rect').attr('class', 'cell').attr('width', cs - 4).attr('height', cs - 4).attr('rx', 8).style('fill', col(0)).style('fill-opacity', (c) => 0.1 + (0.68 * c.value) / mx).style('stroke', 'var(--color-border-line)');
    g.append('text').attr('x', (cs - 4) / 2).attr('y', (cs - 4) / 2 - 2).attr('text-anchor', 'middle').attr('class', 'tcode').style('fill', 'var(--color-fg)').text((c) => c.code);
    if (cs >= 44) g.append('text').attr('x', (cs - 4) / 2).attr('y', (cs - 4) / 2 + 12).attr('text-anchor', 'middle').style('fill', 'var(--color-fg)').text((c) => o.short(c.value));
    g.on('pointerenter pointermove', (ev, c) => t.show(ev, (tp) => { tp.append('b').text(c.names.join(' / ')); (o.tip || []).forEach(([k, lab, f]) => t.row(tp, lab, f(d3.sum(c.rows, (r) => r[k] || 0)))); })).on('pointerleave', t.hide);
    if (miss.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Not on the map: ' + miss.map((r) => r.region + ' (' + o.fmt(r.value) + ')').join(', ') + '.'; el.append(p); }
  };

  // creative leaderboard (thumbnails can't load here: Facebook-hosted images are blocked in this page)
  const leader = (el, rows, o) => {
    el.replaceChildren();
    const list = document.createElement('ol'); list.className = 'leader';
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      const th = document.createElement('div'); th.className = 'thumb'; th.title = 'Thumbnail not available: Facebook-hosted images can’t load in this page';
      const fm = document.createElement('span'); fm.textContent = (r.format === 'VIDEO' ? '▶ ' : '') + (r.format || 'AD').toLowerCase(); th.append(fm);
      const rk = document.createElement('em'); rk.textContent = '#' + (i + 1); th.append(rk);
      const body = document.createElement('div'); body.className = 'lb';
      const h = document.createElement('b'); h.textContent = r.promo_id || r.name; const s = document.createElement('span'); s.className = 'muted'; s.textContent = r.campaign_short + ' · ' + r.adset;
      const big = document.createElement('div'); big.className = 'lbig'; big.textContent = o.main[1](r[o.main[0]]); const lab = document.createElement('span'); lab.className = 'muted'; lab.textContent = ' ' + o.mainLabel; big.append(lab);
      const sub = document.createElement('div'); sub.className = 'lsub'; sub.textContent = o.subs.map(([k, l, f]) => l + ' ' + f(r[k])).join(' · ');
      body.append(h, s, big, sub); li.append(th, body); list.append(li);
    });
    el.append(list);
  };

  // sortable table body
  window.TS = window.TS || {};
  const table = (tb, rows, cols, id, keyFn) => {
    const data = sorted(rows, id, cols);
    tb.replaceChildren(...data.map((r) => {
      const tr = document.createElement('tr'); if (keyFn) tr.dataset.key = keyFn(r);
      for (const [k, kind] of cols) { const td = document.createElement('td'); const x = r[k];
        if (kind === 'l') { td.className = 'l'; td.textContent = x ?? ''; } else if (kind === 'label') { td.className = 'l'; const sp = document.createElement('span'); sp.className = 'pill pill-' + String(x).split(' ')[0]; sp.textContent = x; td.append(sp); }
        else { const t = G.f[kind](x === '' || x === undefined ? null : x); td.textContent = t; if (t === 'n/a') td.classList.add('na'); }
        tr.append(td); }
      return tr; }));
  };
  const sorted = (rows, id, cols) => { const s = window.TS[id] || {k: cols.find((c) => c[2] === 'sortdef')?.[0], d: -1}; const v = (r) => r[s.k];
    return s.k ? [...rows].sort((a, b) => { const x = v(a), y = v(b); if (G.nn(x) || x === '') return 1; if (G.nn(y) || y === '') return -1; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * s.d; }) : rows; };
  const msgRow = (tb, n, text) => { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = n; td.className = 'l na'; td.textContent = text; tr.append(td); tb.replaceChildren(tr); };
  return {state, na, legend, ts, hbar, gbar, donut, funnel, heat, scatter, tiles, leader, table, sorted, msgRow, col, reduce};
})();
