// The Runaway Book (2026-12-28, the user: "Find public domain characters like winnie pooh and alice in wonderland and the like. Model
// them in the style of this game and place them around the city with missions relevant to their character ... Once all side
// characters are helped there is a new secret mission of war. all side characters come out to help you against an army of
// creatures. there are three waves ... great dialog and it is voiced").
// Loaded after cft-story-data.js (it adds to window.CFT_DATA); the machinery and the figures are in cft-tale.js (G.tale).
// RIGHTS: docs/dev/storybook-rights.md. Own designs and own words only. Never: a red shirt on the bear, ruby slippers, anything
// from a Disney, MGM or Shepard picture, a quotation from Milne.
//   LATER: a character whose book is not free everywhere yet: on the live address he appears from that day on (UTC).
// Missions carry tale: true (and vil: true, so they stay on the map next to your own story). `scene` = lines of a war step.
(function () {
'use strict';
const D = window.CFT_DATA;
if (!D || D.TALE) return;

const T = D.TALE = {
  CH: 15, WAR: 'tl-war',
  LIVE: /(^|\.)(cityfuntime\.com|cityfuntime\.arvifun\.com|city-fun-time\.anvil\.app)$/i,
  LATER: { pooh: Date.UTC(2027, 0, 1) },
  // Spain protects some authors for 80 years, so there he waits until 2037 (2026-12-28, the user: keep Pooh, hide him in Spain). The country is
  // read from the device's time zone: nothing is sent or stored.
  THERE: { pooh: { zones: ['Europe/Madrid', 'Atlantic/Canary', 'Africa/Ceuta'], from: Date.UTC(2037, 0, 1) } },
  zone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } },
  // who: the look over the picture while you help them (LOOKS), how loud it is, their move in the war
  LOOK_K: 0.5, LOOK_IN: 2.2,
  WHO: ['alice', 'toad', 'pooh', 'holmes', 'pinocchio', 'quixote', 'tin', 'yaga'],
};
T.free = (who, now, zone) => { const L = T.LATER[who], H = T.THERE[who]; return !(L && now < L) && !(H && H.zones.includes(zone) && now < H.from); };
T.ok = who => typeof location === 'undefined' || !T.LIVE.test(location.hostname) || T.free(who, Date.now(), T.zone());
T.cast = () => T.WHO.filter(T.ok);

Object.assign(D.CAST, {
  alice: { n: 'Alice', e: '🫖', role: 'Fell out of a book · currently the right size', tale: 1, look: {}, likes: [] },
  toad: { n: 'Mr. Toad', e: '🐸', role: 'A reformed driver, he says', tale: 1, look: {}, likes: [] },
  pooh: { n: 'Winnie-the-Pooh', e: '🍯', role: 'Was about to say something', tale: 1, look: {}, likes: [] },
  holmes: { n: 'Sherlock Holmes', e: '🔎', role: 'Already knows what you had for lunch', tale: 1, look: {}, likes: [] },
  pinocchio: { n: 'Pinocchio', e: '🪵', role: 'Completely truthful. *boing*', tale: 1, look: {}, likes: [] },
  quixote: { n: 'Don Quixote', e: '🐴', role: 'Knight. The giants know what they did', tale: 1, look: {}, likes: [] },
  tin: { n: 'Tin Woodman', e: '🪓', role: 'All heart, some rust', tale: 1, look: {}, likes: [] },
  yaga: { n: 'Baba Yaga', e: '🧹', role: 'Will not eat you. Good offer', tale: 1, look: {}, likes: [] },
  blank: { n: 'The Blank Page', e: '📄', role: 'The page at the very back', tale: 1, look: {}, likes: [] },
});
D.PICKUPS.honey = { e: '🍯', n: 'Pot of honey', bg: '#ffe2a0', w: 0 };
D.ITEMS.poem = { n: 'A poem for Dulcinea', e: '💌', p: 0, type: 'quest' };
if (D.SNAG) Object.assign(D.SNAG.like, { honey: ['balloons', 'cups', 'run'] });

D.CHAPTERS.push({ id: T.CH, n: 'The Runaway Book', e: '📖', side: 'A story inside the story', blurb: 'Somebody left a library book out in the rain. The ink ran. So did everybody in it.' });
if (D.LIFE) D.LIFE.CH[T.CH] = 2;

const M = (id, title, giver, at, req, intro, steps, outro, reward) => { if (T.ok(giver)) D.MISSIONS.push({ id, ch: T.CH, title, giver, at, req, intro, steps, outro, reward, vil: true, tale: true }); };
const Q = (key, who, at, text, say, q, opts) => ({ do: 'choice', key, who, at, text, say, q, opts: opts.map(o => ({ v: o[0], t: o[1], reply: o[2] })) });
const PAY = { money: 160, xp: 180, happy: 6 };

// ------------------------------------------------------------------------------------------ Alice
M('tl-alice', 'Six Sizes Before Breakfast', 'alice', 'park', { m: ['c1-couch'], lvl: 2 }, [
  'Oh good, you\'re the normal size. Or I am. One of us is, and I\'ve stopped asking which.',
  'I was in a book, you see. A library one. Somebody left it out in the rain, and the ink ran, and so did I. So did everybody, really.',
  'I can\'t get back in without my keys. There are three, they are gold, and somebody has taught them to misbehave. Would you mind awfully?',
], [
  { do: 'collect', what: 'key', n: 3, text: 'Win back Alice\'s golden keys 🔑', say: ['Alice: Splendid! Now, the door is on the ceiling, so you\'ll want to practise up.'] },
  { do: 'count', key: 'bounces', n: 3, text: 'Practise "up": bounce 3 times, on trampolines or parked car roofs 🐇', say: ['Alice: Up is only down with better manners. Come and have tea before one of us shrinks.'] },
  Q('tl_tea', 'alice', 'cafe', 'Have tea with Alice 🫖', [
    'I asked for tea and they said "what size?" I said that is exactly the trouble.',
    'It\'s very odd here. The clocks all agree with each other. It\'s as if nobody trusts you to guess.',
    'Now, a riddle. It\'s only polite. Why is a goose like a parking ticket?',
  ], '"Take your time," says Alice. "I\'ve got mine in a jam jar."', [
    ['bill', '🪿 "They both have an enormous bill."', ['Oh, that\'s GOOD. The one I had in mind doesn\'t have an answer at all. I shall use yours and look clever.']],
    ['five', '🅿️ "You only left for five minutes."', ['And there it is, on the windscreen, hissing! Yes. You\'d do very well where I\'m from.']],
    ['none', '🤷 "It isn\'t."', ['Quite right. Do you know, you\'re the first person who has ever noticed.']],
  ]),
], [
  'One key for the door, one for the way back, and one for losing. You always want a spare for losing.',
  'I shan\'t go just yet, though. The others are still out there, dripping. And if you should ever need somebody who is the wrong size at the right moment, just shout.',
], PAY);

// ------------------------------------------------------------------------------------------ Mr. Toad
M('tl-toad', 'A Reformed Driver', 'toad', 'garage', { m: ['c1-couch'], lvl: 2 }, [
  'Stand aside! Stand ASIDE! ...Ah. An admirer. Toad, of Toad Hall. You may look at the goggles.',
  'They have confiscated my motor-car. Three magistrates and a badger. A BADGER! On my own lawn!',
  'I am a reformed Toad. I never want to see a car again. So if you were to borrow one, I should merely sit in it. With my eyes shut. Shouting "faster".',
], [
  { do: 'count', key: 'borrowed', n: 1, text: 'Borrow a parked car for Toad (E next to one) 🚗', say: ['Mr. Toad: Oh, listen to it! It purrs! Badgers don\'t purr. I have checked.'] },
  { do: 'count', key: 'carsmash', n: 4, text: 'Take him for a calm little drive: smash 4 things 💥', say: ['Mr. Toad: Oh, bliss! Oh, magnificent! What was that one? A mailbox? It had it COMING!'] },
  Q('tl_law', 'bouchard', 'here', 'Explain it to Officer Bouchard 👮', [
    'Good evening. I have a report of a frog in goggles shouting at a fire hydrant.',
    'Mr. Toad: Toad! TOAD, sir! A frog is a toad who gave up!',
    'And whose car would this be?',
  ], 'Toad looks at you. Toad\'s eyes are very, very large.', [
    ['wash', '🧺 "That is my washerwoman."', ['Your washerwoman. In goggles. ...Madam, your bonnet is on fire. Have a good evening.', 'Mr. Toad: It worked! It ALWAYS works! It has never once worked!']],
    ['sorry', '🙇 "Sorry. We\'ll put it all back."', ['Hm. Well. That is refreshing. Mind the mailbox, it\'s had a day.', 'Mr. Toad: You said sorry! Out loud! And nothing fell off you! May I try it? S... so... no. Tomorrow.']],
    ['star', '🎬 "We are filming a movie."', ['A movie! Am I in it? I can do serious. This is me doing serious.', 'Mr. Toad: Give that man a hat! Give him my SECOND best hat!']],
  ]),
], [
  'I have seen the error of my ways. There were several, and they were all at terrific speed.',
  'You are a true friend, you know. You didn\'t once say "slow down, Toad". You screamed it, but you didn\'t SAY it. If there is ever a battle, I shall be at the front of it. In something red.',
], PAY);

// ------------------------------------------------------------------------------------------ Winnie-the-Pooh (from 1 January 2027 on the live address)
M('tl-pooh', 'Three Pots and a Nowhere', 'pooh', 'bakery', { m: ['tl-toad'], lvl: 2 }, [
  'Hello. I was on my way to say something. It was small, and quite good, and I think I put it down somewhere near the buns.',
  'There were three pots as well. Honey ones. They floated off. I did ask them not to, but I may have asked it quietly.',
  'Would you fetch them down? I\'d come along, only I am being careful with my middle. It\'s nearly lunch. It has been nearly lunch all morning.',
], [
  { do: 'collect', what: 'honey', n: 3, text: 'Fetch down the runaway honey pots 🍯', say: ['Winnie-the-Pooh: One, two, and the other one. That\'s all of them, or else it\'s three.'] },
  { do: 'walk', m: 140, text: 'Go nowhere in particular for a bit 🍃', say: ['Winnie-the-Pooh: That was a good nowhere. I should like to go back to it some time, if we can remember where it wasn\'t.'] },
  Q('tl_honey', 'pooh', 'park', 'Sit down with Pooh in the park 🌳', [
    'I saved you the last pot. Then I looked after it for you. Then I looked after it rather thoroughly.',
    'There\'s a lick left. I measured. It\'s a big lick for a small friend, or a small lick for a big one.',
  ], 'He holds out the pot in both paws.', [
    ['half', '🥄 "Half each."', ['Half of a lick! That is the friendliest sum I ever did.']],
    ['all', '🍯 "You have it."', ['Are you sure? I was hoping you\'d say that. And then I was hoping you wouldn\'t, because now I have to like you even more, and I was quite full already.']],
    ['sit', '🌿 Say nothing. Just sit next to him.', ['Mm.', 'Yes. That\'s the thing I was going to say. I\'m nearly sure of it.']],
  ]),
], [
  'If there is ever any trouble, I shall come. I shan\'t be quick about it.',
  'But I\'m a very good shape for standing behind.',
], PAY);

// ------------------------------------------------------------------------------------------ Sherlock Holmes
M('tl-holmes', 'The Case of the Missing Full Stop', 'holmes', 'library', { m: ['tl-alice'], lvl: 2 }, [
  'You came by way of a café, you have been chased by a goose, and you own one good jacket. Do not be astonished. It is all down your front.',
  'Somebody in this city is stealing full stops. My last sentence has been running since Tuesday and I should like very much to sit down and',
  '...You see the difficulty. Find me the clues. I would go myself, but I am recognised everywhere, chiefly because of the hat.',
], [
  { do: 'collect', what: 'clue', n: 4, text: 'Gather the clues 🔎', say: ['Sherlock Holmes: Ink. Rain. And a very small footprint with no foot in it. Now for the witnesses.'] },
  { do: 'chat', n: 3, text: 'Question 3 witnesses: talk to people on the street 💬', say: ['Sherlock Holmes: One saw nothing, one heard nothing, and one asked you for the time. Then it is exactly as I feared. Meet me at the metro.'] },
  Q('tl_case', 'holmes', 'metro', 'Solve it with Holmes at the metro 🚇', [
    'Consider. The thief leaves the gold and takes the dots. It empties the last line of every story, and leaves it open.',
    'What sort of creature is afraid of an ending?',
  ], 'Holmes raises one eyebrow. It took years of practice.', [
    ['snail', '🐌 "A very slow snail?"', ['An excellent answer to a different case. No. Somebody who thinks that when the story stops, everybody leaves.']],
    ['lonely', '💙 "Somebody lonely."', ['Yes. ...Yes. I had three pipes, a map and a violin, and you simply asked your own heart. I find that irregular. Do it again some time.']],
    ['you', '🔎 "You did it, Holmes."', ['Me? With what motive? ...I do detest an ending. I was in Vienna on Tuesday. I must check whether I was in Vienna.']],
  ]),
], [
  'The case is not closed. The thief is still out there, in the dark, with every full stop in the city and nothing to finish.',
  'When it comes, it will not come alone. Send for me. I shall already be there, looking as if I had been leaning on something.',
], PAY);

// ------------------------------------------------------------------------------------------ Pinocchio
M('tl-pinocchio', 'The Whole Truth, Mostly', 'pinocchio', 'school', { m: ['tl-toad'], lvl: 3 }, [
  'I am a real boy who has done all his homework, and I have never once been inside a whale.',
  '*boing* Ow. ...A shark. It was a SHARK. Happy now?',
  'It\'s the nose. It has opinions. Help me win one argument with it. Just one! I\'d share the prize! *boing* Half the prize! *boing* I would keep the prize.',
], [
  Q('tl_lie', 'pinocchio', 'school', 'Play spot the lie with Pinocchio 🪵', [
    'Right. Three things about me. You say which one is the lie, and we watch the nose.',
    'One: I sold my school book to see a puppet show. Two: I skipped school so hard that I turned into a donkey. Three: my favourite food is broccoli.',
  ], 'Which one is the lie?', [
    ['one', '📚 The school book', ['Nope! True! I got four pennies and a very guilty tummy. It\'s the broccoli. Look at it grow! You could hang a coat on that!']],
    ['two', '🫏 The donkey', ['Nope! True! I had the ears and everything. I still go a bit funny near carrots. It was the broccoli, look! Mind your eye!']],
    ['three', '🥦 The broccoli', ['*boing* How did you KNOW? Nobody ever knows! ...It\'s not the nose, is it? Is it the nose?']],
  ]),
  { do: 'chase', who: 'pinocchio', at: 'here', time: 80, speed: 6.2, text: 'The school bell rings. Catch Pinocchio! 🏃', say: ['Pinocchio: I wasn\'t running away, I was testing the road! *boing* All right! I was running away. It\'s my legs. I\'m carved for it.'] },
  { do: 'collect', what: 'book', n: 3, text: 'Buy back his school books, the hard way 📚' },
], [
  'You got them back? All of them? Even maths? ...Thanks. That\'s true, by the way. Look. Nothing moved.',
  'When I\'m a real boy I\'ll be just like you, only better looking. *boing* Fine. Just like you.',
], PAY);

// ------------------------------------------------------------------------------------------ Don Quixote
M('tl-quixote', 'Those Are Not Fans', 'quixote', 'landmark', { m: ['tl-holmes'], lvl: 3 }, [
  'Halt! Friend, or giant? ...Friend. Forgive me. It has been a long week, for giants.',
  'See, there! Three of them, with arms as long as streets, turning, and turning, and not one citizen afraid! These poor people have been told that they are fans.',
  'Rocinante and I charge at dawn. It is well past dawn. Therefore we are late, and must charge at once!',
], [
  { do: 'story', act: 'giants', at: 'spot', n: 3, text: 'Charge the three giants with Don Quixote 🌀 ({n} left)', say: ['Don Quixote: They fell like laundry! Now, write this down. "Dearest Dulcinea, I have done it again."'] },
  { do: 'deliver', item: 'poem', n: 1, to: 'laundry', text: 'Take his poem to the lady Dulcinea at the laundromat 💌', say: ['A woman folds the poem very carefully and puts it in her apron. "Every week," she says. "Tell him the third verse is better."'] },
  Q('tl_giant', 'quixote', 'park', 'Bring Don Quixote her answer 🐴', [
    'The third verse! She said that? She READ it? Sit, Rocinante, before one of us falls down.',
    'I will tell you a secret, friend, since the horse already knows. Some mornings I look very hard, and I think: perhaps they are fans.',
  ], 'What do you say to a knight?', [
    ['giant', '⚔️ "I saw giants."', ['...You did? You did! Ha! Then there are two of us, and that is not madness any more. That is an army!']],
    ['fan', '🌀 "They were fans. You charged anyway."', ['I did, did I not? At a fan. With all my heart. Hm. You know, it takes no courage at all to charge at a real giant. Everybody would understand.']],
    ['verse', '💌 "What\'s in the third verse?"', ['Her name. Eleven times. It is the only part I did not have to make up.']],
  ]),
], [
  'Take my hand. It is mostly gauntlet, but there is a hand in there.',
  'If ever the city sounds the horn, look to the top of the street. You will see one old knight and half a horse. And we will be galloping.',
], PAY);

// ------------------------------------------------------------------------------------------ the Tin Woodman
M('tl-tin', 'Something Ticking', 'tin', 'hardware', { m: ['tl-pinocchio'], lvl: 3 }, [
  'Excuse me. Would you mind oiling my elbow? I have been waving at a bus since nine o\'clock.',
  'Thank you. You are very kind. I notice kindness. I was given a heart for it once, a silk one, and I have used it every day.',
  'But since the rain it ticks. It never used to tick. I am afraid I have worn it out, on a pigeon.',
], [
  { do: 'collect', what: 'part', n: 4, text: 'Find parts to mend a heart ⚙️', say: ['Tin Woodman: These are lovely. Do you think it matters which one goes where? Perhaps we should ask somebody with an original.'] },
  { do: 'chat', n: 3, text: 'Ask 3 people how they look after theirs 💬', say: ['Tin Woodman: One said soup, one said sleep, and one began to cry and then hugged a bin. I am writing down all three.'] },
  Q('tl_heart', 'tin', 'clinic', 'Go with him to the clinic ❤️', [
    'The doctor listened for a long time. Then she took off the stethoscope and listened again without it.',
    'She says nothing is broken. She says it ticks because I am waiting for something. She would not say what. She wrote "friends?" and drew a bus.',
  ], 'He opens the little door in his chest. It glows.', [
    ['hug', '🤗 Hug him. Mind the rivets.', ['Oh. Oh! It has stopped ticking. It\'s... is that a DRUM? Is it supposed to be that loud? I do hope the neighbours like it.']],
    ['wait', '🚌 "Let\'s wait for that bus together."', ['Together. I hadn\'t thought of that part. I had only thought of the bus.']],
    ['oil', '🛢️ "Mine ticks too, sometimes."', ['Does it? But you\'re not even tin! Then it isn\'t rust. Then it\'s only what they do. What a relief. What a dreadful design.']],
  ]),
], [
  'I shall not cry. I rust. Quickly, tell me something dull.',
  'Thank you. If you are ever in trouble, listen for the clanking. It won\'t be a surprise attack. It never is.',
], PAY);

// ------------------------------------------------------------------------------------------ Baba Yaga
M('tl-yaga', 'A Hut With Cold Feet', 'yaga', 'fortune', { m: ['tl-quixote'], lvl: 3 }, [
  'Fu, fu, fu! I smell sunscreen. You are from here.',
  'My house has walked out on me. Twenty minutes I am in the bath! It has chicken legs. The legs have found pavement. The pavement, they say, is WARM.',
  'Bring it back, and I will not eat you. This is a very good offer. Ask anybody I have not eaten.',
], [
  { do: 'story', act: 'hut', at: 'spot', n: 3, text: 'Catch the hut on chicken legs 🛖 (tag it {n} more)', say: ['Baba Yaga: There you are, you ungrateful cottage! Look at your feet. LOOK at them. Have you been in a FOUNTAIN?'] },
  { do: 'collect', what: 'bone', n: 3, text: 'It wants a treat: find 3 bones 🦴', say: ['Baba Yaga: Bones for the fence, bones for the soup, and one for the hut to chew. It is teething. Do not ask what.'] },
  Q('tl_yaga', 'yaga', 'fortune', 'Claim your reward from Baba Yaga 🧹', [
    'So. You did three things for an old woman and you did not complain. I waited. I had a whole curse ready.',
    'I must give you something now. It is the rules. I hate the rules. I WROTE the rules.',
  ], 'She opens a very old cupboard. Something inside closes it again.', [
    ['soup', '🍲 "Just some soup, please."', ['...Soup. You ask Baba Yaga for soup. Nobody asks for the soup. Sit! Sit! You are too thin! It is beetroot, it is ALL beetroot, do not look at the spoon!']],
    ['wise', '🧠 "Some advice."', ['Hm! Everybody is somebody\'s scary old woman. Be polite to all of them. Also, never bathe with the front door open.']],
    ['hut', '🐔 "Can I pet the hut?"', ['Pet the... it BITES! It bites everyo... look at that. Look at it. Four hundred years I have fed that house and it never once did that with the chimney.']],
  ]),
], [
  'Go on, go. You make the place look friendly.',
  'And little one. Something is coming. Paper and ink, I smell it, and very, very sad. When it comes, you call Baba. I have not had a good fight since the invention of the doorbell.',
], PAY);

// ------------------------------------------------------------------------------------------ the war: opens by itself when everybody is helped
const fight = (wave, n, text, scene) => ({ do: 'story', act: 'war', wave, n, at: wave === 1 ? 'park' : undefined, text, scene });
D.MISSIONS.push({ id: T.WAR, ch: T.CH, title: 'The Last Page', giver: 'alice', at: 'library', vil: true, tale: true, req: { m: T.cast().map(w => 'tl-' + w), lvl: 3 },
  intro: [
    'You came. Good. Don\'t look up. Well, do look up, but calmly.',
    'It\'s the last page. The blank one, at the very back. Everybody else got written on, and it got the rain. It has been drawing in the dark, and now it has an army.',
    'I\'ve told the others. You helped every single one of us, you know, and nobody even asked you to turn the page. We\'ll be in the park. All of us. Bring something heavy.',
  ],
  steps: [
    fight(1, 14, 'Hold the park with your friends: the first wave 🖋️ ({n} left)', [
      'Alice: Is that everybody? Hands up if you\'re fictional.',
      'Sherlock Holmes: Our thief of full stops is not a thief at all. It is a page. The last one, left blank when the rain came.',
      'Baba Yaga: A blank page, alone, in the dark, with ink. What does it draw? Monsters. Everybody draws monsters first.',
      'Don Quixote: Then I see an army, and for once so does everybody else! Oh, what a morning!',
      'Mr. Toad: I shall lead from the front! In the car! With somebody else in front of the front!',
      'Winnie-the-Pooh: I brought sandwiches. Well. I brought where the sandwiches were.',
      'Pinocchio: I\'m not scared. *boing* That was the wind.',
      'Tin Woodman: Be gentle where you can. They are only ink that nobody has been kind to yet.',
    ]),
    fight(2, 16, 'Here come the long sentences: the second wave 🖋️ ({n} left)', [
      'Mr. Toad: Did you see me? Did anybody SEE me? Never mind, I shall describe it!',
      'Sherlock Holmes: Observe. They falter wherever two of us stand together. It has never met a crowd that liked each other.',
      'Winnie-the-Pooh: One of them stopped to look at my honey. So I gave it some. It went a sort of purple and sat down.',
      'Baba Yaga: Second course! Bigger. I like bigger. There are leftovers.',
      'Alice: They\'re getting longer and longer and they\'ve forgotten all their commas, so nobody stop for breath!',
    ]),
    fight(3, 8, 'The Great Blot: the third wave 🖋️', [
      'Tin Woodman: Listen. Under the noise. It is not roaring. It is asking for something.',
      'Pinocchio: I AM scared. ...Huh. Nothing grew.',
      'Don Quixote: Then you are braver than I am, little one. I have only ever been certain.',
      'Winnie-the-Pooh: I don\'t think it wants a fight. I think nobody told it what happens next.',
      'Alice: Well, here it comes. All together now. Whatever you do, don\'t let it finish the sentence!',
    ]),
    Q('tl_end', 'blank', 'here', 'Talk to the Blank Page 📄', [
      'Please don\'t close the book.',
      'Everybody else got a story. I was the page at the back. I was for nothing. So I made the noise that nothing makes.',
      'I took the full stops because that\'s where people stop. I only wanted somebody to turn me over.',
    ], 'It holds out a pen, the wrong way round. What do you write?', [
      ['friends', '📖 "And then it had friends."', ['And then it... had... oh.', 'It\'s quite short. Could I read it again? Could everybody read it again?']],
      ['next', '✍️ "To be continued."', ['Continued? You mean there\'s another side?', '...There IS another side! It\'s enormous! There\'s room for everybody!']],
      ['name', '🙂 Sign it with your own name.', ['That\'s your name. You put your name on me.', 'In PEN.']],
    ]),
  ],
  outro: [
    'There. Nobody in it is lonely, and only one of us is upside down.',
    'Baba Yaga: Come, little page. You are too thin. You are one page thick! I will make soup.',
    'Mr. Toad: I believe we can all agree that I won.',
    'Winnie-the-Pooh: I remember it now, the small thing I was going to say. It was "thank you". It was here the whole time.',
    'The book is open, you know. We could go home. But it does look like a nice day, so we thought we might stay for one more chapter.',
  ], reward: { money: 700, xp: 1200, happy: 20 } });

// what they shout in the fight (voiced: T.BARK, each line under its speaker), over their heads
T.BARK = {
  alice: ['Eat me, it said. So I did!', 'Mind your heads, I\'m growing!', 'Curious! It squeaks!'],
  toad: ['Out of the way! Toad coming through!', 'Faster! FASTER!', 'I haven\'t got a brake! I\'ve never had a brake!'],
  pooh: ['Excuse me. This is sticky.', 'I\'m sorry about the honey. Not very sorry.', 'Oh, well thrown, me.'],
  holmes: ['There! Behind the left ear!', 'Elementary. Hit it now.', 'It favours the left. Everything favours the left.'],
  pinocchio: ['I have never told a lie! En garde!', 'I love fighting! Boing! Ha!', 'This doesn\'t even hurt!'],
  quixote: ['For Dulcinea! For the third verse!', 'Have at you, giant!', 'Gallop, Rocinante! Or trot! Or lean!'],
  tin: ['Pardon me. And you. Pardon me.', 'I am so sorry about this!', 'My heart is in it! Listen!'],
  yaga: ['Be a frog! Frogs are nice!', 'Fu! You taste of paper!', 'In my day, monsters had MANNERS!'],
};
T.HURRAH = 'The park is quiet. Somewhere, a very small comma is saying sorry.';
// the army: [kind, name], how many at once; everything is drawn in ink
T.WAVES = [
  { alive: 6, list: [['slime', 'Inkblot'], ['rat', 'Runaway comma'], ['sock', 'Loose bookmark']] },
  { alive: 7, list: [['raccoon', 'Paragraph thief'], ['cart', 'Run-on sentence'], ['spider', 'Spider scrawl'], ['slime', 'Inkblot']] },
  { alive: 5, list: [['wisp', 'Smudge'], ['raccoon', 'Paragraph thief'], ['rat', 'Runaway comma']], boss: ['blob', 'The Great Blot'] },
];
T.INK = [0.16, 0.2, 0.5, 0.86];
// numbers: a friend's blow takes this much of an ordinary creature's health / of the Great Blot's; seconds between their moves
T.TUNE = { hit: 0.1, bossHit: 0.022, every: [4.2, 7], reach: 26, blotHp: 2.6, blotSize: 1.35, hutSpeed: 7.2, hutTired: 2.6, giantHits: 3, giantFast: 1.7, giantSlow: 2.6 };

// ------------------------------------------------------------------------------------------ the looks (GLSL body of look(u), helpers: cft-looks.js HEAD)
// who -> [emoji, name, body]. At half strength over whatever style you chose yourself.
T.LOOKS = {
  alice: ['🫖', 'Down the hole', 'vec2 q = u - 0.5; float r = length(q), a = 0.35 * smoothstep(0.3, 0.75, r) * sin(time * 0.5); vec2 w = mat2(cos(a), -sin(a), sin(a), cos(a)) * q + 0.5; vec3 c = src(w); float l = lum(c); float h = atan(q.y, q.x) * 2.0 + r * 9.0 - time * 0.4; vec3 t = 0.5 + 0.5 * cos(h + vec3(0.0, 2.1, 4.2)); c = mix(c, l * (0.55 + t * 0.9), 0.3 + 0.5 * smoothstep(0.25, 0.7, r)); return sat(curve(c, 0.25), 1.3) + vec3(0.03, 0.0, 0.05);'],
  toad: ['🏎️', 'Full throttle', 'vec2 q = u - vec2(0.5, 0.46); float r = length(q); vec3 c = vec3(0.0); for (int i = 0; i < 8; i++) c += src(u - q * float(i) * 0.014 * smoothstep(0.22, 0.7, r)); c /= 8.0; float l = lum(c); c = mix(c * vec3(1.12, 1.03, 0.78), vec3(l) * vec3(1.15, 1.0, 0.7), 0.22); float s = h21(vec2(floor(atan(q.y, q.x) * 70.0), floor(time * 14.0))); c += vec3(0.35, 0.33, 0.25) * step(0.955, s) * smoothstep(0.36, 0.75, r); return curve(sat(c, 1.35), 0.4) * vig(u, 0.35);'],
  pooh: ['🍯', 'Honey light', 'vec2 g = gl_FragCoord.xy / sc; vec3 c = mix(brush(u, 4.0), soft(u, 8.0), 0.3); float l = lum(c), p = paper(g); c = mix(c, c * vec3(1.2, 1.02, 0.66) + vec3(0.09, 0.05, 0.0), 0.85); c = mix(c, vec3(1.0, 0.93, 0.76), 0.14 + 0.1 * p); float y = 1.0 - u.y, d = 0.035 + 0.05 * vn(vec2(u.x * 9.0, 2.0)) + 0.1 * pow(vn(vec2(u.x * 16.0, time * 0.05)), 4.0); float k = smoothstep(d + 0.012, d - 0.004, y); c = mix(c, vec3(1.0, 0.72, 0.16) * (0.8 + 0.5 * smoothstep(d, 0.0, y)), k * 0.85); return c * (0.94 + 0.1 * p);'],
  holmes: ['🌫️', 'Gaslight', 'vec3 c = src(u); float l = lum(c), d = dist(u); vec3 w = vec3(l) * vec3(1.06, 0.95, 0.76); float lamp = smoothstep(0.25, 0.6, c.r - c.b) * smoothstep(0.55, 0.9, l); c = mix(w, c, 0.18 + 0.7 * lamp); float f = smoothstep(14.0, 130.0, d) * (0.55 + 0.3 * vn(vec2(u.x * 4.0 + time * 0.05, u.y * 6.0))); c = mix(c, vec3(0.62, 0.58, 0.48), f * 0.7); c = curve(c, 0.5); return c * vig(u, 0.75) + grain(0.05);'],
  pinocchio: ['🪵', 'Woodcut', 'vec2 g = gl_FragCoord.xy / sc; vec3 c = brush(u, 5.0); float l = lum(c); float gr = vn(vec2(g.x * 0.012, g.y * 0.22) + vn(g * 0.008) * 5.0); float ln = smoothstep(0.3, 0.6, sin(g.y * 0.9 + gr * 7.0) * 0.5 + 0.5); c = floor(c * 5.0 + 0.5) / 5.0; c = c * vec3(1.13, 0.98, 0.78) + vec3(0.05, 0.02, 0.0); c *= 1.0 - 0.45 * ln * smoothstep(0.55, 0.12, l); c *= 0.9 + 0.16 * gr; return mix(sat(c, 1.2), vec3(0.2, 0.09, 0.04), ink(u, 1.4, 0.5) * 0.9);'],
  quixote: ['🌀', 'La Mancha', 'vec2 g = gl_FragCoord.xy / sc; vec3 c = brush(u, 3.0); float l = lum(c), h = 0.0; h += smoothstep(0.3, 0.8, sin((g.x + g.y) * 0.8) * 0.5 + 0.5) * smoothstep(0.55, 0.2, l); h += smoothstep(0.3, 0.8, sin((g.x - g.y) * 0.8) * 0.5 + 0.5) * smoothstep(0.32, 0.08, l); vec3 o = mix(vec3(0.42, 0.24, 0.1), vec3(1.0, 0.9, 0.62), smoothstep(0.05, 0.85, l)); c = mix(o, c * vec3(1.2, 1.02, 0.7), 0.45); c += vec3(0.12, 0.08, 0.0) * smoothstep(0.55, 0.95, l); return mix(c, vec3(0.33, 0.17, 0.08), clamp(h * 0.5 + ink(u, 1.1, 0.5) * 0.7, 0.0, 1.0));'],
  tin: ['❤️', 'Polished tin', 'vec2 g = gl_FragCoord.xy / sc; vec3 c = src(u); float l = lum(c); float red = smoothstep(0.12, 0.35, c.r - max(c.g, c.b)); vec3 m = mix(vec3(0.05, 0.13, 0.14), vec3(0.93, 1.0, 0.98), smoothstep(0.02, 0.9, l)); m = mix(m, m * vec3(0.72, 1.06, 0.86), smoothstep(0.02, 0.2, c.g - c.b)); m += 0.05 * (vn(vec2(g.x * 0.03, g.y * 1.4)) - 0.5) * 2.0; m += pow(max(l - 0.6, 0.0) * 2.0, 2.0) * 0.25; c = mix(m, sat(c, 1.5) + vec3(0.12, 0.0, 0.0), red); return curve(c, 0.45) * vig(u, 0.3);'],
  yaga: ['🌲', 'Deep forest', 'vec3 c = brush(u, 6.0); float l = lum(c), d = dist(u); vec3 n = mix(vec3(0.03, 0.09, 0.09), mix(vec3(0.16, 0.42, 0.32), vec3(0.98, 0.86, 0.56), smoothstep(0.35, 0.85, l)), smoothstep(0.02, 0.6, l)); c = mix(c * vec3(0.8, 0.98, 0.78), n, 0.55); c = mix(c, vec3(0.2, 0.36, 0.34), 0.5 * smoothstep(25.0, 170.0, d)); vec3 o = src(u); c = mix(c, o * vec3(1.25, 0.55, 0.42), smoothstep(0.18, 0.4, o.r - max(o.g, o.b))); return mix(c, vec3(0.02, 0.04, 0.05), ink(u, 1.8, 0.5)) * vig(u, 0.55);'],
  blank: ['🖋️', 'Ink and paper', 'vec2 g = gl_FragCoord.xy / sc; vec3 c = brush(u, 4.0); float l = lum(c), p = paper(g), e = ink(u, 1.6, 0.7); vec3 pg = vec3(0.97, 0.95, 0.88) * (0.9 + 0.12 * p); float w = smoothstep(0.42, 0.12, l + 0.12 * (vn(g * 0.03) - 0.5)); vec3 b = mix(pg, vec3(0.1, 0.12, 0.32), w * 0.85); vec3 k = mix(b, sat(c, 1.5), smoothstep(0.1, 0.38, max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b))) * 0.8); float r = length(u - 0.5); float s = vn(g * 0.02 + 9.0) * 0.6 + vn(g * 0.07) * 0.4; k = mix(k, vec3(0.07, 0.08, 0.24), smoothstep(0.62, 0.95, r * 1.15 + s * 0.3)); return mix(k, vec3(0.05, 0.06, 0.2), e * 0.85);'],
};
})();
