/* =========================================================
   Weighing page logic
   - live reading from the (simulated) Bluetooth scale
   - manual Add + automatic add after N seconds of stable weight
   - one record per bird: the scale must return to ~0 before the next add
   ========================================================= */

requireAuth();
renderShell('weighing', 'Weighing');

const flock = Store.get('flock');
if (!flock) { location.replace('flock.html'); throw new Error('no flock'); }

const settings = getSettings();
const target = +flock.target;
const RING_LEN = 2 * Math.PI * 26;

let weights = Store.get('weights', []);
let current = 0;
let stable = false;
let armed = true;          // true = ready to record the next bird
let stableSince = null;    // time the current stable bird reading started

const $ = id => document.getElementById(id);

/* ---------- Static bits ---------- */
$('flockStrip').innerHTML = `<div class="fs-items">
  <div class="fs-item fs-farm"><span>Farm</span><b title="${esc(flock.farm)}">${esc(flock.farm)}</b></div>
  <div class="fs-item"><span>Breed</span><b title="${esc(flock.breed)}">${esc(flock.breed)}</b></div>
  <div class="fs-item"><span>Age</span><b>${esc(flock.age)} wk</b></div>
  <div class="fs-item"><span>Housed</span><b>${(+flock.housed).toLocaleString()}</b></div>
  <div class="fs-item"><span>Std. weight</span><b>${fmtW(+flock.stdWeight)}</b></div>
  <div class="fs-item"><span>Started</span><b>${fmtDateTime(flock.datetime)}</b></div></div>
  <a href="flock.html?edit=1" class="btn secondary sm fs-edit">Edit details</a>`;

const bt = Store.get('bt');
$('lcdDevice').textContent = bt ? bt.name : 'Simulated scale';
$('lcdUnit').textContent = $('lcdUnitSmall').textContent = unitLabel();
$('progTarget').textContent = target;
$('addIc').innerHTML = ICONS.plus;
$('autoHint').innerHTML = `Auto-add after <b>${settings.autoSec} s</b> of stable weight<span class="hide-mobile"> · Press <b>Space</b> to add</span>`;
$('ringFg').style.strokeDasharray = RING_LEN;

/* ---------- Scale ---------- */
const scale = new ScaleSim({ tol: settings.tol, onReading });
scale.start();

function onReading(grams, isStable) {
  current = grams;
  stable = isStable;

  // Pan emptied → ready for the next bird
  if (grams < MIN_BIRD_WEIGHT) armed = true;

  const hasBird = grams >= MIN_BIRD_WEIGHT;
  const ready = armed && hasBird;

  // Auto-add timer
  let remaining = null;
  if (ready && isStable) {
    if (stableSince === null) stableSince = Date.now();
    const elapsed = (Date.now() - stableSince) / 1000;
    remaining = Math.max(0, settings.autoSec - elapsed);
    if (elapsed >= settings.autoSec) { addWeight('Auto'); return; }
  } else {
    stableSince = null;
  }

  renderReading(hasBird, ready, remaining);
}

function renderReading(hasBird, ready, remaining) {
  const lcd = $('lcd');
  $('lcdValue').textContent = fmtW(current, false);
  lcd.classList.toggle('empty', !hasBird);
  lcd.classList.toggle('unstable', hasBird && !stable);
  $('flagStable').classList.toggle('on', stable);
  $('flagMotion').classList.toggle('on', !stable);
  $('flagZero').classList.toggle('on', current === 0);

  $('addBtn').disabled = !ready;

  const st = $('status');
  st.className = 'weigh-status';
  const showRing = remaining !== null;
  $('ring').classList.toggle('hidden', !showRing);
  $('statusIc').classList.toggle('hidden', showRing);

  if (!hasBird) {
    setStatus(ICONS.chick, 'Place a chick on the scale', weights.length >= target ? 'Target reached – you can finish or keep weighing.' : 'Waiting for weight…');
  } else if (!armed) {
    st.classList.add('done');
    setStatus(ICONS.check, 'Recorded ✓ – remove the chick', 'Next chick can be weighed once the scale is empty.');
  } else if (!stable) {
    st.classList.add('unstable');
    setStatus(ICONS.wave, 'Weight is not stable', 'Wait for the chick to settle, or press Add.');
  } else {
    st.classList.add('stable');
    const secs = Math.ceil(remaining);
    $('ringNum').textContent = secs;
    $('ringFg').style.strokeDashoffset = RING_LEN * (remaining / settings.autoSec);
    $('statusTitle').textContent = 'Stable – ' + fmtW(current);
    $('statusSub').textContent = `Adding automatically in ${secs} s, or press Add now.`;
  }
}

function setStatus(icon, title, sub) {
  $('statusIc').innerHTML = icon;
  $('statusTitle').textContent = title;
  $('statusSub').textContent = sub;
}

/* ---------- Records ---------- */
function addWeight(mode) {
  if (!armed || current < MIN_BIRD_WEIGHT) return;
  weights.push({ w: current, t: new Date().toISOString(), mode });
  Store.set('weights', weights);
  armed = false;
  stableSince = null;
  renderTable(true);
  renderReading(true, false, null);
  toast(`Bird #${weights.length}: ${fmtW(current)} (${mode})`, 'success');
  if (weights.length === target) setTimeout(() => toast('Target of ' + target + ' birds reached 🎉', 'success'), 600);
}

function deleteWeight(i) {
  weights.splice(i, 1);
  Store.set('weights', weights);
  renderTable();
}

function renderTable(flashNewest = false) {
  const head = `<div class="gt-row gt-head"><div>#</div><div class="num">Weight (${unitLabel()})</div><div>Time</div><div class="center">Mode</div><div class="center"></div></div>`;
  if (!weights.length) {
    $('table').innerHTML = head + `<div class="gt-empty">${ICONS.table}<div>No weights yet.<br>Place a chick on the scale to begin.</div></div>`;
  } else {
    // newest first so the latest bird is always visible
    const rows = weights.map((r, i) => ({ r, i })).reverse().map(({ r, i }, k) => `
      <div class="gt-row ${flashNewest && k === 0 ? 'flash' : ''}">
        <div class="strong">${i + 1}</div>
        <div class="num strong">${fmtW(r.w, false)}</div>
        <div>${fmtTime(r.t)}</div>
        <div class="center"><span class="badge ${r.mode === 'Auto' ? 'auto' : 'manual'}">${r.mode}</span></div>
        <div class="center"><button class="icon-btn" data-del="${i}" title="Delete">${ICONS.trash}</button></div>
      </div>`).join('');
    $('table').innerHTML = head + rows;
    $('table').scrollTop = 0;
  }
  $('table').querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
    if (confirm('Delete bird #' + (+b.dataset.del + 1) + '?')) deleteWeight(+b.dataset.del);
  }));

  // progress + mini stats
  const s = calcStats(weights.map(r => r.w));
  $('progCount').textContent = s.n;
  const pct = Math.min(100, Math.round((s.n / target) * 100));
  $('progPct').textContent = pct + '%';
  $('progBar').style.width = pct + '%';
  $('msCount').textContent = s.n;
  $('msAvg').textContent = fmtW(s.avg, false, 1);
  $('msMin').textContent = fmtW(s.min, false);
  $('msMax').textContent = fmtW(s.max, false);
  $('finishBtn').classList.toggle('secondary', s.n < target);
}

/* ---------- Buttons ---------- */
$('addBtn').addEventListener('click', () => addWeight('Manual'));
document.addEventListener('keydown', e => {
  if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'BUTTON'].includes(document.activeElement.tagName)) {
    e.preventDefault();
    if (!$('addBtn').disabled) addWeight('Manual');
  }
});
$('clearBtn').addEventListener('click', () => {
  if (!weights.length || !confirm('Clear all ' + weights.length + ' recorded weights?')) return;
  weights = [];
  Store.set('weights', weights);
  renderTable();
});
$('placeBtn').addEventListener('click', () => {
  const placeNew = () => scale.place(randomBirdWeight(+flock.stdWeight));
  if (scale.hasBird) { scale.remove(); setTimeout(placeNew, 2500); } // take the old bird off first
  else placeNew();
});
$('removeBtn').addEventListener('click', () => scale.remove());

renderTable();
