# Reusable prompt: story-driven TikTok for a game (Bubby method)

Fill the [BRACKETS], paste into a new Claude Code session opened on the game's repo, then add the post description yourself.

```
Act as a world-class TikTok creator for [GENRE, e.g. cozy / roguelike / farming] games and a game designer. Make a branded, story-driven vertical video (1080x1920, 30 fps, [25-45] s) for my game [GAME NAME] to promote [FEATURE / UPDATE].

GAME: [one-line pitch, platform, store link or "free on ..."]. Repo: [path]. Read the repo's CLAUDE.md/README first and find where the game draws its art (sprites, backgrounds, UI) and where its real content lives (item names, prices, rules). Never invent features, prices or stats; if something is made up (a character, a place), keep it clearly fictional (no real people, brands or handles, no fake review numbers).

STYLE: the video must look like the game itself (its own pixel/vector art, palette, fonts, logo), but the story and the scenes are made up around it: a custom invented background/room/world drawn in code with the game's art style, with the game's real characters/items placed in it. Not a screen recording of menus, except for a short "proof" moment (real UI screenshot or real item card with real prices).

FORMAT: [pick one] influencer GRWM / how-to tutorial / deadpan nature documentary / fashion-show / "outfit crisis" comedy / [other]. Research how that TikTok format is really made (hook, pacing, cuts, text style, typical captions) and copy it.

STORY: a made-up protagonist from the game ([name, personality]) with one clear goal and a small twist at the end. First frame must already say what it is (no intro, no greeting). Short clips of one action each, faster cuts while choosing, one longer hero shot, then the details (real items + prices), the twist, and a question to the audience as the ending (so people comment).

BUILD (all local, reproducible):
1. Node script tools/<name>/render.mjs: headless Chromium (Playwright) draws every frame on a canvas from the game's own art code, pipes JPEG frames to ffmpeg. Add a punch-zoom + white flash on each cut, light hand-held sway, karaoke captions (current word highlighted), a small game watermark, step/status chips, and keep text inside TikTok safe zones (important content y 300-1540, captions ~y 1415, nothing in the bottom ~380 px or right ~140 px).
2. Voice-over: write a short, casual, Gen Z script (one idea per line). Generate one clip per line with a natural speech model (Higgsfield Seed Audio, American female preset; if unavailable use local Kokoro), trim silence, speed ~1.1x, assemble into voice.wav + timeline.json, and drive every on-screen moment from the voice timing. Don't sound like a robot: contractions, short sentences, reactions.
3. Sound: a light upbeat music bed plus synthesized SFX on every action (cut snap, whoosh, pop, sparkle, bonk for no, ding for yes). Mix voice 1.0 / sfx ~0.4 / music ~0.35, loudnorm to about -14 LUFS. Export two files: with music, and without music (for adding a trending sound), plus a cover frame.
4. Review: extract still frames across the whole timeline and fix every glitch (overlapping text, covered faces, cut-off words, text in unsafe zones, empty cards, blank frames). Check loudness and duration.
5. Commit the scripts and outputs on the branch I tell you, then send me the mp4 files. Do NOT write the post description/caption/hashtags; I'll add them myself.

Report briefly: what you built, any limits (e.g. things you could not hear or verify), and what I must check before posting.
```
