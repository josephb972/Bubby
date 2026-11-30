// Draws Bubby's garden on the 100×75 pixel screen (ported from the original game).
import { SW, SH, GROUND, E, R, P, petSprite, gameSprite, GAME_H, HEADTOP, art, restingMood, INK } from '../art/sprites.js';
import { pace } from '../core/rules.js';

function sparkles(sx, cx, cy, t, r = 16) {
  for (let i = 0; i < 6; i++) {
    const a = t * 3 + i * Math.PI / 3, px = Math.round(cx + Math.cos(a) * r), py = Math.round(cy + Math.sin(a) * r * .7);
    sx.fillStyle = i % 2 ? '#ffffff' : '#ffe14a';
    sx.fillRect(px, py, 1, 1); sx.fillRect(px - 1, py, 3, 1); sx.fillRect(px, py - 1, 1, 3);
  }
}

function moodNow(S, A, G) {
  let mood = restingMood(S), mouth;
  if (mood === 'happy') mood = 'normal';
  if (S.asleep) return { mood: 'sleep' };
  if (A && A.type === 'eat') mouth = (A.t * 5 | 0) % 2 ? 'open' : 'small';
  else if (A && A.type === 'no') { mood = 'angry'; mouth = 'flat'; }
  else if (A && A.type === 'scold') mood = 'sad';
  else if (A && A.type === 'pet') { mood = A.mood; mouth = A.mouth; }
  else if (A && (A.type === 'happy' || A.type === 'evolve')) mood = 'happy';
  else if (G && G.type === 'catch') mood = G.stun > 0 ? 'angry' : (G.joy > 0 || (G.phase === 'done' && G.score >= 10)) ? 'happy' : (G.phase === 'done' ? 'sad' : 'normal');
  else if (G && G.type === 'rope') mood = G.stun > 0 ? 'angry' : (G.joy > 0 || (G.phase === 'done' && G.score >= 9)) ? 'happy' : (G.phase === 'done' ? 'sad' : 'normal');
  else if (G && G.type === 'copy') mood = G.mood || 'normal';
  else if (G && G.phase !== 'guess') mood = G.last || (G.phase === 'done' && G.score >= 3) ? 'happy' : 'sad';
  return { mood, mouth };
}

/* Minigame geometry: Bubby is the same size (GAME_H) at every age, standing on the ground line. */
export const GAME_FEET = GROUND + 1;
export const PADS = [22, 50, 78];                  // "Copy me" pads: left, middle, right
const PAD_COL = [['#b8403e', '#f06a5f', '#ffb3aa'], ['#c9961a', '#ffd34a', '#fff1a8'], ['#356bb0', '#5aa8ff', '#b9dcff']];
export const ROPE = { hy: 50, amp: 19, half: 27 };  // jump rope: hand height, swing size, hand distance from Bubby
const gameOpts = S => ({ variant: S.variant, chubby: S.chubby });
export function catchY(S) { return GAME_FEET - GAME_H + 4; }
export function gameHalfWidth(S) { return gameSprite(S.stage, gameOpts(S)).w / 2; }

function ropePoint(G, px, t) {
  const ymid = Math.min(GROUND + 1, ROPE.hy - ROPE.amp * Math.cos(G.a));
  return [px - ROPE.half + 2 * ROPE.half * t, ROPE.hy + (ymid - ROPE.hy) * 4 * t * (1 - t)];
}
function drawRope(sx, G, px, handles) {
  for (let i = 0; i <= 44; i++) {
    const [x, y] = ropePoint(G, px, i / 44);
    R(sx, Math.round(x), Math.round(y), 1, 2, '#7a4a24'); R(sx, Math.round(x), Math.round(y), 1, 1, '#c98a52');
  }
  if (handles) for (const hx of [px - ROPE.half, px + ROPE.half]) { R(sx, hx - 2, ROPE.hy - 3, 4, 7, INK); R(sx, hx - 1, ROPE.hy - 2, 2, 5, '#ffd34a'); }
}

export function drawScene(sx, S, A, G, PET, time) {
  const { BG, POOP, ICONS, BANG, SKULL, PUFF, BUBBLE, ZED, SEEDI, GOLDSEED, PEBBLE, STARS, SLOTS } = art();
  const blit = (img, x, y) => sx.drawImage(img, Math.round(x), Math.round(y));
  sx.clearRect(0, 0, SW, SH);
  sx.drawImage(BG, 0, 0);

  if (S.ended) {
    blit(petSprite('seed', {}), 50 - 24, GROUND - 44);
    sparkles(sx, 50, GROUND - 16, time, 14);
    return;
  }

  // Poop, washed away progressively by the cleaning wave
  const wave = A && A.type === 'clean' ? SW + 14 - (A.t / A.dur) * (SW + 34) : null;
  const poopCount = A && A.type === 'clean' ? A.poops : S.poops.length;
  for (let i = 0; i < poopCount; i++) {
    const [px, py] = SLOTS[i % 4];
    if (wave !== null && px - 6 > wave) continue;
    blit(POOP, px - 6, py - 10);
  }

  // Bubby
  let stage = S.stage;
  if (A && A.type === 'evolve' && A.t < 1.3 && ((A.t * 8) | 0) % 2 === 0 && A.from) stage = A.from;
  const inGame = !!G && stage !== 'seed';
  const px = stage === 'seed' ? 50 : (G ? (G.type === 'catch' || G.type === 'copy' ? G.px : 50) : PET.x);
  let o = {}, bob = 0, shake = 0;
  if (stage === 'seed') {
    const prog = S.stage === 'seed' ? S.stageT / pace(S).dur.seed : 1;
    if (prog > .45) o.wobble = (((time * (prog > .8 ? 10 : 4)) | 0) % 2) ? 1 : -1;
    o.crack = prog > .65;
  } else {
    const mn = moodNow(S, A, G);
    o = { mood: mn.mood, mouth: mn.mouth, variant: S.variant, chubby: S.chubby, sick: S.sick && !S.asleep, blink: !S.asleep && (time % 3.4) < .13 };
    o.look = G ? (G.type === 'catch' ? (G.moving ? G.dir : 0) : G.type === 'copy' ? (G.hop ? Math.sign(G.hop.to - G.hop.from) : 0) : (G.phase === 'reveal' ? G.look * 2 : 0)) : (PET.moving ? PET.dir : 0);
    if (S.asleep) bob = ((time * 1.1) | 0) % 2;
    else if (A && A.type === 'pet') {
      const k = A.t;
      if (A.move === 'hop') bob = -Math.round(Math.abs(Math.sin(k * 9)) * 5);
      else if (A.move === 'sway') { shake = Math.round(Math.sin(k * 7) * 1.4); bob = -(((k * 5) | 0) % 2); }
      else if (A.move === 'shake') shake = ((k * 14) | 0) % 2 ? 1 : -1;
      else if (A.move === 'wiggle') { shake = ((k * 16) | 0) % 2 ? 1 : -1; bob = -(((k * 8) | 0) % 2); }
      else bob = -(((time * 1.6) | 0) % 2);
    }
    else if (A && A.type === 'happy') bob = -(((time * 8) | 0) % 2) * 2;
    else if (S.call && S.call.reason === 'tantrum') bob = -(((time * 7) | 0) % 2);
    else if (PET.moving || (G && G.moving)) bob = -(((time * 6) | 0) % 2);
    else bob = -(((time * 1.6) | 0) % 2);
    if (G && (G.type === 'rope' || G.type === 'copy')) bob = 0;
    if (A && A.type === 'no') shake = (((A.t * 12) | 0) % 2) ? 1 : -1;
  }
  // In a minigame Bubby is drawn small and at one fixed size; otherwise at its natural size for its age.
  const spr = inGame ? gameSprite(stage, o) : petSprite(stage, o);
  const lift = inGame ? (G.type === 'rope' ? G.h : G.type === 'copy' ? G.lift || 0 : 0) : 0;
  const hw = inGame ? Math.round(spr.w / 2) : 11;      // how far effects sit from Bubby's middle
  if (stage !== 'seed') E(sx, px, GROUND + 1.5, inGame ? Math.max(5, 8 - lift / 3) : 9, 1.6, 'rgba(64,120,52,.45)');

  // "Copy me" pads, and jump rope behind Bubby
  if (G && G.type === 'copy') {
    PADS.forEach((x, i) => {
      const [dk, md, lt] = PAD_COL[i], lit = G.lit === i;
      if (lit) { sx.fillStyle = md; sx.globalAlpha = .38; sx.fillRect(x - 7, 22, 14, GROUND - 20); sx.globalAlpha = 1; }
      E(sx, x, GROUND + 3, 11, 3.6, dk); E(sx, x, GROUND + 2.6, 10, 3, lit ? lt : md);
    });
  }
  if (G && G.type === 'rope' && Math.sin(G.a) <= 0) drawRope(sx, G, px, true);

  if (inGame) blit(spr.img, px - spr.w / 2 + shake, GAME_FEET - spr.h + bob - lift);
  else blit(spr, px - 24 + shake, GROUND - 46 + bob);
  const top = inGame ? GAME_FEET - spr.h + bob - lift : GROUND - 46 + HEADTOP[stage] + bob;
  if (G && G.type === 'rope') {
    if (Math.sin(G.a) > 0) drawRope(sx, G, px, true);
    if (G.stun > 0 && ((G.stun * 10) | 0) % 2 === 0) blit(BANG, px + hw, top - 4);
  }

  // Action effects
  if (A) {
    const k = A.t / A.dur;
    if (A.type === 'eat') {
      const bites = Math.min(3, (A.t / .5) | 0), img = ICONS[A.food], w = 16 - bites * 5;
      if (w > 0) sx.drawImage(img, 0, 0, w, 16, Math.round(px + 11), GROUND - 15, w, 16);
    }
    if (A.type === 'clean' && wave !== null) {
      R(sx, Math.round(wave), 0, 12, SH, '#7fc6f0'); R(sx, Math.round(wave), 0, 3, SH, '#d6f0ff');
      for (let i = 0; i < 6; i++) P(sx, [Math.round(wave) + 4 + (i * 3) % 7, (i * 13 + (time * 40 | 0)) % SH], '#ffffff');
    }
    if (A.type === 'med') blit(ICONS.med, px + 9, top - 6 - Math.round(Math.sin(k * Math.PI) * 4));
    if (A.type === 'scold' && ((A.t * 6) | 0) % 2 === 0) blit(BANG, px + 10, top - 4);
    if (A.type === 'pet' && A.sparkle) sparkles(sx, px, GROUND - 20, time, 15);
    if (A.type === 'pet' && A.bang && ((A.t * 6) | 0) % 2 === 0) blit(BANG, px + 10, top - 4);
    if (A.type === 'evolve') { sparkles(sx, px, GROUND - 22, time, 18 + Math.sin(time * 6) * 2); if (A.t < .2) R(sx, 0, 0, SW, SH, 'rgba(255,255,255,.8)'); }
    if (A.type === 'sparkle' || A.type === 'happy') sparkles(sx, px, GROUND - 20, time, 15);
  }

  // Seed-catch items fall in front of Bubby
  if (G && G.type === 'catch') {
    for (const it of G.items) {
      const img = it.kind === 'gold' ? GOLDSEED : it.kind === 'pebble' ? PEBBLE : SEEDI;
      if (!it.fx) blit(img, it.x - img.width / 2, it.y - img.height / 2);
      else if (it.hit && it.kind !== 'pebble') sparkles(sx, it.x, it.y, time + it.fx * 6, 3 + it.fx * 10);
      else if (it.hit) { if (((it.fx * 10) | 0) % 2 === 0) blit(BANG, px + hw, top - 4); }
      else P(sx, [Math.round(it.x) - 2, GROUND - 1, Math.round(it.x) + 2, GROUND - 1, Math.round(it.x), GROUND - 2], '#e9f6dd');
    }
  }

  // Night
  if (!S.lights) {
    R(sx, 0, 0, SW, SH, 'rgba(18,20,48,.8)');
    for (let i = 0; i < STARS.length; i++) { if (((time * 1.3 + i * .7) | 0) % 3 !== 0) P(sx, STARS[i], '#fff6c8'); }
  }

  // Status bubbles
  if (stage !== 'seed') {
    if (S.asleep) {
      const f = time * .9 % 1;
      sx.globalAlpha = 1 - f * .7; blit(ZED, px + 9 + f * 4, top - 2 - f * 8);
      sx.globalAlpha = 1 - ((f + .5) % 1) * .7; blit(ZED, px + 9 + ((f + .5) % 1) * 4, top - 2 - ((f + .5) % 1) * 8);
      sx.globalAlpha = 1;
    }
    if (S.sick && !(A && A.type === 'med')) blit(SKULL, px + hw - 2, top - 4 + (((time * 2) | 0) % 2));
    if (S.call && S.call.reason === 'tantrum' && !S.asleep) { if (((time * 3) | 0) % 2) blit(PUFF, px + hw, top + 1); }
    else if (S.call && !S.asleep && !G && ((time * 2.5) | 0) % 2 && !S.sick) blit(BUBBLE, px - 18, top - 2);
  }

  // Floating hearts and puffs from petting
  for (const f of PET.fx || []) {
    if (f.t < 0) continue;
    const k = f.t / f.life, img = f.kind === 'puff' ? PUFF : art().HEART_FULL;
    sx.globalAlpha = k > .65 ? 1 - (k - .65) / .35 : 1;
    blit(img, f.x + f.vx * f.t - img.width / 2, f.y - f.vy * f.t);
    sx.globalAlpha = 1;
  }
}
