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
- **Waking up** (`L.woke`, from cft-game.js `sleep`): one line about how the night was.
- **The ending**: the last night (mission `z-thursday`): the last one does not fight; you sit next to it (`sat_with`). Then
  `L.healed()`: full colour, no figments (missions that need some still get them). Some evenings a small one sits near you
  and you nod at it. `save.life.loud` (a switch on the Campaign page) lets the figments back in for whoever misses the fights.

## Change it safely

- Another mission in a spine: `D.LIFE.STAGES[n].spine`; `tools/live/content_check.mjs` checks that it can be reached.
- Too loud / too quiet: `D.LIFE.FIG`, `D.LIFE.WILD`; more missions on the map: `D.LIFE.CAP`.
- Tests bypass all of this (`CFT_TEST` without `campaign`): everything is open. `CFT_TEST.campaign = true` switches it on.
