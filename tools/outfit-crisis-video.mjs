// Funny kawaii TikTok #2 for the clothes update, a "getting ready with me" comedy: Boba (a Puddle Bubby) can't decide what to
// wear, tries five outfits with a reaction face and a score each, and wears the free pink bow anyway.
// The game's own art code draws everything (wornSprite, looseGarment, real face moods) and the outro is a screenshot of the real
// popup. The marimba soundtrack and the sound gags are generated here.
// Usage: node tools/outfit-crisis-video.mjs   (needs Playwright with Chromium, and ffmpeg)
//   → dist/outfit-crisis/bubby-outfit-crisis-tiktok.mp4         1080×1920, 30 fps, -14 LUFS, with the soundtrack
//     dist/outfit-crisis/bubby-outfit-crisis-tiktok-sfx-only.mp4  the same picture with sound gags only (add a trending sound)
//     dist/outfit-crisis/cover.jpg
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openPage, repo } from './lib/page.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = join(repo, 'dist', 'outfit-crisis'), ext = join(repo, 'extension');
await mkdir(out, { recursive: true });
const FPS = 30, BPM = 120, BEAT = 60 / BPM;
// Each look gets 3 seconds (6 beats): the outfit pops on, the reaction lands 1 s later, a score at 1.5 s
const T = { hook: 0, look: [2.5, 5.5, 8.5, 11.5, 14.5], sizes: 17.5, cta: 20, end: 23 };
const LOOKS = [
  { n: 1, title: 'tiny wizard', outfit: { head: 'wizard', body: 'overalls' }, mood: 'angry', say: ['too much magic.'], score: 6, note: 'chaos 10/10' },
  { n: 2, title: 'too cool', outfit: { face: 'shades', neck: 'scarf', body: 'tee' }, mood: 'normal', say: ['…don’t talk', 'to me.'], score: 7, note: 'approachable 0/10' },
  { n: 3, title: 'royalty', outfit: { head: 'crown', body: 'sweater', neck: 'bowtie' }, mood: 'happy', say: ['bow down.'], score: 10, note: 'all hail Boba' },
  { n: 4, title: 'nap time', outfit: { head: 'beanie', neck: 'scarf', body: 'tee' }, mood: 'sleep', say: ['zzz… so cosy…'], score: 8, note: 'falls asleep in it' },
  { n: 5, title: 'the classic', outfit: { head: 'petalbow' }, mood: 'happy', say: ['the free bow.', 'again.'], score: 10, note: 'no notes' },
];

/* ---------- 1. A real screenshot of the popup with Boba in the bow (for the outro) ---------- */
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
    Object.assign(S, { name: 'Boba', hatchedAt: now - 5 * 86400e3, hunger: 4, happy: 4, poops: [], sick: false, disease: null, doses: 0, call: null, asleep: false, lights: true, paused: false, ended: null, mistakes: 0, discipline: 100, awakeT: 3600,
      stage: 'adult', variant: 'daisy', race: 'puddle', seedRace: 'puddle', weight: 24, age: 5 * 86400, stageT: 3600, points: 240, streak: 3, streakMs: 3,
      lastCheckIn: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      persona: { axes: { energy: 1, appetite: 0, manners: -2, nerve: 1, health: -1 }, quirks: ['diva', 'show-off'], known: { q: 1, axes: ['manners'] } }, journal: [],
      wardrobe: { owned: { petalbow: ALL, wizard: ALL, crown: ALL, meadow: ['*'], pot: ['*'] }, equip: { head: 'petalbow', face: null, neck: null, body: null },
        home: { ground: 'meadow', centre: 'pot' }, news: {} } });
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

/* ---------- 2. The soundtrack: a bouncy marimba (original) and the sound gags ---------- */
console.log('composing the marimba…');
const SR = 44100, N = Math.ceil(T.end * SR);
const music = new Float32Array(N), sfx = new Float32Array(N);
const midi = m => 440 * 2 ** ((m - 69) / 12);
let seed = 11; const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
function marimba(buf, at, f, vol = .2, dur = .5) {
  const s0 = Math.floor(at * SR), n = Math.floor(dur * SR);
  for (let i = 0; i < n && s0 + i < N; i++) {
    const t = i / SR, env = Math.min(1, t / .003) * Math.exp(-t * 9);
    buf[s0 + i] += (Math.sin(2 * Math.PI * f * t) + .5 * Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-t * 30)) * env * vol;   // a wooden "tok"
  }
}
function bell(buf, at, f, vol = .1, dur = .8) {
  const s0 = Math.floor(at * SR), n = Math.floor(dur * SR);
  for (let i = 0; i < n && s0 + i < N; i++) { const t = i / SR, env = Math.min(1, t / .004) * Math.exp(-t * 4.5); buf[s0 + i] += (Math.sin(2 * Math.PI * f * t) + .3 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 10)) * env * vol; }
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
function tick(buf, at, vol, dur = .05, hp = .6) { const s0 = Math.floor(at * SR), n = Math.floor(dur * SR); let prev = 0; for (let i = 0; i < n && s0 + i < N; i++) { const nz = noise(); buf[s0 + i] += (nz - prev * hp) * Math.exp(-(i / SR) * 70) * vol; prev = nz; } }
// G – Em – C – D: a happy, bouncy shopping-trip loop (marimba arps, a plucked bass, claps and a shaker)
const CH = [[67, 71, 74, 79], [64, 67, 71, 76], [60, 64, 67, 72], [62, 66, 69, 74]], ROOT = [43, 40, 36, 38];
const LEAD = [[86, 0, 83, 86, 0, 83, 79, 0], [83, 0, 79, 83, 0, 79, 76, 0], [84, 0, 79, 84, 0, 88, 84, 0], [81, 0, 78, 81, 0, 78, 74, 0]];
for (let bar = 0; bar * 4 * BEAT < T.end - .3; bar++) {
  const t0 = bar * 4 * BEAT, c = CH[bar % 4];
  for (let e = 0; e < 8; e++) { const t = t0 + e * BEAT / 2; if (t < T.end - .4) marimba(music, t, midi(c[(e * 3) % 4]), e % 2 ? .08 : .11, .35); }
  for (const [b, o] of [[0, 0], [1.5, 0], [2, 0], [3.5, 12]]) marimba(music, t0 + b * BEAT, midi(ROOT[bar % 4] + o), .17, .4);
  if (bar >= 1) LEAD[bar % 4].forEach((m, i) => { if (m) bell(music, t0 + i * BEAT / 2, midi(m), .085, .6); });
  for (const b of [1, 3]) { tick(music, t0 + b * BEAT, .05, .09, .3); tick(music, t0 + b * BEAT + .012, .04, .09, .3); }   // a soft clap on 2 and 4
  for (let e = 0; e < 8; e++) tick(music, t0 + e * BEAT / 2 + .25 * BEAT, .018, .03, .85);                                    // shaker
}
for (const m of [67, 71, 74, 79]) bell(music, T.end - 1.5, midi(m), .09, 1.5);
const chime = (at, notes, step = .07, vol = .09) => notes.forEach((m, i) => bell(sfx, at + i * step, midi(m), vol, .7));
const pop = (at, k = 0) => { tone(sfx, at, .1, 420 + k * 70, .1, { to: 1200 + k * 120 }); tick(sfx, at, .12, .12, .4); };
// the hook
tone(sfx, .02, .1, 520, .1, { to: 1500 });
tone(sfx, 1.4, .5, 330, .06, { to: 240, wave: 'tri', vib: .02 });       // a little sigh before the first outfit
// each look: a pop and a sparkle as it lands, then its joke
T.look.forEach((s, i) => { pop(s, i); chime(s + .05, [86 + i, 90 + i, 93 + i], .06, .08); });
tone(sfx, T.look[0] + 1.0, .28, 392, .13, { to: 349, wave: 'tri', r: .04 }); tone(sfx, T.look[0] + 1.35, .5, 349, .13, { to: 262, wave: 'tri', r: .12 });   // wah… wah…
tone(sfx, T.look[1] + 1.0, .3, 200, .2, { to: 60 }); tick(sfx, T.look[1] + 1.0, .2, .2, .2);                                                  // bonk
chime(T.look[2] + 1.0, [79, 83, 86, 91, 95, 98], .06, .1);                                                                                     // ta-da
tone(sfx, T.look[3] + 1.0, .6, 110, .08, { to: 85, wave: 'tri', vib: .05 }); tone(sfx, T.look[3] + 1.8, .6, 110, .08, { to: 85, wave: 'tri', vib: .05 });   // snore, snore
chime(T.look[4] + 1.0, [72, 76, 79, 84], .1, .11); tone(sfx, T.look[4] + 1.0, .45, 440, .07, { to: 700 });                                    // aww
// sizes: one pop per beat
for (let i = 0; i < 4; i++) { pop(T.sizes + i * BEAT, i); chime(T.sizes + i * BEAT + .04, [88 + i * 2, 93 + i * 2], .06, .07); }
chime(T.cta, [72, 76, 79, 84], .12, .12); chime(T.cta + 1.1, [88, 91, 96], .09, .09);
function wav(buf) {
  let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const g = peak ? .89 / peak : 1, b = Buffer.alloc(44 + buf.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + buf.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(buf.length * 2, 40);
  for (let i = 0; i < buf.length; i++) b.writeInt16LE(Math.round(Math.tanh(buf[i] * g * 1.1) * 32000), 44 + i * 2);
  return b;
}
const full = new Float32Array(N); for (let i = 0; i < N; i++) full[i] = music[i] * .75 + sfx[i];
await writeFile(join(out, 'audio-full.wav'), wav(full));
await writeFile(join(out, 'audio-sfx.wav'), wav(sfx));

/* ---------- 3. The frames ---------- */
console.log('rendering frames…');
const { page, errors, close } = await openPage();
await page.setViewportSize({ width: 1080, height: 1920 });
await page.evaluate(async ({ T, BEAT, LOOKS, podShot }) => {
  const st = document.createElement('style');
  st.textContent = ['fredoka-latin-600-normal:Fredoka:600', 'nunito-latin-700-normal:Nunito:700'].map(s => { const [f, n, w] = s.split(':'); return `@font-face{font-family:${n};font-weight:${w};src:url(/fonts/${f}.woff2)}`; }).join('');
  document.head.appendChild(st);
  await Promise.all(['600 80px Fredoka', '700 40px Nunito'].map(f => document.fonts.load(f)));
  const { wornSprite, PAD } = await import('/art/sprites.js');
  const { looseGarment } = await import('/art/wardrobe.js');
  const img = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; });
  const POD = await img(podShot);
  const W = 1080, H = 1920, C = document.createElement('canvas'); C.width = W; C.height = H; document.body.appendChild(C);
  const x = C.getContext('2d');
  const TEAL = '#3fb8a5', DTEAL = '#1f8a7a', PEACH = '#ffb88a', PINK = '#ff7fb0', INK = '#3b4a6b', YEL = '#ffe27a', CREAM = '#fffaf2';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), k01 = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const outQ = t => 1 - (1 - t) ** 3, back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
  const BOBA = { race: 'puddle', variant: 'daisy' };
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };

  function heart(cx, cy, s, fill, stroke) {
    x.save(); x.translate(cx, cy); x.scale(s / 30, s / 30); x.beginPath();
    x.moveTo(0, 10); x.bezierCurveTo(-34, -12, -16, -32, 0, -14); x.bezierCurveTo(16, -32, 34, -12, 0, 10); x.closePath();
    if (stroke) { x.lineWidth = 7; x.lineJoin = 'round'; x.strokeStyle = stroke; x.stroke(); }
    x.fillStyle = fill; x.fill(); x.restore();
  }
  function sparkle(cx, cy, s, col, rot = 0) {
    x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = col; x.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * .22 : s; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    x.closePath(); x.fill(); x.restore();
  }
  function star(cx, cy, s, fill) {
    x.save(); x.translate(cx, cy); x.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * .45 : s; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    x.closePath(); x.lineWidth = s * .28; x.lineJoin = 'round'; x.strokeStyle = fill ? '#f0a020' : '#d6d0c4'; x.stroke(); x.fillStyle = fill ? YEL : '#f1ede4'; x.fill(); x.restore();
  }
  function cloud(cx, cy, s, alpha) {
    x.save(); x.globalAlpha = alpha; x.fillStyle = '#fff';
    for (const [dx, dy, r] of [[-1.2, .2, .7], [-.4, -.35, .9], [.5, -.2, .8], [1.2, .25, .6], [0, .35, 1.2]]) { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, r * s * .7, 0, 7); x.fill(); }
    x.restore();
  }
  function background(t, tone = 0) {
    const g = x.createLinearGradient(0, 0, 0, H);
    const sets = [['#d9f7ee', '#e9f4ff', '#ffe6d6'], ['#fff0c9', '#ffe1ec', '#e3f0ff'], ['#ffe6d6', '#ffd9ec', '#e4dcff']][tone];
    g.addColorStop(0, sets[0]); g.addColorStop(.55, sets[1]); g.addColorStop(1, sets[2]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.45)';                                             // gingham-ish soft stripes sliding by
    for (let i = -2; i < 16; i++) { const px = ((i * 120 + t * 20) % (W + 240)) - 120; x.fillRect(px, 0, 56, H); }
    x.fillStyle = 'rgba(255,255,255,.3)';
    for (let i = 0; i < 26; i++) { const px = (i * 211) % W, py = ((i * 137) - t * 22 * (1 + i % 3 * .4)) % (H + 80); x.beginPath(); x.arc(px, (py + H + 80) % (H + 80) - 40, 12 + (i % 4) * 7, 0, 7); x.fill(); }
    for (const [i, cy] of [[0, 400], [1, 1000], [2, 1560]]) cloud(((t * (12 + i * 6) + i * 420) % (W + 500)) - 250, cy, 70 + i * 12, .6);
  }
  function say(segs, cx, cy, size, { pop = 1, rot = 0, stroke = 20, col = TEAL, dcol = DTEAL } = {}) {
    x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(pop, pop);
    x.font = `600 ${size}px Fredoka`; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const w = segs.reduce((s, [t]) => s + x.measureText(t).width, 0);
    let px = -w / 2;
    for (const [t, c] of segs) {
      x.lineWidth = stroke; x.strokeStyle = dcol; x.strokeText(t, px, 8);
      x.strokeStyle = col; x.strokeText(t, px, 0); x.fillStyle = c || '#fff'; x.fillText(t, px, 0);
      px += x.measureText(t).width;
    }
    x.restore();
  }
  const cap = (t, at, segs, y, size, o = {}) => { if (t < at || (o.until && t >= o.until)) return; say(segs, W / 2, y, size, { ...o, pop: .5 + .5 * back(k01(t, at, at + .25)) }); };
  function bubby(stage, opts, cx, ground, sc, { squash = 1, rot = 0 } = {}) {
    const spr = wornSprite(stage, { ...BOBA, ...opts });
    x.save(); x.imageSmoothingEnabled = false; x.translate(cx, ground); x.rotate(rot); x.scale(1 / squash, squash);
    x.drawImage(spr, -24 * sc, -(48 + PAD) * sc + 2 * sc, 48 * sc, (48 + PAD) * sc);
    x.restore();
  }
  function shadow(cx, cy, w) { x.save(); x.fillStyle = 'rgba(80,120,140,.2)'; x.beginPath(); x.ellipse(cx, cy, w, w * .16, 0, 0, 7); x.fill(); x.restore(); }
  function poof(cx, cy, age, s = 1) {
    if (age < 0 || age > .8) return;
    const p = age / .8, cols = ['#fff', '#ffd3b8', '#bfeee3', '#ffc2dc', '#fff3a8'];
    x.save(); x.globalAlpha = 1 - p;
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + age, r = (30 + 170 * outQ(p)) * s; x.fillStyle = cols[i % 5]; x.beginPath(); x.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .8, (24 - 16 * p) * s, 0, 7); x.fill(); }
    for (let i = 0; i < 5; i++) sparkle(cx + Math.cos(i * 1.26 + 1) * 200 * outQ(p) * s, cy + Math.sin(i * 1.26 + 1) * 160 * outQ(p) * s, 26 * (1 - p) * s, '#fff', age * 3);
    x.restore();
  }
  function logo(cx, cy, size) {
    x.save(); x.font = `600 ${size}px Fredoka`; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const a = x.measureText('Bub').width, w = a + x.measureText('by').width;
    x.lineWidth = size * .14; x.strokeStyle = '#fff'; x.strokeText('Bubby', cx - w / 2, cy);
    x.fillStyle = INK; x.fillText('Bub', cx - w / 2, cy); x.fillStyle = '#e0508a'; x.fillText('by', cx - w / 2 + a, cy); x.restore();
  }
  function watermark() {
    x.save(); x.font = '600 44px Fredoka'; x.textBaseline = 'middle';
    x.fillStyle = 'rgba(255,255,255,.9)'; rr(52, 196, 190, 68, 34); x.fill();
    const a = x.measureText('Bub').width; x.fillStyle = INK; x.fillText('Bub', 80, 231); x.fillStyle = '#e0508a'; x.fillText('by', 80 + a, 231); x.restore();
  }
  // A speech bubble whose tail points at (tx, ty); lines are Nunito, centred
  function bubble(lines, cx, cy, tx, ty, k, { thought = false } = {}) {
    x.save(); x.font = '700 54px Nunito';
    const w = Math.max(...lines.map(l => x.measureText(l).width)) + 90, h = lines.length * 70 + 50;
    x.translate(cx, cy); x.scale(k, k);
    x.fillStyle = '#fff'; x.strokeStyle = TEAL; x.lineWidth = 8; x.lineJoin = 'round';
    rr(-w / 2, -h / 2, w, h, 44); x.fill(); x.stroke();
    if (thought) { for (const [dx, dy, r] of [[(tx - cx) * .55, h / 2 + 34, 22], [(tx - cx) * .8, h / 2 + 84, 14]]) { x.beginPath(); x.arc(dx, dy, r, 0, 7); x.fill(); x.stroke(); } }   // little circles trailing down to Bubby's head
    else { x.beginPath(); x.moveTo(-34, h / 2 - 4); x.lineTo(tx - cx, ty - cy); x.lineTo(24, h / 2 - 4); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.fillRect(-30, h / 2 - 12, 52, 14); }
    x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((l, i) => x.fillText(l, 0, -h / 2 + 25 + 35 + i * 70));
    x.restore();
  }
  // The score card: five stars and a note
  function card(score, note, cx, cy, k) {
    x.save(); x.translate(cx, cy); x.scale(k, k);
    x.fillStyle = '#fff'; rr(-320, -78, 640, 156, 40); x.fill(); x.strokeStyle = PEACH; x.lineWidth = 8; rr(-320, -78, 640, 156, 40); x.stroke();
    const filled = Math.round(score / 2);
    for (let i = 0; i < 5; i++) star(-250 + i * 68, -20, 30, i < filled);
    x.font = '600 60px Fredoka'; x.fillStyle = INK; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(`${score}/10`, 108, -20);   // the score, clear of the stars
    x.font = '700 38px Nunito'; x.fillStyle = '#6b7fa3'; x.textAlign = 'center'; x.fillText(note, 0, 40);
    x.restore();
  }
  // The closet: a rail with hangers and loose pieces
  const HANG = ['petalbow', 'beanie', 'crown', 'wizard', 'bowtie', 'scarf'], bboxes = new Map();
  function closet(t, alpha) {
    x.save(); x.globalAlpha = alpha;
    x.strokeStyle = '#d9a37a'; x.lineWidth = 14; x.lineCap = 'round'; x.beginPath(); x.moveTo(90, 570); x.lineTo(990, 570); x.stroke();
    HANG.forEach((id, i) => {
      const cx = 170 + i * 148, sw = Math.sin(t * 2.2 + i) * .06, g = looseGarment(id, 'adult', BOBA);
      x.save(); x.translate(cx, 570); x.rotate(sw);
      x.strokeStyle = '#b98c68'; x.lineWidth = 7; x.beginPath(); x.arc(0, 30, 16, Math.PI * 1.1, Math.PI * 2.3); x.stroke();
      x.beginPath(); x.moveTo(-54, 94); x.lineTo(0, 52); x.lineTo(54, 94); x.stroke();
      if (g) {   // crop to the piece itself, so a bow tie hangs from its hanger just like a hat
        let bb = bboxes.get(id);
        if (!bb) { const d = g.getContext('2d').getImageData(0, 0, g.width, g.height).data; let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
          for (let p = 0; p < d.length; p += 4) if (d[p + 3]) { const X = (p / 4) % g.width, Y = ((p / 4) / g.width) | 0; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
          bb = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; bboxes.set(id, bb); }
        const s = Math.min(6, 118 / bb.w, 90 / bb.h);
        x.imageSmoothingEnabled = false; x.drawImage(g, bb.x, bb.y, bb.w, bb.h, -bb.w * s / 2, 64, bb.w * s, bb.h * s);
      }
      x.restore();
    });
    x.restore();
  }
  function hop(t, amp = 30) { const p = (t % BEAT) / BEAT, s = Math.sin(p * Math.PI); return { dy: -amp * s, squash: 1 - .08 * (1 - s) ** 3 }; }

  window.render = function (t) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.textAlign = 'left';
    const gy = 1400, sc = 11;   // Boba sits low and a little smaller, so the speech bubbles have a clear lane above its head
    if (t < T.look[0]) {
      /* HOOK: a closet, and a Bubby with nothing to wear */
      background(t, 0);
      const blink = (t % 2.6) < .12;
      say([['POV: your pet just']], W / 2, 340, 82, { pop: .85 + .15 * back(k01(t, 0, .2)) });
      say([['got a ', '#fff'], ['closet', '#fff0a0']], W / 2, 450, 100, { pop: .85 + .15 * back(k01(t, .06, .26)), rot: -.02 });
      closet(t, 1);
      const h = { dy: Math.sin(t * 2) * 8, squash: 1 };
      shadow(W / 2, gy + 6, 200);
      bubby('adult', { mood: t > 1.2 ? 'sad' : 'normal', blink, outfit: {} }, W / 2, gy + h.dy, sc, { squash: 1 });
      if (t > .7) bubble(['i have nothing', 'to wear…'], W / 2 + 120, 860, W / 2 + 40, 960, back(k01(t, .7, 1)), { thought: true });
    } else if (t < T.sizes) {
      /* FIVE LOOKS */
      const i = Math.max(0, T.look.findLastIndex(s => t >= s)), L = LOOKS[i], s = T.look[i], age = t - s;
      background(t, i === 2 ? 1 : i === 4 ? 2 : 0);
      const settle = age < .35 ? 1 + .18 * Math.sin(k01(age, 0, .35) * Math.PI) : 1;
      const mood = age < 1 ? 'happy' : L.mood;
      const h = L.mood === 'sleep' && age >= 1 ? { dy: Math.sin(t * 1.6) * 6, squash: 1 } : hop(t - s, age < 1 ? 28 : L.mood === 'happy' ? 34 : 6);
      poof(W / 2, gy - 330, age, 1.2);
      shadow(W / 2, gy + 6, 200);
      x.save(); x.translate(W / 2, gy + h.dy); x.scale(settle, settle); x.translate(-W / 2, -(gy + h.dy));
      const shake = L.mood === 'angry' && age > 1 && age < 1.7 ? Math.sin(age * 60) * 8 : 0;
      bubby('adult', { mood, blink: age >= 1 && (t % 2.4) < .1 && L.mood !== 'sleep', outfit: L.outfit }, W / 2 + shake, gy + h.dy, sc, { squash: age < .35 ? 1 + .2 * Math.sin(k01(age, 0, .35) * Math.PI) : h.squash });
      x.restore();
      // title and reaction
      say([[`look ${L.n}: `, '#fff'], [L.title, '#fff0a0']], W / 2, 420, 84, { pop: .5 + .5 * back(k01(age, 0, .25)), rot: i % 2 ? .015 : -.015 });
      // the reaction goes in the lane between the title and Boba's head, with its tail pointing down at the face
      bubble(L.say, W / 2 + (i % 2 ? -110 : 110), L.say.length > 1 ? 705 : 690, W / 2 + (i % 2 ? -50 : 50), 930, back(k01(age, 1, 1.3)));
      if (age >= 1.5) card(L.score, L.note, W / 2, 1585, back(k01(age, 1.5, 1.8)));
      if (L.mood === 'sleep' && age > 1.2) { const f = (age * .9) % 1; x.font = '600 60px Fredoka'; x.fillStyle = '#7a8cab'; x.fillText('z', W / 2 + 270 + f * 40, 1080 - f * 120); x.fillText('Z', W / 2 + 310 + ((f + .5) % 1) * 40, 1040 - ((f + .5) % 1) * 120); }
      if (L.n === 3 && age > 1) for (let q = 0; q < 5; q++) sparkle(W / 2 + Math.cos(t * 2 + q * 1.26) * 400, 1130 + Math.sin(t * 2 + q * 1.26) * 230, 24, '#fff', t * 2 + q);
      if (L.n === 5 && age > 1.6) say([['owns 11 pieces. ', '#fff'], ['wears the free bow.', '#fff0a0']], W / 2, 535, 52, { stroke: 14, pop: back(k01(age, 1.6, 1.9)) });
    } else if (t < T.cta) {
      /* SIZES: the bow comes in every size */
      background(t, 2);
      cap(t, T.sizes, [['psst… it fits every stage']], 440, 80);
      cap(t, T.sizes + .3, [['one size for each', '#fff'], [' stage', '#fff0a0']], 545, 80);
      const cells = [['baby', 'Bulb', 'S'], ['child', 'Bud', 'M'], ['adult', 'Blossom', 'L'], ['senior', 'Elder', 'XL']];
      cells.forEach(([stage, name, tag], i) => {
        const at = T.sizes + i * BEAT, a = back(k01(t, at, at + .35));
        if (t < at) return;
        const col = i % 2, row = (i / 2) | 0, cx = 300 + col * 480, cy = 960 + row * 395, h = hop(t - at, 22);
        poof(cx, cy - 40, t - at, .8);
        x.save(); x.translate(cx, cy); x.scale(a, a);
        x.fillStyle = 'rgba(255,255,255,.75)'; rr(-215, -185, 430, 370, 40); x.fill(); x.strokeStyle = [TEAL, PEACH, PINK, YEL][i]; x.lineWidth = 8; rr(-215, -185, 430, 370, 40); x.stroke();
        shadow(0, 92, 100);
        bubby(stage, { variant: stage === 'adult' || stage === 'senior' ? 'daisy' : undefined, mood: 'happy', outfit: { head: 'petalbow' } }, 0, 98 + h.dy, 5.8, { squash: h.squash });
        x.font = '600 48px Fredoka'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = INK; x.fillText(name, 0, 140);
        x.fillStyle = [TEAL, PEACH, PINK, YEL][i]; rr(150, -178, 84, 58, 29); x.fill(); x.fillStyle = '#fff'; x.font = '600 36px Fredoka'; x.fillText(tag, 192, -148);
        x.restore();
      });
    } else {
      /* OUTRO */
      background(t, 2);
      const k = outQ(k01(t, T.cta, T.cta + .5)), lk = back(k01(t, T.cta, T.cta + .35));
      x.save(); x.translate(W / 2, 360); x.scale(lk, lk); logo(0, 0, 200); x.restore();
      if (t > T.cta + .2) { x.font = '700 46px Nunito'; x.textAlign = 'center'; x.fillStyle = '#5f7396'; x.fillText('a tiny pixel pet with a very big closet', W / 2, 500); x.textAlign = 'left'; }
      const pw = 470 * 1.18, ph = 600 * 1.18;
      x.save(); x.shadowColor = 'rgba(60,100,130,.3)'; x.shadowBlur = 50; x.shadowOffsetY = 20;
      x.translate(0, (1 - k) * 1300); rr((W - pw) / 2, 590, pw, ph, 36); x.clip(); x.imageSmoothingEnabled = true; x.drawImage(POD, (W - pw) / 2, 590, pw, ph); x.restore();
      if (t > T.cta + .6) {
        const q = back(k01(t, T.cta + .6, T.cta + .9));
        x.save(); x.translate(W / 2, 1400); x.scale(q, q); x.fillStyle = INK; rr(-330, -52, 660, 104, 52); x.fill();
        x.font = '600 50px Fredoka'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('free on Chrome + Edge', 0, 3); x.restore();
      }
      cap(t, T.cta + 1.1, [['which look is ', INK], ['you?', '#e0508a']], 1540, 74, { stroke: 0 });
      if (t > T.cta + 1.6) { x.font = '700 40px Nunito'; x.textAlign = 'center'; x.fillStyle = '#5f7396'; x.fillText('comment a number 1 to 5', W / 2, 1620); x.textAlign = 'left'; }
    }
    if (t >= T.look[0]) watermark();
    return C.toDataURL('image/jpeg', .95);
  };
}, { T, BEAT, LOOKS, podShot });

const frames = Math.round(T.end * FPS);
const silent = join(out, 'video-silent.mp4');
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium', '-r', String(FPS), silent], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < frames; f++) {
  const url = await page.evaluate(t => window.render(t), f / FPS);
  const buf = Buffer.from(url.split(',')[1], 'base64');
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if (f === Math.round(10.4 * FPS)) await writeFile(join(out, 'cover.jpg'), buf);   // look 3: royalty
  if (f % 90 === 0) process.stdout.write(`  ${f}/${frames}\r`);
}
ff.stdin.end();
await new Promise((res, rej) => ff.on('close', c => c ? rej(new Error('ffmpeg ' + c)) : res()));
await close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const mux = (audio, file) => new Promise((res, rej) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', join(out, audio),
  '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '44100', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', join(out, file)], { stdio: 'inherit' })
  .on('close', c => c ? rej(new Error('mux ' + c)) : res()));
await mux('audio-full.wav', 'bubby-outfit-crisis-tiktok.mp4');
await mux('audio-sfx.wav', 'bubby-outfit-crisis-tiktok-sfx-only.mp4');
console.log(`\ndist/outfit-crisis/bubby-outfit-crisis-tiktok.mp4 · bubby-outfit-crisis-tiktok-sfx-only.mp4 · cover.jpg (${frames} frames, ${T.end}s)`);
