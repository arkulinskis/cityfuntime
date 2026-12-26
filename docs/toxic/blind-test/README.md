# Blind test: old game against new game (2026-12-25)

Two fresh Kyles played both builds without knowing which was newer. A = old (95be096, master). B = new (toxic-round, 0eabb82).
Tester 1 played A first, tester 2 played B first. Full notes: `tester-1.md`, `tester-2.md`.

| Out of 10 | Tester 1 old | Tester 1 new | Tester 2 old | Tester 2 new |
|---|---|---|---|---|
| Overall | 4.5 | 7 | 4 | 7 |
| First 90 seconds | 4 | 7 | 3 | 7 |
| Movement | 7 | 7 | 6 | 7 |
| Combat | 3 | 7 | 4 | 6 |
| Goals | 3 | 7 | 2 | 7 |
| Toys | 7 | 8 | 6 | 8 |
| Looks | 7 | 8 | 6 | 7 |
| Performance | 9 | 9 | 8 | 8 |
| Clear screen | 2 | 6 | 3 | 6 |

Both would keep playing the new build. Tester 2 stopped the old build in mission 1 and never saw its later missions.

Frame rate, five 60-second runs each, other programs busy on the PC, a random route per run:
old 175.6, 81.8, 84.5, 132.4, 147.9 (average 124); new 82.8, 120.6, 126.1, 89.9, 133 (average 111). Too noisy to call.

Problems found, and what was done about them (2026-12-26):
- The camera went inside the MEGA: it now turns to thin mist round the lens (`W.megaBody`, shader `SEE_WHOLE.mega`); the one you face stays solid.
- Long fight with fists: on the open heart a bare hand counts as a basic weapon, `megaHits` 36 to 30.
- Figments ignored a player standing still beside them near home: after 2.5 s within 9 m they attack (`beside`, `besideSecs`).
- Parked cars faded to almost nothing: 28% stays, 15% right in front of you.
- The next-mission arrow: a new nearest person after each mission, marker or race; never a change while you move (`still`, `stale`).
- Scenes and calls wait up to 8 s for a web pull, climb or fall to end (`D.TUNE.cine.air`).
- Broken houses: two broken sides in three still wear the house wall (`D.TUNE.wreck.wallShare`).
- Star mode lit you like a lamp: half the light.
