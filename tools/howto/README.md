# The how-to video ("How to dress your Bubby", with a voice-over)

`node tools/howto/render.mjs` makes the TikTok: a friendly voice teaches you, in six steps, how to dress a Bubby and decorate its garden, and
the picture is the **real shop in the real extension**, zoomed and tapped in time with the words, with karaoke captions that
light up each word as it is spoken.

| File | What it does |
|---|---|
| `script.json` | The voice-over, as short phrases in scenes (and the voice, speed and pauses). Edit the words here. |
| `tts.py` | Turns `script.json` into `voice.wav` and `timeline.json` (when every phrase starts and ends), with [Kokoro](https://github.com/thewh1teagle/kokoro-onnx), a free open-source (Apache-2.0) neural voice that runs on this computer. Nothing is sent anywhere. |
| `capture.mjs` | Drives the real extension with Playwright: opens the shop, tries clothes on, buys a sweater (confirm, bought, Undo), glasses, a bow tie, a crown and a garden, then screenshots the pod by day and by night. |
| `render.mjs` | Builds the video: the camera moves, taps and captions come from the voice's own timing; it also makes the music bed and the sound effects, and mixes everything to -14 LUFS. |

## Set it up once

```bash
python3 -m venv .venv-howto
.venv-howto/bin/pip install kokoro-onnx soundfile
mkdir -p kokoro-model && cd kokoro-model
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
```

## Make the video

```bash
export HOWTO_PYTHON=$PWD/.venv-howto/bin/python HOWTO_KOKORO=$PWD/kokoro-model
node tools/howto/render.mjs
```

It writes `dist/howto/bubby-howto-tiktok.mp4` (voice, music and sound effects) and `bubby-howto-tiktok-no-music.mp4` (voice and sound
effects only, to lay a trending sound under it), and `cover.jpg`. It reuses the voice and the screenshots if they already exist:
`HOWTO_REVOICE=1` records the voice again (after editing `script.json` or the voice), `HOWTO_RECAPTURE=1` records the shop again
(after the shop changes).

## Changing the voice

Set `"voice"` in `script.json`. Kokoro's American English voices include `af_heart` (the default, warm), `af_bella`, `af_nicole`,
`af_sky`, `am_adam` and `am_michael`; British ones start with `bf_` and `bm_`. `"speed"` makes it faster or slower (1.08 now).
Listen before posting: the video can't tell you whether you like a voice.

## Keep it true

Every claim the voice makes is about the real shop: clothes and decorations cost points that are earned by playing, a size is bought
once and kept by every future Bubby, a purchase can be undone for ten seconds, and the lantern and fireflies glow when the lights are off.
If the shop changes, update `script.json` and run it again with `HOWTO_RECAPTURE=1 HOWTO_REVOICE=1`.
