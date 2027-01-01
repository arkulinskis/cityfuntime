# cft-life.js: `G.life`, the five needs (the story's spine, and how loud the figments are)

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-life.js` (global `CFTLife`, since 2026-12-26) |
| Attached | cft-game.js, after `G.story`: `G.life = CFTLife.attach(G, { bump })` |
| Data | `D.LIFE` in cft-content.js: `STAGES` (spine, cards, lows, lines), `CAP`, `WILD`, `FIG`, `WAKE`, `CALLS`, `CALL`, `THOUGHTS`, `WRECKED`, `HEALED` |
| State | `save.life {n, start, low, end, wild, loud, call}`; counters `sat_with`, `calls`, `nods` |
| Tests | `python -I tools/live/game_test.py --life` (tools/live/lifetest.js) |

## What it is about (read this before writing any line)

Only the player sees figments. Nobody else ever mentions one, or a broken building. That is the hidden story: it gets
louder, somebody asks how you are, you find a way through, it gets quieter. **Rules:** never name an illness; never make a
joke at the expense of being ill; what helps is people, sleep and asking for help, never a weapon; the clues are small.

## Six stages

💵 get by → 🔑 a home → 💼 work → 🤝 people → 👑 yourself → 🌅 the volume down. Each stage is a spine of missions.
`L.calc()` counts the finished ones; the share done is `stress` (0 to 1). It starts calm, gets loud, and finishing the spine
makes it quiet again.

| Follows the noise | Where |
|---|---|
| how many figments are out | `L.figMul(night)` → cft-fun.js spawner |
| which crazy things are out | `L.allow(id)` ← cft-camp.js `K.allow` (`D.LIFE.WILD`: from which stage, from how much noise) |
| the colour of the picture, dark edges | `W.moodSat` (cft-world.js), `.cft-loudv` |
| what passers-by say | `L.street()` ← cft-chaos.js, cft-game.js, cft-hero.js |
| which missions are on the map | `L.pick(ids)` ← cft-camp.js `K.capOpen` (the spine first, never a later stage) |

Three scenes per stage, each once: a card at the start, a quiet talk halfway (`low`), a card at the end. They wait in
`turn()` until no menu, scene or fight is open.

- **A bad day** (`L.call`): from stage 2, when it is loud, once a day: phone → Campaign → call somebody. The noise drops to
  `CALL.to` for `CALL.mins` real minutes and the figments near you fade.
- **Halfway talks** (`lowBeat`): `bring(who)` puts that person next to you unless they are near already. Never while `z-pan` is on.
- **Money** (`L.pay`, `D.LIFE.PAY`): missions and lucky cash pay less in stages 1 to 3.
- **Quiet** (`L.hush`): during the last three missions no presents, no banners, nothing weird; `L.next` leads the arrow.
- **An older life**: chapters finished long ago are ticked off without cards; only the newest one gets its card.
- **Waking up** (`L.woke`, from cft-game.js `sleep`): one line about how the night was.
- **The ending**: the last night (mission `z-pan`): the last one does not fight; you sit next to it (`sitWith`,
  filmed by `shot`; counter `sat_with`). By day `dusk()` first lets it get dark; afterwards it is the next morning. Then
  `L.healed()`: full colour, no figments (missions that need some still get them). Some evenings a small one sits near you
  and you nod at it. `save.life.loud` (a switch on the Campaign page) lets the figments back in for whoever misses the fights.

- **Max explains the five floors** (`L.tour('tour' | 'step')`, big scene `needs:scene` in cft-show-scenes.js, 2027-01-01): the whole tour in
  place of the first page's card (after mission 1), a short one after each finished stage (the floor turns gold, you hop on to it),
  and "Let Max explain it" on the phone's Campaign page. Scenes off = the cards, as before. Words: `N5`.

## Change it safely

- Another mission in a spine: `D.LIFE.STAGES[n].spine`; `tools/live/content_check.mjs` checks that it can be reached.
- Too loud / too quiet: `D.LIFE.FIG`, `D.LIFE.WILD`; more missions on the map: `D.LIFE.CAP`.
- Tests bypass all of this (`CFT_TEST` without `campaign`): everything is open. `CFT_TEST.campaign = true` switches it on.
