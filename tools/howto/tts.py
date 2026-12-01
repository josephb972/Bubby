"""Turns tools/howto/script.json into a voice-over: one clip per phrase (Kokoro, a free open-source neural voice),
placed on a timeline. Writes voice.wav and timeline.json (scene and phrase start and end times) for the video renderer.
Usage: python3 tools/howto/tts.py <kokoro-model-dir> <out-dir> [script.json]   (the script defaults to the one next to this file)
(the model dir holds kokoro-v1.0.onnx and voices-v1.0.bin; see tools/howto/README.md)"""
import json, sys, wave
import numpy as np
from kokoro_onnx import Kokoro

model_dir, out_dir = sys.argv[1], sys.argv[2]
script = json.load(open(sys.argv[3] if len(sys.argv) > 3 else __file__.replace('tts.py', 'script.json')))
k = Kokoro(f'{model_dir}/kokoro-v1.0.onnx', f'{model_dir}/voices-v1.0.bin')
SR = 24000

def trim(a, thr=0.012):
    idx = np.where(np.abs(a) > thr)[0]
    if not len(idx): return a
    a = a[max(0, idx[0] - int(.02 * SR)): idx[-1] + int(.06 * SR)]
    n = int(.012 * SR); a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n)
    return a

t = .35                      # a beat of room before the first word
chunks, timeline = [], []
for si, scene in enumerate(script['scenes']):
    sc = {'id': scene['id'], 'start': t, 'phrases': []}
    for text in scene['phrases']:
        samples, sr = k.create(text, voice=script['voice'], speed=script['speed'], lang='en-us')
        assert sr == SR, sr
        a = trim(samples.astype(np.float32))
        chunks.append((t, a))
        sc['phrases'].append({'text': text, 'start': round(t, 3), 'end': round(t + len(a) / SR, 3)})
        t += len(a) / SR + script['gap']
    t += script['sceneGap'] - script['gap']
    sc['end'] = round(t, 3)
    timeline.append(sc)
total = t + 1.4              # time for the call to action to land
buf = np.zeros(int(total * SR) + SR, dtype=np.float32)
for start, a in chunks:
    i = int(start * SR); buf[i:i + len(a)] += a
peak = float(np.max(np.abs(buf)))
buf = buf / peak * 0.9
with wave.open(f'{out_dir}/voice.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((buf * 32767).astype(np.int16).tobytes())
json.dump({'total': round(total, 3), 'scenes': timeline}, open(f'{out_dir}/timeline.json', 'w'), indent=1)
print(f'voice-over: {total:.1f} s, {sum(len(s["phrases"]) for s in timeline)} phrases')
for s in timeline: print(f'  {s["id"]:7s} {s["start"]:6.2f} → {s["end"]:6.2f}')
