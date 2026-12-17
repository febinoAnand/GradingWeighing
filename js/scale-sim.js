/* =========================================================
   Simulated Bluetooth scale
   ---------------------------------------------------------
   Emits a reading every `interval` ms through onReading(grams, stable).
   A real Web Bluetooth adapter can replace this class later: it only
   needs to call the same onReading(grams, stable) callback.
   ========================================================= */

class ScaleSim {
  constructor({ onReading, tol = 2, interval = 200, settleMs = 1500, window = 5 }) {
    this.onReading = onReading;
    this.tol = tol;              // max spread (g) inside the window to count as stable
    this.interval = interval;
    this.settleMs = settleMs;    // how long the pan wobbles after a change
    this.window = window;        // readings used for the stability check (5 x 200 ms = 1 s)
    this.target = 0;
    this.value = 0;
    this.changedAt = 0;
    this.history = [];
  }

  start() { if (!this.timer) this.timer = setInterval(() => this.tick(), this.interval); }
  stop() { clearInterval(this.timer); this.timer = null; }

  /** Put a bird of `grams` on the pan. */
  place(grams) { this.target = grams; this.changedAt = Date.now(); }
  /** Take the bird off the pan. */
  remove() { this.target = 0; this.changedAt = Date.now(); }
  get hasBird() { return this.target > 0; }

  tick() {
    const age = Date.now() - this.changedAt;
    let v;
    if (age < this.settleMs) {
      // Bird is moving / pan is settling: large swings that shrink over time.
      const k = 1 - age / this.settleMs;
      if (this.target > 0) {
        v = this.target + (Math.random() * 2 - 1) * (this.target * 0.15 * k + 2);
      } else {
        v = this.value * 0.45 + Math.random() * 2;
      }
    } else {
      // Settled: tiny noise that rounds to the true value.
      v = this.target > 0 ? this.target + (Math.random() - 0.5) * 0.9 : 0;
    }
    v = Math.max(0, Math.round(v));
    this.value = v;

    this.history.push(v);
    if (this.history.length > this.window) this.history.shift();
    const spread = Math.max(...this.history) - Math.min(...this.history);
    const stable = this.history.length >= this.window && spread <= this.tol;

    this.onReading(v, stable);
  }
}

/** Random bird weight around a standard weight (normal distribution, ~8% CV, clamped ±25%). */
function randomBirdWeight(standard) {
  const u = 1 - Math.random(), w = Math.random();
  const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * w);
  const f = Math.min(1.25, Math.max(0.75, 1 + z * 0.08));
  return Math.round(standard * f);
}
