// The three villains (the story round, 2026-12-25): their cast, chapters 11-13, every line they say, the daily moves and the
// numbers. Loaded right after cft-content.js (it adds to window.CFT_DATA); the machinery is in cft-story.js (G.story).
//   Fine, Inc. sells quiet · The Main Character sells perfect · Dr. Evergreen sells forever. The Snail sells nothing.
// Writing rules: about three silly lines to every serious one; an idea arrives as a joke, comes back as something you do,
// and only then as a choice. Nobody ever explains the moral (a goose interrupts). The word "death" is never said.
// Step types of this file (cft-game.js hands them to G.story):
//   choice: {do, key, who, at, text, say: [], q, opts: [{v, t, reply: []}]}   a voiced scene, then (maybe) a decision
//   a line may start with ?key=value| : it is only said if you chose that earlier (save.story.ch)
//   story:  {do, act, at, text, ...}                                          something to do; the acts live in cft-story.js
(function () {
'use strict';
const D = window.CFT_DATA;
if (!D || D.STORY) return;

Object.assign(D.CAST, {
  fine: { n: 'Ms. Fine', e: '🤍', role: 'Fine, Inc. · she only wants you to rest', body: 'w5', wash: [1.0, 0.88, 0.7, 0.8], look: { wild: 16, dye: -1, skin: 0xefd8c0, hair: 0xd8c7a8, shirt: 0xd9ccb4, pants: 0xcbbd9f, long: true, glasses: true }, likes: [] },
  adjuster: { n: 'Adjuster', e: '📋', role: 'Fine, Inc. · has a form for this', body: 'm4', wash: [1.0, 0.88, 0.7, 0.8], look: { wild: 16, dye: -1, skin: 0xe9cfae, hair: 0xb9a98c, shirt: 0xd9ccb4, pants: 0xcbbd9f, bag: 0xb9a98c }, likes: [] },
  marcel: { n: 'Marcel', e: '☕', role: 'Knows where everything is', body: 'm5', look: { skin: 0xd39c7c, hair: 0x8a8a8a, shirt: 0x7a5a3a, pants: 0x4a4a55, beard: true, hat: 0x5b4632 }, likes: [] },
  star: { n: 'The Main Character', e: '🌟', role: 'You, but better lit', me: true, wash: [1.3, 1.02, 0.5, 0.3], look: {}, likes: [] },
  evergreen: { n: 'Dr. Evergreen', e: '🧴', role: 'The Evergreen Club · looks 34 and a half in certain light', body: 'w1', wash: [1.25, 0.72, 0.68, 0.45], look: { wild: 8, dye: -1, skin: 0xf2c9a0, hair: 0xf0d890, shirt: 0xffffff, pants: 0xffb7c8, long: true }, likes: [] },
  snail: { n: 'The Snail', e: '🐌', role: 'On its way', model: 'snail', look: {}, likes: [] },
  goose: { n: 'Goose', e: '🪿', role: 'Has opinions', model: 'goose', look: {}, likes: [] },
});

D.PICKUPS.postcard = { e: '✉️', n: 'Postcard', bg: '#c9f7d9', w: 0 };

D.CHAPTERS.push(
  { id: 11, n: 'Fine, Inc.', e: '🤍', blurb: 'Somebody has started selling quiet. It is beige, it is very reasonable, and it is coming for the trumpet.' },
  { id: 12, n: 'The Main Character', e: '🌟', blurb: 'Someone with your face is finishing your life for you. The lighting is excellent.' },
  { id: 13, n: 'The Snail', e: '🐌', blurb: 'It is slow. It is polite. It knows where you live.' });

const M = (id, ch, title, giver, at, req, intro, steps, outro, reward) => D.MISSIONS.push({ id, ch, title, giver, at, req: req || {}, intro, steps, outro, reward, vil: true });
const T = (who, at, text, say) => ({ do: 'choice', who, at, text, say });                                   // a scene without a question
const Q = (key, who, at, text, say, q, opts) => ({ do: 'choice', key, who, at, text, say, q, opts: opts.map(o => ({ v: o[0], t: o[1], reply: o[2] })) });
const A = (act, text, o) => Object.assign({ do: 'story', act, text }, o || {});

// ------------------------------------------------------------------------------------------ 11 · Fine, Inc.
M('f1', 11, 'Would You Like This to Stop?', 'busker', 'park', { m: ['c1-couch'], lvl: 3 }, [
  'There\'s a new kiosk round the corner. It\'s beige. I have never been afraid of a beige before.',
  'They offered me money to play quieter. Then a bit more to play not at all.',
  'I said I\'d think about it. I have never thought about anything so quietly. Go and look, would you?',
], [
  Q('kiosk', 'fine', 'spot', 'Find the beige kiosk 🤍', [
    'Good evening. It is evening. We checked with management.',
    'You look tired. We noticed at 18:04, at 18:11, and just now.',
    'Would you like this street to stop happening to you?',
  ], 'Ms. Fine slides a form across the counter. The pen is warm.', [
    ['sign', '🖊️ Sign it', ['Thank you. You will feel a slight nothing.', 'There is a small daily payment. It is not a bribe. It is a texture.']],
    ['kevin', '🐦 Sign it as "Kevin"', ['Kevin. How formal.', 'Ha. ...Oh. That was a laugh. I had one left, apparently.']],
    ['bonk', '🔨 Bonk her with the form', ['Thank you for your feedback.', 'Somebody will be along shortly, in a helmet.']],
  ]),
  { do: 'walk', m: 160, text: 'Go for a walk and listen to the quiet', say: ['It is very peaceful. Nobody honks. Nobody sings. You can hear your phone wondering whether to ring.'] },
  A('unfine', 'Pull down the beige: 3 sheets on this block', { side: 'fine' }),
], [
  'Hear that? That\'s a car alarm, a baby and a man arguing with a parking meter.',
  'Beautiful. I could cry. I\'m going to play over all of it.',
], { money: 160, xp: 150, stats: { cred: 1 } });

M('f2', 11, 'Somewhere More Suitable', 'zoe', 'music', { m: ['f1'], lvl: 4 }, [
  'You know Marcel? Coffee cup, metro steps, knows where everything is? He\'s gone.',
  'There\'s a beige square where he used to sit. A perfect square. Who even owns a square?',
  'I asked one of the clipboard people and they gave me a leaflet about asking.',
], [
  Q('adjuster', 'adjuster', 'bank', 'Ask an Adjuster where Marcel is 📋', [
    'Marcel has been moved somewhere more suitable.',
    'Suitable for whom? Yes.',
    'If you are upset, there is a room for that. It is booked until spring.',
  ], 'The Adjuster clicks a pen. It makes no sound.', [
    ['form', '📄 Fill in form 7-B', ['Under "reason for concern" you have written "he is my friend". There is no box for that. I have ticked "other".', 'Third floor. Don\'t say I said. I didn\'t say it. I ticked it.']],
    ['cry', '😭 Cry loudly', ['Please don\'t. It has colour in it.', 'Third floor! Third floor! Take a tissue, they are all the same tissue.']],
    ['goose', '🪿 "The goose sent me"', ['...Which goose?', 'Third floor. We want no trouble with the goose.']],
  ]),
  { do: 'collect', what: 'clue', n: 4, text: 'Follow the trail of coffee cups 🔍' },
  T('marcel', 'laundry', 'Find Marcel ☕', [
    'They gave me a room. It has a chair. The chair faces another chair.',
    'It\'s warm, mind you. I won\'t say it isn\'t warm. I\'d take the warm. I\'d just like it to have a door that\'s mine.',
    'Three days, and nobody has asked me for directions. I know where everything is, you know. I started giving them to the chair.',
  ]),
  { do: 'escort', who: 'marcel', to: 'metro', text: 'Walk Marcel back to his steps ☕' },
], [
  'He\'s back! Four people asked him for the toilets before he\'d even sat down.',
  'I have never seen a man so happy to say "second left, past the pigeons".',
], { money: 220, xp: 220, happy: 8, stats: { charm: 1 } });

M('f3', 11, 'Regional Vice President of Fine', 'chad', 'bank', { m: ['f2'], lvl: 5 }, [
  'Well, well. Chad Moneybags. Regional Vice President of Fine. I have a lanyard for my lanyard.',
  'You beat me over that park, so I respect you. HR says I have to say that. We\'re recruiting.',
  'One shift. Three visits. You ask people how they are, they say "fine", you tick the box. The box is already ticked.',
], [
  Q('job', 'fine', 'bank', 'Hear the offer from Ms. Fine 🤍', [
    'I read your file. You carry a great deal for other people. Groceries, mostly.',
    'Wouldn\'t it be restful to be the one with the clipboard?',
  ], 'She holds out a beige lanyard. It is honestly quite soft.', [
    ['take', '📋 Take the lanyard', ['Welcome. Your enthusiasm has been noted and reduced.']],
    ['badly', '🤡 Take it and be terrible at it', ['We have had terrible employees. We call them "founders".']],
    ['no', '🙅 No, but I\'ll walk around holding it', ['That is the job, dear.']],
  ]),
  T('rosa', 'bakery', 'Form 12, Nonna Rosa: "How are you?" 👵', [
    'How am I? Of course I\'m fine. "Fine" is what you say when the pot is burning and there are guests.',
    'My knee hurts, my sister doesn\'t call, and the basil came up. Write that. Write the basil first.',
  ]),
  T('jay', 'tech', 'Form 12, Jay: "How are you?" 🎮', [
    'Fine! Good! Busy! Is that all the boxes? I can do "can\'t complain" as well.',
    'I mean, I could complain. I have a list. I alphabetised it. Nobody has ever asked for the list.',
    'You want the list? You want the actual... okay. Okay! Sit down. "A" is for "aunt".',
  ]),
  T('dmitri', 'garage', 'Form 12, Dmitri: "How are you?" 🧑‍🔧', [
    'There is a noise. In the scooter. Tik, tik, tik. Three weeks. I love this noise. I will be sad when I find it.',
    'In me? No, no noise in me. ...Ask again next week.',
  ]),
  Q('forms', 'chad', 'bank', 'Hand in the forms', [
    'Three visits, three fines! Tremendous. Wait. Why does this one say "basil"?',
  ], 'What do you put in the tray?', [
    ['real', '🌿 The real answers', ['"A is for aunt." This is eleven pages. ...Can I read the rest? For compliance.']],
    ['fine', '📎 "Fine", "fine" and "fine"', ['Perfect. Look at that. Not a thing in the world wrong with anybody. ...Bit quiet, isn\'t it?']],
    ['goose', '🪿 A goose', ['There\'s a goose in the tray. It\'s signed something. Is that legally... it has very good handwriting.']],
  ]),
], [
  'Between us? They asked me how I was, on my first day. I said "fine".',
  'It was on a Tuesday. I don\'t think I\'ve said anything else since. Is it meant to feel like that? I\'ve got the lanyard on right and everything.',
  'Anyway! Synergy! Get out of my office.',
], { money: 420, xp: 300, stats: { smarts: 1 } });

M('f4', 11, 'The Basement', 'okafor', 'library', { m: ['f3'], lvl: 6 }, [
  'A question for you. When they take the noise off a street, where do they put it?',
  'You can\'t throw a noise away. It\'s energy. You can only put it somewhere and hope nobody opens the door.',
  'The metro staff say something under the station has been humming Mo\'s Tuesday solo. In B flat. I\'d go after dark. That\'s when it stops being polite.',
], [
  { do: 'go', to: 'metro', text: 'Go to the metro and listen at the grate 🚇' },
  A('basement', 'Face what they put in the basement ({n} left)', { n: 6 }),
  T('fine', 'metro', 'Ms. Fine is waiting at the top of the stairs', [
    'You have been in the basement. You have something in your hair. I think it is a wedding.',
    'It all has to go somewhere. Every quiet street has a very loud cupboard.',
    'People shout, then they are tired, then they send for me. I don\'t make them tired. I only answer the phone.',
  ]),
], [
  'So the calmer the day upstairs, the bigger the thing downstairs. I shall write a paper. Nobody will read it, loudly.',
  'You look dreadful. Do you want to talk about it, or do you want a biscuit? You may have both. That\'s the entire point of biscuits.',
], { money: 380, xp: 380, stats: { smarts: 1, fit: 1 } });

M('f5', 11, 'The Signature', 'priya', 'bank', { m: ['f4'], lvl: 7 }, [
  'I followed the money. Fine, Inc. has a first customer. Contract number one. It paid for the first tin of beige.',
  'The signature\'s smudged and three pages are missing. They\'ve blown all over the neighbourhood. Very unprofessional. I\'d never blow.',
], [
  { do: 'collect', what: 'note', n: 3, text: 'Catch the missing pages 📝' },
  T('priya', 'bank', 'Put contract number one back together with Priya', [
    'There. Page four, page nine, and a page that\'s just a drawing of a goose.',
    'Oh. ...Oh, I see. It\'s dated the night you moved here.',
    'It\'s your signature, {name}.',
  ]),
  Q('signature', 'fine', 'bank', 'Ask Ms. Fine about the signature 🤍', [
    '?kiosk=kevin|Not the one Kevin signed. The one before.',
    '?kiosk=bonk|Yes, you have also hit me with a form. That is page twelve.',
    'You had a very long day. You\'d carried everything up yourself. Somebody showed you a form, and you clicked "I agree".',
    'Nobody reads it. It says so on page two.',
    'I didn\'t come for the city, dear. You sent for me. Everyone does, once, at about four in the afternoon.',
  ], 'She isn\'t angry. She straightens the page so the corners match.', [
    ['tired', '😮‍💨 "I was tired."', ['I know. It is allowed. That is the only thing on the form I actually wrote myself.', 'It doesn\'t cancel the contract. But I will bring you a chair.']],
    ['changed', '🙃 "I changed my mind."', ['People do that? ...Out loud?', 'You will have to tell head office. It is rather a large office. It walks.']],
    ['kevin', '🐦 "That was Kevin."', ['It is always Kevin. He now owns eleven percent of the company. He attends the meetings. He is very good.']],
  ]),
], [
  'It\'s one signature. I\'ve seen people sign for worse. I\'ve seen people sign for a timeshare in a swamp.',
  'You can\'t un-sign it. You can be extremely loud about it, though. I\'m told that\'s how you get head office to come out.',
], { money: 500, xp: 420, stats: { charm: 1 } });

M('f6', 11, 'The Quarterly Review', 'max', 'lounge', { m: ['f5'], lvl: 8 }, [
  'So. Don\'t panic. You said the head office stood up.',
  'You said it\'s got legs. Eleven storeys, beige, and walking this way in sensible shoes. That is a lot of detail, cuz.',
  'You said punching it\'s no good and it hates noise. So I called everyone we know who\'s loud. Which is everyone we know.',
], [
  A('review', 'Beat the Head Office: get your friends to make a racket 🎺 ({n} left)', { at: 'park', n: 4 }),
  Q('fine_end', 'fine', 'park', 'Ms. Fine is sitting in the rubble', [
    'That was the loudest thing that has ever happened to me.',
    '?forms=real|Chad read me the list. All eleven pages. "A is for aunt." I had to go and stand in the stationery.',
    'I used to conduct a brass band, you know. Forty people. I had a headache for one afternoon, and I asked for a little quiet, and I was so good at it.',
    'There\'s only this left. It goes from nothing to everything. Do be careful, it is quite stiff.',
  ], 'She puts a volume knob in your hand. It is the only thing she owns that is not beige.', [
    ['smash', '💥 Smash it', ['Oh! It goes "ting". I had forgotten "ting".', 'It will be terribly loud from now on. I shall complain constantly. I\'m looking forward to it.']],
    ['street', '🎺 Give it to the street', ['To Mo? He\'ll sit on it. It\'ll go up and down all day with nobody in charge.', '...That is how a street works, isn\'t it. I did have it written down somewhere.']],
    ['keep', '🎚️ Keep it, and use it now and then', ['You turn it down when you need to. And then, this is the part I lost, you turn it back up.', 'Do you know anybody with a couch?']],
  ]),
], [
  'She\'s on my couch. She folded the blanket. It had never been folded, it\'s confused.',
  'She asked if I could play something. I said how loud. She thought about it for ages and said "medium".',
], { money: 1500, xp: 900, happy: 15, stats: { cred: 2, charm: 1 } });

// ------------------------------------------------------------------------------------------ 12 · The Main Character
M('h1', 12, 'Somebody Got Here First', 'grandpa', 'post', { m: ['f2'], lvl: 5 }, [
  'Back again? You were here ten minutes ago. Carried all my parcels at once, winked at somebody who wasn\'t there, and left.',
  'Taller, I thought. And there was music. I looked round for the band.',
  'You left a note. It says "You\'re welcome." I hadn\'t said thank you yet. I was still getting up.',
], [
  { do: 'visit', kinds: ['grocery', 'cafe', 'bakery'], text: 'Ask around: who has been here before you?', say: ['Everyone says the same. "Weren\'t you just here?" One of them asks if you could do the hair thing again.'] },
  Q('door', 'star', 'spot', 'Catch whoever is doing your life 🌟', [
    'Star: Oh, it\'s you! I mean, it\'s me. Hi. Don\'t get up.',
    'Star: I did your errands. All of them. I did one you hadn\'t got yet. You\'re welcome.',
    'Star: I remember the sky, the monsters, the big finish. Then you woke up. I didn\'t. It\'s fine. I\'m AMAZING.',
  ], 'They have your face. It is having a better day than yours.', [
    ['let', '🛋️ "Honestly? Go ahead."', ['Star: Really? You\'re so easy to work with. Put your feet up. I\'ll tell you how it felt.']],
    ['race', '😤 "I\'ll do it myself."', ['Star: Race you.', 'Star: That was a figure of speech. I\'ve already won.']],
    ['couch', '🧡 "Do you want to sit down?"', ['Star: Sit... down?', 'Star: I don\'t... do that. Where would the camera go?']],
  ]),
], [
  'So there\'s two of you. Fifty years delivering post, and I only ever met one family with two of anybody, and they had the decency to be twins.',
  'I liked it better when you took a while. We talked. The other one finished before I got to the good bit about the dog.',
], { money: 260, xp: 260, stats: { style: 1 } });

M('h2', 12, 'The Helper', 'kim', 'gym', { m: ['h1'], lvl: 6 }, [
  'You did your own workout before you got here! Four hundred push-ups! In a cape!',
  'I said "great, how do you feel?" and you said "ICONIC". That\'s not a feeling, champ. That\'s a font.',
  'Go home and sleep on it. See what\'s left to do in the morning.',
], [
  { do: 'sleep', text: 'Sleep on it 😴 (go home and press E)', say: ['You wake up and everything is done. The dishes are done. The birthday call is done. They say it went beautifully. You weren\'t there.'] },
  { do: 'collect', what: 'note', n: 3, text: 'Read what you did yesterday 📝' },
  Q('helper', 'star', 'gym', 'Talk to your helper 🌟', [
    'Star: You\'re up! I finished your week. You had fun on Thursday.',
    'Star: I kept a diary for you, like you do. I couldn\'t think what to put. It all went perfectly, so there wasn\'t anything.',
  ], 'Every page is blank. Very well lit, but blank.', [
    ['keep', '🙌 "Keep helping."', ['Star: Knew it. I\'ll take the boring ones. You\'ll barely notice them going.']],
    ['stop', '✋ "Leave my week alone."', ['Star: Even the dentist? ...You WANT the dentist? You\'re so mysterious. I should do that.']],
    ['dishes', '🍽️ "Just the dishes."', ['Star: Only the dishes. No crowd? No... slow motion?', 'Star: I\'ll need to think about how to do a dish.']],
  ]),
], [
  'You look better! You look like someone who had a slightly rubbish day in person!',
  'That\'s training. Drop and give me one. A real one. I\'ll wait.',
], { money: 320, xp: 320, stats: { fit: 1 } });

M('h3', 12, 'And the Award Goes To', 'mayor', 'museum', { m: ['h2'], lvl: 7 }, [
  'Citizen! Tonight we honour the person who has done the most for this neighbourhood. It\'s you! Act surprised. Not that surprised.',
  'Wear something. I\'m legally required to say that since last year.',
], [
  { do: 'have', money: 150, text: 'Have $150 on you for a decent jacket and a taxi' },
  Q('gala', 'star', 'museum', 'Collect your award 🏆', [
    'Mayor Tremblay: And here they are! Early! Let\'s hear it!',
    'Star: Wow. Me? I\'d like to thank me. I\'d like to thank the light.',
    'Star: I couldn\'t have done it without everyone who stood slightly behind me.',
  ], 'Everyone claps. Rosa is looking at you, not at the stage.', [
    ['heckle', '📢 Heckle', ['Star: Security? ...Oh, it\'s fine, it\'s my self-doubt! Everyone say hi to my self-doubt!']],
    ['clap', '👏 Clap, slowly', ['Star: You\'re clapping. That\'s... thank you. Nobody up here can see if anyone means it.']],
    ['water', '💧 Bring them a glass of water', ['Star: What\'s this for? I\'m not thirsty. I don\'t get... Is this just because?', 'Star: Nobody\'s handed me anything before. People throw things. Roses, mostly.']],
  ]),
  { do: 'chase', who: 'star', at: 'here', time: 90, speed: 6.2, text: 'They\'re leaving with your trophy! Catch them 🏃' },
], [
  'You got it back! It\'s a pigeon made of tin. It was all we could afford. We bought the wrong size of everything else.',
  'The other one held it better. But you\'re the one who asked who made it. It was my niece. She\'s seven. She\'ll be thrilled.',
], { money: 600, xp: 420, stats: { style: 1, charm: 1 } });

M('h4', 12, 'Four in the Morning', 'bouchard', 'cafe', { m: ['h3'], lvl: 8 }, [
  'I\'ve had a report of you. Standing outside people\'s windows at four in the morning. Not doing anything. Just looking at the kitchens.',
  'It isn\'t illegal. I checked twice. It\'s only that you didn\'t look like you wanted anything. People usually want something.',
  'Have a look for me, would you? You\'d know better than I would where you\'d go.',
], [
  A('tail', 'After dark, follow The Main Character without being seen 🌙 ({n} m)', { when: [21, 6], n: 140 }),
  Q('window', 'star', 'here', 'They have stopped at a shop window', [
    'Narrator: They are practising your laugh in the glass. The big one, that you do when Max falls off things.',
    'Narrator: They get the shape right every time. They wait a moment after each one, as if somebody might join in.',
    'Star: Ha! Ha ha. ...No. It goes up at the end.',
  ], 'It is ten past four. There is nobody else in the street.', [
    ['hello', '👋 "It comes out your nose a bit."', ['Star: How long have you been... was the lighting okay?', 'Star: Out the nose. Hm. ...Hnf. Hnf! Oh, that\'s HORRIBLE. Do it again.']],
    ['laugh', '😂 Laugh, badly, from over here', ['Star: That! That one! How do you do it when nothing\'s funny?', 'Star: ...Oh. Something is.']],
    ['leave', '🚶 Go home quietly', ['Narrator: You go home. There is a light on in the kitchen, because you left it on. You had never really looked at it from outside.']],
  ]),
], [
  'So no crime. Good. I\'ll put "window shopping".',
  'They haven\'t got an address, have they? I left the box empty. I don\'t like an empty box, I\'ll be thinking about it all week.',
], { money: 420, xp: 480, stats: { charm: 1 } });

M('h5', 12, 'The Rooftop', 'kai', 'landmark', { m: ['h4'], lvl: 9 }, [
  'Dude. You challenged yourself to a fight. There are posters. You look sick on them.',
  'The roof was booked, so it\'s at the bottom of the tower. They kept the word "rooftop" because it tested well.',
  'It says "WINNER GETS TO BE {NAME}". And in tiny letters, "loser also welcome to come, honestly, whoever\'s free".',
], [
  A('duel', 'Fight The Main Character ({n} good hits left)', { at: 'tall', n: 12 }),
  T('star', 'here', 'Catch your breath', [
    'Star: You can\'t win. I\'m not being mean. I don\'t lose. It isn\'t a skill, I just don\'t have the part.',
    'Star: You got hit nineteen times and you kept looking to see if I was okay. Why would you do that? It\'s so bad for your score.',
    'Star: You woke up and got a couch. I got the rest of the city. I have been to every single bit of it. There\'s nobody in it I can lose to.',
    'Goose: Honk.',
    'Star: It\'s not a metaphor, that goose is just here.',
  ]),
], [
  'So who won? The posters don\'t say. Someone drew a couch on all of them.',
  'I fell off this board four thousand times, man. You know what I remember? Like, thirty of them. They were all the good ones.',
], { money: 700, xp: 600, stats: { fit: 1, cred: 1 } });

M('h6', 12, 'The Couch', 'max', 'home', { m: ['h5'], lvl: 9 }, [
  'There\'s someone with your face across the road. They\'ve been deciding whether to knock since Tuesday.',
  'They bought fireworks. They put them back in the bag. They got them out again.',
  'I haven\'t got a plan. I\'ve got a couch. It\'s where I start with most things.',
], [
  A('sit', 'Go home, sit on the couch first, and do nothing for {n} seconds 🛋️', { at: 'home', n: 20 }),
  Q('hero_end', 'star', 'home', 'There\'s a knock', [
    'Star: You just... sat there. I did three flips. Nobody looked. You moved over.',
    '?door=couch|Star: You asked me to sit down once. I told everyone it was a bit.',
    '?gala=water|Star: I kept the glass, from the gala. It\'s in the bag with the fireworks.',
    '?window=hello|Star: Hnf. I\'ve been working on it.',
    'Star: There\'s a crumb. There\'s a crumb and a warm bit and somebody\'s left a sock. It\'s DISGUSTING. How long can I stay?',
  ], 'They are standing exactly in the doorway, half in the good light.', [
    ['home', '🛋️ "It\'s your couch too."', ['Star: Okay. Okay! I\'m sitting. Am I doing it right?', 'Star: Oh. It\'s just... this. You had THIS, the whole time, and you kept going OUT?']],
    ['let', '🌟 "The city\'s yours. I like it here."', ['Star: I\'ll be so good at it. They\'ll put you on a stamp.', 'Star: If I look in the window sometimes, that\'s just for the angle.']],
    ['swap', '🔁 "Swap. My turn out there."', ['Star: You want the lights? You know they don\'t switch off?', 'Star: I\'ll keep the warm bit warm. Come back if it gets loud. It gets really loud.']],
  ]),
], [
  'They asked what happens now. I said dinner. They said "and then?" I said washing up.',
  'They cried a bit. Said nobody had ever told them the ending before.',
], { money: 1500, xp: 1000, happy: 15, stats: { charm: 2 } });

// ------------------------------------------------------------------------------------------ 13 · The Snail
M('s1', 13, 'Got You', 'noor', 'park', { m: ['f1'], lvl: 4 }, [
  'Can I show you something odd? This is a photo of you. This is a photo of you last week. And at the beach.',
  'Look at the bottom left. Every time. It\'s a snail. It\'s the same snail.',
  'It gets bigger in every one. It isn\'t growing.',
], [
  A('meet', 'Find the snail, or stand still and let it find you 🐌'),
  T('snail', 'here', 'The snail would like a word', [
    'Got you.',
    'It\'s all right. I only ever get people a bit. Have you eaten?',
    'I have a question I ask. I don\'t mark it. What was today for?',
  ]),
  A('diary', 'Tell the snail what today was for'),
], [
  'It asked me too, once. I said "the light". It wrote it down. Snails can write, it just takes them till Thursday.',
  'Don\'t let it touch you if you can help it. It stings. But I wouldn\'t say it was mean.',
], { money: 180, xp: 180, stats: { smarts: 1 } });

M('s2', 13, 'Still Coming', 'grandpa', 'post', { m: ['s1'], lvl: 5 }, [
  'Post for you. Four postcards. The stamps are lettuce. I had to weigh them wet.',
  'They blew off the pile when I sneezed. I\'d fetch them myself, but I sneezed in every direction.',
], [
  { do: 'collect', what: 'postcard', n: 4, text: 'Catch the postcards ✉️' },
  Q('reply', 'grandpa', 'post', 'Read the postcards with Grandpa Walt', [
    '"Wish you were here. I will be." That\'s the first. "Saw a nice wall." Second.',
    '"You run very well. I have been telling people." And the last one just says "Tuesday?"',
    'Forty-one years I carried letters. You get to know the ones that only want an answer.',
  ], 'He has a pen behind each ear.', [
    ['write', '✉️ Write back: "Tuesday\'s fine."', ['Good. I\'ll walk it over. I\'m about the right speed.']],
    ['wrong', '🏚️ "Moved. No forwarding address."', ['I used to stamp those. Hundreds. They always turned up, you know. Bit later, bit thinner. They always turned up.']],
    ['draw', '🥬 Draw a lettuce', ['It\'s a very good lettuce. It\'s got a face. Why has it got a... no, leave it, it suits it.']],
  ]),
], [
  'People run from it, and they get ever so fit, and I never once heard any of them say where they were going.',
  'My round took me past the sea every day. I looked at it twice. I was making good time.',
], { money: 240, xp: 240, stats: { charm: 1 } });

M('s3', 13, 'Everybody Has One', 'rosa', 'bakery', { m: ['s2'], lvl: 6 }, [
  'You\'re out of breath. It\'s the snail, yes? Come, sit. No, not there, that\'s where mine sits.',
  'Of course I have one. Thirty years on the windowsill. It likes the steam. Go and ask people, they\'ll tell you. They\'ve just never been asked.',
], [
  { do: 'chat', n: 3, text: 'Ask strangers about their snail 🐌', say: ['The bus driver has one, and it has a season ticket. The student\'s is doing his degree. A man in a suit says he hasn\'t got one, quite fast, and looks behind him.'] },
  { do: 'buy', item: 'groceries', text: 'Bring Nonna Rosa some tomatoes 🛒 (buy groceries)' },
  Q('nonna', 'rosa', 'bakery', 'Cook with Nonna Rosa (and her snail)', [
    'Stir. Slower. You stir like someone is chasing you.',
    'Look at him. He came to the window the week my Aldo went. I threw a slipper. He waited until I\'d finished, and then he was on the slipper.',
  ], 'The snail on the windowsill is asleep in a teaspoon.', [
    ['scare', '😟 "Doesn\'t it scare you?"', ['Of course it does. Why do you think the sauce is so good?']],
    ['take', '🧳 "I could take it far away."', ['My sister did that. Sent hers to Portugal. A lovely place, with a pool.', 'Forty years she watched the door. ...Eat.']],
    ['eat', '🍝 Say nothing, and eat', ['Two onions. Not one, two. The second one is for patience, you can\'t taste it, but you can tell when it isn\'t there.', 'And you put the lid on crooked. That\'s the recipe. I\'ve never told anybody the lid.']],
  ]),
], [
  'You\'ve got sauce on your chin. Leave it. It means you were here.',
], { xp: 340, happy: 12, stats: { charm: 1 }, items: { cannoli: 2 } });

M('s4', 13, 'The Evergreen Club', 'evergreen', 'salon', { m: ['s3'], lvl: 7 }, [
  'Hello, beautiful. You\'ve got a snail, haven\'t you? You\'ve got the ankles for it.',
  'I\'m Dr. Evergreen. I\'m thirty-four and a half. I\'ve been thirty-four and a half for some time.',
  'At the Club it is always ten to seven on a summer evening. Nothing ends. Nothing starts, either, but the towels are gorgeous.',
], [
  { do: 'go', to: 'park', text: 'See the Club\'s evening for yourself 🌇', say: ['It is lovely. It is the best light there is. A girl has been about to blow out her candles since Wednesday.'] },
  Q('club', 'evergreen', 'park', 'Talk to Dr. Evergreen under the lamps', [
    'Isn\'t it heaven? See the ice cream? It never melts. She never gets to the cone, but it never melts.',
    'I only need the snail. Once it\'s in the jar, nothing will ever have to finish again.',
  ], 'Behind the smile, the doctor checks a watch with no hands.', [
    ['trial', '🧖 Take the free trial', ['Marvellous. You won\'t feel a thing. That\'s the treatment.', 'Billing is every ten to seven. So, continuously.']],
    ['after', '❓ "What happens after ten to seven?"', ['Nothing! That\'s... it\'s nothing. I don\'t remember. There used to be a "seven". I was meeting somebody.']],
    ['lamp', '💡 Unscrew a lamp', ['Don\'t! They\'re holding it UP! You have no idea what an evening weighs!']],
  ]),
  A('unfine', 'Pop 3 sunset lamps and let the evening end 💡', { side: 'club' }),
], [
  'Narrator: The sun goes down. Somebody blows out seven candles, a bit late. It gets chilly, and people lend each other jackets.',
  'You\'ve ruined it! It was perfect! Now it\'s only going to have HAPPENED!',
], { money: 520, xp: 460, stats: { smarts: 1 } });

M('s5', 13, 'The Slowest Rescue in the World', 'rosa', 'bakery', { m: ['s4'], lvl: 8 }, [
  'They took him! The pink ones, with the nets and the towels! Mine and yours, both, in the same jar!',
  'I hit one with a colander. I\'m not sorry. I\'d do it with a bigger one.',
  'Yours is out by the park. He\'s broken the lid and he\'s making a run for it. At his age! At his speed! Go!',
], [
  A('rescue', 'Walk the snail to safety. At its speed. ({n} m)', { at: 'park', n: 45 }),
  T('snail', 'here', 'The snail needs a moment', [
    'Thank you. I\'ve never been rescued. I\'m usually the other thing.',
    'You could have picked me up, you know. It would have taken four seconds.',
    'I liked it this way. I saw a leaf.',
  ]),
], [
  'He\'s back in the teaspoon. He\'s furious, or asleep.',
  'You carried a snail across the park and you didn\'t check the time once. I was watching. Sit. There\'s sauce.',
], { money: 640, xp: 600, stats: { charm: 1, fit: 1 } });

M('s6', 13, 'The Last Metre', 'noor', 'park', { m: ['s5'], lvl: 9 }, [
  'I\'ve got one more photo to take, and it isn\'t taken yet. I just know the frame. You\'re in it. It\'s in it. There\'s about a metre between you.',
  'I don\'t know which way you\'re facing. I left it blurry.',
], [
  A('lastmetre', 'Go somewhere with a view, and wait for the snail 🌅', { at: 'hilltop' }),
  Q('snail_end', 'snail', 'here', 'The last metre', [
    'There you are.',
    '?reply=draw|I ate the lettuce you drew. It was very good. It looked surprised.',
    '?nonna=eat|She told you about the lid. She\'s never told anyone about the lid.',
    'I kept your answers. It took me a while to carry them. Shall I read them?',
    '{diary}',
    'You needn\'t say anything. I\'ve got no more questions. I just wanted to see where you\'d been looking.',
  ], 'It is one metre away. It has stopped, for once. It\'s your move.', [
    ['still', '🧡 Stay where you are', ['Oh. You\'re warm.', 'I thought I might walk with you for a bit. Beside. I\'ve only ever done behind.']],
    ['run', '🏃 Run', ['Good. Go on, then. You run beautifully.', '...See you Tuesday.']],
    ['club', '🧖 Call the Club', ['Evergreen: Smart. In the jar, there we are. And it is ten to seven. And it is ten to seven. And it is ten to seven.']],
  ]),
], [
  'It came out. It\'s the only one I\'ve ever taken where nobody\'s blinking.',
  'I\'m not going to tell you what it\'s about. It\'s about a snail.',
], { money: 1500, xp: 1100, happy: 15, stats: { smarts: 2 } });

M('end', 13, 'Three on a Couch', 'max', 'home', { m: ['f6', 'h6', 's6'], lvl: 9 }, [
  'I need a bigger couch. I\'ve got one who folds things, one who narrates, and a snail who wants the remote.',
  'It\'s nice, though. It\'s sort of... okay, I\'m going to say something. I\'ve been thinking about what all of this was actually ABOUT, and I reckon it\'s',
  'Goose: HONK.',
  'Right. Yeah. It\'s gone. Come up, there\'s soup.',
], [
  Q('last', 'max', 'home', 'Go up to the couch 🛋️', [
    'Ms. Fine: Medium, please. ...Perhaps slightly above medium.',
    'Star: I washed a dish. Nobody saw. I\'m telling you now, but at the time, nobody saw.',
    'Snail: I\'ll have mine cold. By the time I get to it.',
    'So, {name}. What do you want to do tomorrow?',
  ], 'Everyone looks at you. It is quite warm in here. There is one space left.', [
    ['nothing', '🛋️ "Nothing much."', ['Best thing anybody\'s said all year. Budge up.']],
    ['all', '🌆 "All of it again."', ['Yeah? Even the dentist? ...Yeah. Even the dentist.']],
    ['honk', '🪿 "Honk."', ['Goose: Honk.', 'Couldn\'t have put it better.']],
  ]),
], [
  'There\'s one bowl left over. There\'s always one left over. Somebody\'ll turn up.',
], { money: 2000, xp: 1200, happy: 20, stats: { charm: 1, smarts: 1, cred: 1 } });

// ------------------------------------------------------------------------------------------ the machinery's tables
D.STORY = {
  LINES: { fine: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'], star: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'], club: ['s1', 's2', 's3', 's4', 's5', 's6'] },
  END: { fine: 'fine_end', star: 'hero_end', club: 'snail_end' },
  // after which mission each of them starts to move by themselves, one move a game day between them
  FROM: { fine: 'f1', star: 'h1', club: 's4' },
  MAX_BLOCKS: 3,              // streets under a villain at once (one more if you signed the first form)
  PROPS: 6, NEED: 3,          // things to pull down on a taken street, and how many are enough
  PAY: 45,                    // what a signed customer gets per beige street each morning (times the level growth)
  SIDES: {
    fine: { n: 'Fine, Inc.', e: '🤍', tint: [1.08, 0.95, 0.76, 0.9], sky: [1.0, 0.9, 0.72], prop: 'beige sheet', verb: '🧻 Pull down the beige', col: '#d9ccb4', done: 'FEELINGS RESTORED!',
      moves: ['A Fine kiosk opened near {street}. The trumpet has been asked to consider its tone.', 'They wrapped the mural near {street} in beige. It is a very neat job. That is the worst part.',
        'Fine, Inc. bought a made-up shop near {street}. It now sells "item".', 'Fine, Inc. hired somebody\'s cousin near {street}. They do the hold music now. They are the hold music.'],
      say: ['Can\'t complain.', 'Mustn\'t grumble.', 'It\'s fine.', 'No strong feelings.', 'Not too bad.', 'Same as ever, thanks.'],
      npc: ['Please feel at an indoor volume.', 'Your joy is important to us.', 'I have a form for that face.', 'We don\'t run. It looks like caring.', 'Have you tried less?', 'This pavement has been approved.'],
      hit: ['Thank you for your feedback.', 'Noted.', 'I shall escalate that.', 'That was a four out of five.'],
      note: ['"Dear {name}, I hope this finds you medium. F."', '"You left your window open. I listened to you hum for a bit. Then I closed it. F."', '"I went past the bandstand today. I walked quite fast. F."', '"Your street scored 2 for calm. I kept the form. I don\'t know why. F."'] },
    star: { n: 'The Main Character', e: '🌟', staff: ['m6', 'w10'], wash: [1.3, 1.0, 0.35, 0.55], tint: [1.5, 1.08, 0.3, 0.85], sky: [1.2, 0.93, 0.35], prop: 'cardboard cutout', verb: '👊 Knock over the cutout', col: '#ffc21f', done: 'THAT\'S YOUR STREET!',
      moves: ['The Main Character is filming near {street}. It is about you. You are played by them.', 'Every lamp near {street} now points at one person. It isn\'t you. It looks a lot like you.', 'The Main Character put up {n} cardboard cutouts near {street}. They all have better posture than you.'],
      say: ['Weren\'t you just here?', 'You look different. Shorter.', 'Do the hair thing again!', 'Can I get a photo with the other one?', 'You were amazing earlier!'],
      npc: ['Quiet on set!', 'We\'re losing the light! We\'re never losing the light!', 'Can the real one step back a bit?', 'Could you be more you?'],
      hit: ['My good side!', 'Use that! Use that!', 'We\'ll fix it in the edit.'],
      note: ['"You\'re welcome. X"', '"Did your thing with the bins. Nobody clapped?? X"', '"What do you do when it goes quiet? Asking for a scene. X"'] },
    club: { n: 'The Evergreen Club', e: '🌇', staff: ['w8', 'm11'], wash: [1.3, 0.7, 0.72, 0.75], tint: [1.5, 0.76, 0.76, 0.82], sky: [1.25, 0.66, 0.6], prop: 'sunset lamp', verb: '💡 Pop the lamp', col: '#ff9a7a', done: 'THE EVENING ENDS!',
      moves: ['It has been ten to seven near {street} since lunchtime. Dr. Evergreen brought lamps.', 'The Evergreen Club is keeping an evening near {street}. Nobody can finish their ice cream.', 'A yoga class near {street} has been breathing in for two hours.'],
      say: ['One more minute!', 'Is it seven yet?', 'I was about to leave. I think.', 'My ice cream won\'t end.', 'Such a lovely evening. Such a... long one.'],
      npc: ['You\'re glowing! Don\'t stop! You can\'t stop!', 'We don\'t say "later" here.', 'Towel?', 'I\'ve been twenty-nine eleven times.'],
      hit: ['Not the face! It\'s holding everything up!', 'I felt that! I FELT that! How lovely.', 'That\'s going to leave a Tuesday.'],
      note: ['"Dear friend, your trial never ends. Dr. E."', '"I was meeting somebody at seven. If you see them, say I am nearly ready. Dr. E."'] },
  },
  KERB: ['They are sitting on the kerb. They\'ll wait. They brought a sandwich.', 'Fine. Tomorrow, then. They wave.', 'They look a bit relieved, honestly.'],
  RECORD: ['The Main Character beat your best stunt. {a} against {b}. By exactly one point.', 'Your best stunt is now second. {a} against {b}. They left the wheels running.'],
  DATE: ['The Main Character took {p} to the good restaurant. {p} says they ordered for both of them, talked about the lamp, and never once asked a question.', 'The Main Character sent {p} a hundred roses. {p} would like to know where you two keep a hundred roses.'],
  HELPED: 'The Main Character finished "{t}" for you. Half the reward is in your pocket. The page in your diary is blank.',
  CHEER: ['The crowd goes wild for... oh, not you. Behind you.', 'Lovely effort! And now, THE MAIN CHARACTER!'],
  // what the basement was holding: each one is a figment, and says what it was when it's let out
  BASEMENT: [['Mo\'s Tuesday solo', '🎺 It goes back up the stairs, slightly flat.'], ['A row about a parking space', '🅿️ They were both right.'], ['Somebody\'s wedding', '💒 It smells of cake and an uncle.'], ['A lullaby nobody finished', '🌙 It takes itself off to bed.'],
    ['Eleven car alarms', '🚨 They miss their cars.'], ['A good cry on the 24 bus', '😭 Everybody pretended to look out of the window. One person passed a tissue.'], ['The last day of school', '🏫 It runs.'], ['A laugh through a wall', '😂 You still don\'t know what was funny.']],
  RACKET: [['busker', '🎺 Mo plays the Tuesday solo. All of it.', 'BRAAAP!'], ['zoe', '🎧 Zoe drops the bass. A window drops too.', 'WUB WUB WUB'], ['rosa', '👵 Rosa hits a pot with a bigger pot.', 'CLANG!'], ['goose', '🪿 The goose does what it was born for.', 'HOOOONK!'], ['jay', '🎮 Jay reads the list out. Through a megaphone.', 'A IS FOR AUNT!']],
  OFFICE: { id: 'office', kind: 'brute', make: 'office', size: 10, n: 'The Head Office', e: '🏢', breath: 'honk', line: 'It would like a word about the word.' },
  TAUNT: { duel: ['Nice one! Didn\'t count!', 'I felt that! I didn\'t!', 'Again! From the top!', 'You\'re so REAL!', 'Look at you, sweating!'], sit: ['Three flips! Watching?', 'I brought FIREWORKS!', 'There\'s a crowd out here! Sort of!', 'Aren\'t you going to DO something?', '...Is there room?'] },
  SNAIL: {
    speed: 0.62,               // metres a second; it never stops
    fast: 0.06,                // a bit faster for every time you chose to run at the end
    far: 700, back: [240, 320], // further than this and it takes the metro
    warn: 70, near: 28, close: 10, touch: 1.15,
    bite: 0.38, keep: 0.05,    // part of your full health it eats; it always leaves you this much: it never ends your day
    rest: [260, 340],          // where it goes after it got you
    chip: ['It\'s coming.', 'It has seen you.', 'It is RIGHT there.'],
    metro: ['The snail took the metro. It had a ticket.', 'The snail got a lift with a cyclist. It is telling them about you.', 'The snail is on the number 24 bus. It gave up its seat.'],
    bites: ['Got you.', 'Tuesday already?', 'You were nearly gone.', 'Hello again.', 'You\'ve got faster. Not very.'],
    q: 'What was today for?',
    answers: [['somebody', '🧡 Somebody', 'Somebody'], ['dinner', '🍝 Dinner, mostly', 'Dinner, mostly'], ['bonk', '🔨 Bonking things', 'Bonking things'], ['nothing', '🤷 Nothing', 'Nothing']],
    replies: { somebody: 'I\'ll put their name down. I know their name.', dinner: 'That\'s a good one. That\'s about a third of them.', bonk: 'I saw. I was quite near.', nothing: 'Those count too. Some of my favourites are nothing.', own: 'I\'ll carry that carefully.', skip: 'That\'s all right. I\'ll ask again.' },
  },
  ENDS: {
    fine: { smash: ['💥 The knob is smashed', 'The city is louder for good: more figments, more events, 15% more XP. Ms. Fine complains happily.'], street: ['🎺 The street has the knob', 'It goes up and down with nobody in charge. Everybody wakes up a bit happier, you included.'], keep: ['🎚️ You kept the knob', 'Turn the whole city down or up, right here. Ms. Fine folds Max\'s blankets.'] },
    star: { home: ['🛋️ They\'re on your couch', 'They hit a little for you when you fight (+12%), and do one dish a day.'], let: ['🌟 They run the city', 'They finish a side story each day and send you half. You sleep very well.'], swap: ['🔁 You took their place', 'Everyone knows your name: 20% more XP. It never quite goes quiet.'] },
    club: { still: ['🧡 It walks beside you', 'The snail comes along now, at its own pace. It still asks. You heal a little while it\'s near.'], run: ['🏃 Still running', 'It\'s still coming, a bit quicker. So are you: 6% faster on foot.'], club: ['🧖 Ten to seven', 'The evening never ends and nothing bites. Whenever you like, you can open the jar.'] },
  },
  AGREE: { title: '🪿 Dream Form 1-B', text: 'Before you fall asleep, please confirm that you are tired.\n\nPages 2 to 412 are about a goose.', opts: [['yes', '✅ I agree'], ['read', '📖 Read all 412 pages']], read: 'You read four pages. The goose is not a villain. You fall asleep on page five, on the button.' },
};
})();
