/* cft-doing-data.js (2026-12-30): WHAT A MISSION TALKS ABOUT IS THERE TO SEE. The user: "if they are talking about something it should be
   visible visually too ... talking about a crib and falling asleep, then there needs to be a crib and falling asleep. it should be like
   that for all missions." cft-doing.js acts it out; only data here.

   D.DOING.of(mission, step number) -> what you see in that step, or null = nothing: tools/live/content_check.mjs then fails, so a new
   mission can't talk about things nobody sees. It looks in this order: `m` (this very step), then the tables for its kind of step.

     carry   [thing, how]    what you have with you while the step is on. how: 'arm' (held to the chest), 'hand' (hangs from the left hand),
                             'back', 'push' (the stroller). Things: cft-doing.js PROPS or cft-street-acts.js props
     act     what happens when it is done, about two seconds, any key goes on:
               pose, prop    you, and what is in your hand          with, withProp   whoever came along or stands there
               give          this thing goes from your hand to theirs (true = what you carried)
               mail          into the mailbox that stands there     set              things on the ground: [thing, right, ahead, turn]
               fx            small pictures that fly up             birds            pigeons that land for it
               say           what the other one says                secs             how long
     stage   what waits at the place before you come: 'mail', 'door' (somebody at the door), 'pigeons', 'raccoons', or a thing
     why     nothing to act out, because you see it anyway: the reason, in words */
(function () {
'use strict';
const D = window.CFT_DATA;
const eat = (prop, fx) => ({ pose: 'cIce', prop, secs: 2.6, fx: fx || ['😋'] }), show = (prop, fx, o) => Object.assign({ pose: 'dShow', prop, secs: 2, fx: fx || ['✨'] }, o);
const L = D.DOING = {
  T: { see: 40, mail: 2.6, secs: 2.1, tail: 0.35, camIn: 0.45, away: 26, foe: 9, cry: 0.25, calm: 0.6, yawn: 0.85, fuss: 5, stir: 6 },

  // ---- a delivery: what it looks like, and who or what is waiting at the address
  item: {
    bread: { carry: ['loaf', 'arm'], stage: 'door', act: { give: true, say: ['Still warm! You are an angel.', 'Oh, that smell! Thank you, dear.'], fx: ['🥖'] } },
    flyers: { carry: ['flyers', 'arm'], stage: 'mail', act: { mail: 'flyer', fx: ['📄'] } },
    letter: { carry: ['letters', 'arm'], stage: 'mail', act: { mail: 'envelope', fx: ['✉️'] } },
    overdue: { carry: ['letters', 'arm'], stage: 'door', act: { give: 'envelope', say: ['Overdue? Since WHEN? Oh. Oh no.', 'It was under the sofa. I swear it was under the sofa.', 'I was on the last page! Of chapter one.'], fx: ['📚'] } },
    package: { carry: ['parcel', 'arm'], stage: 'door', act: { give: true, say: ['For me? I love a parcel!', 'That was quick! Thank you!'], fx: ['📦'] } },
    pizza: { carry: ['pizza', 'arm'], stage: 'door', act: { give: true, say: ['PIZZA! You have saved this family.', 'Still hot! Best day of the week.'], fx: ['🍕'] } },
    medicine: { carry: ['medbag', 'hand'], stage: 'door', act: { give: true, say: ['Thank you. I feel better already.'], fx: ['💊'] } },
    amp: { carry: ['amp', 'hand'], stage: 'door', act: { give: true, say: ['The amp! The neighbours will be so unhappy!'], fx: ['🎸'] } },
    sauce: { carry: ['jar', 'arm'], stage: 'door', who: 'tomas', act: { give: true, fx: ['🍝'] } },
    poem: { carry: ['scroll', 'arm'], stage: 'door', act: { give: true, fx: ['💌'] } },
  },

  // ---- things you collect are really there; what you have found lies in a basket on your arm, more and more of it
  collect: { carry: ['wicker', 'hand'], act: { pose: 'dShow', prop: 'none', secs: 1.4 } },
  loose: { coin: 'the coins go into your pocket', clue: 'the clues are lying there' },

  // ---- buying: you try it, eat it or hold it up
  buy: {
    phone2: { pose: 'cText', prop: 'phone', secs: 2.6, fx: ['📱', '✨'] },
    plant_home: show('potplant', ['🪴']), crib: show('cribbox', ['🍼']), kite: show('kitesmall', ['🪁']), picnic: show('picnicbag', ['🧺']),
    skateboard: { pose: 'cheer', secs: 1.6, fx: ['🛹'] }, bicycle: { pose: 'cheer', secs: 1.6, fx: ['🚲'] }, moped: { pose: 'cheer', secs: 1.6, fx: ['🛵'] }, suv: { pose: 'cheer', secs: 1.6, fx: ['🚙'] }, sports: { pose: 'cheer', secs: 1.6, fx: ['🏎️', '💨'] },
    license_moped: show('card', ['🪪']), license_car: show('card', ['🪪']),
    bouquet: { pose: 'cFlower', prop: 'bouquet', secs: 3, fx: ['💐'] }, ring: show('ringcase', ['💍', '✨']), necklace: show('necklace', ['📿', '✨']),
    dog: { pose: 'cPet', secs: 2.6, fx: ['❤️', '🐕'] }, cat: { pose: 'cPet', secs: 2.6, fx: ['❤️', '🐈'] },
    baguette: show('baguette', ['🥖']), groceries: { pose: 'cHips', prop: 'bags', secs: 1.8, fx: ['🍅'] }, poutine: { pose: 'dSpoon', prop: 'bowl', secs: 3, fx: ['🧀', '😋'] },
    workout: { pose: 'dLift', prop: 'barbell', secs: 3.2, fx: ['💦', '💪'] }, haircut: { pose: 'dHair', secs: 2.4, fx: ['✂️', '✨'] },
    museum: { pose: 'cHips', secs: 2.8, set: [['easel', 0.3, 1.5, 0]], fx: ['🏺', '🤔'] }, movie: { pose: 'dSpoon', prop: 'popcorn', secs: 2.8, fx: ['🍿'] },
    checkup: { pose: 'dSayAh', secs: 2.8, with: 'dStetho', guest: 1, fx: ['🩺', '💚'], say: ['Say "aah". Lovely. Healthy, and very tired.'] },
  },

  // ---- a tour of places: what you do at each kind
  visit: {
    bakery: eat('croissant'), icecream: eat('icecream'), cafe: { pose: 'cSip', prop: 'cup', secs: 3, fx: ['☕'] }, fastfood: { pose: 'dSpoon', prop: 'fries', secs: 2.4, fx: ['🍟'] }, restaurant: { pose: 'dSpoon', prop: 'bowl', secs: 2.6, fx: ['😋'] },
    grocery: { pose: 'cHips', prop: 'bags', secs: 1.8, fx: ['🥕'] }, flowers: { pose: 'cFlower', prop: 'bouquet', secs: 2.8, fx: ['💐'] }, clothes: { pose: 'cHips', prop: 'bags', secs: 1.8, fx: ['👗'] }, metro: { pose: 'cPoint', secs: 1.6, fx: ['🚇'] },
  },
  // against the clock every second counts: just the thing in your hand while you go on
  quick: 1.1,

  escort: { act: { pose: 'wave', with: 'wave', secs: 1.6 } },
  pay: { act: { give: 'bills', secs: 1.8, fx: ['💵'] } },
  chat: { act: null, sign: 'clipboard' },

  // you see these anyway
  why: {
    race: 'you run or ride it', chase: 'you run after them', dance: 'you dance it', count: 'you do it yourself', tag: 'you spray it', defend: 'you clean it', rush: 'its deliveries are acted out', story: 'played by cft-story.js / cft-tale.js',
    talk: 'you stand face to face and they speak', choice: 'you stand face to face and they speak', quiz: 'they ask you, you answer', photo: 'you hold the camera up, and get the photo',
    own: 'your homes, shops, blocks, friends and stickers are in the city and on your phone', have: 'the money on the screen', stat: 'clothes and hair change, classes and books are bought', level: 'the number on the screen',
    sleep: 'the night goes by over your bed', walk: 'you walk it',
  },

  // ---- single steps, 'mission:step number'
  m: {
    'c1-coffee:0': { act: { pose: 'cSip', prop: 'cup', secs: 3.2, fx: ['☕', '⚡'] } },
    'c2-groceries:0': { act: { pose: 'cHips', prop: 'bags', secs: 1.8, fx: ['🍅', '🥕'] } },
    'c2-groceries:1': { carry: ['bags', 'hand'], act: { give: 'bags', fx: ['🍅'] } },
    'c2-warming:1': { carry: ['potplant', 'arm'], act: { pose: 'dPut', set: [['potplant', 0, 0.75, 0]], secs: 2.4, fx: ['💚'] } },
    'c4-jay:2': { act: { give: true, fx: ['👾', '❤️'] } }, 'c4-recipe:1': { act: { give: true, fx: ['🌿'] } }, 'c5-roses:1': { act: { give: 'bouquet', fx: ['🌹', '❤️'] } }, 's-rosa-basil:1': { act: { give: true, fx: ['🌿'] } }, 's-jay-battery:1': { act: { give: true, fx: ['🔋', '⚡'] } },
    's-magnet:1': { act: { give: true, fx: ['🧲', '⚙️'] } },
    'c7-tomas:2': { carry: ['bags', 'hand'], act: { give: 'bags', fx: ['🥖', '🥕', '☕'] } }, 's-kim-gym:0': { act: { pose: 'cStretch', secs: 2.2, fx: ['🏋️'] } }, 's-moon:0': { act: { pose: 'dStars', secs: 2.8, fx: ['🌙'] } },
    'c3-courier:0': { carry: ['parcels', 'arm'] },
    'c4-kai:0': { act: { pose: 'dSpoon', prop: 'fries', with: 'dSpoon', withProp: 'fries', secs: 3, fx: ['🍟'] } },
    'c5-coffee:0': { act: { pose: 'cSip', prop: 'cup', with: 'cSip', withProp: 'cup', secs: 3.4, fx: ['☕', '❤️'] } },
    'c5-dinner:0': { act: { pose: 'dSpoon', prop: 'bowl', with: 'dSpoon', withProp: 'bowl', set: [['dinner', 0, 0.8, 0]], secs: 3.6, fx: ['🍝', '❤️'] } },
    's-sam-anniv:1': { carry: ['ringcase', 'arm'], act: { give: 'necklace', with: 'sGasp', set: [['dinner', 0.9, 0.7, 0]], secs: 3.4, fx: ['📿', '❤️'] } },
    'c5-sunset:0': { act: { pose: 'ground', with: 'ground', beside: 1, secs: 4.4, set: [['blanket', 0.35, 0, 0]], fx: ['🌅', '❤️'] } },
    'c5-ask:1': { carry: ['bouquet', 'arm'], act: { give: 'bouquet', fx: ['💐', '❤️'] } },
    'c5-movein:1': { carry: ['movebox', 'arm'], act: { pose: 'dPut', with: 'cheer', set: [['movebox', -0.5, 0.8, 0.3], ['potplant', 0.5, 0.8, 0]], secs: 2.6, fx: ['🏠', '❤️'] } },
'c8-plan:1': { act: { give: 'bills', secs: 2, fx: ['💵', '💒'] } },
    'c8-propose:0': { carry: ['ringcase', 'arm'], act: { pose: 'dStars', with: 'dStars', beside: 1, secs: 3, fx: ['🌙', '✨'] } },
    'c8-baby:0': { act: { pose: 'cHail', with: 'dBump', secs: 1.8, fx: ['🏥', '💨'] } },
    'c8-stroll:0': { carry: ['stroller', 'push'], scene: 1 },
    'c8-school:0': { act: { pose: 'wave', with: 'wave', withBack: 'satchel', secs: 2.8, fx: ['🎒', '❤️'] } },
    'c8-teddy:1': { carry: ['teddy', 'arm'], act: { give: true, to: 'kid', secs: 2.8, fx: ['🧸', '❤️'] } },
    'c8-picnic:1': { carry: ['picnicbag', 'hand'], scene: 1 },
    'c8-second:1': { act: { pose: 'cHail', with: 'dBump', secs: 1.8, fx: ['🏥'] } },
    'c9-gala:1': { act: { give: 'cheque', secs: 2, fx: ['💵', '🌳'] } },
    's-rosa-bingo:0': { act: { pose: 'cheer', with: 'dShow', withProp: 'card', secs: 2.2, fx: ['🎱', '🎉'] } },
    's-cop-lostkid:0': { act: { pose: 'wave', with: 'sJump', parents: 1, secs: 3.2, fx: ['❤️', '😭'] } },
    's-cop-stakeout:0': { stage: 'raccoons' }, 's-noor-pigeon:0': { stage: 'pigeons' },
    's-kim-iron:0': { act: { pose: 'dLift', prop: 'barbell', secs: 2.4, fx: ['💪'] } },
    's-max-gig:0': { act: { pose: 'cheer', with: 'sShred', withProp: 'guitar', secs: 2.4, fx: ['🎸', '🎵'] } },
    's-sam-florist:0': { carry: ['bouquet', 'arm'], act: { give: 'bouquet', say: ['Flowers! For ME?', 'Who are they from? No, let me guess!'], fx: ['💐', '❤️'] } },
    's-sam-movie:0': { act: { pose: 'dSpoon', prop: 'popcorn', with: 'cheer', secs: 2.4, fx: ['🍿', '🎬'] } },
    's-kid-icecream:0': { act: { pose: 'cIce', prop: 'icecream', with: 'cIce', withProp: 'icecream', secs: 3.6, fx: ['🍦', '😋'] } },
    's-kid-science:1': { act: { pose: 'cTalk', prop: 'book', secs: 2, fx: ['📖'] } }, 's-kid-science:2': { carry: ['wicker', 'hand'], scene: 1 },
    's-kid-kite:1': { carry: ['kitesmall', 'arm'], act: { pose: 'cKite', with: 'sJump', kite: 1, secs: 5, fx: ['🪁'] } },
    's-tourist:0': { withProp: 'map', act: { pose: 'cPoint', with: 'cSelfie', withProp: 'phone', secs: 2.8, fx: ['📸'] } },
    's-grandpa:0': { act: { pose: 'wave', with: 'dSalute', withProp: 'envelope', secs: 2.4, fx: ['📮', '✉️'] } },
    's-pigeons:1': { carry: ['baguette', 'arm'], act: { pose: 'dCrumbs', secs: 4.6, birds: 9, fx: ['🥖'] } },
    's-busker:0': { act: { pose: 'dShow', prop: 'none', secs: 1.2, fx: ['🪙', '🎩'] } },
    's-hilltop:0': { act: { pose: 'cScope', secs: 2.2, fx: ['⛰️', '💨'] } },
    's-priya-network:1': { act: { pose: 'cShake', secs: 2, guest: 1, with: 'cShake', fx: ['🤝'] } }, 's-night-owl:0': { act: { pose: 'cGroove', secs: 1.6, fx: ['🌙', '🎵'] } }, 's-early-bird:0': { act: { pose: 'cStretch', secs: 2.6, fx: ['🌅'] } },
    'c2-walkies:1': { act: { pose: 'cPet', secs: 2.6, fx: ['❤️', '🐕'] } },
    'c8-propose:1': { carry: ['ringcase', 'arm'] }, 'c8-wedding:0': { act: { pose: 'cBow', with: 'cBow', secs: 1.4, fx: ['💒'] } },
    'c9-petition:0': { carry: ['clipboard', 'arm'], act: { pose: 'dShow', prop: 'clipboard', secs: 1.8, fx: ['✍️', '🎉'] } }, 's-names:0': { carry: ['clipboard', 'arm'] },
    'z-thursday:0': { act: { pose: 'cHug', with: 'cHug', secs: 2.2 } }, 'f2:3': { act: { pose: 'wave', with: 'cSit', withProp: 'cup', secs: 2.6, fx: ['☕'] } },
    'f4:0': { act: { pose: 'cListen', secs: 2.6, fx: ['🎵'] } }, 's4:0': { act: { pose: 'cScope', secs: 2.2, fx: ['🌇'] } },
    's3:1': { act: { pose: 'cHips', prop: 'bags', secs: 1.8, fx: ['🍅'] } }, 's3:2': { carry: ['bags', 'hand'], act: { give: 'bags', fx: ['🍅', '🐌'] } },
  },
  jobs: { 'Medicine run:0': { act: { pose: 'cHips', prop: 'medbag', secs: 1.4, fx: ['💊'] } }, 'Coffee run:0': { act: { pose: 'cHips', prop: 'tray', secs: 1.4, fx: ['☕'] } }, 'Coffee run:1': { carry: ['tray', 'arm'], act: { give: 'tray', say: ['Coffee! You are my favourite person.'], fx: ['☕'] } }, 'Dog walk:0': { act: { pose: 'cPet', secs: 2.6, fx: ['❤️', '🐕'] } }, 'Survey:0': { carry: ['clipboard', 'arm'] } },

  baby: { cry: ['Waaah!', 'WAAAAH!'], calm: ['Goo.', 'Ba?', 'Brrrb.'], still: 'The baby only sleeps while you are moving! 👶', asleep: 'Shh... asleep. 😴', stir: 'Shh! You nearly woke the baby.' },
};
// what a step shows: this very step first, then its kind. carry goes on until the thing is handed over
L.of = function (m, i) {
  const s = m.steps[i]; if (!s) return null;
  const own = L.m[m.id + ':' + i] || (m.job && L.jobs[String(m.title).replace(/^\S+ /, '') + ':' + i]) || {}, prev = m.steps[i - 1]; let o = null;
  switch (s.do) {
    case 'deliver': o = L.item[s.item]; break;
    case 'collect': o = L.loose[s.what] ? { why: L.loose[s.what] } : L.collect; break;
    case 'buy': o = L.buy[s.item] && { act: L.buy[s.item] }; break;
    case 'visit': o = s.kinds.every(k => L.visit[k]) ? { visit: 1 } : null; break;
    case 'escort': case 'pay': case 'chat': o = L[s.do]; break;
    default: o = L.why[s.do] ? { why: L.why[s.do] } : null;
  }
  if (!o && !Object.keys(own).length) return null;
  const r = Object.assign({}, o, own);
  if (!r.carry && prev && prev.do === 'collect' && !L.loose[prev.what] && ['go', 'talk', 'choice', 'deliver', 'quiz'].includes(s.do)) r.carry = L.collect.carry;   // still on your arm until you have brought it
  return r;
};
})();
