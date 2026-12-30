# cft-levels.js: bridges and tunnels

Added 2026-12-28 (the user: "there are bridges in real life. it seems if there is a bridge over a road, the algorithm that
builds roads from maps has trouble with that/ think about how we can do tunnels in the game").

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-levels.js` (plain JavaScript, metres, no three.js, no DOM) |
| Global | `CFTLevels.create({ ground, known, cap, GS, blocked })` -> one solver per world (`W.levels`) |
| Loaded | after `cft-addr.js`, before `cft-streets.js` (`ALL` in cft-kit.js, `ENGINE` in `tools/live/harness.py`, a `cft-asset` meta tag) |
| Used by | cft-world: `newLevels` `levelTile` `levelStep` (solve), `surfaceAt` (feet), `collide` (walls), camera, traffic, `levelMeshes` `tunnelRamp` (drawing) |
| Tests | `node tools/testing/levels_test.js` (offline); `tools/live/bridgetest.js` (walks and drives every bridge and tunnel near a place); `tools/live/bridge_shots.py` (pictures) |

## What was wrong before

- A deck was a straight line between its two ends. On flat land it lay on the streets it crosses (Van Horne viaduct, Jacques-Cartier approach: 0 m of room).
- Any road with `layer` < 0 was dropped as a tunnel, also motorways in an open cutting (Décarie, parts of Turcot).
- The elevation data has a mound on the lower road under many bridges, and a slope where a tunnel mouth is.
- Every car tunnel was missing: the road ended at a bank.

## How the heights are found

1. A road with `brunnel` bridge or tunnel is **lifted**. Pieces that share a point are one structure; pieces cut at a tile edge are tied to the piece next door (`stitch`).
   An end nobody has yet is `open`: it is solved again when the neighbour or the hills arrive (`L.wake`, `L.dirty`).
2. Where a lifted road meets a street it stands on the ground (**anchor**).
3. Over every road, rail or lower deck it crosses it must be `CLEAR` (4.7 m; 3.4 m over paths) higher. The deck is the **taut string** over those
   points (`hull`), never steeper than `GRADE`. Stacked decks: up to 4 rounds. A tunnel is the same upside down.
4. `burn` lowers terrain grid nodes only where the data is wrong: a mound on the road under a bridge, the slope at a tunnel mouth. A street that runs along the top of the bank keeps its height (`others`).

## Tunnels

The ground above stays the ground: streets, houses and props up there know nothing of the tunnel. Only the open **ramp** is cut out of the ground
mesh and of everything draped on it (`L.holes`, `Geo.holes`, `cutTri`). Where there is `COVER_MIN` over the road the roof starts, with a portal.
The tube is a mesh of its own with its lamp light painted in (`MAT.tunnel`), so it costs no lights.
The tunnel floor counts only for feet that are already below the ground (`L.floor(x, z, y, g)`), so walking on top never drops you in.
A tunnel that never gets under the ground (flat map) is `flat`: drawn on the ground as a street.

## Queries

| Call | What |
|---|---|
| `L.floor(x, z, y, g)` | the deck or tunnel floor for feet at y: `{ y, r, s, roof, e }` (e = metres to where it meets the ground), or null |
| `L.ceil`, `L.solid`, `L.push` | underside over a head; for the camera (1 solid, -1 free air in a tunnel, 0 nothing); parapets, piers and tunnel walls |
| `L.eachAt(x, z, pad, fn)` | every lifted road there once; blends the inside of bends |
| `L.under(x, z, pad)` | a bridge over this spot: no trees or lamps |

## Things to know

- `surfaceAt` eases the last 2.5 m of a deck or ramp into the street: no doorstep.
- A tunnel **without** a `layer` in the tile data is a passage through a building and stays dropped. Footpath, metro and garage tunnels are not built.
- Missions, shops, coins and people's habits stay on the ground on purpose.
- Where the data leaves a deck's end in a bad place (`anchor`, 2026-12-29): over a tunnel's open ramp it starts at the street beside the trench (`n.up`, St-Jacques); partway up a bank the bank under its last metres is filled up to it (`o.raise`, Turcot). Never on a street that runs through there.
- `L.floor` gives `ex, ez, ey`, where a deck or ramp ENDS; `surfaceAt` eases to the street there, not to the ground under your feet.
- A parked car only blocks you on its own level (`carAt(x, z, R, y)`), and nobody parks on a slope as steep as a trench's side.
- Check: `tools/live/bridge_shots.py PLACE OUTDIR` with `BRIDGE_EVAL` set to `tools/live/bridgetest.js` and `VIEWS=none` walks and drives every bridge there; `bad` must be 0.
