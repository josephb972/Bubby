// Bubby popup: runs the game live while open, then hands back to the background worker.
import * as Rules from '../core/rules.js';
import { loadState, saveState, updateAction } from '../core/store.js';
import { art, petSprite, SW, SH, GROUND, headTop } from '../art/sprites.js';
import { drawScene, catchY, gameHalfWidth, PADS } from './scene.js';
import * as Persona from '../core/persona.js';
import * as Behaviors from '../core/behaviors.js';
import { startBehavior } from './behave.js';
import * as Shop from '../core/shop.js';
import { createCloset } from './closet.js';

const { clamp, rand } = Rules;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let S = null;          // game state (saved)
let A = null;          // current animation { type, t, dur, ... }
let G = null;          // minigame state
let OV = null;         // open overlay
let shownSeq = 0;      // last event shown as a toast
let BH = null;         // passive behaviour playing right now (popup/behave.js)
let bhNext = 4 + Math.random() * 4, recentBh = [];
const PET = { x: 40, tx: 40, dir: 1, wait: 1, moving: false, fx: [], pets: 0, lastPet: 0 };
const IS_WIN = new URLSearchParams(location.search).has('win');
if (IS_WIN) document.body.classList.add('win');

const scene = $('#scene'), ctx = scene.getContext('2d');

/* ---------------- Connection to the background worker ---------------- */
let port = null;
function connect() {
  try {
    port = chrome.runtime.connect({ name: 'popup' });
    port.onMessage.addListener(m => {
      if (m && m.type === 'act') runAction(m.action);
      if (m && m.type === 'cfg' && m.cfg) { Object.assign(S.cfg, m.cfg); persist(); if (!$('#viewSettings').hidden) renderSettings(); }
    });
    port.onDisconnect.addListener(() => { port = null; setTimeout(connect, 400); });
  } catch (e) { port = null; }
}

/* ---------------- Saving ---------------- */
function markSeen() {
  S.seenSeq = S.evSeq; S.notifiedSeq = S.evSeq; S.lastSeenAt = Date.now();
  S.notif.lastKey = Rules.needKey(S); // you've seen it, so no notification for it after closing
}
function persist() {
  if (!S) return;
  markSeen();
  saveState(S);
  updateAction(S);
}

/* ---------------- Sound ---------------- */
let AC = null;
function unlockAudio() {
  if (AC || S.cfg.sound === false) return;
  try { AC = new AudioContext(); } catch (e) { AC = null; }
}
function beep(f, d = .08, vol = .05) {
  if (!AC || S.cfg.sound === false) return;
  try {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'square'; o.frequency.value = f;
    g.gain.setValueAtTime(vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + d);
    o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + d + .02);
  } catch (e) {}
}
const later = (ms, fn) => setTimeout(fn, ms);
function beepCall() { beep(1046, .07); later(130, () => beep(1046, .07)); later(260, () => beep(1318, .1)); }
function beepUp() { beep(523, .1); later(120, () => beep(659, .1)); later(240, () => beep(784, .16)); }
function rareFanfare() { beepUp(); [988, 1175, 1319, 1568, 1760, 2093].forEach((f, i) => later(700 + i * 150, () => beep(f, .18, .06))); }

/* ---------------- Toast ---------------- */
let toastT = 0, toastQ = [];
const $toast = $('#toast');
// queue: wait for the current toast instead of replacing it (used for things Bubby reveals about itself)
function toast(msg, queue) {
  if (!msg) return;
  if (queue && toastT > 0) { toastQ.push(msg); return; }
  $toast.textContent = msg; $toast.hidden = false;
  $toast.classList.remove('show'); void $toast.offsetWidth; $toast.classList.add('show');
  toastT = 2.6;
}

/* ---------------- Overlays ---------------- */
const OVS = { feed: '#ovFeed', pick: '#ovPick', play: '#ovPlay', game: '#ovGame', away: '#ovAway', status: '#ovStatus', nature: '#ovNature' };
function showOv(name) {
  for (const k in OVS) $(OVS[k]).hidden = k !== name;
  OV = name;
  if (name === 'status') renderStatus();
  if (name === 'nature') renderNature();
  const first = name && $(OVS[name]).querySelector('button:not([disabled])');
  if (first && name !== 'game') first.focus({ preventScroll: true });
}
function closeOverlays() { for (const k in OVS) $(OVS[k]).hidden = true; OV = null; }

/* ---------------- Actions ---------------- */
const ANIM = {
  'eat-meal': { type: 'eat', food: 'meal', dur: 1.6 },
  'eat-snack': { type: 'eat', food: 'snack', dur: 1.6 },
  no: { type: 'no', dur: .9 }, scold: { type: 'scold', dur: 1.1 },
  clean: { type: 'clean', dur: 1.2 }, med: { type: 'med', dur: 1.1 }, sparkle: { type: 'sparkle', dur: .7 }, happy: { type: 'happy', dur: .9 },
};

function runAction(a) {
  if (!S) return;
  unlockAudio();
  stopBehavior();
  if (a === 'replant') return replant();
  if (a === 'resume' || a === 'pause') return togglePause();
  if (S.ended || G) return;
  if (a === 'status' || a === 'attn') { beep(880, .03); if (OV === 'status') closeOverlays(); else showOv('status'); return; }
  if (A && A.type !== 'sparkle' && A.type !== 'happy' && A.type !== 'pet') return;
  if (A && A.type === 'pet') A = null;
  closeOverlays();
  beep(880, .03);
  if (a === 'feed' || a === 'play') {
    const no = Rules.canCare(S);
    if (no) return toast(no);
    if (a === 'play' && S.sick) { A = { ...ANIM.no, t: 0 }; return toast('Bubby feels too sick to play'); }
    if (a === 'play') {
      $('#bestCatch').textContent = S.stats.bestCatch ? `Best: ${S.stats.bestCatch}` : 'Gold = 3 pts';
      $('#bestRope').textContent = S.stats.bestRope ? `Best: ${S.stats.bestRope}` : 'Tap to jump';
    }
    if (a === 'feed') renderPantry();
    return showOv(a);
  }
  if (a === 'med') {   // the cabinet: Garden Tea plus whatever medicine you bought
    const no = Rules.canCare(S);
    if (no) return toast(no);
    return openPick('med');
  }
  const poopsBefore = S.poops.length;
  const r = Rules.doAction(S, a, Date.now());
  if (a === 'lights') beep(S.lights ? 660 : 330, .08);
  applyResult(r, poopsBefore);
}
// Show what an action did: its message plus any points news, then play its animation.
function applyResult(r, poopsBefore = S.poops.length) {
  const news = S.events.filter(e => e.id > shownSeq && (e.type === 'pts' || e.type === 'info')).map(e => e.text);
  toast([r.msg, ...news].filter(Boolean).join(' · '));
  if (r.anim) {
    const base = r.anim === 'eat' ? { type: 'eat', food: r.food, dur: 1.6 } : ANIM[r.anim];
    A = { ...base, t: 0, poops: poopsBefore };
    if (r.anim === 'clean') { beep(520, .08); later(90, () => beep(440, .1)); }
    if (r.cured) A.after = () => { A = { type: 'happy', t: 0, dur: .8 }; };
  }
  shownSeq = S.evSeq; // e.g. the sickness toast already came from the action message
  persist();
  renderUI();
}

function togglePause() {
  if (S.ended) return;
  S.paused = !S.paused;
  if (S.paused) { G = null; closeOverlays(); }
  S.lastT = Date.now();
  beep(S.paused ? 330 : 660, .08);
  persist(); renderUI();
}

function replant() {
  const gen = S.ended ? S.ended.gen + 1 : S.gen + 1;
  S = Rules.nextLife(S, gen, Date.now());
  A = null; G = null; shownSeq = S.evSeq;
  $('#ovEnd').hidden = true; closeOverlays();
  toast('A new seed is planted');
  persist(); renderUI();
}

/* ---------------- Minigames ---------------- */
function startGame(kind) {
  closeOverlays();
  const no = Rules.canCare(S);
  if (no) return toast(no);
  if (A || G) return;
  stopBehavior();
  if (kind === 'catch') G = { type: 'catch', phase: 'play', t: 0, left: 20, score: 0, items: [], spawn: .6, px: 50, dir: 1, moving: false, hold: 0, target: null, stun: 0, joy: 0, sec: -1 };
  else if (kind === 'rope') { G = { type: 'rope', phase: 'ready', t: 0, left: 20, score: 0, a: 0, h: 0, vy: 0, air: false, stun: 0, joy: 0, sec: -1 }; toast('Tap, or press Space, to jump'); }
  else if (kind === 'copy') { G = { type: 'copy', phase: 'gap', t: 0, wait: 1.1, round: 1, lives: 2, score: 0, seq: [], idx: 0, step: 0, px: PADS[1], hop: null, lift: 0, lit: -1, litT: 0, mood: 'normal', moodT: 0 }; newSeq(); toast('Watch Bubby, then copy the hops'); }
  else G = { type: 'guess', round: 1, score: 0, phase: 'guess', look: 0, t: 0, last: false };
  showOv('game');
  const ov = $('#ovGame'); ov.classList.toggle('catch', G.type === 'catch'); ov.dataset.kind = G.type;
  scene.style.cursor = G.type === 'rope' || G.type === 'copy' ? 'pointer' : '';
  renderGame();
}
function endGame(gain, msg, res) {
  const pts = Rules.finishGame(S, gain, res, Date.now());
  if (pts) msg += ` · +${pts} pts`;
  if (gain) A = { type: 'happy', t: 0, dur: 1 };
  G = null; closeOverlays(); scene.style.cursor = '';
  toast(msg); persist(); renderUI();
}
function guess(d) {
  if (!G || G.type !== 'guess' || G.phase !== 'guess') return;
  G.look = Math.random() < 0.5 ? -1 : 1;
  G.last = G.look === d;
  if (G.last) G.score++;
  G.phase = 'reveal'; G.t = 0;
  beep(G.last ? 880 : 220, .12);
  renderGame();
}
function renderGame() {
  if (!G) return;
  if (G.type === 'catch') {
    $('#gPrompt').textContent = G.phase === 'play' ? `Catch seeds · ${Math.ceil(G.left)}s`
      : G.score >= 20 ? 'Super harvest!' : G.score >= 10 ? 'Nice catch!' : 'Aim for 10 next time';
    $('#gRound').textContent = `${G.score} pts`;
    $('#gScore').hidden = true;
    $('#gLeft').disabled = $('#gRight').disabled = G.phase !== 'play';
    return;
  }
  if (G.type === 'rope') {
    $('#gPrompt').textContent = G.phase === 'ready' ? 'Get ready…' : G.phase === 'play' ? `Jump! · ${Math.ceil(G.left)}s`
      : G.score >= 16 ? 'Super jumper!' : G.score >= 9 ? 'Nice hops!' : 'Aim for 9 next time';
    $('#gRound').textContent = `${G.score} jump${G.score === 1 ? '' : 's'}`;
    return;
  }
  if (G.type === 'copy') {
    $('#gPrompt').textContent = G.phase === 'show' ? 'Watch Bubby…' : G.phase === 'input' ? 'Your turn!'
      : G.phase === 'done' ? (G.score >= 5 ? 'Perfect memory!' : G.score >= 3 ? 'Well remembered!' : 'Good try!')
      : G.retry ? 'Oops! Watch again' : G.score ? 'Well done!' : 'Get ready…';
    $('#gRound').textContent = `Round ${Math.min(G.round, 5)}/5`;
    return;
  }
  $('#gScore').hidden = false;
  $('#gRound').textContent = `${Math.min(G.round, 5)}/5`;
  $('#gScore').textContent = `${G.score} right`;
  $('#gPrompt').textContent = G.phase === 'guess' ? 'Which way will Bubby look?'
    : G.phase === 'reveal' ? (G.last ? 'Yes! You got it' : 'Nope, other way')
    : (G.score >= 3 ? `You won ${G.score}/5!` : `Only ${G.score}/5. Try again later`);
  $('#gLeft').disabled = $('#gRight').disabled = G.phase !== 'guess';
}
function updateCatch(rdt) {
  const g = G;
  if (g.phase === 'done') {
    if (g.t > 1.8) {
      const gain = g.score >= 20 ? 2 : g.score >= 10 ? 1 : 0;
      const best = g.score > (S.stats.bestCatch || 0);
      endGame(gain, (best ? 'New best! ' : '') + (gain ? `+${gain} happy, -1g` : 'Good exercise anyway. -1g'), { kind: 'catch', score: g.score });
    }
    return;
  }
  g.left -= rdt; g.joy = Math.max(0, g.joy - rdt); g.stun = Math.max(0, g.stun - rdt);
  g.moving = false;
  const hw = gameHalfWidth(S);
  if (g.stun <= 0) {
    let dir = g.hold;
    if (!dir && g.target != null) { const d = g.target - g.px; dir = Math.abs(d) < 1.5 ? 0 : Math.sign(d); }
    if (dir) { g.px = clamp(g.px + dir * 58 * rdt, hw + 1, 99 - hw); g.dir = dir; g.moving = true; }
  }
  const elapsed = 20 - g.left;
  g.spawn -= rdt;
  if (g.spawn <= 0 && g.left > 1.2) {
    const r = Math.random(), kind = r < .12 ? 'gold' : r < .32 ? 'pebble' : 'seed';
    g.items.push({ x: rand(10, 90), y: -6, vy: rand(20, 30) + elapsed * 1.2, kind, fx: 0 });
    g.spawn = Math.max(.4, .8 - elapsed * .022) * rand(.8, 1.2);
  }
  const cy = catchY(S);
  for (const it of g.items) {
    if (it.fx) { it.fx += rdt; continue; }
    it.y += it.vy * rdt;
    if (it.y >= cy - 3 && it.y <= cy + 8 && Math.abs(it.x - g.px) <= hw - 1) {
      it.fx = .001; it.hit = true;
      if (it.kind === 'pebble') { g.score = Math.max(0, g.score - 2); g.stun = .8 * Persona.mods(S).stun; beep(160, .16); }
      else { g.score += it.kind === 'gold' ? 3 : 1; g.joy = .35; beep(it.kind === 'gold' ? 1318 : 988, .05); }
    } else if (it.y >= GROUND - 1) { it.fx = .001; it.y = GROUND - 1; }
  }
  g.items = g.items.filter(it => !it.fx || it.fx < .45);
  if (g.left <= 0) { g.phase = 'done'; g.t = 0; g.items = []; g.moving = false; beep(784, .1); later(120, () => beep(1046, .16)); renderGame(); return; }
  const sec = Math.ceil(g.left);
  if (sec !== g.sec || g.lastScore !== g.score) { g.sec = sec; g.lastScore = g.score; renderGame(); }
}
/* Jump rope: the rope swings round, jump (tap / Space / ↑) so your feet clear it as it sweeps the ground. */
function jump() {
  const g = G;
  if (!g || g.type !== 'rope' || g.phase !== 'play' || g.air || g.stun > 0) return;
  g.air = true; g.vy = 70; beep(660, .04);
}
function updateRope(rdt) {
  const g = G;
  if (g.phase === 'done') {
    if (g.t > 1.8) {
      const gain = g.score >= 16 ? 2 : g.score >= 9 ? 1 : 0;
      const best = g.score > (S.stats.bestRope || 0);
      endGame(gain, (best ? 'New best! ' : '') + (gain ? `+${gain} happy, -1g` : 'Good exercise anyway. -1g'), { kind: 'rope', score: g.score });
    }
    return;
  }
  g.joy = Math.max(0, g.joy - rdt); g.stun = Math.max(0, g.stun - rdt);
  if (g.air) { g.vy -= 272 * rdt; g.h += g.vy * rdt; if (g.h <= 0) { g.h = 0; g.vy = 0; g.air = false; } }
  if (g.phase === 'ready') { if (g.t > .9) { g.phase = 'play'; g.t = 0; renderGame(); } return; }
  g.left -= rdt;
  if (g.stun <= 0) {
    const period = Math.max(.7, 1.2 - (20 - g.left) * .025);
    const prev = g.a;
    g.a += rdt / period * Math.PI * 2;
    if (prev < Math.PI && g.a >= Math.PI) {          // the rope sweeps under Bubby's feet
      if (g.h >= 5) { g.score++; g.joy = .3; beep(988, .05); }
      else { g.score = Math.max(0, g.score - 1); g.stun = .7; g.a = Math.PI; g.h = 0; g.air = false; beep(160, .16); }
    }
    if (g.a >= Math.PI * 2) g.a -= Math.PI * 2;
  }
  if (g.left <= 0) { g.phase = 'done'; g.t = 0; g.a = 0; g.stun = 0; beep(784, .1); later(120, () => beep(1046, .16)); renderGame(); return; }
  const sec = Math.ceil(g.left);
  if (sec !== g.sec || g.lastScore !== g.score) { g.sec = sec; g.lastScore = g.score; renderGame(); }
}

/* Copy me: Bubby hops between three pads; repeat the hops in the same order. */
const PAD_NOTE = [523, 659, 784];
function newSeq() {
  const g = G, n = g.round + 1;
  g.seq = Array.from({ length: n }, () => (Math.random() * 3) | 0);
  g.idx = 0; g.step = 0;
}
function hopTo(p) {
  const g = G;
  g.hop = { from: g.px, to: PADS[p], k: 0 }; g.lit = p; g.litT = .42;
  beep(PAD_NOTE[p], .12);
}
function copyPress(p) {
  const g = G;
  if (!g || g.type !== 'copy' || g.phase !== 'input') return;
  hopTo(p);
  if (p === g.seq[g.idx]) {
    g.idx++;
    if (g.idx >= g.seq.length) {
      g.score++; g.mood = 'happy'; g.moodT = 1;
      later(380, () => { beepUp(); });
      if (g.round >= 5) { g.phase = 'done'; g.t = 0; g.wait = 1.4; }
      else { g.round++; g.phase = 'gap'; g.retry = false; g.wait = 1.3; newSeq(); }
      renderGame();
    }
  } else {
    g.lives--; g.mood = 'sad'; g.moodT = 1.1; beep(150, .25);
    if (g.lives <= 0) { g.phase = 'done'; g.t = 0; g.wait = 1.4; }
    else { g.phase = 'gap'; g.retry = true; g.wait = 1.4; g.idx = 0; g.step = 0; }
    renderGame();
  }
}
function updateCopy(rdt) {
  const g = G;
  g.litT = Math.max(0, g.litT - rdt); if (g.litT <= 0) g.lit = -1;
  g.moodT = Math.max(0, g.moodT - rdt); if (g.moodT <= 0) g.mood = g.phase === 'done' ? (g.score >= 3 ? 'happy' : 'sad') : 'normal';
  if (g.hop) {
    g.hop.k = Math.min(1, g.hop.k + rdt / .24);
    g.px = g.hop.from + (g.hop.to - g.hop.from) * g.hop.k; g.lift = Math.sin(g.hop.k * Math.PI) * 6;
    if (g.hop.k >= 1) { g.px = g.hop.to; g.lift = 0; g.hop = null; }
  }
  g.wait -= rdt;
  if (g.phase === 'gap' && g.wait <= 0) { g.phase = 'show'; g.wait = .5; renderGame(); }
  else if (g.phase === 'show' && g.wait <= 0) {
    if (g.step < g.seq.length) { hopTo(g.seq[g.step++]); g.wait = Math.max(.45, .7 - g.round * .04); }
    else { g.phase = 'input'; g.idx = 0; renderGame(); }
  } else if (g.phase === 'done' && g.wait <= 0) {
    const gain = g.score >= 5 ? 2 : g.score >= 3 ? 1 : 0;
    endGame(gain, gain ? `Bubby remembered it! +${gain} happy, -1g` : 'Good exercise anyway. -1g', { kind: 'copy', score: g.score });
  }
}

function updateGame(rdt) {
  if (!G) return;
  G.t += rdt;
  if (G.type === 'catch') return updateCatch(rdt);
  if (G.type === 'rope') return updateRope(rdt);
  if (G.type === 'copy') return updateCopy(rdt);
  if (G.phase === 'reveal' && G.t > 1.1) {
    if (G.round >= 5) { G.phase = 'done'; G.t = 0; }
    else { G.round++; G.phase = 'guess'; G.look = 0; }
    renderGame();
  } else if (G.phase === 'done' && G.t > 1.6) {
    const win = G.score >= 3;
    endGame(win ? 1 : 0, win ? 'Bubby had fun! +1 happy, -1g' : 'Good exercise anyway. -1g', { kind: 'guess', score: G.score });
  }
}

/* ---------------- Petting: tap Bubby and it reacts to its personality ---------------- */
// The reaction comes from the personality rolled for this Bubby (core/persona.js): bratty ones scowl until you keep going,
// timid ones get a fright first, and the quirks (Cuddlebug, Diva, Show-off, Jokester, Sleepyhead) have their own style.
// Petting is for fun only, but noticing how Bubby reacts helps you learn its temperament.
const pick = a => a[(Math.random() * a.length) | 0];
const PET_STYLES = {
  sweet:   { mood: 'happy', move: 'sway', hearts: 3, lines: ['Bubby blushes and smiles', 'Bubby leans into your hand', 'Aww, Bubby feels loved'] },
  cuddle:  { mood: 'happy', move: 'sway', hearts: 4, lines: ['Bubby melts into your hand', 'Bubby nuzzles in for more', 'Bubby purrs happily'] },
  diva:    { mood: 'happy', move: 'sway', hearts: 2, sparkle: true, lines: ['Bubby accepts the adoration', 'Bubby strikes a pose. More, please', 'Bubby sparkles: obviously'] },
  showoff: { mood: 'happy', move: 'hop', hearts: 2, sparkle: true, lines: ['Bubby twirls for its audience', 'Bubby strikes a proud pose!', 'Bubby basks in the attention'] },
  joker:   { mood: 'happy', mouth: 'open', move: 'wiggle', hearts: 2, lines: ['Bubby pulls a silly face', 'Bubby giggles and tickles back', 'Bubby cracks itself up'] },
  sleepy:  { mood: 'happy', move: 'none', hearts: 3, lines: ['Bubby yawns contentedly', 'Bubby’s eyes drift shut', 'Bubby snuggles in sleepily'] },
  playful: { mood: 'happy', move: 'hop', hearts: 2, lines: ['Bubby bounces: again, again!', 'Bubby wiggles with excitement', 'Bubby wants to play!'] },
  calm:    { mood: 'happy', move: 'sway', hearts: 2, lines: ['Bubby nods calmly', 'Bubby hums quietly', 'Bubby accepts it with dignity'] },
  baby:    { mood: 'happy', move: 'wiggle', hearts: 2, lines: ['Bubby squeaks with joy!', 'Bubby wiggles all over', 'Bubby giggles'] },
  child:   { mood: 'happy', move: 'hop', hearts: 2, lines: ['Bubby bounces with joy!', 'Bubby squeals “again!”', 'Bubby giggles and wiggles'] },
};
const PET_GRUMPY = ['Hmph. Bubby doesn’t like being poked', 'Bubby scowls at you', 'Bubby huffs and turns away'];
const PET_SOFT = ['…Fine. Bubby allows it', 'Bubby’s scowl is slipping'];
const PET_MELT = ['Bubby secretly loves this', 'Bubby purrs, pretending not to', 'Hmph… don’t stop'];
const PET_FRIGHT = ['Eep! Bubby jumps', 'Bubby squeaks with surprise'];
const PET_SHY = ['Bubby peeks up shyly', 'Bubby relaxes. It’s only you', 'Bubby blushes all over'];
const PET_MISC = {
  sick: ['Bubby sighs weakly. It needs medicine', 'Bubby feels too poorly for fuss'],
  tantrum: ['Bubby is in no mood for cuddles!'],
  asleep: ['Shh… Bubby is sleeping', 'Bubby stirs and snores on'],
  asleepGrumpy: ['Bubby grumbles in its sleep'],
  seed: ['The seed wiggles', 'Something stirs inside the seed…'],
};
// Which reaction suits this Bubby? Returns a key of PET_STYLES, or 'grumpy' / 'shy' for the two that change over several taps.
function petStyle() {
  if (S.stage === 'baby') return 'baby';
  if (S.stage === 'child') return 'child';
  const p = S.persona, a = (p && p.axes) || {}, q = (p && p.quirks) || [];
  if (a.manners >= 1) return 'grumpy';
  if (a.nerve <= -1) return 'shy';
  for (const k of ['cuddle', 'diva', 'showoff', 'jokester', 'sleepy']) if (q.includes(k)) return k === 'jokester' ? 'joker' : k === 'showoff' ? 'showoff' : k;
  if (a.energy >= 1) return 'playful';
  if (a.energy <= -1) return 'calm';
  return 'sweet';
}
function spawnFx(kind, n) {
  const top = GROUND - 46 + headTop(S.stage, S.race);
  for (let i = 0; i < n; i++) PET.fx.push({ kind, x: PET.x + (i - (n - 1) / 2) * 9 + (Math.random() * 4 - 2), y: top + 2 + Math.random() * 3, vx: Math.random() * 6 - 3, vy: 12 + Math.random() * 6, t: -i * .12, life: 1.2 });
}
function petHit(e) {
  const r = scene.getBoundingClientRect(), cx = (e.clientX - r.left) / r.width * SW, cy = (e.clientY - r.top) / r.height * SH;
  if (S.stage === 'seed') return Math.abs(cx - 50) <= 11 && cy >= 44 && cy <= GROUND + 3;
  const px = PET.x + (BH ? BH.dx || 0 : 0);
  return Math.abs(cx - px) <= 15 && cy >= GROUND - 46 + headTop(S.stage, S.race) - 2 && cy <= GROUND + 3;
}
function petBubby() {
  if (!S || S.ended || S.paused || S.trip || G || OV) return;
  if (A && A.type !== 'sparkle' && A.type !== 'happy' && A.type !== 'pet') return;
  unlockAudio();
  const who = S.name || 'Bubby', say = t => toast(t.replace('Bubby', who));
  if (S.stage === 'seed') { say(pick(PET_MISC.seed)); A = { type: 'sparkle', t: 0, dur: .7 }; beep(740, .05); return; }
  if (BH) stopBehavior();
  const now = performance.now(), style = petStyle();
  PET.pets = now - PET.lastPet < 9000 ? PET.pets + 1 : 1; PET.lastPet = now;
  S.stats.pets = (S.stats.pets || 0) + 1;
  PET.fx.length = 0;
  if (S.asleep) { say(pick(style === 'grumpy' ? PET_MISC.asleepGrumpy : PET_MISC.asleep)); beep(300, .06); return; }
  if (S.call && S.call.reason === 'tantrum') { A = { ...ANIM.no, t: 0 }; say(pick(PET_MISC.tantrum)); beep(200, .1); return; }
  if (S.sick) { A = { type: 'pet', t: 0, dur: 1, mood: 'sick', move: 'none' }; say(pick(PET_MISC.sick)); spawnFx('heart', 1); beep(330, .1); return; }
  const n = PET.pets;
  let anim, lines, hearts;
  if (style === 'grumpy') {
    // Bratty: scowls at first, and warms up if you keep going.
    if (n <= 2) { anim = { mood: 'angry', mouth: 'flat', move: 'shake', dur: .9, bang: true }; lines = PET_GRUMPY; hearts = 0; spawnFx('puff', 1); }
    else if (n === 3) { anim = { mood: 'normal', mouth: 'flat', move: 'none', dur: 1 }; lines = PET_SOFT; hearts = 1; }
    else { anim = { mood: 'happy', move: 'sway', dur: 1.2 }; lines = PET_MELT; hearts = 2 + (n > 5 ? 1 : 0); }
  } else if (style === 'shy') {
    // Timid: a fright on the first tap, then it relaxes.
    if (n === 1) { anim = { mood: 'normal', move: 'hop', dur: .6 }; lines = PET_FRIGHT; hearts = 0; }
    else { anim = { mood: 'happy', move: 'sway', dur: 1.3 }; lines = PET_SHY; hearts = 2 + (n > 3 ? 1 : 0); }
  } else {
    const st = PET_STYLES[style];
    anim = { mood: st.mood, mouth: st.mouth, move: st.move, dur: 1.2, sparkle: st.sparkle }; lines = st.lines; hearts = st.hearts;
  }
  A = { type: 'pet', t: 0, ...anim };
  say(pick(lines));
  if (hearts) spawnFx('heart', hearts);
  if (anim.mood === 'angry') { beep(180, .09); later(110, () => beep(150, .12)); }
  else { beep(784, .05); later(90, () => beep(988, .07)); }
  // Watching how Bubby reacts is a way to learn its temperament (like its passive behaviours)
  const axis = style === 'grumpy' ? 'manners' : style === 'shy' ? 'nerve' : style === 'playful' || style === 'calm' ? 'energy' : null;
  if (axis && Math.random() < 0.35) { const msg = Persona.revealAxis(S, axis); if (msg) { later(1300, () => toast(msg.replace('Bubby', who), true)); persist(); } }
}

function updatePet(rdt) {
  for (const f of PET.fx) f.t += rdt;
  PET.fx = PET.fx.filter(f => f.t < f.life);
  PET.moving = false;
  if (S.stage === 'seed' || S.ended || S.trip || A || G || BH || S.asleep || S.paused || (S.call && S.call.reason === 'tantrum')) return;
  if (PET.wait > 0) { PET.wait -= rdt; return; }
  const sp = S.stage === 'senior' ? 5 : (S.sick ? 3 : (S.stage === 'baby' ? 7 : 9));
  const d = PET.tx - PET.x;
  if (Math.abs(d) < .5) { PET.wait = .8 + Math.random() * 2.6; PET.tx = 16 + Math.random() * 44; }
  else { PET.dir = Math.sign(d); PET.x += PET.dir * Math.min(Math.abs(d), sp * rdt); PET.moving = true; }
}

/* ---------------- Passive behaviours ---------------- */
// Bubby does its own little things while you watch. Purely for show: no meter changes.
function canIdle() {
  return S.stage !== 'seed' && !S.ended && !S.paused && !S.trip && !S.asleep && S.lights && !A && !G && !OV && !naming
    && !(S.call && S.call.reason === 'tantrum') && $('#viewSettings').hidden && $('#viewShop').hidden && !document.hidden;
}
function stopBehavior() {
  if (!BH) return;
  // Keep Bubby where the behaviour left it, then let it wander on.
  PET.x = clamp(PET.x + (BH.dx || 0), 10, 90); PET.tx = PET.x; PET.wait = .5 + Math.random();
  BH = null;
}
function updateBehavior(rdt) {
  if (BH) {
    if (!canIdle()) return stopBehavior();
    BH.t += rdt;
    if (BH.t >= BH.dur) { stopBehavior(); bhNext = rand(12, 30); }
    return;
  }
  if (!canIdle()) return;
  if ((bhNext -= rdt) > 0) return;
  bhNext = rand(12, 30);
  const b = Behaviors.pickBehavior(S, recentBh, Date.now());
  if (!b || !(BH = startBehavior(b))) return;
  PET.tx = PET.x; PET.moving = false; // stop where it is
  recentBh = [b.id, ...recentBh].slice(0, 6);
  noticeBehavior(b);
}
function noticeBehavior(b) {
  let changed = false;
  const who = S.name || 'Bubby';
  if (!S.journal.includes(b.id)) {
    S.journal.push(b.id); changed = true;
    if (b.r === 'R' || b.r === 'L') toast(`${b.r === 'L' ? 'Super rare' : 'Rare'}! ${who} ${b.did}. (${S.journal.length}/${Behaviors.TOTAL} seen)`, true);
  }
  // Watching Bubby is how you learn its temperament.
  const axis = Behaviors.telltale(b, S);
  if (axis && Math.random() < 0.4) { const msg = Persona.revealAxis(S, axis); if (msg) { toast(msg.replace('Bubby', who), true); changed = true; } }
  if (changed) persist();
}

/* ---------------- Events from the simulation ---------------- */
// A Bulb that becomes a rare race gets the long special reveal; every other growth is the short one.
function evolveAnim(e) {
  // Clothes Bubby grew out of (no size for the new stage yet) pop off at the end of the growing-up flash (1.3.0)
  const popOff = e.from && e.from !== 'seed' ? Shop.outgrown(S.wardrobe, e.from, e.to) : [];
  return { type: 'evolve', t: 0, dur: e.rare ? 4.4 : popOff.length ? 2.5 : 1.8, from: e.from, to: e.to, race: e.race, rare: !!e.rare, popOff };
}
const outgrownText = (ids, to) => `${S.name || 'Bubby'} grew out of its ${ids.map(id => Shop.ITEM[id].name.toLowerCase()).join(' and ')}! The ${Shop.SIZE_NAME[Shop.SIZE_OF[to]]} size is in the Shop (★).`;
function noteOutgrown(ids, to) {
  if (!ids.length || !S.wardrobe) return null;
  S.wardrobe.news = { ...(S.wardrobe.news || {}), outgrown: ids };
  return outgrownText(ids, to);
}
function handleEvents() {
  if (S.evSeq <= shownSeq) return;
  const msgs = [];   // one toast for the whole batch, so a later event never wipes out an earlier one
  const say = t => { if (t) msgs.push(t); };
  const learned = [];   // what Bubby revealed about itself: its own toast, after the others
  for (const e of S.events) {
    if (e.id <= shownSeq) continue;
    switch (e.type) {
      case 'evolve': { G = null; closeOverlays(); A = evolveAnim(e); if (e.rare) rareFanfare(); else beepUp(); say(e.text); const o = noteOutgrown(A.popOff, e.to); if (o) learned.push(o); break; }
      case 'end': G = null; A = null; closeOverlays(); showEnd(); break;
      case 'call': beepCall(); if (e.reason !== 'tantrum') say(e.text); break;
      case 'poop': beep(200, .08); break;
      case 'trip': beep(659, .07); later(90, () => beep(880, .07)); later(180, () => beep(1175, .1)); say(e.text); break;
      case 'home': beepUp(); say(e.text); break;
      case 'learn': learned.push(e.text.replace(/\bBubby\b/, S.name || 'Bubby')); break;
      case 'sick': beep(330, .12); later(140, () => beep(260, .18)); say(e.text); break;
      default: say(e.text);
    }
  }
  if (msgs.length) toast(msgs.slice(-2).join(' · '));
  for (const t of learned) toast(t, true);
  shownSeq = S.evSeq;
  persist();
}

/* ---------------- "While you were away" ---------------- */
function fmtDur(ms) {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${Math.max(1, m)} min`;
  const h = Math.floor(m / 60), mm = m % 60;
  if (h < 24) return mm ? `${h} h ${mm} min` : `${h} h`;
  const d = Math.floor(h / 24), hh = h % 24;
  return `${d} day${d > 1 ? 's' : ''}${hh ? ` ${hh} h` : ''}`;
}
function summarize(evs, ms) {
  const lines = [], n = t => evs.filter(e => e.type === t).length;
  for (const e of evs) if (e.type === 'evolve' || e.type === 'end' || e.type === 'learn') lines.push(e.text);
  const reasons = new Set(evs.filter(e => e.type === 'call').map(e => e.reason));
  if (reasons.has('hungry')) lines.push('Bubby got hungry and called for you.');
  if (reasons.has('sad')) lines.push('Bubby felt lonely.');
  if (reasons.has('sleep')) lines.push('Bubby fell asleep with the lights on.');
  const p = n('poop'); if (p) lines.push(`Bubby pooped ${p === 1 ? 'once' : p + ' times'}.`);
  const trips = evs.filter(e => e.type === 'home' && Rules.DESTS[e.dest]);
  if (trips.length) {
    const names = [...new Set(trips.map(e => Rules.DESTS[e.dest].name))];
    lines.push(`Bubby went travelling${trips.length > 1 ? ` ${trips.length} times` : ''}: ${names.join(', ')}.`);
  }
  if (n('sick')) lines.push('Bubby got sick.');
  if (n('wake')) lines.push(n('wake') > 1 ? `Bubby slept ${n('wake')} nights.` : 'Bubby had a good night’s sleep.');
  else if (n('sleep')) lines.push('Bubby went to sleep.');
  const m = n('mistake'); if (m) lines.push(`${m} care mistake${m > 1 ? 's' : ''} while you were gone.`);
  const first = evs.find(e => e.type === 'evolve');
  if (first && first.from !== 'seed') { const o = noteOutgrown(Shop.outgrown(S.wardrobe, first.from, S.stage), S.stage); if (o) lines.push(o); }
  // A few things Bubby got up to on its own (core/behaviors.js)
  const all = lines.length, who = S.name || 'Bubby';
  for (const d of Behaviors.diary(S, ms || 0)) if (lines.length < 6) lines.push(d.replace(/^Bubby/, who));
  if (!all) lines.push(lines.length ? 'Nothing else to report. All good!' : 'Bubby pottered around the garden. All good!');
  return lines.slice(0, 7);
}
function showAway(evs, ms) {
  const list = $('#awayList'); list.textContent = '';
  for (const t of summarize(evs, ms)) { const li = document.createElement('li'); li.textContent = t; list.appendChild(li); }
  $('#awayFor').textContent = fmtDur(ms);
  $toast.hidden = true; toastT = 0;
  showOv('away');
}

function showEnd() {
  const e = S.ended; if (!e) return;
  const who = e.pet || 'Bubby';
  $('#endTitle').textContent = e.kind === 'garden' ? `${who} returned to the garden` : `${who} packed up and moved away`;
  $('#endText').textContent = (e.kind === 'garden'
    ? `A full life of ${e.day} days as a ${e.name}. It left a seed behind for you.`
    : `After ${e.day} days as a ${e.name}, ${who} went looking for a better garden. It left a seed behind.`)
    + ` Care mistakes: ${e.mistakes}. Its ID card is in your album.`;
  $('#ovEnd').hidden = false;
}

/* ---------------- UI rendering ---------------- */
let HEART = null;
function hearts(el, v, label) {
  const n = Math.ceil(v - 1e-3);
  if (el.dataset.n !== String(n)) {
    el.dataset.n = String(n);
    el.innerHTML = [0, 1, 2, 3].map(i => `<img src="${i < n ? HEART.full : HEART.empty}" alt="">`).join('');
    el.setAttribute('aria-label', `${label}: ${n} of 4 hearts`);
  }
  return n;
}

/* ---------------- Toy pod: tiles, status screen, layout ---------------- */
const TILES = [
  ['feed', 'Feed', '#f7c6d0'], ['status', 'Status', '#fbe6a2'], ['scold', 'Discipline', '#cfe8b8'], ['med', 'Medicine', '#ddd2f2'],
  ['clean', 'Clean', '#ecd5f3'], ['lights', 'Lights', '#fbd8b6'], ['play', 'Play', '#c9e2f4'], ['attn', 'Attention', '#fde3c6'],
];
function buildTiles() {
  TILES.forEach(([k, label, col], i) => {
    const b = document.createElement('button');
    b.className = 'tile'; b.dataset.act = k; b.style.setProperty('--t', col);
    b.setAttribute('aria-label', label); b.title = label;
    const c = document.createElement('canvas'); c.width = c.height = 16; drawIcon(c, k); b.appendChild(c);
    $(i < 4 ? '#tilesTop' : '#tilesBot').appendChild(b);
  });
}
// Looks: "toy" = the toy pod artwork (default), "compact" = the first extension layout.
function applyLook() {
  const toy = S.cfg.look !== 'compact';
  $('#app').classList.toggle('toy', toy);
  document.body.classList.toggle('toy', toy);
  const slot = $(toy ? '#toySlot' : '#compactSlot');
  if ($('#sceneWrap').parentElement !== slot) slot.appendChild($('#sceneWrap'));
}
function sickLine() {
  const d = Rules.DISEASES[S.disease] || Rules.DISEASES.sporecough, n = Rules.dosesLeft(S);
  return `${d.name} (${d.sev}). Needs ${Rules.ITEMS[d.med].name}: ${n} dose${n === 1 ? '' : 's'}.`;
}
function renderStatus() {
  if (OV !== 'status') return;
  $('#stName').textContent = S.name ? `${S.name} the ${Rules.fullName(S)}` : Rules.fullName(S);
  const hm = Rules.healthyMax(S.stage);
  $('#stWeight').textContent = S.stage === 'seed' ? '–' : `${S.weight}g ${S.weight > hm ? '(heavy)' : '(healthy)'}`;
  hearts($('#stHunger'), S.stage === 'seed' ? 4 : S.hunger, 'Hunger');
  hearts($('#stHappy'), S.stage === 'seed' ? 4 : S.happy, 'Happy');
  $('#stDisc').style.width = S.discipline + '%'; $('#stDiscN').textContent = S.discipline + '%';
  $('#stMist').textContent = S.mistakes;
  $('#stNature').textContent = (Persona.title(S) || (S.stage === 'seed' ? 'Not hatched yet' : 'Getting to know…')) + ' \u25B8';
  let msg, ok = false;
  if (S.stage === 'seed') { msg = 'The seed is about to sprout.'; ok = true; }
  else if (S.trip) msg = `Bubby is ${Rules.tripInfo(S).act.doing}. Back soon!`;
  else if (S.call) msg = Rules.CALL_TEXT[S.call.reason];
  else if (S.sick) msg = sickLine();
  else if (S.poops.length) msg = 'There is poop to clean up.';
  else if (S.asleep) { msg = 'Bubby is sleeping soundly.'; ok = true; }
  else if (S.hunger <= 1) msg = 'Bubby is getting hungry.';
  else if (S.happy <= 1) msg = 'Bubby could use some fun.';
  else { msg = 'Bubby is doing fine.'; ok = true; }
  // The advice line doubles as the button that does it.
  const need = Rules.topNeed(S), c = $('#stCall');
  const go = !!need.act && need.tone !== 'ok' && need.tone !== 'calm';
  if (go) {
    const why = {
      meal: S.hunger <= 0 ? 'Bubby is starving!' : 'Bubby is getting hungry.',
      clean: 'There is poop to clean up.',
      med: sickLine(),
      play: S.happy <= 0 ? 'Bubby feels lonely.' : 'Bubby could use some fun.',
      lights: S.asleep ? 'Bubby fell asleep with the lights on.' : 'It\u2019s dark, but Bubby is awake.',
    }[need.act];
    if (why) msg = why;
  }
  c.textContent = go ? `${msg} \u25B8 ${need.label}` : msg;
  c.classList.toggle('ok', ok && !go); c.classList.toggle('go', go);
  c.disabled = !go; c.dataset.need = go ? need.act : '';
}
// Bubby's personality, as far as you've got to know it (opened from the Nature row on the status screen).
function renderNature() {
  const p = S.persona, k = p.known, grown = ['adult', 'senior'].includes(S.stage);
  const race = Rules.RACES[S.race || S.seedRace], lean = Persona.LEAN[S.race || S.seedRace];
  $('#natTitle').textContent = S.name ? `${S.name}, ${race ? race.name : 'Bubby'}` : (race ? race.name : 'Personality');
  $('#natTitle').title = lean ? lean.blurb : '';
  const row = (dt, dd, help) => `<dt>${dt}</dt><dd${help ? ` title="${help}"` : ''}>${dd}</dd>`;
  let h = '';
  for (const a of Persona.AXIS_IDS) {
    const v = p.axes[a], known = k.axes.includes(a) || (v === 0 && grown);
    h += row(Persona.AXIS_LABEL[a], !known ? '???' : v === 0 ? 'Balanced' : `${Persona.poleName(a, v)} ${'●'.repeat(Math.abs(v))}`,
      `${Persona.AXES[a].join(' or ')}? ` + (known ? (v ? Persona.AXIS_HELP[a][v > 0 ? 1 : 0] : 'Somewhere in between') : 'Watch Bubby to find out. You’ll know it all when it blossoms.'));
  }
  h += row('Quirks', p.quirks.map((q, i) => i < k.q ? Persona.QUIRKS[q].name : '???').join(', '), p.quirks.slice(0, k.q).map(q => Persona.QUIRKS[q].help).join('. '));
  h += row('Seen', `${S.journal.length} of ${Behaviors.TOTAL} habits`, 'Different things Bubby does on its own that you have seen');
  $('#natGrid').innerHTML = h;
}
function hhmm(min) { const h = Math.floor(min / 60) % 24, m = Math.round(min % 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
function drawIcon(canvas, key) {
  const c = canvas.getContext('2d'); c.clearRect(0, 0, 16, 16);
  const img = art().ICONS[key]; if (img) c.drawImage(img, 0, 0);
}
const SMART_ICON = { meal: 'meal', play: 'play', clean: 'clean', med: 'med', lights: 'lights', scold: 'scold', replant: 'catch', resume: 'play' };
let lastSmart = '';

function renderUI() {
  if (!S) return;
  const P = Rules.pace(S);
  $('#sub').textContent = S.ended ? `Gen ${S.gen + 1} · New seed` : `${S.name || `Gen ${S.gen}`} · ${Rules.fullName(S)} · Day ${Rules.dayNumber(S)}`;
  renderPoints();
  const low = n => n <= 1 && S.stage !== 'seed' && !S.ended;
  $('#mHunger').parentElement.classList.toggle('low', low(hearts($('#mHunger'), S.stage === 'seed' ? 4 : S.hunger, 'Hunger')));
  $('#mHappy').parentElement.classList.toggle('low', low(hearts($('#mHappy'), S.stage === 'seed' ? 4 : S.happy, 'Happy')));
  $('#photoSub').textContent = $('#sub').textContent;
  const ti = Rules.tripInfo(S), tag = $('#tripTag');
  tag.hidden = !ti || !!S.ended;
  if (ti) { tag.innerHTML = `<b>${ti.at}</b>`; tag.title = `Bubby is ${ti.act.doing}`; }
  renderStatus();
  $('#mDisc').style.width = S.discipline + '%'; $('#mDiscN').textContent = S.discipline + '%';
  const hm = Rules.healthyMax(S.stage);
  $('#mWeight').textContent = S.stage === 'seed' ? '–' : `${S.weight}g${S.weight > hm ? ' (heavy)' : ''}`;
  $('#mMist').textContent = S.mistakes;

  // Smart button
  const need = Rules.topNeed(S);
  const smart = $('#smart');
  const key = need.act + need.label + need.tone;
  if (key !== lastSmart) {
    lastSmart = key;
    smart.dataset.tone = need.tone; smart.dataset.do = need.act || '';
    smart.setAttribute('aria-disabled', String(!need.act));
    $('#smartLabel').textContent = need.label;
    $('#smartHint').textContent = need.act ? (need.happy ? 'All hearts full. Fancy a game?' : 'Press Enter') : (S.call ? 'Check its hearts. Is it acting out?' : S.trip ? 'Back in a few minutes' : 'Nothing to do right now');
    drawIcon($('#smartIcon'), SMART_ICON[need.act] || (S.call ? 'scold' : (S.asleep ? 'lights' : S.trip ? 'status' : 'catch')));
  }
  // Dots on the action buttons that would help right now
  const needs = { feed: S.hunger <= 1, clean: S.poops.length > 0, med: S.sick, lights: (S.asleep && S.lights) || (!S.asleep && !S.lights), play: S.happy <= 1 && !S.sick };
  const live = !S.ended && S.stage !== 'seed' && !S.paused;
  $$('.act').forEach(b => b.classList.toggle('need', live && !!needs[b.dataset.act]));
  $$('[data-act="lights"]').forEach(b => b.classList.toggle('on', S.lights));

  for (const b of [$('#btnPause'), ...$$('[data-act="pause"]')]) {
    b.setAttribute('aria-pressed', String(!!S.paused));
    b.setAttribute('aria-label', S.paused ? 'Resume' : 'Pause');
  }
  $('#ovPause').hidden = !S.paused;
  if (!S.ended) $('#ovEnd').hidden = true;

  // Footer: what happens next
  let foot;
  if (S.ended) foot = 'A new generation is ready to begin.';
  else if (S.paused) foot = 'Paused. Bubby won’t get hungry while you’re away.';
  else if (!P.clock) foot = 'Quick pace · time stops when this window closes';
  else {
    const left = P.dur[S.stage] - S.stageT;
    const grow = Rules.STAGE[S.stage].next || S.stage === 'seed' ? `Grows up in ${fmtDur(Math.max(60000, left * 1000))}` : `Elder years: ${fmtDur(Math.max(60000, left * 1000))} left`;
    foot = `${P.label} · ${S.asleep ? `asleep until ${hhmm(S.cfg.wake)}` : `bedtime ${hhmm(S.cfg.bed)}`} · ${grow}`;
  }
  $('#foot').textContent = foot;
  $('#photoFoot').textContent = foot.split(' \u00b7 ').join('\n');
}

/* ---------------- Points ---------------- */
let lastPts = null;
function renderPoints() {
  $$('[data-pts]').forEach(e => { e.textContent = S.points; });
  const sp = $('#shopPts'); if (sp) sp.textContent = `★ ${S.points} point${S.points === 1 ? '' : 's'}`;
  if (lastPts !== null && S.points > lastPts) {
    const n = S.points - lastPts;
    $$('[data-gain]').forEach(g => { g.textContent = `+${n}`; g.classList.remove('show'); void g.offsetWidth; g.classList.add('show'); });
  }
  lastPts = S.points;
  // A dot on the ★ button when the wardrobe has news (a welcome gift, or clothes Bubby grew out of)
  const news = S.wardrobe && S.wardrobe.news, dot = !!(news && (news.gift || (news.outgrown && news.outgrown.length)));
  $$('#btnShop, #btnShopPhoto').forEach(b => b.classList.toggle('nudge', dot));
}

/* ---------------- Medicine cabinet and pantry: one item at a time on the small screen ---------------- */
let PICK = { mode: 'med', ids: [], i: 0 };
function iconCanvas(id) {
  const c = document.createElement('canvas'); c.width = c.height = 16; drawIcon(c, id);
  return c;
}
function openPick(mode) {
  const ids = Rules.pickIds(S, mode);
  if (!ids.length) return;
  // Start on the medicine that fits the illness
  const best = mode === 'med' && S.sick ? ids.indexOf(Rules.bestMed(S)) : -1;
  PICK = { mode, ids, i: Math.max(0, best) };
  showOv('pick'); renderPick();
}
function renderPick() {
  const ids = PICK.ids = Rules.pickIds(S, PICK.mode);
  if (!ids.length) { closeOverlays(); renderPantry(); return; }
  PICK.i = ((PICK.i % ids.length) + ids.length) % ids.length;
  const id = ids[PICK.i], isTea = id === 'tea', it = isTea ? Rules.TEA : Rules.ITEMS[id], med = PICK.mode === 'med';
  const d = S.sick ? (Rules.DISEASES[S.disease] || Rules.DISEASES.sporecough) : null, note = $('#pickNote');
  $('#pickTitle').textContent = med ? 'Medicine' : 'Pantry';
  $('#pickCount').textContent = `${PICK.i + 1} of ${ids.length}`;
  if (med) {
    const n = d ? Rules.dosesLeft(S) : 0;
    note.textContent = d ? `${d.name}: needs ${Rules.ITEMS[d.med].name} ×${n}` : S.immuneT > 0 ? 'Healthy and protected.' : 'Bubby is healthy.';
    note.classList.toggle('ok', !d);
  }
  note.hidden = !med;
  const rec = med && d && (id === d.med || id === 'elixir' || (isTea && d.med === 'syrup'));
  const card = $('#pickCard'); card.textContent = '';
  card.classList.toggle('rec', !!rec);
  card.appendChild(iconCanvas(id));
  const info = document.createElement('div');
  info.innerHTML = `<b>${it.name}${isTea ? '' : ` ×${S.inv[id]}`}${rec ? ' <span class="tag">★</span>' : ''}</b><small>${shortDesc(id, it)}</small>`;
  card.appendChild(info);
  $('#pickUse').textContent = med ? (id === 'shield' ? 'Drink' : 'Give') : 'Feed';
  $$('#ovPick [data-pick]').forEach(b => { b.disabled = ids.length < 2; });
}
// One short line for the small screen (the shop has the full text)
function shortDesc(id, it) {
  if (id === 'tea') return `Free. ${Rules.DISEASES[Rules.TEA.cures[0]].name}, 2 cups`;
  if (it.kind === 'food') return [it.hunger && `+${it.hunger} hunger`, it.happy && `+${it.happy} happy`].filter(Boolean).join(' ');
  if (id === 'elixir') return 'Cures any illness';
  if (id === 'shield') return 'Protects from illness';
  return `Cures ${Rules.DISEASES[it.cures[0]].name}`;
}
function usePick() {
  const id = PICK.ids[PICK.i];
  if (!id || G) return;
  closeOverlays();
  const poops = S.poops.length;
  applyResult(Rules.useItem(S, id, Date.now()), poops);
}
function renderPantry() {
  const ids = Rules.pickIds(S, 'food'), b = $('#btnPantry');
  b.hidden = !ids.length;
  b.textContent = `Pantry (${ids.reduce((a, id) => a + (S.inv[id] || 0), 0)})`;
  $('#pantryHint').hidden = ids.length > 0;
}

/* ---------------- Shop, daily quests, goals and the Bubbydex ---------------- */
let SHOP_TAB = 'shop', SHOP_SUB = 'care', CL = null;   // SHOP_SUB: the Shop tab's section (food and medicine, clothes, garden)
function openShop(tab) {
  if (G) return toast('Finish the game first');
  closeOverlays();
  if (tab) SHOP_TAB = tab;
  // News from the wardrobe: open on the clothes Bubby grew out of
  const news = S.wardrobe && S.wardrobe.news;
  if (!tab && news && news.outgrown && news.outgrown.length) { SHOP_TAB = 'shop'; SHOP_SUB = 'clothes'; CL.focus(news.outgrown[0]); }
  if (news && (news.outgrown || news.gift)) { S.wardrobe.news = {}; persist(); }
  $('#shopMsg').textContent = '';
  renderShop();
  $('#viewMain').hidden = true; $('#viewSettings').hidden = true; $('#viewShop').hidden = false;
  $('#btnShopBack').focus();
}
function closeShop() { $('#viewShop').hidden = true; $('#viewMain').hidden = false; renderUI(); }
function copyCanvas(src) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  return c;
}
function shopRow(id) {
  const it = Rules.ITEMS[id], n = S.inv[id] || 0, row = document.createElement('div');
  row.className = 'shop-row';
  row.appendChild(iconCanvas(id));
  const info = document.createElement('div');
  const lore = Rules.loreOf(id);
  info.innerHTML = `<b>${it.name}</b><small>${it.desc}${n ? ` · you have ${n}` : ''}</small>${lore ? `<small class="lore">${lore}</small>` : ''}`;
  row.appendChild(info);
  const b = document.createElement('button');
  b.className = 'buy'; b.dataset.buy = id;
  b.textContent = n >= Rules.MAX_STACK ? 'Full' : `${it.price} pts`;
  b.disabled = n >= Rules.MAX_STACK || S.points < it.price;
  b.setAttribute('aria-label', `Buy ${it.name} for ${it.price} points`);
  row.appendChild(b);
  return row;
}
function renderShop() {
  renderPoints();
  $$('#shopTabs [data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === SHOP_TAB)));
  const body = $('#shopBody'), keep = body.scrollTop; body.textContent = '';
  const P = Rules.PTS, C = Rules.CAPS;
  if (SHOP_TAB === 'shop') {
    const seg = document.createElement('div'); seg.className = 'cl-seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'What to buy');
    seg.innerHTML = [['care', 'Food & medicine'], ['clothes', 'Clothes'], ['garden', 'Garden']].map(([k, t]) => `<button data-sub="${k}" aria-pressed="${SHOP_SUB === k}">${t}</button>`).join('');
    body.appendChild(seg);
    if (SHOP_SUB !== 'care') { CL.render(body, SHOP_SUB); body.scrollTop = keep; return; }
    for (const [title, ids] of [['Better food', Rules.foodIds()], ['Medicine', Rules.medIds().filter(k => k !== 'shield')], ['Protection', ['shield']]]) {
      const sec = document.createElement('section'); sec.className = 'shop-sec';
      sec.innerHTML = `<h3>${title}</h3>`;
      ids.forEach(id => sec.appendChild(shopRow(id)));
      body.appendChild(sec);
    }
    const tip = document.createElement('p'); tip.className = 'note';
    tip.textContent = `Every illness needs its own medicine. Garden Tea is free and always in the cabinet, but it only cures ${Rules.DISEASES.sporecough.name}, slowly. Points are earned by caring for Bubby and are never sold. ${Rules.DISCLAIMER}`;
    body.appendChild(tip);
  } else if (SHOP_TAB === 'album') {
    if (!S.ended && S.stage !== 'seed') {
      const now = document.createElement('section'); now.className = 'shop-sec';
      now.innerHTML = '<h3>Now</h3>';
      now.appendChild(idCardEl(Rules.idCard(S, Date.now())));
      body.appendChild(now);
    }
    const past = document.createElement('section'); past.className = 'shop-sec';
    const list = (S.album || []).slice().reverse();
    past.innerHTML = `<h3>Photo album <small>${list.length} Bubb${list.length === 1 ? 'y' : 'ies'}</small></h3>`;
    if (!list.length) {
      const p = document.createElement('p'); p.className = 'note';
      p.textContent = 'Every Bubby you raise gets an ID card when it hatches. When it leaves, its card comes here, with a photo of how it looked last.';
      past.appendChild(p);
    }
    const grid = document.createElement('div'); grid.className = 'album';
    list.forEach(c => grid.appendChild(idCardEl(c)));
    past.appendChild(grid);
    body.appendChild(past);
  } else if (SHOP_TAB === 'today') {
    const Q = Rules.ensureQuests(S, Date.now()), d = Rules.ptsDay(S, Date.now());
    const sec = document.createElement('section'); sec.className = 'shop-sec';
    sec.innerHTML = `<h3>Daily quests</h3>`;
    for (const q of Q.list) {
      const r = document.createElement('div'); r.className = 'quest' + (q.done ? ' done' : '');
      r.innerHTML = `<span>${q.done ? '✓ ' : ''}${q.text}</span><small>${q.have}/${q.need} · +${P.quest} pts</small>`;
      sec.appendChild(r);
    }
    const bonus = document.createElement('p'); bonus.className = 'note';
    bonus.textContent = `Finish all three for +${P.questAll} bonus points. New quests every day.`;
    sec.appendChild(bonus);
    body.appendChild(sec);
    const ways = document.createElement('section'); ways.className = 'shop-sec';
    ways.innerHTML = `<h3>Ways to earn</h3><ul class="earn">
      <li><b>Open Bubby each day:</b> ${P.daily} pts, plus ${P.streakStep} per streak day (up to ${P.daily + P.streakStep * P.streakSteps}). Streak bonuses at 3, 7, 14 and 30 days. Streak now: ${S.streak || 0}.</li>
      <li><b>Care</b> (${d.care}/${C.care} today): meal or snack ${P.meal}, shop food ${P.premium}, each poop cleaned ${P.clean}, a good night's sleep ${P.sleep}, scolding a tantrum ${P.scold}.</li>
      <li><b>Games</b> (${d.game}/${C.game} today): Which way? ${P.guess} per right guess, +${P.guessPerfect} for 5/5. Seed catch: 1 per ${P.catchDiv} score, +${P.catchBest} for a new best.</li>
      <li><b>Curing an illness:</b> ${P.cure} pts.</li>
      <li><b>Growing up:</b> Bud ${P.bud}, Blossom ${P.blossom}, Elder ${P.elder}, a full life ${P.garden}. A rare Starling ${P.rare}.</li>
      <li><b>Bubbydex:</b> a new race ${P.dexRace}, a new adult form ${P.dexForm}.</li>
      <li><b>Goals:</b> one-time rewards, see the Goals tab.</li></ul>`;
    body.appendChild(ways);
  } else if (SHOP_TAB === 'goals') {
    const sec = document.createElement('section'); sec.className = 'shop-sec';
    const done = Rules.GOALS.filter(g => S.ach[g.id]).length;
    sec.innerHTML = `<h3>Goals <small>${done} / ${Rules.GOALS.length}</small></h3>`;
    for (const g of Rules.GOALS) {
      const got = !!S.ach[g.id], v = Math.min(g.of, g.val(S)), r = document.createElement('div');
      r.className = 'quest' + (got ? ' done' : '');
      r.innerHTML = `<span>${got ? '✓ ' : ''}<b>${g.name}</b> · ${g.desc}</span><small>${got ? 'Done' : `${v}/${g.of}`} · +${g.pts} pts</small>`;
      sec.appendChild(r);
    }
    body.appendChild(sec);
  } else {
    const sec = document.createElement('section'); sec.className = 'shop-sec';
    sec.innerHTML = `<h3>Bubbydex <small>${Rules.dexFound(S)} / ${Rules.DEX_TOTAL}</small></h3>
      <p class="note">Every seed is planted with a random race: its egg and Bulb wear the race’s colours, and it shows its full body as a Bud. One race is very rare and can come from any Bulb (${Math.round(Rules.rareChance(S) * 100)}% for your next Bud, and it grows with every miss). Raise each race to every adult form to fill the dex.</p>`;
    for (const [id, r] of Object.entries(Rules.RACES)) {
      const seen = S.dex.includes(id), row = document.createElement('div');
      row.className = 'dex-row' + (r.rare ? ' rare' : '');
      row.innerHTML = `<b>${seen ? r.name + (r.rare ? ' ★' : '') : '???'}<small>${r.rare ? 'Very rare' : seen ? 'Race found' : 'Not found yet'}</small></b>`;
      for (const [v, vn] of Rules.TIERS) {
        const got = S.dex.includes(`${id}:${v}`), f = document.createElement('figure');
        f.className = got ? '' : 'locked';
        f.appendChild(copyCanvas(petSprite('adult', { variant: v, race: id, mood: 'normal' })));
        f.insertAdjacentHTML('beforeend', `<figcaption>${got ? vn : '?'}</figcaption>`);
        row.appendChild(f);
      }
      sec.appendChild(row);
    }
    body.appendChild(sec);
  }
}
function buyItem(id) {
  const r = Rules.buy(S, id, Date.now());
  const news = S.events.filter(e => e.id > shownSeq && e.type === 'pts').map(e => e.text);
  $('#shopMsg').textContent = [r.msg, ...news].join(' ');
  shownSeq = S.evSeq;
  if (r.ok) beep(988, .06);
  persist(); renderShop();
}

/* ---------------- Settings ---------------- */
function toMin(v) { const [h, m] = v.split(':').map(Number); return h * 60 + m; }
function renderSettings() {
  const box = $('#paces');
  box.textContent = '';
  for (const [id, p] of Object.entries(Rules.PACES).reverse()) {
    const l = document.createElement('label'); l.className = 'pace';
    l.innerHTML = `<input type="radio" name="pace" value="${id}"><b>${p.label}</b><small>${p.blurb}</small>`;
    l.querySelector('input').checked = S.cfg.pace === id;
    box.appendChild(l);
  }
  $$('input[name="look"]').forEach(r => { r.checked = r.value === (S.cfg.look === 'compact' ? 'compact' : 'toy'); });
  $('#inBed').value = hhmm(S.cfg.bed); $('#inWake').value = hhmm(S.cfg.wake);
  $('#inNotify').checked = S.cfg.notify !== false; $('#inSound').checked = S.cfg.sound !== false;
  const clock = Rules.pace(S).clock;
  $('#grpBed').disabled = !clock;
  $('#inNotify').disabled = !clock;
  $('#devSkip').hidden = !S.cfg.dev; // test tool only: bubby.dev(true) in the service worker console
  $$('[data-skip]').forEach(b => { b.disabled = !clock || !!S.ended || S.paused; });
}
function openSettings() { closeOverlays(); G = null; renderSettings(); $('#viewMain').hidden = true; $('#viewSettings').hidden = false; $('#btnBack').focus(); }
/* ---------------- ID card and naming ---------------- */
const fmtDate = ms => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const LEFT = { garden: 'Full life', away: 'Moved away', reset: 'Started over' };
// The ID card: a little photo of Bubby in its latest form, its name, race and form, birthday and age (or when it left).
// Built with textContent only: names are typed by players.
function idCardEl(c, el = document.createElement('div')) {
  el.className = 'idcard' + (c.left ? ' left' : '');
  el.textContent = '';
  const photo = document.createElement('div'); photo.className = 'id-photo';
  photo.appendChild(copyCanvas(petSprite(c.stage === 'senior' || c.stage === 'adult' || c.stage === 'child' || c.stage === 'baby' ? c.stage : 'seed',
    { race: c.race, variant: c.variant, chubby: c.chubby, mood: 'happy' })));
  const info = document.createElement('div'); info.className = 'id-info';
  const add = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; info.appendChild(e); return e; };
  add('span', 'id-kicker', `Bubby ID · Gen ${c.gen}`);
  add('b', 'id-name', c.name);
  add('span', 'id-title', c.title);
  const dl = document.createElement('dl'); info.appendChild(dl);
  const row = (k, v) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); };
  row('Born', fmtDate(c.born));
  if (c.left) row('Left', `${fmtDate(c.left)} · ${LEFT[c.kind] || ''}${c.day ? ` · ${c.day} day${c.day === 1 ? '' : 's'}` : ''}`);
  else row('Age', `Day ${c.day}`);
  el.append(photo, info);
  return el;
}
let naming = false;
function openNaming() {
  if (naming) return;
  naming = true; closeOverlays(); G = null;
  $('#viewMain').hidden = true; $('#viewSettings').hidden = true; $('#viewShop').hidden = true; $('#viewName').hidden = false;
  $('#inName').value = '';
  $('#nameMsg').textContent = 'This is its ID card. Its photo updates as it grows, and the card goes in your photo album when it leaves.';
  renderNameCard();
  setTimeout(() => $('#inName').focus(), 50);
}
function renderNameCard() {
  const c = Rules.idCard(S, Date.now());
  c.name = Rules.cleanName($('#inName').value) || '…';
  idCardEl(c, $('#nameCard'));
}
function saveName() {
  if (!Rules.setName(S, $('#inName').value)) { $('#nameMsg').textContent = 'Type a name first (or tap Surprise me).'; $('#inName').focus(); return; }
  naming = false;
  S.lastT = Date.now();
  $('#viewName').hidden = true; $('#viewMain').hidden = false;
  persist(); renderUI();
  unlockAudio(); beepUp();
  toast(`Say hi to ${S.name}! It's hungry and wants to play`);
}
function closeSettings() { $('#viewSettings').hidden = true; $('#viewMain').hidden = false; resetBox(); renderUI(); }
const RESET_HTML = '<button class="chip" id="btnTestNote">Test notification</button><button class="chip danger" id="btnReset">Start over</button>';
function resetBox() { $('#resetBox').innerHTML = RESET_HTML; }

function skipAhead(hours) {
  const before = S.evSeq, ms = hours * 3600 * 1000;
  S.lastT -= ms;
  Rules.advance(S, Date.now()); // simulate as if the popup had been closed
  shownSeq = S.evSeq;
  closeSettings();
  const evs = S.events.filter(e => e.id > before);
  if (S.ended) showEnd(); else showAway(evs, ms);
  persist(); renderUI();
}

/* ---------------- Wiring ---------------- */
function wire() {
  $('#viewMain').addEventListener('click', e => {
    const t = e.target;
    const act = t.closest('[data-act]'); if (act) return runAction(act.dataset.act);
    const pk = t.closest('[data-pick]'); if (pk) { PICK.i += +pk.dataset.pick; return renderPick(); }
    if (t.closest('[data-use]')) return usePick();
    if (t.closest('[data-pantry]')) return openPick('food');
    if (t.closest('[data-shop]')) return openShop('shop');
    if (t.closest('[data-close]')) return closeOverlays();
    const ov = t.closest('[data-ov]'); if (ov) { beep(880, .03); return showOv(ov.dataset.ov); }
    const d = t.closest('[data-do]'); if (d && d.id !== 'smart') return runAction(d.dataset.do);
    const g = t.closest('[data-g]'); if (g) return guess(+g.dataset.g);
    const pg = t.closest('[data-game]'); if (pg) return startGame(pg.dataset.game);
  });
  $('#smart').addEventListener('click', () => { const a = $('#smart').dataset.do; if (a) runAction(a); });
  $('#btnPause').addEventListener('click', () => runAction('pause'));
  $('#btnSettings').addEventListener('click', openSettings);
  $('#btnSettingsPhoto').addEventListener('click', openSettings);
  $('#btnShop').addEventListener('click', () => openShop());
  $('#btnShopPhoto').addEventListener('click', () => openShop());
  $('#btnShopBack').addEventListener('click', closeShop);
  $('#shopTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { SHOP_TAB = b.dataset.tab; $('#shopMsg').textContent = ''; renderShop(); } });
  $('#shopBody').addEventListener('click', e => {
    const sub = e.target.closest('[data-sub]');
    if (sub) { SHOP_SUB = sub.dataset.sub; CL.reset(); $('#shopBody').scrollTop = 0; renderShop(); return; }
    const c = CL.click(e);
    if (c) {
      renderShop();
      if (typeof c === 'string') { const card = $(`#shopBody article[data-id="${c.slice(7)}"]`); if (card) card.scrollIntoView({ block: 'center' }); }
      return;
    }
    const b = e.target.closest('[data-buy]'); if (b) buyItem(b.dataset.buy);
  });
  $('#stCall').addEventListener('click', () => { const a = $('#stCall').dataset.need; closeOverlays(); if (a) runAction(a); });
  $('#looks').addEventListener('change', e => { if (e.target.name === 'look') { S.cfg.look = e.target.value; applyLook(); persist(); } });
  $('#btnBack').addEventListener('click', closeSettings);
  // Naming a newborn
  $('#nameForm').addEventListener('submit', e => { e.preventDefault(); saveName(); });
  $('#inName').addEventListener('input', renderNameCard);
  $('#btnNameIdea').addEventListener('click', () => { $('#inName').value = Rules.nameIdea(Math.random, $('#inName').value); renderNameCard(); });
  $('#btnAwayOk').addEventListener('click', () => closeOverlays());
  $('#btnReplant').addEventListener('click', replant);

  // Settings
  $('#paces').addEventListener('change', e => {
    if (e.target.name !== 'pace') return;
    Rules.setPace(S, e.target.value); S.lastT = Date.now();
    persist(); renderSettings(); toast(`${Rules.PACES[S.cfg.pace].label} pace`);
  });
  $('#inBed').addEventListener('change', e => { if (e.target.value) { S.cfg.bed = toMin(e.target.value); S.cfg.bedAsked = true; persist(); } });
  $('#inWake').addEventListener('change', e => { if (e.target.value) { S.cfg.wake = toMin(e.target.value); S.cfg.bedAsked = true; persist(); } });
  $('#inNotify').addEventListener('change', e => { S.cfg.notify = e.target.checked; persist(); });
  $('#inSound').addEventListener('change', e => { S.cfg.sound = e.target.checked; if (S.cfg.sound) { unlockAudio(); beep(880, .05); } persist(); });
  $$('[data-skip]').forEach(b => b.addEventListener('click', () => { if (S.cfg.dev) skipAhead(+b.dataset.skip); }));
  $('#resetBox').addEventListener('click', e => {
    const id = e.target.id;
    if (id === 'btnTestNote') {
      if (port) port.postMessage({ type: 'test-notify' });
      e.target.textContent = 'Sent! Check your notifications';
    } else if (id === 'btnReset') {
      $('#resetBox').innerHTML = '<button class="chip danger" id="btnResetYes">Yes, lose this Bubby</button><button class="chip" id="btnResetNo">Keep Bubby</button>';
      $('#btnResetNo').focus();
    } else if (id === 'btnResetYes') {
      S = Rules.startOver(S, Date.now()); A = null; G = null; shownSeq = S.evSeq;   // the old Bubby's card goes in the album
      persist(); closeSettings(); toast('A new seed is planted');
    } else if (id === 'btnResetNo') resetBox();
  });

  // Keyboard
  const KEYS = { f: 'feed', p: 'play', c: 'clean', l: 'lights', m: 'med', d: 'scold', s: 'status', a: 'attn' };
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (naming) return;   // typing a name
    if (!$('#viewSettings').hidden) { if (e.key === 'Escape') { e.preventDefault(); closeSettings(); } return; }
    if (!$('#viewShop').hidden) { if (e.key === 'Escape') { e.preventDefault(); closeShop(); } return; }
    const k = e.key.toLowerCase();
    if (k === 'b') { e.preventDefault(); return openShop(); }
    if (OV === 'pick' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); PICK.i += e.key === 'ArrowLeft' ? -1 : 1; return renderPick(); }
    if (G && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
      e.preventDefault();
      const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      if (G.type === 'catch') { if (dir) { G.hold = dir; G.target = null; } }
      else if (G.type === 'guess') { if (dir) guess(dir); }
      else if (!e.repeat) { if (G.type === 'rope') jump(); else if (G.type === 'copy') copyPress(dir + 1); }
      return;
    }
    if (e.key === 'Escape') { if (OV && OV !== 'game') { e.preventDefault(); closeOverlays(); } return; }
    if (OV === 'feed' && (k === '1' || k === '2')) return runAction(k === '1' ? 'meal' : 'snack');
    if (OV === 'play' && '1234'.includes(k) && k) return startGame(['guess', 'catch', 'rope', 'copy'][+k - 1]);
    if (e.key === 'Enter' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); $('#smart').click(); return; }
    if (KEYS[k]) runAction(KEYS[k]);
  });
  document.addEventListener('keyup', e => {
    if (G && G.type === 'catch' && ((e.key === 'ArrowLeft' && G.hold < 0) || (e.key === 'ArrowRight' && G.hold > 0))) G.hold = 0;
  });

  // Seed catch: hold the arrow buttons, or drag on the garden
  const holdOn = d => e => { if (G && G.type === 'catch') { e.preventDefault(); G.hold = d; G.target = null; } };
  const holdOff = () => { if (G && G.type === 'catch') G.hold = 0; };
  [['#gLeft', -1], ['#gRight', 1]].forEach(([id, d]) => {
    const b = $(id);
    b.addEventListener('pointerdown', holdOn(d));
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, holdOff));
  });
  let steering = false;
  const steer = e => {
    if (!G || G.type !== 'catch') return;
    const r = scene.getBoundingClientRect();
    G.target = clamp((e.clientX - r.left) / r.width * SW, 13, 87);
  };
  scene.addEventListener('pointerdown', e => {
    if (G && G.type === 'catch') { steering = true; steer(e); try { scene.setPointerCapture(e.pointerId); } catch (_) {} }
    else if (G && G.type === 'rope') { e.preventDefault(); jump(); }
    else if (G && G.type === 'copy') { e.preventDefault(); const r = scene.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * SW; copyPress(x < 36 ? 0 : x < 64 ? 1 : 2); }
    else if (!G && S && !S.ended && !S.paused && !OV && petHit(e)) { e.preventDefault(); petBubby(); }
  });
  scene.addEventListener('pointermove', e => {
    if (steering) steer(e);
    else if (!G && S && !S.ended) scene.style.cursor = !OV && !S.paused && petHit(e) ? 'pointer' : '';
  });
  ['pointerup', 'pointercancel'].forEach(ev => scene.addEventListener(ev, () => { steering = false; if (G && G.type === 'catch') G.target = null; }));

  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  window.addEventListener('pagehide', persist);
}

/* ---------------- Main loop ---------------- */
let lastFrame = performance.now(), uiT = 0, saveT = 0, prevBlink = false;
function frame(nowP) {
  const rdt = Math.min(.25, Math.max(0, (nowP - lastFrame) / 1000)); lastFrame = nowP;
  if (naming) S.lastT = Date.now();   // time stops while you choose a name
  else Rules.advance(S, Date.now(), document.hidden ? null : { game: !!G, busy: !!A });
  if (A && !S.paused) { A.t += rdt; if (A.t >= A.dur) { const f = A.after; A = null; if (f) f(); } }
  if (!S.paused) { updateGame(rdt); updatePet(rdt); updateBehavior(rdt); }
  handleEvents();
  drawScene(ctx, S, A, G, PET, nowP / 1000, BH);
  if (!$('#viewShop').hidden && SHOP_TAB === 'shop' && SHOP_SUB !== 'care' && CL.tick(rdt, nowP / 1000)) renderShop();
  if (toastT > 0) { toastT -= rdt; if (toastT <= 0) { $toast.hidden = true; if (toastQ.length) toast(toastQ.shift()); } }
  const blinkOn = !!S.call && !S.ended && ((nowP / 1000 * 2.5) | 0) % 2 === 0;
  if (blinkOn !== prevBlink) { prevBlink = blinkOn; const t = $('.tile[data-act="attn"]'); if (t) t.classList.toggle('alert', blinkOn); }
  uiT += rdt; saveT += rdt;
  if (uiT > .25) {
    uiT = 0; Rules.checkGoals(S, Date.now()); renderUI();
    // Just hatched (after the hatching animation): ask for a name
    if (Rules.needsName(S) && !A && !G && !naming && !document.hidden) openNaming();
  }
  if (saveT > 1.5) { saveT = 0; persist(); }
  requestAnimationFrame(frame);
}

async function boot() {
  S = await loadState();
  const now = Date.now();
  const seenBefore = S.seenSeq || 0, lastSeen = S.lastSeenAt || 0;
  const stageBefore = S.stage;
  Rules.advance(S, now); // catch up on the time Bubby spent alone
  // Clothes Bubby grew out of while the popup was closed: noticed now, however long you were away (1.3.0)
  const grewOut = stageBefore !== 'seed' && stageBefore !== S.stage && !S.ended ? noteOutgrown(Shop.outgrown(S.wardrobe, stageBefore, S.stage), S.stage) : null;
  const ci = Rules.checkIn(S, now); // opening Bubby on a new day pays points and keeps the streak
  Rules.checkGoals(S, now);
  shownSeq = S.evSeq;
  const ciText = !ci.newDay ? '' : `${ci.gift ? 'Bubby missed you! Daily gift: +1 heart and ' : 'Daily bonus: '}+${ci.daily} pts. Streak: ${S.streak} day${S.streak === 1 ? '' : 's'}${ci.mile ? `. ${ci.mile}-day bonus +${ci.milePts}!` : ''}`;

  CL = createCloset({ S: () => S, save: () => { persist(); renderPoints(); }, beep: (f, d) => beep(f, d), bought: () => { Rules.bump(S, 'buy', Date.now()); Rules.checkGoals(S, Date.now()); } });
  const a = art();
  HEART = { full: a.HEART_FULL.toDataURL(), empty: a.HEART_EMPTY.toDataURL() };
  $$('canvas[data-icon]').forEach(c => drawIcon(c, c.dataset.icon));
  buildTiles();
  applyLook();
  wire();
  renderUI();

  const away = S.events.filter(e => e.id > seenBefore);
  if (S.ended) showEnd();
  else if (!lastSeen && S.stage === 'seed') toast(`An egg! It hatches in about a minute. ${ciText}`.trim());
  else if (away.length && (!lastSeen || now - lastSeen > 2 * 60 * 1000)) {
    const goAway = () => showAway(away, now - (lastSeen || S.born || now));
    const rareAway = away.filter(e => e.type === 'evolve' && e.rare).pop();
    if (rareAway) {
      // The reveal first (the away card would cover it), then the summary
      A = { ...evolveAnim(rareAway), after: goAway };
      toast(rareAway.text + (ciText ? ' · ' + ciText : ''));
    } else {
      goAway();
      const grew = away.filter(e => e.type === 'evolve').pop();
      if (grew) A = evolveAnim(grew);
      if (ciText) toast(ciText);
    }
  } else if (ciText && lastSeen) toast(ciText);
  if (grewOut && $('#ovAway').hidden) toast(grewOut, true);   // when the away card is open, it lists this already
  // The welcome gift of the clothes update (1.3.0): new players and existing saves alike
  if (S.wardrobe && S.wardrobe.news && S.wardrobe.news.gift === true) {
    toast(`A gift! ${S.name || 'Bubby'} got a petal bow. Find clothes and garden decor in the Shop (★).`, true);
    S.wardrobe.news.gift = 'seen';
  }
  // A rare reveal always plays, even when Bubby grew up only a minute after you closed it (no away card then)
  const rareNews = away.filter(e => e.type === 'evolve' && e.rare).pop();
  if (rareNews && !A && !S.ended) { A = evolveAnim(rareNews); toast(rareNews.text); }
  persist();
  connect();
  requestAnimationFrame(t => { lastFrame = t; frame(t); });
}
boot();
