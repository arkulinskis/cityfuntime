/* cft-tower-data.js (2027-01-01): words and numbers for cft-tower.js, the Tower. The user: "it can be a massive tower where every achievement is a
   purchasable floor. cost(n) = 100,000 x 1.035^(n-1) ... Each floor has a texture around it matching the achievement, as well as windows. It can be
   weird and funky." Since 2027-01-02 (the user): 1 million each for the first 10 floors, 2 for the next 10, 3 for the next 10 and so on. Only data: the pages outside the game load it too.
     LOOK['category:id' or id] = 'pattern colourA colourB window extra corner'
       pattern   cft-tower.js PAT (what the wall is made of)          window   sq tall arch port heart star dia slit tv egg cross odd
       extra     cft-tower.js EXTRA (what sticks out of it)            corner   a street thing on the corner balconies (W.DECOR_KINDS), - = none
   An achievement without a row gets its category's look (CAT) with colours of its own: a new one is a new floor by itself. */
(function () {
'use strict';
const D = window.CFT_DATA;
const T = D.TOWER = {
  price: 1e6, tier: 10, H: 3.4, W: 14, legs: 5, near: 170,
  marks: [[10, '💡', 'A belt of lights winds up the whole Tower'], [25, '🦆', 'A very large duck moves in and circles the top'], [50, '🎆', 'Fireworks over the roof, every night'], [75, '💎', 'A ring of crystals floats round the crown'], [100, '🏆', 'The cup on the roof is now the size of a house']],
  CAT: {
    'Growing up': 'rays ffd166 f78c3b arch lights sunflower', Exploration: 'map f3e3c3 4f9d8a port bunting planter', Monsters: 'scales 6fbf4a 2f6b3a tv teeth mushroom', Loot: 'gems 7b61ff 3b2a7a dia lights crystal',
    People: 'hearts ff9fb5 e0436b heart awning balloons', Shenanigans: 'dots ffe45c ff5c8a odd bunting donut', Story: 'paper fff3d6 b5813e tall awning boxplanter', Business: 'bills bfe3c0 2f7d4f sq awning vend',
    Reputation: 'rays ffe9a8 c2410c arch lights statue', Chaos: 'splat 8b5cf6 22d3ee odd pipes flamingo', Stunts: 'check ffffff 1f2937 sq fins cones', Campaign: 'zig 38bdf8 1e3a8a dia teeth gnome', 'Open air': 'clouds a9dcff ffffff port hedge planter', 'Build & Destroy': 'brick c8643c 7a3520 cross pipes crates',
  },
  LOOK: {
    lv5: 'dots ffe08a f59e0b arch bunting planter', lv10: 'tiles f6c177 c2703d sq awning boxplanter', lv20: 'stars 3a4fa8 ffe27a star lights sunflower', lv30: 'marble f4efe6 b08d57 tall fins statue2',
    st10: 'map f6ead0 e07a5f port bunting planter', st50: 'map 2f3e63 ffd166 sq lights meter', st150: 'map ead7ae 2a9d8f port awning bikes', st400: 'globe 2b9fd9 57b65f port lights fountain',
    'Exploration:bl10': 'blocks ffb4a2 6d6875 sq awning planter', bl40: 'skyline 1d3557 ffd166 slit lights news', bo3: 'flags ffffff e63946 sq bunting bollards', bo8: 'rainbow ffffff 6b4eff arch bunting balloons', ch10: 'planks a8642c ffd24a cross lights crates',
    m1: 'splat b9f28a 3fa34d tv teeth mushroom', m25: 'scales 7fd1ae 2a6f5c port teeth bags', m100: 'zig e85d4a 5c1a1a slit teeth statue3', m500: 'stars 1b1440 b9a6ff dia teeth statue', r1: 'eyes 3d3462 f9f871 tv lights crystal', rall: 'eyes 7a1f3d ffc857 tv fins crystal', boss: 'drips 9be15d 2b7a3d egg teeth duckbig',
    l3: 'gems 3b82f6 1e3a8a dia lights crystal', l4: 'gems a855f7 4c1d95 dia lights crystal', l5: 'flames ffb020 d9480f dia fins donut', l100: 'pockets b08968 6f4e37 sq awning bags', junk: 'receipts fdfdf7 9aa5b1 sq pipes bags',
    f1: 'hearts ffd6e0 ff5c8a heart awning balloons', f5: 'hearts ff5c8a fff0f3 heart bunting balloons', d10: 'roses ffe5ec c9184a arch hedge boxplanter', j10: 'dots fff3b0 e63946 odd bunting donut', h10: 'eggs fff1d0 f4a259 egg awning cart', crown: 'damask 7b1e3a f2c14e arch lights statue', fr10: 'faces bde0fe ff8fab port awning couch', wed: 'damask fffaf3 f3c6d3 heart lights balloons',
    p5: 'dots a0e426 7209b7 odd bunting potty', e10: 'zig ffe066 ff6b35 odd fins barrier', sl25: 'bananas ffe135 e0a800 odd hedge flamingo', 'Shenanigans:bo25': 'spiral ff99c8 a9def9 port pipes mushroom', ufo: 'stars 10243e 7cffcb port lights mushroom', ev25: 'stripes ffffff e63946 arch bunting balloons',
    q25: 'paper fff6dc c08552 tall awning boxplanter', q85: 'books 7f4f24 e9c46a tall fins couch', q165: 'laurel f7f3e3 588157 arch lights statue2',
    b1: 'lemons fff59d f9a825 arch awning vend', b15: 'bills d8f3dc 1b4332 tall lights statue', t10: 'splat f72585 4cc9f0 odd pipes aframe', w100k: 'gold ffd54a b8860b sq lights donut',
    rep1: 'hatch d0ebff 1c7ed6 sq awning boxplanter', ex1: 'laurel fff4d6 b8860b arch fins statue3', ex5: 'damask 4a1d6e ffd166 star lights statue', tal: 'leaves 2d6a4f b7e4c7 arch hedge planter', rest: 'clouds cddafd 6c7fd8 slit hedge couch', sets7: 'cards ff8fa3 3a86ff sq bunting piano',
    aura1: 'waves f9c6ff 7b2cbf slit lights couch', aura2: 'stars 240046 ff9e00 port lights crystal', 'Chaos:rankS': 'spiral 00bbf9 5a189a port pipes donut', rankSSS: 'flames ff006e 3a0ca3 odd teeth statue3', dex6: 'film 2b2d42 edf2f4 tv fins flamingo', dex20: 'film 9d0208 ffd60a tv lights duckbig', farts: 'bubbles d9ed92 76a04a port pipes potty', hoops: 'rings caf0f8 0077b6 port bunting floatring', shots: 'target ffffff d62828 port fins barrier',
    reflect: 'arrows 90e0ef 03045e dia fins meter', pinatas: 'fringe ff5d8f ffd60a odd bunting donut', gnomes: 'mushrooms 95d5b2 d00000 arch hedge gnome', stunt1: 'check ffffff 111827 sq bunting cones', stunt50: 'speed d62828 ffffff slit fins cones', fire1: 'flames ffba08 d00000 port teeth cones', fire30: 'lava 370617 ff7b00 port teeth statue3',
    flips10: 'arrows ffe5d9 f3722c dia fins bollards', rolls10: 'spiral 43aa8b f9f871 port pipes floatring', eyes5: 'target fff8f0 1d4ed8 port lights barrier', loops10: 'rings fef3c7 b91c1c port pipes cones', drifts25: 'tyres 6b7280 f3f4f6 slit fins barrier', close25: 'speed 4f9ddb 1f2937 slit fins meter', wipe10: 'hatch ffd400 1f1f1f odd pipes cones',
    nosy3: 'eyes ede0d4 7f5539 slit awning bags', nosy15: 'hatch b08968 3e2723 slit lights news', 'Campaign:fires10': 'waves ff6b6b c1121f cross pipes barrier', foes8: 'faces d8f3dc 40916c tv awning cart', foes25: 'paws ffd8a8 a4582a tv hedge bigcat', tints10: 'rainbow ffffff ff7aa2 dia bunting balloons', foes35: 'blocks ffd43b e8590c tv pipes crates', foesall: 'books 264653 e9c46a tall lights statue2', tintsall: 'splat ffffff ff006e odd bunting flamingo',
    mega1: 'scales 2a9d8f 14453d tv teeth duckbig', mega5: 'skyline 7f1d1d fbbf24 tv teeth statue3', zaps: 'bolts 1d2d6b ffe14d dia lights crystal', walls: 'arrows e0fbfc 3d5a80 sq fins bikes', 'Campaign:chain5': 'rings ffc8dd cdb4db port bunting mushroom',
    climb100: 'holds e9c9a0 bc6c25 odd hedge planter', glide60: 'bats 2f2f4f f2c14e arch fins floatduck', pdodge10: 'speed 80ffdb 5390d9 slit fins floatring', views5: 'waves c7d2fe 3f37c9 tv pipes meter', roofs3: 'flamingos bdf3e0 ff5c9a arch hedge flamingo', roofs10: 'tiles c8553d 6b2d1c dia awning flamingo', arcs10: 'circuit 0b3d2e 52f2a5 sq lights crystal',
    wreck1: 'cracks d9cfc1 6b5b4b odd pipes crates', wreck50: 'bricks b23a2e f2e3c9 odd pipes barrier', 'Build & Destroy:chain5': 'dominoes 22252e f8f9fa sq fins bollards', built1: 'planks e3b778 9c6b30 cross awning crates', built200: 'blocks 4cc9f0 f72585 sq pipes crates', tower12: 'ruler ffe680 2b2b2b sq fins planter', cannon10: 'stripes fff3e0 d00000 port bunting floatduck', raid1: 'bricks 8d99ae 2b2d42 slit fins barrier', raid5: 'bolts 343a5e 9bf6ff slit lights meter',
    taxman1: 'receipts fff9e6 8c2f39 sq awning cabinet', giver1: 'soup ffe3c0 d9622b port awning terrace', giver2: 'hearts ffd9c7 e76f51 heart lights fountain', taxman3: 'hats efe6dd 2b2b33 tall fins statue2',
    floor1: 'bricks ffd9a0 b5651d arch bunting crates', floor25: 'skyline 264e86 ffe8b0 slit lights duckbig', floor100: 'gold fff1b8 a8791f star lights statue', parade1: 'flags fff7e0 ff5c8a arch bunting balloons', parade10: 'stripes 7b2cbf ffd60a star bunting bigcat',
  },
  // what you read and hear (G.tower)
  T: {
    drop: ['DOINK!', 'KA-PLONK!', 'THUD!', 'BOOMF!', 'CLONK!', 'WHUMP!'], ring: 'Put the Tower here 🏗️', far: 'It will land as soon as you are near enough to see it.', none: 'Nothing for sale right now. Earn an achievement and its floor turns up here.',
    poor: 'That floor costs {c}. You have {h}, with the bank.', up: '🛗 Up to the roof', down: '🛗 Down to the street', call: '🛗 Take the lift to the roof', place: '🏗️ Look around, then press E where the Tower should stand. Esc: not now.', walk: 'The Tower picks up its shoes and walks over.',
  },
};
D.RPG.ACH.push(
  { id: 'floor1', cat: 'Build & Destroy', e: '👟', n: 'A Foot in the Door', d: 'Buy the first floor of your Tower', k: 'floors', c: 1, pts: 10 },
  { id: 'floor25', cat: 'Build & Destroy', e: '🏢', n: 'Going Up', d: 'Own 25 floors of your Tower', k: 'floors', c: 25, pts: 25 },
  { id: 'floor100', cat: 'Build & Destroy', e: '🗼', n: 'Head in the Clouds', d: 'Own 100 floors of your Tower', k: 'floors', c: 100, pts: 50, title: 'the Very Tall' },
  { id: 'parade1', cat: 'People', e: '🎺', n: 'So That Is What You See', d: 'Give your first parade', k: 'parades', c: 1, pts: 25, title: 'the Imaginative' },
  { id: 'parade10', cat: 'People', e: '🎪', n: 'The City Claps Along', d: 'Give 10 different parades', k: 'parades', c: 10, pts: 50 });

// ------------------------------------------------------------------------------------------ the mission
Object.assign(D.CAST, {
  vera: { n: 'Vera Plumb', e: '📐', role: 'Architect. Nothing she built has ever fallen over. Some of it sat down', body: 'w13', look: { wild: 13, dye: -1, skin: 0xc98f66, hair: 0x2a2024, shirt: 0xf2b134, pants: 0x2f3e63, glasses: true }, likes: [] },
});
T.MISSION = { id: 'c7-tower', ch: 7, title: 'Above Your Means', giver: 'vera', at: 'park', req: { m: ['c7-plan'], lvl: 12 }, intro: [
  'You! You are the one who does things! I have a list. Somebody bonked a monster. Somebody fell off a roof on purpose. It was you every time!',
  'And where do you keep it all? In your PHONE. A little picture of a cup. That is not a cup. That is a sticker of a cup.',
  'I build floors. One for each thing you have done. Each with its own wallpaper, on the OUTSIDE.',
  'They do not match. I asked them to match. They said no.',
  'And then you stand on top of everything you ever did, and you look down. That is what it is for.',
], steps: [
  { do: 'choice', who: 'vera', at: 'here', text: 'Ask Vera what it costs 📐', say: [
    'The first floor is one million dollars. That includes the land. And four shoes.',
    'Yes, shoes. A tower that has no shoes cannot stand on a hill, or a road, or somebody\'s garage. Mine stands anywhere.',
    'The first ten floors cost a million each. The next ten cost two million each. Then three. It is further to carry.',
  ] },
  { do: 'story', act: 'towersite', text: 'Choose a place for your Tower, anywhere you like 🏗️ ($1,000,000, land and shoes included)', n: 1 },
  { do: 'story', act: 'towerride', text: 'Take the lift up to the roof 🛗', n: 1 },
], outro: [
  'Look at it! It is standing! I never know until they do.',
  'Every achievement is a floor now. You find them in your phone, under Tower. When you have bought them all, you will need a coat up here.',
  'And if you ever want it somewhere else, just tell it. It has the shoes.',
], reward: { xp: 1500, happy: 20, stats: { smarts: 1 } } };
const at = D.MISSIONS.findIndex(q => q.id === 'c7-tycoon'); D.MISSIONS.splice(at < 0 ? D.MISSIONS.length : at, 0, T.MISSION);
})();
