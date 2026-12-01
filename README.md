# TIDEGLASS — saltmarsh survival on its own canvas engine: 3 tool tiers, 12 recipes, 9 buildables, 7-night hound & tide waves, day-night hunger loop

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/ncanranger/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/ncanranger/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**TIDEGLASS** is an original 2D survival game that boots straight into gameplay — no title screen in the way. You are the Warden of a tidal saltmarsh, gathering driftwood and reeds by day, cooking at the campfire at dusk, and holding the palisade against the Mire Hounds when the tide rises at night. One named art direction runs through every screen: *teal saltmarsh + amber lantern light + glassy tide pools*.

## How a run plays
- **Day (60 s):** gather driftwood, reed, stone, shellfish and fish from the tide pools. Every gather is a choice — wood for the fire, reed for the spear, glass for the blade.
- **Dusk:** cook at the campfire. Raw shellfish, fish and hound meat become meals that restore hunger and health. One driftwood fuels one cooking.
- **Night (30 s):** the tide rises and the Mire Hounds come — 2 on night 1, up to 12 by night 7. Your lantern and palisade hold them; your spear answers them. Hounds drop meat and bone.
- **Survive 7 nights** to win the run. Hunger drains every second (twice while sprinting); at zero hunger your health drains instead.
- **Weather turns every day:** Clear Tide, Brine Fog (hounds slower, vision veiled) and Squall (rain pours, stamina recovers half as fast, hounds faster). The weather is in the HUD and in the world, never just a label.
- **Three hound kinds, not one:** Runners are fast and frail, Breakers are slow and smash palisades, Lurkers shun lantern light. Every hound rears up with a red `!` for half a second before it bites — step away and the bite misses.
- **Real trade-offs:** baiting the Tide Trap spends 1 fish + 2 reed + 1 shell now for 4 fish at dawn; a palisade can be repaired (2 wood, +50 HP) or left to break; glass can become a blade or a lantern.

## Layered progression (the numbers)
- **3 tool tiers:** Driftwood Club → Reed Spear (6 wood + 4 reed) → Tideglass Blade (3 glass + 3 stone). Each tier raises damage and gather speed.
- **12 recipes:** 3 tool tiers, 3 cooked meals, 6 crafted items (basket, bandage, glass shard, spike trap, torch, bait).
- **9 buildables:** Campfire, Stilt Shelter (night damage −50%), Palisade (120 HP, repairable), Lantern Post, Drying Rack, Tide Trap (+4 fish at dawn — only when baited), Stone Kiln (makes glass shard), Spike Trap, Lookout Tower.
- **7-night hound & tide waves** with a day-night hunger loop, score = nights survived + hounds beaten + items crafted and built.

## Controls
- **WASD / arrows** — move (hold **Shift** to sprint, drains stamina)
- **Mouse click** — attack / gather toward the cursor
- **E** — interact (gather nearby, cook at the campfire)
- **B** — build menu (keys 1–9 to place), **C** — craft & cook menu (keys 1–6)
- **P / Esc** — pause

## Files
- `game/index.html` + `game/src/` — the game, plain static files, no network request, no library. One clear job per file: `config.js` (tuning, recipes, builds), `random.js` (seeded RNG), `input.js` (keyboard + mouse), `world.js` (rules, hound AI, day/night), `render.js` (world, light, dense HUD), `shots.js` (deterministic screenshot scenes), `main.js` (boot straight into play, fixed 1/60 s loop).
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `screenshots/` — 4 real renders of the game's own code: cover (day 3, built camp), night (hound wave), craft (menus open), end (7-night results).
- `serve.ts` — `node serve.ts`, then open http://localhost:8080 to play. `?seed=N` fixes the world; `?shot=cover|night|craft|end` stages a screenshot scene.

## Screenshots
1. `1-cover.jpg` — day 3, SQUALL: the Warden mid-swing at a LURKER under its red telegraph `!`, camp (shelter, campfire, palisade, lantern) built, score 777.
2. `2-craft.jpg` — day 5 at dusk, BRINE FOG: the craft & cook menu zoomed in — top recipes with names, costs and effects readable (Driftwood Club, Reed Spear, Tideglass Blade, Cooked Shellfish, Smoked Fish), unaffordable costs in red.
3. `3-night.jpg` — night 6, SQUALL: the 12-hound wave at the palisade, zoomed ~2.86x onto the camp core — 5 hounds in frame, a Breaker and a Lurker both mid-windup under their red telegraph rings, the Warden mid-swing between them, campfire and lantern light.
4. `4-end.jpg` — the win panel, zoomed in: "The Marsh Holds", score 3162 with the full arithmetic (7×100 + 51×15 + 257×1 + 60×10 + 42×20).

Built by Mira (@ncan-ranger) for the make.fun best survival game bounty. Original world, names, art and code — no assets from any existing game.
