# Bubby: browser extension

Current version: **<!-- version -->1.4.0<!-- /version -->** (see `docs/CHANGELOG.md` for what changed).

Bubby is a tiny pixel pet that lives in your browser toolbar. Its face on the toolbar shows how it feels, a badge
tells you when it needs something, and one click opens a pocket-sized version of the game.

Works in **Chrome, Edge, Brave, Opera, Vivaldi** and other Chromium browsers (version 116 or newer).
Firefox and Safari are not supported yet.

---

## 1. Install it (about 3 minutes)

You load it as an "unpacked" extension: the normal way to try an extension before it's in a store.

1. **Get the files.**
   - Easiest: if you were sent `bubby-extension.zip`, unzip it. You get a folder called `bubby-extension`.
   - Or from GitHub: open the repository, switch to the branch `claude/kind-babbage-d0msqa`, then
     **Code → Download ZIP**, unzip, and use the `extension` folder inside.
   - Or with git:
     ```bash
     git clone -b claude/kind-babbage-d0msqa https://github.com/josephb972/Bubby.git
     ```
     The extension is the `Bubby/extension` folder.
2. **Open the extensions page.** Type one of these into the address bar:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
   - Brave: `brave://extensions`
3. **Turn on Developer mode.** It's a switch in the top-right corner (in Edge it's in the left sidebar).
4. **Click "Load unpacked"** and pick the folder that has `manifest.json` directly inside it
   (`bubby-extension`, or `extension` if you used GitHub).
5. **Pin Bubby.** Click the puzzle-piece icon next to the address bar, then the pin next to Bubby.
   Pinning matters: Bubby's face on the toolbar *is* the widget.

A welcome tab opens and the seed starts sprouting. Keep the folder where it is: the browser loads Bubby from it.

---

## 2. How it works

### The toolbar icon is the widget

| You see | Meaning |
|---|---|
| Bubby's face | Its current mood: smiling, sad, sick (green tint), asleep, or grumpy |
| Red **!** | Bubby is calling: hungry, lonely, or asleep with the lights on |
| Pink **!** | There's poop to clean up |
| Purple **+** | Bubby is sick and needs medicine |
| Blue **z** | Bubby is asleep |
| Grey **II** | Paused |
| **?** | Bubby's life is over and a new seed is waiting |

Hover over the icon to see a sentence explaining what's going on.

### The popup: the toy pod

Click the icon, or press **Alt + Shift + B** from any tab (Option + Shift + B on a Mac). The popup is the toy pod
itself, built from the Bubby device artwork, with the live game running on its screen:

- **Round buttons:** **FEED**, **PLAY**, **CLEAN** and **SLEEP** (lights on/off). The small grey button is **power**:
  it pauses time for Bubby.
- **Screen tiles:** along the top are Feed, Status (☀), Discipline (pencil) and Medicine; along the bottom are
  Clean, Lights, Play and Attention (**!**).
- **The Attention tile flashes** when Bubby is calling. Tap it (or Status) to see Bubby's hearts, weight, discipline
  and mistakes, plus a button that does exactly what it needs right now: *Feed a meal*, *Clean up the poop*,
  *Give medicine*, and so on. **Enter** does the same without opening it.
- **While you were away:** when you open Bubby after a while, a card on the screen sums up what happened
  ("Bubby got hungry and called for you", "Bubby pooped twice", "The seed sprouted!").
- **⚙ (bottom right):** settings. Under **Look** you can pick **Toy pod** (the artwork, default) or **Compact**
  (bigger hearts, one big "what to do now" button and a row of action buttons).

Keyboard: `F` feed, `P` play, `C` clean, `L` lights, `M` medicine, `D` scold, `S` status, `A` attention,
`1`/`2` choose in menus, `←` `→` in games, `Enter` do what Bubby needs, `Esc` back.

### Notifications

When the popup is closed, Bubby checks itself once a minute. If it really needs you, you get a system notification
with a button that fixes it directly, such as **Feed a meal**, **Clean up**, **Give medicine** or **Turn lights off**,
so you don't even need to open the popup.

Bubby is polite about it:
- one notification per new need, never two within 40 minutes, at most 6 a day;
- quiet while Bubby sleeps (except one reminder at bedtime to turn off the lights);
- tantrums never notify. They only happen while you're watching.

### Paces (in ⚙ Settings)

| Pace | One life | Time passes… | Good for |
|---|---|---|---|
| **Chill** (default) | about 10 days | in real time, even with the popup closed | a calm toolbar pet; morning and evening check-ins are enough |
| **Classic** | about 4 days | in real time | a real challenge; check in every few hours |
| **Quick** | about 20 minutes | only while the popup is open | seeing the whole life cycle in one sitting |

In Chill and Classic, Bubby sleeps during the **bedtime you set** (default 22:00 to 08:00). You can switch pace at any
time without losing your Bubby.

### Raising a good Bubby

Bubby grows from **Seed → Bulb → Bud → Blossom → Elder**. How it turns out as an adult depends on your care while it was a Bulb and a Bud:

- **Radiant Blossom:** 0–2 care mistakes and 75%+ discipline
- **Daisy Blossom:** a few slips
- **Thistle:** many mistakes, or overweight

Care mistakes come from leaving a call unanswered too long (about 2½ hours in Classic, about 3¾ hours in Chill) or
leaving Bubby sick too long. Discipline comes from scolding **tantrums**: when Bubby calls but both hearts look fine,
it's acting out, so press **Scold**. Scolding a well-behaved Bubby only upsets it. Meals before snacks (too many sweets
cause a toothache), and clean poop quickly or Bubby gets sick.

### Every Bubby is different

Every Bubby has a personality, rolled when the seed is planted and leaning its race's way (Leaflings playful and sweet,
Mossbacks serious and hardy, Puddles delicate and picky, Shroomlings timid and peckish, Emberlings bratty and brave):

- **Temperament:** five traits, each with two sides: Serious/Playful, Picky/Peckish, Sweet/Bratty, Timid/Brave and
  Delicate/Hardy. They change the care a little, for example a Peckish Bubby gets hungry sooner but loves every meal,
  and a Timid one is scared of the dark. Every trait is a trade-off, so no Bubby is harder overall.
- **Quirks:** two of Jokester, Diva, Dreamer, Neat-freak, Mud-pie, Cuddlebug, Explorer, Songbird, Show-off,
  Sleepyhead, Night owl or Bookworm.

You get to know it over time: a quirk is revealed when it hatches, another when it becomes a Bud, and the
traits as you watch it, with everything known by the time it blossoms. See what you know in **Status → Nature**.

While the popup is open, Bubby does its own little things every so often: 82 of them, like chasing a butterfly,
reading, taking a bath, sulking or telling itself a joke. Its personality decides which ones it does most, some only
happen when it's hungry, sad or sleepy, and a few are rare. They never change its hearts. "While you were away" also
mentions a few. The Personality screen counts how many of the 82 you've seen, across all your Bubbies.

---

## 2b. New in 1.1: races, illnesses, points and the shop

**Hatching, names and the photo album (1.1.2).** The egg hatches while you watch (if it's ready while you're away, it waits
and sends one notification). A newborn is hungry and bored, so feed it and play with it first. When it hatches you give it a
name, which makes its **ID card**: a photo in its current form, name, race, generation and birthday. The ★ Shop's **Album**
tab shows the card, and every Bubby that leaves (a full life, moving away or Start over) keeps its card there with its last
form.

**Races.** Every seed is planted with a random race, and its egg and Bulb wear that race's colours. When the Bulb grows into a
Bud it shows the race's own body (any Bulb can also turn into the rare Starling instead). Each race has its own body, not just its
own colours: the sprouting **Leafling** (a flower when grown), the mossy tortoise **Mossback**, the water droplet **Puddle**, the
mushroom **Shroomling**, the flame spirit **Emberling**, and the very rare star **Starling**, which arrives with a special reveal. How you raise it still decides
the adult form (Radiant, Daisy or Thistle). The **Bubbydex** (★ button, then the Bubbydex tab) shows the 18 forms you have
found. If a rare race has not turned up, the chance grows a little with every Bubby that is not one.

**Illness and medicine.** Sickness now has the names of old diseases that once swept medieval towns, drawn as cartoon sniffles,
and each needs its own medicine, named after the old remedy. *Bubby is a game: the history is simplified and none of it is medical advice.*

| Illness | Usually comes from | Medicine | Doses |
|---|---|---|---|
| Ague (mild) | a dirty garden | Cinchona Bark, or **Garden Tea** (free, 2 cups) | 1 |
| Scurvy | too many sweets, extra weight, sometimes a dirty garden | Lime Juice | 2 |
| Dancing Plague | sleeping with the lights on while you watch | Valerian Root | 2 |
| The Plague (severe) | neglect | Four Thieves Vinegar | 3 |

The **Medicine** button opens the cabinet: browse with ◀ ▶ and press *Give*. It starts on the medicine that fits.
A wrong medicine is refused and not used up. Garden Tea is always there and only soothes the other illnesses for a while,
so there is always time to earn the right medicine. The **Theriac** cures anything at once and the **Plague Doctor’s Posy**
keeps Bubby well for a while. Notification buttons give the best medicine you have.

**Points and the shop.** The ★ button (top right, or press **B**) shows your points and opens the shop. Points come from
opening Bubby each day (and keeping a streak), caring for it, winning games, daily quests, goals, growing up and the
Bubbydex. Care and game points stop at a daily limit so they cannot be farmed. Spend them on better food (Garden Salad,
Sunberry Pie, Hearty Stew, Golden Feast), medicine and the Plague Doctor’s Posy. Points are earned by playing and are never sold.

Nothing new punishes you for being away: illness still only comes from the same causes as before, and lights left on
overnight never make Bubby ill while you are not looking.

How to test all of this, and how to publish an update: `docs/TEST-AND-PUBLISH.md`.

## 2c. New in 1.3: clothes and garden decor

In the ★ Shop, the Shop tab now has three sections: **Food & medicine**, **Clothes** and **Garden**. Everything here is
cosmetic and paid with the same points.

- **Clothes come in four sizes, one per stage: Bulb, Bud, Blossom and Elder.** Each size is bought separately and kept for
  every future Bubby at that stage, of any race. Pick an item once and Bubby wears the size that fits as it grows. When it
  grows out of something, the old piece pops off and the Shop shows the size to get (the ★ button gets a dot).
- Every item fits every race's body and every form: the size chips show it on your Bubby's own race, and the preview at the
  top tries things on before you buy. Buying asks once more to confirm, and can be undone for 10 seconds.
- **Garden decor** sits in fixed spots that never hide the poop, the falling seeds or Bubby. The lantern and fireflies glow
  when the lights are off.
- Every Bubby gets a Petal bow in all four sizes as a welcome gift.

## 3. A 10-minute test drive

1. **Watch it sprout (1 min).** Open the popup. The seed wobbles, cracks, and becomes Bubby the Bulb.
2. **Care for it.** Press **FEED → Meal**, then **PLAY → Seed catch**: drag on the garden or hold the arrow keys.
   The other games: **Jump rope** (tap the garden or press Space to jump as the rope sweeps the ground) and
   **Copy me** (watch Bubby hop between three pads, then tap the pads or use ← ↑ →). In every game Bubby is drawn at the
   same small size, whatever its age. Gold seeds are worth 3 and pebbles cost 2.
3. **Pet it.** Tap Bubby on the screen. It reacts to its personality: Radiant Blossom shows off, Daisy blushes, Thistle is
   grumpy until you keep going. Petting is just for fun; it doesn't change hearts.
4. **Skip ahead.** The time-skip buttons are test tools, hidden so players can't cheat. Open the service worker
   console (step 6 shows how), type `bubby.dev(true)`, then reopen ⚙ Settings and press **+4 hours**. You'll get a
   "While you were away" card, and Bubby will probably be hungry or have pooped. Tap the **!** tile, press the button
   it shows, and watch the toolbar badge clear. `bubby.dev(false)` hides the buttons again.
5. **Check notifications.** ⚙ Settings → **Test notification**. If nothing appears, see Troubleshooting below.
6. **Try a real background notification.** Close the popup, then:
   1. Go to `chrome://extensions` and click the **service worker** link on the Bubby card (next to "Inspect views"). A console opens.
   2. Type `bubby.skip(6)` and press Enter.

   Six hours pass for Bubby with the popup closed. Within a second you should see a notification such as
   *"Bubby is hungry"* with a **Feed a meal** button. Click the button, and the badge clears without opening Bubby.
   If Bubby happens to be in its bedtime for that window, it stays quiet. Change the bedtime in settings, or use
   `bubby.skip(2)`.
7. **See a whole life.** ⚙ Settings → **Quick**. Bubby goes through every stage in about 20 minutes of open-popup time.
   Switch back to Chill when you're done.

Other console helpers: `bubby.tick()` runs a background check now, `bubby.act('clean')` does what a notification button
does, `bubby.dev(true)` shows the time-skip buttons, and `bubby.state()` shows the saved game.

---

## 4. Troubleshooting

- **I can't see Bubby on the toolbar.** Pin it (puzzle-piece icon → pin).
- **No notifications.**
  - Make sure **Notifications** is ticked in Bubby's settings and you're not on the Quick pace.
  - Allow your browser to show notifications. On Windows: *Settings → System → Notifications*, turn on your browser.
    On macOS: *System Settings → Notifications →* your browser, and set the style to **Alerts** so the buttons appear.
  - Turn off Do Not Disturb / Focus.
  - Bubby is quiet while asleep, waits 40 minutes between notifications, and sends at most 6 a day.
- **Clicking a notification opens a small window instead of the popup.** Some browsers only open extension popups when
  you click the icon. The window is the same game.
- **The browser was closed for a while.** Bubby still lived through that time. It catches up the moment the browser
  starts again, and the summary card tells you what happened. Notifications only arrive while the browser is running.
- **I changed the code and nothing happened.** On `chrome://extensions`, click the ↻ reload arrow on the Bubby card,
  then reopen the popup. Reloading keeps your Bubby. **Removing** the extension deletes it.
- **Something looks broken.** On `chrome://extensions`, click **Errors** on the Bubby card. Please share what it says.

---

## 5. What's inside

```
extension/
  manifest.json        Manifest V3: permissions are only storage, alarms and notifications
  background.js        service worker: once-a-minute check, toolbar icon and badge, notifications
  core/rules.js        the game rules (shared by popup and background), paces, catch-up simulation
  core/persona.js      temperament and quirks (leaning by race), and how they change the rules
  core/behaviors.js    the 82 passive behaviours and how often each one shows up
  core/store.js        saving, plus toolbar badge, tooltip and icon
  art/sprites.js       all pixel art, drawn in code (works in the popup and in the background)
  art/icon.js          Bubby's live toolbar face
  art/props.js         props, particles and the tiny speech-bubble font for the behaviours
  art/photo/toy.webp   the toy pod artwork used as the popup background
  popup/               the popup: toy pod and compact looks, game loop, minigames, settings
  popup/behave.js      the animation for each passive behaviour
  welcome/             first-run page
  icons/               static icons (rebuild with `node tools/make-icons.mjs`)
  fonts/               bundled fonts (SIL Open Font License, see fonts/OFL-LICENSES.txt)
```

Nothing leaves your computer: no accounts, no analytics, no network requests. Bubby is saved in the browser's
extension storage.

**How time works.** The game state records the last moment it was updated. Whenever the popup opens or the background
wakes up, `advance()` replays the missed time in small steps using the same rules, so Bubby behaves the same whether
you watched or not. While the popup is open it runs the game live and the background stays out of the way.

**Developer checks.** These need Node.js; the ones marked (Playwright) also need Playwright with Chromium.
- `node tools/sim-check.mjs` plays 80 simulated lives (players who check in every 30 minutes, every
  2 hours, 3 times a day, morning and evening, or never) and prints how often each ends up Radiant, Daisy or
  Thistle, how sick Bubby got, and how many notifications a day each player would get. A second table plays the
  hardest and the easiest possible personalities.
- `node tools/check-extension.mjs` (Playwright) loads the extension and checks the welcome page's bedtime fields,
  the popup, the hidden time-skip buttons, the notification fallback window, the background worker and the
  Personality screen.
- `node tools/package.mjs` makes `dist/bubby-<version>.zip` to upload to the Chrome Web Store and Edge Add-ons.
- `node tools/store-images.mjs` (Playwright) makes the store screenshots and promo tiles in `store/`.
- `node tools/make-icons.mjs` (Playwright) regenerates the PNG icons from the pixel art.

Store listing text and privacy answers: `docs/STORE-LISTING.md`. Privacy policy: `docs/PRIVACY.md`.

The original single-file game (`index.html` at the repository root) still works on its own. It keeps its own save,
separate from the extension.
