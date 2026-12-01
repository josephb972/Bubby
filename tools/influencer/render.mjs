// A real GRWM, influencer style: Mochi (a Daisy Leafling Bubby) is a creator getting ready for her first picnic date, talking to the
// camera in a voice-over, with the clothes from the Bubby shop. Built from research on how GRWM TikToks are made:
//   - the hook is specific ("GRWM for my first picnic date") and starts mid-task, with no greeting
//   - 3–6 short clips, one action each (skincare, try-ons, getting dressed, a final touch), cut with jump cuts and snap flashes
//   - faster cuts while choosing, a longer final shot for the fit check, then the outfit details on screen
//   - storytime on top (a ten-minute countdown and a twist at the picnic) and a question to the audience to get comments
// Everything is drawn from the game's own art code (wornSprite, the real decor and garden). Voice: Kokoro, free and local.
// Usage: node tools/influencer/render.mjs   (see tools/howto/README.md for the one-time voice setup; set INFLUENCER_PYTHON / INFLUENCER_KOKORO)
//   → dist/influencer/bubby-influencer-grwm-tiktok.mp4           voice-over + music + sound effects
//     dist/influencer/bubby-influencer-grwm-tiktok-no-music.mp4  voice-over + sound effects only (add a trending sound in TikTok)
//     dist/influencer/cover.jpg
import { spawn, execFileSync } from 'node:child_process';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { openPage, repo } from '../lib/page.mjs';

const out = join(repo, 'dist', 'influencer');
await mkdir(out, { recursive: true });
const FPS = 30;
const PY = process.env.INFLUENCER_PYTHON, MODEL = process.env.INFLUENCER_KOKORO;
if (!existsSync(join(out, 'voice.wav')) || process.env.INFLUENCER_REVOICE) {
  if (!PY || !MODEL) throw new Error('Set INFLUENCER_PYTHON (a python with kokoro-onnx) and INFLUENCER_KOKORO (the folder with kokoro-v1.0.onnx and voices-v1.0.bin), see tools/howto/README.md');
  console.log('recording the voice-over…');
  console.log(execFileSync(PY, [join(repo, 'tools/howto/tts.py'), MODEL, out, join(repo, 'tools/influencer/script.json')], { encoding: 'utf8' }));
}
const TL = JSON.parse(await readFile(join(out, 'timeline.json'), 'utf8'));
const TOTAL = TL.total;

/* ---------- the moments, from the voice's own timing ---------- */
const SC = Object.fromEntries(TL.scenes.map(s => [s.id, s]));
const P = (id, n) => SC[id].phrases[n];
const startOf = (ph, sub) => { const i = ph.text.indexOf(sub); if (i < 0) throw new Error(`"${sub}" is not in "${ph.text}"`); return ph.start + (ph.end - ph.start) * i / ph.text.length; };
const EV = {
  titleAway: P('hook', 0).start + 2.5,
  wash: SC.skin.start + .15, rinse: startOf(P('skin', 0), 'Glowing'),
  wizard: startOf(P('fit', 0), 'Wizard hat'), no: startOf(P('fit', 0), 'No.'), shades: startOf(P('fit', 0), 'Sunglasses'), mysterious: startOf(P('fit', 0), 'Too mysterious'),
  sweaterTry: startOf(P('fit', 0), 'Heart sweater'), yes: startOf(P('fit', 0), 'Yes'),
  sweater: startOf(P('on', 0), 'Heart sweater'), bowtie: startOf(P('on', 0), 'bow tie'), hearts: startOf(P('on', 0), 'heart glasses'), crown: startOf(P('on', 0), 'a crown'),
  spray: startOf(P('spark', 0), 'a little sparkle'),
  fitCheck: P('check', 0).start, ten: startOf(P('check', 0), 'Ten out of ten'),
  details: P('check', 1).start, detailLines: ['on screen', 'all from', 'Bubby shop'].map(w => startOf(P('check', 1), w)),
  arrive: P('picnic', 0).start, same: startOf(P('picnic', 0), 'same sweater'), fate: P('picnic', 1).start,
  ask: P('outro', 0).start, comments: startOf(P('outro', 0), 'comments'),
};

/* ---------- sound: a light pop bed and the little sounds a creator edit has ---------- */
console.log('building the sound…');
const SR = 44100, N = Math.ceil(TOTAL * SR);
const music = new Float32Array(N), sfx = new Float32Array(N);
const midi = m => 440 * 2 ** ((m - 69) / 12);
let seed = 9; const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
function tone(buf, at, dur, f, vol, { to = null, wave = 'sine', a = .006, r = .05 } = {}) { const s0 = Math.floor(at * SR), n = Math.floor((dur + r) * SR); let ph = 0; for (let i = 0; i < n && s0 + i < N; i++) { const t = i / SR, fr = to ? f * (to / f) ** Math.min(1, t / dur) : f; ph = (ph + fr / SR) % 1; const v = wave === 'tri' ? 4 * Math.abs(ph - .5) - 1 : wave === 'saw' ? 2 * ph - 1 : Math.sin(ph * 2 * Math.PI); buf[s0 + i] += v * Math.min(1, t / a) * (t > dur ? Math.max(0, 1 - (t - dur) / r) : 1) * vol; } }
function burst(buf, at, dur, vol, { hp = .5, decay = 40 } = {}) { const s0 = Math.floor(at * SR), n = Math.floor(dur * SR); let prev = 0; for (let i = 0; i < n && s0 + i < N; i++) { const nz = noise(); buf[s0 + i] += (nz - prev * hp) * Math.exp(-(i / SR) * decay) * vol; prev = nz; } }
function bell(buf, at, f, vol = .1, dur = .7) { const s0 = Math.floor(at * SR), n = Math.floor(dur * SR); for (let i = 0; i < n && s0 + i < N; i++) { const t = i / SR; buf[s0 + i] += (Math.sin(2 * Math.PI * f * t) + .3 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 10)) * Math.exp(-t * 5) * Math.min(1, t / .004) * vol; } }
const BPM = 104, BEAT = 60 / BPM, CH = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], ROOT = [36, 31, 33, 29];   // C – G – Am – F
for (let bar = 0; bar * 4 * BEAT < TOTAL; bar++) {
  const t0 = bar * 4 * BEAT, c = CH[bar % 4];
  for (const b of [0, 2]) { tone(music, t0 + b * BEAT, .22, 110, .22, { to: 48 }); }                                                    // kick
  for (const b of [1, 3]) { burst(music, t0 + b * BEAT, .1, .16, { hp: .3, decay: 28 }); burst(music, t0 + b * BEAT + .01, .08, .1, { hp: .2, decay: 35 }); }   // clap
  for (let e = 0; e < 8; e++) burst(music, t0 + e * BEAT / 2 + BEAT / 4, .03, .05, { hp: .9, decay: 80 });                                // hat
  for (const [b, o] of [[0, 0], [1.5, 0], [2, 0], [3.25, 12]]) tone(music, t0 + b * BEAT, BEAT * .4, midi(ROOT[bar % 4] + o), .17, { wave: 'tri' });   // bass
  for (const b of [0.5, 1, 2.5, 3]) c.forEach((m, i) => tone(music, t0 + b * BEAT + i * .012, BEAT * .22, midi(m + 12), .028, { wave: 'saw', a: .004, r: .1 }));   // chord stabs
  [0, 2].forEach(b => bell(music, t0 + (b + .5) * BEAT, midi(c[2] + 24), .04, .5));
}
const snap = at => { burst(sfx, at, .06, .3, { hp: .2, decay: 70 }); tone(sfx, at, .05, 1900, .1, { to: 900 }); };
const whoosh = (at, d = .3) => { const s0 = Math.floor(at * SR), n = Math.floor(d * SR); let lp = 0; for (let i = 0; i < n && s0 + i < N; i++) { const t = i / n; lp += (noise() - lp) * (.05 + .35 * t); sfx[s0 + i] += lp * Math.sin(Math.PI * t) * .35; } };
const pop = (at, k = 0) => { tone(sfx, at, .1, 420 + k * 80, .11, { to: 1200 + k * 130 }); burst(sfx, at, .08, .08, { decay: 60 }); };
const sparkle = (at, ms, step = .06, vol = .07) => ms.forEach((m, i) => bell(sfx, at + i * step, midi(m), vol, .7));
const cuts = [SC.skin.start, SC.fit.start, SC.on.start, SC.spark.start, SC.check.start, SC.picnic.start, SC.outro.start];
cuts.forEach(t => snap(t));
snap(EV.shades); snap(EV.sweaterTry); snap(EV.crown - .15);
pop(.05); tone(sfx, .3, .15, 600, .06, { to: 800 });                                           // the timer starts
for (let k = 0; k < 6; k++) pop(EV.wash + k * .22 + .1, k % 3);                                  // foam
sparkle(EV.rinse, [88, 91, 95, 100], .07, .08); whoosh(EV.rinse - .05, .35);
tone(sfx, EV.no, .12, 150, .22, { to: 70 }); burst(sfx, EV.no, .12, .2, { decay: 50 });         // the NO stamp
pop(EV.mysterious, 1); tone(sfx, EV.yes, .1, 700, .08, { to: 1500 }); sparkle(EV.yes, [84, 88, 91, 96], .06, .09);
[EV.sweater, EV.bowtie, EV.hearts, EV.crown].forEach((t, i) => { whoosh(t - .22, .22); pop(t, i); sparkle(t + .03, [86 + i * 2, 91 + i * 2, 95 + i * 2], .05, .08); });
burst(sfx, EV.spray, .5, .26, { hp: .85, decay: 7 }); sparkle(EV.spray + .1, [95, 98, 102, 105, 107], .07, .06);
burst(sfx, EV.fitCheck, .04, .3, { decay: 90 }); burst(sfx, EV.fitCheck + .06, .04, .25, { decay: 90 });   // a camera shutter
sparkle(EV.ten, [79, 83, 86, 91, 95], .06, .1); EV.detailLines.forEach((t, i) => pop(t, i));
whoosh(EV.arrive - .1, .4); pop(EV.same, 3); sparkle(EV.same, [84, 88, 91], .07, .07);
for (let k = 0; k < 4; k++) pop(EV.fate + k * .09, k); sparkle(EV.fate, [76, 79, 84, 88, 91, 96], .08, .1);
sparkle(EV.ask, [88, 93], .08, .08); pop(EV.comments); bell(sfx, EV.comments + .15, midi(96), .08, 1);
const wav = buf => { let pk = 0; for (const v of buf) pk = Math.max(pk, Math.abs(v)); const g = pk ? .9 / pk : 1, b = Buffer.alloc(44 + buf.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + buf.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(buf.length * 2, 40);
  for (let i = 0; i < buf.length; i++) b.writeInt16LE(Math.round(Math.tanh(buf[i] * g * 1.05) * 32000), 44 + i * 2); return b; };
await writeFile(join(out, 'bed.wav'), wav(music));
await writeFile(join(out, 'sfx.wav'), wav(sfx));

/* ---------- the picture ---------- */
console.log('rendering frames…');
const { page, errors, close } = await openPage();
await page.setViewportSize({ width: 1080, height: 1920 });
await page.evaluate(async ({ TL, EV, TOTAL }) => {
  const st = document.createElement('style');
  st.textContent = ['fredoka-latin-600-normal:Fredoka:600', 'nunito-latin-700-normal:Nunito:700'].map(s => { const [f, n, w] = s.split(':'); return `@font-face{font-family:${n};font-weight:${w};src:url(/fonts/${f}.woff2)}`; }).join('');
  document.head.appendChild(st);
  await Promise.all(['600 80px Fredoka', '700 40px Nunito'].map(f => document.fonts.load(f)));
  const { wornSprite, PAD } = await import('/art/sprites.js');
  const { looseGarment } = await import('/art/wardrobe.js');
  const D = await import('/art/decor.js');
  const W = 1080, H = 1920, C = document.createElement('canvas'); C.width = W; C.height = H; document.body.appendChild(C);
  const x = C.getContext('2d');
  const PINK = '#ff7fb0', DPINK = '#d94f86', LAV = '#b9a4ff', MINT = '#7fd8c2', INK = '#5a3b6e', YEL = '#fff0a0', CREAM = '#fffaf5', GOLD = '#ffd56a';
  const SC = Object.fromEntries(TL.scenes.map(s => [s.id, s])), P = (id, n) => SC[id].phrases[n];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), k01 = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const outQ = t => 1 - (1 - t) ** 3, back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };
  const MOCHI = { race: 'leafling', variant: 'daisy' };

  /* --- shapes --- */
  function heart(cx, cy, s, fill, stroke) { x.save(); x.translate(cx, cy); x.scale(s / 30, s / 30); x.beginPath(); x.moveTo(0, 10); x.bezierCurveTo(-34, -12, -16, -32, 0, -14); x.bezierCurveTo(16, -32, 34, -12, 0, 10); x.closePath(); if (stroke) { x.lineWidth = 7; x.lineJoin = 'round'; x.strokeStyle = stroke; x.stroke(); } x.fillStyle = fill; x.fill(); x.restore(); }
  function sparkle(cx, cy, s, col, rot = 0) { x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = col; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * .22 : s; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); x.restore(); }
  function star(cx, cy, s, fill) { x.save(); x.translate(cx, cy); x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * .45 : s; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.lineWidth = s * .28; x.lineJoin = 'round'; x.strokeStyle = fill ? '#f0a020' : '#d6d0c4'; x.stroke(); x.fillStyle = fill ? GOLD : '#f1ede4'; x.fill(); x.restore(); }
  function say(text, cx, cy, size, { pop = 1, rot = 0, stroke = 18, col = PINK, dcol = DPINK, fill = '#fff' } = {}) { x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(pop, pop); x.font = `600 ${size}px Fredoka`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = stroke; x.strokeStyle = dcol; x.strokeText(text, 0, 7); x.strokeStyle = col; x.strokeText(text, 0, 0); x.fillStyle = fill; x.fillText(text, 0, 0); x.restore(); }
  function chip(text, cx, cy, at, t, { size = 44, col = PINK, fill = '#fff', ink = INK, rot = 0 } = {}) { if (t < at) return; const k = back(k01(t, at, at + .25)); x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(k, k); x.font = `600 ${size}px Fredoka`; const w = x.measureText(text).width + size * 1.6; x.fillStyle = fill; rr(-w / 2, -size * .85, w, size * 1.7, size); x.fill(); x.strokeStyle = col; x.lineWidth = 7; rr(-w / 2, -size * .85, w, size * 1.7, size); x.stroke(); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 0, 3); x.restore(); }
  function logo(cx, cy, size) { x.save(); x.font = `600 ${size}px Fredoka`; x.textBaseline = 'middle'; x.lineJoin = 'round'; const a = x.measureText('Bub').width, w = a + x.measureText('by').width; x.lineWidth = size * .14; x.strokeStyle = '#fff'; x.strokeText('Bubby', cx - w / 2, cy); x.fillStyle = INK; x.fillText('Bub', cx - w / 2, cy); x.fillStyle = DPINK; x.fillText('by', cx - w / 2 + a, cy); x.restore(); }
  function watermark() { x.save(); x.font = '600 44px Fredoka'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,.9)'; rr(52, 196, 190, 68, 34); x.fill(); const a = x.measureText('Bub').width; x.fillStyle = INK; x.fillText('Bub', 80, 231); x.fillStyle = DPINK; x.fillText('by', 80 + a, 231); x.restore(); }
  function basket(cx, cy, s) { x.save(); x.translate(cx, cy); x.scale(s, s); x.strokeStyle = '#a8693a'; x.lineWidth = 5; x.beginPath(); x.arc(0, -6, 15, Math.PI, 0); x.stroke(); x.fillStyle = '#e0a060'; x.beginPath(); x.moveTo(-20, -6); x.lineTo(20, -6); x.lineTo(15, 16); x.lineTo(-15, 16); x.closePath(); x.fill(); x.strokeStyle = '#a8693a'; x.lineWidth = 3; x.stroke(); x.fillStyle = '#ff7f7f'; x.fillRect(-18, -10, 36, 6); x.restore(); }

  /* --- Mochi's room: a cosy, lived-in vanity corner (GRWMs feel real when the room does) --- */
  function room(t) {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffe5ee'); g.addColorStop(.6, '#f6e8ff'); g.addColorStop(1, '#ffeadf'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.45)'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc((i * 137) % W, (i * 91) % 1500 + 150, 9 + (i % 3) * 5, 0, 7); x.fill(); }   // wallpaper dots
    // the window, with a warm shaft of morning light
    x.fillStyle = '#fff'; rr(54, 470, 250, 380, 28); x.fill(); const wg = x.createLinearGradient(0, 490, 0, 830); wg.addColorStop(0, '#9fd6ff'); wg.addColorStop(1, '#e6f6ff'); x.fillStyle = wg; rr(72, 488, 214, 344, 18); x.fill();
    x.fillStyle = '#fff'; x.fillRect(176, 488, 8, 344); x.fillRect(72, 655, 214, 8); x.fillStyle = '#ffe27a'; x.beginPath(); x.arc(230, 560, 36, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,240,190,.22)'; x.beginPath(); x.moveTo(70, 850); x.lineTo(300, 850); x.lineTo(720, 1500); x.lineTo(160, 1500); x.closePath(); x.fill();
    // fairy lights
    x.strokeStyle = 'rgba(120,90,70,.5)'; x.lineWidth = 3; x.beginPath(); for (let px = 0; px <= W; px += 20) { const py = 360 + Math.sin(px / W * Math.PI * 2) * 24 + 20; px ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
    for (let i = 0; i < 13; i++) { const px = 40 + i * 83, py = 360 + Math.sin(px / W * Math.PI * 2) * 24 + 36, tw = .55 + .45 * Math.sin(t * 3 + i * 1.7); x.fillStyle = `rgba(255,${200 + i * 4},140,${.35 + .4 * tw})`; x.beginPath(); x.arc(px, py, 22 * (.8 + .2 * tw), 0, 7); x.fill(); x.fillStyle = `rgba(255,248,200,${.9 * tw})`; x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill(); }
    // the vanity mirror: an oval with a ring of bulbs
    const mx = W / 2, my = 900, mrx = 250, mry = 380;
    x.fillStyle = '#e8c88a'; x.beginPath(); x.ellipse(mx, my, mrx + 26, mry + 26, 0, 0, 7); x.fill();
    const mg = x.createLinearGradient(mx - mrx, my - mry, mx + mrx, my + mry); mg.addColorStop(0, '#fff8fb'); mg.addColorStop(1, '#e9ddff'); x.fillStyle = mg; x.beginPath(); x.ellipse(mx, my, mrx, mry, 0, 0, 7); x.fill();
    x.save(); x.beginPath(); x.ellipse(mx, my, mrx, mry, 0, 0, 7); x.clip(); x.fillStyle = 'rgba(255,255,255,.55)'; x.save(); x.translate(mx - 200 + ((t * 120) % 700), my); x.rotate(.5); x.fillRect(-26, -600, 52, 1200); x.restore(); x.restore();
    for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2, bx = mx + Math.cos(a) * (mrx + 13), by = my + Math.sin(a) * (mry + 13), tw = .75 + .25 * Math.sin(t * 4 + i); x.fillStyle = `rgba(255,236,170,${.35 * tw})`; x.beginPath(); x.arc(bx, by, 17, 0, 7); x.fill(); x.fillStyle = '#fffbe6'; x.beginPath(); x.arc(bx, by, 8, 0, 7); x.fill(); }
    // the floor, a rug, a plant
    const fg = x.createLinearGradient(0, 1330, 0, H); fg.addColorStop(0, '#f3c9a8'); fg.addColorStop(1, '#e8b48e'); x.fillStyle = fg; x.fillRect(0, 1330, W, H - 1330);
    x.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 8; i++) x.fillRect(0, 1330 + i * 70, W, 3);
    x.fillStyle = '#ffc2dc'; x.beginPath(); x.ellipse(mx, 1400, 360, 70, 0, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 6; x.setLineDash([16, 14]); x.beginPath(); x.ellipse(mx, 1400, 330, 55, 0, 0, 7); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#c0703f'; rr(80, 1250, 110, 110, 18); x.fill(); x.fillStyle = '#4c9a4a'; for (const [dx, dy, r] of [[0, -90, 55], [-50, -50, 45], [50, -55, 45]]) { x.save(); x.translate(135 + dx, 1250 + dy); x.rotate(dx / 120); x.beginPath(); x.ellipse(0, 0, r * .5, r, 0, 0, 7); x.fill(); x.restore(); }
  }
  const HANG = ['crown', 'beanie', 'wizard', 'bowtie', 'scarf'], bbox = new Map();
  function rail(t, k) {
    x.save(); x.globalAlpha = k; x.strokeStyle = '#d9a37a'; x.lineWidth = 12; x.lineCap = 'round'; x.beginPath(); x.moveTo(790, 640); x.lineTo(1040, 640); x.stroke(); x.beginPath(); x.moveTo(1030, 640); x.lineTo(1030, 1330); x.stroke();
    HANG.slice(0, 3).forEach((id, i) => { const cx = 850 + i * 88, g = looseGarment(id, 'adult', MOCHI); x.save(); x.translate(cx, 640); x.rotate(Math.sin(t * 2.2 + i) * .06); x.strokeStyle = '#b98c68'; x.lineWidth = 5; x.beginPath(); x.arc(0, 22, 12, Math.PI * 1.1, Math.PI * 2.3); x.stroke(); x.beginPath(); x.moveTo(-36, 62); x.lineTo(0, 36); x.lineTo(36, 62); x.stroke();
      if (g) { let b = bbox.get(id); if (!b) { const d = g.getContext('2d').getImageData(0, 0, g.width, g.height).data; let x0 = 99, y0 = 99, x1 = -1, y1 = -1; for (let p = 0; p < d.length; p += 4) if (d[p + 3]) { const X = (p / 4) % g.width, Y = ((p / 4) / g.width) | 0; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } b = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; bbox.set(id, b); }
        const s = Math.min(4, 76 / b.w, 56 / b.h); x.imageSmoothingEnabled = false; x.drawImage(g, b.x, b.y, b.w, b.h, -b.w * s / 2, 44, b.w * s, b.h * s); } x.restore(); });
    x.restore();
  }
  /* --- Mochi --- */
  const GY = 1330, SCALE = 12;
  function mochi(opts, cx, gy, sc, { sq = 1, flip = 1, rot = 0 } = {}) { const spr = wornSprite('adult', { ...MOCHI, ...opts }); x.save(); x.imageSmoothingEnabled = false; x.translate(cx, gy); x.rotate(rot); x.scale(flip / sq, sq); x.drawImage(spr, -24 * sc, -(48 + PAD) * sc + 2 * sc, 48 * sc, (48 + PAD) * sc); x.restore(); }
  function hop(t, amp = 22, per = .58) { const p = (t % per) / per, s = Math.sin(p * Math.PI); return { dy: -amp * s, sq: 1 - .07 * (1 - s) ** 3 }; }
  function poof(cx, cy, age, s = 1) { if (age < 0 || age > .7) return; const p = age / .7, cols = ['#fff', '#ffb3d1', '#c9b8ff', '#bfe9ff', '#fff3a8']; x.save(); x.globalAlpha = 1 - p; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + age, r = (30 + 150 * outQ(p)) * s; x.fillStyle = cols[i % 5]; x.beginPath(); x.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .8, (22 - 14 * p) * s, 0, 7); x.fill(); } for (let i = 0; i < 5; i++) sparkle(cx + Math.cos(i * 1.26 + 1) * 190 * outQ(p) * s, cy + Math.sin(i * 1.26 + 1) * 150 * outQ(p) * s, 24 * (1 - p) * s, '#fff', age * 3); x.restore(); }
  const outfitAt = t => { const o = {}; if (t >= EV.sweater) o.body = 'sweater'; if (t >= EV.bowtie) o.neck = 'bowtie'; if (t >= EV.hearts) o.face = 'hearts'; if (t >= EV.crown) o.head = 'crown'; return o; };
  const FACE = (cx, gy, sc) => [cx, gy - 24 * sc], PIECE = { sweater: [0, -6], bowtie: [0, -9], hearts: [0, -24], crown: [0, -50] };
  /* --- a jump cut: a quick punch-in and a white flash --- */
  const punch = (t, at, amt = .06) => 1 + amt * Math.max(0, 1 - (t - at) / .32);
  const flash = (t, at) => { const a = t - at; if (a >= 0 && a < .2) { x.fillStyle = `rgba(255,255,255,${.85 * (1 - a / .2)})`; x.fillRect(0, 0, W, H); } };

  /* --- karaoke captions: the word being spoken lights up (big and centred low, like a creator's captions) --- */
  function captions(t) {
    const all = TL.scenes.flatMap(s => s.phrases), ph = all.find(p => t >= p.start - .05 && t < p.end + .25); if (!ph) return;
    x.save(); x.font = '600 58px Fredoka'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const words = ph.text.split(' '), tot = ph.text.length; let cum = 0; const ws = words.map(w => { const a = cum / tot; cum += w.length + 1; return { w, a, b: cum / tot, width: x.measureText(w).width + 22 }; });
    const lines = [[]]; let lw = 0; for (const o of ws) { if (lw + o.width > 940 && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push(o); lw += o.width; }
    const prog = clamp((t - ph.start) / (ph.end - ph.start), 0, 1), enter = back(k01(t, ph.start - .05, ph.start + .1));
    lines.forEach((ln, i) => { const w = ln.reduce((s, o) => s + o.width, 0), y = 1450 + i * 74 + (1 - enter) * 16; let px = W / 2 - w / 2;
      for (const o of ln) { const on = prog >= o.a && prog < o.b + .02, done = prog >= o.b; x.save(); x.globalAlpha = Math.min(1, enter) * (t > ph.end + .08 ? 1 - k01(t, ph.end + .08, ph.end + .25) : 1); x.translate(px + o.width / 2, y); const s = on ? 1.1 : 1; x.scale(s, s); x.translate(-(px + o.width / 2), -y);
        x.lineWidth = 13; x.strokeStyle = 'rgba(40,10,40,.85)'; x.strokeText(o.w, px + 11, y + 3); x.fillStyle = on ? YEL : (done ? '#fff' : 'rgba(255,255,255,.82)'); x.fillText(o.w, px + 11, y); x.restore(); px += o.width; } });
    x.restore();
  }
  /* --- the creator overlay: "GRWM for…", the countdown, the step --- */
  const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const remaining = t => Math.max(0, 600 * (1 - clamp((t - .3) / (SC.picnic.start - .3), 0, 1)));
  const TAGS = { skin: 'skincare', fit: 'try-ons (2x)', on: 'getting dressed', spark: 'final touch', check: 'fit check', picnic: 'the date' };
  function overlay(t, id) {
    // "GRWM for my first picnic date": big at the start, then it settles into a chip
    const k = k01(t, EV.titleAway - .3, EV.titleAway + .3);
    if (id !== 'hook' || k > 0) { const cx = W / 2, cy = 330 - (1 - k) * 0, a = id === 'hook' ? k : 1; x.save(); x.globalAlpha = a; chip('GRWM for my first picnic date', W / 2, 330, 0, t + 9, { size: 38, col: PINK }); basket(W / 2 - 330, 330, 1.3); x.restore(); }
    const rem = remaining(t), late = rem < 120;
    if (t > .2) { x.save(); x.translate(900, 230); x.font = '600 46px Fredoka'; const label = mmss(rem), w = x.measureText(label).width + 90; x.fillStyle = late && Math.floor(t * 3) % 2 ? '#ff6b6b' : 'rgba(255,255,255,.92)'; rr(-w / 2, -40, w, 80, 40); x.fill(); x.strokeStyle = late ? '#ff6b6b' : PINK; x.lineWidth = 6; rr(-w / 2, -40, w, 80, 40); x.stroke();
      x.strokeStyle = INK; x.lineWidth = 5; x.beginPath(); x.arc(-w / 2 + 38, 0, 15, 0, 7); x.stroke(); x.beginPath(); x.moveTo(-w / 2 + 38, 0); x.lineTo(-w / 2 + 38, -9); x.moveTo(-w / 2 + 38, 0); x.lineTo(-w / 2 + 46, 4); x.stroke(); x.fillStyle = late && Math.floor(t * 3) % 2 ? '#fff' : INK; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, 18, 3); x.restore(); }
    if (TAGS[id] && t > SC[id].start) chip(TAGS[id], W / 2, 410, SC[id].start + .05, t, { size: 34, col: LAV, rot: -.02 });
  }

  window.render = function (t) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    const scene = TL.scenes.find(s => t >= s.start && t < s.end) || TL.scenes[TL.scenes.length - 1], id = scene.id, st = scene.start;
    const sway = Math.sin(t * 1.3) * 5;                                     // a hand-held selfie camera never sits quite still
    if (id === 'picnic') {
      /* THE DATE: the real garden from the game, a gingham blanket, and a twist */
      const a = t - EV.arrive; const sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#bfe3ff'); sky.addColorStop(.5, '#e9f6ff'); sky.addColorStop(1, '#fff3d6'); x.fillStyle = sky; x.fillRect(0, 0, W, H);
      for (const [i, cy] of [[0, 480], [1, 640]]) { x.fillStyle = 'rgba(255,255,255,.85)'; for (const [dx, r] of [[-70, 55], [0, 75], [80, 52]]) { x.beginPath(); x.arc(((t * (14 + i * 8) + i * 500) % (W + 400)) - 200 + dx, cy, r, 0, 7); x.fill(); } }
      const g = document.createElement('canvas'); g.width = 100; g.height = 75; const gx = g.getContext('2d'); gx.imageSmoothingEnabled = false;
      D.drawBack(gx, { ground: 'meadow', sky: 'bunting', back: 'tree', floor: 'flowerbed', centre: 'pot' }); D.drawAmbient(gx, { ambient: 'butterflies' }, t, { lights: true });
      // a gingham blanket and a basket, in the game's own pixels
      for (let yy = 56; yy < 70; yy++) for (let xx = 27; xx < 74; xx++) { const c = ((xx >> 1) + (yy >> 1)) % 2 === 0; gx.fillStyle = c ? '#ff8fa3' : '#ffe3ea'; if (Math.abs(xx - 50) + (yy - 63) * .4 < 30) gx.fillRect(xx, yy, 1, 1); }
      gx.fillStyle = '#a8693a'; gx.fillRect(58, 52, 9, 5); gx.fillStyle = '#e0a060'; gx.fillRect(59, 53, 7, 3); gx.fillStyle = '#ff5f6e'; gx.fillRect(60, 51, 5, 2);
      const walk = clamp(a / 1.0, 0, 1), mx = 8 + 34 * outQ(walk), hp = walk < 1 ? Math.abs(Math.sin(a * 9)) * 3 : Math.abs(Math.sin(t * 5)) * 1;
      const same = t >= EV.same;
      const pip = wornSprite('adult', { race: 'shroomling', variant: 'daisy', mood: 'happy', outfit: { body: 'sweater' } }), me = wornSprite('adult', { ...MOCHI, mood: 'happy', outfit: { head: 'crown', face: 'hearts', neck: 'bowtie', body: 'sweater' } });
      gx.drawImage(pip, 52, 66 - 54 - PAD + 8 - Math.round(hp * .4) + 0, 48, 48 + PAD);
      gx.drawImage(me, Math.round(mx) - 24 + 0, 66 - 54 - PAD + 8 - Math.round(hp), 48, 48 + PAD);
      const sc = 10.8, gy0 = 420; x.save(); x.imageSmoothingEnabled = false; x.translate(0, sway * .3); x.drawImage(g, 0, gy0, 100 * sc, 75 * sc); x.restore();
      overlay(t, id); chip('on time ✓'.replace(' ✓', ''), 900, 230, 9999, t);
      // the twist
      if (t >= EV.same) chip('same sweater', W / 2 - 230, 1285, EV.same, t, { size: 46, col: PINK, rot: -.05 });
      if (t >= EV.fate) { const f = back(k01(t, EV.fate, EV.fate + .3)); x.save(); x.translate(W / 2, 880); x.scale(f * (1 + .06 * Math.sin(t * 9)), f * (1 + .06 * Math.sin(t * 9))); heart(0, 0, 150, PINK, '#fff'); x.restore(); chip("it's fate", W / 2 + 200, 1285, EV.fate + .1, t, { size: 46, col: LAV, rot: .05 }); for (let i = 0; i < 8; i++) { const p = k01(t, EV.fate + i * .07, EV.fate + 1.4 + i * .07); if (p > 0 && p < 1) { x.save(); x.globalAlpha = 1 - p; heart(W / 2 + (i - 3.5) * 100, 760 - 360 * outQ(p), 40, [PINK, LAV, '#fff'][i % 3], '#fff'); x.restore(); } } }
      // her timer finishes: she made it
      x.save(); x.translate(900, 230); chip('made it', 0, 0, EV.arrive + .6, t, { size: 40, col: MINT }); x.restore();
      watermark(); captions(t); flash(t, st); return C.toDataURL('image/jpeg', .95);
    }
    if (id === 'outro') {
      const a = t - st, k = back(k01(a, 0, .4));
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffe3ee'); g.addColorStop(.5, '#f3e6ff'); g.addColorStop(1, '#dff3f2'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 12; i++) { const px = (i * 197 + 80) % W + Math.sin(t + i) * 22, py = H + 60 - ((t * (46 + i % 4 * 16) + i * 170) % (H + 140)); heart(px, py, 22 + (i % 3) * 8, ['#ffc2dc', '#e3d6ff', '#fff'][i % 3]); }
      say('crown or no crown?', W / 2, 400, 98, { pop: k, rot: -.02 });
      for (const [i, label, o, n] of [[0, '1  crown', { head: 'crown', face: 'hearts', neck: 'bowtie', body: 'sweater' }, 'comment 1'], [1, '2  no crown', { face: 'hearts', neck: 'bowtie', body: 'sweater' }, 'comment 2']]) {
        const cx = 300 + i * 480, cy = 880, kk = back(k01(a, .15 + i * .15, .5 + i * .15)); x.save(); x.translate(cx, cy); x.scale(kk, kk); x.rotate(i ? .03 : -.03);
        x.shadowColor = 'rgba(120,60,150,.25)'; x.shadowBlur = 30; x.shadowOffsetY = 14; x.fillStyle = CREAM; rr(-215, -270, 430, 540, 36); x.fill(); x.shadowColor = 'transparent';
        const gg = x.createLinearGradient(0, -240, 0, 140); gg.addColorStop(0, '#ffe1f0'); gg.addColorStop(1, '#e4d8ff'); x.fillStyle = gg; rr(-190, -245, 380, 380, 20); x.fill();
        const h = hop(t - st - i * .2, 14); mochi({ mood: 'happy', outfit: o }, 0, 105 + h.dy, 7.2, { sq: h.sq });
        x.font = '600 50px Fredoka'; x.textAlign = 'center'; x.fillStyle = INK; x.fillText(label, 0, 205); x.font = '700 32px Nunito'; x.fillStyle = DPINK; x.fillText(n, 0, 248); x.restore(); }
      if (t >= EV.comments) { const q = back(k01(t, EV.comments, EV.comments + .3)); x.save(); x.translate(W / 2, 1290); x.scale(q, q); x.fillStyle = INK; rr(-350, -52, 700, 104, 52); x.fill(); x.font = '600 48px Fredoka'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('Bubby · free on Chrome + Edge', 0, 3); x.restore(); }
      watermark(); captions(t); flash(t, st); return C.toDataURL('image/jpeg', .95);
    }
    /* the room scenes: a camera with a little sway, punched in on every cut */
    const z = punch(t, st) * (id === 'check' && t < EV.details ? 1 + .04 * k01(t, EV.fitCheck, EV.details) : 1);
    x.save(); x.translate(W / 2 + sway, 900); x.scale(z, z); x.translate(-W / 2, -900);
    room(t); rail(t, id === 'hook' || id === 'fit' || id === 'on' ? 1 : .0);
    const h = hop(t);
    let o = { mood: 'happy', outfit: {} }, gy = GY + h.dy, sc = SCALE, sq = h.sq, cx = W / 2, flip = 1;
    if (id === 'hook') { o = { mood: t % 3 < .12 ? 'normal' : 'happy', blink: t % 3 < .12, outfit: { head: 'petalbow' } }; }
    if (id === 'skin') {
      o = { mood: t < EV.rinse ? 'normal' : 'happy', blink: t < EV.rinse, outfit: { head: 'petalbow' } };
    }
    if (id === 'fit') {
      const look = t >= EV.sweaterTry ? 'sweater' : t >= EV.shades ? 'shades' : 'wizard', age = t - (look === 'sweater' ? EV.sweaterTry : look === 'shades' ? EV.shades : EV.wizard);
      o = look === 'wizard' ? { mood: 'angry', outfit: { head: 'wizard', body: 'overalls' } } : look === 'shades' ? { mood: 'normal', outfit: { face: 'shades', neck: 'scarf', body: 'tee' } } : { mood: 'happy', outfit: { body: 'sweater', head: 'petalbow' } };
      sq = age < .3 ? 1 + .18 * Math.sin(k01(age, 0, .3) * Math.PI) : h.sq; if (look !== 'sweater') gy = GY;
    }
    if (id === 'on') { o = { mood: 'happy', outfit: outfitAt(t) }; if (!o.outfit.head) o.outfit.head = 'petalbow'; }
    if (id === 'spark') { o = { mood: t < EV.spray + .4 ? 'normal' : 'happy', blink: t >= EV.spray + .1 && t < EV.spray + .5, outfit: { head: 'crown', face: 'hearts', neck: 'bowtie', body: 'sweater' } }; }
    let bx = cx, bsc = sc;
    if (id === 'check') {
      o = { mood: 'happy', outfit: { head: 'crown', face: 'hearts', neck: 'bowtie', body: 'sweater' } };
      const spin = k01(t, EV.fitCheck + .2, EV.fitCheck + 1.5); flip = Math.cos(spin * Math.PI * 2);
      if (t >= EV.details) { const m = outQ(k01(t, EV.details, EV.details + .5)); bsc = SCALE - 4 * m; gy = GY - 420 * m + h.dy * .5; }
    }
    // shadow and Mochi
    x.save(); x.fillStyle = 'rgba(150,90,170,.2)'; x.beginPath(); x.ellipse(bx, (id === 'check' && t >= EV.details ? GY - 420 * outQ(k01(t, EV.details, EV.details + .5)) : GY) + 6, 230 * bsc / 12, 34 * bsc / 12, 0, 0, 7); x.fill(); x.restore();
    // puffs go behind her (so they never smudge her face)
    if (id === 'on') for (const [at, key] of [[EV.sweater, 'sweater'], [EV.bowtie, 'bowtie'], [EV.hearts, 'hearts'], [EV.crown, 'crown']]) { const [fx, fy] = FACE(bx, GY + h.dy, SCALE); poof(fx + PIECE[key][0] * SCALE, fy + PIECE[key][1] * SCALE * .55 + 60, t - at, 1.1); }
    mochi(o, bx, gy, bsc, { sq, flip });
    if (id === 'skin') {
      // foam on her face, then a rinse of water drops and a glow
      const [fx, fy] = FACE(bx, GY + h.dy, SCALE), a = t - EV.wash, foam = clamp(a / .8, 0, 1) * (t < EV.rinse ? 1 : 1 - k01(t, EV.rinse, EV.rinse + .3));
      if (foam > 0) for (let i = 0; i < 16; i++) { const ang = i * 2.4, rad = 40 + (i % 5) * 26, px = fx + Math.cos(ang) * rad * 1.1, py = fy + Math.sin(ang) * rad * .9, r = (16 + (i % 4) * 7) * foam; x.fillStyle = 'rgba(255,255,255,.96)'; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.strokeStyle = 'rgba(190,225,255,.9)'; x.lineWidth = 3; x.stroke(); x.fillStyle = 'rgba(190,225,255,.9)'; x.beginPath(); x.arc(px - r * .3, py - r * .3, r * .22, 0, 7); x.fill(); }
      if (t >= EV.rinse) { const b = t - EV.rinse; for (let i = 0; i < 14; i++) { const p = k01(b, i * .02, .9 + i * .02); if (p > 0 && p < 1) { x.save(); x.globalAlpha = 1 - p; x.fillStyle = '#9fd6ff'; x.beginPath(); x.arc(fx + (i - 7) * 34, fy - 120 + 340 * p * p, 11, 0, 7); x.fill(); x.restore(); } } for (let i = 0; i < 6; i++) sparkle(fx + Math.cos(i * 1.05 + t * 3) * 190, fy + Math.sin(i * 1.05 + t * 3) * 150, 18 + (i % 2) * 8, '#fff', t * 2); }
      chip('dewdrop skincare', W / 2 - 240, 1150, EV.wash + .3, t, { size: 40, col: '#9fd6ff', rot: -.04 });
    }
    if (id === 'fit') {
      const look = t >= EV.sweaterTry ? 2 : t >= EV.shades ? 1 : 0, at = [EV.wizard, EV.shades, EV.sweaterTry][look], age = t - at;
      for (let i = 0; i < 7; i++) { x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(((i * 211 + t * 900) % (W + 200)) - 100, 700 + i * 95, 240, 5); }   // speed lines: this part is sped up
      if (look === 0 && t >= EV.no) { const k = back(k01(t, EV.no, EV.no + .18)); x.save(); x.translate(W / 2 - 250, 760); x.rotate(-.22); x.scale(k, k); x.fillStyle = 'rgba(255,255,255,.95)'; rr(-130, -75, 260, 150, 30); x.fill(); x.strokeStyle = '#ff6b6b'; x.lineWidth = 12; rr(-130, -75, 260, 150, 30); x.stroke(); x.font = '600 100px Fredoka'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ff6b6b'; x.fillText('NO', 0, 6); x.restore(); }
      if (look === 1 && t >= EV.mysterious) chip('too mysterious', W / 2 - 220, 780, EV.mysterious, t, { size: 46, col: LAV, rot: -.06 });
      if (look === 2 && t >= EV.yes) { const k = back(k01(t, EV.yes, EV.yes + .2)); x.save(); x.translate(W / 2 - 250, 760); x.rotate(-.12); x.scale(k, k); x.fillStyle = 'rgba(255,255,255,.95)'; rr(-150, -75, 300, 150, 30); x.fill(); x.strokeStyle = MINT; x.lineWidth = 12; rr(-150, -75, 300, 150, 30); x.stroke(); x.font = '600 100px Fredoka'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2fb39a'; x.fillText('YES', 0, 6); x.restore(); for (let i = 0; i < 5; i++) heart(W / 2 + 200 + Math.cos(t * 3 + i) * 70, 800 - ((t - EV.yes) * 120 + i * 60) % 340, 30, PINK, '#fff'); }
      x.save(); x.translate(900, 470); x.font = '600 44px Fredoka'; x.fillStyle = '#fff'; x.strokeStyle = DPINK; x.lineWidth = 9; x.lineJoin = 'round'; x.textAlign = 'center'; x.strokeText('▶▶ 2x', 0, 0); x.fillText('▶▶ 2x', 0, 0); x.restore();
    }
    if (id === 'on') { const [fx, fy] = FACE(bx, GY + h.dy, SCALE);
      [['sweater', EV.sweater, 'heart sweater'], ['bowtie', EV.bowtie, 'bow tie'], ['hearts', EV.hearts, 'heart glasses'], ['crown', EV.crown, 'crown']].forEach(([key, at, name], i) => {
        const p = k01(t, at - .22, at); if (p > 0 && p < 1) { const sx = 920 - (920 - fx) * outQ(p), sy = 660 + (fy + PIECE[key][1] * SCALE * .6 - 660) * outQ(p) - Math.sin(p * Math.PI) * 120; sparkle(sx, sy, 34 * (1 - p * .4), '#fff', t * 8); sparkle(sx, sy, 20, GOLD, -t * 6); }
        chip(name, [W / 2 - 280, W / 2 + 280, W / 2 - 280, W / 2 + 280][i], [820, 900, 1000, 1080][i] - 80, at + .1, t, { size: 38, col: [PINK, '#ff9a9a', LAV, GOLD][i], rot: [-.05, .05, -.03, .04][i] }); }); }
    if (id === 'spark') {
      // a perfume bottle: a cloud of sparkle sprayed over her
      const a = t - EV.spray, k = back(k01(t, EV.spray - .3, EV.spray)); x.save(); x.translate(W / 2 + 330, 900); x.rotate(-.25); x.scale(k, k);
      x.fillStyle = '#ffc2dc'; rr(-48, -20, 96, 130, 28); x.fill(); x.strokeStyle = DPINK; x.lineWidth = 6; rr(-48, -20, 96, 130, 28); x.stroke(); x.fillStyle = GOLD; rr(-26, -64, 52, 48, 10); x.fill(); x.strokeStyle = '#c99a1c'; x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 52, 22, 0, 7); x.fill(); heart(0, 52, 26, PINK); x.restore();
      if (a > 0 && a < 1.4) for (let i = 0; i < 22; i++) { const p = k01(a, i * .02, .9 + i * .02); if (p > 0 && p < 1) { x.save(); x.globalAlpha = 1 - p; const sx = W / 2 + 280 - 330 * outQ(p) + Math.sin(i * 2.1) * 40, sy = 880 + Math.cos(i * 1.7) * 70 * p - 120 * p; sparkle(sx, sy, 14 + (i % 3) * 7, i % 2 ? '#fff' : GOLD, t * 4 + i); x.restore(); } }
      if (a > .3) chip('final touch', W / 2 - 250, 1180, EV.spray + .3, t, { size: 40, col: GOLD, rot: -.05 });
    }
    if (id === 'check') {
      const a = t - EV.fitCheck;
      if (t < EV.details) {
        // the viewfinder: corners, a REC dot, and FIT CHECK
        x.save(); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 8; x.lineCap = 'round'; const m = 90, L = 80; for (const [px, py, sx2, sy2] of [[m, 520, 1, 1], [W - m, 520, -1, 1], [m, 1340, 1, -1], [W - m, 1340, -1, -1]]) { x.beginPath(); x.moveTo(px, py + sy2 * L); x.lineTo(px, py); x.lineTo(px + sx2 * L, py); x.stroke(); } x.restore();
        say('FIT CHECK', W / 2, 600, 118, { pop: back(k01(a, 0, .3)), rot: -.025 });
        if (t >= EV.ten) { const f = back(k01(t, EV.ten, EV.ten + .3)); x.save(); x.translate(W / 2, 1230); x.scale(f, f); x.fillStyle = '#fff'; rr(-330, -76, 660, 152, 40); x.fill(); x.strokeStyle = PINK; x.lineWidth = 8; rr(-330, -76, 660, 152, 40); x.stroke(); for (let i = 0; i < 5; i++) star(-250 + i * 68, -16, 30, true); x.font = '600 62px Fredoka'; x.fillStyle = INK; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('10/10', 108, -16); x.font = '700 34px Nunito'; x.fillStyle = '#7a5a95'; x.textAlign = 'center'; x.fillText('no notes', 0, 42); x.restore(); }
      } else {
        // outfit details: the real shop items and prices (the Blossom size)
        const k = back(k01(t, EV.details + .1, EV.details + .5)); x.save(); x.translate(W / 2, 1165); x.rotate(-.015); x.scale(k, k);
        x.shadowColor = 'rgba(120,60,150,.28)'; x.shadowBlur = 36; x.shadowOffsetY = 16; x.fillStyle = CREAM; rr(-455, -240, 910, 480, 36); x.fill(); x.shadowColor = 'transparent';
        x.fillStyle = 'rgba(255,200,220,.85)'; x.save(); x.translate(-300, -245); x.rotate(-.1); x.fillRect(-70, -24, 140, 48); x.restore();
        x.font = '600 52px Fredoka'; x.fillStyle = DPINK; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('outfit details', -400, -190); heart(380, -190, 40, PINK);
        const rows = [['little crown', '120', GOLD], ['heart glasses', '120', '#ff5f86'], ['heart sweater', '120', '#ffe08a'], ['bow tie', '60', '#e8524a']];
        rows.forEach(([n, price, col], i) => { const at2 = EV.detailLines[Math.min(2, i)] + (i === 3 ? .3 : 0) - .2, kk = k01(t, at2, at2 + .25), y = -105 + i * 78; x.save(); x.globalAlpha = kk; x.translate((1 - kk) * 40, 0); x.fillStyle = col; x.beginPath(); x.arc(-380, y, 20, 0, 7); x.fill(); x.fillStyle = INK; x.font = '600 46px Fredoka'; x.fillText(n, -335, y + 2); x.textAlign = 'right'; x.fillStyle = DPINK; x.fillText(`★ ${price}`, 400, y + 2); x.textAlign = 'left'; x.restore(); });
        x.font = '700 30px Nunito'; x.fillStyle = '#7a5a95'; x.fillText('Blossom size · Bubby shop · points you earn playing', -400, 200); x.restore();
      }
    }
    x.restore();
    overlay(t, id);
    if (id === 'hook') {
      // the opening title: specific, and already mid-task (no greeting)
      const k = back(k01(t, 0, .3)), away = k01(t, EV.titleAway - .3, EV.titleAway + .3);
      if (away < 1) { x.save(); x.globalAlpha = 1 - away; say('GRWM for my', W / 2, 520, 96, { pop: k, rot: -.02 }); say('first picnic date', W / 2, 640, 112, { pop: k, rot: .015 }); basket(W / 2, 770, 3); x.restore(); }
    }
    // the cut flash and a REC dot, like a phone camera
    flash(t, st); if (id === 'check' && t >= EV.fitCheck && t < EV.fitCheck + .3) flash(t, EV.fitCheck);
    if (id === 'on') [EV.sweater, EV.bowtie, EV.hearts, EV.crown].forEach(a => { if (t >= a && t - a < .12) { x.fillStyle = `rgba(255,255,255,${.5 * (1 - (t - a) / .12)})`; x.fillRect(0, 0, W, H); } });
    watermark(); captions(t);
    return C.toDataURL('image/jpeg', .95);
  };
}, { TL, EV, TOTAL });

const frames = Math.ceil(TOTAL * FPS);
const silent = join(out, 'video-silent.mp4');
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium', '-r', String(FPS), silent], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < frames; f++) {
  const url = await page.evaluate(t => window.render(t), f / FPS);
  const buf = Buffer.from(url.split(',')[1], 'base64');
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if (f === Math.round((EV.ten + .4) * FPS)) await writeFile(join(out, 'cover.jpg'), buf);   // the fit check with 10/10
  if (f % 90 === 0) process.stdout.write(`  ${f}/${frames}\r`);
}
ff.stdin.end();
await new Promise((res, rej) => ff.on('close', c => c ? rej(new Error('ffmpeg ' + c)) : res()));
await close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const mix = (music, file) => new Promise((res, rej) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', join(out, 'voice.wav'), '-i', join(out, 'sfx.wav'), '-i', join(out, 'bed.wav'),
  '-filter_complex', `[1:a]aresample=44100,volume=1.0[v];[2:a]volume=.4[s];[3:a]volume=${music ? .34 : 0}[m];[v][s][m]amix=inputs=3:normalize=0:duration=longest,loudnorm=I=-14:TP=-1.5:LRA=11[a]`,
  '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(TOTAL), '-movflags', '+faststart', join(out, file)], { stdio: 'inherit' }).on('close', c => c ? rej(new Error('mix ' + c)) : res()));
await mix(true, 'bubby-influencer-grwm-tiktok.mp4');
await mix(false, 'bubby-influencer-grwm-tiktok-no-music.mp4');
console.log(`\ndist/influencer/bubby-influencer-grwm-tiktok.mp4 · bubby-influencer-grwm-tiktok-no-music.mp4 · cover.jpg (${frames} frames, ${TOTAL.toFixed(1)} s)`);
