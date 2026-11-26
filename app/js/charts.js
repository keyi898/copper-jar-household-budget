// Copper Jar charts: small hand-drawn SVG helpers. No chart library —
// a donut for spending by category and grouped bars for the last six
// months of income, spending and saving.

function polar(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arcPath(cx, cy, rOuter, rInner, startDeg, endDeg) {
  const [x1, y1] = polar(cx, cy, rOuter, startDeg);
  const [x2, y2] = polar(cx, cy, rOuter, endDeg);
  const [x3, y3] = polar(cx, cy, rInner, endDeg);
  const [x4, y4] = polar(cx, cy, rInner, startDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

// slices: [{ label, value, color }]. Returns an SVG string with the total
// in the middle. Slices under 1% are folded into the ring without a label
// of their own; the legend beside the chart carries every figure.
export function donutSvg(slices, centreLabel, centreValue) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  if (total <= 0) {
    return `<svg viewBox="0 0 ${size} ${size}" class="chart-box" role="img" aria-label="No spending this month"><circle cx="${cx}" cy="${cy}" r="86" fill="none" stroke="#efe6d2" stroke-width="34"/><text x="${cx}" y="${cy}" text-anchor="middle" font-size="15" fill="#5d4f42">No spending yet</text></svg>`;
  }
  let angle = 0;
  const paths = slices
    .filter((s) => s.value > 0)
    .map((s) => {
      const sweep = (s.value / total) * 360;
      const d = arcPath(cx, cy, 103, 69, angle + 0.6, Math.max(angle + 0.7, angle + sweep - 0.6));
      angle += sweep;
      return `<path d="${d}" fill="${s.color}"><title>${s.label}: ${s.value}</title></path>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${size} ${size}" class="chart-box" role="img" aria-label="Spending by category donut chart">${paths}<text x="${cx}" y="${cy - 6}" text-anchor="middle" font-size="13" fill="#5d4f42">${centreLabel}</text><text x="${cx}" y="${cy + 18}" text-anchor="middle" font-size="21" font-weight="700" fill="#123730">${centreValue}</text></svg>`;
}

// rows: [{ key, income, spending, saved }]. Three slim bars per month.
export function monthlyBarsSvg(rows, formatMoney) {
  const width = 640;
  const height = 240;
  const padL = 8;
  const padB = 28;
  const padT = 12;
  const max = Math.max(1, ...rows.map((r) => Math.max(r.income, r.spending + r.saved)));
  const slot = (width - padL * 2) / rows.length;
  const barW = Math.min(18, slot / 4);
  const usable = height - padB - padT;
  const base = height - padB;
  const y = (v) => base - (v / max) * usable;
  const parts = [];
  parts.push(`<line x1="${padL}" y1="${base}" x2="${width - padL}" y2="${base}" stroke="#cdbfa3" stroke-width="1"/>`);
  rows.forEach((r, i) => {
    const cx = padL + slot * i + slot / 2;
    const bars = [
      { v: r.income, color: '#2e7d5b', dx: -barW - 2 },
      { v: r.spending, color: '#b5651d', dx: 0 },
      { v: r.saved, color: '#1a4a42', dx: barW + 2 },
    ];
    for (const b of bars) {
      const h = Math.max(0, base - y(b.v));
      parts.push(`<rect x="${(cx + b.dx - barW / 2).toFixed(1)}" y="${y(b.v).toFixed(1)}" width="${barW}" height="${h.toFixed(1)}" rx="3" fill="${b.color}"><title>${formatMoney(b.v)}</title></rect>`);
    }
    const label = new Date(r.key + '-02T00:00:00').toLocaleDateString('en-US', { month: 'short' });
    parts.push(`<text x="${cx.toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="12" fill="#5d4f42">${label}</text>`);
  });
  return `<svg viewBox="0 0 ${width} ${height}" class="chart-box" role="img" aria-label="Income, spending and saving by month">${parts.join('')}</svg>`;
}
