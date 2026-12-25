# Round 1 triage (2026-12-25, played on 95be096, score 5/10)

Kyle complains, Claude decides. The owner's rules outrank Kyle.

| Roast | Decision | Why / what instead | Package |
|---|---|---|---|
| K1 quest marker points at nobody | **do** | Confirmed in code: `actorSpots()` rebuilds the planned position every second, the person stands where `W.standSpot` put them; `currentGoal`, the minimap and the letters read the plan. Affects every giver. Also: prefer the free kerb nearest to their place | 1 |
| K2 the opening plays itself | **do** | Rank, streaks, coins and XP only for what the player does. "You can't die" stays (owner's rule) | 3 |
| K3 camera deletes the character | **do** | Confirmed: `updateCamera` goes down to 0.8 m and hides the body under 1.1 m; only buildings and hills are checked | 2 |
| K4 invisible boss | **do differently** | Show it, point at it, step the camera back. Resting beside a MEGA must not heal you to full, but the game stays easy: slower healing, not none | 2 |
| K5 bubble ahead, target behind | **do** | | 1 |
| K6 mash and never get hit | **do differently** | Champions finish a wind-up through light hits, survivors come back to you. Attack limit, dodge windows and "chasers are slower than you" stay. Ordinary figments stay easy | 4 |
| K7 dream loot gone | **no / ask** | Nothing from the dream is kept and it lasts three minutes: both are the owner's rules. A souvenir from the dream is a question for the owner | - |
| K7 first mission is a long walk to 5 coins | **do differently** | Same mission and voices, but the coins start close and form a trail | 1 |
| K8 507-word manual | **do** | Five keys, the rest behind H | 3 |
| K9 my character isn't mine | **do differently** | Wild hair shapes are wanted by the owner; the chosen colour, shirt and look must still show | 4 |
| K10 word soup | **do** | | 5 |
| K11 lost mouse after Escape | **do** | | 5 |
| K12 E opens the couch | **do** | People win over Home; Home is the door | 1 |
| K13 goose form before W | **do differently** | The form stays (owner's story), it comes after a few seconds of walking; the card says what is coming | 3 |
| K14 dream leftovers | **do** | | 3 |
| K15 wrong tips | **do** | | 5 |

Not to be touched (Kyle liked it): cars, climbing and roof jumps, the look of the street, hit feedback, building, frame rate.

## Changed afterwards (2026-12-25, the owner)

"Keep improving the toxic-round branch with all his comments": this branch is an experiment to compare with master
(95be096), so everything Kyle asks for is built here, also where it goes against an older rule. From round 1 that adds, in round 2:

- K7: keep one thing from the dream (a weapon or cosmetic, by rank) and a hurricane of about 90 seconds instead of three minutes.
