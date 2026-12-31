// City Fun Time: the figments of level 210 to 300 (2026-12-31). The user: "Model and add more enemies to the game with
// progressive uncovering like before, this time up to level 400." Ten kinds, one every ten levels; the ones after 300 live in a
// file of their own. Loaded after cft-content.js: it adds to D.MONSTERS, D.FOES.ladder, D.MOVES and the word lists, so the
// ladder, the phone, the wiki, the guardians and the MEGAs know them like any other kind. Models: tools/figments_mid.py.
//   model  { h: metres tall before `size`, like: the old built body that stands in until its model is loaded } (cft-figures.js)
//   gait   how it moves when it comes for you (cft-foes.js stride / sway, all optional): weave [metres, times a second] side to
//          side · pulse [times a second, 0..1] it goes in bursts · orbit (degrees) comes in on a curve · shy = x its speed while you
//          look straight at it (away: x `bold`) · bob [metres, times a second] · lean (radians) · turn (rad/s it spins) · yaw (a
//          crab: degrees it walks turned away)
//   voice  its own sounds (cft-foes.js voice): notes played one after the other: [from Hz, to Hz, seconds, wave, loudness] or
//          ['n', seconds, loudness, Hz, q] for noise. atk = an attack begins, say = it mutters, out = beaten
//   weak   x damage per type; the nine of D.DMG_TYPES, 1 when not named
(function () {
  const D = window.CFT_DATA;
  const K = {
    // a rental scooter that threw its last rider and liked it: swerves in, bucks three times
    scoot: { n: 'Scooter Bronco', e: '🛴', hp: 6, speed: 6.6, atk: 13, steal: [0, 0], coins: [10, 15], xp: 82, w: 2.4, lvl: 210, r: 0.75, model: { h: 1.95, like: 'cart' },
      weak: { volt: 1.6, water: 1.3, ice: 1.3, shot: 1.1, bonk: 0.9, earth: 0.8 }, gait: { weave: [2.4, 0.75], lean: 0.42 },
      voice: { atk: [[520, 1500, 0.12, 'sawtooth', 0.05], [900, 260, 0.22, 'sawtooth', 0.04]], say: [[1320, 1320, 0.07, 'square', 0.025], [990, 990, 0.09, 'square', 0.025]], out: [[1200, 90, 0.6, 'sawtooth', 0.05]] } },
    // a delivery drone with a stinger: hangs there, then darts
    hornet: { n: 'Delivery Hornet', e: '🐝', hp: 4.5, speed: 6.2, atk: 12, steal: [0, 0], coins: [9, 14], xp: 80, w: 2.4, lvl: 220, r: 0.6, fly: 1.7, model: { h: 1.5, like: 'gull' },
      weak: { shot: 1.6, volt: 1.4, ice: 1.4, stomp: 1.2, water: 1.2, earth: 0.5, bonk: 1.05 }, gait: { pulse: [0.6, 0.95], orbit: 35, bob: [0.12, 2.2], lean: 0.2 },
      voice: { atk: [[180, 320, 0.3, 'sawtooth', 0.05], [320, 760, 0.18, 'sawtooth', 0.05]], say: [[210, 190, 0.22, 'sawtooth', 0.03], [230, 205, 0.18, 'sawtooth', 0.03]], out: [[420, 60, 0.5, 'sawtooth', 0.05], ['n', 0.15, 0.08, 500, 1]] } },
    // an umbrella that gave up in one gust: drifts on the wind, never straight at you
    brella: { n: 'Inside-Out Bat', e: '☂️', hp: 5, speed: 5, atk: 13, steal: [0, 0], coins: [10, 15], xp: 84, w: 2.2, lvl: 230, night: true, r: 0.7, fly: 1.3, model: { h: 1.9, like: 'gull' },
      weak: { fire: 1.6, volt: 1.4, spirit: 1.3, shot: 1.2, water: 0.4, ice: 0.9, earth: 0.7 }, gait: { weave: [3.4, 0.28], bob: [0.35, 0.5], lean: 0.35, turn: 0.9 },
      voice: { atk: [['n', 0.09, 0.14, 700, 0.7], [700, 1900, 0.14, 'triangle', 0.06]], say: [[1900, 2500, 0.06, 'sine', 0.03], [2100, 2700, 0.06, 'sine', 0.03]], out: [['n', 0.25, 0.1, 900, 0.8], [1500, 300, 0.35, 'triangle', 0.05]] } },
    // left out on the kerb since Tuesday: an inchworm, one flop at a time
    matt: { n: 'Mattress Flopper', e: '🛏️', hp: 10, speed: 4.4, atk: 16, steal: [0, 0], coins: [12, 18], xp: 92, w: 2, lvl: 240, r: 0.95, model: { h: 2.2, like: 'brute' },
      weak: { fire: 1.7, water: 1.4, earth: 1.1, bonk: 0.65, stomp: 0.6, shot: 0.9 }, gait: { pulse: [0.9, 0.9], lean: 0.12 },
      voice: { atk: [[90, 340, 0.28, 'triangle', 0.09], [340, 120, 0.2, 'triangle', 0.07]], say: [[260, 180, 0.3, 'sine', 0.05], [200, 130, 0.45, 'sine', 0.05]], out: [['n', 0.45, 0.1, 300, 0.6], [160, 60, 0.5, 'triangle', 0.08]] } },
    // fourteen hundred turns a minute: shuffles over the floor like a badly loaded machine, and sucks you in
    washer: { n: 'Spin Cyclone', e: '🌀', hp: 10, speed: 4.6, atk: 16, steal: [0, 0], coins: [13, 19], xp: 94, w: 2, lvl: 250, r: 0.9, model: { h: 1.95, like: 'bin' },
      weak: { volt: 1.7, earth: 1.4, ice: 1.2, bonk: 0.8, water: 0.3, fire: 0.8 }, gait: { weave: [0.5, 3.2], pulse: [1.6, 0.4], lean: 0.1, bob: [0.05, 6] },
      voice: { atk: [[70, 240, 0.6, 'sawtooth', 0.05], ['n', 0.35, 0.07, 1400, 0.6]], say: [[880, 880, 0.12, 'sine', 0.035], [1100, 1100, 0.12, 'sine', 0.035], [1320, 1320, 0.2, 'sine', 0.035]], out: [[320, 40, 0.8, 'sawtooth', 0.06], ['n', 0.3, 0.1, 900, 0.7]] } },
    // the car park nobody ever left: three steps, a pause, three steps
    boom: { n: 'Boom-Gate Samurai', e: '🚧', hp: 11, speed: 4.8, atk: 18, steal: [0, 0], coins: [14, 20], xp: 100, w: 1.8, lvl: 260, r: 0.8, size: 1.05, model: { h: 2.45, like: 'brute' },
      weak: { stomp: 1.5, volt: 1.4, earth: 1.2, fire: 0.8, shot: 0.8, bonk: 0.85, spirit: 1.2 }, gait: { pulse: [0.45, 1], yaw: 28 },
      voice: { atk: [[620, 620, 0.09, 'square', 0.04], [620, 620, 0.09, 'square', 0.04], ['n', 0.2, 0.1, 2400, 1.5]], say: [[440, 440, 0.12, 'square', 0.025], [350, 350, 0.18, 'square', 0.025]], out: [[520, 130, 0.55, 'square', 0.05], ['n', 0.2, 0.1, 260, 0.8]] } },
    // Sunday, 6 a.m.: comes round you in a big curve, her hem over the leaves
    blower: { n: 'Leaf-Blower Banshee', e: '🍂', hp: 9, speed: 5.4, atk: 16, steal: [0, 0], coins: [13, 19], xp: 98, w: 1.9, lvl: 270, r: 0.75, model: { h: 2.15, like: 'wisp' },
      weak: { water: 1.6, spirit: 1.6, bonk: 1.1, shot: 0.9, fire: 1.2, earth: 0.7, volt: 0.9 }, gait: { orbit: 62, bob: [0.14, 0.7], lean: 0.18 },
      voice: { atk: [[240, 980, 0.5, 'sawtooth', 0.05], ['n', 0.6, 0.09, 1100, 0.5]], say: [[300, 420, 0.35, 'sawtooth', 0.025], [420, 280, 0.35, 'sawtooth', 0.025]], out: [[980, 120, 0.9, 'sawtooth', 0.05]] } },
    // good evening, good evening, good evening: he waltzes, always turning
    revolve: { n: 'Revolving Doorman', e: '🚪', hp: 12, speed: 4.6, atk: 17, steal: [0, 0], coins: [16, 23], xp: 104, w: 1.7, lvl: 280, r: 0.95, model: { h: 2.5, like: 'brute' },
      weak: { shot: 1.5, ice: 1.5, earth: 1.2, bonk: 0.75, stomp: 0.8, fire: 0.9, spirit: 1.1 }, gait: { weave: [2, 0.4], turn: 3.4, lean: 0.08 },
      voice: { atk: [[523, 523, 0.1, 'triangle', 0.06], [659, 659, 0.1, 'triangle', 0.06], [784, 1568, 0.2, 'triangle', 0.06]], say: [[1568, 1568, 0.4, 'sine', 0.045]], out: [[784, 196, 0.7, 'triangle', 0.07], ['n', 0.3, 0.08, 3200, 2]] } },
    // a folding sign: while you look at it, it is only a sign
    adboard: { n: 'Adzilla', e: '🦖', hp: 12, speed: 5.4, atk: 19, steal: [0, 0], coins: [18, 26], xp: 108, w: 1.7, lvl: 290, r: 0.95, model: { h: 2.35, like: 'brute' },
      weak: { water: 1.7, fire: 1.4, earth: 1.1, bonk: 0.8, volt: 0.7, stomp: 0.9 }, gait: { shy: 0.3, bold: 1.35, lean: 0.06 },
      voice: { atk: [[150, 90, 0.3, 'sawtooth', 0.08], ['n', 0.06, 0.16, 1800, 1]], say: [['n', 0.05, 0.07, 3000, 2], ['n', 0.05, 0.07, 3400, 2]], out: [[190, 45, 0.7, 'sawtooth', 0.08], ['n', 0.08, 0.14, 1500, 1]] } },
    // a crane that is a crane: slow, long steps, and a hook that swings under your feet
    crane: { n: 'Crane Crane', e: '🏗️', hp: 15, speed: 4.4, atk: 21, steal: [0, 0], coins: [22, 32], xp: 122, w: 1.4, lvl: 300, r: 1.05, size: 1.1, model: { h: 3.0, like: 'brute' },
      weak: { volt: 1.7, shot: 1.3, ice: 1.2, bonk: 0.7, earth: 0.6, stomp: 0.7, fire: 0.9 }, gait: { pulse: [0.7, 0.75], weave: [1.2, 0.35], lean: 0.1 },
      voice: { atk: [[110, 520, 0.4, 'sawtooth', 0.06], [520, 430, 0.25, 'sawtooth', 0.06]], say: [[700, 540, 0.16, 'square', 0.03], [700, 500, 0.24, 'square', 0.03]], out: [[430, 50, 1.0, 'sawtooth', 0.07], ['n', 0.35, 0.12, 220, 0.8]] } },
  };
  for (const k in K) { const w = K[k].weak; K[k].weak = {}; for (const t of D.DMG_TYPES) K[k].weak[t[0]] = w[t[0]] || 1; D.MONSTERS[k] = K[k]; D.FOES.ladder.push([k, K[k].lvl]); }

  // ---- names: per city, for any other place, on a metro guardian
  const names = (c, o) => Object.assign(D.CITY_MONSTERS[c], o);
  names('montreal', { scoot: 'Lachine-Canal Bronco', hornet: 'Third-Floor-Walk-Up Hornet', brella: 'Sherbrooke-Wind Umbrella Bat', matt: 'Moving-Day Mattress', washer: 'Buanderie Cyclone', boom: 'Stationnement Samurai', blower: 'Outremont Leaf Banshee', revolve: 'Grand-Hotel Doorman', adboard: 'Terrasse Adzilla', crane: 'Griffintown Crane Crane' });
  names('newyork', { scoot: 'Bike-Lane Bronco', hornet: 'Fifth-Floor Delivery Hornet', brella: 'Midtown-Gust Umbrella Bat', matt: 'Stoop Mattress', washer: 'Coin-Laundry Cyclone', boom: 'Parking-Garage Samurai', blower: 'Brownstone Leaf Banshee', revolve: 'Lobby Doorman', adboard: 'Deli-Board Adzilla', crane: 'Hudson-Side Crane Crane' });
  names('paris', { scoot: 'Quai Bronco', hornet: 'Sixth-Floor-No-Lift Hornet', brella: 'Pont-Neuf Umbrella Bat', matt: 'Encombrants Mattress', washer: 'Laverie Cyclone', boom: 'Parking Samurai', blower: 'Tuileries Leaf Banshee', revolve: 'Palace Doorman', adboard: 'Menu-du-Jour Adzilla', crane: 'La Défense Crane Crane' });
  names('london', { scoot: 'Towpath Bronco', hornet: 'Sorry-We-Missed-You Hornet', brella: 'Embankment Umbrella Bat', matt: 'Front-Garden Mattress', washer: 'Launderette Cyclone', boom: 'Multi-Storey Samurai', blower: 'Garden-Square Banshee', revolve: 'Top-Hat Doorman', adboard: 'Pub-Board Adzilla', crane: 'Docklands Crane Crane' });
  names('riga', { scoot: 'Riverside Bronco', hornet: 'Parcel-Locker Hornet', brella: 'Daugava-Wind Umbrella Bat', matt: 'Courtyard Mattress', washer: 'Veļas Cyclone', boom: 'Old-Town-Gate Samurai', blower: 'Mežaparks Leaf Banshee', revolve: 'Art-Nouveau Doorman', adboard: 'Café-Board Adzilla', crane: 'Harbour Crane Crane' });
  names('tokyo', { scoot: 'Shibuya Bronco', hornet: 'On-the-Dot Delivery Hornet', brella: 'Clear-Plastic Umbrella Bat', matt: 'Futon-Day Flopper', washer: 'Coin-Laundry Cyclone', boom: 'Parking-Tower Samurai', blower: 'Ginkgo-Avenue Banshee', revolve: 'Ginza Doorman', adboard: 'Ramen-Board Adzilla', crane: 'Odaiba Crane Crane' });
  Object.assign(D.MONSTER_LOCAL, {
    scoot: ['Scooter Bronco', 'Kerb Mustang', 'Unlock-Me Bronco', 'Pavement Stallion'], hornet: ['Delivery Hornet', 'Parcel Wasp', 'Doorstep Hornet', 'Next-Day Hornet'],
    brella: ['Inside-Out Bat', 'Gust Bat', 'Lost-Property Bat', 'Drizzle Bat'], matt: ['Mattress Flopper', 'Kerbside Mattress', 'Bulky-Waste Flopper', 'Nap Trap'],
    washer: ['Spin Cyclone', 'Sock Eater', 'Laundry Cyclone', 'Delicates Destroyer'], boom: ['Boom-Gate Samurai', 'Ticket-Machine Samurai', 'Car-Park Samurai', 'Level-Minus-Two Ronin'],
    blower: ['Leaf-Blower Banshee', 'Sunday-Morning Banshee', 'Hedge Banshee', 'Leaf Wailer'], revolve: ['Revolving Doorman', 'Round-and-Round Doorman', 'Lobby Waltzer', 'Good-Evening Doorman'],
    adboard: ['Adzilla', 'Sandwich-Board Lizard', 'Today-Only Adzilla', 'Chalkboard Adzilla'], crane: ['Crane Crane', 'Site Crane Crane', 'Hard-Hat Heron', 'Skyline Stalker'],
  });
  Object.assign(D.GUARDIANS, { washer: 'Lost-Sock Cyclone', boom: 'Ticket-Barrier Samurai', revolve: 'Way-Out Doorman', crane: 'Lift-Works Crane' });
  D.RPG.RARES.push({ kind: 'scoot', n: 'Battery at Two Percent' }, { kind: 'hornet', n: 'Sorry We Missed You' }, { kind: 'matt', n: 'Sir Naps-a-Lot' }, { kind: 'washer', n: 'The One Who Has the Other Sock' },
    { kind: 'blower', n: 'Six A.M. Sharon' }, { kind: 'revolve', n: 'Good Evening, Again' }, { kind: 'adboard', n: 'Everything Must Go' });

  // ---- what they mutter
  Object.assign(D.KIND_LINES, {
    scoot: ['One dollar to unlock. Good luck.', 'The last rider flew. Beautifully.', 'I am parked EXACTLY where I want.', 'Low battery. High spirits.', 'Beep beep, two-legs.'],
    hornet: ['Sign here. No, HERE.', 'You were not home. I rang once. Quietly.', 'Your parcel is with a neighbour. Which one? Bzz.', 'Between eight and eighteen o\'clock.', 'This one is fragile. Was fragile.'],
    brella: ['One gust. ONE.', 'You left me on a train.', 'I was four ninety-nine and worth it.', 'It is not raining. It is personal.', '*flap flap*'],
    matt: ['Collection was on Tuesday.', 'Five more minutes...', 'I remember everything. It is the foam.', 'Come here. Lie down. Forever-ish.', '*yaaaawn*'],
    washer: ['One of every pair. ONE.', 'Did you check the pockets?', 'Thirty degrees, delicates, REVENGE.', 'I shrink what I love.', 'Bloop. Door locked.'],
    boom: ['Please take a ticket.', 'Your ticket is not valid. Neither are you.', 'The first twenty minutes are free. You have been here twenty-one.', 'Honour. Also, exact change.', 'Nobody leaves level minus two.'],
    blower: ['It is six a.m. and I am ALIVE.', 'These are YOUR leaves now.', 'WHAT? I CAN\'T HEAR YOU.', 'I had a rake once. I was quiet once.', 'VrrrrrrrrRRRRRR.'],
    revolve: ['Good evening.', 'Good evening. Good evening.', 'After you. No, after you. No, after you.', 'Are you a guest of the hotel?', 'You were nearly in. Once more round.'],
    adboard: ['TODAY ONLY.', 'I was not moving. Were you looking?', 'Buy one, get ONE.', 'Soup of the day: you.', 'Everything must go. You first.'],
    crane: ['Mind your head.', 'I lay hard hats. Do not ask.', 'This will be finished by spring. Which spring?', 'Left a bit. Left a bit. THERE.', 'Krrronk.'],
  });

  // ---- how they fight (rows like the ones in D.MOVES, cft-content.js; `pull` came with them: it draws you in, run or dash out)
  Object.assign(D.MOVES.kinds, {
    scoot: ['buckaroo', 'wheelie', 'kickstand'], hornet: ['stinger', 'parceldrop', 'signhere'], brella: ['gustflip', 'drizzle', 'snapshut'],
    matt: ['bellyflop', 'springs', 'napattack'], washer: ['rinse', 'suction', 'spincycle', 'overflow'], boom: ['gatecut', 'gatedrop', 'validticket', 'barrier'],
    blower: ['leafwall', 'blowback', 'sundaywail'], revolve: ['goround', 'afteryou', 'goodevening', 'luggage'], adboard: ['foldup', 'todayonly', 'boardslam', 'signtail'], crane: ['lowhook', 'girders', 'beakdrop', 'longsteps'],
  });
  D.MOVES.heavy.push('matt', 'washer', 'boom', 'revolve', 'adboard', 'crane');
  Object.assign(D.MOVES.list, {
    buckaroo: { t: 'charge', d: [2, 14], tell: 0.62, len: 11, speed: 20, n: 3, again: 0.7, mul: 0.95, push: 9, rest: 1.4, say: ['YEE-HAW!', 'Hold on tight!'] },
    wheelie: { t: 'leap', d: [3, 11], tell: 0.6, r: 1.9, air: 0.42, h: 2.4, n: 2, again: 0.75, mul: 1, push: 6, rest: 1.2 },
    kickstand: { t: 'sweep', d: [0, 4.5], tell: 0.75, r: 3.2, hue: 'jump', e: '🛴', mul: 0.9, push: 7, rest: 1 },
    stinger: { t: 'leap', d: [2, 13], tell: 0.55, r: 1.6, air: 0.32, h: 1, n: 3, again: 0.7, mul: 0.95, rest: 1.4, say: ['EXPRESS!', 'Bzzzt!'] },
    parceldrop: { t: 'lob', d: [4, 17], tell: 0.6, shots: 5, spread: 3.4, gap: 0.18, r: 1.8, fly: 1.0, arc: 5, e: '📦', boom: '📦', mul: 0.8, push: 5, say: ['Leaving it with a neighbour!'] },
    signhere: { t: 'chase', d: [3, 14], tell: 0.65, marks: 8, every: 0.3, fuse: 0.7, r: 1.35, e: '✍️', boom: '❌', mul: 0.8, push: 4, rest: 1.3, say: ['Sign here. And here. And HERE.'] },
    gustflip: { t: 'cone', d: [0, 9], tell: 0.85, r: 9, arc: 70, e: '💨', mul: 0.7, push: 18, rest: 1.2, say: ['FWOOMP!'] },
    drizzle: { t: 'lob', d: [3, 16], tell: 0.55, shots: 7, spread: 4.6, gap: 0.09, r: 1.3, fly: 0.95, arc: 8, e: '💧', boom: '💦', mul: 0.65, say: ['Forecast: you.'] },
    snapshut: { t: 'closing', d: [1, 12], tell: 0.95, r: 4.8, v: 7.5, e: '☂️', mul: 1.15, rest: 1.5, say: ['SNAP!'] },
    bellyflop: { t: 'leap', d: [2, 11], tell: 0.95, r: 3.1, air: 0.65, h: 3.4, wave: 8, v: 8.5, mul: 1.25, push: 8, rest: 2, say: ['TIMBERRR!', 'Nap time!'] },
    springs: { t: 'rays', d: [0, 9], tell: 0.95, rays: 6, star: true, gapA: 1.0472, len: 9, w: 1.2, n: 2, again: 0.7, e: '🌀', mul: 1, push: 8, rest: 1.3, say: ['BOI-OI-OING!'] },
    napattack: { t: 'charge', d: [3, 12], tell: 0.9, len: 11, w: 2.4, speed: 15, mul: 1.2, push: 10, rest: 1.7, say: ['GROUP HUG!'] },
    rinse: { t: 'lob', d: [4, 16], tell: 0.6, shots: 4, spread: 3.2, r: 1.9, fly: 1.0, arc: 5, e: '🧦', boom: '🫧', goo: 4.5, mul: 0.8, say: ['Here is the other one!'] },
    suction: { t: 'pull', d: [3, 11], tell: 0.9, r: 9.5, force: 8.5, secs: 2.2, e: '🫧', mul: 1.35, push: 12, rest: 1.8, say: ['Pre-wash!'] },
    spincycle: { t: 'spin', d: [0, 8], tell: 0.8, r: 2, speed: 7, secs: 3, mul: 0.95, push: 11, say: ['FOURTEEN HUNDRED!'] },
    overflow: { t: 'stamp', d: [0, 10], tell: 0.85, hue: 'jump', R: 13, v: 8.5, n: 2, again: 0.65, mul: 0.95, rest: 1.4 },
    gatecut: { t: 'sweep', d: [0, 6], tell: 0.85, r: 4.6, hue: 'roll', e: '🚧', n: 2, again: 0.75, mul: 1.05, push: 9, rest: 1.4 },
    gatedrop: { t: 'rays', d: [0, 12], tell: 0.9, rays: 1, len: 12, w: 2.4, e: '🚧', n: 3, again: 0.62, mul: 1.15, push: 7, rest: 1.6, say: ['NO EXIT!'] },
    validticket: { t: 'freeze', d: [0, 12], tell: 1.1, r: 12, secs: 1.1, hue: 'still', shout: 'TICKET, PLEASE!', mul: 1.2, rest: 1.7, say: ['Ticket, please.'] },
    barrier: { t: 'wall', d: [4, 16], tell: 1.05, w: 15, gap: 3, len: 20, v: 9.5, e: '🚧', mul: 1.15, push: 10, rest: 1.5, say: ['CAR PARK FULL!'] },
    leafwall: { t: 'wall', d: [3, 16], tell: 0.95, w: 15, gap: 3.2, len: 19, v: 10.5, n: 2, again: 0.7, e: '🍂', mul: 0.9, push: 11, rest: 1.5, say: ['YOUR SIDE!'] },
    blowback: { t: 'cone', d: [0, 11], tell: 0.85, r: 11, arc: 46, e: '🍁', mul: 0.75, push: 21, rest: 1.3 },
    sundaywail: { t: 'stamp', d: [0, 12], tell: 0.9, hue: 'jump', R: 15, v: 11, n: 3, again: 0.5, mul: 0.85, rest: 1.6, say: ['WAKE UUUUUP!'] },
    goround: { t: 'spin', d: [0, 9], tell: 0.85, r: 2.3, speed: 7.4, secs: 3.2, mul: 1, push: 14, say: ['Round we go!'] },
    afteryou: { t: 'closing', d: [2, 13], tell: 0.95, r: 5.6, v: 7.5, n: 2, again: 0.7, e: '🚪', mul: 1.1, rest: 1.6, say: ['After you.', 'I insist.'] },
    goodevening: { t: 'rays', d: [0, 11], tell: 0.95, rays: 4, star: true, gapA: 1.5708, len: 12, w: 2.1, n: 2, again: 0.7, e: '🎩', mul: 1.1, push: 8, rest: 1.4, say: ['Good evening!', 'And good evening to YOU!'] },
    luggage: { t: 'lob', d: [5, 18], tell: 0.65, shots: 4, spread: 3.4, r: 2.1, fly: 1.05, arc: 6, e: '🧳', boom: '👔', mul: 0.95, push: 6, say: ['Your bags, sir or madam!'] },
    foldup: { t: 'cone', d: [0, 6], tell: 0.75, r: 5.6, arc: 70, n: 2, again: 0.75, e: '🦷', mul: 1.15, push: 9, rest: 1.3, say: ['CLACK!'] },
    todayonly: { t: 'chase', d: [4, 17], tell: 0.7, marks: 9, every: 0.3, fuse: 0.72, r: 1.6, e: '🏷️', boom: '💯', mul: 0.9, push: 6, rest: 1.5, say: ['TODAY ONLY!', 'LAST CHANCE!'] },
    boardslam: { t: 'leap', d: [2, 12], tell: 0.85, r: 2.8, air: 0.55, h: 3.6, wave: 11, v: 9.5, mul: 1.25, push: 9, rest: 1.8, say: ['EVERYTHING MUST GO!'] },
    signtail: { t: 'sweep', d: [0, 6], tell: 0.8, r: 4.4, hue: 'jump', e: '💬', mul: 1, push: 9, rest: 1.2 },
    lowhook: { t: 'sweep', d: [0, 8], tell: 0.95, r: 6.4, hue: 'jump', e: '🪝', n: 2, again: 0.7, mul: 1.1, push: 11, rest: 1.5, say: ['Mind your feet!'] },
    girders: { t: 'chase', d: [4, 19], tell: 0.8, marks: 7, every: 0.42, fuse: 0.85, r: 2.1, e: '🏗️', boom: '🔩', mul: 1.1, push: 8, rest: 1.6, say: ['LOOK OUT BELOW!'] },
    beakdrop: { t: 'rays', d: [0, 13], tell: 0.95, rays: 1, len: 13, w: 2.8, n: 3, again: 0.6, e: '💥', mul: 1.25, push: 9, rest: 1.7 },
    longsteps: { t: 'leap', d: [3, 16], tell: 0.8, r: 2.7, air: 0.5, h: 4.5, n: 2, again: 0.7, wave: 9, v: 9, mul: 1.15, push: 8, rest: 1.8, say: ['KRRRONK!'] },
  });

  // ---- two more MEGA figments
  D.CAMPAIGN.MEGA.push({ id: 'adzilla', kind: 'adboard', size: 9, n: 'The Final, Final Sale', e: '🦖', breath: 'fire', own: 'sale', line: 'EVERYTHING MUST GO. (It is looking at your street.)' },
    { id: 'crane', kind: 'crane', size: 8.5, n: 'The Crane of the Forever Works', e: '🏗️', breath: 'honk', own: 'girdermega', line: 'KRRRONK. (Works until spring. It did not say which.)' });
  Object.assign(D.MOVES.mega, {
    sale: { t: 'leap', d: [0, 30], tell: 1.1, lock: 0.7, r: 2.4, air: 0.8, h: 10, n: 2, again: 0.8, wave: 18, v: 11, mul: 0.33, push: 9, yell: 'FINAL SALE! OUT FROM UNDER IT, THEN JUMP!' },
    girdermega: { t: 'chase', d: [0, 44], tell: 1.1, marks: 9, every: 0.5, fuse: 1.0, r: 4.2, e: '🏗️', boom: '🔩', mul: 0.32, push: 9, yell: 'GIRDERS! KEEP RUNNING, DO NOT STOP!' },
  });
  D.TIPS.push('Adzilla only hurries while you look away. While you look at it, it is a sign. Read it.', 'The Spin Cyclone pulls you in: run the other way, or dash.');
})();
