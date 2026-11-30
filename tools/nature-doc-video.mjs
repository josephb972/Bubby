// Funny TikTok #3 for the clothes update: "PLANET COZY", a deadpan nature documentary about the Bubbies' new clothes.
// A solemn narrator describes a mushroom putting a hat on its hat, a flame in a scarf, a tortoise that started dressing on Tuesday,
// a rare star that won't take its sunglasses off, and a daisy that discovered accessories. Then: why clothes come in four sizes.
// The game's own art code draws every Bubby and garment, and the outro is a screenshot of the real popup.
// The dramatic string score and the sound gags are generated here.
// Usage: node tools/nature-doc-video.mjs   (needs Playwright with Chromium, and ffmpeg)
//   → dist/nature-doc/bubby-nature-doc-tiktok.mp4         1080×1920, 30 fps, -14 LUFS, with the score
//     dist/nature-doc/bubby-nature-doc-tiktok-sfx-only.mp4  the same picture with the sound gags only (add a trending sound)
//     dist/nature-doc/cover.jpg
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openPage, repo } from './lib/page.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = join(repo, 'dist', 'nature-doc'), ext = join(repo, 'extension');
await mkdir(out, { recursive: true });
const FPS = 30;
// Five species of 3.2 s each, then the sizes, then the outro
const T = { sc: [2.4, 5.6, 8.8, 12.0, 15.2], sizes: 18.4, cta: 21.6, end: 25 };
const SPECIES = [
  { race: 'shroomling', name: 'SHROOMLING', latin: 'Boletus adorabilis', sky: 0, a: ['Here we see a mushroom', 'attempting a hat.'], b: ['On top of its hat.'], bAt: 1.7,
    pieces: [['head', 'beanie', 1.0]] },
  { race: 'emberling', name: 'EMBERLING', latin: 'Flammula snugglis', sky: 1, a: ['The Emberling has', 'chosen a scarf.'], b: ['Experts are… concerned.'], bAt: 1.8,
    pieces: [['neck', 'scarf', .9]] },
  { race: 'mossback', name: 'MOSSBACK', latin: 'Testudo cozyus', sky: 2, a: ['The Mossback is getting', 'ready for the evening.'], b: ['It started dressing', 'on Tuesday.'], bAt: 1.45, c: ['…it’s done.'], cAt: 2.65,
    pieces: [['neck', 'bowtie', 2.55]] },
  { race: 'starling', name: 'RARE STARLING', latin: 'Stella rarissima', sky: 3, a: ['The rare Starling.', 'Seldom seen in the wild.'], b: ['It has not been seen', 'without them since.'], bAt: 1.7,
    pieces: [['face', 'shades', 1.0]] },
  { race: 'leafling', name: 'DAISY LEAFLING', latin: 'Bellis bubbyensis', sky: 4, a: ['The Daisy has discovered', 'accessories.'], b: ['There is no going back.'], bAt: 1.95,
    pieces: [['head', 'petalbow', .8], ['face', 'hearts', 1.25], ['body', 'sweater', 1.7], ['neck', 'bowtie', 2.15], ['head', 'crown', 2.6]] },
];

/* ---------- 1. A real screenshot of the popup (a Shroomling in a crown) for the outro ---------- */
console.log('capturing the real popup…');
let podShot;
{
  const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true, viewport: { width: 468, height: 600 }, deviceScaleFactor: 2,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const base = `chrome-extension://${new URL(sw.url()).host}/`;
  await sw.evaluate(async () => { for (let i = 0; i < 50 && !(await chrome.storage.local.get('bubby')).bubby; i++) await new Promise(r => setTimeout(r, 100)); });
  await sw.evaluate(async () => {
    const S = (await chrome.storage.local.get('bubby')).bubby, now = Date.now(), d = new Date(), ALL = ['S', 'M', 'L', 'XL'];
    Object.assign(S, { name: 'Morel', hatchedAt: now - 5 * 86400e3, hunger: 4, happy: 4, poops: [], sick: false, disease: null, doses: 0, call: null, asleep: false, lights: true, paused: false, ended: null, mistakes: 0, discipline: 100, awakeT: 3600,
      stage: 'adult', variant: 'daisy', race: 'shroomling', seedRace: 'shroomling', weight: 24, age: 5 * 86400, stageT: 3600, points: 240, streak: 3, streakMs: 3,
      lastCheckIn: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      persona: { axes: { energy: 0, appetite: 2, manners: 1, nerve: -2, health: 0 }, quirks: ['neat-freak', 'bookworm'], known: { q: 1, axes: ['appetite'] } }, journal: [],
      wardrobe: { owned: { petalbow: ALL, beanie: ALL, crown: ALL, meadow: ['*'], pot: ['*'], tree: ['*'], flowerbed: ['*'] }, equip: { head: 'beanie', face: null, neck: null, body: null },
        home: { ground: 'meadow', centre: 'pot', back: 'tree', floor: 'flowerbed' }, news: {} } });
    Object.assign(S.cfg, { look: 'toy', bed: 22 * 60, wake: 8 * 60 });
    S.lastT = now; S.lastSeenAt = now; S.seenSeq = S.evSeq; S.notifiedSeq = S.evSeq;
    await chrome.storage.local.set({ bubby: S });
  });
  const p = await ctx.newPage();
  await p.setViewportSize({ width: 468, height: 600 });
  await p.goto(base + 'popup/popup.html'); await p.waitForSelector('#app'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
  podShot = 'data:image/png;base64,' + (await p.locator('.pdev').screenshot()).toString('base64');
  await ctx.close();
}

/* ---------- 2. The score: slow strings, timpani, a harp, and the sound gags ---------- */
console.log('composing the documentary score…');
const SR = 44100, N = Math.ceil(T.end * SR);
const music = new Float32Array(N), sfx = new Float32Array(N);
const midi = m => 440 * 2 ** ((m - 69) / 12);
let seed = 5; const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
// A string section: a few detuned voices, each a few harmonics, with a slow swell and vibrato
function strings(buf, at, dur, m, vol = .05) {
  const s0 = Math.floor(at * SR), n = Math.floor((dur + .5) * SR), f = midi(m);
  for (let i = 0; i < n && s0 + i < N; i++) {
    const t = i / SR, env = Math.min(1, t / .9) * (t > dur ? Math.max(0, 1 - (t - dur) / .5) : 1), vib = 1 + .0035 * Math.sin(t * 5.2);
    let v = 0;
    for (const d of [-.004, 0, .004]) for (let h = 1; h <= 4; h++) v += Math.sin(2 * Math.PI * f * (1 + d) * vib * h * t) / h ** 1.3;
    buf[s0 + i] += v * env * vol * .45;
  }
}
function lead(buf, at, dur, m, vol = .08) {   // a lone violin: sine and a few quiet overtones, with vibrato
  const s0 = Math.floor(at * SR), n = Math.floor((dur + .3) * SR), f = midi(m);
  for (let i = 0; i < n && s0 + i < N; i++) {
    const t = i / SR, env = Math.min(1, t / .12) * (t > dur ? Math.max(0, 1 - (t - dur) / .3) : 1), vib = 1 + .006 * Math.sin(t * 5.6) * Math.min(1, t / .4);
    buf[s0 + i] += (Math.sin(2 * Math.PI * f * vib * t) + .4 * Math.sin(4 * Math.PI * f * vib * t) + .15 * Math.sin(6 * Math.PI * f * vib * t)) * env * vol;
  }
}
function pluck(buf, at, m, vol = .1) {        // a harp
  const s0 = Math.floor(at * SR), n = Math.floor(1.1 * SR), f = midi(m);
  for (let i = 0; i < n && s0 + i < N; i++) { const t = i / SR; buf[s0 + i] += (Math.sin(2 * Math.PI * f * t) + .3 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 8)) * Math.exp(-t * 3.2) * Math.min(1, t / .003) * vol; }
}
function timp(buf, at, vol = .3, f0 = 95) {   // a timpani hit: a falling sine and a thump
  const s0 = Math.floor(at * SR), n = Math.floor(.9 * SR); let ph = 0;
  for (let i = 0; i < n && s0 + i < N; i++) { const t = i / SR; ph += (f0 * (.62 + .38 * Math.exp(-t * 7))) / SR; buf[s0 + i] += Math.sin(ph * 2 * Math.PI) * Math.exp(-t * 4.5) * Math.min(1, t / .004) * vol; }
}
function tone(buf, at, dur, f, vol, { to = null, wave = 'sine', a = .008, r = .06, vib = 0 } = {}) {
  const s0 = Math.floor(at * SR), n = Math.floor((dur + r) * SR); let ph = 0;
  for (let i = 0; i < n && s0 + i < N; i++) {
    const t = i / SR, fr = (to ? f * (to / f) ** Math.min(1, t / dur) : f) * (1 + vib * Math.sin(t * 38));
    ph = (ph + fr / SR) % 1;
    const v = wave === 'sine' ? Math.sin(ph * 2 * Math.PI) : wave === 'tri' ? 4 * Math.abs(ph - .5) - 1 : noise();
    buf[s0 + i] += v * Math.min(1, t / a) * (t > dur ? Math.max(0, 1 - (t - dur) / r) : 1) * vol;
  }
}
function tick(buf, at, vol, dur = .05) { const s0 = Math.floor(at * SR), n = Math.floor(dur * SR); let prev = 0; for (let i = 0; i < n && s0 + i < N; i++) { const nz = noise(); buf[s0 + i] += (nz - prev * .5) * Math.exp(-(i / SR) * 70) * vol; prev = nz; } }
// Dm – Bb – Gm – A – D: a noble, slightly too serious progression, resolving to a big D major at the end
const PROG = [[0, [38, 50, 53, 57]], [5, [34, 46, 50, 53]], [10, [31, 43, 46, 50]], [15, [33, 45, 49, 52]], [20, [38, 50, 54, 57]]];
PROG.forEach(([t0, c], i) => c.forEach(m => strings(music, t0, i === 4 ? 5.2 : 5.2, m, m < 40 ? .08 : .05)));
// a lone violin theme, regal and a little pompous
[[2.4, 3.2, 74], [3.6, 1.6, 77], [5.6, 2.8, 79], [8.8, 3.0, 77], [12.0, 2.4, 74], [14.6, 2.4, 73], [16.0, 2.0, 76], [18.4, 3.2, 79], [21.6, 3.2, 81]].forEach(([t, d, m]) => lead(music, t, d, m, .07));
[0, 5, 10, 15, 20].forEach(t => timp(music, t, .22, 70));
for (let k = 0; k < 14; k++) pluck(music, 21.6 + k * .22, [74, 78, 81, 86, 81, 78][k % 6], .06);   // a harp arpeggio under the outro
// birds at dawn
[.5, .75, 1.55, 1.8].forEach((t, i) => tone(sfx, t, .07, 2400 + i * 200, .035, { to: 3200 }));
timp(sfx, 0, .35); timp(sfx, T.sc[0], .35);
const pop = (at, k = 0) => { tone(sfx, at, .1, 420 + k * 70, .1, { to: 1200 + k * 120 }); tick(sfx, at, .1, .1); };
const sparkles = (at, notes, step = .06, vol = .06) => notes.forEach((m, i) => pluck(sfx, at + i * step, m, vol));
// 1 Shroomling: a pop, then two dramatic thumps for "on top of its hat"
pop(T.sc[0] + 1.0); sparkles(T.sc[0] + 1.05, [86, 90, 93]);
timp(sfx, T.sc[0] + 1.7, .45, 80); timp(sfx, T.sc[0] + 1.95, .5, 65);
// 2 Emberling: a pop, then a sad trombone for "concerned"
pop(T.sc[1] + .9, 1);
tone(sfx, T.sc[1] + 1.8, .3, 262, .13, { to: 247, wave: 'tri', r: .04 }); tone(sfx, T.sc[1] + 2.1, .3, 247, .13, { to: 233, wave: 'tri', r: .04 });
tone(sfx, T.sc[1] + 2.4, .3, 233, .13, { to: 220, wave: 'tri', r: .04 }); tone(sfx, T.sc[1] + 2.7, .5, 220, .13, { to: 147, wave: 'tri', vib: .03, r: .12 });
// 3 Mossback: a slow clock that ticks, then a ding
for (let k = 0; k < 4; k++) tick(sfx, T.sc[2] + 1.5 + k * .27, .13, .06);
pop(T.sc[2] + 2.55, 2); pluck(sfx, T.sc[2] + 2.55, 88, .12); pluck(sfx, T.sc[2] + 2.6, 95, .1);
// 4 Starling: a pop and a cool low "bwomp"
pop(T.sc[3] + 1.0, 3); tone(sfx, T.sc[3] + 1.0, .5, 170, .12, { to: 85, wave: 'tri' }); sparkles(T.sc[3] + 1.2, [93, 97, 100, 105], .07, .06);
// 5 Daisy: the pops climb, then a crash for the crown
SPECIES[4].pieces.forEach(([, , t], k) => { pop(T.sc[4] + t, k); });
timp(sfx, T.sc[4] + 1.95, .45, 70); timp(sfx, T.sc[4] + 2.6, .4, 60); sparkles(T.sc[4] + 2.6, [79, 83, 86, 91, 95, 98], .05, .08);
// sizes and outro
for (let k = 0; k < 4; k++) { pop(T.sizes + .7 + k * .45, k); sparkles(T.sizes + .74 + k * .45, [88 + k, 93 + k], .06, .06); }
sparkles(T.cta, [74, 78, 81, 86, 90, 93], .09, .1);
function wav(buf) {
  let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const g = peak ? .89 / peak : 1, b = Buffer.alloc(44 + buf.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + buf.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(buf.length * 2, 40);
  for (let i = 0; i < buf.length; i++) b.writeInt16LE(Math.round(Math.tanh(buf[i] * g * 1.1) * 32000), 44 + i * 2);
  return b;
}
const full = new Float32Array(N); for (let i = 0; i < N; i++) full[i] = music[i] * .85 + sfx[i];
await writeFile(join(out, 'audio-full.wav'), wav(full));
await writeFile(join(out, 'audio-sfx.wav'), wav(sfx));

/* ---------- 3. The frames ---------- */
console.log('rendering frames…');
const { page, errors, close } = await openPage();
await page.setViewportSize({ width: 1080, height: 1920 });
await page.evaluate(async ({ T, SPECIES, podShot }) => {
  const st = document.createElement('style');
  st.textContent = ['fredoka-latin-600-normal:Fredoka:600', 'nunito-latin-700-normal:Nunito:700'].map(s => { const [f, n, w] = s.split(':'); return `@font-face{font-family:${n};font-weight:${w};src:url(/fonts/${f}.woff2)}`; }).join('');
  document.head.appendChild(st);
  await Promise.all(['600 80px Fredoka', '700 40px Nunito'].map(f => document.fonts.load(f)));
  const { wornSprite, PAD } = await import('/art/sprites.js');
  const img = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; });
  const POD = await img(podShot);
  const W = 1080, H = 1920, C = document.createElement('canvas'); C.width = W; C.height = H; document.body.appendChild(C);
  const x = C.getContext('2d');
  const SERIF = '"Georgia", "Liberation Serif", "DejaVu Serif", "Times New Roman", serif';
  const INK = '#3b2f2a', CREAM = '#fff6e6', GOLD = '#ffd27a';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), k01 = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const outQ = t => 1 - (1 - t) ** 3, back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };
  const SKIES = [['#ff9e7a', '#ffd9a8', '#f3e3b0'], ['#8fd0ff', '#dff3ff', '#f4f0d0'], ['#b25fb8', '#ff9d7a', '#ffd59a'], ['#141a45', '#34357a', '#6a5a9a'], ['#ffb3c8', '#ffe1c8', '#fff3d6']];
  const HILLS = [['#7c9a55', '#587a3f'], ['#6fb35e', '#4f9a46'], ['#5f6f3a', '#3f4f2a'], ['#1f3b4a', '#14283a'], ['#8cc27a', '#6aa862']];
  function sky(si, t, night) {
    const s = SKIES[si], g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, s[0]); g.addColorStop(.5, s[1]); g.addColorStop(1, s[2]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (night) for (let i = 0; i < 70; i++) { const px = (i * 157) % W, py = (i * 89) % 900; if (((t * 1.4 + i * .37) | 0) % 3) { x.fillStyle = '#fff6c8'; x.fillRect(px, py, 5, 5); } }
    else { x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(780, 420 + Math.sin(t * .3) * 6, 120, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(780, 420, 170, 0, 7); x.fill(); }
    if (!night) { x.fillStyle = 'rgba(255,255,255,.5)'; for (const [i, cy] of [[0, 560], [1, 800]]) for (const [dx, r] of [[-70, 60], [0, 80], [80, 58]]) { x.beginPath(); x.arc(((t * (10 + i * 7) + i * 500) % (W + 400)) - 200 + dx, cy, r, 0, 7); x.fill(); } }
  }
  function hills(si, t, gy) {
    const [c1, c2] = HILLS[si];
    for (const [off, col, amp, base] of [[0, c1, 40, gy - 40], [2, c2, 28, gy + 12]]) {
      x.fillStyle = col; x.beginPath(); x.moveTo(0, H);
      for (let px = 0; px <= W; px += 20) x.lineTo(px, base + Math.sin(px * .004 + off) * amp);
      x.lineTo(W, H); x.closePath(); x.fill();
    }
    x.strokeStyle = c2; x.lineWidth = 5; x.lineCap = 'round';                       // grass blades swaying
    for (let px = 0; px < W; px += 34) { const by = gy + 12 + Math.sin(px * .004 + 2) * 28, sw = Math.sin(t * 1.6 + px * .05) * 7; x.beginPath(); x.moveTo(px, by + 24); x.quadraticCurveTo(px + sw * .5, by - 8, px + sw, by - 30); x.stroke(); }
  }
  function motes(t) { x.fillStyle = 'rgba(255,240,200,.55)'; for (let i = 0; i < 24; i++) { const px = (i * 181 + Math.sin(t * .6 + i) * 30) % W, py = H - ((t * 30 + i * 140) % (H + 100)); x.beginPath(); x.arc(px, py, 3 + i % 3, 0, 7); x.fill(); } }
  function vignetteGrain(f) {
    const g = x.createRadialGradient(W / 2, H / 2, 480, W / 2, H / 2, 1250); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,10,0,.5)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.1)'; for (let i = 0; i < 260; i++) { const h = Math.sin(f * 12.9898 + i * 78.233) * 43758.5453; const px = ((h - Math.floor(h)) * W) | 0, h2 = Math.sin(f * 4.1 + i * 12.7) * 9631.2, py = ((h2 - Math.floor(h2)) * H) | 0; x.fillRect(px, py, 3, 3); }
    x.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 160; i++) { const h = Math.sin(f * 7.7 + i * 31.7) * 2754.3; const px = ((h - Math.floor(h)) * W) | 0, h2 = Math.sin(f * 2.3 + i * 5.1) * 1234.5, py = ((h2 - Math.floor(h2)) * H) | 0; x.fillRect(px, py, 3, 3); }
  }
  function heart(cx, cy, s, fill, stroke) { x.save(); x.translate(cx, cy); x.scale(s / 30, s / 30); x.beginPath(); x.moveTo(0, 10); x.bezierCurveTo(-34, -12, -16, -32, 0, -14); x.bezierCurveTo(16, -32, 34, -12, 0, 10); x.closePath(); if (stroke) { x.lineWidth = 7; x.lineJoin = 'round'; x.strokeStyle = stroke; x.stroke(); } x.fillStyle = fill; x.fill(); x.restore(); }
  function sparkle(cx, cy, s, col, rot = 0) { x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = col; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * .22 : s; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); x.restore(); }
  function poof(cx, cy, age, s = 1) {
    if (age < 0 || age > .7) return;
    const p = age / .7, cols = ['#fff', '#ffe9b8', '#ffd0a8', '#fff3a8'];
    x.save(); x.globalAlpha = 1 - p;
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + age, r = (30 + 150 * outQ(p)) * s; x.fillStyle = cols[i % 4]; x.beginPath(); x.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .8, (22 - 14 * p) * s, 0, 7); x.fill(); }
    for (let i = 0; i < 4; i++) sparkle(cx + Math.cos(i * 1.57 + 1) * 180 * outQ(p) * s, cy + Math.sin(i * 1.57 + 1) * 140 * outQ(p) * s, 24 * (1 - p) * s, '#fff', age * 3);
    x.restore();
  }
  function bubby(race, stage, opts, cx, ground, sc, { squash = 1 } = {}) {
    const spr = wornSprite(stage, { race, ...opts });
    x.save(); x.imageSmoothingEnabled = false; x.translate(cx, ground); x.scale(1 / squash, squash);
    x.drawImage(spr, -24 * sc, -(48 + PAD) * sc + 2 * sc, 48 * sc, (48 + PAD) * sc);
    x.restore();
  }
  function shadow(cx, cy, w) { x.save(); x.fillStyle = 'rgba(40,30,10,.3)'; x.beginPath(); x.ellipse(cx, cy, w, w * .15, 0, 0, 7); x.fill(); x.restore(); }
  // The narrator's subtitle: serif italics, white, with a dark outline
  function narrate(lines, cy, k = 1, size = 58) {
    x.save(); x.translate(W / 2, cy); x.scale(k, k); x.font = `italic 600 ${size}px ${SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    lines.forEach((l, i) => { const y = (i - (lines.length - 1) / 2) * (size * 1.25); x.lineWidth = 14; x.strokeStyle = 'rgba(20,10,0,.85)'; x.strokeText(l, 0, y + 4); x.fillStyle = CREAM; x.fillText(l, 0, y); });
    x.restore();
  }
  // The "channel" tag and the species name plate (a TV lower third, but at the top where TikTok leaves room)
  function channel() { x.save(); x.font = '600 38px Fredoka'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(20,10,0,.55)'; rr(52, 196, 392, 68, 12); x.fill(); x.fillStyle = GOLD; x.fillText('PLANET COZY', 78, 231); x.fillStyle = '#fff'; x.font = '700 24px Nunito'; x.fillText('HD', 384, 233); x.restore(); }
  function plate(name, latin, age) {
    const k = outQ(k01(age, .15, .6)); x.save(); x.translate((1 - k) * -700, 0);
    x.fillStyle = 'rgba(20,10,0,.62)'; rr(52, 300, 760, 150, 14); x.fill(); x.fillStyle = GOLD; x.fillRect(52, 300, 12, 150);
    x.font = '600 62px Fredoka'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(name, 96, 344);
    x.font = `italic 600 40px ${SERIF}`; x.fillStyle = '#ffe2b0'; x.fillText(latin, 96, 402);
    x.restore();
  }
  function logo(cx, cy, size) {
    x.save(); x.font = `600 ${size}px Fredoka`; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const a = x.measureText('Bub').width, w = a + x.measureText('by').width;
    x.lineWidth = size * .14; x.strokeStyle = '#fff'; x.strokeText('Bubby', cx - w / 2, cy); x.fillStyle = INK; x.fillText('Bub', cx - w / 2, cy); x.fillStyle = '#e0508a'; x.fillText('by', cx - w / 2 + a, cy); x.restore();
  }
  function watermark() {
    x.save(); x.font = '600 44px Fredoka'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,.88)'; rr(800, 196, 190, 68, 34); x.fill();
    const a = x.measureText('Bub').width; x.fillStyle = INK; x.fillText('Bub', 828, 231); x.fillStyle = '#e0508a'; x.fillText('by', 828 + a, 231); x.restore();
  }
  const GY = 1290;

  window.render = function (t, f) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.textAlign = 'left';
    if (t < T.sc[0]) {
      /* HOOK: the title card */
      sky(0, t, false); hills(0, t, GY); motes(t);
      const k = back(k01(t, 0, .4));
      x.save(); x.translate(W / 2, 500); x.scale(k, k);
      x.font = `600 44px ${SERIF}`; x.textAlign = 'center'; x.fillStyle = CREAM; x.letterSpacing = '12px'; x.lineWidth = 10; x.strokeStyle = 'rgba(20,10,0,.7)'; x.lineJoin = 'round'; x.strokeText('A WILDLIFE DOCUMENTARY', 0, -190); x.fillText('A WILDLIFE DOCUMENTARY', 0, -190);
      x.font = `600 200px ${SERIF}`; x.letterSpacing = '4px'; x.strokeStyle = 'rgba(20,10,0,.8)'; x.lineWidth = 26; x.strokeText('PLANET', 0, 0); x.strokeText('COZY', 0, 195); x.fillStyle = GOLD; x.fillText('PLANET', 0, 0); x.fillText('COZY', 0, 195);
      x.restore();
      x.letterSpacing = '0px';
      narrate(['Tonight: my pet’s', 'brand new clothes.'], 1470, k01(t, .6, .9));
      shadow(W / 2, GY + 16, 170);
      bubby('leafling', 'adult', { variant: 'daisy', mood: 'normal', blink: (t % 2.5) < .12, outfit: {} }, W / 2, GY + 10, 8);
      for (let i = 0; i < 4; i++) { const bx = ((t * 90 + i * 300) % (W + 200)) - 100, by = 360 + i * 34 + Math.sin(t * 5 + i) * 10; x.strokeStyle = 'rgba(40,30,10,.7)'; x.lineWidth = 5; x.beginPath(); x.moveTo(bx - 18, by - 6 * Math.sin(t * 9 + i)); x.quadraticCurveTo(bx - 8, by - 14, bx, by); x.quadraticCurveTo(bx + 8, by - 14, bx + 18, by - 6 * Math.sin(t * 9 + i)); x.stroke(); }
    } else if (t < T.sizes) {
      /* THE SPECIES */
      const i = Math.max(0, T.sc.findLastIndex(s => t >= s)), S = SPECIES[i], s0 = T.sc[i], age = t - s0, night = S.sky === 3;
      const zoom = 1 + .07 * k01(age, 0, 3.2);
      x.save(); x.translate(W / 2, 900); x.scale(zoom, zoom); x.translate(-W / 2, -900);
      sky(S.sky, t, night); hills(S.sky, t, GY); motes(t);
      const outfit = {}; for (const [slot, id, at] of S.pieces) if (age >= at) outfit[slot] = id;
      const idle = 1 + Math.sin(t * 2.4) * .012, look = Math.sin(t * .9 + i) > .6 ? 1 : Math.sin(t * .9 + i) < -.6 ? -1 : 0;
      for (const [, , at] of S.pieces) poof(W / 2, GY - 330, age - at, 1.1);
      shadow(W / 2, GY + 16, 210);
      bubby(S.race, 'adult', { variant: 'daisy', mood: 'normal', blink: (t % 2.6) < .12, look, outfit, fl: S.race === 'emberling' || S.race === 'starling' ? ((t * 3) | 0) % 2 : 0 }, W / 2, GY + 10, 11, { squash: idle });
      x.restore();
      vignetteGrain(f);
      channel(); watermark(); plate(S.name, S.latin, age);
      // the narrator, in up to three lines of dialogue
      const lines = S.c && age >= S.cAt ? S.c : age >= S.bAt ? S.b : S.a, at = S.c && age >= S.cAt ? S.cAt : age >= S.bAt ? S.bAt : .25;
      if (age >= .25) narrate(lines, 1470, .9 + .1 * back(k01(age, at, at + .2)));
      // gag overlays
      // the dressing progress sits above the tortoise's head, so it never hides the face
      if (S.race === 'mossback' && age > 1.4 && age < 3.2) { const done = age >= 2.55, pct = done ? 100 : Math.min(3, Math.floor((age - 1.4) * 3)); x.save(); x.fillStyle = 'rgba(20,10,0,.65)'; rr(290, 600, 500, 80, 40); x.fill(); x.font = '600 42px Fredoka'; x.fillStyle = done ? GOLD : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`dressing… ${pct}%`, 540, 641); x.restore(); }
      if (S.race === 'leafling' && age > .8) { const n = S.pieces.filter(([, , a]) => age >= a).length; x.save(); x.fillStyle = 'rgba(20,10,0,.65)'; rr(720, 490, 290, 150, 24); x.fill(); x.textAlign = 'center'; x.font = '600 32px Fredoka'; x.fillStyle = '#fff'; x.fillText('ACCESSORIES', 865, 528); x.font = '600 84px Fredoka'; x.fillStyle = GOLD; x.fillText(String(n), 865, 598); x.restore(); }
      if (S.race === 'emberling' && age > 1.8) { x.save(); x.font = '600 70px Fredoka'; x.fillStyle = '#ffb64a'; x.textAlign = 'center'; const w = Math.sin(age * 20) * 6; x.fillText('!', 250 + w, 800); x.fillText('!', 830 - w, 830); x.restore(); }
      // a dip to black between species, like a documentary dissolve
      const d = Math.min(age, 3.2 - age); if (d < .18) { x.fillStyle = `rgba(0,0,0,${(1 - d / .18) * .85})`; x.fillRect(0, 0, W, H); }
    } else if (t < T.cta) {
      /* THE SIZES */
      const age = t - T.sizes;
      sky(3, t, true); hills(3, t, GY); motes(t);
      const cells = [['baby', 'S', 'Bulb'], ['child', 'M', 'Bud'], ['adult', 'L', 'Blossom'], ['senior', 'XL', 'Elder']];
      cells.forEach(([stage, tag, name], i) => {
        const at = .7 + i * .45, k = back(k01(age, at, at + .35)); if (age < at) return;
        const cx = 290 + (i % 2) * 500, base = 820 + ((i / 2) | 0) * 420;      // a 2×2 grid, with room for the labels between the rows
        poof(cx, base - 130, age - at, .8);
        x.save(); x.translate(cx, base); x.scale(k, k); x.translate(-cx, -base);
        shadow(cx, base + 8, 120);
        bubby('shroomling', stage, { variant: stage === 'adult' || stage === 'senior' ? 'daisy' : undefined, mood: 'normal', outfit: { head: 'beanie' } }, cx, base, 5.8);
        x.font = '600 46px Fredoka'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(name, cx - 36, base + 66);
        x.fillStyle = '#ffd27a'; rr(cx + 62, base + 28, 76, 50, 25); x.fill(); x.fillStyle = INK; x.font = '600 32px Fredoka'; x.fillText(tag, cx + 100, base + 62);
        x.restore();
      });
      vignetteGrain(f); channel(); watermark();
      plate('A GROWING PROBLEM', 'Vestimentum varians', age);
      narrate(age < 1.6 ? ['As each Bubby grows,', 'its clothes must grow too.'] : ['Nature’s solution:', 'four sizes.'], 1500, .9 + .1 * back(k01(age, age < 1.6 ? .25 : 1.6, age < 1.6 ? .45 : 1.8)));
    } else {
      /* OUTRO */
      const age = t - T.cta;
      sky(0, t, false); hills(0, t, GY); motes(t);
      const k = outQ(k01(age, 0, .5)), lk = back(k01(age, 0, .35));
      x.save(); x.translate(W / 2, 360); x.scale(lk, lk); logo(0, 0, 190); x.restore();
      if (age > .2) { x.font = `italic 600 44px ${SERIF}`; x.textAlign = 'center'; x.fillStyle = INK; x.fillText('Planet Cozy returns next week.', W / 2, 500); x.textAlign = 'left'; }
      const pw = 470 * 1.15, ph = 600 * 1.15;
      x.save(); x.shadowColor = 'rgba(40,20,0,.35)'; x.shadowBlur = 50; x.shadowOffsetY = 20; x.translate(0, (1 - k) * 1300); rr((W - pw) / 2, 570, pw, ph, 36); x.clip(); x.imageSmoothingEnabled = true; x.drawImage(POD, (W - pw) / 2, 570, pw, ph); x.restore();
      if (age > .6) { const q = back(k01(age, .6, .9)); x.save(); x.translate(W / 2, 1360); x.scale(q, q); x.fillStyle = INK; rr(-330, -52, 660, 104, 52); x.fill(); x.font = '600 50px Fredoka'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('free on Chrome + Edge', 0, 3); x.restore(); }
      if (age > 1.1) { x.save(); x.font = `italic 600 56px ${SERIF}`; x.textAlign = 'center'; x.lineWidth = 12; x.lineJoin = 'round'; x.strokeStyle = 'rgba(255,255,255,.9)'; x.strokeText('which species are you?', W / 2, 1500); x.fillStyle = INK; x.fillText('which species are you?', W / 2, 1500); x.restore(); }
      vignetteGrain(f); watermark();
    }
    return C.toDataURL('image/jpeg', .95);
  };
}, { T, SPECIES, podShot });

const frames = Math.round(T.end * FPS);
const silent = join(out, 'video-silent.mp4');
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium', '-r', String(FPS), silent], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < frames; f++) {
  const url = await page.evaluate(([t, f]) => window.render(t, f), [f / FPS, f]);
  const buf = Buffer.from(url.split(',')[1], 'base64');
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if (f === Math.round(4.4 * FPS)) await writeFile(join(out, 'cover.jpg'), buf);   // "On top of its hat."
  if (f % 90 === 0) process.stdout.write(`  ${f}/${frames}\r`);
}
ff.stdin.end();
await new Promise((res, rej) => ff.on('close', c => c ? rej(new Error('ffmpeg ' + c)) : res()));
await close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const mux = (audio, file) => new Promise((res, rej) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', join(out, audio),
  '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '44100', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', join(out, file)], { stdio: 'inherit' })
  .on('close', c => c ? rej(new Error('mux ' + c)) : res()));
await mux('audio-full.wav', 'bubby-nature-doc-tiktok.mp4');
await mux('audio-sfx.wav', 'bubby-nature-doc-tiktok-sfx-only.mp4');
console.log(`\ndist/nature-doc/bubby-nature-doc-tiktok.mp4 · bubby-nature-doc-tiktok-sfx-only.mp4 · cover.jpg (${frames} frames, ${T.end}s)`);
