# City Fun Time, rematch four, by xX_Kyle_Xx

## 1. The stream

Fine. Fourth time. Three pinatas in 12 seconds, two or three clicks each, and the goose form finally waits until I'm done punching. You listened? Disgusting.

Hurricane. Meatballs. Giant smoothie. Rank SSS. Then I wake up on Max's couch, except there's no couch, no Max, and I'M INVISIBLE. My shadow is having a chat in the street. Cinema.

"You grab a coffee. The barista smiles." WHERE. WHO. It's me and a red box.

Then Mo wants ten coins. One at a time. The next one is 351 metres away. Buddy, I have a job. I don't, but I could.

Stole a car, seven coins in four seconds, TOO EASY. Yeah, now it is.

OK, the traffic cone boss? The cone charges down lanes, slams rings, hits like a truck, and I have to dodge AND block. That's a boss fight. I hate how much I liked that.

My prize is a metro station. The sign is on a house. The entrance is an empty bit of pavement across the road. The next station works from the ROOF, beside a paddling pool. I paid three bucks to ride to the station I was already in.

Then the weather murdered me. I stood still and the sky took $145.

So I climbed a building, planted a skull flag and bought a duck the size of a bus. "It is a duck. It is giant."

...I'm not refunding the duck.

## 2. The roast list

**How I got there.** Session 1 was a normal game: full opening and the first seven missions, no cheats. Session 2 used the debug panel. Reached ONLY through it: the first metro station (teleport), the MEGA, the storm and night, the spawned groups of enemies, the first parked car, the jetpack, the jump to Coach Kim, and skipping days to find a pizza job. The second metro station, the odd jobs, the race and the building I walked to and played with real keys.

### N1. Cutscenes shot by a drunk pigeon
- **Rage** 4
- **What I did**: played the first seven missions in order without skipping, plus two more talks in session 2. **What happened**: at the wake-up my character is invisible for the whole couch talk, in an empty street with no couch and no Max (`c02.png` to `c09.png`). "You grab a coffee. The barista smiles." shows no barista and no coffee (`e13.png`). One scene froze me mid-roll at the bottom edge (`e08.png`). One is a headless torso and it cut off my first web pull (`g13.png`, `g14.png`). Nonna Rosa talks from behind my back (`j01.png`). Okafor's call films a car window (`l01.png`). Max and Kim give their speech while my character looks away from them (`v5.png`, `q20.png`).
- **Seen**: most times (the invisible character: once)
- **What a good game does**: Yakuza puts two people face to face and frames both. That is the whole trick.
- **Fix it**: Before a scene starts: wait until the player stands on the ground and no move is running, turn both people to face each other, make both visible. Test the camera line to the speaker's face; if something blocks it, try the other shoulder, then a plain front shot. If the text names a person or thing that is not in the scene, use text on a dark card.

### N2. Ten coins, one at a time, 351 metres apart
- **Rage** 4
- **What I did**: Busker's Hat and Card Carrying, on foot, no debug. **What happened**: only one coin is shown at a time. The first was 185 m by route, then about 65, 180 and 351 m. I had 3 of 10 after about 165 s, part of that my own bad climbing (`i01.png`, `i05.png`, `i06.png`). In a car the last 7 counted in about 4 s (`k06.png`, `k07.png`). Card Carrying is the same with three books: 292, 311 and 421 m, 112 s in total (`k02.png`, `k03.png`, `k12.png`).
- **Seen**: once each, two missions in a row with the same shape
- **What a good game does**: Mario Odyssey puts the coins on a fun line, so the walk is the level.
- **Fix it**: Show all coins at once and put them in one trail within 150 m, over a car, a ledge and a roof. For the books, never place the next one more than 150 m from the last.

### N3. The metro entrance is a rumour
- **Rage** 4
- **What I did**: beat the guardian of Laurier, walked to the big Laurier sign and pressed E. **What happened**: nothing there but windows. "Ride the metro" is on an empty strip of pavement across the street, about 14 m away (`r11.png`, `r17.png`, `r23.png`). At the second station the sign stands through a roof with a paddling pool. The prompt "a guardian blocks the stairs" works on that roof and I lost 10 health to something I could not see (`r25.png`, `r26.png`, `r27.png`). On the ground I tried five spots and the prompt came up at one, a blank bit of wall (`r38.png`, `r40.png`). After the first station the ride list is empty (`r24.png`). After the second it offers the station I am standing in. I paid $3 and it moved me about 13 m (`r41.png`, `r42.png`).
- **Seen**: both stations (first reached by debug teleport)
- **What a good game does**: Spider-Man's subway has stairs. You see stairs, you know.
- **Fix it**: Put one model with stairs and a sign at the exact E spot, moved to the nearest free pavement if it falls inside a building. Only show the prompt at ground level. Leave the current station out of the list. When the first station is freed, open the nearest second one for free so the first ride works.

### N4. Killed by weather, robbed by weather
- **Rage** 3
- **What I did**: storm switched on by debug, then stood still and looked around. **What happened**: lightning aims at me, about 30 health a hit. 139 health was gone in about 34 s and I woke up at home $145 poorer (`n21.png`, `n22.png`, `n23.png`, `n25.png`, `v1.png`). There is a warning ring for about 1.2 s, but it is yellow, like the yellow ring that already sits around me all the time.
- **Seen**: about six strikes, one knockout, one storm
- **What a good game does**: Breath of the Wild makes sparks on your metal first. You know why you got hit and how to stop it.
- **Fix it**: At most one strike on the player every 20 s, 10 to 15 health each, and never below 20 health. Make the warning ring white-blue with sparks. No strikes under an awning.

### N5. The pizza guy earns more than the hero
- **Rage** 3
- **What I did**: compared story missions with odd jobs at the same level. **What happened**: level 7: story mission $160 and 162 XP, Hill climb $255 for about 35 s of skating. Level 8: Stretch Your Legs $180, pizza $310 in about 28 s, a flyer drop $250 (`i1.png`, `q21.png`, `bn1.png`, `bn2.png`).
- **Seen**: always, on four game days
- **What a good game does**: GTA pays you for the heist, not for the taxi.
- **Fix it**: Set odd jobs to about 60% of a story mission at the same level. Use the same level formula for both.

### N6. Neon pink wall damage eats the whole screen
- **Rage** 3
- **What I did**: hit walls by hand and by car, fought next to walls. **What happened**: every crack is a hot magenta splat with cream veins, the colour of a missing texture. On the roof it covered me completely (`bi2.png`). One moment later I was inside a set box and saw only painted sky and red warnings for enemies I couldn't see (`bi3.png`). A parked van blocks the MEGA fight the same way (`on0.png`, `on4.png`).
- **Seen**: always near a wall (`x5.png`, `y1.png`, `z5.png`, `v7.png`)
- **What a good game does**: Red Faction cracks look like the wall they are in.
- **Fix it**: Dark cracks in the wall's own colour, with a thin pink glow for 0.3 s only. Cap a splat at 2 m. Fade any crack, box or van between camera and player fully, not a small hole.

### N7. "Click to look around" also means "smash the bakery"
- **Rage** 3
- **What I did**: closed the phone or a menu, then clicked as the screen tells me to (`i2.png`). **What happened**: that click is also a punch. It cracked the wall in front of me (`y1.png`, `v7.png`).
- **Seen**: most times, whenever a wall is close
- **What a good game does**: every PC game since Quake swallows the click that grabs the mouse.
- **Fix it**: When the mouse is not captured, use that click only to capture it and ignore attack until the button is released.

### N8. The MEGA knows one move
- **Rage** 3
- **What I did**: fought The Wobble Mountain to the end with bare hands (spawned by debug, level 6 against my level 3). **What happened**: five times the same loop: it stomps, I jump, about 18 to 24 clicks on the heart, then 7 to 8 s of "TOO TOUGH!" hits for 1 damage. Dead in about 39 s of fighting. I lost 14 health in total (`om4.png`, `om8.png`, `om12.png`, `om16.png`, `onz.png`). The traffic cone guarding a metro has more moves.
- **Seen**: once, five identical rounds
- **What a good game does**: Hades changes the fight at half health.
- **Fix it**: Add two moves: a charge down a marked lane and a ring wave. Below half health chain two of them. In the closed phase let the player open the heart early with a perfect block or a car.

### N9. My weapon is a cardboard box
- **Rage** 2
- **What I did**: picked the smashing guitar, won an epic baguette, got an umbrella. **What happened**: the guitar is a red box on a stick (`c10.png`, `d14.png`). The baguette is a yellow plank with steps on it (`r42.png`, `v6.png`). The umbrella is a grey lump that hides my legs (`h7.png`, `r22.png`). The icons look great, the things don't. They are in the middle of the screen all game.
- **Seen**: always
- **What a good game does**: in Dead Rising you know what you are holding from across the mall.
- **Fix it**: Give the first ten hand items a real rounded shape and a texture. Start with guitar, baguette, umbrella. Fold the umbrella while it is on the arm.

### N10. The distance is guessing
- **Rage** 2
- **What I did**: got into a car on the way to book 3. **What happened**: the card said 421 m on foot, 269 m on getting in, then 207, 179, 354 and 347 m within about 16 s, while I drove towards it (`k03.png`, `k04.png`, `k08.png`, `k09.png`, `k10.png`).
- **Seen**: once, over one full drive
- **What a good game does**: GTA's route changes when you miss a turn, not when you sit down.
- **Fix it**: Use the same start point and road rules on foot and in a car. Only switch to a new route if it is at least 10% shorter or the player is more than 30 m off the old one.

### N11. Everything is new, everyone loves me, nobody shuts up
- **Rage** 2
- **What I did**: just played. **What happened**: the phone went from 8 apps to 17 by minute 11, with 11 badges (`f02.png`, `j02.png`, `k08.png`), and each new app moves the others (`p10.png`, `i0.png`). The same five-line "Three sections" tip came back at least three times (`b17.png`, `tk2.png`, `p05.png`). My phone counted 19 compliments after about 7 minutes (`h3.png`), and each one is shown twice: in a bubble and in a bar on top (`bb4.png`). One text says "Achievements, achievements, and the titles they give you" (`g04.png`).
- **Seen**: always
- **What a good game does**: Breath of the Wild gives you one thing, then lets you use it.
- **Fix it**: Keep app places fixed. At most one new app every 5 minutes, and no badge until it holds something to do. Show each tip once per save. Compliments only in the bubble, at most one per minute.

### N12. The race wants me to lose and still can't make me
- **Rage** 2
- **What I did**: ran Hill climb, then let Stretch Your Legs run out on purpose. **What happened**: Hill climb took about 35 of the 78 s, no rival, no medal. After "Too slow!" I must go 154 m back to the start by myself (`y2.png`, `y3.png`, `q26.png`, `q27.png`). The clock is a small box in the bottom left corner.
- **Seen**: two races
- **What a good game does**: Trackmania: one key, half a second, you are back at the start with a medal time to beat.
- **Fix it**: Add bronze, silver and gold times (gold near 30 s here) and pay for them. Offer "E: try again" that puts the player back on the start line. Put the clock at the top centre.

## Rematch: the old list

| Item | Verdict | Proof |
|---|---|---|
| M1 | **fixed** | the marker stayed through to book 3, `k12.png` |
| M2 | **fixed** | energy 2.9 to about 61 in 8 s standing still; stops at 60%, `m05.png` |
| M3 | **fixed** | route on the map `i02.png`; race hoops with numbers `q24.png` |
| M4 | **better** | 80 s of holding W: $124 and 319 XP. The money dries up ($96, then $28), but the XP still beats a mission (101 to 187), `u1.png` to `u6.png` |
| M5 | **fixed** | countdown 1:59 on the card, address held, paid $310, `bn1.png`, `bn2.png`. I did not let a pizza run out; the race clock does end at zero |
| M6 | **fixed** | windows warm and still for 4.4 s, `nite4.png`, `n23.png` |
| M7 | **fixed** | no pin or arrow in fights `n02.png` or over build cards `bb1.png` |
| M8 | **better** | camera pulls back and giants fade `bj4.png`, `bj5.png`; set boxes and vans still block it `bi3.png`, `on4.png` |
| M9 | **fixed** | hit a house at 65 km/h or more: crack, dust, "WHO PUT THAT THERE?", then 11 km/h, no drift text, `w1.png`, `w2.png` |
| M10 | **fixed** | the goal stayed the same for the whole drive, `k09.png` to `k12.png` |
| M11 | **fixed** | Mo has his own face, `f04.png` |
| M12 | **fixed** | the form opens about 2 s after the last pinata, `b11.png` |
| K13 | **fixed** | same proof as M12 |
| L7 | **better** | fight loot is small; mission coins are still big, `d10.png`, `d12.png` |
| L10 | **fixed** | five givers, five different faces, `j03.png` |
| K3 | **better** | see M8 and N6 |
| K6 | **fixed** | 44 clicks without dodging: knocked out, rank D, `n03.png`; with dodge and block: rank B, `n11.png` |
| K10 | **better** | mostly one box at a time; three at once in the opening, `b15.png`, and boxes still pop up mid-fight, `n02.png` |

Not reached: Dmitri's car mission. A story race, an odd-job race and ordinary driving I did play.

## 3. Fine, that was good

- **The Track-Work Warden.** Charge lanes, ring waves, stomps, all marked, and mashing costs you. Best fight in the game (`r31.png`, `r32.png`, `r33.png`).
- **Dodge and block matter.** Mashing loses, playing wins. Don't touch the numbers.
- **The roof base and the giant duck.** "It is a duck. It is giant." Confetti, a skull flag, your roof for good (`bh2.png`, `bk.png`).
- **Trampoline and You-cannon.** BOING, HIGHER, then face first into a house (`bd2.png`, `bf2.png`). The build menu says in red why something can't go there.
- **The first 90 seconds.** Three pinatas, then a hurricane of meatballs.
- **Sunsets and wet streets at night.** Annoyingly pretty (`x1.png`, `x4.png`, `n20.png`).
- **Smashing things with a car**, and the money that dries up when you repeat it.
- **The writing.** "You have the reflexes of a parked car."
- **60 frames**, no errors in the log, almost no hitches outside loading.

## 4. Where I quit

I didn't. The closest was Busker's Hat, when coin number four turned up 351 m away after 165 seconds of walking. A real viewer with a real refund button leaves right there. I stayed because a car was parked next to me.

## 5. Score: 7.5 out of 10

First 90 seconds 8, movement 7, combat 8, goals 6, toys 9, looks 7, performance 9, screen clutter 6.

I'd tell a friend about the duck. I wouldn't tell them about the errands.

**What raises it a point**: fix the cutscene camera and turn the "walk 300 metres to one thing" missions into short, dense routes.
