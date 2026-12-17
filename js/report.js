/* =========================================================
   Report page: flock details, statistics, uniformity, full table
   ========================================================= */

requireAuth();
renderShell('report', 'Report');

const $ = id => document.getElementById(id);
const flock = Store.get('flock');
const weights = Store.get('weights', []);
let pct = 10;

$('icPrint').innerHTML = ICONS.print;
$('icCsv').innerHTML = ICONS.download;
$('printDate').textContent = 'Generated ' + fmtDateTime(new Date().toISOString());

if (!flock || !weights.length) {
  $('report').classList.add('hidden');
  $('empty').classList.remove('hidden');
  $('csvBtn').disabled = $('printBtn').disabled = true;
} else {
  render();
}

function render() {
  const values = weights.map(r => r.w);
  const s = calcStats(values);
  const std = +flock.stdWeight;
  const diff = s.avg - std;
  const diffPct = std ? (diff / std) * 100 : 0;
  const sign = v => (v > 0 ? '+' : '');
  const first = weights[0].t, last = weights[weights.length - 1].t;
  const autoCount = weights.filter(r => r.mode === 'Auto').length;

  /* Flock details */
  const details = [
    ['Farm name', flock.farm],
    ['Breed', flock.breed],
    ['Age', flock.age + ' weeks'],
    ['Birds housed', (+flock.housed).toLocaleString()],
    ['Standard body weight', fmtW(std)],
    ['Birds to weigh', flock.target],
    ['Birds weighed', `${s.n} (${((s.n / flock.housed) * 100).toFixed(1)}% of flock)`],
    ['Weighing time', `${fmtDateTime(flock.datetime)}`],
    ['First / last bird', `${fmtTime(first)} – ${fmtTime(last)}`],
    ['Auto / manual adds', `${autoCount} / ${s.n - autoCount}`],
    ['Scale', (Store.get('bt') || {}).name || 'Simulated scale'],
    ['Operator', (Store.get('session') || {}).user || '–']
  ];
  $('details').innerHTML = details.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');

  /* Statistics tiles */
  $('tiles').innerHTML = `
    <div class="tile hl"><div class="t-label">Average weight</div><div class="t-value">${fmtW(s.avg, true, 1)}</div><div class="t-sub">${s.n} birds</div></div>
    <div class="tile"><div class="t-label">Standard</div><div class="t-value">${fmtW(std)}</div><div class="t-sub">Breed target</div></div>
    <div class="tile"><div class="t-label">Avg vs standard</div><div class="t-value ${diff >= 0 ? 'pos' : 'neg'}">${sign(diff)}${fmtW(diff, true, 1)}</div><div class="t-sub ${diff >= 0 ? 'pos' : 'neg'}">${sign(diffPct)}${diffPct.toFixed(1)}%</div></div>
    <div class="tile"><div class="t-label">Minimum</div><div class="t-value">${fmtW(s.min)}</div></div>
    <div class="tile"><div class="t-label">Maximum</div><div class="t-value">${fmtW(s.max)}</div></div>
    <div class="tile"><div class="t-label">Range</div><div class="t-value">${fmtW(s.max - s.min)}</div></div>
    <div class="tile"><div class="t-label">Std. deviation</div><div class="t-value">${fmtW(s.sd, true, 1)}</div></div>
    <div class="tile"><div class="t-label">CV%</div><div class="t-value">${s.cv.toFixed(1)}%</div><div class="t-sub">${s.cv <= 8 ? 'Good (≤ 8%)' : s.cv <= 10 ? 'Fair (8–10%)' : 'Poor (> 10%)'}</div></div>`;

  /* Uniformity: vs average and vs standard */
  const uAvg = uniformity(values, s.avg, pct);
  const uStd = uniformity(values, std, pct);
  $('pctLabel').textContent = pct;
  const uniCard = (cls, title, ref, u) => `
    <div class="uni-card ${cls}">
      <div class="u-head"><b>${title}</b><span class="small muted">Ref: ${fmtW(ref, true, 1)}</span></div>
      <div class="u-pct">${u.pct.toFixed(1)}%</div>
      <div class="u-range">${u.inCount} of ${values.length} birds between ${fmtW(u.lo, true, 1)} and ${fmtW(u.hi, true, 1)}</div>
      <div class="progress"><div style="width:${u.pct}%"></div></div>
      <div class="u-split"><span>Below: <b>${u.below}</b></span><span>Within: <b>${u.inCount}</b></span><span>Above: <b>${u.above}</b></span></div>
    </div>`;
  $('uni').innerHTML =
    uniCard('avg', `Within ±${pct}% of average`, s.avg, uAvg) +
    uniCard('std', `Within ±${pct}% of standard`, std, uStd);

  /* Full table */
  const flag = (v, u) => v < u.lo ? '<span class="badge out">Below</span>' : v > u.hi ? '<span class="badge out">Above</span>' : '<span class="badge in">Within</span>';
  const dev = (v, ref) => { const d = ((v - ref) / ref) * 100; return `<span class="${d >= 0 ? 'pos' : 'neg'}">${sign(d)}${d.toFixed(1)}%</span>`; };
  $('tableNote').textContent = `In/out flags use ±${pct}%`;
  $('table').innerHTML =
    `<div class="gt-row gt-head">
      <div>#</div><div class="num">Weight (${unitLabel()})</div><div>Time</div><div class="center">Mode</div>
      <div class="num">vs Avg</div><div class="center">±${pct}% Avg</div>
      <div class="num">vs Std</div><div class="center">±${pct}% Std</div>
    </div>` +
    weights.map((r, i) => `
      <div class="gt-row">
        <div class="strong">${i + 1}</div>
        <div class="num strong">${fmtW(r.w, false)}</div>
        <div>${fmtTime(r.t)}</div>
        <div class="center"><span class="badge ${r.mode === 'Auto' ? 'auto' : 'manual'}">${r.mode}</span></div>
        <div class="num">${dev(r.w, s.avg)}</div>
        <div class="center">${flag(r.w, uAvg)}</div>
        <div class="num">${dev(r.w, std)}</div>
        <div class="center">${flag(r.w, uStd)}</div>
      </div>`).join('') +
    `<div class="gt-row gt-foot">
      <div class="strong">Avg</div><div class="num strong">${fmtW(s.avg, false, 1)}</div><div></div><div></div>
      <div></div><div class="center strong">${uAvg.pct.toFixed(1)}%</div><div class="num strong">${sign(diffPct)}${diffPct.toFixed(1)}%</div><div class="center strong">${uStd.pct.toFixed(1)}%</div>
    </div>`;
}

/* ---------- ± % selector ---------- */
$('pctSeg').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  pct = +b.dataset.p;
  $('pctSeg').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
  render();
});

/* ---------- Print & CSV ---------- */
$('printBtn').addEventListener('click', () => window.print());

$('csvBtn').addEventListener('click', () => {
  const values = weights.map(r => r.w);
  const s = calcStats(values);
  const std = +flock.stdWeight;
  const uAvg = uniformity(values, s.avg, pct), uStd = uniformity(values, std, pct);
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [
    ['Farm', flock.farm], ['Breed', flock.breed], ['Age (weeks)', flock.age],
    ['Birds housed', flock.housed], ['Standard weight (g)', std], ['Weighing time', fmtDateTime(flock.datetime)],
    ['Birds weighed', s.n], ['Average (g)', s.avg.toFixed(1)], ['Min (g)', s.min], ['Max (g)', s.max],
    ['Std dev (g)', s.sd.toFixed(1)], ['CV%', s.cv.toFixed(1)],
    [`Uniformity ±${pct}% of average`, uAvg.pct.toFixed(1) + '%'],
    [`Uniformity ±${pct}% of standard`, uStd.pct.toFixed(1) + '%'],
    [],
    ['#', 'Weight (g)', 'Time', 'Mode', 'vs Avg %', 'vs Std %'],
    ...weights.map((r, i) => [i + 1, r.w, fmtTime(r.t), r.mode, (((r.w - s.avg) / s.avg) * 100).toFixed(1), (((r.w - std) / std) * 100).toFixed(1)])
  ];
  const csv = lines.map(l => l.map(q).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }));
  a.download = `weighing_${flock.farm.replace(/[^\w-]+/g, '_')}_${new Date(flock.datetime).toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
