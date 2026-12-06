// The folder stack: shapes, positions, raise / hover springs, and the SVG elements.
// All numbers are canvas units from the Figma frame (1440 × 956).

export const NS = 'http://www.w3.org/2000/svg';
export const W = 261.5;                 // folder width
export const H = 397;                   // folder height
export const RADIUS = 9;                // corner rounding
// slanted outline in the folder's own coordinates: top-left, top-right, bottom-right, bottom-left
export const SHAPE = [[0, 28], [W, 1], [W, 306], [0, 393]];
// bookmark: centre x, top y, length, half width, notch depth (all relative to the folder)
export const BM = { dx: 35, dy: 22, len: 97, half: 16, notch: 14 };
export const HOVER_LIFT = -8;

// back → front
export const cards = [
  { id: 'commissions', label: 'COMMISSIONS', title: 'Commissions', size: 24, up: -62 },
  { id: 'about',       label: 'ABOUT ME',    title: 'About me',    size: 32, up: -83 },
  { id: 'dni',         label: 'DNI',         title: 'DNI',         size: 32, up: -101 },
  { id: 'links',       label: 'LINKS',       title: 'Links',       size: 32, up: -118 },
];
cards.forEach(c => Object.assign(c, { x: 0, y: 0, off: 0, vel: 0, hover: false, shown: null, lastT: '' }));

// Desktop uses the exact Figma positions. On phones the folders fan out a little more,
// so every visible strip is at least 44px wide on screen (a comfortable tap target),
// and the name tag moves above the stack so the crop can stay tight.
export const LAYOUTS = {
  desktop: { xs: [458, 495, 540, 589], ys: [269, 294, 320, 349], tag: [874, 134] },
  phone: {
    xs: [458, 518, 588, 664], ys: [269, 294, 320, 349], tag: [620, 118],
    focus: { x0: 440, x1: 944, y0: 100, y1: 752 },
  },
};

export function applyLayout(layout) {
  cards.forEach((c, i) => { c.x = layout.xs[i]; c.y = layout.ys[i]; });
  // each snake slice is clipped to its folder's "column": from its left edge to the next folder's left edge
  cards.forEach((c, i) => {
    if (!c.clip) return;
    const x0 = i === 0 ? -9000 : c.x - 1;    // 1 unit of overlap hides the anti-aliasing seam
    const x1 = i === cards.length - 1 ? 9000 : cards[i + 1].x;
    c.clip.setAttribute('x', x0);
    c.clip.setAttribute('width', x1 - x0);
  });
}
export const columnOf = i => [i === 0 ? -Infinity : cards[i].x, i === cards.length - 1 ? Infinity : cards[i + 1].x];

export const restX = c => c.x + BM.dx;
export const restTop = (c, off = c.off) => c.y + off + BM.dy;

// Which folder "column" a point is over: the last folder whose left edge it has passed.
// The snake is drawn on top of that folder and under every folder in front of it.
export function depthAt(x) {
  let d = 0;
  for (let i = 0; i < cards.length; i++) if (x >= cards[i].x) d = i;
  return d;
}

// A closed path through the points with rounded corners (radius r).
export function roundPath(pts, r) {
  let d = '';
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const ua = unit(a[0] - p[0], a[1] - p[1]), ub = unit(b[0] - p[0], b[1] - p[1]);
    d += (i ? 'L' : 'M') + f(p[0] + ua[0] * r) + ' ' + f(p[1] + ua[1] * r) +
      'Q' + f(p[0]) + ' ' + f(p[1]) + ' ' + f(p[0] + ub[0] * r) + ' ' + f(p[1] + ub[1] * r);
  }
  return d + 'Z';
}
function unit(x, y) { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }
const f = n => (Math.round(n * 100) / 100).toString();

// Build one <g> per folder, each followed by its own slice of the snake.
export function buildStack(layer, { onActivate, onPointerPick, onHover, onFocus }) {
  const d = roundPath(SHAPE, RADIUS);
  return cards.map((c, i) => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'card');
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button');
    g.setAttribute('aria-label', c.title);
    g.setAttribute('aria-describedby', 'stack-hint');
    g.dataset.id = c.id;
    g.innerHTML =
      `<path class="card-body" d="${d}"/>` +
      `<path class="card-noise" d="${d}"/>` +
      `<text class="card-label" x="${W - 15}" y="${c.size === 32 ? 63 : 55}" font-size="${c.size}" text-anchor="end">${c.label}</text>`;

    g.addEventListener('click', e => { e.stopPropagation(); onPointerPick(c); });
    g.addEventListener('keydown', e => {
      const k = e.key;
      if (k === 'Enter' || k === ' ') { e.preventDefault(); onActivate(c); }
      else if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); cards[(i + 1) % cards.length].el.focus(); }
      else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); cards[(i + cards.length - 1) % cards.length].el.focus(); }
    });
    g.addEventListener('pointerenter', e => { if (e.pointerType === 'touch') return; c.hover = true; onHover(c); });
    g.addEventListener('pointerleave', () => { if (!c.hover) return; c.hover = false; onHover(null); });
    g.addEventListener('focus', () => onFocus(c, g.matches(':focus-visible')));
    g.addEventListener('blur', () => onFocus(null, false));

    const clip = document.createElementNS(NS, 'clipPath');
    clip.id = 'col-' + i;
    clip.setAttribute('clipPathUnits', 'userSpaceOnUse');
    clip.innerHTML = '<rect y="-9000" height="18000"/>';
    layer.ownerSVGElement.querySelector('defs').append(clip);
    c.clip = clip.firstChild;

    const slice = document.createElementNS(NS, 'g');
    slice.setAttribute('class', 'slice');
    slice.setAttribute('clip-path', `url(#col-${i})`);
    slice.innerHTML = '<path class="snake-shadow" transform="translate(-2.5 3.5)"/><path class="snake"/>';
    layer.append(g, slice);
    c.el = g;
    return { g: slice, shadow: slice.firstChild, ribbon: slice.lastChild };
  });
}

// Springs: the raised folder goes to its "up" offset, a hovered one lifts 8px.
// A slightly under-damped spring gives the gentle settle the brief asks for.
const STIFF = 170, DAMP = 2 * 0.72 * Math.sqrt(STIFF);
// returns true while any folder is still moving
export function updateStack(dt, raised, reduce) {
  let moving = false;
  for (const c of cards) {
    const goal = c === raised ? c.up : (c.hover ? HOVER_LIFT : 0);
    if (reduce) { c.off = goal; c.vel = 0; }
    else {
      let t = dt;
      while (t > 0) {                     // small sub-steps keep the spring stable
        const h = Math.min(t, 1 / 120);
        c.vel += (STIFF * (goal - c.off) - DAMP * c.vel) * h;
        c.off += c.vel * h;
        t -= h;
      }
      if (Math.abs(goal - c.off) < 0.02 && Math.abs(c.vel) < 0.02) { c.off = goal; c.vel = 0; }
      else moving = true;
    }
    const tr = `translate(${c.x} ${f(c.y + c.off)})`;
    if (tr !== c.lastT) { c.el.setAttribute('transform', tr); c.lastT = tr; }
    const isUp = c === raised;
    if (isUp !== c.shown) {
      // only the raised folder's label shows, plus LINKS, which is always in front
      c.el.classList.toggle('show', isUp || c.id === 'links');
      if (isUp) c.el.setAttribute('aria-current', 'true'); else c.el.removeAttribute('aria-current');
      c.shown = isUp;
    }
  }
  return moving;
}
