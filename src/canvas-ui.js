// "Design canvas" details: rulers, cursor readout, hover selection box, draggable name tag.

import { W, H } from './stack.js';

export const RULER = 24;   // ruler thickness in screen px

export function createCanvasUI({ cam, toCanvas, isOpen, wake }) {
  // ---------- name tag (a selected text layer) ----------
  const tag = document.getElementById('tag');
  const hs = [[-4.5, -4.5], [138.5, -4.5], [-4.5, 40.5], [138.5, 40.5]];
  tag.innerHTML =
    '<rect class="tag-box" x=".5" y=".5" width="143" height="45"/>' +
    hs.map(([x, y]) => `<rect class="tag-handle" x="${x}" y="${y}" width="9" height="9"/>`).join('') +
    '<text class="tag-text" x="19" y="34">nurikov</text>';
  const tagBase = { x: 874, y: 134 };
  const off = { x: 0, y: 0, vx: 0, vy: 0 };
  let drag = null, lastTag = '';

  tag.addEventListener('pointerdown', e => {
    if (isOpen()) return;
    e.preventDefault();
    tag.setPointerCapture(e.pointerId);
    const [x, y] = toCanvas(e.clientX, e.clientY);
    drag = { id: e.pointerId, x, y };
    tag.classList.add('dragging');
  });
  tag.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = toCanvas(e.clientX, e.clientY);
    const rx = x - drag.x, ry = y - drag.y, L = Math.hypot(rx, ry), R = 64;
    const k = L ? R * Math.tanh(L / R) / L : 0;      // rubber band: it resists the further you pull
    off.x = rx * k; off.y = ry * k; off.vx = off.vy = 0;
  });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    tag.classList.remove('dragging');
  };
  tag.addEventListener('pointerup', endDrag);
  tag.addEventListener('pointercancel', endDrag);
  // a drag should not count as a click on the canvas behind it
  tag.addEventListener('click', e => e.stopPropagation());

  // ---------- rulers ----------
  const topCanvas = document.querySelector('.ruler-top canvas');
  const leftCanvas = document.querySelector('.ruler-left canvas');
  const topMark = document.querySelector('.ruler-top .ruler-mark');
  const leftMark = document.querySelector('.ruler-left .ruler-mark');
  const rx = document.getElementById('rx'), ry = document.getElementById('ry');
  const readout = document.querySelector('.readout');
  let drawnVersion = -1;
  // Rulers are drawn after the first paint (measuring them earlier would force an
  // extra layout while the page is still starting up).
  let rulersReady = false;
  (window.requestIdleCallback || (fn => setTimeout(fn, 200)))(() => {
    rulersReady = true; drawnVersion = -1;
    wake();
  });

  function drawRuler(canvas, horizontal) {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, box.width, box.height);
    const cs = getComputedStyle(document.documentElement);
    const color = cs.getPropertyValue('--muted').trim() || '#666';
    ctx.strokeStyle = color; ctx.fillStyle = color;
    ctx.lineWidth = 1;
    ctx.font = '12px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'top';

    const s = cam.scale;
    const origin = horizontal ? cam.bx + cam.pan : cam.by;
    const length = horizontal ? box.width : box.height;
    const labelStep = s >= 0.6 ? 100 : 200, minor = labelStep / 10;
    const i0 = Math.floor(origin / minor), i1 = Math.ceil((origin + length / s) / minor);
    ctx.beginPath();
    for (let i = i0; i <= i1; i++) {
      const p = Math.round((i * minor - origin) * s) + 0.5;
      if (p < RULER) continue;                       // skip the corner square
      const t = i % 10 === 0 ? 9 : i % 5 === 0 ? 6 : 3;
      if (horizontal) { ctx.moveTo(p, RULER); ctx.lineTo(p, RULER - t); }
      else { ctx.moveTo(RULER, p); ctx.lineTo(RULER - t, p); }
    }
    ctx.stroke();
    for (let i = Math.ceil(i0 / 10) * 10; i <= i1; i += 10) {
      const p = Math.round((i * minor - origin) * s);
      if (p < RULER) continue;
      const label = String(i * minor);
      if (horizontal) ctx.fillText(label, p + 3, 3);
      else { ctx.save(); ctx.translate(3, p - 3); ctx.rotate(-Math.PI / 2); ctx.fillText(label, 0, 0); ctx.restore(); }
    }
  }

  // ---------- cursor readout + ruler markers ----------
  let px = null, py = null, pointerDirty = false, readVersion = -1;
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    px = e.clientX; py = e.clientY; pointerDirty = true;
  }, { passive: true });
  document.addEventListener('mouseout', e => {
    if (!e.relatedTarget) { px = py = null; pointerDirty = true; }
  });

  function updateReadout() {
    const on = px !== null;
    readout.classList.toggle('on', on);
    topMark.classList.toggle('on', on);
    leftMark.classList.toggle('on', on);
    if (!on) return;
    const [x, y] = toCanvas(px, py);
    rx.textContent = Math.round(x);
    ry.textContent = Math.round(y);
    topMark.style.transform = `translateX(${px}px)`;
    leftMark.style.transform = `translateY(${py}px)`;
  }

  // ---------- selection box on hover / keyboard focus ----------
  const sel = document.getElementById('sel');
  sel.innerHTML =
    '<rect class="sel-box"/>' +
    '<rect class="sel-handle"/><rect class="sel-handle"/><rect class="sel-handle"/><rect class="sel-handle"/>' +
    `<rect class="sel-pill"/><text class="sel-text" text-anchor="middle">${Math.round(W)} × ${H}</text>`;
  const [box, h1, h2, h3, h4, pill, ptext] = sel.children;
  const handles = [h1, h2, h3, h4];
  let hover = null, focus = null, lastSel = '';
  sel.style.display = 'none';

  function setAttrs(el, a) { for (const k in a) el.setAttribute(k, a[k]); }

  function updateSelection() {
    const c = isOpen() || cam.phone ? null : (hover || focus);
    if (!c) {
      if (lastSel !== '') { sel.style.display = 'none'; lastSel = ''; }
      return;
    }
    const s = cam.scale, pad = 4;
    const x = c.x - pad, y = c.y + c.off + 1 - pad, w = W + pad * 2, h = 392 + pad * 2;
    const key = `${x}|${y.toFixed(2)}|${s}`;
    if (key === lastSel) return;
    if (lastSel === '') sel.style.display = '';
    lastSel = key;
    setAttrs(box, { x, y, width: w, height: h });
    const hsz = 7 / s;
    [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([cx, cy], i) =>
      setAttrs(handles[i], { x: cx - hsz / 2, y: cy - hsz / 2, width: hsz, height: hsz }));
    const pw = 78 / s, ph = 22 / s, py0 = y + h + 8 / s;
    setAttrs(pill, { x: x + w / 2 - pw / 2, y: py0, width: pw, height: ph, rx: 4 / s });
    setAttrs(ptext, { x: x + w / 2, y: py0 + ph / 2 + 4.3 / s, 'font-size': 12 / s });
  }

  // redraw rulers when the colour scheme or fonts change
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { drawnVersion = -1; });
  document.fonts && document.fonts.ready.then(() => { drawnVersion = -1; });

  return {
    setTagBase([x, y]) { tagBase.x = x; tagBase.y = y; lastTag = ''; },
    setHover(c) { hover = c; },
    setFocus(c, visible) { focus = visible ? c : null; },
    redraw() { drawnVersion = -1; },

    update(dt, reduce) {
      // name tag spring-back
      if (!drag) {
        if (reduce) { off.x = off.y = off.vx = off.vy = 0; }
        else {
          const k = 240, d = 2 * 0.32 * Math.sqrt(k);
          let t = dt;
          while (t > 0) {
            const h = Math.min(t, 1 / 120);
            off.vx += (-k * off.x - d * off.vx) * h; off.vy += (-k * off.y - d * off.vy) * h;
            off.x += off.vx * h; off.y += off.vy * h;
            t -= h;
          }
          if (Math.hypot(off.x, off.y) < 0.02 && Math.hypot(off.vx, off.vy) < 0.02) off.x = off.y = off.vx = off.vy = 0;
        }
      }
      const busy = !!drag || off.x !== 0 || off.y !== 0;
      const tr = `translate(${(tagBase.x + off.x).toFixed(2)} ${(tagBase.y + off.y).toFixed(2)})`;
      if (tr !== lastTag) { tag.setAttribute('transform', tr); lastTag = tr; }

      if (rulersReady && drawnVersion !== cam.version && !cam.phone) {
        drawRuler(topCanvas, true);
        drawRuler(leftCanvas, false);
        drawnVersion = cam.version;
      }
      if (pointerDirty || readVersion !== cam.version) {
        updateReadout();
        pointerDirty = false; readVersion = cam.version;
      }
      updateSelection();
      return busy;   // true while the name tag is being dragged or springing back
    },
  };
}
