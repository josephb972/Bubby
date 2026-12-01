// HOW-TO TikTok for the clothes and garden shop, with a voice-over: "How to dress your Bubby, in six easy steps".
// A friendly voice (Kokoro, a free open-source neural voice) takes you through six steps; the picture is the real shop in the real
// extension (tools/howto/capture.mjs), zoomed and tapped in time with the words, with karaoke captions that follow the voice.
// Usage:  node tools/howto/render.mjs   (runs everything: the voice, the real screenshots, the frames, the music and the mix)
//   needs Playwright with Chromium, ffmpeg, and a Python venv with kokoro-onnx (see tools/howto/README.md)
//   → dist/howto/bubby-howto-tiktok.mp4             voice-over + music + sound effects, about -15 LUFS
//     dist/howto/bubby-howto-tiktok-no-music.mp4    voice-over + sound effects only (to add a trending sound in TikTok)
//     dist/howto/cover.jpg
import { spawn, execFileSync } from 'node:child_process';
import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { openPage, repo } from '../lib/page.mjs';

const out = join(repo, 'dist', 'howto');
await mkdir(out, { recursive: true });
const FPS = 30;
const PY = process.env.HOWTO_PYTHON, MODEL = process.env.HOWTO_KOKORO;
if (!existsSync(join(out, 'voice.wav')) || process.env.HOWTO_REVOICE) {
  if (!PY || !MODEL) throw new Error('Set HOWTO_PYTHON (a python with kokoro-onnx) and HOWTO_KOKORO (the folder with kokoro-v1.0.onnx and voices-v1.0.bin), see tools/howto/README.md');
  console.log('recording the voice-over…');
  console.log(execFileSync(PY, [join(repo, 'tools/howto/tts.py'), MODEL, out], { encoding: 'utf8' }));
}
if (!existsSync(join(out, 'shots', 'pod-day.png')) || process.env.HOWTO_RECAPTURE) {
  console.log('recording the real shop…');
  execFileSync('node', [join(repo, 'tools/howto/capture.mjs'), out], { stdio: 'inherit' });
}
const TL = JSON.parse(await readFile(join(out, 'timeline.json'), 'utf8'));
const boxes = JSON.parse(await readFile(join(out, 'boxes.json'), 'utf8'));
const shots = {};
for (const f of await readdir(join(out, 'shots'))) shots[f.replace('.png', '')] = 'data:image/png;base64,' + (await readFile(join(out, 'shots', f))).toString('base64');
const TOTAL = TL.total;

/* ---------- the moments, from the voice's own timing (a phrase's words are placed by where they fall in the sentence) ---------- */
const SC = Object.fromEntries(TL.scenes.map(s => [s.id, s]));
const startOf = (ph, sub) => { const i = ph.text.indexOf(sub); if (i < 0) throw new Error(`"${sub}" is not in "${ph.text}"`); return ph.start + (ph.end - ph.start) * i / ph.text.length; };
const P = (id, n) => SC[id].phrases[n];
const EV = {
  tapShop: P('shop', 0).start + 1.0,
  pointsAt: P('shop', 1).start + .2,
  freeAt: startOf(P('base', 0), 'free gift'),
  chips: ['Bulb', 'Bud', 'Blossom', 'Elder'].map(w => startOf(P('sizes', 1), w)),
  keepAt: startOf(P('sizes', 2), 'every future'),
  tapBuy: startOf(P('outfit', 1), 'Tap buy') + .35,
  tapConfirm: startOf(P('outfit', 1), 'confirm') + .15,
  bought: startOf(P('outfit', 1), 'done') + .1,
  undoAt: startOf(P('outfit', 1), 'ten seconds'),
  hearts: startOf(P('acc', 0), 'Heart glasses'), bowtie: startOf(P('acc', 0), 'a bow tie'), crown: startOf(P('acc', 1), 'crown'),
  bunting: startOf(P('garden', 0), 'Bunting'), tree: startOf(P('garden', 0), 'an apple tree'), lantern: startOf(P('garden', 0), 'a lantern'), fireflies: startOf(P('garden', 0), 'fireflies'),
  lightsOff: P('garden', 1).start + .15, glowAt: startOf(P('garden', 1), 'glow'),
  ready: P('reveal', 0).start, cta: P('reveal', 1).start,
};

/* ---------- the sound: a gentle bed, and small sound effects on every tap, pop and ding ---------- */
console.log('mixing the sound effects and the music bed…');
const SR = 44100, N = Math.ceil(TOTAL * SR);
const music = new Float32Array(N), sfx = new Float32Array(N);
const midi = m => 440 * 2 ** ((m - 69) / 12);
let seed = 3; const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
function bell(buf, at, f, vol = .1, dur = .8) { const s0 = Math.floor(at * SR), n = Math.floor(dur * SR); for (let i = 0; i < n && s0 + i < N; i++) { const t = i / SR, env = Math.min(1, t / .004) * Math.exp(-t * 4.4); buf[s0 + i] += (Math.sin(2 * Math.PI * f * t) + .3 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 10)) * env * vol; } }
function marimba(buf, at, f, vol = .1, dur = .45) { const s0 = Math.floor(at * SR), n = Math.floor(dur * SR); for (let i = 0; i < n && s0 + i < N; i++) { const t = i / SR, env = Math.min(1, t / .003) * Math.exp(-t * 9); buf[s0 + i] += (Math.sin(2 * Math.PI * f * t) + .45 * Math.sin(8 * Math.PI * f * t) * Math.exp(-t * 28)) * env * vol; } }
function tone(buf, at, dur, f, vol, { to = null, a = .006, r = .05 } = {}) { const s0 = Math.floor(at * SR), n = Math.floor((dur + r) * SR); let ph = 0; for (let i = 0; i < n && s0 + i < N; i++) { const t = i / SR, fr = to ? f * (to / f) ** Math.min(1, t / dur) : f; ph = (ph + fr / SR) % 1; buf[s0 + i] += Math.sin(ph * 2 * Math.PI) * Math.min(1, t / a) * (t > dur ? Math.max(0, 1 - (t - dur) / r) : 1) * vol; } }
function tick(buf, at, vol, dur = .04) { const s0 = Math.floor(at * SR), n = Math.floor(dur * SR); let prev = 0; for (let i = 0; i < n && s0 + i < N; i++) { const nz = noise(); buf[s0 + i] += (nz - prev * .5) * Math.exp(-(i / SR) * 80) * vol; prev = nz; } }
const BEAT = 60 / 92, CH = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];   // C – Am – F – G, soft and slow
for (let bar = 0; bar * 4 * BEAT < TOTAL; bar++) {
  const t0 = bar * 4 * BEAT, c = CH[bar % 4];
  for (let e = 0; e < 8; e++) { const t = t0 + e * BEAT / 2; if (t < TOTAL - .5) marimba(music, t, midi(c[(e * 3) % 4]), e % 2 ? .05 : .075, .4); }
  marimba(music, t0, midi(c[0] - 24), .1, .6); marimba(music, t0 + 2 * BEAT, midi(c[0] - 24), .08, .6);
  if (bar >= 1) [0, 2, 3].forEach((b, i) => bell(music, t0 + b * BEAT, midi(c[(i * 2 + 1) % 4] + 12), .04, .9));
}
for (const m of [72, 76, 79, 84]) bell(music, TOTAL - 1.6, midi(m), .06, 1.6);
const tap = at => { tick(sfx, at, .22, .05); tone(sfx, at, .05, 900, .08, { to: 600 }); };
const pop = (at, k = 0) => { tone(sfx, at, .1, 420 + k * 80, .1, { to: 1200 + k * 120 }); tick(sfx, at, .08, .08); };
const sparkle = (at, ms, step = .06, vol = .07) => ms.forEach((m, i) => bell(sfx, at + i * step, midi(m), vol, .7));
pop(.05, 0);
tap(EV.tapShop); sparkle(EV.tapShop + .3, [84, 88], .06, .05); pop(P('shop', 0).start + .05, 1);
pop(SC.base.start + .1, 2); pop(EV.freeAt, 3); sparkle(EV.freeAt + .02, [88, 91, 96]);
EV.chips.forEach((t, i) => { pop(t, i); bell(sfx, t + .03, midi(84 + i * 3), .08, .5); });
pop(EV.keepAt, 4); sparkle(EV.keepAt + .05, [79, 83, 86, 91]);
tap(EV.tapBuy); tap(EV.tapConfirm); sparkle(EV.bought, [79, 83, 86, 91, 95], .06, .09); pop(EV.bought, 5);
for (let k = 0; k < 6; k++) tick(sfx, EV.undoAt + k * .5, .1, .03);                                  // the undo countdown ticks
[EV.hearts, EV.bowtie, EV.crown].forEach((t, i) => { pop(t, i); sparkle(t + .04, [84 + i * 2, 88 + i * 2, 93 + i * 2], .05, .07); });
[EV.bunting, EV.tree, EV.lantern, EV.fireflies].forEach((t, i) => { pop(t, i + 2); sparkle(t + .03, [86 + i, 91 + i], .06, .06); });
tone(sfx, EV.lightsOff, .35, 230, .16, { to: 70 }); sparkle(EV.glowAt, [93, 96, 100, 105, 108], .07, .05);
sparkle(EV.ready, [72, 76, 79, 84, 88], .07, .09); sparkle(EV.cta, [76, 79, 84, 88, 91, 96], .08, .1);
for (let i = 0; i < SC.hook.phrases.length; i++) pop(SC.hook.phrases[i].start - .03, 0);
SC.hook && pop(0, 0);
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
await page.evaluate(async ({ TL, EV, boxes, shots }) => {
  const st = document.createElement('style');
  st.textContent = ['fredoka-latin-600-normal:Fredoka:600', 'nunito-latin-700-normal:Nunito:700'].map(s => { const [f, n, w] = s.split(':'); return `@font-face{font-family:${n};font-weight:${w};src:url(/fonts/${f}.woff2)}`; }).join('');
  document.head.appendChild(st);
  await Promise.all(['600 80px Fredoka', '700 40px Nunito'].map(f => document.fonts.load(f)));
  const { wornSprite, PAD } = await import('/art/sprites.js');
  const { looseGarment } = await import('/art/wardrobe.js');
  const img = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; });
  const IM = {}; for (const [k, v] of Object.entries(shots)) IM[k] = await img(v);
  const W = 1080, H = 1920, C = document.createElement('canvas'); C.width = W; C.height = H; document.body.appendChild(C);
  const x = C.getContext('2d');
  const PINK = '#ff7fb0', DPINK = '#d94f86', LAV = '#b9a4ff', MINT = '#7fd8c2', INK = '#5a3b6e', YEL = '#fff0a0', CREAM = '#fffaf5';
  const SC = Object.fromEntries(TL.scenes.map(s => [s.id, s])), P = (id, n) => SC[id].phrases[n];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), k01 = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const outQ = t => 1 - (1 - t) ** 3, back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, ease = t => t * t * (3 - 2 * t);
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };

  function heart(cx, cy, s, fill, stroke) { x.save(); x.translate(cx, cy); x.scale(s / 30, s / 30); x.beginPath(); x.moveTo(0, 10); x.bezierCurveTo(-34, -12, -16, -32, 0, -14); x.bezierCurveTo(16, -32, 34, -12, 0, 10); x.closePath(); if (stroke) { x.lineWidth = 7; x.lineJoin = 'round'; x.strokeStyle = stroke; x.stroke(); } x.fillStyle = fill; x.fill(); x.restore(); }
  function sparkle(cx, cy, s, col, rot = 0) { x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = col; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * .22 : s; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); x.restore(); }
  function background(t) {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffe3ee'); g.addColorStop(.5, '#f3e6ff'); g.addColorStop(1, '#dff3f2');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3;                                  // notebook-paper grid, drifting
    for (let i = -1; i < 20; i++) { const px = ((i * 60 + t * 10) % 1200); x.beginPath(); x.moveTo(px, 0); x.lineTo(px, H); x.stroke(); }
    for (let i = 0; i < 34; i++) { const py = i * 60; x.beginPath(); x.moveTo(0, py); x.lineTo(W, py); x.stroke(); }
    for (let i = 0; i < 12; i++) { const px = (i * 197 + 80) % W + Math.sin(t * .8 + i) * 22, py = H + 60 - ((t * (46 + i % 4 * 16) + i * 170) % (H + 140)); if (i % 3) heart(px, py, 20 + (i % 3) * 8, ['#ffc2dc', '#e3d6ff', '#fff'][i % 3]); else sparkle(px, py, 14, '#fff', t + i); }
  }
  function say(text, cx, cy, size, { pop = 1, rot = 0, stroke = 18, col = PINK, dcol = DPINK, fill = '#fff' } = {}) {
    x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(pop, pop); x.font = `600 ${size}px Fredoka`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.lineWidth = stroke; x.strokeStyle = dcol; x.strokeText(text, 0, 7); x.strokeStyle = col; x.strokeText(text, 0, 0); x.fillStyle = fill; x.fillText(text, 0, 0); x.restore();
  }
  function logo(cx, cy, size) { x.save(); x.font = `600 ${size}px Fredoka`; x.textBaseline = 'middle'; x.lineJoin = 'round'; const a = x.measureText('Bub').width, w = a + x.measureText('by').width; x.lineWidth = size * .14; x.strokeStyle = '#fff'; x.strokeText('Bubby', cx - w / 2, cy); x.fillStyle = INK; x.fillText('Bub', cx - w / 2, cy); x.fillStyle = DPINK; x.fillText('by', cx - w / 2 + a, cy); x.restore(); }
  function watermark() { x.save(); x.font = '600 44px Fredoka'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,.9)'; rr(52, 196, 190, 68, 34); x.fill(); const a = x.measureText('Bub').width; x.fillStyle = INK; x.fillText('Bub', 80, 231); x.fillStyle = DPINK; x.fillText('by', 80 + a, 231); x.restore(); }

  /* --- karaoke captions: the word being spoken lights up --- */
  function captions(t) {
    const all = TL.scenes.flatMap(s => s.phrases), ph = all.find(p => t >= p.start - .05 && t < p.end + .3);
    if (!ph) return;
    x.save(); x.font = '600 56px Fredoka'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const words = ph.text.split(' '), tot = ph.text.length; let cum = 0;
    const ws = words.map(w => { const a = cum / tot; cum += w.length + 1; return { w, a, b: cum / tot, width: x.measureText(w).width + 22 }; });   // 22 px between words, so the outline never swallows the space
    const lines = [[]]; let lw = 0; for (const o of ws) { if (lw + o.width > 960 && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push(o); lw += o.width; }
    const prog = clamp((t - ph.start) / (ph.end - ph.start), 0, 1), enter = back(k01(t, ph.start - .05, ph.start + .12));
    lines.forEach((ln, i) => {
      const w = ln.reduce((s, o) => s + o.width, 0), y = 1415 + i * 72 + (1 - enter) * 20; let px = W / 2 - w / 2;
      for (const o of ln) {
        const on = prog >= o.a && prog < o.b + .02, done = prog >= o.b;
        x.save(); x.globalAlpha = Math.min(1, enter) * (t > ph.end + .1 ? 1 - k01(t, ph.end + .1, ph.end + .3) : 1);
        x.translate(px + o.width / 2, y); const s = on ? 1.12 : 1; x.scale(s, s); x.translate(-(px + o.width / 2), -y);
        x.lineWidth = 12; x.strokeStyle = DPINK; x.strokeText(o.w, px + 11, y + 4); x.strokeStyle = PINK; x.strokeText(o.w, px + 11, y); x.fillStyle = on ? YEL : (done ? '#fff' : 'rgba(255,255,255,.8)'); x.fillText(o.w, px + 11, y);
        x.restore(); px += o.width;
      }
    });
    x.restore();
  }
  /* --- the step header and the progress dots --- */
  const STEPS = [['shop', 'open the shop'], ['base', 'open Clothes'], ['sizes', 'choose the size'], ['outfit', 'buy it'], ['acc', 'add accessories'], ['garden', 'decorate the garden']];
  function header(t, id) {
    const i = STEPS.findIndex(s => s[0] === id); if (i < 0) return;
    const s = SC[id], k = back(k01(t, s.start - .05, s.start + .25));
    x.save(); x.translate(W / 2, 318); x.scale(k, k); x.font = '600 56px Fredoka'; const label = `step ${i + 1} · ${STEPS[i][1]}`, w = x.measureText(label).width + 80;
    x.fillStyle = '#fff'; rr(-w / 2, -48, w, 96, 48); x.fill(); x.strokeStyle = PINK; x.lineWidth = 8; rr(-w / 2, -48, w, 96, 48); x.stroke();
    x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, 0, 4); x.restore();
    for (let j = 0; j < 6; j++) { const cx = W / 2 - 125 + j * 50, done = j <= i; x.fillStyle = done ? PINK : 'rgba(255,255,255,.8)'; x.beginPath(); x.arc(cx, 392, done ? 12 : 9, 0, 7); x.fill(); if (j < i) { x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(cx - 5, 392); x.lineTo(cx - 1, 396); x.lineTo(cx + 6, 387); x.stroke(); } }
  }
  /* --- the card: a polaroid with tape, and a camera moving over the real screenshots --- */
  const CX = 70, CY = 430, CW = 940, CH = 900, IX = CX + 22, IY = CY + 22, IW = CW - 44, IH = CH - 44, SB = IW / 936;
  function card(drawIn, at, t) {
    const k = back(k01(t, at, at + .3)); x.save(); x.translate(W / 2, CY + CH / 2); x.scale(k, k); x.translate(-W / 2, -(CY + CH / 2));
    x.shadowColor = 'rgba(120,60,150,.28)'; x.shadowBlur = 40; x.shadowOffsetY = 20; x.fillStyle = CREAM; rr(CX, CY, CW, CH, 44); x.fill(); x.shadowColor = 'transparent';
    x.save(); rr(IX, IY, IW, IH, 28); x.clip(); x.fillStyle = '#85c3d0'; x.fillRect(IX, IY, IW, IH); drawIn(); x.restore();
    x.fillStyle = 'rgba(255,200,220,.85)'; for (const [tx, r] of [[CX + 120, -.12], [CX + CW - 120, .1]]) { x.save(); x.translate(tx, CY - 4); x.rotate(r); x.fillRect(-70, -26, 140, 52); x.restore(); }
    x.restore();
  }
  const camAt = (keys, t) => { let i = 0; for (let j = 0; j < keys.length; j++) if (keys[j].t <= t) i = j; const k = keys[i], p = keys[i - 1] || k, e = ease(clamp((t - k.t) / .5, 0, 1));
    return { img: k.img, prev: p.img, fade: p.img !== k.img ? clamp((t - k.t) / .25, 0, 1) : 1, cx: p.cx + (k.cx - p.cx) * e, cy: p.cy + (k.cy - p.cy) * e, z: p.z + (k.z - p.z) * e }; };
  const toCard = (c, px, py) => [IX + IW / 2 + (px - c.cx) * SB * c.z, IY + IH / 2 + (py - c.cy) * SB * c.z];
  function drawCam(c) {
    for (const [name, a] of [[c.prev, 1], [c.img, c.fade]]) { if (a <= 0 || (name === c.prev && c.fade >= 1 && c.prev !== c.img)) continue; const im = IM[name], s = SB * c.z;
      x.globalAlpha = a; x.imageSmoothingEnabled = true; x.drawImage(im, IX + IW / 2 - c.cx * s, IY + IH / 2 - c.cy * s, im.width * s, im.height * s); x.globalAlpha = 1; }
  }
  function ripple(c, box, at, t, life = .55) { const a = t - at; if (a < -.25 || a > life) return; const [px, py] = toCard(c, box.x + box.w / 2, box.y + box.h / 2), p = clamp(a / life, 0, 1);
    x.save(); if (a < 0) { x.fillStyle = 'rgba(255,255,255,.8)'; x.strokeStyle = INK; x.lineWidth = 6; x.beginPath(); x.arc(px + (-a) * 80, py + (-a) * 120, 30, 0, 7); x.fill(); x.stroke(); }
    else { x.globalAlpha = 1 - p; x.strokeStyle = DPINK; x.lineWidth = 10; x.beginPath(); x.arc(px, py, 26 + 70 * outQ(p), 0, 7); x.stroke(); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(px, py, 26, 0, 7); x.fill(); } x.restore(); }
  function ring(c, box, from, to, t, pad = 10) { if (t < from || t > to) return; const [x0, y0] = toCard(c, box.x, box.y), s = SB * c.z, p = .5 + .5 * Math.sin((t - from) * 9);
    x.save(); x.strokeStyle = DPINK; x.lineWidth = 7 + p * 3; rr(x0 - pad, y0 - pad, box.w * s + pad * 2, box.h * s + pad * 2, 22); x.stroke(); x.restore(); }
  function sticker(text, cx, cy, at, t, { rot = -.04, col = PINK, size = 54 } = {}) { if (t < at) return; const k = back(k01(t, at, at + .3)); x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(k, k);
    x.font = `600 ${size}px Fredoka`; const w = x.measureText(text).width + 90; x.fillStyle = '#fff'; rr(-w / 2, -size, w, size * 2, size); x.fill(); x.strokeStyle = col; x.lineWidth = 8; rr(-w / 2, -size, w, size * 2, size); x.stroke();
    x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 0, 4); heart(-w / 2 + 38, 0, 30, col); x.restore(); }
  // A try-on preview from the game, scaled up pixel by pixel
  function previewBig(name, cx, cy, wpx, at, t) { const k = back(k01(t, at, at + .25)), im = IM[name], h = wpx * im.height / im.width; x.save(); x.translate(cx, cy); x.scale(k, k); x.imageSmoothingEnabled = false;
    x.fillStyle = '#fff'; rr(-wpx / 2 - 14, -h / 2 - 14, wpx + 28, h + 28, 26); x.fill(); x.save(); rr(-wpx / 2, -h / 2, wpx, h, 16); x.clip(); x.drawImage(im, -wpx / 2, -h / 2, wpx, h); x.restore(); x.restore(); }
  function hop(t, amp = 26) { const p = (t % .65) / .65, s = Math.sin(p * Math.PI); return { dy: -amp * s, sq: 1 - .08 * (1 - s) ** 3 }; }
  function bubby(race, stage, o, cx, gy, sc, sq = 1) { const spr = wornSprite(stage, { race, ...o }); x.save(); x.imageSmoothingEnabled = false; x.translate(cx, gy); x.scale(1 / sq, sq); x.drawImage(spr, -24 * sc, -(48 + PAD) * sc + 2 * sc, 48 * sc, (48 + PAD) * sc); x.restore(); }
  const HANG = ['petalbow', 'beanie', 'crown', 'wizard', 'bowtie', 'scarf'], bb = new Map();
  function closet(t, k) {
    x.save(); x.globalAlpha = k; x.strokeStyle = '#d9a37a'; x.lineWidth = 14; x.lineCap = 'round'; x.beginPath(); x.moveTo(90, 700); x.lineTo(990, 700); x.stroke();
    HANG.forEach((id, i) => { const cx = 170 + i * 148, g = looseGarment(id, 'adult', { race: 'leafling', variant: 'daisy' }); x.save(); x.translate(cx, 700); x.rotate(Math.sin(t * 2.2 + i) * .06);
      x.strokeStyle = '#b98c68'; x.lineWidth = 7; x.beginPath(); x.arc(0, 30, 16, Math.PI * 1.1, Math.PI * 2.3); x.stroke(); x.beginPath(); x.moveTo(-54, 94); x.lineTo(0, 52); x.lineTo(54, 94); x.stroke();
      if (g) { let b = bb.get(id); if (!b) { const d = g.getContext('2d').getImageData(0, 0, g.width, g.height).data; let x0 = 99, y0 = 99, x1 = -1, y1 = -1; for (let p = 0; p < d.length; p += 4) if (d[p + 3]) { const X = (p / 4) % g.width, Y = ((p / 4) / g.width) | 0; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } b = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; bb.set(id, b); }
        const s = Math.min(6, 118 / b.w, 90 / b.h); x.imageSmoothingEnabled = false; x.drawImage(g, b.x, b.y, b.w, b.h, -b.w * s / 2, 64, b.w * s, b.h * s); } x.restore(); });
    x.restore();
  }
  const shotKeys = {
    shop: [{ t: SC.shop.start, img: 'pod-start', cx: 468, cy: 560, z: 1.0 }, { t: EV.tapShop + .35, img: 'shop-open', cx: 468, cy: 430, z: 1.0 }, { t: EV.pointsAt, img: 'shop-open', cx: 250, cy: 150, z: 1.8 }],
    base: [{ t: SC.base.start, img: 'clothes', cx: 468, cy: 560, z: 1.0 }, { t: P('base', 0).start + 1.0, img: 'clothes-bow', cx: 468, cy: 560, z: 1.0 }],
    sizes: [{ t: SC.sizes.start, img: 'sizes', cx: 468, cy: 700, z: 1.05 }],
    outfit: [{ t: SC.outfit.start, img: 'sizes', cx: 468, cy: 650, z: 1.08 }, { t: EV.tapBuy + .3, img: 'confirm', cx: 468, cy: 650, z: 1.08 }, { t: EV.bought, img: 'bought', cx: 468, cy: 650, z: 1.08 }],
  };
  const night = (a) => { x.fillStyle = `rgba(20,20,60,${a})`; x.fillRect(0, 0, W, H); };

  window.render = function (t) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    background(t);
    const scene = TL.scenes.find(s => t >= s.start && t < s.end) || TL.scenes[TL.scenes.length - 1], id = scene.id;
    if (id === 'hook') {
      const p1 = SC.hook.phrases[0], k = back(k01(t, 0, .35));
      say('how to dress', W / 2, 400, 120, { pop: k, rot: -.02 }); say('your Bubby', W / 2, 540, 128, { pop: k, rot: .015 });
      if (t > p1.start + .6) say('6 easy steps', W / 2, 668, 62, { pop: back(k01(t, p1.start + .6, p1.start + .85)), stroke: 14, col: LAV, dcol: '#7d68d0' });
      if (t > SC.hook.phrases[1].start - .05) closet(t, k01(t, SC.hook.phrases[1].start - .05, SC.hook.phrases[1].start + .3));
      const h = hop(t); x.save(); x.fillStyle = 'rgba(150,90,170,.18)'; x.beginPath(); x.ellipse(W / 2, 1280 + 6, 190, 30, 0, 0, 7); x.fill(); x.restore();
      bubby('leafling', 'adult', { variant: 'daisy', mood: 'happy', outfit: { head: 'petalbow' } }, W / 2, 1280 + h.dy, 10, h.sq);
    } else if (id === 'reveal' && t >= EV.cta) {
      /* the call to action */
      const a = t - EV.cta, kk = outQ(k01(a, 0, .5)), lk = back(k01(a, 0, .35));
      x.save(); x.translate(W / 2, 340); x.scale(lk, lk); logo(0, 0, 170); x.restore();
      say('now try it yourself', W / 2, 450, 50, { stroke: 12 });
      if (a > .5) { const q = back(k01(a, .5, .8)); x.save(); x.translate(W / 2, 545); x.scale(q, q); x.fillStyle = INK; rr(-330, -48, 660, 96, 48); x.fill(); x.font = '600 48px Fredoka'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('free on Chrome + Edge', 0, 3); x.restore(); }
      const im = IM['pod-day'], pw = 500, ph2 = pw * im.height / im.width; x.save(); x.translate(0, (1 - kk) * 1200); x.shadowColor = 'rgba(120,60,150,.3)'; x.shadowBlur = 50; x.shadowOffsetY = 20; rr((W - pw) / 2, 640, pw, ph2, 36); x.clip(); x.drawImage(im, (W - pw) / 2, 640, pw, ph2); x.restore();
      watermark(); captions(t); return C.toDataURL('image/jpeg', .95);
    } else {
      header(t, id);
      if (id === 'shop') { const c = camAt(shotKeys.shop, t); card(() => { drawCam(c); ripple(c, boxes.shopBtn, EV.tapShop, t); ring(c, { x: 18, y: 14, w: 330, h: 112 }, EV.pointsAt, EV.pointsAt + 2.6, t); }, scene.start, t); sticker('earn points by playing', W / 2, 1245, EV.pointsAt + .4, t, { size: 40 }); }
      if (id === 'base') { const c = camAt(shotKeys.base, t); card(() => { drawCam(c); if (c.img === 'clothes-bow') ring(c, boxes.bowCard, EV.freeAt, scene.end, t, 8); }, scene.start, t); sticker('free gift', W / 2 + 230, 1210, EV.freeAt - .1, t, { rot: .05 }); }
      if (id === 'sizes') {
        const c = camAt(shotKeys.sizes, t); card(() => { drawCam(c);
          const names = ['S', 'M', 'L', 'XL']; names.forEach((s, i) => ring(c, boxes.sizeChips[s], EV.chips[i], EV.chips[i] + .75, t, 6)); }, scene.start, t);
        sticker('buy once, keep forever', W / 2, 1245, EV.keepAt, t, { size: 40 });
      }
      if (id === 'outfit') {
        const c = camAt(shotKeys.outfit, t); card(() => { drawCam(c); ripple(c, boxes['confirm-btn'], EV.tapBuy, t); ripple(c, boxes['confirm-btn'], EV.tapConfirm, t);
          if (t >= EV.undoAt && t < SC.outfit.end) ring(c, boxes['bought-undo'], EV.undoAt, SC.outfit.end, t, 8); }, scene.start, t);
        if (t >= EV.undoAt) { const left = Math.max(0, 10 - (t - EV.undoAt) * 2.4); sticker(`undo within ${Math.ceil(left)}s`, W / 2, 1245, EV.undoAt, t, { size: 42, col: '#ffb88a' }); }
        else if (t >= EV.bought) sticker('bought!', W / 2, 1245, EV.bought, t, { size: 46, col: MINT });
      }
      if (id === 'acc') {
        const items = [['preview-hearts', 'heart glasses', EV.hearts], ['preview-bowtie', 'bow tie', EV.bowtie], ['preview-crown', 'little crown', EV.crown]];
        const cur = items.filter(i => t >= i[2]).pop() || ['preview-sweater', '', 0];   // until the glasses are named, Bubby still wears the sweater
        card(() => { x.fillStyle = '#e9f6f2'; x.fillRect(IX, IY, IW, IH); }, scene.start, t);
        previewBig(cur[0], W / 2, 800, 800, cur[2], t);
        items.forEach(([, name, at], i) => sticker(name, [W / 2 - 250, W / 2 + 250, W / 2][i], [1180, 1180, 1270][i], at + .1, t, { size: 40, col: [PINK, LAV, '#ffd56a'][i], rot: [-.05, .05, 0][i] }));
      }
      if (id === 'garden') {
        const names = [['preview-garden0', SC.garden.start], ['preview-bunting', EV.bunting], ['preview-tree', EV.tree], ['preview-lantern', EV.lantern], ['preview-fireflies', EV.fireflies]];
        const cur = names.filter(i => t >= i[1]).pop();
        const nightK = k01(t, EV.lightsOff, EV.lightsOff + .5);
        // lights off: the camera dives into the pod's little screen, where the lantern and the fireflies glow
        card(() => { x.fillStyle = '#e9f6f2'; x.fillRect(IX, IY, IW, IH);
          if (nightK > 0) { x.save(); x.globalAlpha = nightK; drawCam({ img: 'pod-night', prev: 'pod-night', fade: 1, cx: 361, cy: 672, z: 2.2 + .25 * k01(t, EV.lightsOff, SC.garden.end) }); x.restore(); } }, scene.start, t);
        if (nightK < 1) { x.save(); x.globalAlpha = 1 - nightK; previewBig(cur[0], W / 2, 800, 800, cur[1], t); x.restore(); }
        [['bunting', EV.bunting], ['apple tree', EV.tree], ['lantern', EV.lantern], ['fireflies', EV.fireflies]].forEach(([n, at], i) => { if (t < EV.lightsOff) sticker(n, [W / 2 - 250, W / 2 + 250, W / 2 - 250, W / 2 + 250][i], 1160 + (i > 1 ? 100 : 0), at + .05, t, { size: 38, col: [PINK, '#9bd68a', '#ffd56a', LAV][i], rot: [-.04, .04, .03, -.03][i] }); });
        if (t >= EV.glowAt - .3) sticker('it glows ✨'.replace(' ✨', ''), W / 2, 1245, EV.glowAt - .2, t, { size: 46, col: '#ffd56a' });
      }
      if (id === 'reveal') {
        const k = k01(t, EV.ready, EV.ready + .4); const im = IM['pod-day'], pw = 700, ph2 = pw * im.height / im.width, h = hop(t - EV.ready, 18);
        x.save(); x.translate(0, (1 - outQ(k)) * 900 + h.dy); x.shadowColor = 'rgba(120,60,150,.3)'; x.shadowBlur = 50; x.shadowOffsetY = 20; rr((W - pw) / 2, 470, pw, ph2, 36); x.clip(); x.drawImage(im, (W - pw) / 2, 470, pw, ph2); x.restore();
        for (let i = 0; i < 6; i++) { const p = k01(t, EV.ready + .2 + i * .12, EV.ready + 1.6 + i * .12); if (p > 0 && p < 1) { x.save(); x.globalAlpha = 1 - p; heart(W / 2 + (i - 2.5) * 130, 820 - 360 * outQ(p), 44, [PINK, LAV, '#fff'][i % 3], '#fff'); x.restore(); } }
      }
    }
    watermark(); captions(t);
    return C.toDataURL('image/jpeg', .95);
  };
}, { TL, EV, boxes, shots });

const frames = Math.ceil(TOTAL * FPS);
const silent = join(out, 'video-silent.mp4');
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium', '-r', String(FPS), silent], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < frames; f++) {
  const url = await page.evaluate(t => window.render(t), f / FPS);
  const buf = Buffer.from(url.split(',')[1], 'base64');
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if (f % 90 === 0) process.stdout.write(`  ${f}/${frames}\r`);
}
ff.stdin.end();
await new Promise((res, rej) => ff.on('close', c => c ? rej(new Error('ffmpeg ' + c)) : res()));
await close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const mix = (music, file) => new Promise((res, rej) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', join(out, 'voice.wav'), '-i', join(out, 'sfx.wav'), '-i', join(out, 'bed.wav'),
  '-filter_complex', `[1:a]aresample=44100,volume=1.0[v];[2:a]volume=.4[s];[3:a]volume=${music ? .38 : 0}[m];[v][s][m]amix=inputs=3:normalize=0:duration=longest,loudnorm=I=-14:TP=-1.5:LRA=11[a]`,
  '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(TOTAL), '-movflags', '+faststart', join(out, file)], { stdio: 'inherit' }).on('close', c => c ? rej(new Error('mix ' + c)) : res()));
await mix(true, 'bubby-howto-tiktok.mp4');
await mix(false, 'bubby-howto-tiktok-no-music.mp4');
await new Promise((res, rej) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '1.25', '-i', join(out, 'bubby-howto-tiktok.mp4'), '-frames:v', '1', '-q:v', '2', join(out, 'cover.jpg')]).on('close', c => c ? rej(new Error('cover ' + c)) : res()));   // the title card makes the cover
console.log(`\ndist/howto/bubby-howto-tiktok.mp4 · bubby-howto-tiktok-no-music.mp4 · cover.jpg (${frames} frames, ${TOTAL.toFixed(1)} s)`);
