# Bubby: what to paste into the store dashboards

Works for the Chrome Web Store and Edge Add-ons. Everything here is true of the code; update it if the code changes.

- **Upload:** `release/bubby-<!-- version -->1.5.0<!-- /version -->.zip`, the current version (`node tools/package.mjs` rebuilds it into `dist/`; older versions stay in `release/`).
- **Images:** `store/`, made by `node tools/store-images.mjs` from the real popup.

## Listing

| Field | Value |
|---|---|
| Name | Bubby (from `manifest.json`) |
| Summary | A tiny pixel pet that lives in your browser toolbar. Feed it, play with it, and watch it grow. (from `manifest.json`, 94 of 132 characters) |
| Category | Lifestyle → Games (Lifestyle → Just for Fun also fits) |
| Language | English |
| Icon | `extension/icons/icon-128.png` |
| Update image (1.5.0) | `store/whats-new.png` (1280×800): clothes and trips, from the real popup. Upload it as screenshot 1 or 2 |
| Screenshots (refresh them for 1.1: `node tools/store-images.mjs`), in order | `store/screenshot-1.png` the toy pod with a dressed Bubby in a decorated garden · `-2` what Bubby needs · `-3` clothes and the Shop's Clothes section (1.3.0; Seed catch moved out, the store takes 5) · `-4` the six races and the Bubbydex · `-5` illness and medicine (all 1280×800; the store takes at most 5) |
| Small promo tile | `store/promo-small.png` (440×280) |
| Marquee (optional) | `store/promo-marquee.png` (1400×560) |

### Description

```
Bubby is a tiny pixel virtual pet for your browser toolbar.

It starts as a seed and grows, in real time, into a Bulb, a Bud, a Blossom and at last a wise old Elder. Its face on the toolbar shows how it feels, and a small badge tells you when it needs something. Click it, and a pocket-sized toy opens with Bubby living on its screen.

Take care of it
• Feed it meals and snacks, play games, clean up after it, give medicine when it's sick, and turn off the lights at bedtime.
• Scold its tantrums so it grows up well behaved.
• How you raise it decides who it becomes: a Radiant Blossom, a Daisy Blossom or a Thistle.

Collect them all
• Every seed is a surprise: its egg shows the colours of one of six races, picked at random, and when the Bulb grows into a Bud it shows that race's own body: a flower, a mossy tortoise, a water droplet, a mushroom, a flame spirit or a star. One race, the Starling, is very rare and arrives with a special reveal.
• Fill the Bubbydex: every race in every adult form, 18 in all.
• Every Bubby has its own personality, leaning its race's way: Playful or Serious, Peckish or Picky, Bratty or Sweet, Brave or Timid, Hardy or Delicate, plus quirks like Jokester, Diva or Bookworm. You find out who it is as it grows, and it changes how you look after it.
• Over 80 little things it does on its own while you watch: chasing butterflies, bubble baths, reading, sulking, telling itself jokes. Some are rare.
• Name every Bubby when it hatches. It gets its own ID card with a photo that grows up with it, and every Bubby you raise keeps its card in your photo album.

When Bubby gets sick
• Illness is rare for a Bubby that is kept clean and fed. Four old illnesses from history, each with its own medicine named after the old remedy: Ague, Scurvy, the Dancing Plague and The Plague.
• Garden Tea is always free: two cups cure Ague, and it soothes the other illnesses for a while. The right medicine for each one comes from the Shop.

Earn points, spend them in the Shop
• Open Bubby each day, look after it, win games, finish daily quests and reach goals to earn points.
• Spend them on better food, medicine and a Plague Doctor’s Posy. Points are earned by playing, never bought.

Dress it up
• Hats, glasses, scarves and shirts, drawn to fit every race and every form. Each comes in a size for every stage (Bulb, Bud, Blossom, Elder), and every future Bubby wears the sizes you own.
• Grows out of its hat? It pops off, and the Shop shows the next size.
• Decorate the garden: lawns, an apple tree, a lantern and fireflies that glow at night, and more.

Bubby is a game. The history is simplified and nothing in it is medical advice.

It lives while you're away
• Bubby keeps going even when the browser is closed. When you come back, a short card tells you what happened.
• When it really needs you, a notification has a button that fixes it on the spot, like "Feed a meal" or "Clean up".

Calm, not naggy
• Chill pace (the default): one life is about 10 days; a check-in in the morning and the evening is enough.
• Classic pace: about 4 days, for more of a challenge. Quick pace: a whole life in about 20 minutes while the popup is open.
• Bubby sleeps during the bedtime you choose and stays quiet at night.
• At most 6 care reminders a day, never two within 40 minutes, and you can turn them off.

Trips
• Now and then a happy, fed Bubby goes off on a short trip: skiing or cocoa in the mountains, swimming or tanning at the beach, a hammock in the forest, or sightseeing in Paris, Kyoto, Rio or Rome. The screen shows where it is, and it comes home a little happier.

Four minigames
• Seed catch: catch falling seeds for 20 seconds. Gold seeds are worth 3, pebbles cost 2.
• Which way?: guess which way Bubby will look.
• Jump rope: tap to jump as the rope sweeps the ground. Don't trip!
• Copy me: watch Bubby hop between three pads, then repeat the hops.

Pet your Bubby
• Tap Bubby to pet it. Each personality reacts differently: show-off, shy, or grumpy until it warms up.

Private
• No account, no ads, no tracking. Your pet is saved only in your browser, and Bubby sends nothing over the internet.

Tip: pin Bubby to your toolbar (puzzle-piece icon → pin) so its face is always in view. Alt+Shift+B opens it from any tab.
```

## What's new (for the update, 1.5.0 on top of what is live)

The Chrome Web Store has no separate release-notes box for the listing, so the new features are in the description above (Dress it up, Trips).
If you want a short note to paste into the dashboard's "what changed" or into a post:

```
New in Bubby: clothes and trips!
• Dress your Bubby: hats, glasses, scarves and shirts, in a size for every stage, drawn to fit every race.
• Decorate its garden with lawns, an apple tree, a lantern and fireflies.
• Trips: your Bubby now goes skiing, to the beach, the forest and faraway cities, and comes home happier.
• Much less illness for a well-kept Bubby.
• Plus six races, personalities, over 80 things Bubby does on its own, and two new minigames (Jump rope, Copy me).
No new permissions. Your current Bubby carries over.
```

## Privacy practices

**Single purpose:** Bubby is a virtual pet game in the browser toolbar: you look after a small pixel creature that grows
up over time.

| Permission | Why Bubby needs it |
|---|---|
| `storage` | To save your pet and your Bubby settings in the browser. |
| `alarms` | To update Bubby once a minute while the popup is closed, so it lives in real time and its toolbar face stays current. |
| `notifications` | To tell you when Bubby needs care, with buttons that fix it directly. Can be turned off in Bubby's settings. |

- **Host permissions / content scripts:** none.
- **Remote code:** No. All code is in the package.
- **Data collected:** none of the listed types. Tick the three certifications (no selling or transferring user data, no
  use unrelated to the single purpose, no use for creditworthiness or lending).
- **Privacy policy URL:** the public address of `docs/PRIVACY.md` (see the checklist).

## Distribution

Free · all regions · Public (or Unlisted for a soft launch with friends).

## Edge Add-ons extras

- **Search terms:** virtual pet, pixel pet, toolbar pet, cute game, plant pet, digital pet, idle game
- **Notes for certification** (also usable as Chrome's test instructions):
  > No account or setup needed. Click the toolbar icon to open the pet; it sprouts from a seed after about a minute.
  > Settings (gear icon, bottom right of the popup) has a "Test notification" button.
