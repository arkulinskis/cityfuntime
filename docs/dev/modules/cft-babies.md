# cft-babies.js — baby minions: Little Hero App children who follow you and bonk figments for you

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-babies.js` |
| Global exported | `window.CFTBabies = { attach }` |
| Attached as | `G.babies = CFTBabies.attach(G, { bump })` in cft-game.js `startWorld`, only `if (G.fun)`, after G.stunt |
| Ticked by | cft-game frame: `G.babies.tick(dt, paused \|\| rt.busy)` |
| Destroyed by | cft-game `destroy()` -> `G.babies.destroy()` |
| Models | `theme/assets/babies.glb` (10 babies, nodes `baby_<i>`, parts body/head/armL/armR/legL/legR, vertex colours), made by `node tools/babies/bake.mjs [count]` from the Little Hero App's own 3D engine + hero kit (folder `../little-hero-books-components`) |
| Tests | none yet (the user play-tests this round by hand) |

## Responsibilities

- The grey / live "👶 Make a baby" option in a sweetheart's menu (cft-fun `sweetMenu` asks `Bb.canMake(c)` and `Bb.label(c)`): live once the sweetheart's love reaches `LOVE_NEED` (80), one baby per sweetheart (`c.baby`).
- Up to `MAX_FOLLOW` (3) babies walk with you in a V; a figment within 16 m of you gets attacked (`F.hitMonster`, damage = slap x 0.55 x your level multiplier), flyers get a jump-punch. Babies never take damage.
- Hidden while you drive; teleport back to you if more than 40 m away.
- Minimap dots (`Bb.markers`) and the phone Street life "Baby squad" section (cft-ui `babySquad`, act `babyfollow`).

**It does NOT:** change the story kids (`save.kids`, missions) or the followers list (cft-game `refreshFollowers`).

## Public API

`Bb.tick(dt, paused)` · `Bb.canMake(crush)` · `Bb.label(crush)` · `Bb.make(crush, at)` · `Bb.toggle(id)` · `Bb.list()` · `Bb.markers(out)` · `Bb.destroy()` · `Bb.LOVE_NEED` · `Bb.MAX_FOLLOW` · `Bb.live`

## Internal structure

`load` (GLB once, shared vertex-colour material) · `makeObj` (clone, turn to face -z, scale to half your height, name tag) · `sync` (live minions = babies with `follow`) · `targetFor` · `animate` (leg/arm swing, jab, hop, waddle) · `hit`.

## Key state

`save.fun.babies` = `[{id, name, v (model index), from, fromName, born, follow}]`; sweetheart `c.baby` = the baby's id. Counters `babies`, `babybonks`.

## Per-frame flow

Every 1.5 s `sync`; per baby: car -> hidden; else pick a target, walk to it (or to its place in the V), punch on cooldown, animate.

## Tunables

`LOVE_NEED`, `MAX_FOLLOW`, damage factor 0.55 in `hit`, speeds in `tick` (9 chasing, 10 following, 17 catching up).

## How to test

Debug console: give a sweetheart `love = 100` (`G.save.fun.crushes[0].love = 100`), talk to them (E) and pick "Make a baby".

## How to modify safely

Re-bake with `node tools/babies/bake.mjs` (needs the Little Hero App folder and its tools/3d node_modules); keep the node and part names, then bump `babies.glb?v=` in `load`.

## Review checklist for AI-made diffs

Babies must never be hurt or block the player; no per-frame allocations in `tick`; the menu option stays visible (grey) when not allowed.
