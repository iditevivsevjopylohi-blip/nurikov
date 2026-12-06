// The snake bookmark.
//
// 1. Route: when a new folder is picked we build waypoints (slide down into the stack,
//    swim sideways with a wave, climb out beside the target, hook over its top edge)
//    and smooth them with a centripetal Catmull-Rom curve (no loops or cusps).
// 2. Body: a 32px ribbon that follows the route like a train on a track. The notched
//    end is the head. It stretches by up to 80px mid-trip, then shrinks back to 97px.
// 3. Depth: the ribbon is drawn once per folder, in a layer placed right after that
//    folder and clipped to that folder's column (its left edge up to the next folder's
//    left edge). So each piece is over its folder and under every folder in front.
//    That is how it slides *between* the pages. Clipping exactly at the folder edges
//    (instead of deciding per point of the centre line) means a tilted ribbon never
//    gets a notch cut out of it where it crosses an edge.

import { cards, W, BM, restX, restTop, columnOf } from './stack.js';

const STRETCH = 80;          // extra body length in the middle of the trip
const LEAD = 110;            // straight track above the start, room for the stretched tail
const N = 72;                // samples along the body
const HEAD = 14;             // samples near the head that bend for the "head lift"
const SWAY = 1.5 * Math.PI / 180;   // breathing sway at rest (±1.5°)
const SWAY_PERIOD = 7000;           // ms, very slow

// ---------- route helpers ----------

function makeRoute(pts) {
  const n = pts.length, X = new Float64Array(n), Y = new Float64Array(n), S = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    X[i] = pts[i][0]; Y[i] = pts[i][1];
    if (i) S[i] = S[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
  }
  return { X, Y, S, len: S[n - 1] };
}

// point at arc length s (clamped to the route), written into out[0], out[1]
function sampleAt(r, s, out) {
  const last = r.S.length - 1;
  if (s <= 0) { out[0] = r.X[0]; out[1] = r.Y[0]; return; }
  if (s >= r.len) { out[0] = r.X[last]; out[1] = r.Y[last]; return; }
  let lo = 0, hi = last;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.S[m] <= s) lo = m; else hi = m; }
  const t = (s - r.S[lo]) / ((r.S[hi] - r.S[lo]) || 1);
  out[0] = r.X[lo] + (r.X[hi] - r.X[lo]) * t;
  out[1] = r.Y[lo] + (r.Y[hi] - r.Y[lo]) * t;
}

// Centripetal Catmull-Rom through the waypoints, sampled every ~3 units.
function smooth(wp) {
  const n = wp.length;
  const P = [
    [2 * wp[0][0] - wp[1][0], 2 * wp[0][1] - wp[1][1]],
    ...wp,
    [2 * wp[n - 1][0] - wp[n - 2][0], 2 * wp[n - 1][1] - wp[n - 2][1]],
  ];
  const out = [];
  const knot = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    const t0 = 0, t1 = t0 + knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
    const steps = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3));
    for (let k = 0; k < steps; k++) {
      const t = t1 + (t2 - t1) * k / steps;
      const pt = [0, 1].map(j => {
        const a1 = ((t1 - t) * p0[j] + (t - t0) * p1[j]) / (t1 - t0);
        const a2 = ((t2 - t) * p1[j] + (t - t1) * p2[j]) / (t2 - t1);
        const a3 = ((t3 - t) * p2[j] + (t - t2) * p3[j]) / (t3 - t2);
        const b1 = ((t2 - t) * a1 + (t - t0) * a2) / (t2 - t0);
        const b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1);
        return ((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1);
      });
      out.push(pt);
    }
  }
  out.push(wp[n - 1]);
  return makeRoute(out);
}

// Wave height: bigger in open space, smaller where many folders overlap (squeezed).
// Capped at 20: with waves ~58 apart, a taller wave would bend the 32-wide ribbon
// tighter than its half width and the inner edge would fold over itself.
const WAVE = 58;
function amp(x) {
  let k = 0;
  for (const c of cards) if (x >= c.x && x <= c.x + W) k++;
  return Math.max(12, Math.min(20, 22 - 2.5 * k));
}

function journey(from, to) {
  const xs = restX(from), ts = restTop(from);
  const xt = restX(to), tt = restTop(to, to.up);
  const deep = Math.max(530, ts + BM.len + 70);
  // climb 50 units beside the target, on the side farther from the start, so it never folds onto itself
  const xc = Math.abs(xt - 50 - xs) > Math.abs(xt + 50 - xs) ? xt - 50 : xt + 50;
  const dir = Math.sign(xc - xs) || 1;
  const a0 = xs + dir * 22, a1 = xc - dir * 22;

  const wp = [[xs, ts - LEAD], [xs, ts], [xs, ts + BM.len], [xs, deep - 45], [a0, deep]];
  const waves = Math.max(1, Math.round(Math.abs(a1 - a0) / WAVE));
  for (let i = 1; i < waves; i++) {
    const x = a0 + (a1 - a0) * i / waves;
    wp.push([x, deep + (i % 2 ? 1 : -1) * amp(x)]);
  }
  wp.push(
    [a1, deep], [xc, deep - 45], [xc, tt + 25], [xc, tt - 22],   // climb out beside the target
    [(xc + xt) / 2, tt - 58],                                     // hook over the top edge
    [xt, tt - 22], [xt, tt], [xt, tt + BM.len],                   // last 97 units perfectly vertical
  );
  return smooth(wp);
}

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);   // ease-in-out
const r1 = n => Math.round(n * 10) / 10;

// ---------- the snake ----------

export function createSnake(slices) {
  const CX = new Float64Array(N + 1), CY = new Float64Array(N + 1);
  const TX = new Float64Array(N + 1), TY = new Float64Array(N + 1);
  const strs = slices.map(() => '');
  const last = slices.map(() => null);
  const A = [0, 0], B = [0, 0];
  let trip = null, hidden = false;

  function tangent(r, d, out) {
    sampleAt(r, d - 1.5, A); sampleAt(r, d + 1.5, B);
    let tx = B[0] - A[0], ty = B[1] - A[1];
    const l = Math.hypot(tx, ty);
    if (l < 1e-6) { tx = 0; ty = 1; } else { tx /= l; ty /= l; }
    out[0] = tx; out[1] = ty;
  }

  const T = [0, 0];
  function fillRoute(r, s, len) {
    for (let i = 0; i <= N; i++) {
      const d = s - len + len * i / N;
      sampleAt(r, d, A); CX[i] = A[0]; CY[i] = A[1];
      tangent(r, d, T); TX[i] = T[0]; TY[i] = T[1];
    }
  }

  function fillStraight(x, top, len, ang) {
    const sx = Math.sin(ang), cy = Math.cos(ang);
    for (let i = 0; i <= N; i++) {
      const k = len * i / N;
      CX[i] = x + sx * k; CY[i] = top + cy * k; TX[i] = sx; TY[i] = cy;
    }
  }

  // Head lift: bend the last few samples progressively toward where the route is going.
  function bendHead(delta) {
    const base = N - HEAD;
    let px = CX[base], py = CY[base], ox = CX[base], oy = CY[base];
    for (let i = base + 1; i <= N; i++) {
      const a = delta * (i - base) / HEAD, ca = Math.cos(a), sa = Math.sin(a);
      const vx = CX[i] - ox, vy = CY[i] - oy;
      ox = CX[i]; oy = CY[i];
      px += vx * ca - vy * sa; py += vx * sa + vy * ca;
      CX[i] = px; CY[i] = py;
      const tx = TX[i], ty = TY[i];
      TX[i] = tx * ca - ty * sa; TY[i] = tx * sa + ty * ca;
    }
  }

  // Turn the centre line into one ribbon outline, then hand it to every slice whose
  // column it touches (the clip paths cut it at the folder edges).
  function emit() {
    const h = BM.half;
    let minX = Infinity, maxX = -Infinity, s = 'M';
    for (let i = 0; i <= N; i++) {
      const x = CX[i] + TY[i] * h;
      s += (i ? 'L' : '') + r1(x) + ' ' + r1(CY[i] - TX[i] * h);
      if (x < minX) minX = x; if (x > maxX) maxX = x;
    }
    s += 'L' + r1(CX[N] - TX[N] * BM.notch) + ' ' + r1(CY[N] - TY[N] * BM.notch);   // the V-notch at the head
    for (let i = N; i >= 0; i--) {
      const x = CX[i] - TY[i] * h;
      s += 'L' + r1(x) + ' ' + r1(CY[i] + TX[i] * h);
      if (x < minX) minX = x; if (x > maxX) maxX = x;
    }
    s += 'Z';
    for (let i = 0; i < slices.length; i++) {
      const [c0, c1] = columnOf(i);
      strs[i] = maxX + 8 >= c0 && minX - 8 < c1 ? s : '';   // +8 leaves room for the blurred shadow
    }
    for (let i = 0; i < slices.length; i++) {
      if (strs[i] === last[i]) continue;               // touch the DOM only when something changed
      slices[i].ribbon.setAttribute('d', strs[i]);
      slices[i].shadow.setAttribute('d', strs[i]);
      last[i] = strs[i];
    }
  }

  return {
    get busy() { return !!trip; },
    get target() { return trip ? trip.to : null; },

    travel(from, to, instant, done) {
      if (instant || from === to) { trip = null; done && done(); return; }
      const r = journey(from, to);
      const start = LEAD + BM.len;
      const dur = Math.min(2600, Math.max(1200, (r.len - start) * 2.1));
      trip = { r, start, to, dur, t0: performance.now(), done };
    },

    setHidden(v) {
      hidden = v;
      slices.forEach(s => { s.g.style.display = v ? 'none' : ''; });
    },

    update(now, marked, reduce) {
      if (trip) {
        const k = Math.min(1, Math.max(0, (now - trip.t0) / trip.dur));
        const s = trip.start + (trip.r.len - trip.start) * ease(k);
        const len = BM.len + STRETCH * Math.sin(Math.PI * k) ** 2;
        if (!hidden) {
          fillRoute(trip.r, s, len);
          const lift = Math.sin(Math.PI * k);
          if (lift > 0.01) {
            tangent(trip.r, Math.min(trip.r.len, s + 34), T);
            const cross = TX[N] * T[1] - TY[N] * T[0], dot = TX[N] * T[0] + TY[N] * T[1];
            const turn = Math.max(-0.55, Math.min(0.55, Math.atan2(cross, dot)));
            bendHead(turn * lift * 0.85);
          }
          emit();
        }
        if (k >= 1) { const done = trip.done; trip = null; done && done(); }
        return;
      }
      if (hidden) return;
      const ang = reduce ? 0 : SWAY * Math.sin(now * 2 * Math.PI / SWAY_PERIOD);
      fillStraight(restX(marked), restTop(marked), BM.len, ang);
      emit();
    },
  };
}
