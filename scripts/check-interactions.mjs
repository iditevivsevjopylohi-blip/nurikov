// Quick behaviour checks: name tag drag + spring back, keyboard, dialog focus trap.
import { chromium } from 'playwright';
const BASE = process.env.SITE_URL || 'http://localhost:5173/';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on('pageerror', e => errors.push(e.message));
await p.goto(BASE + '?demo');
await p.evaluate(() => document.fonts.ready);
const tagPos = () => p.evaluate(() => document.getElementById('tag').getAttribute('transform'));

// drag the name tag 300px to the right: rubber band keeps it close, then it springs back
const box = await p.evaluate(() => { const r = document.querySelector('.tag-box').getBoundingClientRect(); return { x: r.x + 60, y: r.y + 20 }; });
const before = await tagPos();
await p.mouse.move(box.x, box.y); await p.mouse.down(); await p.mouse.move(box.x + 300, box.y + 40, { steps: 10 });
const during = await tagPos();
await p.mouse.up(); await p.waitForTimeout(1500);
console.log('tag  before:', before, '| while dragged 300px:', during, '| 1.5s after release:', await tagPos());

// keyboard: Tab reaches the first folder, arrows move between folders
await p.goto(BASE + '?demo'); await p.waitForTimeout(400);
await p.keyboard.press('Tab');
const first = await p.evaluate(() => document.activeElement.dataset.id);
await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
const third = await p.evaluate(() => document.activeElement.dataset.id);
console.log('Tab focuses:', first, '| two ArrowRights:', third);

// Space raises DNI, Enter opens it once the snake lands; focus goes into the dialog
await p.keyboard.press(' '); await p.keyboard.press('Enter');
await p.waitForTimeout(3200);
console.log('dialog open:', await p.evaluate(() => !document.getElementById('panel').hidden),
  '| focus on:', await p.evaluate(() => document.activeElement.id), '| hash:', await p.evaluate(() => location.hash));
// Tab cycles inside the dialog only
const seen = [];
for (let i = 0; i < 4; i++) { await p.keyboard.press('Tab'); seen.push(await p.evaluate(() => document.getElementById('panel').contains(document.activeElement))); }
console.log('focus stays in dialog over 4 Tabs:', seen.every(Boolean));
await p.keyboard.press('Escape'); await p.waitForTimeout(800);
console.log('after Esc → open:', await p.evaluate(() => !document.getElementById('panel').hidden), '| focus back on:', await p.evaluate(() => document.activeElement.dataset.id));

// clicking the dimmed stack closes an open folder
await p.goto(BASE + '#links'); await p.waitForTimeout(600);
await p.mouse.click(200, 450); await p.waitForTimeout(800);
console.log('click on canvas closes panel:', await p.evaluate(() => document.getElementById('panel').hidden));
console.log('page errors:', errors.length ? errors : 'none');
await b.close();
