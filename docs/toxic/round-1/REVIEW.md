# City Fun Time, reviewed by xX_Kyle_Xx

## The stream
Okay chat, city game. I pick short dark hair and a red shirt. Loading. And I am a red-haired hedgehog in a black shirt. Cool, the character creator is decorative. Second one: first thing on screen is a form about a goose. I have not pressed W yet.

Fine. Street looks good. Annoyingly good. I run at a wall and I just climb it. Okay! Respect. Then I stand near a wall and my guy stops existing. I am a floating camera looking at bricks.

Hurricane. "YOU CAN'T DIE!" So I took my hands off the keyboard. DOUBLE BONK. TOO FAST. S RANK, SIGMA MAYHEM. Chat, I am not touching anything. The game is speedrunning itself. Level 6, $987, and then it was a dream, level 1, zero dollars. Bro.

Now a 507-word manual. Escape. Mouse look is dead. Click. Back. "Cousin Max has a mission, 2 m." I press E. It opens my couch. There is no Max. He is 38 metres away in a back alley behind a building. I had to read his coordinates to find him. His mission after the kaiju apocalypse? Collect five coins.

Then I skipped ahead and stole a car and it RIPS. 178 km/h, everything explodes, I was smiling, delete the clip. Then a giant goose showed up and I never once saw it, because the camera was inside a cardboard box. I stood still and healed to full. During the boss.

## The roast list

### K1. The first quest marker points at nobody. Max is 38 metres away, behind a building
- **Rage** 5
- **What I did**: finished the opening, followed the arrow and the purple ring to "Cousin Max has a mission, 2 m, Press E when you get there", pressed E. **What happened**: the ring is empty and E opened the Home sheet (`25a.png`, `25b.png`, `30a.png`). State check: marker at (-3.5, 12.5), Max at (33.3, 5.0), 37.6 m apart, in a courtyard behind the houses. He did not move in 15 s. I only found him by reading coordinates and climbing over the roof (`33c.png`, `34b.png`).
- **Seen**: always. 3 of 3: Plateau after the full opening, Plateau again with the opening skipped (same coordinates), Downtown with the opening skipped (32.4 m apart). The marker did flip to 37 m for a moment in the second run (`50a.png`), then back to 6 m.
- **What a good game does**: GTA puts the first contact in front of your face.
- **Fix it**: Place Max at the marker position (a free spot on the street side of home) when the player wakes up. Always compute the goal position from the actor's real position once the actor exists, never from the planned spot.

### K2. The opening plays itself. Literally. I let go
- **Rage** 5
- **What I did**: no input from 3:00 to 2:36 of the hurricane, then again for the last ~2:15. **What happened**: rank S "Sigma Mayhem", 2,054 x22, in the first 24 s with zero key presses (`12afk.png`). Hands off again: level 3 and $66 at 2:17, level 5 and $673 at 1:38, level 6 and $987 at 0:03 (`13afk2.png`, `14b.png`).
- **Seen**: always (one full opening, several long idle stretches)
- **What a good game does**: Hades and Devil May Cry only rank what YOU do.
- **Fix it**: Give style points, kill streaks, XP and money only for damage the player caused in the last few seconds. Kills by fire, lightning or other monsters give nothing. If there is no input for 5 s, let the rank fall.

### K3. The camera deletes my character
- **Rage** 5
- **What I did**: stood or walked next to walls, trees and big chunks. **What happened**: character fully invisible beside a wall for several seconds, including two jumps and six attacks I could not see (`06end.png`, `07jump.png`, `09att.png`, `19b.png`); a tree covers him (`09c.png`); the screen is one flat green or yellow texture (`21a.png`, `22a.png`, `14b.png`).
- **Seen**: always near walls
- **What a good game does**: Mario Odyssey and GTA pull in over the shoulder and fade whatever is in the way.
- **Fix it**: Keep a minimum camera distance that still shows the character. When the camera is closer than that, slide it sideways or up along the wall. Fade trees, props and loose chunks that sit between camera and player. Never place the camera inside a mesh.

### K4. Boss fight against a cardboard box
- **Rage** 4
- **What I did**: spawned a MEGA (Honkzilla) with the play-test panel at level 5, attacked, looked around, then stood still for about a minute. **What happened**: I never saw the boss in any of my pictures (`70a.png`, `70b.png`, `70c.png`, `70f.png`, `71a.png`, `71b.png`). I pressed attack 50 times at walls. Standing still, health went from 86 to a full 116 (`71d.png`). The "glowing heart popped out" tip showed, no heart in view.
- **Seen**: once (one boss, about 80 s)
- **What a good game does**: Shadow of the Colossus makes sure you SEE the big thing.
- **Fix it**: On a MEGA spawn, turn the camera to it for a second and give it an edge-of-screen marker and a boss health bar. Pull the camera back during the fight. Stop health regeneration while a MEGA is within range.

### K5. Mission bubbles lie: they show ahead when the target is behind me
- **Rage** 4
- **What I did**: turned around near the target and drove away from it. **What happened**: the floating letter sits in front of me while the gold arrow and the card arrow point backwards (`23b.png` against `24a.png`, `26a.png`, `32b.png`). In the car, K at 210 m floats ahead while the minimap shows it behind (`60c.png`).
- **Seen**: always when the target is behind the camera
- **What a good game does**: every GTA and Assassin's Creed clamps it to the correct edge.
- **Fix it**: When the target is behind the camera, flip the projected point and clamp the bubble to the bottom or side edge on the correct side.

### K6. Mash one button, take zero damage
- **Rage** 4
- **What I did**: champion pack at level 3, left click only, about 60 clicks, no block, no dodge. Then 41 s standing still. **What happened**: A rank "COMBO OF THE CENTURY", level up, $47, health never dropped below full (87, then 95) (`52c.png`, `53afk2.png`). The survivors stood far away and watched.
- **Seen**: most times (one pack; the MEGA did hit me for about 11 a time)
- **What a good game does**: Sekiro and Hades punish a player who only swings.
- **Fix it**: Let champions finish a wind-up through light hits (armour during the strike), have one or two attack at any time, and make the group walk back to an idle player instead of keeping its distance.

### K7. Three minutes of loot, then "it was a dream", then collect five coins
- **Rage** 4
- **What I did**: finished the opening. **What happened**: level 6 and $987 became level 1 and $0 (`14b.png`, `14d.png`), even my starting $20 went. The first real mission is "Collect 5 coins, 137 m", reward $20 (`36b.png`).
- **Seen**: once (the design is fixed)
- **What a good game does**: Metroid takes your powers and then shows you exactly how to get them back.
- **Fix it**: Let the player keep one thing from the dream (one weapon or a cosmetic picked by rank). Cut the hurricane to about 90 s. Make the first mission use a car or a fight, and move the coins into it.

### K8. A 507-word wall in my face
- **Rage** 4
- **What I did**: closed the last dialog after the dream. **What happened**: a help sheet with 507 words, 1,558 px tall in a 662 px window, W does nothing until it is closed (`16a.png`, `16b.png`). My extra E press also opened the Home sheet underneath, so I had to close two (`17a.png`).
- **Seen**: always (twice)
- **What a good game does**: Portal teaches one button at the moment you need it.
- **Fix it**: Do not open the help sheet by itself. Show five keys at most, keep the full list behind Esc. Ignore E for half a second after a dialog closes.

### K9. My character is not my character
- **Rage** 3
- **What I did**: "Me", hair Short in dark brown, red shirt. **What happened**: red and black spiky hair, black shirt, roller skates (`01start.png`, `17b.png`). The save does hold my choice (style 0, dark hair, red shirt); the game just does not draw it. A pedestrian with the same body and hair walked past me (`40.png`).
- **Seen**: always (3 of 3 new games)
- **What a good game does**: Saints Row. You get what you picked, and you see it while you pick it.
- **Fix it**: Apply the saved hair, colour and shirt to the player model, show a live preview on the start screen, and keep the player's model out of the crowd.

### K10. Word soup on top of the fight
- **Rage** 4
- **What I did**: fought in the hurricane. **What happened**: at 3:00 there are two stacked headlines, a tip, a toast, the weapon drawer, the red banner and a chat bubble at once, and the headlines overlap (`11storm.png`). Later RESISTS, CAN'T TOUCH THIS, SLAP and COMBO x3 print on top of each other (`12fight.png`), and full-screen white flashes hide the rest (`12f.png`).
- **Seen**: always in the opening
- **What a good game does**: Hades is chaos too, and you always see your guy.
- **Fix it**: One headline at a time in a queue, one tip at a time and none in the first 10 s of a fight. Keep shout words small and away from the middle. Cap the flash at a low opacity.

### K11. Close a menu, lose the mouse
- **Rage** 3
- **What I did**: closed a sheet with Escape, moved the mouse 900 px. **What happened**: the camera did not move at all (`19b.png` and `20a.png` are the same view), pointer lock was off and nothing on screen said "click". One click brought it back.
- **Seen**: once, checked with the pointer state. The browser itself releases the mouse on Escape, so part of this is not the game's fault.
- **What a good game does**: Krunker shows "click to play".
- **Fix it**: When no menu is open and the mouse is free, show a small "Click to look around" label. Take the mouse again by itself when a sheet is closed with its X or a key other than Escape.

### K12. E opens the couch
- **Rage** 3
- **What I did**: pressed E beside my home while heading for the mission. **What happened**: the Home sheet three times in the first minutes, from the middle of the road (`17a.png`, `18b.png`, `25b.png`).
- **Seen**: most times
- **What a good game does**: Zelda picks what you are looking at.
- **Fix it**: Shrink the Home area to the door, and let mission people win over Home when both are near.

### K13. A goose form before I can press W
- **Rage** 3
- **What I did**: loaded in. **What happened**: the first playable frame is a dialog, "Dream Form 1-B" (`03b.png`), then a card says "Free roam, open your phone for quests" while a one-minute hurricane countdown runs (`04a.png`).
- **Seen**: once (in the next two new games I pressed 1 blind and never looked for it)
- **What a good game does**: Breath of the Wild gives you the stick, then the view.
- **Fix it**: Give control first and show the form after about 10 s, or as a joke on a wall. Replace the "Free roam" card with "Something is coming: 0:55".

### K14. The dream left its trash on my street
- **Rage** 2
- **What I did**: walked around after waking up. **What happened**: painted walls and a chunk of building with windows still stand in the road and block the camera (`21a.png`, `26a.png`, `28a.png`). The C rank from the dream was still counting and paid $10 (`17b.png`).
- **Seen**: once
- **What a good game does**: "It was a dream" means the street is clean.
- **Fix it**: On waking up, clear all loose chunks and transformed walls and reset the mayhem score.

### K15. Tips that are wrong
- **Rage** 1
- **What I did**: read two tips, against my religion. **What happened**: "lightning (2)", but 2 is distance weapons and elements are 1. And "Snap the a snail (no relation)" (`53c.png`).
- **Seen**: always
- **What a good game does**: proofreads.
- **Fix it**: Change the tip to key 1, and drop "the" when the creature's name starts with "a".

## Fine, that was good
- **Cars.** 178 km/h, boost arrows, parked cars bursting into parts, no loading, no licence. Best thing here (`60drive.png`, `60turn.png`). Do not make it realistic.
- **Climbing.** Run at any wall and go up to the roof, jump off, no fall damage (`09climb.png`, `10a.png`).
- **The street.** Light, trees, wet road, colour coming back into a grey city (`08a.png`, `24a.png`).
- **Punch feedback when you can see it**: flash, stars, ring, enemy tips over (`52spam.png`).
- **Building** took me two clicks to understand, and pieces stack where I point (`62b.png`).
- **Frame rate**: 57 to 60 fps after loading, even in the hurricane. No errors in the log.

## Where I quit
At the empty purple ring: "Cousin Max, 2 m", E opens a couch, no Max (`25b.png`). About five minutes in. A normal player never gets to the cars, which are the good part.

## Score: 5 / 10
Forgettable today, because the good half is locked behind a cousin who is not there. Put Max on his marker and fix the camera and it is a 6. Make the opening need a player and it is a 7.
