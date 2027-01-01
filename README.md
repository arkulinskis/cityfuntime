# City Fun Time

A life-simulation game on your real streets. Type your address and the neighbourhood around it is rebuilt in 3D from
OpenStreetMap, on its real hills: buildings, streets, parks, house numbers and shop names, filled with people walking dogs, traffic
(that stops at red lights), pigeons and, after dark, cartoon monsters you bonk with a baguette. You arrive with $20 and a backpack, crash on Cousin Max's couch, and work your way up: errands for Nonna Rosa,
odd jobs, a lemonade stand, a skateboard, friends, love, a wedding, kids, fifteen businesses, a penthouse, and every block
won back from the crews. 256 missions, played at real places near you. Built on [Anvil](https://anvil.works); grown out of
City Coin Run (`Documents/CLAUDE/citycoinrun`).

- **App repo:** github.com/arkulinskis/cityfuntime (branch `master`). Anvil pulls `master`.
- **Live:** https://cityfuntime.com

## What it does

**For everyone (no account needed):**
- **Landing page** (`#landing`): scrolling down is one day in your city. The giant goose at noon (a picture, then live 3D:
  `cft-honk.js`), one street from noon to night with a fixed camera (`.land-day`: seven pictures that fade into each other), the
  night fight, monster shadows on the roofs, the night glide and drive, lava, sunrise postcards of four real places, the
  neighbours, a wedding, and the goose again with the address box. A clock in the corner follows. The hero and monsters
  (`cft-land.js`) run along the ground of the scenes and bonk. Every picture and clip is taken from the running game
  (`tools/live/landing_shots.py` + `landing/night.js`, packed by `landing_pack.py`). Nothing see-through lies over a picture.
- **Be a real 3D person:** "Who are you?" on the move-in screen and in Your look offers Actor Troop's 11 characters
  (realistic CC0 MakeHuman bodies with their own clothes and hair: Ava, Diego, Grace, Kenji, Lena, Marcus, Nora, Otis, Raj,
  Zoe, Vitalijs) or your own built look. The same characters play eleven mission givers (Grace is Nonna Rosa, Marcus is
  Cousin Max, Diego is Dmitri, Ava is Priya, Raj is Professor Okafor, Kenji is Kai, Lena is Sam, Nora is Zoe the DJ, Zoe
  is Luna, Otis is Officer Bouchard, Vitalijs is Jay); whoever you pick, their giver keeps the built look. Models load
  from Cloudflare R2 (0.7-1.9 MB each) and copy every pose of the game's own figures.
- **The game** (`#play`, full screen): a move-in screen (name, skin/hair/shirt, then an address search, "use where I am", or six
  featured neighbourhoods in Montréal and New York), then the 3D city. Guests save in the browser.
- **Quests** (`#quests`): all 256 missions by chapter with status, story, steps and rewards. **Album** (`#album`): 84 stickers in 14
  sets plus the photos from photo missions. **Leaderboard** (`#ranks`): net worth, level, blocks, missions.

**In the game:**
- **Missions:** 256 missions in 19 chapters (New in Town, The Hustle, Wheels, The Crew, Love, Turf, Boss Mode, Family, The Big Leagues, the villain stories, and the side stories "Around the Block"). People with a yellow **!** stand at real places (cafés, bakeries, banks, libraries, parks...). Step types: go,
  talk (with charm-checked choices), collect, deliver (to real house numbers, some timed), buy, have money, reach a stat or level,
  own (home, business, blocks, friends...), pay, escort (slow grandpas, dogs, your partner), chase, race (checkpoints), photo (some
  only at golden hour or night), visit several places, dance-off, quiz, sleep, walk a distance, chat with strangers, tag, defend, count (bonk monsters, help street folk, charm
  strangers, outrun shopkeepers, slide on banana peels...).
- **Repeatables:** 3 odd jobs a day (phone; one of them can be an uphill run), a rush hour per business per day (deliveries for tips), rival tags to clean.
- **Stats:** Fitness (speed, energy), Charm (dialogue choices, relationships), Smarts (business income, XP), Style (shop discounts),
  Street cred (crew bosses, turf income). Plus energy (sprinting drains it; food and sleep refill it), happiness (follows your
  home, furniture, family, friends and pets; multiplies income) and XP levels.
- **Pickups** on the streets: coins, cash, coffee, books, roses, dumbbells, shades, spray cans, stars, sticker packs, rare gems.
- **Shops** at real places (38 kinds, two of them only as made-up shops: joke shop, fortune teller): food, gifts, clothes and shoes (speed), phones (minimap radar), furniture, pets, classes, licences, vehicles.
- **Cars** are modelled (hatchback, sedan, SUV, sports car, van, bus) with spinning, steering wheels, body lean and headlamps that
  light the road at night. Steering eases in and out, the car settles along the street by
  itself, and walls slide you along. **Space + a direction** drifts (steer it; let go for a burst), **Shift** is nitro.
- **Air:** dust in the sunlight, low fog at dawn, at night and in rain, spray and dust behind tyres, steam from manholes.
- **Crazy hair** for everyone: 12 styles, yours under Change your look. Swinging on the web opens a flying split.
- **Rides:** skateboard, kick scooter, bicycle, Vespa-style scooter, compact car, family SUV, sports car (V to hop on/off; cars steer with A/D).
- **Homes:** couch → basement studio → one-bedroom → two-bedroom → loft → townhouse → penthouse (the tallest real building nearby). Rent at midnight.
- **People:** 14 possible friends with perks, a partner (girlfriend or boyfriend, the player chooses), engagement, wedding, up to 3 kids,
  dogs and cats; partner, kids, pets and one friend can walk behind you.
- **Businesses:** 15, from lemonade stand to boutique hotel, opened in a free storefront near you with a sign on the wall. Till,
  upgrades, managers (offline earnings), rush hours.
- **Turf:** 300 m blocks around home, each run by one of 12 crews. Tag its 4 posters (spray cans), beat the boss (race, dance-off,
  quiz, chase or cred check). Owned blocks pay hourly; rivals sometimes tag them back.
- **Hills:** real elevation from Mapterhorn, drawn 1.5x taller. Streets, parks, buildings, people and cars follow the slope;
  bridges keep a level deck. Boards, scooters and bikes are much slower uphill and faster downhill (cars and walking a little).
  Side missions "Top of the Hill" (Noor: climb to the highest street within 900 m of home and photograph the view) and
  "King of the Hill" (Kai: uphill race on wheels); a 13th sticker set, **High Points**.
- **World:** day and night (24 minutes a day) under a gradient sky with sun, moon, stars and drifting clouds; lit windows; street
  lamps with pools of light; benches, hydrants, bins, mailboxes; parked cars (solid: walk around them, or land on the roof and
  bounce); **traffic lights** with zebra crossings at the bigger corners (cars stop on red); pavements full of strollers,
  joggers, kids, elders, skaters and cyclists; cars, taxis, vans, buses, police cars and an ice cream truck that stop and honk;
  pigeons; metro entrances as fast travel; a phone (P) with Quests, Map, Me, Wardrobe, Bag, People, Homes, Business, Turf, Street life,
  Album, Diary, Settings.
- **People:** you, the story's cast and everyone on the pavement are rounded cartoon figures with a face (eyes, brows, nose,
  mouth, ears), nine hair styles, caps, beanies, glasses, beards, headphones, backpacks, dresses, shorts, striped and logo
  shirts, and knees and elbows that bend when they walk, run, sit, pedal, wave and dance. Your character starts in a tee and
  jeans with the backpack you arrived with; outfits, shoes, headphones and the helmet from the shops show on you. Change skin,
  hair colour, hair style, glasses, beard and backpack any time: phone → Settings (or Me) → **Change your look**, with your
  character turning to face you.
- **Combat, Diablo-style** (2026-11-11): you're an ordinary person whose mind sometimes turns the city's noise into **figments**
  only you can see ("the Static"); you face them. **15 monster types** (slime, cone gremlin, trash goblin, lost-sock ghost,
  pigeonzilla, King Blob, goose, rat, raccoon, static wisp, cart golem, cable spider, subway worm, rooftop gargoyle, brick brute),
  each named for your city (Montréal's "Ruelle Rat" is Tokyo's "Alley Rat"; hand-written for Montréal, New York, Paris,
  London, Riga and Tokyo, picked from local variants elsewhere). More at night, a couple by day (never near home), fewer
  when you're happy. Monster **levels** rise with yours and with distance from home; **champion packs** (blue tags, 2.5x
  health); a **foe bar** with name and level; damage numbers. A red **health bar**, armour from loot, regeneration out of a
  fight, food and calm tea 🍵 heal (Q or the 🍵 button). At zero you **black out** and come to at the nearest metro station
  you've freed, or home; 10% of your pocket money stays in your dropped wallet 👛 where you fell, for you to pick up.
  **Every metro station has a guardian** (Turnstile Titan, Tunnel Wyrm, Platform Gargoyle, Rush-Hour Juggernaut, Escalator
  Weaver): big, levelled, it stays by its stairs. Beat it and the station joins your metro network (fast travel, a place to
  come to). Max's side story "The Static" (face three figments, a check-up, a night's sleep).
- **Gear you can see:** loot hats (cap, beanie, helmet, bucket hat, hard hat), jackets (hoodie, denim, leather, puffer, trench,
  track), shoes and weapons (loot versions of the shop weapons) in rarity colours, with armour, health, speed or damage and
  Diablo-style affixes ("Sturdy Puffer Coat of the Sprinter"). They show on your character, and shop clothes and loot share the wardrobe (below).
- **The long game** (after what kept people in World of Warcraft; the phone's Character, Reputation and Achievements apps):
  - **Loot in rarity colours:** charms in Junk grey, Common, Uncommon green, Rare blue, Epic purple and Legendary orange, with
    random stats (and a perk on Epic and Legendary), from monsters (about one in five), treasure chests, mystery crates and
    missions. Three charm slots, a 30-slot bag, "Sell junk", a green ▲ on anything better than what you wear, and a pity timer
    (a Rare at least every 25 drops). Rare+ drops get a coloured banner; Epic and Legendary a beam of light.
  - **Talents:** a point every level (tap the ⭐ level chip), three branches of eight (Hustler, Charmer, Brawler), tiers that
    open after three points, a big fifth-tier talent each; reset free once, then $10 × level.
  - **Reputation** with five neighbourhood factions (Shopkeepers' Guild, Night Watch, Street Folk, Hearts Club, Street Crews),
    earned from what you already do; Neutral → Friendly → Honored → Revered → Exalted, a reward at each tier, a title and a
    Legendary charm at Exalted. Pranks cost standing with the shopkeepers.
  - **50 achievements** with points, a golden banner, and **titles** to wear ("Robin, the Monster Hunter").
  - **Rested XP:** time away (4% of a level per hour, up to 1.5 levels) and sleeping at home double the XP from monsters,
    pickups and jobs (not missions); the blue part ahead of the XP bar.
  - **Discovery:** XP for every new street and block; each new block hides a treasure chest 🧰.
  - **Rare monsters:** eight named ones with silver name tags (Gutterbeard the Bin King, Countess Slimeula...), four times the
    hit points, guaranteed Rare loot. **Mission rewards:** chapter 2 onwards, choose one of three charms (✨ by your level).
    A golden beam and the list of what opened when you level up.
- **Made-up shops and signs:** besides the real places from the map, about one building in four along the streets holds a
  made-up shop (26 kinds, generated names, always the same shop in the same building). Every place, real or made-up, has a
  sign on its wall in its kind's colour, a striped awning and a round blade sign.
- **Boroughs look different** (2026-11-17): every borough (Montréal's boroughs, New York's five, Paris's arrondissements,
  any town) gets its own colours: tinted walls and roofs, pavements, painted kerb stripes, its own centre-line colour and
  pattern (dashes, long dashes, dots or double lines), tree colours (autumn orange, cherry blossom, golden...) and banners on
  every lamp post. The HUD shows the borough's name in its colour under the clock; walking into a new one shows a welcome
  banner and pays discovery XP (achievements for 3 and 8 boroughs); the minimap and map colour buildings by borough and
  the map names them. Names come from the same OpenStreetMap tiles (no new service).
- **Faster:** walking 8.4 m/s, sprinting 15.5 m/s (since 2026-11-17; was 6.2 / 12.5), every ride about 12% quicker, a double
  jump (Space twice), the view widens with speed.
- **Monsters and silly weapons:** after 21:30 sidewalk slimes, cone gremlins, trash goblins and lost-sock ghosts come out,
  chase you and grab a few coins; bonk them (F, the hand button, or a click) and they pop into coins and give yours back.
  Pigeonzilla and King Blob (a boss with his own mission) show up now and then. Nine weapons from the shops: stale baguette,
  rubber chicken, feather pillow, pool noodle, frozen fish, plunger of destiny, leaf blower (a blast), smashing guitar, bubble
  blaster (shoots). Bare hands slap.
- **Strangers:** E on a passer-by: say hi, tell a joke, or flirt. A pick-up line that lands makes them a **sweetheart** who
  waits on their street: sweet talk once a day, gifts, walks that end as dates at cafés, parks and cinemas. Up to 12; love
  fades if you stay away; two sweethearts in one place while you're on a date means drama (they chase you).
- **Street folk:** ten named neighbours without a roof (Marcel, Dolores and Chairman Meow, Captain Ray...) sit on corners. Some
  walk over to ask; walk away and they shrug. A coin, food from your bag or listening to their story earns **street hearts**;
  at 40 they crown you King, Queen or Monarch of the Streets: a cardboard crown, a daily tribute, gems on the map and a royal
  guard that trips up shopkeepers who chase you.
- **Pranks and angry shops:** any made-up shop can be pranked from its shop window (never the real places from the map). The
  owner bursts out and chases you, always a bit slower than your walking pace; get away and you're banned for two days (say
  sorry with a gift, or prank again). Once you own a business, made-up shops of the same trade chase you on sight.
- **Street events** every minute or so: a money truck spills coins, a flash mob you can join, a UFO whose beam leaves a gem, a
  furious goose, a slime alert, a parachuting mystery crate, a pack of friendly dogs, Pigeonzilla. Banana peels are speed
  boosts; trampolines throw you at coins in the air. A 14th sticker set, **Shenanigans**, is earned by feats only.

**The realism pass** (2026-11-17): realistic people (six and a half heads tall, shaped bodies, faces with irises, lids and lips,
proper hands and shoes), four kinds of tree with real branches and photographed leaves that sway in the wind (broadleaf, linden, spruce, birch, the odd red maple), bushes and a topiary duck,
real car shapes (hatchbacks, saloons, SUVs, vans, sports cars, buses, the ice cream van) and rounder dogs, cats, pigeons and
ducks. Still silly: about one passer-by in eleven wears a propeller beanie, a traffic cone, antlers, a rubber-duck ring or
carries a balloon or a baguette, and about one car in twelve has a giant rubber duck, a sofa or a canoe on its roof. Full
detail near you, lighter stand-ins further away.

**The main character update** (2026-11-17; for people unwinding after a tough day: everyone adores you):
- **Blocks and parries:** every figment winds up before it strikes (a red ❗ and a ring on the ground that shrinks to its
  reach and flashes white at the last moment). The shield is gone since 2026-12-26: **dodge** (A or D + Space, or step out
  of reach) and the figment is **wide open**, glowing gold; dodge in that last moment for a **PERFECT DODGE** that opens
  all of them; hits while it recovers are **OPENINGS**; quick hits build
  combos; a little aim assist and lunge. Luck plays a part too (lucky dodges, guard breaks, crits). A bit more Diablo:
  more figments by day and night.
- **Figments that arrive one by one** (2026-12-25): three kinds at level 1, a new one every few levels, 25 kinds by level 200 and twenty more, one every ten levels, up to level 400. Each new
  one introduces itself with its weakness; every neighbourhood has its own crew each day. Once you know a figment it also comes in
  four sizes (Pocket to Colossal) and ten colours, each with one trait (Spicy hates water, Golden is full of coins). Phone: Figments.
- **People notice what you do:** their praise names the thing you did right ("you waited for the miss"), and gets warmer from
  chapter to chapter. Big hype words for streaks, combos, dodges and level-ups; later on fans run over for selfies and
  admirers bring gifts. Settings → Compliments and hype: Max / Some / Off.
- **✨ Swagger:** a meter that fills from all of that. Full = **MAIN CHARACTER MODE** for 25 s: faster, stronger, a golden
  glow, the whole street stares and cheers.
- **Tom Hearton's and groceries (Far Cry outposts):** every Tim Hortons on the map is shown as **Tom Hearton's** (and made-up
  ones open in real buildings, so every city has some); every grocery store too. Figments hold them (a pack with a captain;
  the sign shows 😈). Clear them out: Tom Hearton's gives **+5 max energy** for good and a free double-double every day; a
  grocery gives **+5 max health** for good and a free snack bag every day (in all up to +100 energy and +150 health; at most
  two outpost fights at a time). Plus gear and a party.
- **Roller skates:** everybody wears quad skates (two by two wheels) and skates instead of walking: glide, push, lean into
  the bends. Your boots take the colour of your shoes. They come off on a board or a bike.
- **Smash things:** bonk or drive into lamps, benches, bins, hydrants (a fountain), mailboxes, trees and parked cars (they
  burn out into wrecks). Coins fall out. Smashed things stay smashed for the rest of the visit and are back next time.
- **Borrow any parked car:** E next to it ("keys are in it, superstar!"); V parks it at the kerb again. Drive into things to
  smash them, or into figments to knock them flat.
- **GTA mission letters:** everyone with a mission has a light pillar and a big letter (M for Max, B for Bouchard...) over
  them, on the minimap (stuck to the edge with an arrow when far) and as on-screen pointers with the distance. The Quests page
  only names missions that are one step away; the rest are "???" until you get there.
- **Dodge first:** a figment on its guard is tough. Dodge its strike and it is wide open for a few seconds; a perfect dodge opens
  the whole pack. MEGA figments go soft after a dodge too, and things you throw or shoot do a bit more to them.
- **Left hand, right hand:** left click is always your close weapon (hold the middle mouse button or 1 for the weapon wheel). Hold the right
  button to aim and left click fires your distance weapon, element or power instead; scroll changes it. **R** is the web, **Q** the
  extinguisher, **T** a cup of tea. Press **L** to choose which distance weapons and powers the scroll wheel shows.
- **High-end look:** pavements with kerbs, edge lines on big roads, cornices and shopfront ledges, walls that darken towards
  the street, crisper windows with plants and rails, leafy trees, detailed cars (bumpers, lights, mirrors, hubcaps), lamp
  halos at night, a fill light, sharper shadows, a soft vignette and colour grade (high graphics; low keeps the light version).
- **A rainy city at night (2026-12-15):** on High and Medium graphics the streets are wet asphalt and cast concrete slabs
  with puddles that mirror lamps, shop windows and signs; walls are photographed brick, plaster, concrete, boards and stone
  with soot, streaks and cracks; shopfronts have posts, cornices and lamps, walk-ups have fire escapes; bikes, bin bags,
  newspaper boxes, chalk signs, meters, bollards, planters and crates fill the pavements; it rains on most evenings, with
  mist and cones of light under the lamps. Settings: Graphics Auto / High / Medium / Low, Streets Weather / Wet / Dry.
  Phones stay on Low.
- **Grounded streets and punchier fights (2026-12-15):** road layers have a fixed drawing order (no more flicker or
  roads clipping through pavements), kerbs with a bevel, a darker gutter with drain grates and a dirt verge behind the
  pavement; grass and yards blend weeds and dirt at several scales so they don't tile; street names are small worn paint
  in a lane; soft contact shadows under cars, props, trees, people and monsters; buildings get plinths, string courses,
  pilasters, keystones, shutters and shopfront fascias. Attacks have wind-up, contact, follow-through and recovery with a
  brief hit-stop, a white flash and recoil on the monster; walking, idling and acting blend into each other; menus open
  fast and close quickly without jumps; freed colour pops a little richer and the colour chip pulses when it goes up.
- **Graphics overhaul (2026-11-19, high graphics):** ambient occlusion, bloom and a filmic colour grade; buildings in brick,
  stucco, siding, greystone, concrete or glass with deep windows and little rooms behind them that light up at night, shop
  windows with shelves, cafes and boutiques, balconies, outdoor staircases, AC units and chimneys; sky reflections on cars
  and glass; smoother people with skin, cloth and hair shading; 12 animated monster models.
- **Seven new missions:** Hold the Line, Morning Rush, Aisle Hero, Wrecking Ball, Keys in the Ignition, Main Character
  Energy, The Liberator.

**The wardrobe (2026-11-17):** phone → 👕 Wardrobe, or I. Your character turns to face you with nine slots around them (head,
face & ears, body, back, feet on the left; main hand, free hand, wrist, pocket on the right) and three charms below. **Every slot
holds one thing**, from a shop or from loot, so you choose: snapback, bike helmet or a loot beanie; an umbrella (easier dodges)
or a camera (smarter, cooler); sneakers for speed or loot boots for armour. Tap a slot to see everything that fits it, with
green/red numbers for what a swap changes; a pink number on a slot means a choice is waiting. Spare loot (wear, sell, sell
junk) is one tap away. New shop pieces: snapback cap and sunglasses (clothes shops), fitness band (tech shops). Old saves move
over by themselves; where a shop piece and a loot piece shared a slot, the loot stays on and the shop piece waits in the wardrobe.

**The chaos update (2026-11-18):** "more unhinged, more colours, creatures, objects everywhere, ranged weapons, ranged enemies,
flying". Built on game-feel research (screenshake + hit-stop "juice", toy-first sandboxes like Goat Simulator and Untitled
Goose Game, combo ranks like Tony Hawk and Devil May Cry):
- **Objects everywhere:** a decor layer on every street and park: flower planters, café tables with striped umbrellas, traffic
  cone piles, garden gnomes (and gnome gangs), pink lawn flamingos, glowing vending machines, balloon bunches, abandoned couches
  ("FREE"), porta-potties, shopping carts, fairy rings of giant googly-eyed mushrooms, giant rubber ducks, a pigeon monument,
  giant donut sculptures, glowing crystals, sunflowers, picnic blankets, chalk drawings (hopscotch, a smiley, "67"), rainbow
  bunting strung across side streets, rubber ducks and pool rings floating on the water. Most of it can be smashed (couches
  and vending machines drop coins, porta-potties... let out what was inside).
- **The sky:** blimps with silly banners ("TOUCH GRASS", "6 7", "THIS BLIMP HAS NO PURPOSE"), hot-air balloons, the odd sky whale.
- **Mayhem meter:** chain chaos (bonks, smashes, stunts, piñatas, launches, photos) without stopping and climb D → C → B → A →
  S (Sigma Mayhem) → SS (Certified Brainrot) → SSS (OHIO FINAL BOSS); stop and it cashes in for coins and XP. **Aura**: a meme
  number that goes up for cool things and down when a seagull gets you.
- **Ranged weapons** with real projectiles: spitball straw, water balloon launcher (splash), confetti cannon (spread), banana
  boomerang (comes back), whoopee grenades (stink cloud), T-shirt cannon (people love free merch), rubber chicken launcher
  (bounces), mustard sniper (pierces), potato cannon, gnome bazooka. Aim helps itself to the figment in front of you.
- **Ranged and flying figments:** the Spitball gremlin, the Tomato tosser (splat on your screen), the Seagull sniper (flies over
  you, drops "presents", swoops for your coins) and the Wi-Fi wraith (night; its lag spike makes you buffer). Their shots show a
  🎯 first; dodge, block, or block right as it lands to send it **back** at them (RETURN TO SENDER).
- **Flying:** the Bean jetpack (hardware stores; hold Space in the air, fart-powered, refills on the ground) or the Glide-brella
  (clothes shops), then golden sky hoops to fly through.
- **Toys:** piñatas (three whacks: candy, coins, sometimes a mimic), giant beach balls to kick and run into, sewer manholes that
  launch you sky-high, whoopee cushions on the pavement, wacky waving inflatable tube men outside the made-up shops.
- **Creatures and the Dex:** animal neighbours wander about (squirrels, frogs, an unbothered capybara with an orange on its
  head, crabs, a duck family that follows you, a cow, a possum that plays dead, and The Snail, who is always slowly coming for
  you), plus 12 rare "street brainrot" creatures: Sharkini Sneakerini, Bananito Copterino, Frigorifero Camelo, Toastito
  Flamingo, Croccodilo Croissanto, Gnomo Rocketto, Polpo Cappuccino, Toiletto Turbino, Pizzaro Pigeonelli, Lampo Mothini
  (night), Sushino Samurino and the legendary golden Capybara Supremo. Snap them with E (❓ on the minimap) to fill the Dex.
- **12-year-old humour:** B toots (people react, figments get stunned, 67 toots = SIX SEVEN), hide in a porta-potty (figments
  lose you; you come out with a STINK BOMB), passers-by drop meme lines ("No cap, this street is bussin", "It's giving main
  character"), kids yell SIX SEVEN.
- **Six new street events:** Only in Ohio (low gravity), the simulation lags (everyone T-poses), it rains cats and dogs, a
  cheese meteor shower, the SIX SEVEN crew (E to join), a balloon truck tips over.
- **Phone → 🤪 Chaos:** aura, best mayhem, the Dex, ranged weapons, flying. Five new missions (Pew Pew Diplomacy, Brainrot
  Researcher, The Brainrot Thesis, Beans of Glory, Absolutely Unhinged) and twelve achievements (titles: the Aura Farmer,
  the Unhinged, the Brainrot Professor, the Sixty-Seven).

**The campaign update (2026-11-18):** "secrets in the tight gaps between buildings, a redesigned HUD with a map size, limited
ranged attacks, mega monsters, a campaign that starts in chaos and then calms down, everything jumpable and bouncy, fire,
extinguishers, water and lightning powers".
- **The opening:** a new game flies down to your own street. A few quiet seconds, one duck looking at you. Then 30 seconds of
  **ducks**, and only ducks: every size, every colour, more and more of them. You **can't die**. At the end they all stop and look at you,
  and you wake up on cousin Max's couch, who has some questions about the ducks. Nothing from the dream is kept except one thing that
  followed you home (three to choose from, better ones for more ducks bonked): you start at level 1 with $0
  on a calm morning, and Max has one mission.
- **Missions, a few at a time:** one mission on the map at first, three after it, and never more than five (open + active).
- **Five needs:** get by, a home, work, people, yourself. Each chapter starts calm; the further you get, the louder it is: more
  figments, stranger things, less colour. Finish it and the city is quiet again. Nobody else ever mentions the figments.
  On a bad day you can call somebody (phone → 🌀 Campaign). There is an ending, and it is a quiet one. Games started before
  the campaign keep their whole crazy world.
- **Secrets:** the game reads every block's building outlines and finds the tightest gaps between buildings (1-4 m wide,
  walled in on most sides, away from the street, but leading out to open ground so you can walk in). The best one or two per
  block hide a little crate with a ✨: coins, gear, ammo, powers, a sticker or XP, and always a note someone left there.
  Each secret is found once, ever.
- **Ammo:** ranged weapons use ammo (heavy ones more). Ammo crates (orange beams) wait 70-320 m away, so you run around town
  for them; figments and secrets drop some. Out of ammo, you bonk with the launcher.
- **Powers:** 💧 water (1): soaks and knocks figments back, puts out fires; 🌩️ lightning (2): a bolt from the sky that chains
  between figments, double damage on wet ones, can start fires; 🧯 extinguisher (hold 3): foam for fires. Charges come from
  orbs around town, hydrants (E fills your water) and storms; extinguishers turn up near fires.
- **Fire:** fires start around town (barbecues, bins, car wrecks, lightning, a fire-breathing mega) and spread, burn street
  furniture, toast figments and hurt you if you stand in them. Put them out for XP.
- **Lightning storms:** rain and a darker sky; lightning strikes figments, things and sometimes where you're standing (a
  yellow ring: move!). Your lightning power is free while it lasts.
- **MEGA figments:** Honkzilla, the Wobble Mountain, the Construction Titan, the Pothole Wyrm, the Shopping Cart Colossus and
  the Cathedral Gargoyle, taller than the buildings, flattening what they step on. Their health is always the same number of
  hits for your level (gear and talents make it faster). They stomp (red ring: jump!), throw boulders, breathe fire or send
  shockwaves; after a stomp they're dizzy and a glowing heart pops out: hit that. Water then lightning stuns them, and
  landing on one's head from a roof does too. Epic loot.
- **Everything is jumpable and bouncy:** roofs are walkable, walls can be wall-jumped (and a roof edge pulls you up),
  benches, bins, hydrants and decor bounce you higher with every bounce in a row, landing on a figment's head stomps it.
- **The new HUD:** you top left (level, name, money, XP; health, energy, mood, swagger), then the missions (the tracked one
  with its arrow, up to four more with their letters and distance, "missions on the map · how weird the city is"); clock and
  borough top right; the minimap bottom left with zoom (M) and **map size** (N, the ⤢ button, Settings: small / medium /
  large); a hotbar at the bottom (attack with ammo count, water, lightning, extinguisher, heal); actions bottom right; a boss
  bar for MEGA figments. Phones get the same pieces packed into two columns.
- Three new missions (Nosy Parker, Smoke Signals, Kaiju Hour) and eight achievements (titles: the Nosy Neighbour, the
  Kaiju Whisperer).

**The open-air update (2026-11-18):** "feel more like Breath of the Wild, with the insanity and 12-year-old humour"
(research and plan in `docs/open-air-report.md`):
- **Climb any building:** walk into a wall to grab it, hold forward to go up, Space jumps off the building, Shift + Space jumps up the wall,
  a roof edge pulls you over. A **stamina donut** next to you (only when it isn't full) pays for climbing, gliding and
  slow motion; empty = you let go and walk slowly for a bit.
- **Everyone can glide:** hold Space while falling to glide; **updrafts** rise from fires and sewer manholes.
- **Perfect dodge:** block + jump (a hop away) just before a hit: slow motion and a **flurry** of fast, hard, free hits.
- **Bullet time:** shoot or use a power high in the air and time slows for a moment.
- **Chemistry:** lightning jumps through metal (lamps, bins, mailboxes, hydrants, cars) to figments next to it; water on
  fire makes blinding steam; soaked (rain, hydrant) = fireproof, but lightning hits twice as hard.
- **Rooftop antennas** 📡 on the tallest roof of every 400 m square: climb up, E to tune in, the secrets around it show on
  your map. Hidden stashes **giggle** when you're within 10 m.
- **The HUD moved to the four corners** (you top left, where/when + boss bars top right, the minimap bottom left with
  banners beside it, hotbar + buttons bottom right); nothing sits in the middle column or the middle row except the hype
  words and compliments, which sit near the top. **No more legs in the ground:** people on pavements stand on them.
- Mission Signal Boost; achievements Wall Crawler, Mary Poppins Who?, Too Slow, Five Bars, Conductor.

**The aim update (2026-11-19):**
- **A prettier city (2026-12-24):** a real sky with sun rays, haze and golden evenings, trees, rooftops and street pieces modelled in Blender, and colour that follows you through the grey city.
- **Every effect on, each with a switch (2026-12-25):** the city starts with everything on, on phones too. ✨ (or O, or Settings > Every effect…)
  switches each of 15 effects off or on over the live picture. New: ground with real depth, lakes and puddles that mirror the street, water that
  glows at night, fire that flickers and lights the street, sun through the cape and pennants, paint, scorch marks and stickers that bend over what
  they land on. On a slow computer the picture gets a little softer first; the effects stay.
- **Graphics button (2026-12-24):** ✨ by the minimap (or O): Gorgeous, Pretty, Smooth, Potato or Auto, plus a live frame rate. Changes apply at once.
- **16 new monster models (2026-12-24):** eight new kinds, such as the Pothole Chomper and the Stoplight Cyclops, and eight remodelled ones. New attacks: a wall with a gap, a closing ring, marks that chase you, and a red light you must stand still for.
- **Attack combos (2026-12-24):** punches and weapon swings chain into a finisher, with trails and sparks. Sprinting, jumping and dodging have their own first hit.
- **Jacket wings (2026-12-24):** hold Space while falling and your jacket opens into wings. The Swoop Jacket from a clothes shop is the fancy version.
- **Mission letters on the maps (2026-12-24):** they stick to the border with an arrow and a distance when they are far away. Tap one on the big map to follow it.
- **Shot paths (2026-12-24):** distance weapons are marked Straight, Lobbed, Spread or Returns, and aiming shows the path.
- **Attacks you can read (2026-12-24):** every figment has 2 to 4 attacks (47 in all) and draws each one on the ground first. Red: get out of the shape. Blue: jump over it. Violet: roll under it. Only a few attack at once, and right after a miss they are open.
- **Dodge:** **A / D + Space** is a tucked side jump, with **Shift** a low roll. Nothing touches you in the middle of it.
- **The wheel:** hold the **middle mouse button** (or **1**), move the mouse to a close weapon, let go. Time slows while you choose.
- **Street School:** three short missions from Max teach dodging, aiming and the web, and reading the floor.
- **Right mouse = a sight.** Hold it: the camera slides over your shoulder, a crosshair appears and you face where it points.
  Left click fires what you chose with the scroll wheel or **2–4**, exactly at the crosshair; let go of the right button and
  left click bonks again. **G** / 💨 is a dodge. On touch, ⇄ chooses and the big button uses it.
- **The web shooter** 🕸️ (hold R at a wall): the strand sticks within 42 m and reels you in; you cling to the wall
  (push forward to climb, Space jumps off) or flip onto the roof if it caught near the top. Let go of the button and the web
  is gone at once: you keep your speed, so you can chain one swing after the next. A figment gets webbed (stuck for 2 s).
- **Bonk weapons with very different reach,** drawn as a crescent on every swing (and a faint white arc when a figment is near): a
  frying pan (1.8 m, heavy), selfie stick (4.6 m, narrow poke), garden rake (4 m, wide), giant yo-yo (6.2 m, one target),
  tetherball on a rope (4.8 m, all round you), and the old ones spread out (pillow wide and short, noodle long, plunger a poke).
- **Rainbow guides:** when a figment, a MEGA, a weird creature or an animal missing from your Dex comes near, a wave of
  rainbow chevrons runs along the ground toward it (missions keep the gold arrow).
- **The Dex gallery** (phone → 📸 Dex): every creature you can snap, your photo of each (also in the Album), what's left and
  the next reward; animals and creatures you haven't snapped wear a "📸 NEW" tag.
- **No level cap,** and **figments scale with you:** their health follows your level and part of your weapon power, their
  hits follow your health and armour, so fights stay a challenge at every level (gear still helps).
- **Ammo explained:** ammo 🎯 is for weapons that shoot (hold the right mouse button to aim, left click fires). Picking up ammo with no
  shooter gives you a free Spitball straw (worn if your hands are empty); with one in the wardrobe, a tip says to wear it.
- **Gabled roofs are solid:** you walk on the slope instead of sinking into it.
- Fixed: a console error ("Cannot read properties of null (reading 'appendChild')") when a banner or dialog arrived after
  leaving the game.

**Three villains (2026-12-25):**
- **Fine, Inc.** sells quiet and wraps the city in beige. **The Main Character** has your face, better lighting, and finishes
  your missions for you. **The Snail** is slow, polite and always walking towards you. 19 voiced missions with decisions the
  city remembers, nine endings and one last supper.
- **They take over streets:** a whole block turns beige, gold or sunset pink. Pull down any three of their props (E, a punch
  or a shot) and it is yours again. No fights to redo, and your earned colour was underneath all along.
- **The snail** warns you at 70, 28 and 10 metres. Its touch eats a big bite of health but never ends your day. Once a day it
  asks what today was for, and it keeps the answers.
- Phone > **Villains** 🎭: where each of them stands, the taken streets, and **Not tonight**, which switches it all off for a while.

**Hair, big screens and ten wacky events (2026-12-24):**
- **18 silly hairdos that look like real hair** (tidal wave with a surfing duck, beehive with a bird living in it, a cat, a
  question-mark braid...), with a dye picker in Your look.
- **The interface grows with the screen** (1080p, 1440p, 4K); Settings > Interface size makes it smaller or larger.
- **Ten more things that can happen:** you grow to the size of a house, the floor turns to lava, the city dances, the Pigeon
  Mafia wants bread, cars go on strike, the street is bubble wrap, a giant hand, a giant kitten, a runaway meatball, a conga line.

**Destroy and build (2026-12-24):**
- **Every building goes down in its own way:** houses wobble like jelly, towers tip onto their neighbours, shops pop like
  popcorn, some float off like balloons, some were only a film set, some are a jack-in-the-box. Bonk a wall until it cracks
  through, ram it, stomp on the roof, throw a piece at it, use the house gun, or let a MEGA figment walk through.
- Run or drive into the pieces to kick them, bounce on the jelly ones, ride the floating ones. Residents float down under
  umbrellas and score you out of ten. It all comes back within a minute, sometimes slightly wrong.
- **What you smash is building material.** Press **C** (🔨 on a phone): blocks, walls, ramps, dream bridges, trampolines, fans,
  a cannon that fires you, zappers, pie throwers, an inflatable you, sticky goo, campfires.
- **Plant a flag on a roof and it is your base:** what you build there stays. The **storm siren** calls three waves to defend.

**The stunt update (2026-11-19):**
- **Get in any car and a stunt course pops up** along the streets around you (your own car, a moped, or a borrowed one):
  about 7 spots between 45 and 260 m, refreshed as you drive, gone when you get out. Ramps 🛹, ramps with a **ring of fire**
  🔥 at the top of the jump, **MEGA ramps** 🌋 with three rings along the arc, and **fire alleys** (three rings standing on
  the road), and since 2026-12-24 **loops** ➰, **corkscrews** 🌀 and **spring pads** 🦘. Blue boost arrows before every ramp, a 🎯 bullseye where you should land; all on the minimap.
- **Tricks:** in the air **W / S** flip, **A / D** spin, **Space** barrel roll; **Shift + Space** on the road hops. Let go and the
  car finds its wheels. Wheels down = it counts; roof down = **WIPEOUT** (a cartoon tumble and a joke, no damage); an odd
  half-spin = **FAKIE** (you roll on backwards). Every trick is shouted the moment it completes.
- **Scoring:** air time, flips, 180s, barrel rolls, rings of fire, bullseye, fakie, rooftop landings; more kinds of trick in
  one jump = a bigger multiplier, and the next jump, loop, drift or close call within 7 s keeps a streak (up to x2). Coins, XP and mayhem.
- Phone app 🏁 **Stunts** (best stunt, best air, counts, how-to); missions **Hold My Juice Box** and **Send It** from Kai;
  11 achievements (Stunts).

**Voiced cinematic missions (2026-11-20):**
- **Every mission line is spoken**: 486 voice clips (about 36 minutes) for all 184 story and side missions: intros, the
  lines said during a mission, and outros. Each character has their own voice (Cousin Max, Nonna Rosa, Coach Kim, Professor
  Okafor, Sam in two voices depending on who you date, your kid, a narrator...). Recorded on our own PC with the Kokoro
  text-to-speech model (`tools/voice_missions.py`), streamed from Cloudflare R2 (the arkvital-media Worker, `vo/cft/`).
- **Taking a mission plays a scene**: letterbox bars slide in, the HUD fades out, the music dips, and the camera cuts between
  an establishing two-shot, close-ups of the speaker, over-your-shoulder shots and a low hero angle, drifting slowly through
  each line. The giver turns to you, gestures with the voice and their mouth moves with it; you turn to face them.
  Subtitles come in word by word.
- A **title card** opens each mission (chapter, title, who gives it); the first mission of each chapter opens with the
  **narrator's chapter card** over a crane shot; outros end with a **MISSION COMPLETE** stamp. Someone who isn't nearby
  **phones you** (call card with their face bobbing to the voice; you hold the phone to your ear).
- Givers **cheer** (arms up, a hop) when you accept a mission.
- Click / tap / Space / E = next line, **Esc** or **Skip** = skip the scene. Settings: **Voiced missions** and **Cinematic
  mission scenes** (off = the old dialogue box, still voiced). Odd jobs keep the quick dialogue box.

**The announcer, the face pass and graffiti (2026-11-24):**
- **An announcer cheers you on**: every good-news notice (an achievement, a finished mission, a liberated store, a freed
  metro station, a secret, a new block or borough, a level up, a new friend or sweetheart, a set or feat, a MEGA figment,
  turf, a new home or business, epic loot...) is said out loud: first what you did ("Achievement unlocked: Local!",
  "Mission complete: Bread Run!", "Store liberated! The people are free!"), then a cheer ("You're amazing!", "Absolute
  legend!", 16 of them, never the same twice in a row). 316 extra Kokoro clips (voice af_bella) on Cloudflare R2. It waits
  for mission scenes to finish, keeps a backlog short, and dips the music. Settings: **Announcer**.
- **Better faces and bodies**: a sculpted head (brow ridge, eye sockets, cheekbones, jaw and chin in one smooth surface,
  with a soft blush and shaded sockets), eyes with a dark ring round the iris, flecks, two glints, a lash line and lower
  lids, arched brows, a real nose with nostrils, cupid's-bow lips, ears with a hollow and a lobe, freckles on some fair
  faces, laugh lines and crow's feet with grey hair. You and the cast also get four fingers per hand, shoe laces and
  shirt buttons.
- **Graffiti on about one building in ten**: 16 painted pieces (bubble words like BONK, WOW!, HI MOM, YAY with drips and
  a 3D drop, plus a grin, a crowned heart, a googly figment and a rainbow), always in full colour, even in a grey block.

**Shooters, reach, footing, light and the balance wiki (2026-11-21):**
- **Distance weapons** (🎯, scroll or key 2): spitball straw, water balloons, confetti cannon, banana boomerang, T-shirt
  cannon, mustard sniper, potato cannon, gnome bazooka... Hold the right button to aim, left click fires, holding it keeps
  firing. Your close weapon stays in your hand. Ctrl + scroll zooms.
- **Shooters lie around town**: 4 at a time, 60-300 m away, spinning on an orange beam with their name and an emoji on the
  minimap. A new one joins your distance weapons with some ammo; one you already own = more ammo.
- **See your bonk reach**: a gold arc on the ground in front of you, exactly as far and as wide as your weapon hits (the
  weapon's reach plus a figment's body), turning pink and pulsing when a figment is in reach. Settings: "Show how far my
  bonk reaches".
- **Weaknesses**: every figment takes more or less from 🏏 bonks, 🎯 shots, 💧 water, 🌩️ lightning, 🔥 fire and 🦶 stomps
  (WEAK! / RESISTS pops up): wisps hate water but shrug off lightning, brutes crumble under water, cart golems short-circuit,
  geese love water...
- **Feet on the road**: people (you, passers-by, traffic) now stand on the road surface that is drawn instead of the terrain
  under it, and wide roads follow the hills across their width: shoes no longer sink into the asphalt.
- **Light through the day**: a pink-orange sunrise with long shadows, crisp morning, bright white noon, warm afternoon, an
  orange golden hour, a red sunset, a purple dusk, the blue hour and blue moonlight; the colour grade follows the hour.

**Colour blocks, name plates and looking up (2026-11-21):**
- **The city starts grey.** The Static drained the colour: the map is cut into 2 km squares (home in the middle of the
  first one) and each square gets its colour back in three layers. 🏠 **Buildings** come back as you free places (liberate
  Tom Hearton's and groceries, beat metro guardians, walk into shops), 🛣️ **streets** (roads, pavements, furniture, decor)
  as you find the secret stashes, 🌳 **nature** (trees, parks, grass, water) as you bonk figments in the block; the sky
  follows the block you stand in. A ring of colour runs out from everything you free. All three full = **BLOCK RESTORED**
  (cash, XP, a rainbow). People, figments, cars, signs and pickups always keep their colour. The 🎨 chip (top right) and the
  phone app 🎨 Colour show what is left. Settings can switch it off. How it works: `docs/colour-blocks.md`.
- **Name plates**: every figment shows its name, level and a health bar over its head (champions blue, guardians gold, rares
  silver, outpost captains red, MEGA figments with what to do); the HUD bars are gone.
- **Look at the sky**: the camera tilts all the way up, so you can aim at seagulls, Wi-Fi wraiths, balloons and the sky whale.
- **Every weapon's numbers** (reach, arc, cooldown, hits, knock-back, stun, strength +, crit chance, defence, block +) are
  real game values, editable in Admin > Balance; the reach arc floats higher so the road doesn't hide it.

**For members:** the same game saved to the server (and still in the browser), the **Life** page (`#life`, home after sign-in):
level, money, net worth, stats, home, love & family, friends, businesses, blocks, stickers, the current mission and the diary.
A game played as a guest is kept when you sign up.

**For admins** (`#admin`; your admin email (App Secret `admin_emails`) becomes an admin on first sign-in):
- **Players:** every save with progress; hide a player from the leaderboard or reset a game name.
- **Map backup:** how many map tiles the server keeps, a size limit, and a button that copies 20 starter cities in advance.
- **Feedback inbox**, **Users**, **Demo data** (six demo players for the leaderboard).
- **Balance** (`#admin/balance`): a wiki of the game's characters and numbers, built from the game's own data and formulas:
  how you grow level by level (XP, health, your hit, how many hits a slime and a brute take, how many of their hits you
  survive, figments or missions to the next level), every figment (health, hit, speed, XP, spawn share, weaknesses, notes, and
  what it is like at a chosen level, weapon, armour and fitness), bosses (champions, metro guardians, rare monsters, MEGA
  figments, outposts), weapons (bonk weapons with real reach and damage per second, shooters with damage per ammo), powers and
  every other knob. Every number is editable: the tables recalculate at once; **Live test in my game** sends the changes to a
  game open in another tab of the same browser (only you); **Publish for everyone** saves them on the server (every new game
  uses them, the leaderboard's levels too) and keeps the last 12 versions to go back to.

## Map data

| Source | Used for |
|---|---|
| [OpenFreeMap](https://openfreemap.org) | zoom-14 vector tiles (OpenMapTiles schema): buildings, roads, parks, water, house numbers, named places. Free, no key, CORS open |
| [Mapterhorn](https://mapterhorn.com) | elevation tiles (Terrarium WebP, 512 px, zoom 15 where a country has detailed data, else lower): the hills. Free, no key, CORS open |
| IndexedDB `cityfuntime` | tiles already explored (streets and hills) |
| The app's own table `tiles` | the server's backup copy of every tile players loaded (server_code/Tiles.py), used when a service doesn't answer |
| [Nominatim](https://nominatim.org), fallback [Photon](https://photon.komoot.io) | the address typed on the move-in screen |

Data © OpenStreetMap contributors (ODbL), © OpenMapTiles; hills © Mapterhorn (open data, sources at mapterhorn.com/attribution, all
allow commercial use with credit). The credit is in the footer, the game's settings and the legal kit.

**If a map service closes:** each browser keeps what it explored (IndexedDB), and the server keeps a copy of every tile any player
loaded (they're copied automatically in small batches; the server fetches them itself). The game asks the server when a service
doesn't answer, so every neighbourhood someone has played keeps working; places nobody played yet would load without that data
(no hills: the world stays flat; no streets: empty). Admin > Map backup copies 20 starter cities ahead of time. Size limit:
3,000 MB by default (Admin > Map backup).

## Setting it up in Anvil (once)

1. In the Anvil editor: **Create app → Clone from GitHub**, and paste `https://github.com/arkulinskis/cityfuntime`.
2. **Users** service: email + password and "Continue with Google", sign-up allowed (already set in `anvil.yaml`; check it).
3. Open the app in the editor. If it shows a **Schema Mismatch** alert, choose **"The schema of the source code is correct"** so Anvil creates the tables.
4. **Run** it and sign up with **your admin email** (App Secret `admin_emails`) straight away (that account becomes the admin).
5. **Publish** (Publish → public URL, or your own domain).

## Ground textures

The animated figments (blobs, ghosts, the pigeon, the ninja bandit, the fish, the blue demon, the orc, the alien) are from Quaternius' [Ultimate Monsters](https://quaternius.com/packs/ultimatemonsters.html) pack (CC0, free for any use); `tools/monster_models.py` packs them into small GLB files.

The road, pavement, grass, woods, plaza, sand, path and wall textures are photos from [Poly Haven](https://polyhaven.com) (CC0, free for any use): asphalt_02, concrete_pavement, leafy_grass, forest_leaves_02, pavement_03, sand_01, grass_path_3, concrete_floor_01. `tools/ground_textures.py` downloads and prepares them. The clouds are cut out of three Poly Haven skies (CC0): kloofendal_48d_partly_cloudy_puresky, kloppenheim_06_puresky, overcast_soil_puresky (`tools/sky_clouds.py`); that idea, and the rings in puddles, come from the [threejs-game-rendering](https://github.com/marginsystems/threejs-game-rendering) skills (MIT; no code copied).

<!-- libraries:start -->
## Libraries and outside services

What this project uses besides its own code. Generated by `APP_MAKER/tools/libraries.py`; to change it, edit `APP_MAKER/libraries/catalog.py` and re-run the script.

| Name | How it gets in | Used here for |
|---|---|---|
| [three.js](https://threejs.org) r149 | Copied into the app | Draws 3D scenes in the browser: shapes, lights, cameras, textures and VR. |
| [Nominatim](https://nominatim.org) | Outside web service | OpenStreetMap's address search: turns an address into a map position, and back. |
| [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) | Outside web service | The free map pictures behind the Leaflet maps. |
| [OpenFreeMap](https://openfreemap.org) | Outside web service | Free vector map tiles: the shapes of streets, buildings, parks and water. |
| [Photon](https://photon.komoot.io) | Outside web service | A fast address search built on OpenStreetMap, good for "search as you type". |
| [Mapterhorn](https://mapterhorn.com) | Outside web service | Free elevation tiles for the whole world: how high the ground is, down to about 1 m detail in some countries. |
| [Arkvital music library (ArkMusic)](https://arkvital-media.addanapp.workers.dev) | Outside web service | Background music: the user's licensed Audiio tracks, streamed from our own Cloudflare R2 bucket by a small shared player. |
| [YouTube embeds](https://developers.google.com/youtube/player_parameters) | Outside web service | Plays a YouTube video inside the page (the privacy-friendlier youtube-nocookie address). |
| [Google Fonts](https://fonts.google.com) | Loaded from a CDN | Fredoka, Nunito |

**Built into the browser:** Canvas 2D, WebGL, Pointer Lock, Geolocation, Web Audio API, localStorage, Clipboard, File downloads (Blob), IndexedDB.

**Anvil platform:** Anvil, Anvil Data Tables, Anvil JS bridge (anvil.js), Anvil Secrets, Anvil Users, Anvil Email, Anvil Google service, Anvil HTTP, Anvil timezones (anvil.tz).

**Build and test tools (not shipped):** Kokoro text-to-speech, NumPy, PyTorch, SciPy, axe-core, Node.js, Headless Chrome (DevTools Protocol), PyYAML, Pillow, imageio-ffmpeg, glTF-Transform (slimming Actor Troop's characters for the game (tools/cast_models/slim_glb.mjs): 3-5 MB down to 0.7-1.9 MB each), meshoptimizer (the mesh simplifier inside slim_glb.mjs (cast models)).

<!-- libraries:end -->

## Working on it

Developer documentation: **[docs/dev/README.md](docs/dev/README.md)** (architecture, every engine module, testing,
deploy, AI review checklist). Working guide for Claude: `.claude/skills/cityfuntime/SKILL.md`. The folder is the Anvil app (native Anvil Forms; the 3D game is JavaScript in
`theme/assets`). In short:

```
python tools/check.py                            # anvil validate, JS syntax, asset hashes, server tests, design check → ALL CHECKS PASSED
python tools/assets.py                           # after editing anything in theme/assets (cache-busting hashes in anvil.yaml)
python -I tools/ui_test.py                       # the app in the Anvil App Server (Docker) + headless Chrome → ALL UI TESTS PASSED
node tools/live/content_check.mjs                # missions, items, weapons, monsters, shops: every reference checks out
python -I tools/live/game_test.py                # plays the 3D game for real (needs internet): missions, then street life
python -I tools/live/game_test.py --shots DIR    # pictures of the city by day, at dusk and at night
python -I tools/live/game_test.py --people DIR   # close-ups of the characters: you, passers-by in poses, the look editor
python -I tools/live/game_test.py --models DIR   # the 3D models up close: faces, silly extras, vehicles, trees, bushes, animals
python -I tools/live/game_test.py --long DIR     # the Character / Reputation / Achievements apps, a Legendary drop, a rare monster
python -I tools/live/game_test.py --monsters DIR # the 15 monster types, a metro guardian, a fight, loot gear on you
python -I tools/live/game_test.py --blocks       # a story per 2 km block
python -I tools/live/game_test.py --color        # colour blocks, name plates, looking up, weapon numbers
python -I tools/live/game_test.py --balance      # distance weapons, shooters in town, the reach arc, weaknesses, balance values, feet, light
git push origin master                           # the deploy: Anvil pulls master
```

## Project layout

```
theme/assets/cft-content.js   ALL the game content: stats, pickups, place kinds, items, weapons, rides, homes, businesses, crews, stickers,
                              cast, missions, monsters, street folk, flirting lines, pranks, street events, shop names and sign colours
theme/assets/cft-game.js      the rules: saves, missions engine, pickups, people, shops, homes, businesses, turf, time, interaction
theme/assets/cft-rpg.js       the long game: loot, talents, reputation, achievements, titles, rested XP, discovery, rare monsters
theme/assets/cft-fun.js       street life: monsters + weapons, strangers and sweethearts, street folk and the crown, pranks and chasers,
                              banana peels, trampolines, street events
theme/assets/cft-ui.js        HUD, dialogue, choices, phone apps, shop/business/home/bank/metro panels, dance-off, quiz, start screen
theme/assets/cft-trees.js     grows the trees and bushes (branches + leaf cards from leaf-cards.jpg, three levels of detail)
theme/assets/cft-world.js     the 3D city: tile streaming, buildings, roads, trees, sky, street furniture, parked cars, traffic lights,
                              shop signs, people, traffic, pigeons, monsters' and props' shapes, rides, day/night, minimap
theme/assets/cft-tiles.js     vector-tile decoder (protobuf/MVT) incl. named places (poi layer)
theme/assets/cft-kit.js       window.CFT: loads the engine on demand, save sync, plain JSON views for the Forms pages
theme/assets/cft-blocks.js    a story per 2 km block (+ cft-blocks-data.js: which missions live where)
theme/assets/cft-inside.js    rooms inside buildings (own scene, drawn instead of the city)
theme/assets/cft-home.js      your homes from the inside: seven rooms with what you own in them (tests: tools/live/hometest.js, --home)
theme/assets/cft-cinema.js    the cinemas: marquee, ticket window, hall with a real screen, three films
theme/assets/cft-color.js     colour blocks: 2 km squares that start grey and come back as you free them
theme/assets/cft-life.js      the five needs: chapters, how loud the figments get, calling somebody, the ending
theme/assets/cft-rogues.js    three more villains (Careful, Greener & Greener, Buzz) and the odd machines (text in cft-rogues-data.js)
theme/assets/cft-super.js     super powers that wear off, made better with character points
theme/assets/cft-payback.js   Percy Premium (too many wrecked cars), King Gnorbert (too many smashed gnomes), the gnome charge on G (text in cft-payback-data.js; tests: --payback)
theme/assets/cft-focus.js     super visibility: every creature photographed, time stops while you aim
theme/assets/cft-partner.js   what your sweetheart says about your exploits (lines in cft-payback-data.js)
theme/assets/cft-surprise.js  fourteen small surprises that happen near you
theme/assets/cft-story.js     the three villains: taken streets, the snail, scenes with decisions, endings (text in cft-story-data.js)
theme/assets/cft-foes.js      which figments you meet: the level ladder, introductions, neighbourhood crews, colours and sizes
theme/assets/cft-wiki.js      Admin > Balance: the wiki of characters and numbers, editable, live test + publish
theme/assets/three.min.js     three.js r149
client_code/    Layouts/Shell, Pages (Landing, Play, Life, Quests, Album, Ranks, Auth, Profile, Admin), Items, Dialogs, Components (Game, Bar),
                cft.py (the bridge to the engine), router.py, state.py, auth.py, legal.py
server_code/    Game.py (saves, leaderboard, admin players), Balance.py (published balance values), Tiles.py (map backup), DemoData.py, Accounts, Feedback, Admin, common,
                legal_server, seo_routes, SchemaCheck
tools/          check.py, assets.py, ui_test.py + ui/ (smoke, a11y, design), live/ (harness.py, game_test.py, gametest.js, funtest.js,
                content_check.mjs), testing/ (server tests)
```
