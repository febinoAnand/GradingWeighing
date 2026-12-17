/* =========================================================
   Shared helpers: storage, auth guard, app shell, stats, icons
   ========================================================= */

const DEFAULT_SETTINGS = { password: 'admin', autoSec: 10, tol: 2, unit: 'g' };
const MIN_BIRD_WEIGHT = 10; // grams: below this the pan counts as empty

/* ---------- Storage (JSON in localStorage / sessionStorage) ---------- */
const Store = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key) ?? sessionStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch { return fallback; }
  },
  set(key, value, sessionOnly = false) {
    (sessionOnly ? sessionStorage : localStorage).setItem(key, JSON.stringify(value));
  },
  del(key) { localStorage.removeItem(key); sessionStorage.removeItem(key); }
};

function getSettings() { return Object.assign({}, DEFAULT_SETTINGS, Store.get('settings', {})); }
function saveSettings(patch) { Store.set('settings', Object.assign(getSettings(), patch)); }

/* ---------- Auth ---------- */
function requireAuth() {
  if (!Store.get('session')) { location.replace('index.html'); throw new Error('not logged in'); }
}
function logout() {
  Store.del('session');
  location.href = 'index.html';
}

/* ---------- Formatting ---------- */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
/** Format grams using the unit chosen in settings. */
function fmtW(g, withUnit = true, decimals = 0) {
  if (g === null || g === undefined || isNaN(g)) return '–';
  const unit = getSettings().unit;
  const v = unit === 'kg' ? (g / 1000).toFixed(3) : g.toFixed(decimals);
  return withUnit ? `${v} ${unit}` : v;
}
function unitLabel() { return getSettings().unit; }
function fmtTime(iso) { return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
function fmtDateTime(iso) {
  if (!iso) return '–';
  return new Date(iso).toLocaleString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/* ---------- Statistics ---------- */
function calcStats(values) {
  const n = values.length;
  if (!n) return { n: 0, avg: null, min: null, max: null, sd: null, cv: null };
  const sum = values.reduce((a, b) => a + b, 0);
  const avg = sum / n;
  const variance = n > 1 ? values.reduce((a, v) => a + (v - avg) ** 2, 0) / (n - 1) : 0;
  const sd = Math.sqrt(variance);
  return { n, avg, min: Math.min(...values), max: Math.max(...values), sd, cv: avg ? (sd / avg) * 100 : 0 };
}
/** Birds within ±pct % of a reference weight. */
function uniformity(values, ref, pct) {
  if (!values.length || !ref) return { inCount: 0, outCount: values.length, pct: 0, lo: null, hi: null, below: 0, above: 0 };
  const lo = ref * (1 - pct / 100), hi = ref * (1 + pct / 100);
  let inCount = 0, below = 0, above = 0;
  values.forEach(v => { if (v < lo) below++; else if (v > hi) above++; else inCount++; });
  return { inCount, outCount: values.length - inCount, pct: (inCount / values.length) * 100, lo, hi, below, above };
}

/* ---------- Toast ---------- */
function toast(msg, type = '') {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.textContent = msg;
  wrap.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

/* ---------- Icons (inline SVG, stroke style) ---------- */
const svg = p => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICONS = {
  home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>'),
  scale: svg('<path d="M4 20h16"/><path d="M6 20 7.5 9h9L18 20"/><circle cx="12" cy="5.5" r="2.5"/><path d="M12 8v1"/>'),
  grade: svg('<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>'),
  report: svg('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  logout: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>'),
  bt: svg('<path d="m7 7 10 10-5 5V2l5 5L7 17"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  wave: svg('<path d="M2 12h3l3-8 4 16 3-8h7"/>'),
  chick: svg('<circle cx="10" cy="9" r="4"/><path d="M14 8.5h3l-2 1.5"/><path d="M5.5 11C4 13 4 16 6 18s8 2 10 0 2-5 0-7"/><path d="M9 21v-2M13 21v-2"/>'),
  print: svg('<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>'),
  download: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>'),
  lock: svg('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
  phone: svg('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>'),
  monitor: svg('<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'),
  table: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>')
};

/* ---------- Bluetooth status (simulated) ---------- */
function btChip() {
  const bt = Store.get('bt');
  return bt
    ? `<a href="bluetooth.html" class="chip ok" title="Connected: ${esc(bt.name)}"><span class="dot"></span><span class="chip-long">${esc(bt.name)}</span><span class="chip-short">Connected</span></a>`
    : `<a href="bluetooth.html" class="chip off" title="Tap to connect a scale"><span class="dot"></span><span class="chip-long">Not connected</span><span class="chip-short">Offline</span></a>`;
}

/* ---------- App shell: sidebar (desktop) + topbar + bottom nav (mobile) ---------- */
function renderShell(active, title) {
  const session = Store.get('session') || {};
  const weighHref = Store.get('flock') ? 'weighing.html' : 'flock.html';
  const nav = [
    { id: 'home', href: 'menu.html', label: 'Home', icon: ICONS.home },
    { id: 'weighing', href: weighHref, label: 'Weighing', icon: ICONS.scale },
    { id: 'grading', href: 'grading.html', label: 'Grading', icon: ICONS.grade },
    { id: 'report', href: 'report.html', label: 'Report', icon: ICONS.report },
    { id: 'settings', href: 'settings.html', label: 'Settings', icon: ICONS.gear }
  ];
  const links = cls => nav.map(n =>
    `<a href="${n.href}" title="${n.label}" class="${cls} ${n.id === active ? 'active' : ''}">${n.icon}<span>${n.label}</span></a>`).join('');

  const app = document.querySelector('.app');
  const main = document.querySelector('.main');

  app.insertAdjacentHTML('afterbegin', `
    <aside class="sidebar">
      <div class="brand"><div class="brand-logo">W</div>
        <div><div class="brand-name">FlockWeigh</div><div class="brand-sub">Poultry weighing system</div></div>
      </div>
      <nav>${links('nav-link')}</nav>
      <div class="spacer"></div>
      <div class="user-box">
        <div class="ub-text">Signed in as <b>${esc(session.user || 'admin')}</b></div>
        <button class="btn secondary sm" data-logout title="Logout">${ICONS.logout}<span class="btn-label">Logout</span></button>
      </div>
    </aside>`);

  main.insertAdjacentHTML('afterbegin', `
    <header class="topbar">
      <div class="topbar-left"><div class="brand-logo mobile-brand">W</div><div class="topbar-title">${esc(title)}</div></div>
      <div class="topbar-right">${btChip()}
        <button class="icon-btn show-mobile" data-logout title="Logout">${ICONS.logout}</button>
      </div>
    </header>`);

  document.body.insertAdjacentHTML('beforeend', `<nav class="bottom-nav">${links('')}</nav>`);
  document.querySelectorAll('[data-logout]').forEach(b => b.addEventListener('click', logout));
}
