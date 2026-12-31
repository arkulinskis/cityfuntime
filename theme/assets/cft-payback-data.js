/* City Fun Time: what the city sends you when you overdo it, and what your sweetheart says about it (2026-12-30). Words and numbers;
   the machinery: cft-payback.js (Percy Premium, King Gnorbert, the gnome charge), cft-focus.js (time stops while you aim),
   cft-partner.js (your girlfriend / boyfriend / spouse). Loaded after cft-story-data.js; it only adds to window.CFT_DATA.
   Every line here is recorded (tools/vo_lines.mjs -> tools/voice_missions.py): change one and it needs a new recording.
   Rules: PG, warm, nobody is ever killed; no "Name: " at the start of a line; Sam's lines are said by a woman and by a man. */
(function () {
'use strict';
const D = window.CFT_DATA;
if (!D || D.PAYBACK) return;

// what people say next to a fire (cft-camp.js): one of them, now and then, each person once
D.FIRE_LINES = ['FIRE!!', 'Is that... fire?', 'Somebody do something!', 'Hot hot hot!', 'I had nothing to do with this!', 'Is it supposed to be that orange?', 'Quick! Who has a very big glass of water?',
    'I only came out for milk!', 'My eyebrows! Are my eyebrows still there?', 'Has anyone tried asking it to stop?', 'This is why I don\'t cook!', 'Stand back, everybody! ...Further than that!', 'It\'s all right! I have seen a film about this!', 'Marshmallows? No? Too soon?'];

D.PAYBACK = {
  gap: 45,   // seconds between one of them leaving and the next of cft-grudge.js
  // after: this many cars blown up / gnomes smashed (in all) and the next one calls them; warn: letters at so many before that
  agent: { n: 'Percy Premium', e: '💼', after: 12, warn: [6, 2], hits: 7, open: [3.2, 5.5], atk: 0.13, speed: 7.6, near: 5, far: 17, rest: 0.45,
    WARN: ['📄 A letter from Full Coverage Insurance: "We have noticed some cars."', '📄 A second letter: "Our Mr. Premium has packed his briefcase."'],
    // what he does before you get your chance, in this order: learn it
    SEQ: [['stamp', 'stamp', 'stamp'], ['tape', 'fine', 'sweep', 'stamp'], ['stamp', 'ring', 'tape', 'fine', 'sweep']],
    LINES: {
      hello: ['Percy Premium, Full Coverage Insurance. I am here about the cars. All of the cars.'],
      again: ['Ah, there you are. I waited outside. I am billing you for the waiting.', 'Good morning! Your claim has been reopened. So has my briefcase.', 'You went indoors. I do not cover indoors. I do cover doorsteps.'],
      catchup: ['You cannot outrun a policy!', 'Running is not in the terms and conditions!', 'I am paid by the kilometre!', 'Oh good, a jog. I get a discount on jogging.', 'Every exit is a side entrance to me!'],
      ride: ['This vehicle is no longer insured. Out you come!', 'Step away from the car. We both know what happens to cars near you.'],
      roof: ['Roof access voids your cover! Down!', 'Heights are extra!'],
      stamp: ['Denied!', 'Denied, in triplicate!', 'Stamped and dated!'],
      tape: ['Mind the red tape!', 'It is only a little paperwork!'],
      fine: ['Nobody move! I am reading the fine print!', 'Hold still. Paragraph nine is very small.'],
      sweep: ['Head office sends its regards!', 'Heads down, briefcase coming through!'],
      ring: ['Closing the file, with you in it!', 'Your options are getting smaller!'],
      covered: ['Not covered? I am extremely covered!', 'This umbrella has an umbrella policy!', 'You will have to find a loophole!', 'Tickles. I have a form for tickles.'],
      open: ['Oh no. A loophole!', 'My umbrella! That was a rental!', 'Who wrote this policy? Oh. I did!', 'Wait, wait, I dropped a page!'],
      phase: ['Right. I am calling my supervisor. ...It is me. I said get up.', 'You are now in the high risk group. It is just you in there.'],
      ouch: ['Ow! That is a pre-existing condition!', 'My good elbow!', 'I felt that in my deductible!'],
      won: ['Take a little rest. I will be on the pavement. Take your time, I am hourly.'],
      lost: ['All right! All right. I settle. You know what? Nobody ever hit back at the paperwork before. I feel wonderful.'],
      deal: ['I will call the car makers. From today they build them properly. Bumpers all the way round. Go on, try one. It will only bounce.'],
    } },
  king: { n: 'King Gnorbert the Unbroken', short: 'King Gnorbert', e: '👑', after: 12, warn: [6, 2], hits: 7, open: [3.6, 5.5], atk: 0.12, speed: 3.6, near: 6, far: 46, rest: 0.5, ring: 15, back: 90,
    WARN: ['🍄 The gnomes in the gardens have turned round. All of them. They are looking at your house.', '🍄 Somebody left a very small crown and a very small note on your step: "Soon."'],
    SEQ: [['dive', 'dust', 'dive', 'dust', 'dive'], ['march', 'dust', 'sweep', 'march'], ['hop', 'dust', 'hop', 'hop']],
    LINES: {
      hello: ['You! Tall one! I am King Gnorbert the Unbroken. You have been breaking my people!', 'They only stood there! That is their whole job!'],
      again: ['The mushrooms remember you, tall one!', 'Back so soon? My hat is not even straight yet!'],
      dive: ['Fairies! Get the hair!', 'Dive, my glittery darlings!', 'Again, with more sparkle!'],
      dust: ['Pixie dust! It gets everywhere!', 'You will be finding glitter until next summer!', 'Season the giant!'],
      march: ['Gnomes! Forward! Small steps!', 'Left, right, left, right! Both your lefts, Kevin!', 'Charge! Politely!'],
      sweep: ['Mind your head! I never have to!', 'Behold, the royal stick!'],
      hop: ['Royal hop!', 'I am small, but I am very dense!', 'Boing, by royal decree!'],
      covered: ['Come up here and say that!', 'You cannot reach me! For once, I am the tall one!', 'Ha! That tickled my beard!'],
      open: ['My throne! It was load-bearing!', 'Who tied my beard to my boots?', 'I am stuck. Do not look at me. I am stuck!'],
      phase: ['Let us see how you like it down here! Shrink!', 'Enough! Everybody bounce!'],
      ouch: ['Ow! My good hat!', 'I just had this beard ironed!', 'That is a royal shin!'],
      flee: ['Yes! Run! The garden wins!'],
      won: ['Lie down a while. The moss is very soft. I am a king, not a monster.'],
      lost: ['Stop! I yield! You fight well, for a ladder. Nobody ever noticed us before. You noticed us... a lot.'],
      deal: ['The gnomes are yours now. Whistle, and they will charge. They break. They know. They have been practising being glued.'],
    } },
  // trees felled. The fight goes through a year: summer, autumn, winter; beaten, he blossoms
  tree: { n: 'Barkimedes the Unfelled', short: 'Barkimedes', e: '🌳', after: 14, warn: [6, 2], hits: 7, open: [3.6, 5.5], atk: 0.13, speed: 3.2, near: 6.5, far: 46, rest: 0.5, back: 90, heal: 9, light: 2.6,
    WARN: ['🌳 The trees on your street are leaning towards each other. They are whispering.', '🌳 Something very big pulled its roots out of the park last night. The holes lead here.'],
    SEQ: [['slam', 'roots', 'slam', 'acorns'], ['roots', 'sun', 'sweep', 'slam', 'acorns'], ['squirrels', 'cage', 'roots', 'sun', 'sweep', 'slam']],
    LINES: {
      hello: ['I am Barkimedes the Unfelled. I have stood here three hundred years. You have been here five minutes, and look at this mess.', 'They gave you shade! They gave you conkers! And you gave them a kick!'],
      again: ['I have not gone anywhere. I am a tree.', 'Ah. The little lumberjack is back.'],
      slam: ['Mind the branch!', 'Timber! No, wait. That is my arm.', 'Knock on wood!'],
      roots: ['Look down!', 'I am very well connected!', 'Let us get to the root of the problem!'],
      acorns: ['Incoming acorns!', 'Every one of these is a grandchild!', 'It is raining nuts!'],
      sweep: ['Duck! I am branching out!', 'A light breeze!'],
      cage: ['Stay a while. Fifty years or so.', 'Roots, hold them gently! Not that gently!'],
      sun: ['Ah, sunshine. Lunch!', 'Out of my light, small one!', 'Mmm. That one is a vintage sunbeam!'],
      squirrels: ['Squirrels! To war!', 'Release the squirrels!'],
      covered: ['My bark is worse than your bite!', 'That tickled ring two hundred and four!', 'You will have to do better than that, twig!'],
      open: ['Oh, bother. My branches are stuck!', 'I think I have put down roots. In the wrong place!'],
      phase: ['Feel that? Autumn. I always get cross in autumn!', 'Winter! And I have not got a single leaf to wear!'],
      ouch: ['Ow! Right in the knothole!', 'My sap!', 'That will leave a ring!'],
      flee: ['Go on, then. I will be here. I am always here.'],
      won: ['Lie down in the shade. That is what it is for.'],
      lost: ['Enough! I bend. Look at that. I am blossoming. I have not blossomed since the trams came.'],
      deal: ['Here. A little green for you. Stand in the daylight and it will mend you, the way it mends us. And plant something, would you?'],
    } },
  // his reward, photosynthesis: outside between these hours you heal mul x as fast, delay seconds after the last blow
  sun: { from: 6, to: 20, mul: 3.5, delay: 2 },
  // the reward: G. n gnomes; each gives an ordinary figment `share` of its health (the big ones `big`), then falls apart
  swarm: { n: 14, r: 48, share: 0.4, big: 0.07, mega: 0.012, speed: 9, cd: 40, idle: 6,
    WORDS: ['CHAAARGE!', 'FOR THE GARDEN!', 'TINY FURY!', 'MIND THE HAT!', 'GNOME ALONE!', 'HEADBUTT!', 'FOR KEVIN!', 'GNO MERCY!'] },
};

// all creatures in the Dex photographed: time stands still while you aim
D.FOCUS = { n: 'Super visibility', e: '👁️', d: 'You have photographed every creature there is, and now nothing gets past you: take aim and time stops completely. Walk, look, line up as many shots as you like. Let go, and they all fly at once.', r: 90 };

// your sweetheart. always: said every time (after `wait` seconds, never over the announcer, a scene, a course or a joke: it waits its turn);
// the rest now and then: at least `gap` seconds apart, `chance` of the time.
D.SWEET = { wait: 2.5, gap: 260, chance: 0.6, keep: 40, EV: {
  mega: { always: 1, l: ['I saw that from the shop window! You were so small, and you did not even step back!', 'Something enormous fell over and everybody clapped. That was you, was it not? I knew it.', 'You did it! I am telling absolutely everyone. I have already told the flowers.'] },
  boss: { always: 1, l: ['The big wobbly one is gone? Oh, well done, you. Come here when you can. I owe you a hug.', 'I never doubted you. I held my breath a bit, but I never doubted you.'] },
  agent: { always: 1, l: ['You beat an insurance man? Nobody has ever done that! My mother is going to love this.', 'The whole street is bouncing off the cars. The children are so happy. You did that, you know.'] },
  king: { always: 1, l: ['A gnome just saluted me at the door. I saluted back. I am very proud of us.', 'You made peace with the gnomes! Can one of them stay by the roses? Just one?'] },
  block: { always: 1, l: ['Look at the colour! The whole block is back! I am standing in the street just looking at it.', 'You gave them their street back. I hope you know how much that means to people.', 'Every time you do that, somebody opens a window. I love that about you.'] },
  chapter: { always: 1, l: ['A whole chapter of your life, done. And you were kind all the way through it. I noticed.', 'You did it! Tonight we celebrate. I am thinking cake, and then more cake.', 'I am so proud of you. I just wanted to say it out loud.'] },
  grudge: { always: 1, l: ['Another one? You are running out of things that can be cross with you!', 'I heard it from the window. I cheered. The neighbours cheered. Even the pigeons cheered.', 'You make friends in the strangest way. But you do make friends.'] },
  tree: { always: 1, l: ['The old oak by the shop is in blossom. In this weather! That was you, was it not?', 'You look a little bit green. It suits you. Stay in the sun.'] },
  level: { always: 1, l: ['You are getting really good at this. Do not forget to eat something!', 'Look at you go. Remember your first day? You could not find the couch.', 'Every week you are a little braver. It is lovely to watch.'] },
  home: { always: 1, l: ['A new place! I am bringing a plant. You cannot stop me, it is already in my arms.', 'Is that ours to walk around in? Oh, I love the light in there!'] },
  film: { always: 1, l: ['I loved that film. I loved that you laughed before the joke.', 'Best evening in weeks. Same seats next time?'] },
  blackout: { always: 1, l: ['There you are. You are all right. Breathe. Everybody trips sometimes, and you always get up.', 'Hey. Bad day, that is all. There is soup, and there is me. Then you go again.', 'I heard. Are you okay? You do not have to win everything, you know. I like you anyway.'] },
  dex: { always: 1, l: ['You photographed every single one? You see things nobody else sees. I have always said so.', 'All of them! We are printing these. The fridge is not big enough.'] },
  turf: { always: 1, l: ['They are saying your name on the corner, and they are smiling when they say it.', 'A whole block that trusts you. That suits you.'] },
  store: { l: ['The shop is open again! I went in and bought something just to celebrate.', 'You helped another shop? You are my favourite kind of trouble.', 'People can buy bread again because of you. Think about that on the way home.'] },
  secret: { l: ['You found something hidden again, did you? You are so curious. Never stop that.', 'What did you find? No, do not tell me. Show me later!'] },
  friend: { l: ['You made a friend today. Of course you did. You are easy to like.', 'Bring them round for dinner some time. I would like to meet them.'] },
  biz: { always: 1, l: ['Your own business! I am going to be your first customer. And your loudest.', 'You built that. From a borrowed couch! I am bursting over here.'] },
  hero: { l: ['That was quick thinking. I felt safer just hearing about it.', 'You help people when nobody is looking. Well, I am looking.'] },
  hello: { l: ['Nothing to report. I just wanted to hear myself say your name.', 'Drink some water, my hero. Heroes get thirsty too.', 'Whatever you are doing out there, I am on your side.', 'I walked past our corner and thought of you. That is all. Carry on!'] },
} };
})();
