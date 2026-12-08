// Checks the trip rules (no browser needed). Usage: node tools/trip-check.mjs
import * as R from '../extension/core/rules.js';

let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) failed++; };
const MIN = 60000, day = new Date('2026-11-02T09:00:00').getTime();

// 1. A well-cared-for Bubby travels; every trip ends, pays off, and never harms it
const S = R.fresh(1, { pace: 'chill' }, day);
S.stage = 'adult'; S.stageT = 0; S.nextTrip = 60; S.hunger = 4; S.happy = 2;
let t = day, left = 0, home = 0, blocked = null, dests = new Set(), badNeeds = false, poopedAway = false;
for (let i = 0; i < 24 * 12 && !S.ended; i++) {
  t += 5 * MIN; const poops = S.poops.length;
  R.advance(S, t);
  if (S.trip) {
    dests.add(S.trip.dest);
    if (S.hunger < 1 || S.call) badNeeds = true;
    if (S.poops.length > poops) poopedAway = true;
    blocked = blocked || R.doAction(S, 'meal', t).msg;
  }
  for (const e of S.events) if (e.id > (S._seen || 0)) { if (e.type === 'trip') left++; if (e.type === 'home') home++; }
  S._seen = S.evSeq;
  if (S.hunger < 3 && !S.trip && !S.asleep) R.doAction(S, 'meal', t);
  if (S.happy < 2.5 && !S.trip && !S.asleep && !S.sick) S.happy = 3; // stand-in for a game
  if (S.poops.length && !S.trip) R.doAction(S, 'clean', t);
}
check(left >= 3, `trips happen (${left} in a day on Chill)`);
check(home >= left - 1, `each trip ends (${left} left, ${home} back)`);
check(!badNeeds, 'no hunger or calls while away');
check(!poopedAway, 'no poop while away');
check(blocked && /away/i.test(blocked), `care is blocked while away ("${blocked}")`);
check(S.stats.trips === home, 'trips counted in stats');

// 2. Each destination has working activities and perks
for (const [id, d] of Object.entries(R.DESTS)) {
  const T = R.fresh(1, {}, day); T.stage = 'adult'; T.happy = 1; T.sickMeter = 100;
  T.trip = { dest: id, act: d.acts[0].id, t: 0, dur: 1, n: 1 };
  const info = R.tripInfo(T);
  R.step(T, 2, day + 10 * MIN, null);
  check(info && !T.trip && T.happy > 1.9, `${id}: "${info && info.act.doing}" ends with a happy Bubby`);
}
const F = R.fresh(1, {}, day); F.stage = 'adult'; F.sickMeter = 100; F.trip = { dest: 'forest', act: 'hammock', t: 0, dur: 1, n: 1 };
R.step(F, 2, day + 10 * MIN, null);
check(F.sickMeter < 40, 'forest relaxing calms a building illness');

// 3. Never leaves when it shouldn't
for (const [what, tweak] of [['sick', S => { S.sick = true; }], ['hungry', S => { S.hunger = 1; }], ['asleep', S => { S.asleep = true; S.lastT = 0; }], ['baby', S => { S.stage = 'baby'; }]]) {
  const T = R.fresh(1, {}, day); T.stage = 'adult'; T.hunger = 4; T.happy = 4; T.nextTrip = 1; tweak(T);
  const now = what === 'asleep' ? new Date('2026-11-02T23:00:00').getTime() : day + 1000;
  R.step(T, 5, now, null);
  check(!T.trip, `no trip when ${what}`);
}

// 4. Comes home for bedtime instead of staying out
const B = R.fresh(1, { pace: 'chill' }, day); B.stage = 'adult'; B.hunger = 4; B.happy = 4;
B.trip = { dest: 'beach', act: 'swim', t: 0, dur: 99999, n: 1 };
const night = new Date('2026-11-02T22:30:00').getTime();
R.step(B, 5, night, null);
check(!B.trip, 'trip ends at bedtime');

// 5. Old saves still load
const old = JSON.parse(JSON.stringify(R.fresh(1, {}, day))); delete old.trip; delete old.nextTrip; delete old.visits; delete old.stats.trips; old.stage = 'child';
const M = R.migrate(old, day);
check(M && M.trip === null && M.nextTrip > 0 && M.stats.trips === 0 && M.visits, 'old save migrates (trip fields added)');

console.log(failed ? `\n${failed} check(s) failed` : '\nAll trip checks passed');
process.exit(failed ? 1 : 0);
