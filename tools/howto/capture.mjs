// Records the real shop in the real extension for the how-to video: opens it, tries clothes on, picks a size, buys (confirm, then
// bought with Undo), buys an outfit and a garden, then screenshots the pod by day and by night.
// Usage: node tools/howto/capture.mjs <out-dir>   (needs Playwright with Chromium)
// Writes <out-dir>/shots/*.png, shots/preview-*.png (the pixel-perfect try-on screen) and boxes.json (where things are, for taps).
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ext = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'extension');
const out = join(process.argv[2] || 'dist/howto', 'shots');
await mkdir(out, { recursive: true });

const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true, viewport: { width: 468, height: 600 }, deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
const base = `chrome-extension://${new URL(sw.url()).host}/`;
await sw.evaluate(async () => { for (let i = 0; i < 50 && !(await chrome.storage.local.get('bubby')).bubby; i++) await new Promise(r => setTimeout(r, 100)); });
// A grown Daisy Leafling with plenty of points and only the gift bow (so every purchase is made in the real UI)
await sw.evaluate(async () => {
  const S = (await chrome.storage.local.get('bubby')).bubby, now = Date.now(), d = new Date();
  Object.assign(S, { name: 'Mochi', hatchedAt: now - 5 * 86400e3, hunger: 4, happy: 4, poops: [], sick: false, disease: null, doses: 0, call: null, asleep: false, lights: true, paused: false, ended: null, mistakes: 0, discipline: 100, awakeT: 3600,
    stage: 'adult', variant: 'daisy', race: 'leafling', seedRace: 'leafling', weight: 24, age: 5 * 86400, stageT: 3600, points: 1500, streak: 3, streakMs: 3,
    lastCheckIn: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, ach: { shopper: true, dex6: true, dex12: true, star: true },
    persona: { axes: { energy: 2, appetite: 0, manners: 2, nerve: 1, health: 0 }, quirks: ['cuddlebug', 'songbird'], known: { q: 1, axes: ['energy'] } }, journal: [],
    wardrobe: { owned: { petalbow: ['S', 'M', 'L', 'XL'], meadow: ['*'], pot: ['*'] }, equip: { head: 'petalbow', face: null, neck: null, body: null },
      home: { ground: 'meadow', sky: null, back: null, centre: 'pot', floor: null, path: null, ambient: null }, news: {} } });
  Object.assign(S.cfg, { look: 'toy', bed: 3 * 60, wake: 4 * 60 });   // bedtime in the small hours, so Bubby stays awake all day
  S.lastT = now; S.lastSeenAt = now; S.seenSeq = S.evSeq; S.notifiedSeq = S.evSeq;
  await chrome.storage.local.set({ bubby: S });
});
const p = await ctx.newPage();
await p.setViewportSize({ width: 468, height: 600 });
await p.goto(base + 'popup/popup.html'); await p.waitForSelector('#app'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1000);
const boxes = {};
const wait = ms => p.waitForTimeout(ms);
const rel = async (sel, root) => { const a = await p.locator(sel).first().boundingBox(), b = await p.locator(root).boundingBox(); return { x: (a.x - b.x) * 2, y: (a.y - b.y) * 2, w: a.width * 2, h: a.height * 2 }; };   // in screenshot pixels
const shot = async (name, root) => { await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.locator(root).screenshot({ path: join(out, name + '.png') }); };
const preview = async name => { const d = await p.evaluate(() => document.getElementById('clScene').toDataURL()); await writeFile(join(out, `preview-${name}.png`), Buffer.from(d.split(',')[1], 'base64')); };
const card = id => `article.cl-item[data-id="${id}"]`;
const scrollTo = async id => { await p.evaluate(id => { const b = document.getElementById('shopBody'), c = document.querySelector(`article.cl-item[data-id="${id}"]`), st = document.querySelector('.cl-stage');
  b.scrollTop = c.offsetTop - b.offsetTop - st.offsetHeight - 6; }, id); await wait(250); };
// buy: tap Buy, then tap again to confirm (the real flow); shoot the in-between states if asked
async function buy(id, { confirmShot, boughtShot, name } = {}) {
  await scrollTo(id);
  const btn = `${card(id)} .cl-buy`;
  if (name) boxes[name + '-card'] = await rel(card(id), '#viewShop');
  await p.click(btn); await wait(250);
  if (confirmShot) { boxes[confirmShot + '-btn'] = await rel(btn, '#viewShop'); await shot(confirmShot, '#viewShop'); }
  await p.click(btn); await wait(450);
  if (boughtShot) { boxes[boughtShot + '-undo'] = await rel('[data-undo]', '#viewShop'); await shot(boughtShot, '#viewShop'); }
}

// 1. the pod, then the shop opens
boxes.shopBtn = await rel('#btnShopPhoto', '.pdev');
await shot('pod-start', '.pdev');
await p.click('#btnShopPhoto'); await wait(500);
boxes.seg = { clothes: await rel('[data-sub="clothes"]', '#viewShop'), garden: await rel('[data-sub="garden"]', '#viewShop') };
await shot('shop-open', '#viewShop');
// 2. clothes: the try-on screen with the gift bow
await p.click('[data-sub="clothes"]'); await wait(500);
boxes.stage = await rel('.cl-stage', '#viewShop'); boxes.scene = await rel('#clScene', '#viewShop');
await shot('clothes', '#viewShop'); await preview('bow');
await scrollTo('petalbow'); boxes.bowCard = await rel(card('petalbow'), '#viewShop'); await shot('clothes-bow', '#viewShop');   // the free bow's card, just under the try-on screen
// 3. the sizes: the heart sweater card with its four sizes
await scrollTo('sweater');
await p.click(`${card('sweater')} .cl-size[data-size="L"]`); await wait(350);
boxes.sizesCard = await rel(card('sweater'), '#viewShop'); boxes.sizes = await rel(`${card('sweater')} .cl-sizes`, '#viewShop');
boxes.sizeChips = {}; for (const s of ['S', 'M', 'L', 'XL']) boxes.sizeChips[s] = await rel(`${card('sweater')} .cl-size[data-size="${s}"]`, '#viewShop');
await shot('sizes', '#viewShop');
// 4. the purchase: confirm, then bought with Undo
await buy('sweater', { confirmShot: 'confirm', boughtShot: 'bought', name: 'sweater' });
await preview('sweater');
// 5. accessories, bought in the real UI one after another
await buy('hearts'); await preview('hearts'); await shot('acc-hearts', '#viewShop');
await buy('bowtie'); await preview('bowtie');
await buy('crown'); await preview('crown'); await shot('acc-crown', '#viewShop');
// 6. the garden
await p.click('[data-sub="garden"]'); await wait(500);
await shot('garden', '#viewShop'); await preview('garden0');
await buy('bunting'); await preview('bunting');
await buy('tree'); await preview('tree');
await buy('lantern'); await preview('lantern');
await buy('fireflies'); await preview('fireflies'); await shot('garden-done', '#viewShop');
await writeFile(join(out, '..', 'boxes.json'), JSON.stringify(boxes, null, 1));
// 7. back to Bubby: the whole look by day, then with the lights off
await p.keyboard.press('Escape'); await wait(800);
await shot('pod-day', '.pdev');
await p.keyboard.press('l'); await wait(1200);
await shot('pod-night', '.pdev');
const st = await sw.evaluate(async () => { const S = (await chrome.storage.local.get('bubby')).bubby; return { points: S.points, equip: S.wardrobe.equip, home: S.wardrobe.home }; });
console.log(JSON.stringify(st));
await ctx.close();
