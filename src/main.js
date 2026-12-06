import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import './style.css';

import { cards, LAYOUTS, applyLayout, buildStack, updateStack, roundPath, SHAPE, W, BM, RADIUS } from './stack.js';
import { createSnake } from './snake.js';
import { createCanvasUI, RULER } from './canvas-ui.js';
import { renderSection } from './panel.js';
import { content as siteContent, demo } from './content.js';

const content = new URLSearchParams(location.search).has('demo') ? demo : siteContent;
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduce = () => motionQuery.matches;

const stage = document.getElementById('stage');
const panel = document.getElementById('panel');
const panelTitle = document.getElementById('panel-title');
const panelSub = document.getElementById('panel-sub');
const panelBody = document.getElementById('panel-body');
const panelClose = document.getElementById('panel-close');

// the paper grain is decoration: make it when the browser is idle, after the first paint
(window.requestIdleCallback || (fn => setTimeout(fn, 300)))(makeNoise);

// ─── camera ───────────────────────────────────────────────────────────────────
// We pick the SVG viewBox ourselves so the 1440×956 design is centred and the grid
// fills the whole window. `pan` slides the view sideways while a folder is open.
const cam = { bx: 0, by: 0, w: 1440, h: 956, scale: 1, pan: 0, version: 0, phone: false };
const toCanvas = (x, y) => [cam.bx + cam.pan + x / cam.scale, cam.by + y / cam.scale];
let lastViewBox = '';

function fitCamera() {
  const vw = window.innerWidth, vh = window.innerHeight;
  cam.phone = vw < 700;
  const L = cam.phone ? LAYOUTS.phone : LAYOUTS.desktop;
  applyLayout(L);
  ui.setTagBase(L.tag);
  const F = L.focus || { x0: 0, x1: 1440, y0: 0, y1: 956 };
  const s = Math.min(vw / (F.x1 - F.x0), vh / (F.y1 - F.y0));
  cam.scale = s;
  cam.w = vw / s; cam.h = vh / s;
  cam.bx = (F.x0 + F.x1) / 2 - cam.w / 2;
  cam.by = (F.y0 + F.y1) / 2 - cam.h / 2;
  cam.version++;
}
function applyCamera() {
  const vb = `${(cam.bx + cam.pan).toFixed(2)} ${cam.by.toFixed(2)} ${cam.w.toFixed(2)} ${cam.h.toFixed(2)}`;
  if (vb !== lastViewBox) {
    stage.setAttribute('viewBox', vb); lastViewBox = vb; cam.version++;
    const s = cam.scale, gs = gridBg.style;
    gs.setProperty('--minor', (60 * s).toFixed(3) + 'px');
    gs.setProperty('--major', (300 * s).toFixed(3) + 'px');
    gs.setProperty('--gx', (-(cam.bx + cam.pan) * s).toFixed(2) + 'px');
    gs.setProperty('--gy', (-cam.by * s).toFixed(2) + 'px');
  }
}
const gridBg = document.querySelector('.grid-bg');

// ─── state ────────────────────────────────────────────────────────────────────
const state = {
  raised: null,          // folder pulled up (none at start, like the Figma frame)
  marked: cards[3],      // folder the bookmark is on (LINKS at start)
  open: null,            // folder whose panel is open
  closing: false,
  pending: null,         // folder clicked while the snake was still travelling
  pendingOpen: null,     // open this folder as soon as the snake arrives
};

const ui = createCanvasUI({ cam, toCanvas, isOpen: () => !!state.open, wake: () => wake() });
const slices = buildStack(document.getElementById('cards'), {
  onActivate: c => pick(c),
  onPointerPick: c => (state.open ? closePanel() : pick(c)),
  onHover: c => ui.setHover(c),
  onFocus: (c, visible) => ui.setFocus(c, visible),
});
const snake = createSnake(slices);

// ─── picking folders ──────────────────────────────────────────────────────────
function pick(c, thenOpen = false) {
  if (state.open) return;
  const arrived = state.marked === c && !snake.busy;
  // second click on the raised folder → open it
  if (state.raised === c && arrived) { openCard(c); return; }
  // second click while the snake is still on its way to it → open when it lands
  if (state.raised === c && snake.busy && (snake.target === c || state.pending === c)) { state.pendingOpen = c; return; }

  state.raised = c;
  state.pendingOpen = thenOpen ? c : null;
  if (snake.busy) {                       // finish the current trip first, then go on
    state.pending = c === snake.target ? null : c;
    return;
  }
  if (c === state.marked) { if (thenOpen) openCard(c); return; }
  startTrip(c);
}

function startTrip(to) {
  const from = state.marked;
  state.marked = to;
  snake.travel(from, to, reduce(), tripDone);
}
function tripDone() {
  if (state.pending) { const p = state.pending; state.pending = null; startTrip(p); return; }
  if (state.pendingOpen && state.pendingOpen === state.marked) {
    const c = state.pendingOpen; state.pendingOpen = null; openCard(c);
  }
}

// ─── opening / closing ────────────────────────────────────────────────────────
// Desktop: the folder slides out to the right and morphs from its slanted shape into
// a rectangle (drawn in SVG, so the outline stays crisp), the camera pans so the
// stack sits dimmed on the left, and the HTML content fades in on top.
// Phone: a full-screen sheet slides up from the bottom.
const ov = { g: document.getElementById('overlay') };
ov.g.innerHTML =
  '<path class="card-body"/><path class="card-noise"/><text class="card-label ov-label" text-anchor="end"></text>' +
  '<path class="snake-shadow" transform="translate(-2.5 3.5)"/><path class="snake"/>';
[ov.body, ov.noise, ov.label, ov.shadow, ov.mark] = ov.g.children;
ov.body.style.fill = 'url(#paper-ov)';
ov.g.style.display = 'none';
const ovStops = document.querySelectorAll('#paper-ov stop');

const morph = { card: null, p: 0, from: 0, to: 0, t0: 0, dur: 0, running: false, rect: null, panTarget: 0 };

function fillPanel(c) {
  const data = content[c.id] || {};
  panelTitle.textContent = data.title || c.title;
  panelSub.textContent = data.subtitle || '';
  panelSub.hidden = !data.subtitle;
  panelBody.replaceChildren(renderSection(c.id, data));
  panelBody.scrollTop = 0;
}

function openCard(c, instant = false) {
  if (state.open) return;
  state.open = c;
  state.pendingOpen = null;
  fillPanel(c);
  if (location.hash !== '#' + c.id) location.hash = c.id;
  stage.classList.add('is-open');
  setStackInteractive(false);
  if (cam.phone) openSheet(instant); else openMorph(c, instant);
}

function closePanel(instant = false) {
  if (!state.open || state.closing) return;
  state.closing = true;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  stage.classList.remove('is-open');
  panel.classList.remove('ready');
  if (instant) { finishClose(); return; }
  if (panel.classList.contains('sheet')) {
    panel.classList.remove('in');
    if (reduce()) finishClose(); else setTimeout(finishClose, 420);
  } else {
    animateMorph(0, false);
  }
}

function finishOpen() {
  panel.classList.add('ready');
  panelTitle.focus({ preventScroll: true });
}

function finishClose() {
  const c = state.open;
  const focusWasInside = panel.contains(document.activeElement);
  state.open = null; state.closing = false;
  ov.g.style.display = 'none';
  if (morph.card) morph.card.el.style.visibility = '';
  morph.card = null; morph.p = 0; morph.running = false;
  cam.pan = 0;
  snake.setHidden(false);
  panel.hidden = true;
  panel.className = 'panel';
  panel.removeAttribute('style');
  setStackInteractive(true);
  wake();
  if (c && (focusWasInside || document.activeElement === document.body)) c.el.focus({ preventScroll: true });
}

function openSheet(instant) {
  panel.className = 'panel sheet';
  panel.removeAttribute('style');
  panel.hidden = false;
  if (instant || reduce()) panel.classList.add('no-anim');
  void panel.offsetWidth;                 // let the browser see the start position before sliding
  panel.classList.add('in');
  finishOpen();
}

function layoutPanel() {
  const vw = window.innerWidth, vh = window.innerHeight, s = cam.scale;
  const margin = Math.round(Math.max(32, Math.min(80, vw * 0.055)));
  const pw = Math.min(640, vw - margin * 2 - 40);
  const left = vw - pw - margin;
  Object.assign(panel.style, { left: left + 'px', width: pw + 'px', top: '0px', height: 'auto' });
  const natural = panel.offsetHeight;
  const maxH = vh - RULER - margin * 1.2;
  const ph = Math.round(Math.min(maxH, Math.max(Math.min(440, maxH), natural)));
  const top = Math.round(RULER + (vh - RULER - ph) / 2);
  Object.assign(panel.style, { top: top + 'px', height: ph + 'px' });
  panel.style.setProperty('--r', (RADIUS * s).toFixed(2) + 'px');
  panel.style.setProperty('--gutter', Math.round(72 * Math.min(1, s)) + 'px');

  // pan the view so the stack's right edge sits just left of the panel,
  // but never push the stack's left edge off screen
  const stackL = cards[0].x, stackR = cards[3].x + W;
  let pan = stackR - (left - 40) / s - cam.bx;
  pan = Math.min(pan, stackL - cam.bx - (RULER + 40) / s);
  morph.panTarget = Math.max(0, pan);
  morph.rect = { x: cam.bx + morph.panTarget + left / s, y: cam.by + top / s, w: pw / s, h: ph / s };
  // fade the name tag away if the open panel would half-cover it
  const L = LAYOUTS.desktop.tag, R = morph.rect;
  const covered = L[0] + 150 > R.x - 12 && L[1] + 50 > R.y - 12 && L[1] - 6 < R.y + R.h;
  stage.classList.toggle('tag-covered', covered);
}

function openMorph(c, instant) {
  panel.className = 'panel';
  panel.hidden = false;
  layoutPanel();
  morph.card = c;
  c.el.style.visibility = 'hidden';
  snake.setHidden(true);
  ov.label.textContent = c.label;
  ov.label.setAttribute('font-size', c.size);
  ov.labelDy = c.size === 32 ? 62 : 54;
  ov.g.style.display = '';
  animateMorph(1, instant);
}

function animateMorph(to, instant) {
  morph.from = morph.p; morph.to = to;
  morph.t0 = performance.now();
  morph.dur = instant || reduce() ? 0 : (to ? 640 : 520);
  morph.running = true;
}

const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function stepMorph(now) {
  if (!morph.running) return;
  const k = morph.dur ? Math.min(1, Math.max(0, (now - morph.t0) / morph.dur)) : 1;
  morph.p = morph.from + (morph.to - morph.from) * easeInOut(k);
  cam.pan = morph.panTarget * morph.p;
  if (k >= 1) {
    morph.running = false;
    if (morph.to) finishOpen(); else finishClose();
  }
}

function drawMorph() {
  const c = morph.card, R = morph.rect, p = morph.p;
  const dst = [[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.h], [R.x, R.y + R.h]];
  const lift = -36 * Math.sin(Math.PI * p);                 // a little arc, like pulling it out
  const pts = SHAPE.map(([x, y], i) => [
    c.x + x + (dst[i][0] - c.x - x) * p,
    c.y + c.off + y + (dst[i][1] - c.y - c.off - y) * p + lift,
  ]);
  const d = roundPath(pts, RADIUS);
  // keep the edge shading the same real width as on a closed folder (~18 units), however wide it grows
  const width = Math.max(pts[1][0], pts[2][0]) - Math.min(pts[0][0], pts[3][0]);
  ovStops[1].setAttribute('offset', (18.3 / width).toFixed(4));
  ovStops[2].setAttribute('offset', (1 - 13 / width).toFixed(4));
  ov.body.setAttribute('d', d);
  ov.noise.setAttribute('d', d);
  const fade = Math.max(0, Math.min(1, (p - 0.75) / 0.25));
  panel.style.opacity = fade.toFixed(3);
  const [tl, tr] = pts;
  ov.label.setAttribute('x', (tr[0] - 15).toFixed(1));
  ov.label.setAttribute('y', (tr[1] + ov.labelDy).toFixed(1));
  ov.label.style.opacity = (1 - fade).toFixed(3);
  // the bookmark stays clipped over the top edge of the moving folder
  const bx = tl[0] + BM.dx;
  const by = tl[1] + (tr[1] - tl[1]) * (BM.dx / (tr[0] - tl[0])) - 2.4;
  const m = `M${(bx - BM.half).toFixed(1)} ${by.toFixed(1)}H${(bx + BM.half).toFixed(1)}V${(by + BM.len).toFixed(1)}` +
    `L${bx.toFixed(1)} ${(by + BM.len - BM.notch).toFixed(1)}L${(bx - BM.half).toFixed(1)} ${(by + BM.len).toFixed(1)}Z`;
  ov.mark.setAttribute('d', m);
  ov.shadow.setAttribute('d', m);
}

function setStackInteractive(on) {
  cards.forEach(c => { c.el.tabIndex = on ? 0 : -1; });
  if (on) stage.removeAttribute('aria-hidden'); else stage.setAttribute('aria-hidden', 'true');
}

// ─── events ───────────────────────────────────────────────────────────────────
panelClose.addEventListener('click', () => closePanel());
stage.addEventListener('click', () => { if (state.open && !morph.running) closePanel(); });

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && state.open) { e.preventDefault(); closePanel(); return; }
  if (e.key === 'Tab' && state.open) {                       // keep focus inside the dialog
    const f = [...panel.querySelectorAll('a[href], button, [tabindex]:not([tabindex="-1"])')];
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

const cardFromHash = () => cards.find(c => '#' + c.id === location.hash) || null;
window.addEventListener('hashchange', () => {
  const c = cardFromHash();
  if (!c) { if (state.open) closePanel(); return; }
  if (state.open === c) return;
  if (state.open) closePanel(true);
  pick(c, true);
});

window.addEventListener('resize', () => {
  const wasPhone = cam.phone;
  fitCamera();
  if (state.open && !state.closing) {
    const c = state.open;
    if (wasPhone !== cam.phone) { closePanel(true); openCard(c, true); }
    else if (!cam.phone) { layoutPanel(); if (!morph.running) cam.pan = morph.panTarget * morph.p; }
  }
});
motionQuery.addEventListener('change', () => ui.redraw());

// ─── frame loop ───────────────────────────────────────────────────────────────
// Runs at full speed (requestAnimationFrame) only while something moves. When the
// desk is still, it sleeps; the slow breathing sway then ticks ~12 times a second,
// which looks identical but saves a lot of work (and battery) on phones.
// Any input (pointer, key, resize, link) wakes it up again.
let lastT = performance.now(), rafId = 0, swayTimer = 0;
function wake() {
  if (rafId) return;
  if (swayTimer) { clearTimeout(swayTimer); swayTimer = 0; }
  rafId = requestAnimationFrame(frame);
}
function frame(now) {
  rafId = 0;
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
  lastT = now;
  stepMorph(now);
  applyCamera();
  const folders = updateStack(dt, state.raised, reduce());
  snake.update(now, state.marked, reduce());
  if (morph.card) drawMorph();
  const tag = ui.update(dt, reduce());
  if (folders || tag || snake.busy || morph.running) rafId = requestAnimationFrame(frame);
  else if (!reduce() && !state.open) swayTimer = setTimeout(() => { swayTimer = 0; wake(); }, 80);
}
['pointermove', 'pointerdown', 'pointerup', 'keydown', 'focusin', 'resize', 'hashchange', 'wheel', 'mouseout']
  .forEach(type => window.addEventListener(type, wake, { passive: true }));
motionQuery.addEventListener('change', wake);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { ui.redraw(); wake(); });
if (document.fonts) document.fonts.ready.then(() => { ui.redraw(); wake(); });

fitCamera();
applyCamera();
const initial = cardFromHash();
if (initial) {                         // direct link like /#about opens that folder straight away
  state.raised = state.marked = initial;
  initial.off = initial.up;
  updateStack(0, state.raised, true);
  openCard(initial, true);
}
wake();

// faint paper grain for the folders, generated once (no image file needed)
function makeNoise() {
  const n = 64, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(n, n);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = (Math.random() * 14) | 0;
  }
  ctx.putImageData(img, 0, 0);
  // toBlob encodes the image off the main thread, so it never blocks the page
  cv.toBlob(blob => {
    if (!blob) return;
    document.getElementById('noise-img').setAttribute('href', URL.createObjectURL(blob));
    wake();
  }, 'image/webp', 0.7);
}
