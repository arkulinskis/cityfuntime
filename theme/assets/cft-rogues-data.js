// Three more villains, eight odd machines, six one-day villains, the super powers and the small surprises (2026-12-29).
// The user: "Feel good inc is a great concept of someone pushing beige. Create 3 more villains like that with full story lines ...
// super powers but they expire fast ... spend character points to upgrade ... more random events ... make sure that the dialogs are
// funny and make sense." Loaded right after cft-story-data.js; it only adds to window.CFT_DATA. Machinery: cft-story.js (takeovers,
// scenes), cft-rogues.js (what you do in chapters 16-18), cft-super.js (powers, machines), cft-surprise.js (surprises).
//   The Department of Careful sells safe (orange) · Greener & Greener sell the other side of the street (green) ·
//   Buzz sells never missing anything (violet). Fine, Inc. is a feeling switched off; these three are fear, envy and noise.
// Writing rules: as in cft-story-data.js. Each villain is one ordinary person with one ordinary hurt, and it is funny first.
(function () {
'use strict';
const D = window.CFT_DATA;
if (!D || !D.STORY || D.SUPER) return;

Object.assign(D.CAST, {
  careful: { n: 'Warden Careful', e: '🦺', role: 'The Department of Careful · two helmets, in case', body: 'w3', wash: [1.4, 0.72, 0.2, 0.55], look: { wild: 16, dye: -1, skin: 0xf1c9a5, hair: 0xd9b27a, shirt: 0xff7a1a, pants: 0xff7a1a, hat: 0xffc21f, glasses: true }, likes: [] },
  gwen: { n: 'Gwen Greener', e: '🌱', role: 'Greener & Greener · loves your shoes, has better ones', body: 'w7', wash: [0.72, 1.3, 0.35, 0.45], look: { wild: 8, dye: -1, skin: 0xf6d7c0, hair: 0x8a5a2b, shirt: 0x3fbf3f, pants: 0x2f7a3a, long: true }, likes: [] },
  glenn: { n: 'Glenn Greener', e: '🪴', role: 'Greener & Greener · the other one', body: 'm13', wash: [0.72, 1.3, 0.35, 0.45], look: { wild: 11, dye: -1, skin: 0xf6d7c0, hair: 0x8a5a2b, shirt: 0x2f7a3a, pants: 0x3a3f35, tie: 0x3fbf3f }, likes: [] },
  buddy: { n: 'Buddy Buzz', e: '🔔', role: 'Buzz · hey. Hey. Hey you', body: 'm7', wash: [1.0, 0.55, 1.4, 0.45], look: { wild: 5, dye: -1, skin: 0xd39c7c, hair: 0x4a4a55, shirt: 0x8b3dff, pants: 0x24324a, beard: true }, likes: [] },
  machine: { n: 'The Odd Machine', e: '🥤', role: 'Sells one thing. Not to everybody', model: 'machine', look: {}, likes: [] },
  sockbaron: { n: 'The Sock Baron', e: '🧦', role: 'Only ever the left ones', body: 'm8', wash: [1.1, 0.7, 1.1, 0.35], look: { wild: 3, dye: -1, skin: 0xf1c9a5, hair: 0x1d1d1d, shirt: 0x7b2f6b, pants: 0x24324a, hat: 0x7b2f6b }, likes: [] },
  parking: { n: 'Baroness von Parking', e: '🅿️', role: 'Has fined the river', body: 'w9', wash: [0.6, 0.8, 1.35, 0.35], look: { wild: 9, dye: -1, skin: 0xe9cfae, hair: 0xd9d4cc, shirt: 0x24324a, pants: 0x24324a, hat: 0xe8453c }, likes: [] },
  moonman: { n: 'The Moon Man', e: '🌙', role: 'Estate agent, upwards', body: 'm3', wash: [0.85, 0.9, 1.25, 0.35], look: { wild: 1, dye: -1, skin: 0xd39d6c, hair: 0xd9d4cc, shirt: 0xdfe6f2, pants: 0x5b6480, tie: 0xffd54a }, likes: [] },
  decaf: { n: 'Captain Decaf', e: '☕', role: 'Wants you to have a nap', body: 'm4', wash: [1.05, 0.85, 0.65, 0.4], look: { wild: 6, dye: -1, skin: 0x8d5a33, hair: 0x3a2618, shirt: 0xc8a37a, pants: 0x5b4636, beard: true }, likes: [] },
  mime: { n: 'The Mime', e: '🤐', role: 'Has stolen all the music. Will not discuss it', body: 'm1', wash: [1, 1, 1, 0.75], look: { wild: 2, dye: -1, skin: 0xffffff, hair: 0x1d1d1d, shirt: 0xf4f1ea, pants: 0x1d1d1d, stripes: 0x1d1d1d }, likes: [] },
});

D.PICKUPS.sock = { e: '🧦', n: 'Left sock', bg: '#ecd0ff', w: 0 };
D.PICKUPS.oddcan = { e: '🥫', n: 'Odd can', bg: '#c9f1ff', w: 0 };

D.CHAPTERS.push(
  { id: 16, n: 'The Department of Careful', e: '🦺', blurb: 'Somebody is keeping everyone safe. From stairs. From soup. From Tuesdays.' },
  { id: 17, n: 'Greener & Greener', e: '🌱', blurb: 'The grass across the street is better than yours. It is meant to be. You can rent the view.' },
  { id: 18, n: 'Buzz', e: '🔔', blurb: 'Hey. Hey. Hey you. You will never miss anything again.' },
  { id: 19, n: 'The Odd Machines', e: '🥤', blurb: 'A vending machine is walking around town. It has one button. It says YES.' });

const M = (id, ch, title, giver, at, req, intro, steps, outro, reward) => D.MISSIONS.push({ id, ch, title, giver, at, req: req || {}, intro, steps, outro, reward, vil: true });
const S = (id, title, giver, at, req, intro, steps, outro, reward) => D.MISSIONS.push({ id, ch: 10, title, giver, at, req: req || {}, intro, steps, outro, reward });
const T = (who, at, text, say) => ({ do: 'choice', who, at, text, say });
const Q = (key, who, at, text, say, q, opts) => ({ do: 'choice', key, who, at, text, say, q, opts: opts.map(o => ({ v: o[0], t: o[1], reply: o[2] })) });
const A = (act, text, o) => Object.assign({ do: 'story', act, text }, o || {});

// ------------------------------------------------------------------------------------------ 16 · The Department of Careful
M('k1', 16, 'Mind the Pavement', 'kai', 'park', { m: ['f2'], lvl: 5 }, [
  'Dude. Somebody put a cone in front of my board. I went round it. There was a cone behind it.',
  'Then a person in two helmets and goggles gave me a leaflet. It says "Standing: Are You Ready?"',
  'It\'s got drawings. There\'s a green one, who\'s doing it right. The red one is me, dude. They drew my HAT.',
], [
  Q('vest', 'careful', 'spot', 'Find whoever is putting out the cones 🦺', [
    'Stop! Not like that. You stopped very suddenly. You could have pulled a stopping muscle.',
    'Warden Careful, Department of Careful. Are you aware that this pavement has two levels? TWO. One for feet and one for cars.',
    'Everybody in this city went outside this morning. All of them. With knees.',
  ], 'She holds out an orange vest. It has a smaller orange vest pinned to it, in case.', [
    ['wear', '🦺 Put on the vest', ['Good. You are now visible from space. Space has been told.']],
    ['lick', '👅 Lick the cone', ['Do not... why would... I do not have a form for that.', 'There. Now I have a form for that. Was it salty? It is question one.']],
    ['ask', '❓ "Did something happen?"', ['Happen? Nothing has happened. Nothing has happened for eleven years. That is how you know it is working.', 'Please do not look at me kindly. You could strain something.']],
  ]),
  A('unfine', 'Knock over the cones: 3 on this block', { side: 'care' }),
], [
  'You kicked it and it went BONK! I haven\'t heard a pavement go bonk in a week!',
  'That Warden, though. Goggles and everything, and they looked straight at my elbow. The bad one. How would they know which one\'s the bad one?',
], { money: 240, xp: 260, stats: { fit: 1 } });

M('k2', 16, 'Wrapped for Your Protection', 'rosa', 'bakery', { m: ['k1'], lvl: 5 }, [
  'They took my rolling pin. "Blunt object." I said of course it is blunt, it is for dough, not for arguments.',
  'Then they wrapped Signor Benedetto from upstairs in the bubble paper. He went out for milk. Now he is a parcel.',
  'He cannot bend. He waves with the eyebrows. Go and pop him out, and whoever else they have done.',
], [
  A('unwrap', 'Pop {n} wrapped-up people free 🫧 (hit them)', { n: 4 }),
  T('careful', 'here', 'Warden Careful has noticed', [
    'You UNWRAPPED them? They were finished!',
    'Look at that man. He is just walking about with his whole face out.',
    'A fall takes one second. One. You look away to wave at somebody, and there it is, one second long, and you hear it for years.',
    '...Have a cone. They are free.',
  ]),
], [
  'Signor Benedetto is back! He says it was warm, and very quiet, and he could hear his own moustache.',
  'She is not a bad woman, that one. She has been frightened for a long time, and she got good at paperwork.',
], { money: 300, xp: 320, stats: { charm: 1 } });

M('k3', 16, 'A Licence to Walk', 'bouchard', 'community', { m: ['k2'], lvl: 6 }, [
  'I\'m told I need a licence to walk my beat. I\'ve walked it for nineteen years. Badly, apparently.',
  'I failed the exam. I swung my arms. The examiner wrote "flamboyant".',
  'You try. If you pass, show me how it\'s done. If you fail, there\'s coffee.',
], [
  A('slow', 'Walk {n} m for the examiner: no running, no jumping, no fun 🚶', { n: 45 }),
  Q('licence', 'careful', 'here', 'The last question', [
    'Beautiful. So dull. I could watch it all day.',
    'One question, and then your licence. A child is standing at the top of a slide. What do you shout?',
  ], 'The pen is on a string. The string is on a second string.', [
    ['wheee', '🎉 "Wheee!"', ['Wrong. The answer is "Come down and we will talk about it".', '...It goes up at the end, doesn\'t it? "Wheee." I had forgotten that it goes up at the end.']],
    ['careful', '⚠️ "Careful!"', ['Correct. Full marks. I say it in my sleep. My neighbour has asked if I could say something else.']],
    ['next', '🛝 "Me next!"', ['You are not a CHILD. There is a weight limit. There is a... is there a weight limit? I would have to see the slide.']],
  ]),
], [
  'You\'ve got a licence! It has a photo of your feet on it. They look nervous.',
  'I had another go. I swung my arms again. I couldn\'t help it. It was a lovely morning.',
], { money: 360, xp: 380, stats: { smarts: 1 } });

M('k4', 16, 'The Cupboard of Dangerous Things', 'luna', 'park', { m: ['k3'], lvl: 7 }, [
  'So the orange people have a store. Everything they\'ve taken off us. Kites. A swing. Rosa\'s rolling pin. One very angry hedgehog.',
  'There are guards with torches. They\'re slow, because running is a hazard. But they look REALLY carefully.',
  'I\'m not saying steal it back. I\'m saying it\'s ours, and it\'s dark, and you\'ve got arms.',
], [
  A('heist', 'Sneak the boxes out, past the torches 🔦 ({n} left)', { at: 'spot', n: 3 }),
  T('kai', 'park', 'Open the boxes with Kai 📦', [
    'Kite. Yo-yo. A jam jar, it says "GLASS!!" on it. What\'s in the little one?',
    'It\'s a skateboard. It\'s TINY. There\'s a K on it, in nail polish.',
    'Dude. This was mine. I fell off it outside the post office when I was six. I lost a tooth. I laughed so hard I got hiccups.',
    'My mum painted that K. She told me the board got stolen.',
    '...Two helmets. Goggles. Knows about my elbow. She said she worked in INSURANCE!',
  ]),
], [
  'Kai\'s MUM runs the Department of Careful? That explains the birthday party. There were elbow pads on the CAKE.',
  'I gave everything back. Except the hedgehog. The hedgehog picked me.',
], { money: 440, xp: 460, stats: { cred: 1 } });

M('k5', 16, 'One Second', 'kai', 'park', { m: ['k4'], lvl: 8 }, [
  'I rang her. I said "Mum, are you the Department of Careful?" She said "Who is asking, and are they sitting down?"',
  'She won\'t talk while I\'m holding my board. She looks at the wheels like they\'re teeth.',
  'You try. She\'s at the post office. She eats her lunch there every day. She thinks I don\'t know.',
], [
  Q('swing', 'careful', 'post', 'Sit down with Warden Careful 🥪', [
    'This is the place. That kerb. No, that one, there. With the chip in it.',
    'I waved at somebody. One second. I don\'t even remember who it was. I\'ve tried. I should like to send them a leaflet.',
    'And when I looked back there was a tooth on the pavement, and my child was sitting next to it, laughing. "Again!" That\'s what I heard. "Again!"',
    '?licence=wheee|There had been a "wheee", you see. Just before. That\'s the last one I remember.',
    'So I put the board in a cupboard. And then the cupboard seemed so sensible.',
  ], 'A skateboard goes past. She holds her breath until it is round the corner.', [
    ['again', '🛹 "Kai got another board."', ['I know. I have followed it for five years, in a van, at eight kilometres an hour.', 'Four thousand falls. I counted them. ...And four thousand times back up. I counted those as well. I didn\'t put them in the report.']],
    ['wave', '👋 "You were waving. That\'s a nice thing to do."', ['It is. Isn\'t it? I was a very good waver. Both arms.', 'I haven\'t waved at anybody since. I nod. It has been extremely safe.']],
    ['scared', '🧡 "You were scared."', ['I was not scared. I was PREPARED.', '...I was so scared that I started a department.']],
  ]),
  A('unfine', 'Help her take in 3 cones', { side: 'care' }),
], [
  'She followed me in a VAN? I thought that was a film crew! I\'ve been doing my best tricks for that van!',
  'There\'s a problem, though. The Department doesn\'t need her any more. It wrote its own rule last night. The rule is "no outside".',
], { money: 520, xp: 560, stats: { charm: 1 } });

M('k6', 16, 'Rule One: No', 'mayor', 'community', { m: ['k5'], lvl: 9 }, [
  'Citizen! A traffic cone the size of a church has closed the park. And the sky above the park.',
  'They call it the Regulation. It eats leaflets and it grows. I signed something, I admit it. There was a little arrow that said "here".',
  'Nothing sensible can hurt it. All my advisers are sensible. So naturally I thought of you.',
], [
  A('reckless', 'Be silly next to the Regulation: jump, dodge, hit it, toot (B), take a photo (P). Never the same thing twice in a row 🤪 ({n} left)', { at: 'park', n: 8 }),
  Q('care_end', 'careful', 'park', 'Kai has brought somebody a skateboard 🛹', [
    'It fell over. In eleven years nobody ever asked what happens if the CONE falls over.',
    '?swing=wave|I waved at somebody on the way here. They waved back. It went on for some time. Neither of us knew how to stop.',
    '?vest=lick|It is a little bit salty. I checked.',
    'Kai: Mum. Get on the board.',
    'I am holding a clipboard in each hand.',
    'Kai: I\'ll hold those. I\'ll hold you as well. That\'s the trick, Mum. That\'s the whole trick.',
  ], 'She has one foot on the skateboard. It is not moving. She is screaming, but politely.', [
    ['push', '🛹 Give her a tiny push', ['AAAAAAAAAA!', 'AAAaaa... oh. Oh, it just GOES. Nobody told me that it just goes!']],
    ['aid', '🩹 "This city needs somebody with plasters."', ['For AFTERWARDS? You mean let them fall, and then simply... be there?', 'I have nine thousand plasters. They\'ve got dinosaurs on them. I never had anybody to give them to.']],
    ['tuesday', '🦺 "Keep the Department. On Tuesdays."', ['One day a week? Cones, forms, everything? And the other six, people just go about... having knees?', 'Tuesdays. I\'ll make a sign. A small one, with round corners.']],
  ]),
], [
  'The park is open! The sky is open! A child fell over, and got up again, and four people clapped.',
  'And I have signed nothing all day. I saw an arrow, and I walked away.',
], { money: 1600, xp: 1000, happy: 15, stats: { fit: 1, charm: 1 } });

// ------------------------------------------------------------------------------------------ 17 · Greener & Greener
M('g1', 17, 'A Slightly Better Sandwich', 'benny', 'fastfood', { m: ['h2'], lvl: 6 }, [
  'I love my flat. I loved it until Tuesday. Then somebody rolled out a lawn across the street, and now I can SEE it.',
  'It\'s so green it hums. There\'s a tiny fence. There\'s a man over there eating a sandwich, and it\'s taller than mine.',
  'I was HAPPY with this sandwich. Go and see who\'s doing this. I can\'t look. I\'m looking. I can\'t stop looking.',
], [
  Q('lawn', 'gwen', 'spot', 'Find out who sells the greener grass 🌱', [
    'Hi, neighbour! Love the shoes. Were those the ones you wanted?',
    'Gwen Greener, of Greener and Greener. We do lawns. Well, we do the lawn OPPOSITE. You never buy the grass, darling. You rent the window that looks at it.',
    'See, over there? That\'s you, if you\'d got up earlier.',
  ], 'Across the street, somebody who looks a lot like you is watering something.', [
    ['buy', '🪟 "How much is the view?"', ['Free! The first look is always free. It\'s the second one that costs you, and you\'ll do that one all by yourself.']],
    ['plant', '🪴 "I\'ve got a plant."', ['One plant. That\'s so brave. Does it have a name?', '...It has a NAME? No, no. I didn\'t say anything. What sort of name?']],
    ['eat', '🐐 Eat some of the lawn', ['You\'re chewing it. That\'s polyester.', 'What does it taste like? No, don\'t tell me. ...Is it better than mine?']],
  ]),
  A('unfine', 'Roll up 3 patches of somebody else\'s lawn 🌱', { side: 'green' }),
], [
  'It\'s gone! There\'s just a street there. And a man. His sandwich is a completely normal size!',
  'Mine tastes good again. It\'s the SAME SANDWICH. What did they do to me?',
], { money: 280, xp: 300, stats: { style: 1 } });

M('g2', 17, 'The Other Side', 'jay', 'tech', { m: ['g1'], lvl: 6 }, [
  'Quick question. Is my chair bad? The chair across the road spins both ways. Mine also spins both ways. But theirs MEANS it.',
  'So I moved my desk over there. Then I looked back, and my old window looked amazing. So I moved back.',
  'I\'ve moved nine times today. I\'m still holding the monitor. Please find out which side is better, so I can put it down.',
], [
  A('greener', 'Go and stand on the greener grass 🌱 ({n} more tries)', { n: 5 }),
  T('gwen', 'here', 'Gwen has been watching', [
    'Five times! Most people stop at three and just sulk.',
    'It\'s always the other one. That\'s not a fault, darling. That\'s the PRODUCT.',
    'Oh, don\'t look at me like that. I live across from the best flat in the city. I can see it from my sink. I know exactly how it feels.',
  ]),
], [
  'So it\'s neither. It\'s whichever one I\'m not in. That\'s not a chair problem, is it?',
  'I put the desk in the middle of the road. It lasted four minutes. Honestly? A great four minutes.',
], { money: 330, xp: 360, stats: { smarts: 1 } });

M('g3', 17, 'Four Point Nine', 'rosa', 'bakery', { m: ['g2'], lvl: 7 }, [
  'Forty years I make bread, and nobody gives me a number. Now I have a number. Four point nine.',
  'Where is the other point one? Who has it? I have been up since Sunday, looking for it under things.',
  'Across the road is a bakery with FIVE. It has no oven, that place. I went to look. It is a photograph of a bakery.',
], [
  { do: 'chat', n: 3, text: 'Ask strangers who took the 0.1 ⭐', say: ['Nobody admits it. One man gives Rosa ten out of five on the spot. But they all saw the same thing: a tall man in a green tie, sighing at the window with his mouth full.'] },
  Q('review', 'glenn', 'spot', 'Find the man in the green tie 👔', [
    'Yes. That was me. Four stars. I\'m Glenn. I\'m the other Greener.',
    'It was the best loaf I ever ate. And I stood there, chewing, and I thought: I bet hers is better.',
    'My sister\'s. Gwen\'s. She lives across the street from me. Everything she has looks so... in a window.',
  ], 'He has half a loaf inside his jacket. He is holding it like a hot-water bottle.', [
    ['star', '⭐ "Give Rosa her star back."', ['There. Five. Oh, that feels nice. ...I wonder what six feels like.']],
    ['taste', '🍞 "What did it taste like?"', ['Warm. Like somebody had made it for me. I didn\'t write that. There are only stars. There isn\'t a box for "for me".']],
    ['window', '🪟 "What\'s in her window?"', ['A plant. One. It leans. It\'s magnificent. I\'ve got forty plants, and not one of them leans like that.']],
  ]),
], [
  'Five! Finally! I look at it, and I feel... nothing. Can you believe it? All that, and it is only a five.',
  'Take the number off the door. Put the basil there.',
], { money: 380, xp: 420, happy: 6, items: { cannoli: 1 } });

M('g4', 17, 'After Dark, Opposite', 'priya', 'bank', { m: ['g3'], lvl: 7 }, [
  'I\'ve been through the books of Greener and Greener. There are two owners. Each of them is convinced that the other one has the bigger half.',
  'It\'s fifty-fifty. I checked it with a ruler.',
  'Gwen walks down the same street every night. No meeting, no receipt. I don\'t like a walk without a receipt. Would you follow her?',
], [
  A('tail', 'After dark, follow Gwen Greener without being seen 🌙 ({n} m)', { who: 'gwen', when: [21, 6], n: 120 }),
  Q('sill', 'gwen', 'here', 'She has stopped under a lamp', [
    'Narrator: Up on the third floor there is a lit window, with forty plants in it, and Glenn at the sink.',
    'Narrator: He looks out. She ducks behind a bin. She looks out. He ducks behind a fern.',
    'He\'s got the good side. He always had the good side. When we were little he got the room with the sun.',
    'I said I didn\'t mind. I was nine. I\'ve been not minding ever since. I\'ve had it printed on vans.',
  ], 'Across the street there is a dark window with one leaning plant. That one is hers.', [
    ['inside', '🚪 "Have you ever been inside his flat?"', ['Inside? You don\'t go INSIDE. Then it\'s only a kitchen.']],
    ['duck', '🌿 "He ducks when you look."', ['He does not. ...Does he? What has HE got to duck about? He\'s got the sun!']],
    ['lean', '🪴 "He thinks your plant is magnificent."', ['That thing? It leans because I never turn it. It\'s been trying to see out of the window for years. Same as me.', '...Magnificent? Glenn said that? With his mouth?']],
  ]),
], [
  'So each of them owns half, and each of them wants the other half. That isn\'t a company. That\'s a breakfast table.',
  'I\'ve drawn up an agreement. It\'s one sentence long. It\'s the best thing I\'ve ever written.',
], { money: 460, xp: 500, stats: { charm: 1 } });

M('g5', 17, 'Swap', 'grandpa', 'post', { m: ['g4'], lvl: 8 }, [
  'Priya got them to sign it. "We swap flats." They both signed so fast that they tore the paper.',
  'I delivered to those two for thirty years. I used to mix up their letters on purpose. I thought they might have to talk.',
  'They\'re moving today. Give them a hand, would you? I\'ve got the knees of a much older house.',
], [
  A('boxes', 'Carry the boxes across the street 📦 ({n} left)', { n: 4 }),
  Q('swap', 'glenn', 'here', 'Something is wrong with the flats', [
    'It\'s the same kitchen.',
    'Gwen: It\'s the same kitchen! It\'s the same TILES!',
    'There\'s a window over the sink. I looked out. I could see my old flat.',
    'Gwen: ...How did it look?',
    'Lovely. It looked lovely. I wanted to live there.',
  ], 'They are standing in the middle of the road with a toaster each. It is the same toaster.', [
    ['laugh', '😂 Laugh', ['Gwen: It isn\'t funny! We built a COMPANY!', 'It\'s a bit funny, Gwen. We sold people the view of our own sink.']],
    ['toast', '🍞 "Make some toast."', ['In whose toaster?', 'Gwen: ...Who cares? Have you got butter? I always thought you\'d have better butter.']],
    ['sun', '☀️ "About the room with the sun..."', ['It faced the bins, Gwen. I never told you. You looked so cross about it, I thought it had to be good.', 'Gwen: You had the BINS? All those years, I was jealous of the BINS?']],
  ]),
], [
  'They talked! In the middle of the road! A bus had to go round them!',
  'There\'s one snag. There\'s a hedge between the two houses. They never looked at it before. Now everybody\'s looking at it. And it likes it.',
], { money: 560, xp: 580, stats: { charm: 1 } });

M('g6', 17, 'The Hedge', 'ollie', 'park', { m: ['g5'], lvl: 9 }, [
  'Do you know anything about hedges? I know about guinea pigs. There\'s a hedge in the park, and it gets bigger when somebody looks at it.',
  'So people came to see how big it was. So it got very big. So more people came.',
  'I tried not looking. I looked at Rex instead, and it shrank! Then I looked to check if it had shrunk.',
], [
  A('hedge', 'Stay close to the Hedge and do NOT look at it 🙈 ({n} s)', { at: 'park', n: 20 }),
  Q('green_end', 'gwen', 'park', 'Gwen and Glenn have their eyes shut', [
    'Is it gone? Can I look?',
    'Glenn: It\'s about this big. It\'s a shrub. It\'s quite a nice shrub.',
    '?review=taste|Glenn: I wrote to Rosa. Not stars. A letter. I said it tasted like somebody made it for me. She sent me a loaf back. And somebody HAD made it for me.',
    '?lawn=plant|How\'s your plant? The one with the name. ...Say hello from me.',
    'So. We\'ve got two flats, four hundred metres of plastic lawn, and a shrub. And we don\'t know what to do. We never looked at this side before.',
  ], 'They are both looking at you. For once it is not to see what you have got.', [
    ['pot', '🪴 "Water your own plant."', ['With what? ...Oh. With WATER. That\'s all it ever wanted?', 'Glenn: Turn it round, Gwen. Let it see the room.']],
    ['door', '🚪 "Leave your doors open. Both of them."', ['Glenn: Then anybody could walk in and see that it\'s only a kitchen!', 'That\'s the end of the whole industry. ...I\'ll put some chairs out.']],
    ['goat', '🐐 "Get a goat."', ['For the lawn? It\'s polyester!', 'Glenn: Gwen. GWEN. The goat doesn\'t mind. It\'s eating the sign.']],
  ]),
], [
  'It\'s just a shrub now. Rex has peed on it. In dog, that means it\'s official.',
  'I did look back once, on my way home. It was exactly the same size as before. Best thing I\'ve seen all week.',
], { money: 1600, xp: 1050, happy: 15, stats: { style: 1, smarts: 1 } });

// ------------------------------------------------------------------------------------------ 18 · Buzz
M('b1', 18, 'You Have One New Everything', 'okafor', 'library', { m: ['s2'], lvl: 6 }, [
  'Something is buzzing in my library. I told it "shh". It sent me a survey about the shh.',
  'A gentleman has put up poles. They buzz when nothing has happened, so that you don\'t miss it.',
  'I opened a book at nine this morning. It is now four o\'clock and I am on page one. But I do know what a stranger in Lisbon had for lunch.',
], [
  Q('alerts', 'buddy', 'spot', 'Follow the buzzing 🔔', [
    'Hey! Hey. Hey you. Hey. You looked! Love that. Thanks for looking!',
    'Buddy Buzz, from Buzz! You\'ll never miss a thing again! Did you know that a man near here just sat down? You would have MISSED that.',
    'He\'s up again! It\'s all going on! Do you want to allow notifications?',
  ], 'He is holding four phones and wearing a fifth. None of them is ringing.', [
    ['allow', '🔔 "Allow."', ['YES! Okay! Here comes your first one! It says... "test". Isn\'t that great? Somebody\'s thinking of you!']],
    ['later', '⏰ "Not now."', ['Not now. Sure! Sure. I\'ll ask again later. ...Is it later? How about now?']],
    ['who', '📵 "Who\'s ringing YOU, Buddy?"', ['Me? Everybody! All the time! Any second now!', '...It\'s the signal. The signal\'s bad just here. It\'s been bad for a while.']],
  ]),
  A('unfine', 'Unplug 3 buzz poles on this block 🔌', { side: 'buzz' }),
], [
  'Listen. ... Did you hear that? No! Neither did I! Magnificent!',
  'And I am on page two! There is a HORSE on page two! Nobody told me!',
], { money: 280, xp: 300, stats: { smarts: 1 } });

M('b2', 18, 'Eyes Up', 'noor', 'park', { m: ['b1'], lvl: 6 }, [
  'I\'ve been photographing the sunset all week. In every picture there are forty people standing in front of it, looking at their hands.',
  'One of them walked into the fountain. Then he gave it two stars.',
  'Sooner or later somebody will walk into something harder than water. Could you tap them on the shoulder? They\'ve forgotten that there\'s an up.',
], [
  A('heads', 'Get {n} more people to look up 📱 (E, before they bump into something)', { n: 5 }),
  T('buddy', 'here', 'Buddy Buzz comes running', [
    'What did you DO? Five people just put me in their POCKET!',
    'They were never alone! I was with them on the toilet! Who else does that for you?',
    'It\'s so quiet in a pocket. Have you ever been in one? It\'s mostly keys.',
  ]),
], [
  'Got it. Five people and a sunset. One of them is crying. He says it\'s "so high resolution".',
  'I\'m not going to post this one. I\'m going to print it, and show it to one person. Here. Look.',
], { money: 330, xp: 360, happy: 6, stats: { charm: 1 } });

M('b3', 18, 'Nine Hundred Days', 'jay', 'tech', { m: ['b2'], lvl: 7 }, [
  'I\'ve got a streak. Nine hundred days. I press the button every day, and the little flame stays alive. I\'ve forgotten what the app is for.',
  'It was either Portuguese or sit-ups. But the flame is SO proud of me.',
  'I\'m at the dentist this afternoon. Somebody has to keep him going while I can\'t feel my face. Please. He\'s only small.',
], [
  A('streak', 'Keep the flame going: reach each buzzing pole in time 🔥 ({n} left)', { n: 6 }),
  Q('streak', 'jay', 'tech', 'Tell Jay how the flame is doing 🔥', [
    'I\'b back! By bouth is a balloon! Is he okay? Is the flabe okay?',
    '?alerts=allow|Oh no. It says you\'ve got one too now. Oh no, he\'s cute.',
    'It says nine hundred and one. And underneath it says "Don\'t stop now!"',
    'When DO I stop, though? Is there a number? I looked for it. There isn\'t a number.',
  ], 'The button is blinking. There are eleven seconds left.', [
    ['press', '🔥 Press it', ['Nine hundred and two! ...I didn\'t feel anything. Is that the dentist, or is that the flame?']],
    ['let', '🌬️ Let it go out', ['Oh. He\'s gone. He did a little puff of smoke.', 'My hands feel weird. What do people do with these? Is this what a table feels like?']],
    ['sendoff', '🎺 Give it a proper send-off', ['Goodbye, Flame. You were there every night at two minutes to midnight. You never once asked me how I was.', '...Huh. He really never did, did he?']],
  ]),
], [
  'I went to the bakery and I learned a word of Portuguese. From a person! "Obrigado." It means thank you.',
  'So, obrigado. That\'s the whole course. I think I\'ve finished it.',
], { money: 380, xp: 430, stats: { fit: 1 } });

M('b4', 18, 'Your Call Is Important to Us', 'priya', 'bank', { m: ['b3'], lvl: 7 }, [
  'I rang Buzz to cancel. I have been on hold since Monday. The music is one note. It is winning.',
  'They said my call was important to them. I asked how important. They put me on hold to find out.',
  'Somebody has to stay on the line until the very end without pressing anything. It will offer you things. You are quite easily offered things.',
], [
  A('hold', 'Stay on the line at the phone box. Do NOT press E for {n} s ☎️', { at: 'spot', n: 22 }),
  Q('hold', 'buddy', 'here', 'Somebody has picked up', [
    'You stayed on. Nobody stays ON. You got all the way through to... it\'s just me. Hi. It was always just me.',
    'There\'s no other department. I do all the voices. "Billing" is me, holding my nose.',
    'Do you want to cancel? You can cancel. Or we could not cancel, and you could tell me about your day?',
  ], 'Under all the phones there is an old one with a wire. He keeps turning it the right way up.', [
    ['talk', '🗣️ Tell him about your day', ['And then what? ...A GOOSE? ...No! And what did you say to the goose?', 'That was eleven minutes. I didn\'t buzz once. Did you notice? I noticed.']],
    ['old', '☎️ "What\'s the old phone for?"', ['That? Nothing! That\'s just the one I... it has to stay charged. It\'s got a wire, so it\'s always charged. I check anyway.']],
    ['cancel', '✂️ "Cancel, please."', ['Okay. Done. "We\'re sorry to see you go." I write those myself, you know. I always mean it.']],
  ]),
], [
  'Cancelled! After four days! I feel like a woman on top of a mountain!',
  'He rang me afterwards, to ask if I was happy with the cancelling. I said yes. He said "great". And then neither of us hung up for a while.',
], { money: 460, xp: 500, stats: { charm: 1 } });

M('b5', 18, 'The Number on the Cup', 'marcel', 'metro', { m: ['b4'], lvl: 8 }, [
  'You know everybody. Do you know a man called Buddy? Talks fast, can\'t sit down. He\'d be, oh, forty-one now.',
  'That\'s my little brother. We used to share a room. I\'d say "goodnight", and he\'d say "goodnight", and then I\'d say it back. We could keep that up until one in the morning.',
  'I lost my phone, and then I lost the place where the phone was. I wrote his number on my coffee cups, so I\'d always have it. And then somebody tidied up.',
], [
  { do: 'collect', what: 'clue', n: 4, text: 'Find the cups with the numbers on them ☕🔍' },
  Q('call', 'marcel', 'metro', 'Bring Marcel the number ☕', [
    'That\'s a seven. That\'s a one. That\'s a coffee ring. Or a zero.',
    'So that\'s it. That\'s his number. ...What if he\'s busy? He was always a busy boy. He\'ll have a hundred people ringing him.',
    'Narrator: There is one phone box left in the city that still takes coins. Marcel has been sitting next to it for six years.',
    'I\'ve got the coin. I\'ve had the coin the whole time.',
  ], 'He holds out the phone. His hand isn\'t quite steady.', [
    ['dial', '☎️ Dial it for him', ['Narrator: It rings once. It doesn\'t get as far as twice.', 'Buddy: HELLO? Hi! Hello! Don\'t hang up! You don\'t have to buy anything!', '...Goodnight, Buddy.', 'Buddy: ...', 'Buddy: Goodnight, Marcel.']],
    ['stay', '🤝 Stand next to him while he dials', ['Narrator: He gets it wrong twice. You both pretend it was the coin.', 'Buddy: HELLO? Hi! Hello! Don\'t hang up!', '...Goodnight, Buddy.', 'Buddy: ...Goodnight, Marcel.', 'Goodnight, Buddy.']],
    ['pizza', '🍕 Dial, and order a pizza', ['Buddy: HELLO? No, this isn\'t a pizza... wait, I can GET you a pizza! What size? Don\'t hang up!', 'No olives. He hates olives.', 'Buddy: ...Who said that? Who just said that about the olives?']],
  ]),
], [
  'He\'d left me four hundred and six messages. On the old number. He read me some of them. Most of them say "it\'s me, nothing happened".',
  'And then we said goodnight. We were still at it when the first metro came.',
], { money: 560, xp: 600, happy: 12, stats: { charm: 1 } });

M('b6', 18, 'The Big One', 'zoe', 'music', { m: ['b5'], lvl: 9 }, [
  'Okay. So. The phone mast stood up.',
  'Buddy went round and switched everything off. He thanked every pole, it was sweet. And then the big mast said "YOU HAVE ONE NEW NOTIFICATION" and it grew LEGS.',
  'It wants everybody to look at it. It\'s so loud that my headphones took ME off.',
], [
  A('plugs', 'Pull out the plugs of the Big One 🔌 (E at each one, {n} left)', { at: 'landmark', n: 4 }),
  Q('buzz_end', 'buddy', 'landmark', 'Two brothers on a step', [
    'It\'s off. Is this what it sounds like? There\'s a BIRD. Has that been on the whole time?',
    'Marcel: Since about six this morning. He does the same song every day. He\'s not very good.',
    '?hold=talk|How did it end, with the goose? I\'ve been wondering since Thursday. I didn\'t ping you. I just wondered. It\'s nice, wondering.',
    '?streak=sendoff|I heard about the little flame. I wanted to send flowers. I sent a picture of flowers. I can see now that it isn\'t the same.',
    'Forty thousand poles. And there was one person I wanted to hear from. That\'s terrible maths, isn\'t it?',
  ], 'Between them, on the step, is one phone. It is lying face down.', [
    ['one', '📞 "One call a day. A real one."', ['Just one? And I can\'t say "hey" nine times?', 'Marcel: You can say it once and mean it.', '...Hey.']],
    ['birds', '🐦 "Put birdhouses on the poles."', ['And then they\'d buzz all by THEMSELVES? That\'s... that\'s just birds. Somebody already invented it.', 'Marcel: Let\'s get the bad one a singing teacher.']],
    ['steps', '🪜 "There\'s room on these steps."', ['Marcel: He\'ll want the side with the sun.', 'I\'ve got chairs! I\'ve got four hundred chairs! They were for the waiting room.']],
  ]),
], [
  'Silence. And then a bird. And then somebody two streets away laughed at something.',
  'I recorded it. Forty seconds. I\'m opening with it tonight, and nobody will know what hit them.',
], { money: 1600, xp: 1100, happy: 15, stats: { charm: 1, cred: 1 } });

M('party', 18, 'Too Much Food, on Purpose', 'rosa', 'bakery', { m: ['k6', 'g6', 'b6'], lvl: 9 }, [
  'I have made too much. On purpose. Tell everybody. Tell the orange one, tell the two green ones, tell the one with the telephones.',
  'We put the chairs in the road. If a car comes, the car can have soup.',
], [
  { do: 'buy', item: 'groceries', text: 'Rosa needs more tomatoes 🛒 (buy groceries)' },
  Q('party', 'rosa', 'bakery', 'Sit down at the long table 🍝', [
    'Careful: This table has four corners. I counted them. I am going to sit next to one anyway.',
    'Gwen: Whose pie is that? It\'s better than... it\'s a nice pie. Glenn, I said it\'s a nice pie, and I stopped there. Did you hear me stop?',
    'Buddy: Nobody has looked at a phone for an hour! I\'ve been counting! ...I\'ll stop counting. Hey, Marcel. Hey.',
    'Marcel: Hey.',
    'And you. Sit. You have been standing up for this whole city since the day you came.',
  ], 'There is a plate with your name on it. The name is spelled wrong. It is the best plate you have ever had.', [
    ['eat', '🍝 Eat', ['Slowly! ...No. Fast is also good. It means that it is hot.']],
    ['toast', '🥂 "To falling over, the wrong grass, and bad signal!"', ['Careful: To knees!', 'Buddy: Is that a toast, or a warning?']],
    ['dishes', '🧽 "I\'ll do the washing up."', ['Gwen: You\'ll do it better than I...', 'Glenn: Gwen.', 'Gwen: You\'ll do it. Lovely. Thank you.']],
  ]),
], [
  'They stayed until the street lamps came on. Nobody said goodbye. They said "same time on Thursday", and that is better.',
], { money: 2500, xp: 1400, happy: 20, stats: { charm: 1, style: 1, fit: 1 } });

// ------------------------------------------------------------------------------------------ 19 · The Odd Machines (each one gives you a power)
const O = (id, title, giver, at, req, intro, way, power, text, say, use, outro, reward) => M(id, 19, title, giver, at, req, intro, [
  A('odd', text, { way, power }), say, ...(use ? [{ do: 'count', key: 'superuse', n: 1, text: use }] : [])], outro, reward);
const can = lines => T('machine', 'here', 'The Odd Machine has something for you 🥤', lines);

O('o1', 'The Machine That Said "Not You"', 'benny', 'fastfood', { m: ['c1-couch'], lvl: 2 }, [
  'There\'s a vending machine by the bins. It wasn\'t there at breakfast. I know every machine in this town. We\'re close.',
  'It\'s got one button, and the button says YES. I pressed it, and it said "not you". To ME!',
  'And then it walked away! It left sticky footprints! Follow them. And if it sells crisps, you tell me FIRST.',
], 'prints', 'strong', 'Follow the sticky footprints 👣', can([
  'Good day. Please insert a need. ...Thank you. That is a big one.',
  'One can of BIG FEELINGS. Returned by R., a baker. Used once, to lift an oven off a cat. She kept the cat.',
  'It wears off quickly. They all wear off. They are only borrowed.',
]), 'Open the can: press Z 💪', [
  'So what did it sell you? FEELINGS? Not even a small crisp?',
  'If you practise with your points, it lasts longer, you know. Phone, Character. That\'s what I did with gravy.',
], { money: 60, xp: 160 });

O('o2', 'The Shy One', 'kim', 'gym', { m: ['o1'], lvl: 3 }, [
  'A FRIDGE just jogged past me! Great posture! Terrible breathing!',
  'I went after it. When I look at it, it runs away. When I don\'t look at it, it stands there and hums, like it\'s waiting for a bus.',
  'So don\'t look at it! Go BACKWARDS, champ! It\'s fantastic for your calves!',
], 'shy', 'fast', 'Get to the Machine without looking at it 🙈 (it runs when you look)', can([
  'Please don\'t look at me. I am shy. It was in the brochure.',
  'One can of DOUBLE ESPRESSO. Returned by K., a trainer. She drank two and could see Thursday.',
  'Do not open it indoors.',
]), 'Press Z, then run ☕ (J: the next can)', [
  'You did it BACKWARDS! I\'m so proud! I\'m crying! It\'s sweat! It\'s both!',
], { money: 90, xp: 220, stats: { fit: 1 } });

O('o3', 'Nobody in Particular', 'noor', 'park', { m: ['o2'], lvl: 4 }, [
  'You see that cat? It\'s in eleven of my photos. It\'s always sitting next to a square shadow, and there\'s never anything there that\'s square.',
  'I think it knows where the machine lives.',
  'You can\'t ask a cat. But you can walk behind it and pretend that you were going there anyway.',
], 'cat', 'unseen', 'Follow the cat. Not too close 🐈', can([
  'You brought the cat. The cat works here.',
  'One can of NOBODY. Returned by N., a photographer. She used to drink it before parties.',
  'When she brought it back she said, "I don\'t need it any more. Somebody saved me a seat."',
]), 'Vanish: press Z 👻', [
  'So that\'s where it went. ...Did you try it? It\'s useful. I\'m not sorry I had it.',
  'Just don\'t stay in there, okay? It\'s very easy to stay in there.',
], { money: 120, xp: 280, stats: { smarts: 1 } });

O('o4', 'Spanners Do Not Fly', 'dmitri', 'garage', { m: ['o3'], lvl: 5 }, [
  'All my spanners are on the roof. I did not put them on the roof. They went up. In a line. Like geese.',
  'Something up there is humming. It is a good hum. I have respect for this hum.',
  'You climb. I hold the ladder. I don\'t have a ladder. I will stand here and hold the idea of a ladder.',
], 'roof', 'magnet', 'Climb up to the humming on the roof 🧲', can([
  'Mind the spanners. They are fond of me.',
  'One can of COME HERE. Returned by D., a mechanic. It was a lonely winter. He wanted somebody to come closer. He got spoons.',
]), 'Call everything to you: press Z 🧲', [
  'Hm. It told you about the winter. ...Yes. Well. Now I have you, and the noise in the scooter.',
  'Keep the spoons.',
], { money: 150, xp: 340, stats: { cred: 1 } });

O('o5', 'Two of Them Are Lying', 'grandpa', 'post', { m: ['o4'], lvl: 6 }, [
  'There are three machines out there, all alike. Two of them are lying.',
  'I asked them which one was the real one. Two of them said "me". The third one said "please insert coin", but it sounded embarrassed.',
  'When I carried the post, the real thing was always the one with a scratch on it. If something\'s been used, somebody needed it. Look for the scratch.',
], 'trio', 'time', 'Find the real Odd Machine: the one with a scratch (E) 🥤🥤🥤', can([
  'You found the scratch. A child did that in 1974, with a key. I was very fond of that child.',
  'One can of LONG AFTERNOON. Returned by W., a postman. Everything slows down, except for you.',
  'He could have used it to be early. He says he used it to hear the ends of stories.',
]), 'Slow the afternoon down: press Z ⏳', [
  'I had one can left over, and no more letters. So I gave it back. I\'ve got all the afternoons I need now.',
  'Did I ever tell you about the dog at number nine? Sit down. It\'s long.',
], { money: 180, xp: 400, stats: { smarts: 1 } });

O('o6', 'Other Side, Please', 'luna', 'park', { m: ['o5'], lvl: 7 }, [
  'There\'s a door in the middle of the street. Just a door. No house. I knocked. A voice said "other side".',
  'So I went round to the other side and knocked again. The voice said "other side".',
  'Then I just opened it, and walked through, and I came out two streets away. I was already WALKING, that\'s what gets me.',
], 'doors', 'ghost', 'Go through the doors that shouldn\'t be there 🚪', can([
  'You used the door. Most people want to talk to it.',
  'One can of EXCUSE ME. Returned by L., an artist. She was locked out one night, so she walked through the wall. She painted it on the way.',
  'A wall is mostly habit. Do not stop halfway to think about it.',
]), 'Walk through a wall: press Z, then go 🚪', [
  'I was nineteen, it was raining, and I\'d had it with doors. That\'s all. That\'s the whole story.',
  'Did you see the mural on the inside? No? It\'s really good. Nobody\'s ever seen it.',
], { money: 220, xp: 460, stats: { style: 1 } });

O('o7', 'Bassline', 'zoe', 'music', { m: ['o6'], lvl: 8 }, [
  'Somebody out there is playing the best bassline I\'ve heard all year, and it isn\'t me.',
  'It\'s a FRIDGE. It\'s the motor. It goes "mmm-mm-mmm". I\'ve been trying to write that for six years.',
  'It drops notes when it walks. Real ones, on the pavement. Follow them, and tell it that I\'d like to work together.',
], 'notes', 'stage', 'Follow the notes on the pavement 🎵', can([
  'Tell her I only do weddings.',
  'One can of MAIN STAGE. Returned by Z., a DJ. She was terrified before her first show, and she held on to this can the whole night.',
  'It was not until the end that she noticed she had never opened it.',
]), 'Make everybody dance: press Z 🪩', [
  'It told you that? ...Yeah. I still get scared, by the way. Every time. I just know the way now.',
], { money: 260, xp: 520, stats: { cred: 1 } });

M('o8', 19, 'The Last Can', 'max', 'home', { m: ['o7'], lvl: 9 }, [
  'So there was a vending machine on the stairs. It asked if I was you. I said I was "a you".',
  'It says it\'s got one can left, and then it would like to sit down.',
  'It sounded tired, cuz. I didn\'t know that fridges could sound tired. Go easy on it.',
], [
  A('odd', 'Five machines. Only one has been scratched (E) 🥤', { way: 'trio', many: 5, power: 'crew' }),
  Q('lastcan', 'machine', 'here', 'The last can 🥤', [
    'One can of OVERTIME. Returned by... {name}.',
    'It says here that you tried to be there for everybody at once. At one point there were three of you.',
    'That was the last one. I am empty now. It\'s a nice feeling. It echoes.',
    'Everything I sold was something that somebody didn\'t have to carry any more. There is a slot for that, on my side. Nobody ever asks about the slot.',
  ], 'The slot says RETURNS. It is exactly the size of whatever you are thinking of.', [
    ['sorry', '😬 Put in one "sorry" too many', ['Thank you. That was heavy. I know somebody who has never said one. I will give it to him.']],
    ['worry', '🌧️ Put in a worry about tomorrow', ['Accepted. Tomorrow will come with empty hands. You may shake them.']],
    ['sock', '🧦 Put in a sock', ['A sock. ...Left. I know a Baron who will pay well for this.']],
  ]),
  { do: 'count', key: 'superuse', n: 1, text: 'Be three people: press Z 👥' },
], [
  'It\'s in our kitchen now. It hums all night. I don\'t mind. It only knows one song, and it\'s the fridge song.',
], { money: 400, xp: 800, happy: 10, stats: { charm: 1, fit: 1 } });

// ------------------------------------------------------------------------------------------ one-day villains (chapter 10)
S('s-sockbaron', 'Only the Left Ones', 'kim', 'gym', { m: ['c1-couch'], lvl: 3 }, [
  'Kim: My left sock is gone! Everybody\'s left sock is gone! I\'ve been training in circles all morning!',
  'Kim: Somebody in a purple hat ran off with a sack. He keeps dropping them. Pick them up, champ, and then pick HIM up!'],
  [{ do: 'collect', what: 'sock', n: 5, text: 'Pick up the left socks 🧦' },
    T('sockbaron', 'spot', 'Face the Sock Baron 🧦', ['Aha! You found me! By following my extremely clear trail of socks!', 'You ask why only the left ones? Because everybody already blames the washing machine! It is the PERFECT crime!', 'I have nine thousand left socks. I have two feet. Both of them are right feet. It is a very sad story, and I am now going to run away from it!']),
    { do: 'chase', who: 'sockbaron', at: 'here', time: 75, speed: 6.2, text: 'Catch the Sock Baron! 🏃' }],
  ['Kim: You got my sock! It\'s inside out and it smells of ambition!', 'Kim: He starts here on Monday, by the way. Leg day. BOTH legs.'], { money: 140, xp: 260, stats: { fit: 1 }, rel: { kim: 10 } });

S('s-decaf', 'Something Is Wrong with the Coffee', 'bouchard', 'cafe', { m: ['c1-couch'], lvl: 4 }, [
  'Bouchard: I have had nine coffees and I fell asleep standing up. In a chase. I was the one in front.',
  'Bouchard: Somebody is swapping all the coffee in town for decaf. Ask around. Quietly. Everybody is very tired.'],
  [{ do: 'visit', kinds: ['cafe', 'bakery', 'grocery'], text: 'Check the coffee at 3 places ☕', say: ['The café is snoring. The bakery has put salt in the cake. At the grocery, a man in a cape has just tiptoed out of the back door with a blanket.'] },
    T('decaf', 'spot', 'Confront Captain Decaf ☕', ['Shhh. You will wake them.', 'Look how peaceful they are. Nobody has honked since ten o\'clock. A banker is asleep on a pigeon. The pigeon is fine with it.', 'I have not slept since I opened my café, you see. Eleven years of other people\'s mornings. I thought that if everybody ELSE lay down...']),
    { do: 'chase', who: 'decaf', at: 'here', time: 90, speed: 5.4, text: 'Catch Captain Decaf. He\'s yawning 🥱' }],
  ['Bouchard: We didn\'t arrest him. We gave him the cell with the good pillow, and we left the door open.', 'Bouchard: He\'s been out for fourteen hours. That\'s the best police work I\'ve done all year.'], { money: 180, xp: 300, happy: 5, rel: { bouchard: 12 } });

S('s-parking', 'She Has Fined the River', 'dmitri', 'garage', { m: ['c3-scooter'], lvl: 5 }, [
  'Dmitri: I got a parking ticket. For my garage. It says the building has been here "longer than two hours".',
  'Dmitri: She also fined a tree, a statue, and Mrs. Lavoie, who was standing still. This is Baroness von Parking. Somebody must be parked in HER way.'],
  [{ do: 'photo', of: 'landmark', text: 'Take a picture of a landmark. It has a ticket on it 📸' },
    T('parking', 'spot', 'Talk to Baroness von Parking 🅿️', ['Halt. How long have you been standing there? ...Thirty seconds? That will be four dollars.', 'I have fined the river. It refuses to leave. I have fined the moon, which is obviously parked.', 'Somebody once took my space. ONE time. It was raining, and I had soup. I decided there and then that nobody would ever stop anywhere again.']),
    { do: 'chase', who: 'parking', at: 'here', time: 80, speed: 6.4, text: 'Catch the Baroness! She isn\'t allowed to stop 🏃' }],
  ['Dmitri: I painted a space for her. In front of my garage. It says "Baroness". It has a small crown.', 'Dmitri: She sat in it for one hour with a soup. Then she un-fined the river.'], { money: 240, xp: 340, rel: { dmitri: 12 } });

S('s-moon', 'One Moon, Good Condition', 'mayor', 'community', { m: ['c2-room'], lvl: 5 }, [
  'Mayor Tremblay: Citizen, I have done something wonderful. I have bought the moon. For the city. It was a bargain.',
  'Mayor Tremblay: The gentleman gave me a key. It does not seem to fit. Could you go somewhere high and see if it says anything on the back?'],
  [{ do: 'go', to: 'tall', text: 'Go to the tallest building and have a look at our moon 🌙' },
    T('moonman', 'here', 'There is somebody selling telescopes', ['Ah, a neighbour! Interested in the moon? One owner, full of light, some craters. The craters are original.', 'Sold? To the mayor? Well, yes. And to a dentist, and to a very nice couple from the next town. It\'s a big moon. They can share.', 'All right! I don\'t own it! But have you ever watched somebody look up and think "that\'s MINE"? They stand up straighter! I sell posture!']),
    { do: 'chase', who: 'moonman', at: 'here', time: 80, speed: 6.6, text: 'He\'s off with the city\'s money! 🏃' }],
  ['Mayor Tremblay: You got the money back! And he left the key. I have hung it over my desk.', 'Mayor Tremblay: I still look up at night and think "that one\'s ours". It turns out that is free.'], { money: 260, xp: 360, stats: { smarts: 1 } });

S('s-mime', 'The Silent Treatment', 'busker', 'park', { m: ['f1'], lvl: 5 }, [
  'Mo: Listen. No, really, listen. I\'m playing right now. Nothing\'s coming out!',
  'Mo: All the notes are gone. A mime went past with a very full suitcase, and it was HUMMING. He said nothing. That\'s how I know that it was him.'],
  [{ do: 'collect', what: 'note', n: 4, text: 'Catch the notes that fell out of the suitcase 🎵' },
    T('mime', 'spot', 'Question the Mime 🤐', ['Narrator: The Mime is trapped in an invisible box. The Mime has found an invisible window. The Mime climbs out and locks it behind him.', 'Narrator: You ask why he took the music. He points at his ear. He draws a small house in the air, and a radio in the house, and somebody turning it off.', 'Narrator: Then he pulls an invisible rope, starts an invisible motorbike, and falls over an entirely real bin.']),
    { do: 'chase', who: 'mime', at: 'here', time: 75, speed: 6.3, text: 'After that Mime! He\'s on an invisible motorbike 🏍️' }],
  ['Mo: They\'re back! Oh, I missed you, B flat.', 'Mo: He\'s playing with me on Fridays now. He\'s on invisible drums. I don\'t want to be rude, but he\'s a bit loud.'], { money: 220, xp: 340, stats: { charm: 1 } });

S('s-intern', 'Villain for a Day', 'chad', 'bank', { m: ['s-smooth', 's-sockbaron'], lvl: 6 }, [
  'Chad: Psst. I\'m starting a League of Villains. It\'s me, and a pigeon called Kevin. Kevin\'s the treasurer.',
  'Chad: We need an intern. You\'d have to be awful for one afternoon. There\'s a form, a cape and a dental plan. Are you in?'],
  [{ do: 'count', key: 'farts', n: 3, text: 'Evil task 1: make 3 rude noises in public (B) 💨' },
    { do: 'count', key: 'smash', n: 5, text: 'Evil task 2: knock over 5 things that weren\'t doing anything (F) 💥' },
    { do: 'count', key: 'helped', n: 1, text: 'Evil task 3: find somebody who needs help, and... hm. (E) 🙋' },
    T('chad', 'bank', 'Report to the League of Villains 😈', ['Rude noises, good. Property damage, very good. And then you were supposed to laugh at somebody in trouble. What does it say here? "Carried her bags"?', 'You carried her BAGS? To her DOOR?', 'Kevin has written something. It says "coo". I think he is disappointed. I think I am, too. ...Were they heavy? Is she all right?'])],
  ['Chad: You\'re fired. It\'s the nicest I\'ve ever fired anybody. Keep the cape.', 'Chad: The League has voted, by the way. We\'re a bowling team now. Kevin is dreadful.'], { money: 300, xp: 400, stats: { cred: 1, charm: 1 } });

// ------------------------------------------------------------------------------------------ the three as daily villains (cft-story.js)
const ST = D.STORY;
Object.assign(ST.LINES, { care: ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'], green: ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'], buzz: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'] });
Object.assign(ST.END, { care: 'care_end', green: 'green_end', buzz: 'buzz_end' });
Object.assign(ST.FROM, { care: 'k1', green: 'g1', buzz: 'b1' });
Object.assign(ST.SIDES, {
  care: { n: 'The Department of Careful', short: 'Careful', e: '🦺', boss: 'careful', staff: ['m2', 'w6'], wash: [1.45, 0.7, 0.18, 0.6], tint: [1.5, 0.78, 0.3, 0.8], sky: [1.25, 0.82, 0.5], prop: 'giant cone', verb: '🦶 Knock over the cone', col: '#ff7a1a', word: 'BONK!', puff: '🔶', done: 'KNEES ALLOWED AGAIN!',
    moves: ['The Department of Careful has closed {street}. It was found to contain corners.', 'Cones have been put round {street}. There are cones round the cones.', 'A bench near {street} has been taken away for questioning.', 'Stairs near {street} are now "a slope with opinions". Please use the other street.'],
    say: ['Is it safe to answer that?', 'I\'m allowed out until four.', 'I had soup. Cold. To be sure.', 'Don\'t lean on that. Don\'t lean.', 'I used to skip, you know.'],
    npc: ['Slow down! You\'re making a breeze!', 'Have you done the course for that?', 'That\'s a corner. I\'d stand back.', 'Please blink one eye at a time.', 'This cone is new. Say hello to the cone.', 'I\'m not running. I\'m walking with concern.'],
    hit: ['I have a helmet for this!', 'That\'s going in the book!', 'Ow! ...As predicted!'],
    note: ['"Dear {name}, you jumped off a wall today. I had to sit down. W. C."', '"I tested the slide. For work. Four times. W. C."', '"The hedgehog is well. It has bitten two colleagues. W. C."'] },
  green: { n: 'Greener & Greener', short: 'Greener', e: '🌱', boss: 'gwen', staff: ['w2', 'm5'], wash: [0.6, 1.35, 0.35, 0.55], tint: [0.55, 1.35, 0.4, 0.8], sky: [0.75, 1.15, 0.7], prop: 'rented lawn', verb: '🌱 Roll up the lawn', col: '#3fbf3f', word: 'FWUMP!', puff: '🌿', done: 'YOUR SIDE IS LOVELY!',
    moves: ['Greener and Greener rolled out a lawn near {street}. The people opposite have stopped eating.', 'Somebody near {street} got a slightly better door. Now everybody wants a door.', 'The houses near {street} have been turned round, so that they can look at each other.', 'A family near {street} is having a wonderful time. They are paid by the hour.'],
    say: ['Is yours bigger?', 'I was happy until I looked over there.', 'They\'ve got a pond. We\'ve got a puddle.', 'I bet THEY never have to queue.', 'My holiday was nice. Theirs was nicer.'],
    npc: ['Love your place! It\'s so... cosy!', 'Have you seen number twelve? Don\'t. Well, look.', 'Is that what you\'re wearing? Brave!', 'You could have this! You won\'t. But you could!', 'Everybody else on this street has one.'],
    hit: ['My other face is nicer!', 'I bet you hit HER softer!', 'Ooh! Is that the new model?'],
    note: ['"You looked happy today. Where did you get that? G. G."', '"I tried your bench. It is just a bench. How do you do it? G."', '"I saw you laugh with your mouth full. I practised it. It isn\'t the same alone. Gwen"'] },
  buzz: { n: 'Buzz', short: 'Buzz', e: '🔔', boss: 'buddy', staff: ['m12', 'w4'], wash: [0.95, 0.5, 1.5, 0.55], tint: [0.95, 0.6, 1.5, 0.8], sky: [0.95, 0.75, 1.3], prop: 'buzz pole', verb: '🔌 Unplug the pole', col: '#a259ff', word: 'BZZzzt!', puff: '⚡', done: 'IT\'S SO QUIET!',
    moves: ['Buzz has put up poles near {street}. They would like you to know that they have put up poles.', 'Everybody near {street} just got a message. It says "message".', 'A man near {street} has been told that he might like another man near {street}.', 'The traffic lights near {street} now ask for your email address.'],
    say: ['Hang on, I just got one.', 'Sorry, what? Sorry. What?', 'It says I walked. I KNOW I walked.', 'Two hundred likes! Who are they?', 'Don\'t go. Say something. I\'ll film it.'],
    npc: ['Hey! Did you see it? You saw it. Did you see it?', 'Somebody you don\'t know had a birthday!', 'Would you like updates about the updates?', 'You stood still for four seconds! Are you okay?', 'Swipe me!'],
    hit: ['Was that a like?', 'Ow! Shared!', 'You have been blocked! ...You have been unblocked!'],
    note: ['"Hey. B."', '"Hey, it\'s me. Nothing happened. I just thought I\'d say. B."', '"You walked past twice today and you were humming. You don\'t have to reply. B."'] },
});
Object.assign(ST.ENDS, {
  care: { push: ['🛹 She goes "wheee"', 'Warden Careful skates every day at four, with both arms out. You are braver for it: your super powers last 15% longer.'], aid: ['🩹 Nine thousand plasters', 'When you are badly hurt, somebody in one helmet is there with a dinosaur plaster: you slowly heal while your health is low.'], tuesday: ['🦺 Careful on Tuesdays', 'Every seventh day the Department pays you to count its cones. The other six, everybody has knees.'] },
  green: { pot: ['🪴 The plant can see the room', 'Gwen turned the pot round. You wake up a bit happier every day, on your own side of the street.'], door: ['🚪 Two open doors', 'It really is only a kitchen. There is something on your doorstep every morning: they made too much.'], goat: ['🐐 The goat has eaten the company', 'It started with the sign. The city laughs more: 10% more XP.'] },
  buzz: { one: ['📞 One call a day', 'Your phone rings once each morning, and it is somebody. You start the day happier.'], birds: ['🐦 Forty thousand birdhouses', 'The poles sing by themselves now. Badly. You notice more on your walks: 10% more XP.'], steps: ['🪜 Room on the steps', 'The brothers know where everything is, and who dropped it. They keep a few coins for you every morning.'] },
});
ST.BOSS = {   // the last step of each line: a MEGA figment that looks like what it sells (cft-rogues.js builds them)
  care: { id: 'cone', kind: 'brute', make: 'cone', size: 10, n: 'The Regulation', e: '🔶', breath: 'honk', line: 'NO. (It is a complete sentence.)' },
  green: { id: 'hedge', kind: 'brute', make: 'hedge', size: 9, n: 'The Hedge', e: '🌿', breath: 'honk', line: 'Look at me. No, really. LOOK at me.' },
  buzz: { id: 'mast', kind: 'brute', make: 'mast', size: 11, n: 'The Big One', e: '📡', breath: 'honk', line: 'YOU HAVE 1 NEW ME.' },
};
ST.ACTLINES = {
  wrapped: ['Mmmf!', 'Mm mm mmf?', 'I can\'t feel my elbows!', 'Is it Tuesday?', 'I only went out for milk!'],
  popped: ['Oh! Air!', 'I can BEND!', 'Thank you! I\'m going to go and touch a wall!', 'Milk! I was getting milk!', 'I\'ve got ELBOWS!'],
  slow: ['Slower. You\'re nearly enjoying it.', 'Lovely. Like a warm potato.', 'Mind that leaf.', 'Both feet. Good. Those are the right ones.', 'Don\'t look at the butterfly. That is how it starts.'],
  torch: ['Who goes there? Slowly?', 'I heard a fun noise!', 'Stop! Or walk away at a sensible speed!'],
  reckless: { jump: ['You left the GROUND?', 'WHEEE!'], dodge: ['That was a ROLL. In PUBLIC.', 'YAHOO!'], hit: ['You TOUCHED it!', 'BONK!'], fart: ['That is not in ANY of the forms!', 'PFFRT!'], fall: ['From up THERE?', 'GERONIMO!'], power: ['You drank WHAT?', 'KAPOW!'], photo: ['You\'re SMILING at it!', 'SAY CHEESE!'] },
  again: 'It has already written a rule about that one. Do something else!',
  greener: ['It was greener from over there.', 'Hm. That one looks better now.', 'No, wait. The first one.', 'This is the one! ...Is it?', 'Both of them are just grass. One of them is not even grass.'],
  boxes: ['A box marked "things she would be jealous of". It is full of spoons.', 'A box marked "good butter dish". There is an identical one coming the other way.', 'A box marked "photos". In every single one, they are both looking out of the frame.', 'A box marked "DO NOT LOOK, GWEN". It is a birthday present. It is eleven years old.'],
  hedge: ['Don\'t look!', 'It rustled. It wants you to look.', 'You looked!', 'Think about soup.', 'It is doing something really cool behind you. Don\'t look.'],
  phone: ['📱 ...', '📱 ha', '📱 hold on', '📱 no way', '📱 liked it'],
  lookup: ['Oh! There\'s a SKY!', 'Is it always this big?', 'You\'ve got a face!', 'Where am I? I live in the NEXT TOWN!', 'There are BIRDS! Who\'s been doing birds?'],
  bump: ['Ow! Who put a street there?', 'Rude lamp post. One star.', 'Sorry, madam. ...That\'s a tree.'],
  hold: [['Your call is important to us. Press E for more music.', 'E: more music'], ['Did you know you can win a hat? Press E for the hat!', 'E: FREE HAT'], ['You are number nine thousand in the queue. Press E to be number four!', 'E: jump the queue'], ['Somebody has said something about you. Press E to hear what!', 'E: WHAT did they say?'],
    ['Are you still there? Press E if you are still there!', 'E: I\'m here'], ['We miss you already. Press E to hear how much.', 'E: how much?']],
  held: 'Thank you for pressing. You are now back at the beginning. Your call is important to us.',
  streak: ['Yes! Again!', 'He\'s so proud of you!', 'Don\'t stop now!', 'One more! And one more after that!', 'You\'re on FIRE! He is, too!'],
};

// ------------------------------------------------------------------------------------------ super powers (cft-super.js)
// Each can starts weak and short; every character point on it makes it last longer, come back sooner and do more.
D.SUPER = {
  MAX: 5, SECS: [4, 6, 8.5, 11.5, 15], CD: [80, 66, 54, 43, 32],     // seconds it works / seconds until the next one, by rank
  CAN: 5,                                                        // an odd can found in the street: this many seconds for free
  LIST: [
    { id: 'strong', e: '💪', n: 'Big Feelings', word: 'BIG FEELINGS!', col: 0x5fd04a, d: 'You grow, and everything you hit flies.', up: ['Hits x2', 'Hits x2.6, and one bonk flattens a car', 'Hits x3.3, every landing is a shockwave', 'Hits x4', 'Hits x5, the whole street jumps'], say: ['I LIFT BECAUSE I CARE!', 'I AM HAVING A FEELING!'] },
    { id: 'fast', e: '☕', n: 'Double Espresso', word: 'ESPRESSO!', col: 0xffa53d, d: 'You run so fast that you can see Thursday.', up: ['Speed x1.6', 'Speed x1.9', 'Speed x2.2, figments in your way go flying', 'Speed x2.5', 'Speed x2.8, and you barely touch the ground'], say: ['i can hear colours', 'hello goodbye hello', 'is it thursday already'] },
    { id: 'unseen', e: '👻', n: 'Nobody', word: 'POOF!', col: 0xbfd4ff, d: 'Nothing can see you. Only your eyes are left.', up: ['Figments lose you', 'Your first hit counts x3', 'First hit x4', 'First hit x5', 'First hit x6, and vanishing heals you'], say: ['Nobody here!', 'Just some eyes!'] },
    { id: 'magnet', e: '🧲', n: 'Come Here', word: 'COME HERE!', col: 0xff5c8a, d: 'Coins and loot fly into your pockets.', up: ['From 14 m', 'From 20 m', 'From 27 m, figments get pulled in and dizzy', 'From 34 m', 'From 45 m, and coins come out of the pavement'], say: ['Not the spoons!', 'Everybody come here!'] },
    { id: 'time', e: '⏳', n: 'Long Afternoon', word: 'NO HURRY...', col: 0xffe08a, d: 'Everything slows down, except for you.', up: ['The world at half speed', 'At 42%', 'At 35%, and your hits stun', 'At 28%', 'At 22%'], say: ['Take your time, everybody.', 'I can hear the end of the story.'] },
    { id: 'ghost', e: '🚪', n: 'Excuse Me', word: 'EXCUSE ME!', col: 0xb7a4ff, d: 'You walk straight through walls.', up: ['Through any wall. Do not stop halfway', 'You are faster in there', 'You bring back something shiny from every house', 'More of it', 'And you heal in there'], say: ['Lovely curtains.', 'Don\'t get up!', 'Excuse me. Sorry. Coming through.'] },
    { id: 'stage', e: '🪩', n: 'Main Stage', word: 'MAIN STAGE!', col: 0xff4fd8, d: 'Everybody near you has to dance. Figments, too.', up: ['Within 9 m', 'Within 12 m', 'Within 15 m, dancing tires figments out', 'Within 19 m', 'Within 24 m, and people throw coins'], say: ['I\'m not scared! I\'m SO scared!', 'This one\'s for the fridge!'] },
    { id: 'crew', e: '👥', n: 'Overtime', word: 'OVERTIME!', col: 0x7fe0c8, d: 'Suddenly there are more of you, and they all help.', up: ['1 more you', '2 more', '2 more, and they hit harder', '3 more', '4 more. It is a lot of you'], say: ['After me!', 'No, after ME!', 'Who\'s doing the dishes?'] },
  ],
  NONE: 'No odd cans yet. Benny has seen a strange vending machine: look for him on the map 🥤',
  WAIT: ['The can is still empty. {s} s.', 'It only says "pfff". {s} s.', 'Not yet. {s} s.'],
  ENDED: ['It wore off. They all wear off.', 'And you\'re just you again. Good.', 'The can is empty.'],
};

// ------------------------------------------------------------------------------------------ small surprises (cft-surprise.js)
// Things that just happen near you, without a banner. every = seconds between them.
D.SURPRISE = {
  pay: [6, 14],   // how often: D.TUNE.whimsy
  LINES: {
    piano: ['It was in tune when it left!', 'Sorry! Wrong floor!'],
    cheese: ['MY GOUDA!', 'STOP THAT CHEESE!', 'It has a head start!'],
    manhole: [['Psst. Umbrella?', 'It is not raining down here.'], ['Is it Wednesday?', 'Good. I\'ll wait.'], ['Would you like a doughnut?', 'I have had eleven.'], ['Tell the pigeon we have a deal.', 'You didn\'t see a hand.']],
    cloud: ['It has picked you.', 'You can walk away from it. It\'s slow. It\'s only sad.'],
    cloudOk: ['It feels better now.', 'It just wanted company.'],
    phone: [['"Hello, this is your left shoe. We need to talk."', 6], ['"Is that Marcel? ...No? Well, you sound nice, too."', 8], ['"You have won! You have won a phone call! This is it!"', 5], ['"Don\'t turn round. ...You turned round. There was a really good dog."', 6], ['"Mum says dinner\'s ready. Whoever you are. There\'s enough."', 12], ['"Quick, name a vegetable! ...Correct! It\'s all of them!"', 15], ['"This is the moon. Have I been sold again?"', 10]],
    ducks: ['Please let the ducks through!', 'Nobody honk!', 'The one at the front knows the way.'],
    trolley: ['BINGO STARTS AT FOUR!', 'MOVE IT, GLADYS!', 'I HAVE NO BRAKES AND NO REGRETS!'],
    hat: ['Come back! I\'m nothing without you!', 'It always does this!', 'It was a GIFT!'],
    door: 'A door, with no house. It is slightly open 🚪',
    statue: ['Don\'t tell anyone. It\'s my lunch break.', 'You blinked first.', 'Forty years I\'ve been holding this pose. My nose itches.'],
    letter: ['A paper plane lands at your feet. It says "look behind the green one". Nobody knows.', 'A paper plane lands at your feet. It is your homework from 2009. You got a B.', 'A paper plane lands at your feet. It says "thank you". It doesn\'t say what for. Keep it.', 'A paper plane lands at your feet. Inside is a drawing of you. It\'s quite good. They got the hair.'],
    couch: ['Two people carry a couch past. They\'ve been turning it round this corner since March.', 'PIVOT! ...No. The other pivot!'],
  },
};
// they talk about it (the wiki and the help read this)
D.SUPER.HELP = 'Z opens an odd can, J changes which one. Put character points into a can (phone → Character) and it lasts longer, comes back sooner and does more.';
if (D.LIFE) Object.assign(D.LIFE.CH, { 16: 3, 17: 4, 18: 4, 19: 1 });
if (D.LIFE) Object.assign(D.LIFE.AT, { 's-sockbaron': 2, 's-decaf': 2, 's-parking': 3, 's-moon': 2, 's-mime': 3, 's-intern': 4 });
})();
