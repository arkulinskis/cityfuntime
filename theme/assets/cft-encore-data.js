/* cft-encore-data.js (2026-12-31): the second helping of the six villains and of the quiet last chapter. The user: "Flesh out some of the
   villain storylines. I am talking more missions and jokes ... those are people that are trying to bring us down - be quiet, be careful ...
   Silly and you need to fight it. At the same time there is a bit of a point to it, so a healthy person can find balance. Build more
   missions for The Volume, Down." Only data: the pages outside the game load it too. What you do in them: cft-encore.js (D.ENCORE = its words).

   Every villain gets two more: one in the middle of the story (what they do to a street at its silliest), one after the ending (the same idea
   in a healthy dose: a bit of quiet, a bit of careful, one ring of the phone). The middle one never holds up the rest of the story.
   The last chapter: look what it really is, small things first, sit with others, down is not off, ask for help, give it a name, and pass it on.
   Writing rules: see cft-story-data.js (three silly lines to every serious one, nobody explains the moral, no illness has a name). */
(function () {
'use strict';
const D = window.CFT_DATA;
if (!D || D.ENCORE) return;
D.ENCORE = {};
if (!D.STORY || !D.SUPER || !D.LIFE) return;

Object.assign(D.CAST, {
  benedetto: { n: 'Signor Benedetto', e: '🍦', role: 'Upstairs from Rosa · was a parcel, briefly', body: 'm5', look: { wild: 13, dye: -1, skin: 0xe9b98c, hair: 0xd9d4cc, shirt: 0x5b7fa8, pants: 0x4a4038, beard: true }, likes: [] },
  robin: { n: 'Robin', e: '🍳', role: 'Third floor · has a pan', body: 'w14', look: { wild: 6, dye: -1, skin: 0x9a6a48, hair: 0x3a2418, shirt: 0x7fa88a, pants: 0x3a4252 }, likes: [] },
});

const NEW = [];
const M = (after, id, ch, title, giver, at, req, intro, steps, outro, reward) => NEW.push([after, Object.assign({ id, ch, title, giver, at, req, intro, steps, outro, reward }, ch === 14 ? {} : { vil: true })]);
const T = (who, at, text, say) => ({ do: 'choice', who, at, text, say });
const Q = (key, who, at, text, say, q, opts) => ({ do: 'choice', key, who, at, text, say, q, opts: opts.map(o => ({ v: o[0], t: o[1], reply: o[2] })) });
const A = (act, text, o) => Object.assign({ do: 'story', act, text }, o || {});

// ------------------------------------------------------------------------------------------ 11 · Fine, Inc.
M('f2', 'f7', 11, 'Eleven Decibels of Giggle', 'zoe', 'music', { m: ['f2'], lvl: 4 }, [
  'They\'ve got Shushers now. That\'s a real job. They go round with one finger and a little machine, and if you laugh above eleven, you get a lid.',
  'An actual lid! Off a saucepan! They hold it over your head until you\'ve finished!',
  'Everybody on this street is holding one in. Look at their cheeks. Somebody\'s going to go off like a kettle.',
], [
  Q('shush', 'adjuster', 'spot', 'Ask a Shusher how it works 🤫', [
    'Shh.',
    'I know that you haven\'t said anything. I am shushing in advance.',
    'A laugh lasts four seconds. Then somebody asks what was so funny, and you have to explain it, and then it isn\'t. We are saving people the trouble.',
  ], 'The little machine in their hand says 2. That is you, breathing.', [
    ['joke', '🐔 Tell the one about the chicken', ['It crossed the road. Yes. That is called traffic.', '...To get to the other SIDE. Oh. Oh no. It was the chicken\'s own IDEA. Hff. Excuse me. I have to go and stand in a cupboard.']],
    ['boo', '👻 Whisper "boo"', ['That was a three.', 'It was a very good three. I felt it in my clipboard.']],
    ['loud', '📢 "IS THIS TOO LOUD?"', ['That is a ninety! That is a NINETY! I only brought the one lid!']],
  ]),
  A('giggles', 'Set off the giggles before the Shusher gets there with the lid 😂 (E, {n} left)', { n: 6 }),
], [
  'Did you hear that? The whole street went! The man from number nine laughed so hard that his hat got off at the next stop!',
  'I recorded it. I\'m putting it under a beat. If anybody asks what the bass is, it\'s a plumber called Yves.',
], { money: 240, xp: 260, happy: 6, stats: { cred: 1 } });

M('f6', 'f8', 11, 'Medium', 'fine', 'music', { m: ['f6'], lvl: 9 }, [
  'I have bought a stick. It is called a baton. I used to have one, but I filed it.',
  'Forty people would look at me. I went like this, and they got louder. On purpose. I DID that.',
  'I should like to try it again, with five. Mo says that he can only be himself. I have asked him to be himself between four and seven.',
], [
  T('busker', 'park', 'Meet the band 🎺', [
    'So we\'re five. Trumpet, tuba, drum, triangle, and a man who thought that this was the queue for the bank.',
    'Fine: Good afternoon. I would like a little less, please.',
    'We haven\'t started.',
    'Fine: I know. I was warming up.',
    '?fine_end=smash|Fine: I have complained about the noise every day since. It has been the happiest month of my life.',
    '?fine_end=street|I sat on that volume knob at breakfast. The whole street had very loud eggs.',
    '?fine_end=keep|Fine: You may hold on to the knob, dear. I only want to borrow the idea.',
  ]),
  A('band', 'Keep the band at medium: calm the loud one, wake the quiet one 🎚️ (E, {n} left)', { at: 'park', n: 10 }),
  Q('medium', 'fine', 'here', 'Ms. Fine has not put the stick down', [
    'That was not quiet. I noticed that it was not quiet. I noticed, and I stayed.',
    'When it was too loud, I did this. And when it was too soft, I did THIS. It goes both ways! I had a whole arm, all those years, and I only ever used the down.',
  ], 'Her hair has come loose on one side. She has not filled in a form about it.', [
    ['encore', '👏 "Again!"', ['From the top? The WHOLE top?', 'Very well. But the triangle has to calm down. He knows what he did.']],
    ['head', '🪑 "And when your head hurts?"', ['Then I say so, and I sit down, and somebody closes a window. One window. Not a city.', 'It is astonishing. You just say it. With your mouth.']],
    ['solo', '🏦 "Give the bank man a solo."', ['He doesn\'t play anything.', '...That was the best one so far.']],
  ]),
], [
  'We are called "Medium". We play on Sundays, until somebody\'s soup is ready.',
  'We have had our first complaint. I framed it. I also wrote it.',
], { money: 700, xp: 700, happy: 12, stats: { charm: 1 } });

// ------------------------------------------------------------------------------------------ 12 · The Main Character
M('h3', 'h7', 12, 'Be Yourself, Take Nine', 'luna', 'park', { m: ['h3'], lvl: 7 }, [
  'They\'re filming your life on my street. They painted over my wall, so that it would look more like a wall.',
  'They need you for one scene. You\'d be the stand-in. For YOU.',
  'It says here: "Walks down the street, as normal." They\'ve booked nine hours for it.',
], [
  T('star', 'spot', 'Report to the director 🎬', [
    'Star: There you are! Okay. In this scene you\'re you, but it has to READ.',
    'Star: You\'re going to buy bread. But why? Who hurt you? Was it the baker?',
    'Star: Just do exactly what I shout, and make it look like nobody told you.',
  ]),
  A('takes', 'Do what the director shouts 🎬 ({n} takes left)', { at: 'here', n: 6 }),
  Q('take', 'star', 'here', 'The director has gone very quiet', [
    'Star: Cut. That last one. What did you DO?',
    'Star: Nothing? You did NOTHING? You just stood there, and a bus went past, and you scratched your ear.',
    'Star: I\'ve watched it eleven times. I believed every second. How do you rehearse that?',
  ], 'On the little screen, you are scratching your ear. It isn\'t your best side. You look all right.', [
    ['itch', '👂 "My ear was itchy."', ['Star: That\'s IT? That\'s the whole method?', 'Star: Mine has never itched. I\'d know. It\'s got its own light.']],
    ['keep', '🎞️ "Keep it in the film."', ['Star: Nobody\'s going to watch that. Nothing explodes.', 'Star: ...I\'d watch it.']],
    ['turn', '🌟 "Your turn. Do nothing."', ['Star: Easy. I\'m doing it. Am I doing it? Is this it? How long has it been?', 'Star: FOUR SECONDS? I saw my whole life! It was mostly entrances!']],
  ]),
], [
  'I painted my wall back. Somebody had left a note on it. "Good wall. X"',
  'And down in the corner, really small, there\'s an ear. I didn\'t do that.',
], { money: 420, xp: 440, stats: { style: 1 } });

M('h6', 'h8', 12, 'The Queue', 'grandpa', 'post', { m: ['h6'], lvl: 9 }, [
  'Your friend with the lighting came in. The one who\'s you. They wanted one stamp.',
  'I said there\'s a queue. They said "Yes, but I\'m the..." and I said yes, and there\'s a queue.',
  'They\'ve never stood in one. Go with them, would you? It\'s seven people. It\'s a Tuesday. It could take years.',
], [
  A('queue', 'Stand in the queue, and keep The Main Character in it 📮 (E when they start, {n} in front of you)', { at: 'post', n: 7 }),
  Q('stamp', 'star', 'post', 'One stamp', [
    'Star: I was eighth. Then I was SEVENTH. I\'ve never been seventh at anything!',
    'Star: The woman in front has a cat with one eye. The man behind me hums. I didn\'t tell them who I was. Nobody asked. And it was...',
    '?hero_end=home|Star: ...it was like the couch, but standing up.',
    '?hero_end=let|Star: ...I run this whole city, you know. And for about nine minutes I forgot to.',
    '?hero_end=swap|Star: ...you used to do this every day? And you never TOLD me about it?',
    'Star: I\'ve got a stamp. It\'s got a duck on it. Now what?',
  ], 'They are holding it by the edges, like something that hatched.', [
    ['letter', '✉️ "Now you write to somebody."', ['Star: About what? Nothing happened.', 'Star: ...That\'s what I\'ll put. "Dear Walt. Nothing happened. It was great."']],
    ['duck', '🦆 "Now you\'ve got a duck."', ['Star: I\'ve got a duck.', 'Star: I\'ve been on nineteen posters, and I never once had a duck.']],
    ['again', '🔁 "Want to go again?"', ['Star: Can we? Can we be at the BACK?']],
  ]),
], [
  'They let somebody go in front of them. A little lad with a parcel. Nobody saw it.',
  'I saw it. I didn\'t say.',
], { money: 600, xp: 700, happy: 10, stats: { charm: 1 } });

// ------------------------------------------------------------------------------------------ 13 · The Snail
M('s4', 's7', 13, 'And Breathe In', 'kim', 'gym', { m: ['s4'], lvl: 7 }, [
  'Champ! Yoga class, in the park! It\'s the pink lot! They said "breathe in" two hours ago, and nobody has said the OTHER one!',
  'They\'re going ROUND! One of them has left the mat! I had to tie a lady to a bench with a skipping rope!',
  'I can shout "one more"! I can\'t shout "out"! It isn\'t in my range! GO!',
], [
  A('puff', 'Get hold of the yoga class and let the air out 🧘 (E, {n} left)', { at: 'park', n: 5 }),
  Q('breath', 'evergreen', 'here', 'Dr. Evergreen has a mat under each arm', [
    'You let them all OUT! Two hours of perfect breath! Do you know what that\'s worth in jars?',
    'In is lovely, darling. In is all promise. It\'s the out that goes somewhere.',
    'If you never breathe out, then nothing has ever finished. I\'ve been holding this one since a Thursday in June. I shan\'t say which June.',
  ], 'She says all of this without moving her shoulders. Her face is slowly turning the colour of the towels.', [
    ['out', '💨 "Breathe out."', ['No, thank you. No. ...Hhhhhhaaaaah.', 'Oh! There\'s another one straight after it! Does it just keep DOING that?']],
    ['boo', '😮 Give her a fright', ['HIC! You horrible... HIC! It got OUT! HIC! Somebody catch it!']],
    ['yawn', '🥱 Yawn', ['Don\'t you dare. Don\'t you... aaaaahhhhhh.', 'That\'s cheating. That was a perfectly good June.']],
  ]),
], [
  'They\'re all back on the ground! One of them came down in the duck pond! Best cool-down I\'ve ever SEEN!',
  'In AND out, champ! It\'s the second half that does the work! That\'s going on a T-shirt!',
], { money: 440, xp: 480, stats: { fit: 1 } });

M('s6', 's8', 13, 'Thirty-Five', 'evergreen', 'salon', { m: ['s6'], lvl: 9 }, [
  'Don\'t tell anybody. I bought a candle. Just the one. I was only going to look at it.',
  'I had twenty-six birthdays put away for later, darling. All wrapped. They were in the cellar, in a row, being good.',
  'And last night they got tired of waiting. They\'ve got LEGS.',
], [
  A('gifts', 'Catch the birthdays she never opened 🎁 ({n} left)', { n: 6 }),
  Q('seven', 'evergreen', 'park', 'Dr. Evergreen is standing by the water 🕖', [
    'I was meeting somebody here. At seven. He had a moustache, and two ice creams. And I thought: if it never gets to be seven, then I can\'t be late.',
    'Benedetto: You are not late.',
    'Benedetto: I came at seven. And the next day, at seven. I thought, perhaps I have the wrong day. So I tried the others.',
    'Benedetto: I brought two ice creams, each time. I have eaten a great many ice creams.',
    'You\'ve got OLD, Benedetto.',
    'Benedetto: Yes! It was very interesting. You should try it.',
  ], 'The church clock says one minute to seven. It is moving.', [
    ['candle', '🕯️ Light the candle', ['Thirty... five. Oh, say it again. It\'s got a lovely big FIVE in it.', 'Benedetto: Blow. I will hold the ice creams.']],
    ['wait', '🕖 Say nothing, and let it strike', ['...Five. Six. Seven. That was it? That was SEVEN? I built a whole COMPANY against that!', 'Benedetto: Good evening.', 'Good evening.']],
    ['cone', '🍦 "Your ice cream is melting."', ['It IS! It\'s on my wrist! It\'s going everywhere! Quick, what do I do?', 'Benedetto: You eat it a bit faster. That is the whole secret.']],
  ]),
], [
  'I opened all of them. There was a jumper, and a bad knee, and a niece. I\'ve got a NIECE. She has my ankles.',
  'I\'m thirty-five, darling. And on Friday I intend to be thirty-six. I\'ve got some catching up to do.',
], { money: 700, xp: 760, happy: 14, stats: { charm: 1 } });

// ------------------------------------------------------------------------------------------ 16 · The Department of Careful
M('k2', 'k7', 16, 'What If', 'jay', 'tech', { m: ['k2'], lvl: 6 }, [
  'Hi. Quick one. What if the ceiling is only resting?',
  'The orange people were handing out free What-Ifs. They\'re like balloons, but worried. Mine followed me home. It came into the shower with me. It had questions about the shower.',
  'I tried running away, and it got BIGGER. And then its friends came. Please talk to them. I\'ve run out of ceiling.',
], [
  A('whatif', 'Turn round and ask the What-Ifs: "And then what?" ☁️ (E, {n} left)', { n: 4 }),
  Q('whatif', 'careful', 'here', 'Warden Careful would like her What-Ifs back', [
    'You ANSWERED them? Nobody answers them! They are not for answering! They are for lying awake!',
    'I have one that is eleven years old. It has its own little seat in my van.',
    'It says "What if I look away?" And I have never asked it what comes after that. I know what comes after that.',
  ], 'Something small and grey is peeping out from behind her second helmet.', [
    ['ask', '☁️ Ask it: "And then what?"', ['Don\'t. Please. It has never once got as far as "then".', 'It says... "Then you look back." That\'s all. "Then you look back." Well! That was hardly worth eleven years!']],
    ['biscuit', '🍪 Give it a biscuit', ['It is not a PET. It is a very serious... it likes it. What if it wants another one?', 'Listen to me. I\'m doing it now.']],
    ['well', '🌤️ "What if it goes well?"', ['There is no leaflet for that.', 'There is no... what would one even WEAR?']],
  ]),
], [
  'So I asked mine. "What if the ceiling falls down?" And then what? "Then there\'s a hole." And then what? "Then you can see the sky." And it went "oh", and popped.',
  'I\'m keeping one. He only ever asks about soup.',
], { money: 330, xp: 360, happy: 5, stats: { smarts: 1 } });

M('k6', 'k8', 16, 'Advanced Falling', 'kai', 'park', { m: ['k6'], lvl: 9 }, [
  'Dude. Mum\'s TEACHING. It\'s called Advanced Falling. Nineteen people signed up. Four of them fell over at the desk.',
  'The rule is, you\'re not allowed to stop anybody. You have to LET them. And then you come over, and you\'re just, like, there.',
  'She\'s written it on her hand. "LET THEM." She pressed so hard that she needed a plaster.',
], [
  A('falls', 'Let them fall. Then help them up 🩹 (E, {n} left)', { at: 'park', n: 6 }),
  T('careful', 'here', 'Marks out of ten 🦺', [
    'Eleven falls, four bounces, and one gentleman who went into a hedge and asked if he could go again.',
    'I said "careful" twice. The first time was a habit. The second time there was a cyclist, and I was RIGHT. You may write that down. Sometimes one is right.',
    '?care_end=push|I went down the big ramp myself, at four o\'clock. I said a word. Kai has asked me not to say it in front of the wheels.',
    '?care_end=aid|I have used two hundred plasters. I\'ve never been so happy to run out of something.',
    '?care_end=tuesday|And on Tuesday we do cones. You can\'t have knees every day.',
    'It\'s like salt, isn\'t it, careful? A little bit is lovely. I had been serving people the whole packet.',
  ]),
], [
  'She waited till I\'d landed. Then she came over, and she didn\'t say anything. She just held out a dinosaur.',
  'I took the stegosaurus. Best trick I ever did, dude, and I was lying down.',
], { money: 600, xp: 700, happy: 12, stats: { fit: 1 } });

// ------------------------------------------------------------------------------------------ 17 · Greener & Greener
M('g3', 'g7', 17, 'House, Front Only', 'benny', 'fastfood', { m: ['g3'], lvl: 7 }, [
  'There\'s a new family opposite. Perfect. They\'ve been laughing at a salad since nine o\'clock this morning.',
  'Nobody laughs at a salad for four hours! I tried it! I got to eleven minutes, and then I was sad, and then I ate it!',
  'Walk round the back for me, would you? I\'ve only ever seen the front.',
], [
  A('fronts', 'Go round the back of the perfect houses, and give them a push 🏠 (F, {n} left)', { n: 4 }),
  Q('family', 'gwen', 'here', 'Gwen Greener comes running after a wall', [
    'That was a FAMILY! I\'d rented them until six!',
    'Do you know what it costs, four people smiling? The teeth alone!',
    'Everybody does the front, darling. I do the front. You don\'t show people the BACK. The back is where the washing-up lives.',
  ], 'Behind her, the perfect father is asleep on the grass, in his pyjamas. There is a spoon in his hair.', [
    ['mine', '🧦 "My back is a mess, too."', ['Is it? Is it really? ...How bad? Are there socks?', 'Don\'t tell me. Tell me. Tell me about the socks.']],
    ['spoon', '🥄 "Somebody should take that spoon out."', ['The spoon comes out at six. It\'s in the contract.', '...Oh, all right. There. Look, he\'s smiling. I\'m not even paying for that one.']],
    ['yours', '🏠 "What\'s behind YOUR front?"', ['Mine? It\'s... I\'m having it done.', 'It\'s a chair and a plant. There\'s only the one chair. Can we talk about your socks?']],
  ]),
], [
  'They came over! In their pyjamas! They\'ve eaten everything I own! The little girl says that mine is the best flat, because it has crumbs!',
  'I\'m putting that on a sign.',
], { money: 420, xp: 460, happy: 6, stats: { style: 1 } });

M('g6', 'g8', 17, 'First Prize for Everybody', 'glenn', 'flowers', { m: ['g6'], lvl: 9 }, [
  'We\'re holding a competition, Gwen and I. It\'s for plants, and there are no numbers in it. I\'ve taken out all the numbers.',
  'A lady asked me how she would know if she\'d won. I said, "Is it yours?" She said yes. I said, "There you are, then."',
  'But nobody has watered anything. They\'ve all been looking at each other\'s. Would you? The can\'s full.',
], [
  A('plants', 'Water the plants, one at a time, and stay until they\'ve grown 🪴 (E, {n} left)', { n: 5 }),
  T('gwen', 'here', 'The prize-giving 🏆', [
    'First prize goes to the tall one. First prize goes to the one with the face. And first prize goes to whatever THAT is.',
    'Glenn: That\'s my shoe, Gwen. I put it down for a moment.',
    'First prize goes to the shoe!',
    '?green_end=pot|Mine has stopped leaning, now that it can see us. These days I lean on IT.',
    '?green_end=door|Somebody came in through my open door yesterday and did the washing-up. I don\'t know who. I\'ve left it open again.',
    '?green_end=goat|The goat is not allowed to be a judge any more. The goat ate third place.',
    'I still look across the street, you know. In the mornings. Just for a second. And then I go and see what mine\'s doing.',
  ]),
], [
  'I gave them all five stars. And then I gave them six. Nobody can stop me. It\'s my pencil.',
  'You asked me nothing, so I\'ll tell you: six feels exactly the same as five. It feels like Tuesday. I like Tuesday.',
], { money: 600, xp: 700, happy: 12, stats: { charm: 1 } });

// ------------------------------------------------------------------------------------------ 18 · Buzz
M('b3', 'b7', 18, 'Somebody Near You', 'max', 'lounge', { m: ['b3'], lvl: 7 }, [
  'Buzz has matched everybody up. It\'s an algorithm. It says I\'d get on really well with a man called Max.',
  'There are six people out there who\'ve been messaging their best friend all day. They\'re all in the same street, cuz. They keep asking each other what the street is like.',
  'One of them typed "I wish you were here", and bumped into the other one, and said "sorry". I can\'t watch it. Go and introduce them.',
], [
  A('pairs', 'Take one by the sleeve and bring them to the other one 📱 (E, {n} pairs left)', { n: 3 }),
  Q('match', 'buddy', 'here', 'Buddy Buzz has seen it', [
    'You put them TOGETHER? In the same PLACE? But then they\'ll stop writing!',
    'I had it all worked out! Ninety-nine per cent! They both like cheese!',
    'Look at them. Four minutes, and they haven\'t sent ONE thing. What are they even... oh. They\'re laughing.',
  ], 'He looks at his five phones, one after the other, the way people look into a fridge.', [
    ['match', '💜 "Who did it match you with?"', ['Me? It\'s not for me! I\'m the one who RUNS it!', 'It said "no results nearby". It\'s a bug. It\'s probably a bug.']],
    ['cheese', '🧀 "Do you like cheese, Buddy?"', ['I LOVE ch... wait. Are you asking me, or are you collecting it?', '...Nobody\'s ever asked me that and then not written it down.']],
    ['walk', '🚶 "Walk to the corner with me."', ['What\'s at the corner? Nothing? We just GO there?', 'That was forty-one steps. I didn\'t look it up. I counted them. With you. Hey.']],
  ]),
], [
  'Two of them have gone for a coffee. They left their phones on a wall. The phones are still chatting.',
  'I gave that Max a ring, by the way. The one it matched me with. He\'s okay, actually.',
], { money: 420, xp: 460, stats: { charm: 1 } });

M('b6', 'b8', 18, 'Pass It On', 'buddy', 'metro', { m: ['b6'], lvl: 9 }, [
  'Hey. I said it ONCE! And I meant it! Did you hear?',
  'I do notifications by hand now! One at a time! I walk up to a person, and I tell them! With my FACE!',
  'Rosa gave me a big one. "Soup is ready at six." It has to get to the whole street, and I\'ve only got two legs. Would you start it off?',
], [
  A('whisper', 'Pass Rosa\'s message down the street 👂 (E, {n} people left)', { n: 5 }),
  Q('moose', 'rosa', 'bakery', 'See who has come for soup 🍲', [
    'I said soup. I said SIX. Why is the whole street here at five, with a blanket and a ladder?',
    'They tell me that they have come for the moose. They are very worried about the moose.',
    'Buddy: I told the first one right! I did! With my face!',
    'They didn\'t know what was wrong, and they came anyway. Look at them. They brought carrots. ...Carrots go in soup.',
  ], 'A man at the back is holding the largest bandage you have ever seen.', [
    ['moose', '🫎 "The moose is feeling better."', ['They CLAPPED. For a moose. Good. Now sit down, all of you, before he gets worse.']],
    ['soup', '🍲 "There\'s soup."', ['That is what it said in the FIRST place! ...Sit. Blow on it.']],
    ['ladder', '🪜 "What\'s the ladder for?"', ['"You never know, with a moose," he says. Give that man the big bowl.']],
  ]),
], [
  'They all got it wrong, and they all came! If I\'d SENT it, they\'d all have got it right, and nobody would have come!',
  'I\'ve got to think about that. I\'m going to go and sit on a step and think about it. With my brother. Hey!',
], { money: 600, xp: 700, happy: 14, stats: { charm: 1 } });

// ------------------------------------------------------------------------------------------ 14 · The Volume, Down
M('z-photos', 'z-noises', 14, 'What Was That?', 'priya', 'bank', { m: ['z-photos'] }, [
  'I made you a sheet. You knew that I would. Two columns: "it was there" and "it wasn\'t there". Don\'t laugh. I use the same one for invoices.',
  'You don\'t have to guess which is which. You walk over and you look. That\'s the entire method. People pay me for that.',
  'Take it for a walk. Whenever something goes bump, go up to it and write down what it was. I\'ve sharpened the pencil.',
], [
  A('noises', 'Walk up to every strange noise, and see what it is 🔦 ({n} left)', { n: 5 }),
  T('priya', 'bank', 'Fill in the sheet with Priya 📋', [
    'One cat, in a crisp bag. One man with a leaf blower. One child with a trumpet. Who gives a child a trumpet?',
    'Five bumps. Five in the left column. And on the right...',
    'Nothing, tonight. There will be some, on other nights. I left plenty of room. I\'m not worried about the column, {name}. I only like to know which one I\'m in.',
    'And what did you do in between, when you didn\'t know yet? You walked over. I\'m writing that in the middle. In capitals.',
  ]),
], [
  'I\'ve laminated it. It wipes clean. You can have it wrong on Monday and right on Tuesday, and nobody needs to order a new one.',
], { xp: 320, happy: 6, rel: { priya: 10 } });

M('z-noises', 'z-small', 14, 'Small Boss Fights', 'max', 'home', { m: ['z-noises'] }, [
  'How many of those things have you fought? Nine hundred? And there\'s a mug in your sink that\'s been there since March.',
  'I\'m not judging. I\'ve got a pizza box that had a birthday.',
  'But look at it, cuz. It\'s looking at YOU. That one, I can see. I think we can take it.',
], [
  A('chores', 'Beat the bosses at home 🧺 (E, {n} left)', { at: 'home', n: 3 }),
  T('max', 'home', 'Catch your breath 🧦', [
    'The Laundry is down. The Mug is down. And the Envelope...',
    'It was the dentist. Saying happy birthday. In March.',
    'You walked round that thing for five weeks! You put a plant on it!',
    'And one day it won\'t be the dentist. I know. So then you ring me, and I put the phone on the table, and we open it with four hands.',
  ]),
], [
  'Three small things. The sky didn\'t applaud. I did, though. I was quite loud, for a man with a sandwich.',
], { xp: 340, happy: 10, rel: { max: 10 } });

M('z-thursday', 'z-tea', 14, 'Everybody Brought Theirs', 'okafor', 'library', { m: ['z-thursday'] }, [
  'It is Thursday again. They come round. I find that reassuring, and slightly suspicious.',
  'You\'ll sit in the circle. Nobody will ask you to fix anything, and you will want to very badly. I sat on my hands for the first month.',
  'They have each brought theirs along. You may well be able to see them. Do say hello. It\'s only polite.',
], [
  A('circle', 'Sit in the circle, and just listen. Nod when they look at you 🪑 (E, {n} left)', { at: 'library', n: 5 }),
  Q('circle', 'okafor', 'here', 'It is your turn', [
    'And you? You needn\'t. In here, sitting on the chair counts as talking.',
    'Narrator: Everybody looks at you. Nobody is holding a pen.',
  ], 'The tea is terrible. Somebody made it for you.', [
    ['all', '🗣️ Tell them about the noise, and the pan', ['Narrator: It takes four minutes. It has taken two years. A man by the window says "Oh, mine does that," and passes the biscuits.', 'Thank you. Now, who ate the last ginger one? THAT is something I do intend to fix.']],
    ['bit', '🤏 Tell them a small bit', ['Narrator: You say: "Some nights are loud." They nod. It turns out that that was the whole sentence.', 'Everybody here began with a small bit. I began with the weather. I talked about the weather for a month.']],
    ['tea', '🍵 "The tea is terrible."', ['It is. We tried to improve it once. There was very nearly a vote.', 'Narrator: Everybody laughs, and you do, too. Nobody turns round to see where it came from.']],
  ]),
], [
  'You listened to five people, and you didn\'t rescue a single one of them. That is the hardest thing I teach. And I also teach statistics.',
], { xp: 380, happy: 10, rel: { okafor: 12 } });

M('z-tea', 'z-knob', 14, 'Down Is Not Off', 'busker', 'park', { m: ['z-tea'] }, [
  'There\'s a knob in the park. Big as a merry-go-round. It goes from nought to eleven, and nobody knows who put it there.',
  'It\'s on eleven. It\'s been on eleven since you moved here, now that I think about it.',
  'I gave it a push. It\'s heavy. It wants three or four people. Max is there, and Rosa has taken off her good shoes.',
], [
  A('dial', 'Take a handle and walk the big knob down. Down. Not off 🎚️', { at: 'park', n: 4 }),
  Q('level', 'busker', 'here', 'Read the number 🎚️', [
    'Four. Four\'s good. I can hear you, and I can hear the pigeons, and I can hear myself think. I\'m thinking about a sandwich.',
    'You went right down to nought back there, did you notice? I was playing the best bit of the solo, and it wasn\'t there. It was horrible. It was so TIDY.',
    'It\'ll creep up again, mind. It\'s an old knob. Then you come back, and you lean on it. And you bring somebody.',
  ], 'Somebody has scratched a small line into the paint, next to the four. It looks old. You are not the first.', [
    ['line', '✏️ Scratch your own line next to it', ['Narrator: You make a small one. There are a lot of lines, once you look. They are fours, mostly. There is one five and a half.', 'The five and a half is me.']],
    ['seven', '🎺 "Can I have a seven on Saturdays?"', ['That\'s what Saturday\'s FOR!']],
    ['ten', '🌩️ "And when it\'s a ten?"', ['Then it\'s a ten. You tell somebody "it\'s a ten". And you have a lie-down. I\'ve never seen a ten that was still a ten on Sunday.']],
  ]),
], [
  'I played the Tuesday solo at a four. You could hear the gaps. I never knew it had gaps! They\'re the best bit!',
], { xp: 420, happy: 10 });

M('z-knob', 'z-words', 14, 'Two Words', 'rosa', 'bakery', { m: ['z-knob'] }, [
  'Today will be a loud one. I can smell it, like before the rain. You can, too. You are holding the pan.',
  'For two years I told everybody "I\'m fine". You know who came? Nobody. Why would they come? I was fine.',
  'So today we do it the other way. When it gets loud, you don\'t swing. You say two words. "Bad day." And then you stand there and let people be nice to you. It\'s terrible. You get used to it.',
], [
  A('badday', 'When it gets loud, don\'t fight. Say "bad day" 📞 (E, {n} people still to call)', { n: 4 }),
  T('rosa', 'bakery', 'Everybody came 🍵', [
    'Four people, and not one of them asked you why. Did you notice? They asked you WHERE.',
    'Max brought a song. It is a terrible song. Priya brought a glass of water, with a timetable.',
    'And it didn\'t go away, eh? No. But you couldn\'t see it so well, with all those heads in front.',
  ]),
], [
  'Next month it will be somebody else\'s bad day, and it will be you who comes running, with your shoes on the wrong feet. That is how it works. Take bread.',
], { xp: 460, happy: 12, rel: { rosa: 10 }, items: { cannoli: 1 } });

M('z-words', 'z-name', 14, 'Something Under the Bench', 'ollie', 'park', { m: ['z-words'] }, [
  'There\'s something under the bench. Rex found it. I can\'t see anything. But Rex can, and he isn\'t barking. He\'s sort of... wagging.',
  'He was the same, when he first came to us. He lived in a boot for a week. A growling boot.',
  'I don\'t know what it is. But I know what you do with a scared one. You sit down, you look somewhere else, and you have a biscuit. In that order.',
], [
  A('tame', 'Put down a biscuit, step back, and wait 🍪 (E, {n} left)', { at: 'park', n: 4 }),
  Q('figname', 'ollie', 'here', 'It needs a name 🏷️', [
    'Is it out? Is it sitting? Rex says that it\'s sitting.',
    'How big is it? ...Oh. That\'s not so big. From the way you\'ve been running, I thought it was a bus.',
    'They\'re always a bus from behind. Give it a name! It\'s ever so hard to be frightened of something that\'s called something.',
  ], 'It is about as big as a cat. It is holding the biscuit in both hands. It is waiting to see what you do.', [
    ['gerald', '🎩 "Gerald"', ['Gerald! Oh, that\'s good. You can\'t run away from a Gerald. You\'d feel so rude.']],
    ['soup', '🍲 "Soup"', ['Soup! Rex had a friend called Soup. Soup was a tortoise. He did very well for himself.']],
    ['kevin', '🐦 "Kevin"', ['There\'s a pigeon called Kevin already. He owns part of a company. ...I think they\'d get on, though.']],
  ]),
], [
  'It came with you as far as the gate, Rex says. And then it sat down.',
  'You don\'t have to take it home. You can just know where it is.',
], { xp: 480, happy: 14, rel: { ollie: 10 } });

M('z-pan', 'z-next', 14, 'A New One on the Steps', 'max', 'home', { m: ['z-pan'] }, [
  'There\'s somebody on the steps. Third floor, moved in yesterday. They\'ve got a frying pan.',
  'They\'re hitting the air with it. Really well, actually. Lovely follow-through.',
  'I didn\'t know what to say. And then I thought: hang on. I know somebody who\'d know.',
], [
  A('newone', 'Stay near them. Don\'t take the pan, and don\'t swing at anything 🍳 ({n} s)', { at: 'home', n: 16 }),
  Q('newone', 'robin', 'here', 'They have put the pan down, for a moment', [
    'Did you see it? You didn\'t see it. Nobody sees it. It\'s fine. I\'ve got it under control. I\'ve only hit two bins.',
    'It was THIS big, and it was right behind you. Somebody has to stand in front of people. So I stand in front of people.',
    'You\'re the first one who didn\'t walk faster.',
  ], 'There is nothing there. You know how to look, so you look. And then you look at Robin.', [
    ['scared', '🧡 "Were you scared?"', ['...Nobody\'s asked me that. They ask if I\'m okay, and they look at the pan.', 'Yeah. Yes. The whole time. Since about March.']],
    ['eaten', '🍳 "Have you eaten?"', ['I\'ve been USING the pan.', '...No. I haven\'t. Is that a thing here? Do people just come up and ask you that?']],
    ['sit', '🪑 Sit down on the step, and leave room', ['What are you looking at? The bins? What are the bins doing?', '...Nothing. Oh. That\'s quite nice, isn\'t it? When they\'re doing nothing.']],
  ]),
  { do: 'escort', who: 'robin', to: 'bakery', text: 'Walk Robin over to Nonna Rosa\'s 🥖' },
], [
  'Rosa took one look and put three eggs in. In THAT pan. Robin cried a bit. Rosa said it was the onions. There weren\'t any onions.',
  'They wanted to know what Thursdays are. I said, I\'ve got a book that I\'m not reading, if they\'d like somebody to wait outside.',
], { xp: 700, happy: 25, rel: { max: 10, rosa: 10 } });

for (const [after, m] of NEW) { const i = D.MISSIONS.findIndex(q => q.id === after); D.MISSIONS.splice(i < 0 ? D.MISSIONS.length : i + 1, 0, m); }
const need = (id, m) => { const q = D.MISSIONS.find(x => x.id === id); if (q) q.req = Object.assign({}, q.req, { m: [m] }); };
need('z-thursday', 'z-small'); need('z-pan', 'z-name');
D.LIFE.STAGES[5].spine = ['z-photos', 'z-noises', 'z-small', 'z-thursday', 'z-tea', 'z-knob', 'z-words', 'z-name', 'z-pan'];

// ------------------------------------------------------------------------------------------ what is said while you do it (cft-encore.js)
Object.assign(D.ENCORE, {
  giggles: { hold: ['Mmmpf.', 'Hff. Hff.', 'Don\'t look at me.', 'I\'m thinking about taxes.', 'Mm-hm-hm-hm.'], shush: ['Shhh.', 'Indoor face, please.', 'That was a nine.', 'Swallow it. Good.', 'Think of a grey sock.'],
    me: ['🤪 Pull a face', '🐧 Walk like a penguin', '🥸 "Would you like to see my moustache?"', '🍌 "Is this your banana?"', '🐔 Do the chicken', '🫣 Do an impression of the Shusher'], go: ['HAHAHA! His FACE!', 'BAHAHA! Again! Do it AGAIN!', 'HEE HEE HEE! I can\'t! I can\'t!', 'HOHOHO! Oh, my tummy!', 'PFFFHAHA! The SOCK! He said SOCK!', 'AHAHA! I don\'t even know WHY!'], lid: ['Lid.', 'Clonk. Thank you.', 'That\'s that one done.'], last: ['Hff.', 'Hff. Hff. I am not. I am NOT.', 'HAHAHAHA! The CHICKEN! It was his own IDEA!'] },
  band: { loud: ['BRAAAP!', 'OOM! PAH! PAH!', 'RATATATAT!', 'TING! TING! TING!', 'I\'M WAITING FOR THE BANK!'], quiet: ['zzz', '...pfff.', 'Is it my turn?', 'I had a big lunch.', 'I\'ll come in later.'], less: ['Oh! Sorry! Was that me?', 'A bit less. Got it.', 'I got carried away. It was a good bit.'], more: ['I\'m up! I\'m up!', 'Oh! We\'re still going!', 'Right! From where?'],
    fine: ['Lovely. A bit of everything.', 'I can hear all five. I can hear all FIVE.', 'Down goes the arm. And UP goes the arm!', 'Is that a tuba? I had forgotten tubas.', 'Medium! Medium! Medium!'], off: ['Oh dear. That one has gone right out of the window.', 'Somebody has left the room, and he is still sitting there.'] },
  takes: { list: [['jump', 'ACTION! You see the bread! JUMP for joy!'], ['toot', 'Now say something honest! From deep inside! (B)'], ['dodge', 'Danger! Dive out of the way! Of what? Who cares!'], ['photo', 'You\'re so moved that you take a picture of it! (P)'], ['away', 'And walk away from me! Eight metres! Don\'t look back!'], ['nothing', 'And now just be yourself. Do whatever you do.']],
    cut: ['CUT! That was somebody else!', 'CUT! Too much bread!', 'CUT! Who told you to do that? It wasn\'t me!', 'CUT! We\'ve seen that one!'], good: ['YES! My goosebumps have goosebumps!', 'YES! Print it! Print it on a towel!', 'YES! That\'s SO me!', 'YES! I nearly felt something!', 'YES! The bread is crying!'], slate: ['Take two.', 'Take five.', 'Take six, again.', 'Take nine.', 'Take eleven, I think.'] },
  queue: { star: ['And THAT\'S when I decided to...', 'You know what this queue needs? ME!', 'Everybody! Look over HERE!', 'I could do a flip while we wait!', 'Is there a queue for the queue?', 'What\'s my LINE?'], calm: ['...Right. Standing.', 'Okay. Feet. On the floor.', 'Is this it? Are we doing it?', 'Hm. His hat is nice, isn\'t it?', '...I can hear somebody chewing.', 'I moved up! Did you SEE that?'], flip: 'TA-DAAA!', huff: ['Excuse me, there\'s a queue.', 'We\'ve all got somewhere to be. I\'m a dentist.', 'He\'s lost his place now. So have I.'],
    folk: ['I only want to ask something.', 'Is this the queue?', 'I\'ve brought a sandwich.', 'My cat has one eye. The other one is resting.', 'Hm hm hm hmmm.', 'After you. No, after you.'], lost: '📮 You stepped out of the queue. Somebody with a very big parcel is in your place now.' },
  puff: { hold: ['Mmmmmmm!', 'Mm mm mmmm?', '...', 'Mmm-MMM!'], teach: ['And hold it. And hoooold it.', 'And a little bit more in!', 'We don\'t say the other word here.', 'Lovely! Very round!'], out: ['AAAAAAH! Oh, that\'s better!', 'PFFFFT! Hello, ground!', 'HHHAAAAH! What day is it?', 'I could see my HOUSE!', 'Phew! I had something to say, at half past two!'] },
  gifts: { run: ['Too late!', 'You had your chance!', 'We\'re going OUT!', 'I\'m a SURPRISE!', 'Not until you\'re ready!'], open: [[35, 'a jumper, one size too big. "You\'ll grow into it," says the card.'], [38, 'a party where nobody famous came, and everybody else did.'], [41, 'a slightly bad knee. It can tell you when it is going to rain.'], [47, 'a niece! With opinions!'], [52, 'a chair that has finally got comfortable.'], [60, 'a cake with so many candles on it that somebody opened a window.']] },
  whatif: { me: ['And then what?', 'Okay. And then what?', 'Mm-hm. And then?'], oh: ['...oh.', 'Oh. Is that all?', '...I hadn\'t got that far.', 'Huh. Lunch.'], big: 'WHAT IF IT NEVER STOPS GETTING BIGGER?',
    chain: [['What if you trip over, in front of EVERYBODY?', 'Then they\'d all look at you!', 'Then... then somebody would ask if you\'re all right.', 'Then you\'d both be late for lunch.'], ['What if you said something stupid in 2014?', 'Then they still remember it!', 'Then... no, they\'re busy remembering what THEY said.', 'Then nobody is thinking about it. Except me.'],
      ['What if it rains on the picnic?', 'Then everything gets wet!', 'Then you all sit under one table.', 'Then... actually, that sounds nice.'], ['What if you can\'t do it?', 'Then you\'ll have to ask somebody!', 'Then they\'ll come round and help you.', 'Then there\'d be two of you. And biscuits.']] },
  falls: { roll: ['Look! No hands!', 'I think I\'ve got i...', 'Is it always this fast?', 'Whoa. Whoa. Whoa.', 'WHEEEEE!'], down: ['OOF!', 'BONK!', 'WALLOP!', 'FLUMP!'], sat: ['I\'m okay! I think I\'m okay!', 'I would like that to have been a cat.', 'Ow. Ha! Ow.', 'Did it look good, at least?'], up: ['AGAIN!', 'I want the T-rex plaster!', 'That was the best bit!', 'I\'ve got a knee! It works!'], warden: ['Let them. Let them. Let them.', 'I am holding my own hand.', 'That one is... no. Let them.', 'NOW! Now you may go!', 'I saw nothing. I saw all of it.'], early: 'Let them! That\'s the rule!' },
  fronts: { smile: ['Ha ha ha! Salad!', 'We love it here! We love it here!', 'Everything is folded!', 'Ha. Ha. Ha.', 'Our dog does the taxes!'], wrong: ['Other side! This is the side for LOOKING!', 'Please do not touch the hedge. It\'s a photograph of a hedge.'], down: ['Oh, thank goodness. My face hurts.', 'Can I stop now? Is it six?', 'Don\'t look! ...No, look. That\'s the washing-up. It\'s from Easter.', 'Hello! We\'re actually quite tired!', 'I don\'t even LIKE salad!'], gap: ['RIGHT THROUGH THE WINDOW!', 'NOT A SCRATCH!'] },
  plants: { them: ['Mine isn\'t doing anything. Theirs is doing something.', 'Is hers taller? Don\'t tell me.', 'I think he\'s got better soil.', 'I should have got a cactus.', 'It\'s only a shoe.'], up: ['Look at it GO!', 'It\'s leaning! It\'s leaning so WELL!', 'It winked at me!', 'It\'s got a moustache! Like my uncle!', 'It\'s a shoe! And it\'s MINE!'], stay: 'Stay with this one! It\'s shy when you look at the others.' },
  pairs: { type: ['"lol"', '"where r u"', '"wish u were here"', '"what is it like there"', '"there is somebody pulling my sleeve"', '"brb"'], lead: ['"somebody is taking me somewhere"', '"we are walking"', '"i can see a tree. can you see a tree"', '"i ALSO see a tree"'], wrong: 'Sorry, do you like {e}? No? Sorry. Lovely sleeve, though.', meet: ['It\'s YOU! You\'ve got LEGS!', 'You\'re much taller than your picture!', 'I was writing to you! You were HERE!'], sign: ['🧀', '🎣', '🧦'] },
  whisper: { chain: [['Soup at Rosa\'s! It\'s ready at six!', 'A loop at Rosa\'s? And it\'s steady, with bricks?'], ['A loop at Rosa\'s. It\'s steady. With bricks.', 'A GOOSE at Rosa\'s? It\'s heavy, and it kicks?'], ['A goose at Rosa\'s. It\'s heavy, and it kicks.', 'A MOOSE at Rosa\'s? It\'s sweaty, and it\'s SICK?'], ['A moose at Rosa\'s, and it\'s sick!', 'The poor MOOSE! Does it need a blanket? I\'ll get the blanket!'], ['The moose needs a blanket!', 'EVERYBODY! ROSA\'S MOOSE IS STUCK! BRING A LADDER! AND CARROTS!']], along: ['Is it a big moose?', 'I\'ve never met a moose!', 'Hold on, moose!', 'Who\'s got the carrots?'] },
  noises: { list: [['GRRRUNCH...', 'cat', 'A cat in a crisp bag.', 'Mrow? ...It was the last crisp.'], ['WROOOOOM...', 'blower', 'A man with a leaf blower. He is chasing one leaf.', 'Evening! It\'s this ONE! It keeps coming back!'], ['HOOOONK...', 'kid', 'A child with a trumpet.', 'I got it TODAY! Do you want to hear it AGAIN?'], ['FLAP. FLAP. FLAP.', 'pigeon', 'A pigeon. Large. It is wearing a bin bag, and it looks very good in it.', 'Coo.'], ['CLANK... CLANK...', 'dmitri', 'Dmitri, listening to a drainpipe.', 'Shh. There is a noise in this pipe. ...I love this noise.']], far: ['It\'s behind the corner.', 'It\'s very tall.', 'It has ears.', 'Keep walking.'] },
  chores: { list: [['laundry', 'folded', 'The Laundry', '🧺', ['🧦 Find the other sock', '👕 Fold a sleeve', '🩳 Fold whatever this is', '🧣 Roll it up'], ['You said TOMORROW! In MARCH!', 'I have been here longer than the CARPET!', 'You\'ll never find the other one!', 'No! Not the DRAWER!']], ['mug', 'mugclean', 'The Mug', '☕', ['🧽 Scrub', '🫧 More bubbles', '🧽 Scrub the bottom', '💦 Rinse'], ['There is a small CIVILISATION in here!', 'I am FURNITURE now!', 'That tickles! Stop it!', 'I can see my own HANDLE!']], ['envelope', 'letteropen', 'The Envelope', '✉️', ['👀 Look at it', '🤏 Pick it up', '😮‍💨 Breathe out', '✉️ Open it'], ['I could be ANYTHING! I could be the TAX!', 'You put a PLANT on me!', 'I\'ve got a WINDOW! That\'s never good!', 'Don\'t! You\'ll find out!']]],
    win: ['THE LAUNDRY IS DOWN!', 'THE MUG IS CLEAN!', 'IT WAS THE DENTIST!'], max: ['GET THE SLEEVES!', 'It\'s only wool! You can take it!', 'That\'s my cousin! That\'s my COUSIN!', 'Use the BIG sponge!'] },
  circle: { who: [['kim', 'Mine says that I STOPPED. I\'m only sitting down! And it goes: "Look at that. Stopped." ...I\'m still sitting. So is it, look.'], ['bouchard', 'Mine is an empty box, on a form. It follows me about. I\'ve started putting a flower in it.'], ['marcel', 'Mine doesn\'t say anything. It just sits in the good chair. So I got a second good chair.'], ['jay', 'Mine is a list. We got as far as "C" today. "C" is "call her back".'], ['chad', 'Mine is a very small me, in a very big tie. He keeps asking if anybody\'s noticed. ...Has anybody noticed?']],
    // whoever's story is over sits here, too
    guest: { fine: ['fine', 'Mine is a headache from a very long time ago. We are on speaking terms.'], star: ['star', 'Star: Mine claps. All the time. I thought that was good! But you can\'t tell when it MEANS it.'], club: ['evergreen', 'Mine\'s a clock, darling. It turns out that it\'s only a clock.'], care: ['careful', 'Mine says "one second". And I say, "Yes. And then there are all the other ones."'], green: ['gwen', 'Mine lives across the street. Hers is nicer. ...I\'m JOKING, Glenn.'], buzz: ['buddy', 'Mine goes "ping"! And there\'s nothing there! And I only checked ONCE!']},
    nod: ['Thanks.', 'That\'s it. That\'s all of it.', '...Phew.', 'Is there any more tea? No, don\'t get up.'], wait: 'They look at you. You don\'t have to say anything clever.' },
  dial: { push: ['And... HEAVE!', 'Mind the pigeon!', 'Is it moving? It\'s moving!', 'My good shoes are watching!'], zero: ['...', 'It\'s fine.', 'It is fine.'], up: ['Up a bit! Up a bit!', 'There! I can hear the bird!', 'Not so far! THERE!'], none: 'It is on nought. Nobody hums. Nobody drops anything. Max tells a joke, and it doesn\'t arrive.', back: 'Off is not the same as down. Walk it back up a bit!', good: 'Four. You can hear yourself, and everybody else.' },
  badday: { who: [['max', 'cGuitar', 'guitar', ['Bad one? Okay. I\'ve written you a song. It has one chord, and it\'s the wrong one.', 'La la LAAA!']], ['priya', 'dShow', 'clipboard', ['Here\'s a glass of water, and here\'s a timetable. The first line says "water".', 'Well done. That\'s line one.']], ['kai', 'cHips', null, ['Dude. I came on the bus. I don\'t DO buses.', 'I\'ll just stand here. I\'m really good at standing here.']], ['rosa', 'cHips', null, ['Five things that you can see. I start. A pigeon. ...A pigeon again. Same pigeon.', 'I closed the shop. The bread can think about what it has done.']]], me: ['Bad day.', 'Bad day.', 'Bad day.', 'Bad day.'], swing: 'It gets bigger when you swing. Say the two words instead (E).', noise: ['RUMBLE', 'BZZZ', 'GRRR', 'NOW NOW NOW'], calm: ['...oh.', 'hm.', '...shuffle.'] },
  tame: { hide: ['eep.', '...', '(two eyes)'], out: ['sniff?', 'crunch.', 'crunch crunch.', '...hello?'], fast: 'Too fast! It has gone back under. Step away from the bench, and stand still.', wait: 'Now step back, and look at something else.' },
  newone: { swing: ['Get BACK!', 'Not today!', 'Behind you! ...No. It moved.', 'HYAH!', 'I\'ve got this. I\'ve GOT this.'], slow: ['...Is it gone?', 'You\'re still here.', 'You\'re not running.', '...My arm hurts.'], scare: 'You swung at something, and Robin jumped. Hands down. Just be there.' },
});

// ------------------------------------------------------------------------------------------ more of what they say in the street
const more = (side, o) => { const s = D.STORY.SIDES[side]; for (const k in o) s[k] = (s[k] || []).concat(o[k]); };
more('fine', { moves: ['Fine, Inc. has replaced the swings near {street} with chairs. The chairs do not swing. That was in the brief.', 'Everybody near {street} has been given a laminated card that says "Ha". Please show it when something is funny.'], say: ['Nothing to report. Nothing to not report.', 'I had a feeling on Monday. It passed.'], npc: ['Could you walk in socks?', 'We have rounded you down.', 'That\'s a lot of eyebrow.'], hit: ['I have never been so nearly upset.', 'That will be processed.'] });
more('star', { moves: ['The Main Character is learning to cry near {street}. Umbrellas have been handed out.', 'A plaque went up near {street}. It says "You stood here". It means the other one.'], say: ['Is this the bit with the explosion?', 'You\'re blocking you.'], npc: ['Can we get some wind in here?', 'You\'re in the shot. You\'re not IN the shot.'], hit: ['Cut! ...Was that in the script?', 'I do my own falling!'] });
more('club', { moves: ['The Evergreen Club has stopped a birthday near {street} just before the cake.', 'A baby near {street} has been about to say its first word since lunch.'], say: ['I keep nearly finishing my sentence and then I', 'My soup is the perfect temperature. It won\'t let me eat it.'], npc: ['Nobody needs to know what day it is!', 'Smile! No, keep it. KEEP it.'], hit: ['Careful, this face is from 1998!', 'Ooh, was that a consequence?'] });
more('care', { moves: ['The Department has put a handrail along the handrail near {street}.', 'Soup near {street} must now be eaten with a fork, slowly, by an adult.'], say: ['I\'ve been told that my shoelaces are an attitude.', 'I haven\'t bent since Sunday.'], npc: ['Is that a wind? Do you have a permit for that wind?', 'You\'re standing under some sky.'], hit: ['I predicted that! On page nine!', 'Somebody hold my other helmet!'] });
more('green', { moves: ['Greener and Greener have hired a man near {street} to come home from holiday every hour.', 'A dog near {street} was swapped for a shinier dog. The first dog is delighted.'], say: ['Their bins look so rested.', 'I liked my haircut until I met yours.'], npc: ['We do a lovely view of somebody else\'s weekend!', 'You\'d look wonderful as the people at number nine!'], hit: ['I had a better one coming!', 'Theirs hurts less, I\'ve heard!'] });
more('buzz', { moves: ['Buzz has told everybody near {street} that somebody is typing. Nobody is typing.', 'A tree near {street} has eleven thousand followers. It has not posted since spring.'], say: ['I\'ve muted my kettle.', 'My shoes want to know how I\'d rate the walk.'], npc: ['You haven\'t blinked in public for a while! Everything okay?', 'Eleven people have looked at this pavement!'], hit: ['Seen! At 14:02!', 'I\'m telling EVERYBODY! Hey! Everybody!'] });
})();
