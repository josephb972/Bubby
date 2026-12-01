// Builds dist/influencer/voice.wav + timeline.json from separate voice clips (p0.wav…p9.wav, one per phrase in script.json order),
// e.g. recorded with a natural-sounding speech model. Trims each clip's silence and places it on the timeline.
// Usage: node tools/influencer/assemble-voice.mjs <clips-folder> [out-folder]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [dir, out = 'dist/influencer'] = process.argv.slice(2);
const script = JSON.parse(readFileSync(new URL('./script.json', import.meta.url), 'utf8'));
const TEMPO = process.env.VOICE_TEMPO || '1.1', SR = 44100, GAP = 0.16, SCENE_GAP = 0.3, START = 0.35, TAIL = 1.4;
const pcm = f => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-af',
  'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.04,silenceremove=stop_periods=-1:stop_duration=0.2:stop_threshold=-40dB:stop_silence=0.09,atempo=' + TEMPO,
  '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { maxBuffer: 1 << 28 }); return new Int16Array(b.buffer, b.byteOffset, b.length >> 1); };
let t = START, n = 0; const placed = [], timeline = [];
for (const sc of script.scenes) {
  const s = { id: sc.id, start: t, phrases: [] };
  sc.phrases.forEach((text, i) => { const a = pcm(join(dir, `p${n++}.wav`)), d = a.length / SR; s.phrases.push({ text, start: +t.toFixed(3), end: +(t + d).toFixed(3) }); placed.push([t, a]); t += d + (i < sc.phrases.length - 1 ? GAP : 0); });
  s.end = t + SCENE_GAP; t = s.end; timeline.push(s);
}
const total = t + TAIL, buf = new Float32Array(Math.ceil(total * SR) + SR);
for (const [at, a] of placed) { const o = Math.round(at * SR); for (let i = 0; i < a.length; i++) buf[o + i] += a[i] / 32768; }
const w = Buffer.alloc(44 + buf.length * 2); w.write('RIFF', 0); w.writeUInt32LE(36 + buf.length * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22);
w.writeUInt32LE(SR, 24); w.writeUInt32LE(SR * 2, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(buf.length * 2, 40);
for (let i = 0; i < buf.length; i++) w.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(buf[i] * 32767))), 44 + i * 2);
mkdirSync(out, { recursive: true }); writeFileSync(join(out, 'voice.wav'), w);
writeFileSync(join(out, 'timeline.json'), JSON.stringify({ total: +total.toFixed(3), scenes: timeline }, null, 1));
console.log(`voice-over: ${total.toFixed(1)} s`); for (const s of timeline) console.log(`  ${s.id.padEnd(7)} ${s.start.toFixed(2)} → ${s.end.toFixed(2)}`);
