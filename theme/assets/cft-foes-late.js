/* City Fun Time: the figments of levels 310 to 400 (2026-12-31). The user: "Model and add more enemies to the game with
   progressive uncovering like before this time upto level 400."
   Ten kinds, one every ten levels, each a piece of the street that got up: modelled by tools/figments_late.py
   (theme/assets/mon-<kind>.glb). Data only: this file adds to cft-content.js (D.MONSTERS, D.FOES.ladder, names, lines,
   D.MOVES) and is read before the engine starts. The new types of attack (hands, safe, spot) live in cft-moves.js.

   D.FOE_MODELS[kind] = { h: height in metres (before W.CHAR_K), stand: the old built body it borrows until its model is in }
     -> cft-figures.js. Any other file may add rows to it too.
   D.KIND_CRY[kind] = [[seconds, 'c', from Hz, to Hz, length, wave, volume] | [seconds, 'n', length, volume, Hz, q], ...]: what
     you hear when it starts an attack (cft-moves.js cry). Voices, never a hit.
   Tests: the "late" blocks in tools/live/foestest.js (--foes) and movestest.js (--moves). */
(function () {
'use strict';
const D = window.CFT_DATA, X = D.FOES, V = D.MOVES;

// kind, level, row for D.MONSTERS (hp and atk are relative to you: the plow at 200 has 11 and 18), model
const LATE = [
  ['roller', 310, { n: 'Steamroller tortoise', e: '🐢', hp: 12.5, speed: 3.4, atk: 18, steal: [0, 0], coins: [22, 30], xp: 96, w: 1.2, r: 1.2, weak: { ice: 1.6, water: 1.3, fire: 0.4, bonk: 0.75, stomp: 0.7 } }, { h: 2.6, stand: 'cart' }],
  ['booth', 320, { n: 'Phone booth poltergeist', e: '☎️', hp: 12, speed: 5, atk: 18, steal: [0, 0], coins: [23, 32], xp: 102, w: 1.2, r: 0.85, weak: { spirit: 1.6, volt: 1.4, water: 0.8, earth: 0.8 } }, { h: 3, stand: 'bin' }],
  ['dish', 330, { n: 'Satellite dish owl', e: '🦉', hp: 11.5, speed: 5.2, atk: 18, steal: [0, 0], coins: [24, 34], xp: 108, w: 1.1, r: 0.9, fly: 2.4, weak: { shot: 1.5, ice: 1.4, volt: 0.5, earth: 0.5, stomp: 0.6 } }, { h: 2.4, stand: 'gargoyle' }],
  ['pipes', 340, { n: 'Bagpipe octopus', e: '🐙', hp: 13, speed: 4.4, atk: 18.7, steal: [0, 0], coins: [26, 36], xp: 116, w: 1.1, r: 1.1, weak: { shot: 1.5, fire: 1.4, water: 0.3, ice: 0.9 } }, { h: 2.9, stand: 'spider' }],
  ['escape', 350, { n: 'Fire escape mantis', e: '🦗', hp: 13.5, speed: 5.6, atk: 19.2, steal: [0, 0], coins: [28, 38], xp: 124, w: 1, r: 1.1, weak: { water: 1.6, stomp: 1.3, fire: 0.4 } }, { h: 3.2, stand: 'spider' }],
  ['lamp', 360, { n: 'Lamppost giraffe', e: '🦒', hp: 14, speed: 5.2, atk: 19.8, steal: [0, 0], coins: [30, 41], xp: 132, w: 1, r: 1, weak: { shot: 1.5, earth: 1.4, volt: 0.4, stomp: 0.8 } }, { h: 4.4, stand: 'brute' }],
  ['dumpster', 370, { n: 'Dumpster dragon', e: '🐉', hp: 15, speed: 4.8, atk: 20.4, steal: [0, 0], coins: [33, 45], xp: 142, w: 0.9, r: 1.35, weak: { water: 1.6, spirit: 1.2, fire: 0.3, bonk: 0.8 } }, { h: 3, stand: 'cart' }],
  ['clock', 380, { n: 'Clock tower knight', e: '🕰️', hp: 16, speed: 4.2, atk: 21, steal: [0, 0], coins: [36, 49], xp: 154, w: 0.9, r: 1.05, weak: { volt: 1.6, earth: 1.3, bonk: 0.75, spirit: 0.8 } }, { h: 3.9, stand: 'brute' }],
  ['tower', 390, { n: 'Water tower strider', e: '🚰', hp: 17, speed: 4.6, atk: 21.7, steal: [0, 0], coins: [40, 54], xp: 168, w: 0.8, r: 1.3, weak: { ice: 1.7, fire: 1.3, water: 0.3, bonk: 0.85 } }, { h: 4.6, stand: 'brute' }],
  ['landlord', 400, { n: 'The Landlord', e: '🏢', hp: 20, speed: 3.9, atk: 22.5, steal: [10, 30], coins: [60, 90], xp: 210, w: 0.8, r: 1.55, weak: { earth: 1.6, spirit: 1.4, bonk: 0.75, ice: 0.8 } }, { h: 5, stand: 'brute' }],
];
D.FOE_MODELS = D.FOE_MODELS || {};
D.LATE_FOES = LATE.map(a => a[0]);
for (const [k, lvl, row, model] of LATE) {
  for (const t of D.DMG_TYPES) if (row.weak[t[0]] == null) row.weak[t[0]] = 1;   // cft-content.js fills them in before this file is read
  row.lvl = lvl; D.MONSTERS[k] = row; D.FOE_MODELS[k] = model;
  if (!X.ladder.some(a => a[0] === k)) X.ladder.push([k, lvl]);
}

// ---- what a city calls them, what a street calls them, what they mutter
const C = D.CITY_MONSTERS;
Object.assign(C.montreal, { roller: 'Cône-Season Tortoise', booth: 'Allô-Allô Poltergeist', dish: 'Mount Royal Dish Owl', pipes: 'Plateau Bagpipe Octopus', escape: 'Spiral-Staircase Mantis', lamp: 'Old Port Lamppost Giraffe', dumpster: 'Ruelle Dumpster Dragon', clock: 'Clock Tower Knight of the Quay', tower: 'Rooftop Tank Strider', landlord: 'The First-of-July Landlord' });
Object.assign(C.newyork, { roller: 'Midtown Tortoise', booth: 'Last-Payphone Poltergeist', dish: 'Queens Rooftop Dish Owl', pipes: 'Parade-Day Octopus', escape: 'Walk-Up Fire Escape Mantis', lamp: 'Avenue Lamppost Giraffe', dumpster: 'Back-Alley Dumpster Dragon', clock: 'Grand Hall Clock Knight', tower: 'Rooftop Water Tower Strider', landlord: 'The No-Heat Landlord' });
Object.assign(C.paris, { roller: 'Périphérique Tortoise', booth: 'Cabine Poltergeist', dish: 'Rooftop Chimney Owl', pipes: 'Breton Bagpipe Octopus', escape: 'Service-Stairs Mantis', lamp: 'Quayside Lamppost Giraffe', dumpster: 'Grande Poubelle Dragon', clock: 'Station Clock Knight', tower: 'Château d\'Eau Strider', landlord: 'The Sixth-Floor-No-Lift Landlord' });
Object.assign(C.london, { roller: 'Ring Road Tortoise', booth: 'Red Box Poltergeist', dish: 'Council Block Dish Owl', pipes: 'Bridge Busker Octopus', escape: 'Mansion Block Mantis', lamp: 'Gaslight Giraffe', dumpster: 'Skip Dragon', clock: 'Quarter-Past Clock Knight', tower: 'Waterworks Strider', landlord: 'The Box-Room Landlord' });
Object.assign(C.riga, { roller: 'Cobblestone-Flattener Tortoise', booth: 'Old Town Poltergeist', dish: 'Balcony Dish Owl', pipes: 'Folk Festival Octopus', escape: 'Courtyard Ladder Mantis', lamp: 'Canal Lamppost Giraffe', dumpster: 'Courtyard Dumpster Dragon', clock: 'Laima-Hour Clock Knight', tower: 'Āgenskalns Tower Strider', landlord: 'The Stove-Heating Landlord' });
Object.assign(C.tokyo, { roller: 'Night Works Tortoise', booth: 'Green Payphone Poltergeist', dish: 'Danchi Dish Owl', pipes: 'Harbour Bagpipe Octopus', escape: 'Zigzag Stairs Mantis', lamp: 'Neon Street Giraffe', dumpster: 'Sorted-Rubbish Dragon', clock: 'Last-Train Clock Knight', tower: 'Rooftop Tank Strider', landlord: 'The Key-Money Landlord' });
Object.assign(D.MONSTER_LOCAL, {
  roller: ['Steamroller Tortoise', 'Hot Asphalt Tortoise', 'Road Works Tortoise', 'The Slow Flattener'], booth: ['Phone Booth Poltergeist', 'Wrong Number Ghost', 'Collect Call Spook', 'The Operator'],
  dish: ['Satellite Dish Owl', 'Channel-Hopping Owl', 'Rooftop Screecher', 'Free Trial Owl'], pipes: ['Bagpipe Octopus', 'Eight-Armed Piper', 'Tartan Squeezer', 'The Loud Uncle'],
  escape: ['Fire Escape Mantis', 'Ladder Mantis', 'Third-Floor Mantis', 'Balcony Creeper'], lamp: ['Lamppost Giraffe', 'Night-Light Giraffe', 'Corner Giraffe', 'The Long Glow'],
  dumpster: ['Dumpster Dragon', 'Alley Dragon', 'Tuesday Pick-Up Dragon', 'Sir Smells-a-Lot'], clock: ['Clock Tower Knight', 'Sir Tick-Tock', 'The Punctual Knight', 'Knight of the Late Bell'],
  tower: ['Water Tower Strider', 'Leaky Strider', 'Rooftop Wader', 'The Big Drip'], landlord: ['The Landlord', 'Mr. Rent-Is-Due', 'The Building Itself', 'No-Pets Landlord'],
});
Object.assign(D.KIND_LINES, {
  roller: ['I was here in 1974. Still not done.', 'Flat is a lifestyle.', 'Fresh asphalt. Do not step. Too late.', 'Slow down. I did.', 'Nice road. I will fix that.'],
  booth: ['It\'s for you.', 'Please hold.', 'Who still remembers a number?', 'All our ghosts are busy.', 'Reverse the charges!'],
  dish: ['Hoo is watching this channel?', 'Four hundred channels. Nothing on.', 'Hoo touched the antenna?', 'Turn left a bit. More. BACK.', 'No signal. Only owl.'],
  pipes: ['Everybody loves this one.', 'It is SUPPOSED to sound like that.', 'Encore? You are welcome.', 'Eight arms, one song.', 'I practise at six a.m.'],
  escape: ['Mind the last step.', 'I heard you had a barbecue.', 'Only in case of fire. Or lunch.', 'My plants are watching you.', 'Down is quicker.'],
  lamp: ['I saw where you hid that.', 'Lovely evening. Stand still.', 'Have you seen this cat?', 'The view is great up here.', 'Lights on, everyone!'],
  dumpster: ['Pick-up day is TUESDAY.', 'That is not recyclable.', 'I hoard. It is mostly bananas.', 'You smell nice. We can fix that.', 'Feed me your junk mail.'],
  clock: ['You are LATE.', 'Have at thee, at half past!', 'My hour has come. It does that.', 'En garde! Tick.', 'Time to duel. Exactly time.'],
  tower: ['Do not lean on the ladder.', 'Drip. Drip. Drip.', 'I am very full of feelings.', 'Somebody left a tap on. It was me.', 'Puddle season!'],
  landlord: ['Rent is due.', 'It has CHARACTER. That is the mould.', 'The heating works. In summer.', 'No pets. No drums. No joy.', 'You will not see that deposit again.'],
});
// the ones that may guard a tower or an outpost, once you have reached them (cft-foes V.guardians)
Object.assign(D.GUARDIANS, { pipes: 'Piper of the Eight Arms', dumpster: 'Old Tuesday, the Alley Dragon', clock: 'Sir Quarter-Past', landlord: 'The Owner of the Whole Block' });

// ---- voices
D.KIND_CRY = Object.assign(D.KIND_CRY || {}, {
  roller: [[0, 'c', 95, 70, 0.5, 'sawtooth', 0.09], [0.3, 'c', 880, 870, 0.12, 'square', 0.025], [0.55, 'c', 880, 870, 0.12, 'square', 0.025]],   // a diesel cough, beep beep
  booth: [[0, 'c', 1150, 1100, 0.07, 'square', 0.03], [0.09, 'c', 1400, 1350, 0.07, 'square', 0.03], [0.18, 'c', 1150, 1100, 0.07, 'square', 0.03], [0.27, 'c', 1400, 1350, 0.07, 'square', 0.03]],   // ring ring
  dish: [[0, 'c', 390, 330, 0.2, 'sine', 0.13], [0.24, 'c', 360, 270, 0.42, 'sine', 0.13], [0.55, 'n', 0.18, 0.05, 3200, 2]],   // hoo-hooo and a crackle
  pipes: [[0, 'c', 117, 116, 0.9, 'sawtooth', 0.05], [0.1, 'c', 466, 470, 0.3, 'sawtooth', 0.035], [0.4, 'c', 587, 523, 0.45, 'sawtooth', 0.035]],   // the drone, then the tune
  escape: [[0, 'c', 1900, 2500, 0.05, 'square', 0.03], [0.08, 'c', 1900, 2500, 0.05, 'square', 0.03], [0.16, 'c', 700, 1500, 0.35, 'triangle', 0.05]],   // chitter, then a rusty creak
  lamp: [[0, 'c', 120, 122, 0.45, 'square', 0.02], [0.12, 'c', 300, 520, 0.35, 'triangle', 0.09]],   // the hum of a bulb and a long moo
  dumpster: [[0, 'c', 140, 60, 0.7, 'sawtooth', 0.12], [0.05, 'n', 0.6, 0.12, 420, 0.7]],   // a growl out of a tin box
  clock: [[0, 'c', 1319, 1310, 0.35, 'triangle', 0.08], [0.25, 'c', 1047, 1040, 0.35, 'triangle', 0.08], [0.5, 'c', 784, 778, 0.7, 'triangle', 0.09]],   // three notes of a chime
  tower: [[0, 'c', 220, 430, 0.14, 'sine', 0.12], [0.16, 'c', 260, 520, 0.14, 'sine', 0.12], [0.32, 'c', 180, 340, 0.3, 'sine', 0.13]],   // glug, glug, gluuug
  landlord: [[0, 'n', 0.09, 0.1, 5200, 3], [0.12, 'n', 0.09, 0.1, 6100, 3], [0.25, 'c', 150, 92, 0.6, 'sawtooth', 0.1]],   // keys, then "ahem"
});

// ---- attacks. Types and numbers: the header of D.MOVES in cft-content.js; new: hands, safe, spot, charge's trail (cft-moves.js)
V.heavy.push('roller', 'pipes', 'lamp', 'dumpster', 'clock', 'tower', 'landlord');
Object.assign(V.kinds, {
  roller: ['steamroll', 'drumdrop', 'hotasphalt', 'shellspin'], booth: ['ringring', 'wrongnumber', 'cordwhip', 'pleasehold'],
  dish: ['signalstar', 'owldive', 'nosignal', 'channelhop'], pipes: ['skirl', 'droneshake', 'tentaclestar', 'inkbag'],
  escape: ['ladderdrop', 'mantispounce', 'scissorcut', 'potrain'], lamp: ['spotlight', 'necksweep', 'bulbtoss', 'gallop'],
  dumpster: ['trashfire', 'bagtoss', 'lidslam', 'tailswipe'], clock: ['clockhands', 'midnight', 'longhand', 'gearspin'],
  tower: ['floodgate', 'bootstomp', 'spouts', 'bigsplash'], landlord: ['houserules', 'rentday', 'eviction', 'stoopstomp', 'notices'],
});
Object.assign(V.list, {
  // the tortoise is slow until it rolls; the lane it flattened stays sticky for a while
  steamroll: { t: 'charge', d: [4, 18], tell: 1.1, len: 22, w: 2.4, speed: 19, trail: 3.5, mul: 1.5, push: 14, rest: 1.8, say: ['Mind your toes!', 'Coming through. Eventually.'] },
  drumdrop: { t: 'leap', d: [2, 9], tell: 1.0, r: 2.8, air: 0.6, h: 2.2, wave: 11, v: 8.5, mul: 1.2, rest: 1.6 },
  hotasphalt: { t: 'lob', d: [5, 17], tell: 0.65, shots: 4, spread: 3.4, r: 1.9, fly: 1.05, arc: 6, e: '⚫', boom: '♨️', goo: 4.5, mul: 0.8, say: ['Fresh asphalt!'] },
  shellspin: { t: 'spin', d: [0, 6], tell: 0.85, r: 1.9, speed: 6, secs: 2.8, mul: 0.95, push: 10 },
  // the booth rings, hangs up on you, and rings behind you
  ringring: { t: 'stamp', d: [0, 9], tell: 0.8, hue: 'jump', R: 12, v: 9.5, n: 3, again: 0.5, mul: 0.9, rest: 1.4, say: ['RING RING!'] },
  wrongnumber: { t: 'blink', d: [3, 16], tell: 0.6, after: 0.95, r: 2.2, e: '☎️', pop: 'IT\'S FOR YOU!', n: 2, again: 0.8, mul: 1, rest: 1.3 },
  cordwhip: { t: 'sweep', d: [0, 5.5], tell: 0.9, r: 4.4, hue: 'roll', e: '➰', mul: 1.1, push: 7, rest: 1.1 },
  pleasehold: { t: 'freeze', d: [0, 13], tell: 1.1, r: 13, secs: 1.15, hue: 'still', look: 'PLEASE HOLD!', mul: 1.2, rest: 1.6, say: ['Please hold!'] },
  // the owl swivels, beams, and drops on you out of the sky
  signalstar: { t: 'rays', d: [0, 11], tell: 0.95, rays: 6, star: true, gapA: 1.0472, len: 12, w: 1.5, e: '📡', n: 2, again: 0.7, mul: 1.1, push: 5, rest: 1.3 },
  owldive: { t: 'leap', d: [2, 15], tell: 0.65, r: 2.3, air: 0.45, hang: 0.9, h: 8, mul: 1.3, rest: 1.5, say: ['HOO!'] },
  nosignal: { t: 'closing', d: [2, 14], tell: 0.95, r: 6, v: 7.5, e: '📺', mul: 1.2, rest: 1.5, say: ['NO SIGNAL!'] },
  channelhop: { t: 'blink', d: [4, 16], tell: 0.5, after: 0.8, r: 2.2, e: '📺', pop: 'CHANNEL TWO!', mul: 1.1, rest: 1.2 },
  // the octopus plays: push, stamp, eight arms, ink
  skirl: { t: 'cone', d: [0, 10], tell: 0.9, r: 9.5, arc: 65, e: '🎶', snd: 'honk', mul: 0.8, push: 17, rest: 1.2, say: ['And a-ONE!'] },
  droneshake: { t: 'stamp', d: [0, 10], tell: 0.85, hue: 'jump', R: 13, v: 9, n: 3, again: 0.6, mul: 0.95, rest: 1.5 },
  tentaclestar: { t: 'rays', d: [0, 8], tell: 1.0, rays: 8, star: true, gapA: 0.7854, len: 9, w: 1.25, e: '🐙', n: 2, again: 0.7, mul: 1.1, push: 5, rest: 1.3 },
  inkbag: { t: 'lob', d: [4, 16], tell: 0.6, shots: 5, spread: 3.8, gap: 0.11, r: 1.8, fly: 1.0, arc: 7, e: '🟣', boom: '🖤', goo: 4, mul: 0.75 },
  // the mantis: ladders are long, scissors are quick
  ladderdrop: { t: 'rays', d: [2, 13], tell: 0.7, rays: 1, len: 15, w: 1.9, e: '🪜', n: 3, again: 0.7, mul: 1.1, push: 6, rest: 1.3, say: ['LADDER!'] },
  mantispounce: { t: 'leap', d: [3, 14], tell: 0.6, r: 2.2, air: 0.45, hang: 0.6, h: 6, n: 2, again: 0.7, mul: 1, rest: 1.4 },
  scissorcut: { t: 'rays', d: [0, 7], tell: 0.75, rays: 2, gapA: 0.4, len: 8.5, w: 2.1, e: '✂️', n: 2, again: 0.65, mul: 1.15, push: 6, rest: 1.1 },
  potrain: { t: 'lob', d: [5, 17], tell: 0.6, shots: 5, spread: 3.8, r: 1.7, fly: 1.05, arc: 8, e: '🌷', boom: '🌱', mul: 0.8, say: ['Watch the plants!'] },
  // the giraffe's lamp hunts you across the street: keep moving
  spotlight: { t: 'spot', d: [3, 16], tell: 0.9, r: 2.3, speed: 5, secs: 3.2, every: 0.8, mul: 0.6, rest: 1.6, say: ['Lights, please!', 'There you are!'] },
  necksweep: { t: 'sweep', d: [0, 6.5], tell: 0.95, r: 5.2, hue: 'roll', e: '💡', mul: 1.2, push: 10, rest: 1.2 },
  bulbtoss: { t: 'lob', d: [5, 18], tell: 0.55, shots: 4, spread: 3, gap: 0.2, r: 1.8, fly: 0.95, arc: 5, e: '💡', boom: '✨', mul: 0.85 },
  gallop: { t: 'charge', d: [4, 16], tell: 0.8, len: 16, w: 1.4, speed: 21, n: 2, again: 0.7, mul: 1.2, push: 11, rest: 1.5 },
  // the dragon
  trashfire: { t: 'cone', d: [0, 10], tell: 1.0, r: 10, arc: 58, e: '🔥', mul: 1.35, push: 6, rest: 1.5, say: ['BUUURP!'] },
  bagtoss: { t: 'lob', d: [5, 18], tell: 0.6, shots: 5, spread: 4, gap: 0.13, r: 2, fly: 1.05, arc: 7, e: '🗑️', boom: '🍌', goo: 3.5, mul: 0.85, say: ['Take it OUT!'] },
  lidslam: { t: 'leap', d: [2, 12], tell: 0.95, r: 3.1, air: 0.65, h: 4, wave: 13, v: 9.5, mul: 1.3, push: 6, rest: 1.7 },
  tailswipe: { t: 'sweep', d: [0, 5.5], tell: 0.85, r: 4.6, hue: 'jump', e: '🍌', n: 2, again: 0.7, mul: 1.05, push: 7, rest: 1.1 },
  // the knight: its two hands go round the dial and you are standing on it
  clockhands: { t: 'hands', d: [0, 9], tell: 1.1, len: 10.5, len2: 7, w: 1.5, turn: 1.9, turns: 1.25, hue: 'jump', mul: 1.05, push: 5, rest: 1.7, say: ['Round we go!', 'Time FLIES!'] },
  midnight: { t: 'closing', d: [2, 14], tell: 0.95, r: 6.4, v: 7.8, n: 2, again: 0.7, e: '🔔', mul: 1.15, rest: 1.6, say: ['MIDNIGHT!'] },
  longhand: { t: 'rays', d: [0, 11], tell: 0.85, rays: 1, len: 13, w: 2.5, e: '🗡️', n: 2, again: 0.65, mul: 1.35, push: 9, rest: 1.3, say: ['En garde!'] },
  gearspin: { t: 'lob', d: [5, 18], tell: 0.6, shots: 5, spread: 3.8, gap: 0.12, r: 1.9, fly: 1.0, arc: 6, e: '⚙️', mul: 0.9 },
  // the tower lets it all out
  floodgate: { t: 'wall', d: [4, 17], tell: 1.1, w: 17, gap: 3.3, len: 22, v: 10, n: 2, again: 0.75, e: '🌊', mul: 1.25, push: 11, rest: 1.7, say: ['FLOODGATES!'] },
  bootstomp: { t: 'stamp', d: [0, 10], tell: 0.85, hue: 'jump', R: 14, v: 9.5, n: 3, again: 0.6, mul: 1, rest: 1.5, say: ['Puddle season!'] },
  spouts: { t: 'rays', d: [0, 12], tell: 0.95, rays: 5, gapA: 0.38, len: 13.5, w: 1.5, e: '💦', n: 2, again: 0.7, mul: 1.15, push: 9, rest: 1.3 },
  bigsplash: { t: 'lob', d: [5, 19], tell: 0.65, shots: 5, spread: 4, r: 2.2, fly: 1.1, arc: 8, e: '💧', boom: '💦', goo: 4, mul: 0.9 },
  // the Landlord has rules: the whole street is his, except the doormats
  houserules: { t: 'safe', d: [0, 12], tell: 2.1, lock: 0.2, r: 12, mats: 3, matR: 1.5, hue: 'safe', mul: 1.35, push: 12, rest: 1.9, say: ['WIPE YOUR FEET!', 'HOUSE RULES!'] },
  rentday: { t: 'closing', d: [2, 14], tell: 0.95, r: 6.6, v: 8, n: 2, again: 0.7, e: '💸', steal: true, mul: 1.1, rest: 1.6, say: ['RENT DAY!'] },
  eviction: { t: 'cone', d: [0, 10], tell: 1.0, r: 9.5, arc: 70, e: '🚪', mul: 1.2, push: 20, rest: 1.4, say: ['EVICTED!'] },
  stoopstomp: { t: 'leap', d: [2, 13], tell: 0.95, r: 3.3, air: 0.65, hang: 0.5, h: 6, wave: 14, v: 9.5, mul: 1.35, rest: 1.8 },
  notices: { t: 'lob', d: [5, 19], tell: 0.6, shots: 6, spread: 4.2, gap: 0.1, r: 1.8, fly: 1.05, arc: 7, e: '📄', boom: '💸', mul: 0.85, say: ['Final notice!'] },
});
})();
