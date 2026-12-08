// Trip scenes: where Bubby is while it is away (100×75 pixel screen, same style as the garden).
// Each activity has a static backdrop (drawn once and cached) and an animated foreground.
import { SW, SH, GROUND, PAD, E, ER, R, P, mk, wornSprite, faceCenter } from '../art/sprites.js';
import { tripInfo } from '../core/rules.js';
import { outfitFor } from '../core/shop.js';

const rows = (x, y0, y1, cols) => { const n = y1 - y0; for (let y = y0; y < y1; y++) R(x, 0, y, SW, 1, cols[Math.min(cols.length - 1, ((y - y0) / n * cols.length) | 0)]); };
const tri = (x, cx, top, base, hw, col) => { for (let y = top; y <= base; y++) { const w = Math.round((y - top) / (base - top) * hw); R(x, cx - w, y, w * 2 + 1, 1, col); } };
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sun = (x, cx, cy, r, col) => { E(x, cx, cy, r, r, col); };

/* ---------- Backdrops ---------- */
function pine(x, cx, base, h, snow) {
  R(x, cx, base - 3, 1, 3, '#5a3b22');
  for (let i = 0; i < 3; i++) tri(x, cx, base - h + i * 5, base - 4 + i * 1 - (2 - i) * 2, 4 + i * 2 - 1, '#2f6f45');
  if (snow) { tri(x, cx, base - h, base - h + 4, 3, '#f4fbff'); }
}
function mountainBg(x, lodge) {
  rows(x, 0, 40, ['#7ec8f2', '#9fd8f6', '#bfe6fa', '#dcf2fd']);
  sun(x, 84, 11, 5, '#fff3b0');
  tri(x, 24, 18, 52, 32, '#a8b8d8'); tri(x, 24, 18, 27, 9, '#ffffff');
  tri(x, 72, 10, 52, 34, '#8c9ec6'); tri(x, 72, 10, 22, 12, '#ffffff'); tri(x, 60, 28, 52, 20, '#7f92bb');
  R(x, 0, 51, SW, SH - 51, '#f2faff');
  const r = rnd(5);
  for (let i = 0; i < 60; i++) P(x, [r() * SW | 0, 53 + (r() * 22 | 0)], i % 2 ? '#d8ebf8' : '#ffffff');
  E(x, 20, 64, 22, 3, '#e3f1fb'); E(x, 78, 70, 26, 3, '#e3f1fb');
  pine(x, 6, 58, 22, true); pine(x, 16, 54, 16, true); pine(x, 94, 60, 24, true);
  if (lodge) {
    R(x, 68, 36, 28, 22, '#8a5a36'); R(x, 68, 36, 28, 1, '#a8724a');
    for (let y = 40; y < 58; y += 4) R(x, 68, y, 28, 1, '#74482a');
    tri(x, 82, 24, 37, 18, '#c9473f'); R(x, 66, 36, 32, 2, '#f4fbff');
    R(x, 73, 42, 7, 7, '#ffe27a'); R(x, 73, 45, 7, 1, '#b8863a'); R(x, 76, 42, 1, 7, '#b8863a');
    R(x, 86, 46, 6, 12, '#5b3820'); P(x, [90, 52], '#ffd34a');
    R(x, 88, 22, 4, 8, '#7a4a2a'); R(x, 87, 21, 6, 2, '#a8724a');
  }
}
function beachBg(x, umbrella) {
  rows(x, 0, 34, ['#72cdf4', '#98dcf8', '#bdeafa', '#d9f3fc']);
  R(x, 10, 9, 14, 3, '#ffffff'); R(x, 13, 7, 8, 3, '#ffffff'); R(x, 62, 15, 16, 3, '#ffffff'); R(x, 66, 13, 8, 3, '#ffffff');
  rows(x, 34, 52, ['#8fd6ee', '#4fb4e0', '#3a9fd6', '#2f8ec8']);
  R(x, 0, 34, SW, 1, '#d6f3ff');
  rows(x, 52, SH, ['#f6e3a6', '#f3dc9a', '#eed28a']);
  const r = rnd(11);
  for (let i = 0; i < 70; i++) P(x, [r() * SW | 0, 53 + (r() * 22 | 0)], i % 2 ? '#e2c27a' : '#fff0c0');
  ER(x, 90, 70, 5, 2, '#b8863a', '#e8a85f'); P(x, [89, 69, 91, 69], '#fff');
  // palm
  for (let i = 0; i < 18; i++) R(x, 12 + Math.round(Math.sin(i / 6) * 2), 56 - i * 1, 3, 1, i % 2 ? '#8a5a36' : '#a8724a');
  const top = [13, 38];
  for (const [dx, dy, rot] of [[-9, 2, -.5], [9, 2, .5], [-6, -5, -1.0], [6, -5, 1.0], [0, -7, 0]]) ER(x, top[0] + dx, top[1] + dy, 7, 2.2, '#2e7d3a', '#4cad55', rot);
  E(x, 13, 40, 2, 2, '#7a4a24');
  if (umbrella) {
    R(x, 76, 40, 1, 28, '#f4efe0');
    for (let k = -14; k <= 14; k++) { const h = Math.round(Math.sqrt(Math.max(0, 1 - (k / 15) ** 2)) * 8); R(x, 77 + k, 40 - h + 8, 1, h, Math.abs(Math.floor(k / 4)) % 2 ? '#ffffff' : '#e8524a'); }
    R(x, 62, 48, 30, 1, '#c93f38');
  }
}
function forestBg(x) {
  rows(x, 0, 56, ['#3f8a4e', '#4a9a52', '#5aa85a', '#6fb86a']);
  const r = rnd(3);
  for (let i = 0; i < 6; i++) { const cx = 14 + i * 16 + (r() * 6 | 0); R(x, cx, 6, 3, 52, '#35603a'); E(x, cx + 1, 6, 8, 9, '#3a7f46'); }
  for (let i = 0; i < 60; i++) E(x, r() * SW, r() * 30, 3 + r() * 3, 2 + r() * 2, i % 2 ? '#4f9d57' : '#2f6f3d');
  // trunks front
  R(x, 3, 0, 10, 62, '#6b4426'); R(x, 3, 0, 3, 62, '#84552f'); R(x, 87, 0, 10, 62, '#6b4426'); R(x, 87, 0, 3, 62, '#84552f');
  E(x, 8, 4, 16, 10, '#2e7a3c'); E(x, 92, 4, 16, 10, '#2e7a3c');
  rows(x, 56, SH, ['#7fc16a', '#6fb35e', '#63a653']);
  for (let i = 0; i < 90; i++) P(x, [r() * SW | 0, 57 + (r() * 18 | 0)], ['#8ed07a', '#5a9a4c', '#9ad886'][i % 3]);
  for (let i = 0; i < 9; i++) { const fx = 18 + r() * 64 | 0, fy = 60 + r() * 12 | 0; P(x, [fx, fy], ['#ffffff', '#ffd34a', '#ff9ccb'][i % 3]); }
  // sun beams
  x.globalAlpha = .16;
  for (const bx of [28, 46, 64]) for (let y = 0; y < 60; y++) R(x, bx + (y >> 2), y, 6, 1, '#fff6c8');
  x.globalAlpha = 1;
}
function skyline(x, col, seed, y0 = 58) {
  const r = rnd(seed); let cx = 0;
  while (cx < SW) { const w = 8 + (r() * 8 | 0), h = 14 + (r() * 22 | 0); R(x, cx, y0 - h, w, h, col); cx += w + 1; }
}
function windows(x, seed, y0, y1, col) {
  const r = rnd(seed);
  for (let i = 0; i < 40; i++) { const px = 2 + (r() * 96 | 0), py = y0 + (r() * (y1 - y0) | 0); P(x, [px, py, px + 1, py], col); }
}
function cityBg(x, id) {
  if (id === 'museum') {
    rows(x, 0, 60, ['#a8d8f4', '#c6e4f8', '#f8e0e4', '#fbd0c8']);
    // Eiffel tower
    for (let y = 0; y < 48; y++) { const w = Math.round(1 + y * .22); R(x, 82 - w, 8 + y, 1, 1, '#6a5a78'); R(x, 82 + w, 8 + y, 1, 1, '#6a5a78'); if (y % 8 === 0) R(x, 82 - w, 8 + y, w * 2 + 1, 1, '#6a5a78'); }
    R(x, 82, 2, 1, 6, '#6a5a78'); R(x, 70, 56, 5, 1, '#6a5a78'); R(x, 89, 56, 5, 1, '#6a5a78');
    skyline(x, '#d7c3d0', 4, 60);
    // museum
    R(x, 4, 30, 48, 30, '#f2ead8'); tri(x, 28, 18, 30, 26, '#e4d9c2'); R(x, 2, 29, 52, 2, '#d8cbb0'); P(x, [27, 24, 28, 24, 29, 24], '#b8a888');
    for (let i = 0; i < 5; i++) { R(x, 8 + i * 10, 32, 3, 24, '#fff8e8'); R(x, 8 + i * 10, 32, 1, 24, '#d8cbb0'); }
    R(x, 2, 56, 52, 4, '#d8cbb0'); R(x, 0, 60, SW, 15, '#c9b8a6');
    for (let i = 0; i < 24; i++) R(x, i * 4 + ((i % 2) * 2), 63 + (i % 3) * 4, 3, 1, '#b3a08c');
    // painting on easel
    R(x, 60, 40, 24, 20, '#7a4a24'); R(x, 62, 42, 20, 16, '#f6e4a8');
    E(x, 68, 51, 5, 4, '#6fb3d8'); E(x, 76, 49, 4, 5, '#e8524a'); E(x, 72, 55, 6, 2, '#5cbf5a'); E(x, 70, 46, 3, 2, '#ffd34a');
    R(x, 64, 60, 2, 8, '#5b3820'); R(x, 78, 60, 2, 8, '#5b3820');
  } else if (id === 'tea') {
    rows(x, 0, 60, ['#f6b8cc', '#f8cfd4', '#fbe2d0', '#fdf0d8']);
    sun(x, 24, 20, 9, '#fff7e0');
    // pagoda
    for (let i = 0; i < 4; i++) { const y = 20 + i * 10, w = 12 - i * 2; R(x, 78 - w + 3, y + 2, w * 2 - 6, 8, '#f2e4cc'); tri(x, 78, y - 4, y + 3, w + 3, '#b8403e'); R(x, 78 - w - 3, y + 3, w * 2 + 7, 1, '#7a2a28'); }
    R(x, 77, 10, 2, 8, '#7a2a28');
    R(x, 0, 62, SW, 13, '#9bc27e'); for (let i = 0; i < 40; i++) P(x, [(i * 37) % SW, 63 + (i * 11) % 11], i % 2 ? '#86b068' : '#b4d492');
    // cherry tree
    R(x, 8, 34, 4, 30, '#6b4426'); for (const [cx, cy, rx, ry] of [[10, 22, 14, 11], [2, 28, 9, 8], [20, 28, 9, 7], [14, 14, 9, 7]]) E(x, cx, cy, rx, ry, '#f7a7c3');
    const r = rnd(9); for (let i = 0; i < 40; i++) P(x, [r() * 28 | 0, 10 + (r() * 24 | 0)], i % 2 ? '#fbd0e0' : '#e87fa4');
    // low table
    R(x, 46, 62, 22, 3, '#7a4a24'); R(x, 48, 65, 2, 4, '#5b3820'); R(x, 64, 65, 2, 4, '#5b3820');
    E(x, 56, 61, 3.5, 1.4, '#ffffff'); R(x, 53, 59, 7, 3, '#fff8f0'); R(x, 53, 59, 7, 1, '#7fb77a');
  } else if (id === 'samba') {
    rows(x, 0, 60, ['#ff9a6a', '#ffb070', '#ffd080', '#ffe6a0']);
    sun(x, 76, 40, 11, '#ff7a5a');
    tri(x, 28, 24, 62, 14, '#7a5a7a'); tri(x, 36, 34, 62, 12, '#6a4a6a'); tri(x, 86, 30, 62, 16, '#7a5a7a');
    R(x, 0, 60, SW, 15, '#4a3a5a'); for (let i = 0; i < 20; i++) P(x, [(i * 29) % SW, 62 + (i * 7) % 12], '#6a5a7a');
    // bunting
    for (let i = 0; i < 10; i++) { const px = i * 11 + 2, py = 2 + Math.round(Math.sin(i / 10 * Math.PI) * -1) + (i % 2); R(x, i * 11, 1, 11, 1, '#3b2f4a'); tri(x, px + 4, py + 1, py + 8, 3, ['#e8524a', '#ffd34a', '#5cbf5a', '#3f86d6', '#ff9ccb'][i % 5]); }
  } else { // fountain (Rome)
    rows(x, 0, 60, ['#8ccaf0', '#aadcf6', '#d0ecf8', '#f8f0d8']);
    // colosseum
    R(x, 0, 18, 70, 38, '#d8c49a'); R(x, 0, 18, 70, 2, '#c4ae80');
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { const ax = 3 + i * 7.6, ay = 22 + row * 11; R(x, Math.round(ax), ay + 2, 4, 7, '#6a5a48'); E(x, Math.round(ax) + 2, ay + 2, 2, 2, '#6a5a48'); }
    R(x, 0, 56, SW, 19, '#e4d6b8'); for (let i = 0; i < 28; i++) R(x, (i * 13) % SW, 58 + (i * 5) % 16, 4, 1, '#cfbf9c');
    // fountain
    E(x, 74, 66, 18, 5, '#9aa0a8'); E(x, 74, 65, 16, 4, '#4fb4e0'); R(x, 72, 48, 5, 17, '#b8bec6'); E(x, 74, 48, 8, 2, '#b8bec6'); E(x, 74, 47, 6, 1.4, '#6fc6ee');
  }
}

const BG = new Map();
function backdrop(id, kind) {
  const key = id;
  let c = BG.get(key); if (c) return c;
  c = mk(SW, SH); const x = c.getContext('2d');
  if (kind === 'mountain') mountainBg(x, id === 'cocoa');
  else if (kind === 'beach') beachBg(x, id === 'tan');
  else if (kind === 'forest') forestBg(x);
  else cityBg(x, id);
  BG.set(key, c); return c;
}

/* ---------- Bubby, posed for the trip ---------- */
function bubby(sx, S, px, y0, time, o = {}) {
  const race = S.stage === 'baby' ? S.seedRace : S.race;
  const spr = wornSprite(S.stage, { mood: 'happy', mouth: o.mouth, variant: S.variant, chubby: S.chubby, blink: (time % 3.4) < .13, look: o.look || 0, race,
    fl: (S.race === 'emberling' || S.race === 'starling') ? ((time * 3) | 0) % 2 : 0, outfit: S.wardrobe ? outfitFor(S.wardrobe, S.stage) : undefined });
  sx.drawImage(spr, Math.round(px - 24), Math.round(y0 - PAD));
  return y0;
}
function shades(sx, S, px, y0) {
  const ey = faceCenter(S.stage, S.stage === 'baby' ? S.seedRace : S.race)[1] - 2;
  R(sx, Math.round(px) - 6, Math.round(y0 + ey), 12, 3, '#1e1e2a'); R(sx, Math.round(px) - 1, Math.round(y0 + ey), 2, 1, '#1e1e2a');
  P(sx, [Math.round(px) - 5, Math.round(y0 + ey)], '#6a6a88');
}
const shadow = (sx, px, y = GROUND + 1.5) => E(sx, px, y, 9, 1.6, 'rgba(40,60,80,.28)');
const note = (sx, x, y, col = '#fff') => { R(sx, x, y, 2, 2, col); R(sx, x + 1, y - 4, 1, 4, col); R(sx, x + 1, y - 4, 3, 1, col); };

/* ---------- Animated foregrounds ---------- */
const DRAW = {
  ski(sx, S, t) {
    const px = 12 + ((t * 16) % 78), y0 = GROUND - 46 + (((t * 6) | 0) % 2 ? -1 : 0);
    for (let i = 0; i < 4; i++) P(sx, [Math.round(px) - 14 - i * 5, GROUND + 1 - (i % 2), Math.round(px) - 15 - i * 5, GROUND], '#ffffff');
    bubby(sx, S, px, y0, t, { look: 1, mouth: 'open' });
    R(sx, Math.round(px) - 12, GROUND, 24, 2, '#d9504a'); R(sx, Math.round(px) - 12, GROUND + 1, 24, 1, '#8a2a28'); P(sx, [Math.round(px) + 12, GROUND - 1], '#d9504a');
    R(sx, Math.round(px) - 16, y0 + 28, 1, 20, '#5b6270'); R(sx, Math.round(px) + 17, y0 + 28, 1, 20, '#5b6270');
    snow(sx, t, 22);
  },
  cocoa(sx, S, t) {
    const px = 40; shadow(sx, px);
    const y0 = bubby(sx, S, px, GROUND - 46 - (((t * 1.4) | 0) % 2), t, { look: 1 });
    ER(sx, px + 12, y0 + 38, 3.4, 3, '#7a2a28', '#e8524a'); R(sx, px + 15, y0 + 36, 2, 3, '#c9d2dc');
    for (let i = 0; i < 3; i++) { const f = (t * .7 + i / 3) % 1; sx.globalAlpha = 1 - f; R(sx, Math.round(px + 11 + Math.sin(f * 8 + i) * 2), Math.round(y0 + 33 - f * 10), 1, 2, '#ffffff'); sx.globalAlpha = 1; }
    snow(sx, t, 16);
  },
  swim(sx, S, t) {
    const px = 50 + Math.sin(t * .7) * 20, wl = 52, y0 = wl - faceCenter(S.stage, S.stage === 'baby' ? S.seedRace : S.race)[1] - 7 + Math.round(Math.sin(t * 2.5));
    bubby(sx, S, px, y0, t, { look: Math.cos(t * .7) > 0 ? 1 : -1, mouth: 'open' });
    sx.globalAlpha = .88; R(sx, 0, wl, SW, SH - wl, '#3a9fd6'); sx.globalAlpha = 1;
    for (let i = 0; i < 14; i++) { const wx = (i * 9 + t * 8) % SW; R(sx, Math.round(wx), wl + (i % 3), 5, 1, '#d6f3ff'); }
    for (let i = 0; i < 5; i++) { const f = (t * 1.3 + i * .2) % 1; P(sx, [Math.round(px - 10 + i * 5), Math.round(wl - f * 9)], '#ffffff'); }
    E(sx, px, wl + 1, 11, 1.3, '#bfe9fb');
  },
  tan(sx, S, t) {
    const px = 40; R(sx, 22, 63, 38, 8, '#e8524a'); for (let i = 0; i < 6; i++) R(sx, 22 + i * 7, 63, 3, 8, '#ffffff'); R(sx, 22, 63, 38, 1, '#b83a34');
    const y0 = bubby(sx, S, px, GROUND - 47 - (((t * 1.2) | 0) % 2), t, { mouth: 'smile' });
    shades(sx, S, px, y0 + 1);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + t * .3; R(sx, Math.round(88 + Math.cos(a) * 10), Math.round(9 + Math.sin(a) * 10), 1, 1, '#ffe14a'); }
    R(sx, 80, 7, 1, 1, '#fff'); // sun glint
    sun(sx, 88, 9, 4, '#fff3a0');
  },
  hammock(sx, S, t) {
    const sw = Math.sin(t * .9) * 2, px = 50 + sw, sag = x => 36 + 15 * (1 - ((x - 50) / 36) ** 2);
    R(sx, 12, 38, 5, 3, '#c9a05a'); R(sx, 83, 38, 5, 3, '#c9a05a');
    bubby(sx, S, px, 10, t, { mouth: 'small' });
    // hammock cloth in front of the lower body
    for (let x = 15; x <= 85; x++) { const y = Math.round(sag(x + sw * ((x - 50) / 36) * -1 + sw)); R(sx, x, y, 1, 7, (x >> 2) % 2 ? '#e8a36b' : '#f2c08a'); R(sx, x, y, 1, 1, '#a8643a'); }
    for (let x = 15; x <= 85; x++) R(sx, x, Math.round(sag(x + sw)) + 7, 1, 1, '#a8643a');
    for (let i = 0; i < 2; i++) { const f = (t * .35 + i * .5) % 1; sx.globalAlpha = 1 - f; R(sx, Math.round(60 + i * 8 + f * 6), Math.round(20 - f * 14), 4, 1, '#ffffff'); R(sx, Math.round(62 + i * 8 + f * 6), Math.round(21 - f * 14), 2, 1, '#ffffff'); R(sx, Math.round(60 + i * 8 + f * 6), Math.round(22 - f * 14), 4, 1, '#ffffff'); sx.globalAlpha = 1; }
    leaves(sx, t);
  },
  birds(sx, S, t) {
    const px = 50; shadow(sx, px);
    bubby(sx, S, px, GROUND - 46 - (((t * 1.5) | 0) % 2), t, { look: Math.sin(t * .5) > 0 ? 1 : -1 });
    for (let i = 0; i < 3; i++) {
      const bx = 20 + i * 26 + Math.round(Math.sin(t * 2 + i) * 2), by = 36 + (i % 2) * 6 - ((((t * 3 + i) | 0) % 4 === 0) ? 2 : 0);
      E(sx, bx, by, 2.6, 1.8, ['#e8524a', '#4f86c6', '#ffd34a'][i]); P(sx, [bx + 3, by - 1, bx + 4, by], '#ffb43a'); P(sx, [bx - 1, by - 1], '#fff'); R(sx, bx - 4, by, 2, 1, '#3b2f4a');
      const f = (t * .6 + i * .33) % 1; sx.globalAlpha = 1 - f; note(sx, bx, Math.round(by - 4 - f * 14), '#ffffff'); sx.globalAlpha = 1;
    }
    leaves(sx, t);
  },
  museum(sx, S, t) {
    const px = 40; shadow(sx, px);
    bubby(sx, S, px, GROUND - 46 - (((t * 1.1) | 0) % 2), t, { look: 1 });
    const k = (t * .8) % 2; if (k < .5) { const f = k * 4, sx0 = 66 + f * 14, sy0 = 44 + f * 8; P(sx, [Math.round(sx0), Math.round(sy0), Math.round(sx0) + 1, Math.round(sy0), Math.round(sx0), Math.round(sy0) - 1, Math.round(sx0), Math.round(sy0) + 1], '#ffffff'); }
  },
  tea(sx, S, t) {
    const px = 40; shadow(sx, px);
    bubby(sx, S, px, GROUND - 46 - (((t * 1.1) | 0) % 2), t, { look: 1, mouth: 'smile' });
    for (let i = 0; i < 3; i++) { const f = (t * .7 + i / 3) % 1; sx.globalAlpha = 1 - f; R(sx, Math.round(56 + Math.sin(f * 7 + i) * 2), Math.round(58 - f * 12), 1, 2, '#ffffff'); sx.globalAlpha = 1; }
    for (let i = 0; i < 14; i++) { const f = (t * .22 + i * .31) % 1, x0 = (i * 23) % 60; P(sx, [Math.round(x0 + f * 20 + Math.sin(f * 9 + i) * 3), Math.round(14 + f * 56)], i % 2 ? '#fbd0e0' : '#f08aae'); }
  },
  samba(sx, S, t) {
    const sway = Math.round(Math.sin(t * 5) * 3), px = 50 + sway, y0 = GROUND - 46 - (((t * 5) | 0) % 2) * 2;
    shadow(sx, px);
    bubby(sx, S, px, y0, t, { look: Math.sin(t * 5) > 0 ? 1 : -1, mouth: 'open' });
    const top = y0 + 8;
    R(sx, px - 17, top + 10 + (((t * 5) | 0) % 2) * -3, 2, 3, '#ffd34a'); R(sx, px + 16, top + 10 + (((t * 5 + 1) | 0) % 2) * -3, 2, 3, '#ff5a8a');
    const r = rnd(2); for (let i = 0; i < 34; i++) { const f = (t * .28 + r()) % 1; P(sx, [Math.round(r() * SW), Math.round(f * SH)], ['#e8524a', '#ffd34a', '#5cbf5a', '#3f86d6', '#ff9ccb', '#ffffff'][i % 6]); }
  },
  fountain(sx, S, t) {
    const px = 28; shadow(sx, px);
    bubby(sx, S, px, GROUND - 46 - (((t * 1.2) | 0) % 2), t, { look: 1 });
    for (let i = 0; i < 8; i++) { const f = (t * .9 + i / 8) % 1, h = Math.sin(f * Math.PI) * 14; P(sx, [Math.round(74 + (f - .5) * 18), Math.round(46 - h + 4)], '#d6f3ff'); P(sx, [Math.round(74 - (f - .5) * 18), Math.round(46 - h + 4)], '#d6f3ff'); }
    const k = (t * .5) % 1; if (k < .6) { const f = k / .6, cx = 36 + f * 36, cy = 38 - Math.sin(f * Math.PI) * 14; R(sx, Math.round(cx), Math.round(cy), 2, 2, '#ffd34a'); }
    else if (k < .85) { const f = (k - .6) * 6; sx.globalAlpha = 1 - f / 2; R(sx, 72 - Math.round(f), 62 - Math.round(f), 1 + Math.round(f) * 2, 1, '#ffffff'); sx.globalAlpha = 1; }
  },
};
function snow(sx, t, n) { for (let i = 0; i < n; i++) { const f = (t * (.14 + (i % 5) * .03) + i * .13) % 1; P(sx, [Math.round((i * 31 + Math.sin(t + i) * 3 + 100) % SW), Math.round(f * (SH - 4))], '#ffffff'); } }
function leaves(sx, t) { for (let i = 0; i < 6; i++) { const f = (t * .12 + i * .17) % 1; P(sx, [Math.round(20 + (i * 17) % 60 + Math.sin(f * 8 + i) * 4), Math.round(f * 60)], i % 2 ? '#a8d86a' : '#e8c24a'); } }

/* Draws the whole trip scene. Returns false if Bubby is not on a trip. */
export function drawTrip(sx, S, time) {
  const info = tripInfo(S); if (!info) return false;
  sx.clearRect(0, 0, SW, SH);
  sx.drawImage(backdrop(info.act.id, info.id), 0, 0);
  (DRAW[info.act.id] || DRAW.birds)(sx, S, time);
  return true;
}
