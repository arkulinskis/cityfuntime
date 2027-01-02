/* cft-rubble-data.js (2027-01-01): words and numbers for cft-rubble.js: ten more bosses you call by wrecking things, and what each one gives
   you for good. The user: "make some more destruction based monsters ... i trust you with the decisions on bonuses that they give". Only data:
   the pages outside the game load it too. Every line in LINES is recorded (tools/vo_lines.mjs -> tools/voice_missions.py): change one and it
   needs a new recording. Rules as in cft-payback-data.js: PG, warm, nobody is ever killed, no "Name: " at the start of a line, no dashes. */
(function () {
'use strict';
const D = window.CFT_DATA;
// as D.GRUDGE.BOSS. after: this many smashed since this update and the next one calls them (own counters: rb_<id>, so an old save starts at 0);
// OF: what counts
const B = (o) => Object.assign({ hits: 6, open: [3.6, 5.5], atk: 0.12, speed: 4, near: 6, far: 46, rest: 0.5, back: 90 }, o);
D.RUBBLE = {
  curtain: { r: 18, big: 0.15 },                     // the Wrecking Belle: a house you knock down takes the small figments round it along; big ones lose this share
  motion: { every: 4, r: 6.5, share: 0.35, stun: 1.3 },   // the Chairman: every 4th hit knocks back everything round you
  parcel: { every: 100, calm: 200, life: 45, heal: 0.5, ammo: 40, coins: 6 },   // General Delivery: seconds between two in a fight, and in peace
  verdict: { at: 0.25 },                             // Judge Bench: a small figment under this share of its health goes out at your next hit
  decoy: { life: 10, stun: 2.2, dmg: 0.12, r: 1.3, most: 3 },   // Duke Detour: the cone you leave behind when you dodge
  wheel: { mul: 1.3, secs: 5 },                      // the Spokesman: how fast, how long after smashing something
  paper: { mul: 2 },                                 // the Editor in Grief: coins from what you smash
  cushion: { less: 0.2 },                            // the Couch Potentate: every hit hurts this much less
  sauce: { ticks: 4, every: 0.8, share: 0.035 },     // the Deep Friar: your hits burn on
  life: { hp: 0.5, cd: 600 },                        // the Game Ogre: instead of blacking out, once in so many seconds
  WORDS: { curtain: ['CURTAIN!', 'ENCORE!', 'BROUGHT THE HOUSE DOWN!'], motion: ['MOTION CARRIED!', 'ADJOURNED!', 'ALL IN FAVOUR!'], parcel: ['SPECIAL DELIVERY!', 'SIGN HERE!', 'PARCEL!'], verdict: ['CASE CLOSED!', 'GUILTY!', 'DISMISSED!'], decoy: ['DETOUR!', 'CONED!', 'ROAD WORKS!'], wheel: ['FREEWHEEL!', 'WHEEE!', 'TAILWIND!'], sauce: ['SPICY!', 'HOT HOT!', 'EXTRA CHILLI!'], life: ['1UP!'] },
  BOSS: {
    belle: B({ n: 'The Wrecking Belle', short: 'The Wrecking Belle', e: '🎭', chip: '🧱', from: 'The opera', after: 7, OF: ['house'], warn: [3, 1], speed: 3.6, near: 8, atk: 0.14,
      tag: '💥 HIT BY HER OWN BALL! HIT HER!', intro: 'An opera star with a wrecking ball, and you are bringing down houses without her. Dodge, and when the ball flies at you, hit it back.',
      won: ['🎭 Brings the house down!', 'A house you knock down now takes the figments round it along.'], TONK: ['BRAVO!', 'CLANG!', 'HIGH C!'], HIT: ['FLAT NOTE!', 'CRUMBLE!', 'KAPOW!', 'BRAVISSIMO!'],
      WARN: ['🎭 Somebody is singing in the distance. Every window on the street is humming along.', '🎭 A rose on your doorstep, and a card: "You wreck beautifully. But without music. We must meet."'],
      SEQ: [['bricks', 'ball', 'bricks'], ['ball', 'swing', 'bricks', 'walls'], ['walls', 'swing', 'ball', 'bricks', 'swing']],
      HINT: { idle: 'Dodge until she sends you the ball!', bricks: 'Red: stand between the bricks!', ball: 'Step away, then jump the wave!', swing: 'Blue: jump over the ball!', walls: 'Find the gap in the walls!' },
      LINES: {
        hello: ['Darling! You bring the house down every night, and not one note of music! Allow me to sing.'], again: ['Second act, darling!', 'I had to powder my crane.'],
        bricks: ['A little applause! Brick by brick!', 'Roses for you! Well, red ones, anyway!'], ball: ['From the top!', 'Heavy metal, darling!'], swing: ['And swing, two, three!', 'A pirouette!'], walls: ['Chorus! Forward!', 'Full house!'],
        serve: ['And now, the big one! Catch!', 'This one is for the cheap seats!'], covered: ['I do not take requests!', 'Steel bodice, darling!'],
        open: ['My own ball! How dramatic!', 'I have gone flat! Me! Flat!'], phase: ['Louder! With feeling!', 'And now, the mad scene!'],
        ouch: ['Ow! My top note!', 'Not the curls!'], flee: ['Nobody leaves before the encore!'], won: ['Lie still, darling. The audience is weeping.'],
        lost: ['Bravo. Bravo! Nobody has ever sent it back before. I am quite moved. Mostly backwards.'], deal: ['From tonight, when you bring a house down, you bring down everybody round it. That is show business.'],
      } }),
    chair: B({ n: 'The Chairman of the Boards', short: 'The Chairman', e: '🪑', chip: '📋', from: 'The pavement', after: 10, OF: ['aframe'], warn: [5, 2], speed: 4.2,
      tag: '💥 MEETING OVER! HIT HIM!', intro: 'He is the chairman of every sandwich board in town, and you flattened the board. Dodge, then get through his agenda: stand on one, two, three, in that order.',
      won: ['📋 Motion carried!', 'Every fourth hit now knocks back everything round you.'], TONK: ['OVERRULED!', 'CLACK!', 'NOT ON THE AGENDA!'], HIT: ['FOLDED!', 'SPLINTER!', 'KAPOW!', 'VOTED DOWN!'],
      WARN: ['📋 Every sandwich board on your street says the same thing today: "Extraordinary meeting. You know why."', '📋 An invitation: "Item one: you. Item two: still you. Coffee will not be served."'],
      SEQ: [['boards', 'minutes', 'boards'], ['minutes', 'boards', 'march', 'sweep'], ['march', 'minutes', 'boards', 'sweep', 'boards']],
      HINT: { idle: 'Dodge, then do his agenda!', boards: 'Red: stand between the boards!', minutes: 'Red: out from under the paper!', march: 'Find the gap!', sweep: 'Violet: roll under it (Shift + A or D + Space)!' },
      LINES: {
        hello: ['Order! I call this meeting to order. Present: me. Absent: ten members of my board. Flattened. By you.'], again: ['We were on item four.', 'I see we have a quorum.'],
        boards: ['Soup of the day! In your face!', 'I table this motion!', 'Two for one!'], minutes: ['Please read the minutes! All of them!', 'This is going on record!'], march: ['The whole board is behind me!', 'Members! Move!'], sweep: ['Off the table!', 'Any other business?'],
        agenda: ['Item one, two and three. If you would be so kind.', 'We have an agenda, you know!'], wrong: ['Out of order!', 'That is item three!'], covered: ['You do not have the floor!', 'Denied! Unanimously!'],
        open: ['We are through already? We are never through!', 'But that was the whole agenda!'], phase: ['I am extending the meeting!', 'Nobody goes home until we agree!'],
        ouch: ['Ow! My hinge!', 'Strike that from the record!'], flee: ['Leaving early? That will be noted!'], won: ['Meeting adjourned. Somebody fetch a stretcher, and a biscuit.'],
        lost: ['Well. That is the first meeting that ever ended on time. I feel strangely light.'], deal: ['Take my gavel arm. Every fourth knock, the whole room listens.'],
      } }),
    post: B({ n: 'General Delivery', short: 'General Delivery', e: '📮', chip: '✉️', from: 'The mailbox', after: 4, OF: ['box'], warn: [2, 1], speed: 4.4,
      tag: '💥 RETURN TO SENDER! HIT HIM!', intro: 'A very old soldier in a very red mailbox. Dodge his post, then pick up the parcel with your name on it and bring it back to him.',
      won: ['📦 Special delivery!', 'Every now and then a parcel drops next to you: health, ammo and coins.'], TONK: ['STAMPED!', 'CLONK!', 'NOT AT HOME!'], HIT: ['FRAGILE!', 'THIS WAY UP!', 'KAPOW!', 'POSTMARKED!'],
      WARN: ['📮 Your post today: one letter, and it is glaring at you.', '📮 A red card in the door: "We tried to deliver a General. You were out. He will wait."'],
      SEQ: [['letters', 'parcels', 'letters'], ['parcels', 'letters', 'stamp', 'bags'], ['stamp', 'letters', 'bags', 'parcels', 'letters']],
      HINT: { idle: 'Dodge, then look for your parcel!', letters: 'Red: stand between the letters!', parcels: 'Red: out from under the parcels!', stamp: 'Step away, then jump the wave!', bags: 'Find the gap!' },
      LINES: {
        hello: ['General Delivery, first class! Through snow, through rain, through dogs! And then you come along with a stick!'], again: ['Second attempt at delivery!', 'You were not at home. I checked. Twice.'],
        letters: ['Letters! Fire!', 'You have got mail!', 'Air mail!'], parcels: ['Fragile! Very fragile!', 'Mind your head! It says so on the box!'], stamp: ['Approved! Stamped! Flattened!', 'First class landing!'], bags: ['The Monday mail!', 'Forward the bags!'],
        label: ['One parcel! For you! Sign here!', 'This one has your name on it!'], covered: ['No such address!', 'I am made for this, you know! Cast iron!'],
        open: ['Return to sender? To me? But I am the sender!', 'It was mine! What did I put in there?'], phase: ['Express! Now it is express!', 'Christmas post! Brace yourselves!'],
        ouch: ['Ow! My flap!', 'That was registered!'], flee: ['I will leave it with a neighbour!'], won: ['Lie there. I shall put a card on you.'],
        lost: ['Delivered. All of it. Do you know, nobody has ever brought anything to me before.'], deal: ['You are on my route now. If you need something, look up. It will be there. Mostly unbroken.'],
      } }),
    judge: B({ n: 'Judge Bench', short: 'Judge Bench', e: '⚖️', chip: '🪵', from: 'The park', after: 4, OF: ['bench'], warn: [2, 1], speed: 3.8, atk: 0.13,
      tag: '💥 CAUGHT NAPPING! HIT HIM!', intro: 'You broke one bench too many, and he sits on all of them. Dodge his sentences. When the court has a nap, walk up to him. Do not run, or he wakes up.',
      won: ['⚖️ Case closed!', 'A small figment that is nearly beaten now goes out at your next hit.'], TONK: ['OBJECTION!', 'OVERRULED!', 'KNOCK!'], HIT: ['SUSTAINED!', 'GUILTY!', 'KAPOW!', 'COURT COSTS!'],
      WARN: ['⚖️ The pigeons in the park have stood up. All of them. As if somebody had walked in.', '⚖️ A letter with a seal: "You are summoned. Bring a cushion, as there are now four benches fewer."'],
      SEQ: [['gavel', 'books', 'order'], ['books', 'gavel', 'order', 'jury'], ['order', 'gavel', 'jury', 'books', 'gavel']],
      HINT: { idle: 'Wait for his nap!', gavel: 'Step away, then jump the wave!', books: 'Red: stand between the books!', order: 'Yellow: do not move!', jury: 'Find the gap!' },
      LINES: {
        hello: ['All rise! Well, you have to. You broke the benches.'], again: ['The court is in session again.', 'I have slept on it. You are still guilty.'],
        gavel: ['Order!', 'I sentence this pavement!', 'Bang! That is the legal term!'], books: ['Read the law! Catch!', 'Volume nine! It is the heavy one!'], order: ['Order in the court! Nobody moves!', 'Silence! And hold still!'], jury: ['Members of the jury! Charge!', 'Twelve good benches and true!'],
        nap: ['The court will now have a short recess.', 'I am only resting my eyes.'], woke: ['I was not asleep! I was deliberating!', 'Who ran? No running in court!'], covered: ['Objection!', 'Solid oak, this seat! Since eighteen ninety!'],
        open: ['What? Where? Guilty!', 'I was having such a lovely dream. Nobody was talking.'], phase: ['Contempt of court!', 'I call my next witness: the gavel!'],
        ouch: ['Ow! My good wig!', 'Splinters! In a judge!'], flee: ['Then I shall try you in your absence!'], won: ['Court adjourned. Have a lie down. It does wonders for me.'],
        lost: ['The court finds in your favour. And the court would like to sit down now.'], deal: ['I give you my last word. When they are nearly beaten, you say it, and the case is closed.'],
      } }),
    duke: B({ n: 'Duke Detour', short: 'Duke Detour', e: '🚧', chip: '🔶', from: 'The road works', after: 12, OF: ['cones', 'barrier', 'bollards'], warn: [5, 2], speed: 4.2,
      tag: '💥 NO MORE BARRIERS! HIT HIM!', intro: 'The Duke of all closed roads, in his finest orange. Dodge his road works. When he shuts himself in, smash every barrier round him.',
      won: ['🚧 Detour!', 'Every time you dodge you leave a traffic cone. Figments that run into it fall over.'], TONK: ['CLOSED!', 'DIVERSION!', 'CLUNK!'], HIT: ['CLEARED!', 'TARMAC!', 'KAPOW!', 'REOPENED!'],
      WARN: ['🚧 Your street is closed today. The sign does not say why. It says who: you.', '🚧 Orange cones stand round your bed. You did not put them there.'],
      SEQ: [['cones', 'signs', 'cones'], ['signs', 'cones', 'roller', 'fence'], ['roller', 'signs', 'fence', 'cones', 'signs']],
      HINT: { idle: 'Wait until he shuts himself in!', cones: 'Red: out from under the cones!', signs: 'Red: stand between the signs!', roller: 'Find the gap!', fence: 'Orange: run out of it!' },
      LINES: {
        hello: ['Duke Detour, lord of every closed road from here to the river. You moved my cones. Do you know how long it takes to place one badly?'], again: ['The works have been extended.', 'We expect delays.'],
        cones: ['More cones! Always more cones!', 'It is raining road works!'], signs: ['Stop! Hammer, signs!', 'This way! No, that way!', 'Follow the arrow!'], roller: ['Mind the roller! It minds nothing!', 'Fresh tarmac coming through!'], fence: ['This area is closed!', 'Road closed! With you inside!'],
        wall: ['I am closed for maintenance!', 'Nobody gets through! Authorised persons only! That is me!'], covered: ['Diversion! Go round!', 'Use the other pavement!'],
        open: ['My barriers! They were temporary! Since nineteen ninety four!', 'I am open! I have never been open!'], phase: ['Night works!', 'Then I shall dig it all up again!'],
        ouch: ['Ow! My reflector!', 'That was wet paint!'], flee: ['You will have to come back this way! There is no other way!'], won: ['Lie there, please. Between the cones. Perfect.'],
        lost: ['All right. I will open one lane. One! It feels rather nice, the traffic going by.'], deal: ['Take some cones. Drop one behind you. They always look at you, and never where they are going.'],
      } }),
    spoke: B({ n: 'The Spokesman', short: 'The Spokesman', e: '🚲', chip: '⚙️', from: 'The bike rack', after: 6, OF: ['bikes'], warn: [3, 1], speed: 5, near: 7,
      tag: '💥 OFF HIS BIKE! HIT HIM!', intro: 'He speaks for all the bicycles you have bent. He never stops talking, and he never stops pedalling. When he rides rings round you, hit him as he comes close.',
      won: ['🚲 Freewheel!', 'You never get tired of climbing or flying any more, and a jetpack never runs out. Smash something and you also run faster for 5 seconds.'], TONK: ['RING RING!', 'NO COMMENT!', 'HELMET!'], HIT: ['FLAT TYRE!', 'BUCKLED!', 'KAPOW!', 'OFF THE RECORD!'],
      WARN: ['🚲 Bicycle bells in the night. Dozens of them. They ring in turn, like a question.', '🚲 A note, tied to your door with a bent spoke: "The bicycles wish to make a statement."'],
      SEQ: [['wheels', 'ride', 'wheels'], ['ride', 'bells', 'wheels', 'peloton'], ['peloton', 'ride', 'wheels', 'bells', 'ride']],
      HINT: { idle: 'Wait until he rides rings round you!', wheels: 'Red: stand between the wheels!', ride: 'Red: out of his lane!', bells: 'Jump the waves!', peloton: 'Find the gap!' },
      LINES: {
        hello: ['Good evening. I speak for the bicycles. They have asked me to say this: ouch. Ouch. Ouch. Ouch. Ouch. Ouch. And ouch.'], again: ['I have a follow up statement.', 'Back on the saddle!'],
        wheels: ['Let us put a spin on that!', 'Wheels within wheels!'], ride: ['On your left!', 'No hands! Look! No hands!'], bells: ['Ring ring! That is for you!', 'Can I get a ring?'], peloton: ['The whole field, ladies and gentlemen!', 'Sprint finish!'],
        circle: ['I can talk in circles all day!', 'Let me go round that question once more!'], covered: ['No further questions!', 'I wear a helmet! Everybody should!'],
        open: ['I have lost my balance! And my train of thought!', 'No comment. Ow. No comment.'], phase: ['Let me change gear!', 'Now it goes uphill! For you!'],
        ouch: ['Ow! My crossbar!', 'That is a puncture!'], flee: ['They ran from the press conference! Write that down!'], won: ['Stay down. I will read you the rest of my statement.'],
        lost: ['The bicycles have conferred. They say you hit hard, and that they respect it. I have nothing to add. For once.'], deal: ['Here is some of my tailwind. Break something, and off you go. Mind the tram tracks.'],
      } }),
    editor: B({ n: 'The Editor in Grief', short: 'The Editor in Grief', e: '🗞️', chip: '📰', from: 'The front page', after: 8, OF: ['news'], warn: [4, 1], speed: 3.8,
      tag: '💥 PAGE TURNED! HIT HIM!', intro: 'Every newspaper box you knocked over was a front page to him. Dodge the headlines. When he hides behind his paper, run round it and hit him from behind.',
      won: ['🗞️ Front page!', 'Everything you smash now pays double.'], TONK: ['PAPER CUT!', 'CENSORED!', 'PAGE TWO!'], HIT: ['EXTRA!', 'SCOOP!', 'KAPOW!', 'MISPRINT!'],
      WARN: ['🗞️ Today\'s headline: "WHO IS KNOCKING OVER OUR BOXES?" There is a drawing. It looks a lot like you.', '🗞️ A very sad man in an ink stained apron was seen asking for your address.'],
      SEQ: [['planes', 'headline', 'planes'], ['headline', 'ink', 'planes', 'press'], ['press', 'planes', 'ink', 'headline', 'planes']],
      HINT: { idle: 'Wait until he hides behind his paper!', planes: 'Red: stand between the planes!', headline: 'Step away, then jump the wave!', ink: 'Red: and stay out of the ink!', press: 'Find the gap!' },
      LINES: {
        hello: ['Nobody reads any more. I had eight boxes left. Eight. And you, you did not even take a paper.'], again: ['Stop the press. No, really, please stop.', 'It is me again. Page one. In black.'],
        planes: ['Breaking news! Fold and throw!', 'Here are the small ads!', 'The sports section! It flies!'], headline: ['Big news! Very big!', 'This is what we call a heavy story!'], ink: ['My tears! They are ink!', 'Smudges! Everything is smudges!'], press: ['Roll the press!', 'The morning edition! All of it!'],
        paper: ['I am reading. It is all obituaries. For newspapers.', 'Do not disturb me. I have got to the crossword.'], front: ['You are blocking my light!', 'Turn the page? Never!'], covered: ['No pictures!', 'The press is protected!'],
        open: ['From behind! Typical! Nobody reads the back page!', 'You have creased me!'], phase: ['Late edition!', 'Now it is personal! Page three!'],
        ouch: ['Ow! My margin!', 'That hurts more than the internet!'], flee: ['Our reader has left us! Again!'], won: ['I will write something nice about you. Two lines. Page nineteen.'],
        lost: ['You came round to my side. Nobody has done that for years. Forgive me, something is in my eye. It is ink.'], deal: ['You are front page news now. Whatever you break, people will pay to hear about it. Twice.'],
      } }),
    couch: B({ n: 'The Couch Potentate', short: 'The Couch Potentate', e: '🛋️', chip: '🍿', from: 'The living room', after: 3, OF: ['couch'], warn: [2, 1], speed: 3.2, near: 7,
      tag: '💥 OUT OF HIS CUSHIONS! HIT HIM!', intro: 'He rules from his couch, and you broke three of his thrones. Dodge, and when he turns on his television, stand in front of it. He hates that.',
      won: ['🛋️ Well cushioned!', 'Every hit you take now hurts a fifth less.'], TONK: ['FLUFF!', 'POOF!', 'FIVE MORE MINUTES!'], HIT: ['FEATHERS!', 'SPRING!', 'KAPOW!', 'GET UP!'],
      WARN: ['🛋️ A deep voice from an open window: "Did somebody break a couch? I felt it. In my cushions."', '🛋️ The whole street smells of popcorn. Something large is being carried round the corner. Sitting.'],
      SEQ: [['cushions', 'popcorn', 'cushions'], ['popcorn', 'pause', 'cushions', 'flop'], ['flop', 'popcorn', 'pause', 'cushions', 'flop']],
      HINT: { idle: 'Wait for his television!', cushions: 'Red: stand between the cushions!', popcorn: 'Red: out from under the popcorn!', pause: 'Yellow: he pressed pause, do not move!', flop: 'Step away, then jump the wave!' },
      LINES: {
        hello: ['You made me get up. Do you have any idea what you have done? I have not got up since spring.'], again: ['Oh no. Again? I had just found the warm spot.', 'Could you fight a little closer? I do not want to move.'],
        cushions: ['Pillow fight! By royal order!', 'Take a seat! Take six!'], popcorn: ['Snacks!', 'Popcorn for everybody! From above!'], pause: ['Pause!', 'Hold it! I missed what they said!'], flop: ['I am going to lie down! On you!', 'Make room!'],
        tv: ['Quiet now! My programme is starting!', 'Sit down! It is the last episode!'], block: ['You are in the way! I cannot see! Who did it? Who did it?', 'Move! Move! They are going to kiss!'], covered: ['Soft, am I not?', 'I have four layers of cushion!'],
        open: ['I stood up! I stood up, and now I am dizzy!', 'My programme! I missed the ending!'], phase: ['No more mister cosy!', 'I am switching channels!'],
        ouch: ['Ow! My springs!', 'There were coins in there!'], flee: ['Close the curtains on your way out!'], won: ['There. Now you are lying down too. Nice, is it not?'],
        lost: ['Fine. Fine. I will go outside. It is very bright. What is that? A bird? Is it live?'], deal: ['Take a cushion. Wear it under your shirt. Everything in life hurts a little less with a cushion.'],
      } }),
    friar: B({ n: 'The Deep Friar', short: 'The Deep Friar', e: '🍟', chip: '🍟', from: 'The kitchen', after: 8, OF: ['cafe', 'truck', 'stand', 'cart', 'donut', 'picnic', 'terrace'], warn: [4, 1], speed: 4,
      tag: '💥 RUSHED OFF HIS FEET! HIT HIM!', intro: 'A monk of the order of the boiling pan, and you knocked over his tables. Dodge the menu, then ring his service bell three times. He has to serve.',
      won: ['🌶️ Hot sauce!', 'Your hits now keep burning for a few seconds.'], TONK: ['CRISPY!', 'SIZZLE!', 'NOT READY!'], HIT: ['BATTERED!', 'SERVED!', 'KAPOW!', 'EXTRA CRUNCHY!'],
      WARN: ['🍟 A smell of hot oil and a soft humming. It sounds holy. It smells of chips.', '🍟 A paper bag on your step, still warm. On it, in fat: "Blessed are the hungry. You are not."'],
      SEQ: [['fries', 'oil', 'fries'], ['oil', 'sauce', 'fries', 'buns'], ['buns', 'oil', 'sauce', 'fries', 'oil']],
      HINT: { idle: 'Dodge, then ring his bell!', fries: 'Red: stand between the fries!', oil: 'Red: and stay out of the oil!', sauce: 'Blue: jump over the sauce!', buns: 'Find the gap!' },
      LINES: {
        hello: ['Peace be with you, and salt upon it. I am the Deep Friar. You have knocked over eight of my tables. People were about to have a good time.'], again: ['The oil is still hot, my child.', 'Did you want the big portion?'],
        fries: ['Give them this day their daily fries!', 'Long ones! With skin!'], oil: ['Bubble, my little ones!', 'Mind the splashes! They are blessed!'], sauce: ['Sauce! The red one!', 'Would you like it hot? You would!'], buns: ['Roll, my brothers, roll!', 'The bread of the day!'],
        bell: ['I must wash my hands. Do not ring the bell. Please do not ring the bell.', 'A moment of silence. No bells.'], ring: ['Coming!', 'One moment!', 'Yes! Yes! Table four!'], covered: ['Golden brown, and hard as a promise!', 'I am double battered!'],
        open: ['So many orders! So many!', 'Three bells! I only have two hands!'], phase: ['Turn up the heat!', 'Now, the secret recipe!'],
        ouch: ['Ow! My crust!', 'That was my good ladle!'], flee: ['Take a napkin, at least!'], won: ['Rest. I will bring you a soup. You need a soup.'],
        lost: ['You fight on an empty stomach. I can hear it. Sit down, my child. This one is on the house.'], deal: ['Take my sauce. One drop on your knuckles. They will remember you for quite some time.'],
      } }),
    ogre: B({ n: 'The Game Ogre', short: 'The Game Ogre', e: '🕹️', chip: '👾', from: 'The power cabinet', after: 6, OF: ['cabinet', 'arcade'], warn: [3, 1], speed: 4.4, atk: 0.13,
      tag: '💥 GAME OVER! HIT HIM!', intro: 'You smashed the power cabinets, and he lost his game. At level 255. Dodge his blocks, and when the tokens light up, collect them all before the time runs out.',
      won: ['🕹️ One more life!', 'Once every ten minutes you get straight back up instead of blacking out.'], TONK: ['BLOCKED!', 'MISS!', 'NO DAMAGE!'], HIT: ['CRITICAL!', 'COMBO!', 'KAPOW!', 'HIGH SCORE!'],
      WARN: ['🕹️ The lights flicker. From under the pavement, very clearly: "No. No no no. I was about to win."', '🕹️ On every screen in the shop windows, for one second: "PLAYER TWO HAS JOINED."'],
      SEQ: [['blocks', 'pixels', 'blocks'], ['pixels', 'blocks', 'sweep', 'jump'], ['jump', 'pixels', 'blocks', 'sweep', 'pixels']],
      HINT: { idle: 'Dodge until the tokens light up!', blocks: 'Find the gap!', pixels: 'Red: out from under the pixels!', sweep: 'Violet: roll under his lead (Shift + A or D + Space)!', jump: 'Step away, then jump the wave!' },
      LINES: {
        hello: ['Level two hundred and fifty five. Forty years I have played. And then the light goes out. And there you stand. With a stick.'], again: ['Continue? Yes. Always yes.', 'I saved before this fight. You did not.'],
        blocks: ['The long one! At last the long one!', 'Here come the blocks!'], pixels: ['Mind the pixels! They have corners!', 'Loading! On your head!'], sweep: ['Lag? That was not lag!', 'Left, right, left, right!'], jump: ['Jump button!', 'Boss move!'],
        coin: ['Insert coin! No! Not you! That was for me!', 'Do not touch the tokens! They are mine!'], covered: ['Cheat code!', 'I have a shield! Press start!'],
        open: ['Game over? For me? But I am the boss!', 'Where is the reset? Where is the reset?'], phase: ['Hard mode!', 'Final form! Well, nearly final!'],
        ouch: ['Ow! My joystick!', 'That is not in the manual!'], flee: ['Rage quit! They rage quit!'], won: ['Player one wins. Want to go again? Want to go again?'],
        lost: ['You won. You actually won. Forty years, and I never had a second player.'], deal: ['Here. My last life. I was saving it. Use it when it gets dark, and then play on.'],
      } }),
  },
};
})();
