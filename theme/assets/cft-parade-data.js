/* cft-parade-data.js (2027-01-01): words and numbers for cft-parade.js, the Parades. The user: "for 10 million you can hire a party planner ... This party
   planner will get the designers to implement your vision and make real versions of your figments and villains and their sub-bosses. There are as many
   parades possible as villains defeated. Your partner should say something like so that is what you see, how interesting". Only data.
     SHOW[id of a villain] = { t: the name on the banner, col: [two colours], bits: what hops along on sticks (pieces of models: s_<name>), figs: the figments as
     balloons (D.MONSTERS), fx: what flies through the air }     STORY: the six who wanted the whole city; who = their place in D.CAST, side = G.story.state().end */
(function () {
'use strict';
const D = window.CFT_DATA;
const P = D.PARADE = {
  cost: 1e7, speed: 2.1, xp: 6000, happy: 30, aura: 400,
  SHOW: {
    agent: { t: 'The Small Print Parade', col: [0x2f5d8f, 0xffffff], bits: ['gr_ticket', 'rb_papers', 'gr_coin'], figs: ['cart', 'cone', 'pigeon'], fx: ['📄', '💼', '🚗'] },
    king: { t: 'The March of the Gnomes', col: [0xd62828, 0x2f9e4f], bits: ['gnomeking', 'fairy', 'gnomeking'], figs: ['sock', 'slime', 'duck'], fx: ['🍄', '👑', '✨'] },
    tree: { t: 'The Grand Leaf Parade', col: [0x4f9d3a, 0xffb347], bits: ['oaksquirrel', 'oakacorn', 'oaksquirrel'], figs: ['spider', 'goose', 'worm'], fx: ['🍂', '🌰', '🍃'] },
    meter: { t: 'The Sunday Parking Parade', col: [0xffc21f, 0x1f1a3d], bits: ['gr_coin', 'gr_ticket', 'gr_coin'], figs: ['cone', 'cart', 'rat'], fx: ['🪙', '🅿️', '🎫'] },
    loo: { t: 'The Occupied Parade', col: [0x2f8fd8, 0xffffff], bits: ['gr_plunger', 'gr_roll', 'gr_duckling'], figs: ['slime', 'blob', 'rat'], fx: ['🧻', '🫧', '🚽'] },
    watts: { t: 'The Parade of a Hundred Lamps', col: [0xffe14d, 0x3a3550], bits: ['megamast', 'buzzpole', 'gr_coin'], figs: ['wisp', 'gargoyle', 'sock'], fx: ['💡', '⚡', '✨'] },
    duck: { t: 'Mother Duck and Everybody', col: [0xffd23f, 0x38bdf8], bits: ['gr_duckling', 'gr_duckling', 'gr_duckling'], figs: ['duck', 'goose', 'duck'], fx: ['🦆', '🫧', '💦'] },
    bin: { t: 'The Velvet Rubbish Parade', col: [0x6b2f7a, 0x98a4b8], bits: ['gr_raccoon', 'gr_bag', 'gr_lid'], figs: ['raccoon', 'bin', 'rat'], fx: ['🍌', '🐟', '🧦'] },
    vend: { t: 'The Exact Change Parade', col: [0xe8453c, 0xffffff], bits: ['gr_can0', 'gr_can1', 'gr_can2'], figs: ['wisp', 'slime', 'cart'], fx: ['🥤', '🪙', '🍫'] },
    press: { t: 'The Let It All Out Parade', col: [0xe23b2e, 0x8fdcff], bits: ['gr_duckling', 'gr_plunger', 'gr_lid'], figs: ['blob', 'duck', 'slime'], fx: ['💦', '🚒', '💧'] },
    mayor: { t: 'The Speech That Ended', col: [0xb9b2a4, 0xe8453c], bits: ['gr_pigeon', 'gr_ribbon', 'gr_pigeon'], figs: ['pigeon', 'gargoyle', 'pigeon'], fx: ['🕊️', '🎀', '📜'] },
    belle: { t: 'The Wrecking Belle Gala', col: [0xff5c8a, 0xffc21f], bits: ['rb_ball', 'rb_brick', 'rb_wall'], figs: ['brute', 'gargoyle', 'cone'], fx: ['💃', '🧱', '🎶'] },
    chair: { t: 'The Annual General Parade', col: [0x8a5a34, 0xf4efe2], bits: ['rb_board', 'rb_papers', 'rb_board'], figs: ['cart', 'sock', 'pigeon'], fx: ['📋', '📄', '🪑'] },
    post: { t: 'The Special Delivery Parade', col: [0xc8281f, 0xfff6e0], bits: ['rb_letter', 'rb_parcel', 'rb_mailbag'], figs: ['pigeon', 'bin', 'goose'], fx: ['✉️', '📦', '💌'] },
    judge: { t: 'The Parade Is In Session', col: [0x3a2f4f, 0xd4af37], bits: ['rb_gavel', 'rb_book', 'rb_bench'], figs: ['gargoyle', 'brute', 'spider'], fx: ['⚖️', '📚', '💤'] },
    duke: { t: 'The Long Way Round', col: [0xff7a1a, 0xffffff], bits: ['rb_tcone', 'rb_sign', 'rb_roller'], figs: ['cone', 'cone', 'worm'], fx: ['🚧', '↩️', '🔶'] },
    spoke: { t: 'The Parade on Two Wheels', col: [0x20c997, 0x1f1a3d], bits: ['rb_wheel', 'rb_bigwheel', 'rb_wheel'], figs: ['spider', 'rat', 'wisp'], fx: ['🚲', '🔔', '💨'] },
    editor: { t: 'The Late Edition Parade', col: [0x2b2b2b, 0xf4f1ea], bits: ['rb_plane', 'rb_bundle', 'rb_ink'], figs: ['pigeon', 'spider', 'sock'], fx: ['📰', '✒️', '🗞️'] },
    couch: { t: 'The Parade You Can Sit Through', col: [0x7f5539, 0xffb4a2], bits: ['rb_cushion', 'rb_popcorn', 'rb_tv'], figs: ['blob', 'sock', 'slime'], fx: ['🍿', '🛋️', '📺'] },
    friar: { t: 'The Feast of the Deep Friar', col: [0xf2a03a, 0xb5651d], bits: ['rb_fry', 'rb_bun', 'rb_pot'], figs: ['rat', 'raccoon', 'goose'], fx: ['🍟', '🍔', '🔥'] },
    ogre: { t: 'The Player Two Parade', col: [0x6b4eff, 0x35e06a], bits: ['rb_block', 'rb_token', 'rb_block'], figs: ['brute', 'wisp', 'blob'], fx: ['👾', '🕹️', '🟨'] },
    taxman: { t: 'The Return of the Return', col: [0x1f2a24, 0xb8860b], bits: ['gr_coin', 'rb_papers', 'gr_ticket'], figs: ['raccoon', 'gargoyle', 'rat'], fx: ['🧾', '💰', '🎩'] },
  },
  STORY: {
    fine: { t: 'The Not Too Loud Parade', who: 'fine', col: [0xd9ccb4, 0xffffff], bits: ['rb_cushion', 'rb_papers', 'rb_cushion'], figs: ['sock', 'pigeon', 'slime'], fx: ['🤍', '🎺', '🔔'] },
    star: { t: 'The Parade About Me', who: 'star', col: [0xffc21f, 0xff5c8a], bits: ['rb_tv', 'rb_popcorn', 'rb_token'], figs: ['blob', 'goose', 'wisp'], fx: ['🌟', '📸', '🎬'] },
    club: { t: 'The Birthday Parade', who: 'evergreen', col: [0xff9a7a, 0xffe08a], bits: ['rb_bun', 'rb_bell', 'rb_parcel'], figs: ['worm', 'duck', 'sock'], fx: ['🎂', '🐌', '🌅'] },
    care: { t: 'The Slightly Dangerous Parade', who: 'careful', col: [0xff7a1a, 0xffe14d], bits: ['bigcone', 'rb_tcone', 'rb_sign'], figs: ['cone', 'brute', 'cart'], fx: ['🦺', '🚧', '🩹'] },
    green: { t: 'The Parade on This Side', who: 'gwen', col: [0x3fbf3f, 0xffffff], bits: ['megahedge', 'oaksquirrel', 'gr_duckling'], figs: ['worm', 'duck', 'slime'], fx: ['🌱', '🏡', '🌼'] },
    buzz: { t: 'The Parade Nobody Filmed', who: 'buddy', col: [0xa259ff, 0xffe14d], bits: ['phonesign', 'megamast', 'rb_bell'], figs: ['wisp', 'spider', 'pigeon'], fx: ['🔔', '💬', '📵'] },
  },
  // your sweetheart (or Max) next to you, at every parade after the first
  SAY: ['So that is what you see. How interesting!', 'You are very talented.', 'You have a wonderful imagination.', 'That one has EYEBROWS. Did you give it the eyebrows?', 'And it was behind me the whole time? I should have said hello.', 'I like the little ones best. Look how hard they are trying!', 'I always wondered what you were waving at.'],
  COCO: ['Left, left, left, and smile!', 'Wider! They cannot see the teeth!', 'Who is pulling the big one? Good. Keep pulling!', 'Nobody look down! It is ten million dollars tall!'],
  T: {
    none: 'Beat a villain first. Nobody can build what you have not met.', poor: 'A parade costs {c}. You have {h}, with the bank.', no: 'Not here. Find a street with a little room in it.', soon: '🎺 Here they come! Stay by the street.', over: 'The street will be finding confetti until spring.', busy: 'One parade at a time. Coco only has one whistle.',
  },
};
Object.assign(D.CAST, {
  coco: { n: 'Coco Confetti', e: '🎊', role: 'Party planner. Has never had a quiet Tuesday', body: 'w4', look: { wild: 4, dye: -1, skin: 0x8d5a33, hair: 0xff5c8a, shirt: 0xff5c8a, pants: 0x6b4eff, long: true }, likes: [] },
});
P.MISSION = { id: 'c7-parade', ch: 7, title: 'What You See', giver: 'coco', at: 'park', req: { m: ['c7-tower'], lvl: 15, foe: 1 }, intro: [
  'Hello! I do parties. Big ones. I have watched you for a week, and I have one question. What are you FIGHTING?',
  'Because I saw you in the square on Monday. You dodged nothing. You jumped over nothing. And then you gave nothing a really good telling-off.',
  'And I thought: whatever that is, I want it on WHEELS.',
  'You tell me what it looks like. All of it. The teeth, the hat, the small ones that run behind. My designers build it. And then it goes down the middle of the street, with a band.',
], steps: [
  { do: 'choice', key: 'coco_look', who: 'coco', at: 'here', text: 'Tell Coco what they look like ✏️', say: [
    'I have a pencil. I have eleven people with glue. Talk to me.', 'Start with the face. Everybody starts with the feet, and then there is no room for the face.',
  ], q: 'Nobody has ever asked you this before.', opts: [
    { v: 'brows', t: '🤨 "They have a lot of eyebrow."', reply: ['How much is a lot? ...Show me with your hands. Oh, that is a LOT.', 'Write that down! Two metres of eyebrow! Each!'] },
    { v: 'sad', t: '🥺 "They look a bit lonely, close up."', reply: ['...Oh. Then we give them somebody to wave at.', 'No, leave the teeth. Lonely with teeth. I know exactly who that is. That is my uncle.'] },
    { v: 'big', t: '🏠 "As big as a house. They wobble."', reply: ['A house that wobbles. I have built that before! By accident!', 'This time it is on purpose, so it costs more.'] },
  ] },
  { do: 'story', act: 'hireparade', text: 'Hire Coco: choose your first parade 📱 (Parades, $10,000,000)', n: 1 },
  { do: 'story', act: 'watchparade', text: 'Stand by the street and watch it go by 🎺', n: 1 },
], outro: [
  'And THAT is a parade! Did you see them? They were all looking UP!',
  'You have more of them in there, have you not? I can tell. Every one you beat, I can build. You know where I am. Follow the glitter.',
], reward: { xp: 4000, happy: 40, rel: { sam: 15 } } };
const at = D.MISSIONS.findIndex(q => q.id === 'c7-tower'); D.MISSIONS.splice(at < 0 ? D.MISSIONS.length : at + 1, 0, P.MISSION);
})();
