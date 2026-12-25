# City Fun Time, rematch 3, by xX_Kyle_Xx

About 125 play commands, two sessions. Session 1: normal play from a cold start (opening plus the first missions). Session 2: **debug panel** (deaths, spawned champions, night, money, MEGA boss). Every item says which one it came from.

## 1. The stream

Oh good, round three. "We fixed it, Kyle." Sure you did.

Creator. Wait, that's my face. Beard AND glasses. Hm. Lucky.

Piñatas! Punch punch pun- GOOSE FORM. Every time. I am mid-swing, goose. Hurricane, ninety seconds, not three minutes. Then I pick a present and I KEEP it? Who wrote this and where were they last year.

First mission: coin, piñata, thief, bounce off a car, launch out of a manhole onto a roof. That's a mission. I had fun. Delete the clip.

Run at a wall. Let go. I... fall down. One second. I had a whole bit ready about the glue.

Then: find three books. Book one, book two, book three is... nowhere. No arrow. No pin. No distance. I'm a detective in a library with no library. Meanwhile my energy bar hits zero and stays there like it pays rent. I drink a coffee. "You feel fine already." I am at ZERO, coffee.

Fine, crime. I borrow a car and hold W. KABOOM. S rank. $870 for leaning on one key. Max pays me twenty bucks for actual work. Bye, Max.

Then a wall at 111 km/h. Silence. "NICE DRIFT!" Buddy, I am parked in a building.

Pizza, two minutes! Three minutes later: still hot, apparently. And the customer moved house.

Night. The windows are having a rave without me. Trampoline though. The trampoline is perfect. I hate that.

## 2. The roast list

### M1. The library lost the book, and then lost the mission
- **Rage** 5
- **What I did** (normal play): took "Card Carrying" (find 3 books) and followed the arrow to books one and two. **What happened**: after book two the arrow, the distance and the pin all vanished, and the map showed nothing either (`i09.png`, `j01.png`, `j16.png`). I walked and waited; more than 90 seconds later it was still empty. The game state said the same: goal `null`.
- **Seen**: once, one attempt at this mission
- **What a good game does**: Spider-Man never leaves an active mission without a marker or a search circle.
- **Fix it**: When a step has a target that cannot be placed, pick the nearest valid open spot and place it there. Add a check: if an active step has had no target for 3 seconds, place it again and show the pin.

### M2. Energy zero, forever, and the coffee gaslights me
- **Rage** 4
- **What I did** (normal play): sprinted and climbed until the energy bar was empty, about 7 minutes in. Stood still for 20 s, then looked again about 80 s later. Pressed Q for the drink. **What happened**: energy 0.0 each time (`i05.png`, `i07.png`, `j04.png`). The drink said "You feel fine already." (`i06.png`). Only a level-up filled it.
- **Seen**: always after it emptied, in one session
- **What a good game does**: Breath of the Wild refills your stamina in a few seconds when you stop.
- **Fix it**: Refill energy after 1 second without sprinting or climbing, empty to full in about 8 seconds. Let the drink work whenever health or energy is not full.

### M3. The arrow thinks I am a ghost
- **Rage** 4
- **What I did**: followed the arrow in the race "Stretch Your Legs" (normal play, 1:17 limit) and on a pizza trip (debug session). **What happened**: it points in a straight line through houses. In the race I had to climb over roofs between checkpoints (`h04.png` to `h07.png`). The big map has no route line either (`u08.png`).
- **Seen**: always
- **What a good game does**: GTA draws the road on the minimap.
- **Fix it**: Find a path along the streets and draw it on the minimap and the big map. In a car, point the arrow at the next corner instead of the target. Place race checkpoints so each one is visible from the one before.

### M4. Holding W is the best job in the city
- **Rage** 4
- **What I did** (debug session, ordinary driving): held W in a borrowed car and hit things. **What happened**: $3,342 to $4,215 and level 4 to 6 in about 70 to 90 seconds, with rank S. The missions I did pay $10 to $20 and 15 to 41 XP.
- **Seen**: every time I drove
- **What a good game does**: in Burnout the wrecking IS the event. In GTA missions pay more than bumping cars.
- **Fix it**: Pay missions at least 5 times more ($100 and 100 XP to start, growing with level). Make smash money drop for repeated smashes of the same kind within a minute.

### M5. The two-minute pizza, now in its fourth hour
- **Rage** 4
- **What I did** (debug session, ordinary job): took "Deliver a hot pizza in 2 minutes". **What happened**: no countdown on the screen, and it had not failed after 185 s, 08:24 to 11:29 on the game clock (`u10.png`, `u11.png`). The target also jumped from 1.5 km to 313 m between two looks. It was still running at 11:53 (`v06.png`).
- **Seen**: once, one delivery that I never finished
- **What a good game does**: Crazy Taxi puts a giant clock in your face, and that clock is the fun.
- **Fix it**: Show the countdown in the goal card. Fix the address when the job starts. At zero, pay half for a cold pizza and end the job.

### M6. Haunted disco windows
- **Rage** 3
- **What I did** (debug panel, set to night): stood in a street and filmed it. **What happened**: windows and doors switch between hard green, red, purple, blue and yellow about every 0.4 s (`r05.png`, `s01.png`). It pulls the eye away from the fight and it is tiring to look at.
- **Seen**: always at night near those houses
- **What a good game does**: Spider-Man has a night city full of light, and the light holds still.
- **Fix it**: Give each window one warm colour for the night. If a few must change, fade over 3 seconds or more, and never all together. Follow the reduced-motion setting.

### M7. The arrow sits on the enemy's face
- **Rage** 3
- **What I did** (both sessions): fought with a goal active. **What happened**: the big 3D goal arrow floats in the middle of the screen, over names, health bars and the thing I am punching (`m06.png`, `n05.png`, `o05.png`, `r07.png`). In build mode the goal pin sits on top of the build cards (`v01.png`, `v06.png`).
- **Seen**: always
- **What a good game does**: Hades clears the screen the second a fight starts.
- **Fix it**: Hide the 3D arrow and the goal pin while enemies are fighting me and while the build menu is open. Bring them back 2 seconds after.

### M8. The camera still loses to anything big
- **Rage** 3
- **What I did** (mostly debug spawns): fought large enemies and broke house walls. **What happened**: a cyclops hides me completely (`n02.png`) and a gargoyle fills the bottom of the screen (`p01.png`). The giant set boxes that pop out of broken walls fill the street (`m08.png`, `s01.png`, `u03.png`).
- **Seen**: most times with big enemies or broken walls near me
- **What a good game does**: God of War pulls the camera back when the enemy is big.
- **Fix it**: Give large enemies and set boxes the same fade that trees and cars already have. Move the camera back about 40% when an enemy over 3 m tall is within 6 m.

### M9. 111 to zero, "NICE DRIFT!"
- **Rage** 3
- **What I did** (debug session, borrowed car): drove straight into a solid wall. **What happened**: 111, 17, 0 km/h in about 0.3 s, no crash effect, no damage, and "NICE DRIFT!" on the screen (`t03.png`). Walls that can break do react (`t05.png`).
- **Seen**: once clearly
- **What a good game does**: Burnout built a whole series on this exact moment.
- **Fix it**: Above 50 km/h into a solid wall: a short freeze, camera shake, sparks, a dent, a bounce back. Cancel the drift text when speed drops by more than half within half a second.

### M10. The goal card changes its mind while I drive
- **Rage** 3
- **What I did** (debug session): drove across town. **What happened**: the followed goal went from Cousin Max to Coach Kim to Mo the Busker in about 3 seconds, and I pressed nothing (`t02.png`).
- **Seen**: once
- **What a good game does**: The Witcher 3 tracks the quest I picked until I pick another.
- **Fix it**: Keep the followed goal until the player changes it or finishes it. If nothing is chosen, change to the nearest one at most every 30 seconds.

### M11. Two men, one face
- **Rage** 2
- **What I did** (debug session): opened Quests. **What happened**: Mo the Busker has the same portrait as Cousin Max (`u01.png`).
- **Seen**: always
- **What a good game does**: Hades: you know everyone from one tiny portrait.
- **Fix it**: Render Mo's portrait from Mo's own model, the way Kim and Okafor are done. Check that no two characters share a picture.

### M12. The goose still has no manners
- **Rage** 2
- **What I did** (normal play): punched piñatas in the opening. **What happened**: the goose form opened about 13 s in, in the middle of my punches (`a15.png`). It also took 15 or more clicks from about 2 m before one hit counted, because the piñatas hang above my head (`a12.png`, `a13.png`).
- **Seen**: once this time; the goose did the same last time
- **What a good game does**: Portal talks while I play and never takes my hands off the controls.
- **Fix it**: Open the goose form only after the third piñata, or after 2 seconds without a click. Hang piñatas at chest height and pull the punch to one within 2.5 m.

### Rematch verdicts

| Item | Verdict | Proof |
|---|---|---|
| L1 glue walls | **fixed** | Two tries: on the ground about 1.0 s after I let go (`l01.png` to `l04.png`). One short hang in the hurricane (`b10.png`, `b11.png`). |
| L2 giant bubbles | **fixed** | Labels stay near 220 px (`b13.png`, `o05.png`, `q02.png`). |
| L3 blackout | **fixed** | Debug deaths. First: nothing lost, woke at 36 of 71 health (`m08.png`). Second: $41 to $37, XP kept (`o04.png`). |
| L4 boss bar and rank | **fixed** | Bar on top, both readable (`b14.png`, `v03.png`). |
| L5 rewards | **fixed** | The offer matched the payment, 4 of 4 (`d22.png`, `e02.png`). |
| L6 shop windows | **fixed** | Clothes, flowers, furniture, food (`d20.png`, `h08.png`, `v01.png`). |
| L7 giant loot | **better** | Fight loot is small. The thief's coin and the lost-wallet coin are still about body size (`d17.png`, `o05.png`). |
| L8 phone and map | **fixed** | 6 apps at the start, more unlock (`d01.png`). Map has filters and a legend (`d02.png`). |
| L9 distances | **fixed** | One number per pin (`c08.png`, `d10.png`). |
| L10 portraits | **better** | Max, Kim and Okafor match (`c05.png`, `g12.png`, `i02.png`). Mo wears Max's face, see M11. |
| L11 talents | **fixed** | Every branch starts with new moves. Cash Splash works (`g03.png`, `g10.png`). |
| L12 goal card | **fixed** | Own counter and live step text (`d09.png`, `e04.png`). |
| K3 camera | **better** | Trees, cars and awnings fade (`d13.png`, `e08.png`). Big things do not, see M8. |
| K6 mash one button | **better** | 47 clicks, no dodge: health 71 to 40, rank C (`m07.png`). |
| K7 long opening | **fixed** | Hurricane 1:30, a gift you keep, five varied steps. |
| K9 creator | **fixed** | Glasses, beard, hair and shirt all right, with a live preview (`a06.png`, `d22.png`). |
| K10 word soup | **better** | One message at a time. Toasts still pile up at a level-up (`f13.png`). |
| K12 E opens the couch | **fixed** | 8 presses of E: stopped at the choice, no shop (`c07.png`, `d06.png`). |
| K13 goose form | **still trash** | About 13 s in, mid-punch again (`a15.png`). |
| K14 dream trash | **fixed** | No STOMP text in the wake-up talk (`c05.png`). |

**Not tested properly:** the Base & décor tab (I never got it open), and the MEGA boss to the end (I saw its bar, its stomp and its open weak spot: `v03.png`, `v05.png`). The You-cannon did nothing when I pressed E (`q09.png`, `q12.png`), but it may want another key, so it is not on the list.

## 3. Fine, that was good

- **The first real mission.** Coin, piñata, thief, car bounce, manhole launch. Five different verbs. Do not touch it.
- **Letting go of walls.** It does what my hands expect now.
- **Trampoline and web grapple.** Best toys here (`r02.png`, `j17.png`).
- **Smashing with a car.** Loud, quick, S rank in about 4 seconds. Fix the pay, not the feel.
- **The dodge and the block.** Block, dodge, punish works and scores better than mashing (`s02.png`, `s04.png`).
- **Walls that break and show a film set.** Really funny. Shrink the boxes, keep the joke.
- **The wardrobe and the creator** (`g05.png`).
- **60 fps**, with a hitch only now and then, and no errors in the log.

## 4. Where I quit

In "Card Carrying", after book two (`i09.png`). No arrow, no pin, no distance, empty energy bar. A normal player closes the tab there. I stayed because I had a list. Up to that point I had not wanted to quit once, and that annoys me.

## 5. Score: 7 out of 10

First 90 seconds 7, movement 7, combat 7, goals 5, toys 8, looks 7, performance 8, screen clutter 5.

I'd play it again. Ugh. **One more point:** missions that always have a target, a route along the streets and pay worth more than holding W.

## Score: 7 / 10

First 90 seconds 7, movement 7, combat 7, goals 5, toys 8, looks 7, performance 8, screen clutter 5.

Where I quit: "Card Carrying" in normal play, after book two of three: arrow, distance and pin all vanished and never came back, with the energy bar stuck at zero (i09.png).

## The roast list

### M1. The library lost the book, and then lost the mission
- **Rage** 5, goals, seen once
- **What I did**: normal play, "Card Carrying" (find 3 books), followed the arrow to books one and two. **What happened**: after book two no arrow, distance, pin or map mark. Still empty more than 90 s later; the game's goal was null (i09.png, j01.png, j16.png).
- **Fix it**: if a step's target cannot be placed, use the nearest valid open spot. If an active step has had no target for 3 s, place it again and show the pin.

### M2. Energy zero, forever, and the coffee gaslights me
- **Rage** 4, movement, seen always
- **What I did**: normal play, sprinted and climbed until energy was empty (about minute 7), stood still 20 s, checked again 80 s later, pressed Q for the drink. **What happened**: energy 0.0 at every check. The drink said "You feel fine already." Only a level-up refilled it (i05.png, i06.png, i07.png, j04.png).
- **Fix it**: refill energy after 1 s without sprinting or climbing, empty to full in about 8 s. Let the drink work whenever health or energy is not full.

### M3. The arrow thinks I am a ghost
- **Rage** 4, goals, seen always
- **What I did**: followed the arrow in the race "Stretch Your Legs" (normal play) and on a pizza trip (debug), then opened the map. **What happened**: the arrow points in a straight line through houses. I climbed over roofs between race checkpoints. No route line on the map (h04.png to h07.png, u08.png).
- **Fix it**: find a path along the streets and draw it on the minimap and big map. In a car, point at the next corner. Make each race checkpoint visible from the one before.

### M4. Holding W is the best job in the city
- **Rage** 4, goals, seen always
- **What I did**: debug session, ordinary driving: held W in a borrowed car and hit things. **What happened**: $3,342 to $4,215 and level 4 to 6 in 70 to 90 s. Missions paid $10 to $20 and 15 to 41 XP.
- **Fix it**: pay missions at least 5 times more ($100 and 100 XP to start, growing with level). Make smash money drop for repeated smashes of the same kind within a minute.

### M5. The two-minute pizza, now in its fourth hour
- **Rage** 4, goals, seen once
- **What I did**: debug session, took the ordinary job "Deliver a hot pizza in 2 minutes". **What happened**: no countdown on screen and no fail after 185 s. The target jumped from 1.5 km to 313 m between two looks. One delivery, never finished (u10.png, u11.png, v06.png).
- **Fix it**: show the countdown in the goal card. Fix the address when the job starts. At zero, pay half for a cold pizza and end the job.

### M6. Haunted disco windows
- **Rage** 3, looks, seen always
- **What I did**: night, stood in a street and filmed. **What happened**: windows and doors switch between hard green, red, purple, blue and yellow about every 0.4 s (r05.png, s01.png).
- **Fix it**: one warm colour per window for the night. If a few must change, fade over 3 s or more and never all together. Follow the reduced-motion setting.

### M7. The arrow sits on the enemy's face
- **Rage** 3, screen clutter, seen always
- **What I did**: fought with a goal active; opened the build menu with a goal active. **What happened**: the big 3D goal arrow floats over enemy names and health bars in the middle of the screen. The goal pin covers the build cards (m06.png, n05.png, o05.png, r07.png, v01.png, v06.png).
- **Fix it**: hide the 3D arrow and goal pin while enemies are fighting me and while the build menu is open. Bring them back 2 s after.

### M8. The camera still loses to anything big
- **Rage** 3, camera, seen most times
- **What I did**: mostly debug spawns: fought large enemies and broke house walls. **What happened**: a cyclops hides me completely, a gargoyle fills the bottom of the screen, and the set boxes from broken walls fill the street (n02.png, p01.png, m08.png, s01.png, u03.png).
- **Fix it**: give large enemies and set boxes the fade trees and cars already have. Move the camera back about 40% when an enemy over 3 m tall is within 6 m.

### M9. 111 to zero, "NICE DRIFT!"
- **Rage** 3, driving, seen once
- **What I did**: debug session, drove a borrowed car straight into a solid wall. **What happened**: 111, 17, 0 km/h in about 0.3 s, no crash effect, no damage, and "NICE DRIFT!" on screen (t03.png). Breakable walls do react (t05.png).
- **Fix it**: above 50 km/h into a solid wall: short freeze, camera shake, sparks, a dent, a bounce back. Cancel the drift text when speed drops by more than half within half a second.

### M10. The goal card changes its mind while I drive
- **Rage** 3, goals, seen once
- **What I did**: debug session, drove across town without touching the goal list. **What happened**: the followed goal went Cousin Max, Coach Kim, Mo the Busker in about 3 s (t02.png).
- **Fix it**: keep the followed goal until the player changes or finishes it. If nothing is chosen, change to the nearest at most every 30 s.

### M11. Two men, one face
- **Rage** 2, looks, seen always
- **What I did**: debug session, opened Quests on the phone. **What happened**: Mo the Busker has the same portrait as Cousin Max (u01.png).
- **Fix it**: render Mo's portrait from Mo's own model. Check that no two characters share a picture.

### M12. The goose still has no manners
- **Rage** 2, first 90 seconds, seen once
- **What I did**: normal play, punched the piñatas in the opening. **What happened**: the goose form opened about 13 s in, in the middle of my punches, same as last time. It took 15 or more clicks from about 2 m before one hit counted, because the piñatas hang above my head (a12.png, a13.png, a15.png).
- **Fix it**: open the goose form only after the third piñata or after 2 s without a click. Hang piñatas at chest height and pull the punch to one within 2.5 m.

## Fine, that was good (nobody may ruin this)

- The first real mission: coin, piñata, thief, car bounce, manhole launch
- Letting go of a wall
- Trampoline and web grapple
- Smashing with a car: loud, quick, S rank in 4 s. Fix the pay, not the feel
- Dodge and block score better than mashing
- Walls that break and show a film set. Shrink the boxes, keep the joke
- The creator with live preview, and the wardrobe
- The gift you choose after the hurricane
- 60 fps

## Rematch verdicts

Fixed: L1 L2 L3 L4 L5 L6 L8 L9 L11 L12 K7 K9 K12 K14. Still trash: K13 (goose form 13 s in, mid-punch again, a15.png). Better:

- L7: fight loot is small; the thief's coin and the lost wallet are still about body size (d17.png, o05.png)
- L10: Max, Kim and Okafor match; Mo wears Max's face (u01.png)
- K3: trees, cars and awnings fade; big enemies and set boxes do not (n02.png)
- K6: 47 clicks, no dodge: health 71 to 40, rank C (m07.png)
- K10: one message at a time; toasts still pile up at a level-up (f13.png)
