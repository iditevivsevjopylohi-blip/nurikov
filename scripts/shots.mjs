// Screenshot checker. Start the dev server first (npm run dev), then:
//   npm run shots            → all scenarios
//   npm run shots -- design  → only scenarios whose name contains "design"
// Pictures go to ./shots/. Also reports console errors and animation frame times.

import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = process.env.SITE_URL || 'http://localhost:5173/';
const filter = process.argv[2] || '';
const outDir = fileURLToPath(new URL('../shots/', import.meta.url));
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
const DESKTOP = { width: 1440, height: 900 };
const DESIGN = { width: 1440, height: 956 };
const PHONE = { width: 390, height: 844 };
const wait = ms => new Promise(r => setTimeout(r, ms));

async function open(viewport, { dark = false, reduce = false, touch = false, path = '' } = {}) {
  const ctx = await browser.newContext({
    viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch,
    colorScheme: dark ? 'dark' : 'light', reducedMotion: reduce ? 'reduce' : 'no-preference',
  });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') console.log('  console error:', m.text()); });
  page.on('pageerror', e => console.log('  PAGE ERROR:', e.message));
  await page.goto(BASE + path);
  await page.evaluate(() => document.fonts.ready);
  await wait(500);
  return { ctx, page };
}
const shot = (page, name, clip) => page.screenshot({ path: outDir + name + '.png', clip });
const STACK_CLIP = { x: 400, y: 140, width: 520, height: 600 };
const press = async (page, id) => { await page.focus(`[data-id="${id}"]`); await page.keyboard.press('Enter'); };
// a point on the visible strip of a folder (its left edge, half way down)
async function strip(page, id) {
  return page.evaluate(id => {
    const r = document.querySelector(`[data-id="${id}"] .card-body`).getBoundingClientRect();
    return { x: r.left + 10, y: r.top + r.height * 0.5 };
  }, id);
}
async function frameStats(page, ms) {
  return page.evaluate(ms => new Promise(res => {
    const d = []; let last = performance.now(); const end = last + ms;
    const tick = t => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(tick); else {
      d.sort((a, b) => a - b);
      res({ frames: d.length, avg: +(ms / d.length).toFixed(2), p95: +d[Math.floor(d.length * 0.95)].toFixed(2), worst: +d[d.length - 1].toFixed(2) });
    } };
    requestAnimationFrame(tick);
  }), ms);
}

const scenarios = {
  async design() {
    const { ctx, page } = await open(DESIGN);
    await page.mouse.move(1430, 950);
    await shot(page, 'design-initial');
    for (const id of ['links', 'dni', 'about', 'commissions']) {
      await press(page, id); await wait(2900);
      await page.mouse.move(1430, 950);
      await shot(page, 'design-raised-' + id);
    }
    await ctx.close();
  },
  async desktop() {
    const { ctx, page } = await open(DESKTOP);
    await shot(page, 'desktop-initial');
    const p = await strip(page, 'commissions');
    await page.mouse.click(p.x, p.y);
    const stats = await frameStats(page, 2400);   // measured with no screenshots running
    console.log('  frame times during snake trip (ms):', stats);
    await page.mouse.move(1400, 880);
    // a second trip, photographed every 280ms
    await press(page, 'dni');
    for (let i = 1; i <= 7; i++) { await wait(280); await shot(page, 'desktop-snake-' + i, STACK_CLIP); }
    await wait(1200);
    await page.mouse.click(p.x, p.y);
    await wait(2800);
    await page.mouse.move(p.x + 4, p.y + 40);
    await wait(400); await shot(page, 'desktop-hover');
    await ctx.close();
  },
  async open() {
    for (const [name, path] of [['desktop-open-blank', ''], ['desktop-open-demo', '?demo']]) {
      const { ctx, page } = await open(DESKTOP, { path });
      await press(page, 'links'); await wait(300);
      await press(page, 'links');
      await wait(300); await shot(page, name + '-mid');
      await wait(700); await shot(page, name + '-links');
      if (path) {
        for (const id of ['about', 'dni', 'commissions']) {
          await page.keyboard.press('Escape'); await wait(700);
          await press(page, id); await wait(2900); await press(page, id); await wait(900);
          await shot(page, name + '-' + id);
        }
        console.log('  hash after open:', await page.evaluate(() => location.hash));
        await page.keyboard.press('Escape'); await wait(800);
        console.log('  hash after close:', JSON.stringify(await page.evaluate(() => location.hash)),
          'focus on:', await page.evaluate(() => document.activeElement?.dataset?.id));
        await shot(page, name + '-closed');
      }
      await ctx.close();
    }
  },
  async deeplink() {
    const { ctx, page } = await open(DESKTOP, { path: '?demo#about' });
    await wait(300); await shot(page, 'deeplink-about');
    await ctx.close();
  },
  async phone() {
    const { ctx, page } = await open(PHONE, { touch: true, path: '?demo' });
    await shot(page, 'phone-initial');
    const p = await strip(page, 'about');
    await page.touchscreen.tap(p.x, p.y);
    await wait(900); await shot(page, 'phone-snake');
    await wait(2000); await shot(page, 'phone-raised-about');
    await page.touchscreen.tap(p.x, p.y);
    await wait(700); await shot(page, 'phone-sheet-about');
    await page.tap('#panel-close'); await wait(700);
    await press(page, 'commissions'); await wait(2900); await press(page, 'commissions'); await wait(700);
    await shot(page, 'phone-sheet-commissions');
    const sizes = await page.evaluate(() => [...document.querySelectorAll('.card')].map(g => {
      const r = g.querySelector('.card-body').getBoundingClientRect(); return [g.dataset.id, Math.round(r.left)];
    }));
    console.log('  phone folder left edges (px):', JSON.stringify(sizes));
    await ctx.close();
  },
  async dark() {
    const { ctx, page } = await open(DESKTOP, { dark: true, path: '?demo' });
    await shot(page, 'dark-initial');
    await press(page, 'dni'); await wait(2900);
    await shot(page, 'dark-raised-dni');
    await press(page, 'dni'); await wait(900);
    await shot(page, 'dark-open-dni');
    await ctx.close();
    const ph = await open(PHONE, { dark: true, touch: true, path: '?demo#links' });
    await wait(500); await shot(ph.page, 'dark-phone-links');
    await ph.ctx.close();
  },
  async reduce() {
    const { ctx, page } = await open(DESKTOP, { reduce: true });
    await press(page, 'about'); await wait(100);
    await shot(page, 'reduce-about-instant');
    await ctx.close();
  },
};

for (const [name, run] of Object.entries(scenarios)) {
  if (filter && !name.includes(filter)) continue;
  console.log('▶', name);
  await run();
}
await browser.close();
console.log('done →', outDir);
