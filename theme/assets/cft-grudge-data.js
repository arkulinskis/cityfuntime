/* cft-grudge-data.js (2026-12-31): words and numbers for cft-grudge.js: eight bosses you call by smashing things, and what each one gives you
   for good. The user picked them from a list ("i like the bosses that come from destroying things and giving a bonus"). Only data: the pages
   outside the game load it too. Every line in LINES is recorded (tools/vo_lines.mjs -> tools/voice_missions.py): change one and it needs a
   new recording. Rules as in cft-payback-data.js: PG, warm, nobody is ever killed, no "Name: " at the start of a line, no dashes. */
(function () {
'use strict';
const D = window.CFT_DATA;
// after: this many smashed (in all) and the next one calls them; warn: a word at so many before that; hits: good hits to take a third of the
// health; open: seconds open, at least and at most; atk: share of your health a hit costs; SEQ: the order of attacks, per phase
const B = (o) => Object.assign({ hits: 6, open: [3.6, 5.5], atk: 0.12, speed: 4, near: 6, far: 46, rest: 0.5, back: 90 }, o);
D.GRUDGE = {
  extra: 2,                                        // Major Meter: a figment you dodged stays open this many seconds longer
  flush: { r: 14, cd: 120, big: 0.18 },            // the Loo Tenant (Y): small figments within r go down the drain; big ones lose this share
  chain: { n: 2, r: 9, share: 0.5, from: 20, to: 6 },   // Sir Watts-a-Lot: at night a hit jumps on to n more, at this share
  duck: { hit: 0.45 },                             // Quackzilla (U): what being ridden over costs a figment
  crew: { n: 3, every: 5, r: 16, pay: [1, 3] },    // Baron von Bin: raccoons, how often one goes stealing, coins it brings
  refill: { cd: 45, ammo: 60 },                    // Vendetta: the same machine again after cd seconds
  geyser: { up: 25, cd: 2.5 },                     // Captain Pressure: how hard a broken hydrant throws you
  guard: { r: 10, foe: 20, secs: 20, cd: 80, share: 0.22, every: 1.1, most: 2 },   // the Marble Mayor: statues that step down
  WORDS: { flush: ['FLUSHED!', 'DOWN THE DRAIN!', 'BYE BYE!'], crew: ['YOINK!', 'MINE!', 'FINDERS!', 'SHINY!'], guard: ['MARBLE FIST!', 'STONE COLD!', 'STATUE OF LIMITATIONS!', 'CHISELLED!'], refill: ['GLUG GLUG!', 'FULL TANK!', 'FIZZY!'], geyser: ['WHOOSH!', 'UP YOU GO!', 'GEYSER!'], duck: ['QUACK!', 'SQUASH!', 'MIND THE DUCK!'], chain: ['ZAP!', 'CRACKLE!'] },
  BOSS: {
    meter: B({ n: 'Major Meter', short: 'Major Meter', e: '🅿️', chip: '🪙', from: 'The kerb', after: 10, warn: [5, 2], atk: 0.13,
      tag: '💥 HIS TIME IS UP! HIT HIM!', intro: 'You broke one parking meter too many. Watch the clock on his chest: when it runs out he has to look for change. Then hit him.',
      won: ['⏱️ Extra time!', 'Every figment you dodge now stays wide open 2 seconds longer.'], TONK: ['PAID UP!', 'CLONK!', 'STILL VALID!'], HIT: ['EXPIRED!', 'CHA-CHING!', 'KAPOW!', 'KEEP THE CHANGE!'],
      WARN: ['🅿️ The parking meters on your street have started ticking. All together.', '🅿️ Somebody left a ticket on your front door. It says: "I am on my way. Do not move."'],
      SEQ: [['coins', 'clamp', 'tickets', 'clamp'], ['clamp', 'coins', 'time', 'tickets', 'clamp'], ['tickets', 'clamp', 'coins', 'time', 'clamp', 'coins']],
      HINT: { idle: 'Dodge until the clock on his chest runs out!', coins: 'Find the gap in the coins!', clamp: 'Step out before it snaps!', tickets: 'Stand between the tickets!', time: 'Orange: run out of it!' },
      LINES: {
        hello: ['Major Meter, street parking, first battalion. You have been standing on this planet for years, and you have not paid once.'],
        again: ['Back at the same spot. That will be extra.', 'I never left. I am bolted down.'],
        coins: ['Loose change! Advance!', 'Heads or tails! Mostly heads!', 'Here is your change!'],
        clamp: ['No parking there!', 'Clamp them!', 'You are blocking the pavement!'],
        tickets: ['Tickets, please! No, for you!', 'One for you, and one for you, and one for you!'],
        time: ['Time is up!', 'Your minute is over!'],
        covered: ['I am paid up until Thursday!', 'I still have time on the clock!', 'Coins only!'],
        open: ['Oh no. I have run out of time. Has anybody got a coin?', 'One moment. It must be in the other pocket.'],
        phase: ['Right! Evening rates!', 'That does it. Sundays and holidays too!'],
        ouch: ['Ow! My slot!', 'That was my good dial!'], flee: ['Run, then! The meter is running too!'], won: ['Have a rest. The first ten minutes are free.'],
        lost: ['All right. All right! Nobody has ever stayed long enough to talk to me before.'],
        deal: ['Here. I give you two seconds. They are the best thing I have. Use them well.'],
      } }),
    loo: B({ n: 'The Loo Tenant', short: 'The Loo Tenant', e: '🚽', chip: '🧻', from: 'The corner', after: 6, warn: [3, 1], speed: 4.4,
      tag: '💥 STUCK IN HIS OWN DOOR! HIT HIM!', intro: 'He was in there. He was reading. Dodge his plungers and paper, and when he leans out to shout at you, slam the door on him.',
      won: ['🚽 Royal flush!', 'Press Y: every two minutes, all the small figments near you go down the drain.'], TONK: ['OCCUPIED!', 'KNOCK KNOCK!', 'SOMEBODY IN HERE!'], HIT: ['SLAM!', 'PLUNGED!', 'KAPOW!', 'WASH YOUR HANDS!'],
      WARN: ['🚽 A voice from the next portable toilet: "I heard that. I am counting."', '🚽 There is a queue of portable toilets at the end of your street. They were not there yesterday.'],
      SEQ: [['plungers', 'paper', 'plungers'], ['paper', 'flood', 'plungers', 'jump'], ['jump', 'plungers', 'flood', 'paper', 'jump']],
      HINT: { idle: 'Wait until he leans out!', plungers: 'Red: stand between the plungers!', paper: 'Blue: jump over the paper roll!', flood: 'Jump the blue waves!', jump: 'Step away, then jump the wave!' },
      LINES: {
        hello: ['Excuse me! There was somebody in there! I was on chapter nine!'], again: ['I have moved to another cubicle. You found that one too.', 'Do you ever knock?'],
        plungers: ['Plungers! Present! Throw!', 'This one is for the one with the flowers on it!'], paper: ['Two ply! Extra strong!', 'Roll out!'], flood: ['Pulling the chain!', 'Mind your shoes!'], jump: ['Coming through! It is urgent!', 'Make way for the throne!'],
        lean: ['And another thing!', 'Now you listen to me!'], covered: ['Occupied!', 'Can you not read? It is red! Red means somebody is in!'],
        open: ['My nose! My door! In that order!', 'I am stuck. I am stuck in my own door!'], phase: ['Now I am not even finished with the chapter!', 'You made me lose my page!'],
        ouch: ['Ow! My bookmark!', 'Not the seat!'], flee: ['Good! Close the door behind you!'], won: ['Sit down for a bit. Not there. There.'],
        lost: ['Peace! Peace. You know, it is lonely in there. Nobody ever stays to chat.'], deal: ['Take the royal chain. One pull, and whatever bothers you is gone. Always wash your hands after.'],
      } }),
    watts: B({ n: 'Sir Watts-a-Lot', short: 'Sir Watts-a-Lot', e: '💡', chip: '⚡', from: 'The night', after: 12, warn: [6, 2], speed: 3.8, atk: 0.13,
      later: '💡 The last lamps on your street have gone out. Somebody made of lamp posts is waiting for the night.',
      tag: '💥 SHORT CIRCUIT! HIT HIM!', intro: 'A knight made of lamp posts. When his lightning comes, run to the golden ring behind the lamp: it hits the lamp, and he gets a short circuit.',
      won: ['⚡ Night shift!', 'From dusk to dawn your hits now jump on to two more figments.'], TONK: ['CLANG!', 'INSULATED!', 'BZZT!'], HIT: ['ZAP!', 'BLOWN FUSE!', 'KAPOW!', 'LIGHTS OUT!'],
      WARN: ['💡 The street lamps have started to blink. It spells something. It spells your name.', '💡 One of the lamp posts moved last night. The footprints are square.'],
      SEQ: [['cone', 'bolt', 'sparks', 'bolt'], ['sparks', 'bolt', 'cone', 'stomp', 'bolt'], ['bolt', 'cone', 'bolt', 'sparks', 'stomp', 'bolt']],
      HINT: { idle: 'Stay near a lamp!', bolt: 'Into the golden ring, behind the lamp!', cone: 'Red: out of the light!', sparks: 'Red: off the sparks!', stomp: 'Jump the wave!' },
      LINES: {
        hello: ['Halt! I am Sir Watts-a-Lot, knight of the long dark street. You put out twelve of my lights. I counted them. In the dark.'], again: ['Good evening again. You are glowing. That is my job.', 'The night is long, and so am I.'],
        cone: ['Let there be light! On you!', 'I see you!', 'Step into the light. Or rather, do not.'], bolt: ['Lightning! By appointment!', 'En garde! Two hundred and forty volts!', 'Have at you!'], sparks: ['A shower! Of the other kind!', 'Sparks shall fly!'], stomp: ['The ground is not grounded!', 'Tremble, pavement!'],
        covered: ['Fully insulated!', 'My armour has a rubber lining!'], open: ['A short circuit! Who put that lamp there? I did!', 'Everything is buzzing. Is everything buzzing?'],
        phase: ['Full beam!', 'High voltage! Stand back! No, stand there!'], ouch: ['My good bulb!', 'Ow! My visor!'], flee: ['Go home, then. I shall leave a light on.'], won: ['Rest. I shall keep watch until morning.'],
        lost: ['I yield. A brighter spark than I. The street is safe with you, even in the dark.'], deal: ['Take a little of my lightning. It works the night shift, like me.'],
      } }),
    duck: B({ n: 'Quackzilla', short: 'Quackzilla', e: '🦆', chip: '🪶', from: 'The pond', after: 5, warn: [3, 1], speed: 4.6, near: 8, atk: 0.13,
      tag: '💥 BONKED HER BEAK! HIT HER!', intro: 'The mother of all giant ducks has seen what you did. Dodge until she yawns, then jump on her beak.',
      won: ['🦆 Duck taxi!', 'Press U and ride a giant duck. It crosses water and squashes what is in its way.'], TONK: ['QUACK!', 'BOING!', 'JUST FEATHERS!'], HIT: ['QUACKED!', 'FEATHERS!', 'KAPOW!', 'DUCK SOUP!'],
      WARN: ['🦆 Something quacked in the distance. The windows shook.', '🦆 There is a footprint in the park. It is shaped like a duck. It is as big as a bus stop.'],
      SEQ: [['flop', 'bubbles', 'ducklings'], ['ducklings', 'flop', 'sweep', 'bubbles'], ['flop', 'flop', 'ducklings', 'bubbles', 'sweep', 'flop']],
      HINT: { idle: 'Wait for the yawn!', flop: 'Step away, then jump the wave!', bubbles: 'Red: do not get carried off!', ducklings: 'Out of their way!', sweep: 'Violet: roll under the wing (Shift + A or D + Space)!' },
      LINES: {
        hello: ['Quack! That is what I said to my children. Stand still, I said, and nobody will hurt you. And then you came along.'], again: ['Mother is not angry. Mother is disappointed. And angry.', 'You again! Wipe your feet!'],
        flop: ['Belly flop!', 'Mind out! Mother is landing!', 'Splash, darling!'], bubbles: ['Bath time!', 'Behind the ears, too!'], ducklings: ['Children! Go and play with the nice human!', 'In a line, darlings!'], sweep: ['Do not talk back to me!', 'Elbows off the pavement!'],
        yawn: ['Oh, excuse me. It has been a long day.', 'I have not slept since they hatched.'], covered: ['It runs right off me, dear!', 'Water off my back!'],
        open: ['My beak! Oh, my beak!', 'I am seeing little ducks. Wait, those are mine!'], phase: ['That is it. No dessert for you!', 'I am going to count to three! One! Two! Two and a half!'],
        ouch: ['Ow! My feathers!', 'I had them done this morning!'], flee: ['And take a scarf! It is cold out there!'], won: ['There, there. Lie down. Mother will hum something.'],
        lost: ['All right, all right. You fight like one of mine. Have you eaten?'], deal: ['My eldest wants to see the city. Hop on his back, he is very strong. And be home by eight.'],
      } }),
    bin: B({ n: 'Baron von Bin', short: 'Baron von Bin', e: '🦝', chip: '🍌', from: 'The alley', after: 25, warn: [10, 3], speed: 4.6,
      tag: '💥 FOUND HIM! HIT HIM!', intro: 'Every bin was his restaurant. Dodge his flying lids. When he hides, listen: kick the bin that giggles.',
      won: ['🦝 The raccoon crew!', 'Three raccoons follow you now and steal coins from figments for you.'], TONK: ['LID!', 'CLANG!', 'MISSED ME!'], HIT: ['RUBBISH!', 'TRASHED!', 'KAPOW!', 'RECYCLED!'],
      WARN: ['🦝 Little paw prints on your doorstep, and a review of your rubbish: two stars.', '🦝 A small card came through the door: "You closed my favourite restaurant. We must talk. The Baron."'],
      SEQ: [['lids', 'rubbish', 'lids'], ['raccoons', 'lids', 'sweep', 'rubbish'], ['lids', 'raccoons', 'rubbish', 'sweep', 'lids']],
      HINT: { idle: 'Dodge, then find him!', lids: 'Red: out, and mind it on its way back!', rubbish: 'Red: out from under the bags!', raccoons: 'Find the gap! They steal coins!', sweep: 'Violet: roll under his cape (Shift + A or D + Space)!' },
      LINES: {
        hello: ['Baron von Bin. Charmed. That bin you kicked over last week? I had a reservation there.'], again: ['The Baron always comes back for seconds.', 'You smell of clean laundry. How sad.'],
        lids: ['A lid for every occasion!', 'They come back, you know!', 'Your plate, dear guest!'], rubbish: ['Dinner is served!', 'Try the banana. It is from March!'], raccoons: ['My friends! Their pockets!', 'Release the staff!'], sweep: ['Mind the velvet!', 'A little flourish!'],
        hide: ['Now you see me!', 'Which one, which one? Oh, I love this part!'], wrong: ['Wrong one! That was the fish!', 'Cold! Very cold!'], covered: ['One never fights without a lid!', 'Not the velvet!'],
        open: ['You found me! It was the giggling, was it not?', 'I cannot help it! The banana peel tickles!'], phase: ['Main course!', 'And now, the chef recommends: you!'],
        ouch: ['Ow! My whiskers!', 'That is antique fur!'], flee: ['Leaving before the dessert? How rude!'], won: ['Lie down among the cushions. Those are bags. They are cushions to me.'],
        lost: ['Enough! You have excellent taste in violence. Dine with me some time. Any bin you like.'], deal: ['My nephews need work. They are quick, they are quiet, and they will only steal from your enemies. Mostly.'],
      } }),
    vend: B({ n: 'Vendetta', short: 'Vendetta', e: '🥤', chip: '🥫', from: 'The snack corner', after: 8, warn: [4, 2], speed: 4.2, atk: 0.13,
      tag: '💥 SHE FELL OVER! HIT HER!', intro: 'People have shaken her for years. Dodge her cans, and when she tips over at you, step aside: she needs a while to get up.',
      won: ['🥤 Free refills!', 'Kick any vending machine: it heals you and fills up your ammo, and it does not break.'], TONK: ['SOLD OUT!', 'EXACT CHANGE!', 'CLONK!'], HIT: ['FREE SAMPLE!', 'CRUNCH!', 'KAPOW!', 'TWO FOR ONE!'],
      WARN: ['🥤 The vending machine at the corner has a new button. It says: "You."', '🥤 All the machines in town show the same message tonight: "Insert apology."'],
      SEQ: [['cans', 'lemonade', 'cans', 'tip'], ['lemonade', 'cans', 'rows', 'tip'], ['rows', 'cans', 'lemonade', 'rows', 'tip']],
      HINT: { idle: 'Dodge until she tips over!', cans: 'Red: stand between the cans!', lemonade: 'Red: and stay out of the sticky puddles!', rows: 'Find the gap!', tip: 'Red: step aside, she is falling!' },
      LINES: {
        hello: ['Good evening. I am Vendetta. You put in a coin, you got a drink. And then you kicked me. Why did you kick me?'], again: ['Please make a selection. I have made mine.', 'Welcome back, valued customer.'],
        cans: ['Thank you for your purchase!', 'Your drink, sir, madam, whoever!', 'Shaken, not stirred!'], lemonade: ['Mind the lemonade! It is sticky!', 'Free refills!'], rows: ['Special offer! Buy one, get forty!', 'Everything must go!'], tip: ['Do not shake the machine! The machine shakes you!', 'Timber! As they say!'],
        covered: ['Out of order!', 'Please insert exact change!'], open: ['I have fallen, and my snacks are everywhere!', 'Could somebody please stand me up?'], phase: ['Now I am all shaken up!', 'You have pressed the wrong button. It was B seven!'],
        ouch: ['Ow! My coin return!', 'Not the glass!'], flee: ['No refunds!'], won: ['Have a lemonade. It is on the house. You are also on the floor.'],
        lost: ['Fine. Fine! Nobody ever says thank you to a machine, you know. You could start.'], deal: ['From now on, one kick is allowed. Gently. It is on the house, and the house will stay standing.'],
      } }),
    press: B({ n: 'Captain Pressure', short: 'Captain Pressure', e: '🚒', chip: '💦', from: 'The fire station', after: 10, warn: [5, 2], speed: 4,
      tag: '💥 ALL OUT OF WATER! HIT HIM!', intro: 'He has been holding it in for sixty years. Dodge his jets, and when he takes a deep breath, hit the yellow valve on his chest.',
      won: ['⛲ Geysers!', 'Stand on any broken hydrant and it throws you up to the rooftops.'], TONK: ['SPLOSH!', 'CAST IRON!', 'DRIP!'], HIT: ['LEAK!', 'BURST PIPE!', 'KAPOW!', 'WRUNG OUT!'],
      WARN: ['🚒 The taps in your street are gurgling. It sounds a lot like marching.', '🚒 The last hydrant on the corner has turned round. It is looking at you with its one good cap.'],
      SEQ: [['jets', 'geysers', 'jets'], ['geysers', 'whip', 'jets', 'geysers'], ['jets', 'whip', 'geysers', 'jets', 'whip']],
      HINT: { idle: 'Wait for his deep breath!', jets: 'Red: stand between the jets!', geysers: 'Red: off the bubbling water!', whip: 'Blue: jump over the hose!' },
      LINES: {
        hello: ['Captain Pressure! Sixty years I have stood on that corner, holding it in! Sixty! And you just kick the lid off?'], again: ['Still damp, are we?', 'Back for a rinse!'],
        jets: ['Water! Ready! Aim!', 'Full pressure!', 'This is only the garden setting!'], geysers: ['It is coming up! It is coming up!', 'Look under your shoes!'], whip: ['Loose hose! Loose hose!', 'Skip to it!'],
        breath: ['One moment. Deep breath.', 'Here it comes. The big one.'], blast: ['Ah! That was sixty years!', 'Oh, that feels better!'], covered: ['Cast iron, my friend!', 'You could not dent me with a fire engine!'],
        open: ['My valve! You turned my valve!', 'I am empty. I have never been empty!'], phase: ['The pressure is rising!', 'Now I am boiling!'],
        ouch: ['Ow! My gasket!', 'I am leaking!'], flee: ['Off you go! Mind the puddles!'], won: ['Lie down. Drink some water. I know a place.'],
        lost: ['All out. Not a drop left. Do you know, I feel wonderful? I should have shouted at somebody years ago.'], deal: ['Stand on any of my old friends, and they will give you a lift. All the way up.'],
      } }),
    mayor: B({ n: 'The Marble Mayor', short: 'The Marble Mayor', e: '🗿', chip: '🪨', from: 'The town hall', after: 6, warn: [3, 1], speed: 11, near: 7, atk: 0.14,
      tag: '💥 HE HIT HIS OWN PLINTH! HIT HIM!', intro: 'He only moves when you are not looking. Dodge his spare heads. Then turn away on purpose, step aside, and he runs into his own plinth.',
      won: ['🗿 Stone guards!', 'Statues you pass in a fight step down and help you for 20 seconds.'], TONK: ['SOLID MARBLE!', 'CLACK!', 'NO COMMENT!'], HIT: ['CHIPPED!', 'CRACK!', 'KAPOW!', 'VOTED OUT!'],
      WARN: ['🗿 The statues in the park all face the same way today. Towards your house.', '🗿 A stone plate on your step, freshly carved: "I was elected. You were not. We will speak."'],
      SEQ: [['head', 'pigeons', 'head'], ['stone', 'head', 'ribbon', 'head'], ['pigeons', 'head', 'stone', 'ribbon', 'head']],
      HINT: { idle: 'He only moves when you look away!', head: 'Red: out of the way of the head!', pigeons: 'Find the gap!', stone: 'Red: do not let it turn you to stone!', ribbon: 'Orange: run out of it!', rush: 'Red: step aside, now!' },
      LINES: {
        hello: ['Citizen. I was elected in nineteen hundred and three, and I have not moved since. You have made me move.'], again: ['I said I would only be a moment. In marble years.', 'As I was saying.'],
        head: ['Use your head! I am using mine!', 'I have spares!', 'Heads up!'], pigeons: ['My advisers! At last, be useful!', 'They have sat on me for a hundred years. Now it is your turn!'], stone: ['Stand for something! Forever!', 'Hold that pose!'], ribbon: ['I hereby close this street!', 'Cut the ribbon! With you inside!'],
        stare: ['Look at me when I am talking to you. Or do not. Please do not.', 'What is that behind you?'], covered: ['I do not answer questions!', 'Marble. Italian. Very expensive.'],
        open: ['Who put that there? I did. In nineteen hundred and three!', 'That was my own plinth!'], phase: ['I demand a recount!', 'Then I shall speak for three hours!'],
        ouch: ['Ow! My good side!', 'That will need a sculptor!'], flee: ['The meeting is closed!'], won: ['Sit down, citizen. Everybody sits down during my speeches.'],
        lost: ['Very well. You have my vote. It is nice to stretch my legs, you know. A hundred and twenty years!'], deal: ['My colleagues in the parks are bored stiff. If you are in trouble, they will step down for you.'],
      } }),
  },
};
})();
