/* cft-rest-data.js (2027-01-01): words and numbers for cft-rest.js (sleep, one boss per sleep, what comes back once its boss is beaten, who whispers how to
   beat it) and for the giant entrance (cft-payback.js intro). Only data: the pages outside the game and the voice recorder load it too.
   BOSS: id -> what you broke (taunt), rumor (your sweetheart, recorded twice), god (the voice from above, when you are single). */
(function () {
'use strict';
const D = window.CFT_DATA;
D.REST = {
  // ---- who comes when: call = seconds awake (really played) before the next one on the list speaks up, then warn seconds until you see him
  call: 60, warn: 3.6, see: 'I see you!',
  // ---- the giant: m tall, metres away from you, seconds he points, seconds he rushes; lost = after so many seconds unseen he steps in front of you
  giant: { tall: 15, most: 5.5, at: [34, 30, 38, 26, 42, 22], point: 2.3, rush: 1.15, lost: 16, far: 100 },
  // ---- hours awake (an hour in the city is a minute): yawns, tired, heavy eyes, asleep where you stand
  awake: { yawn: 24, tired: 44, heavy: 62, drop: 72 }, drain: [0.85, 1, 1.25, 1.7], yawnEvery: 110, blinkEvery: 22,
  nap: { from: 6, hours: 3, back: 30, fill: 0.7, r: 2 },   // a bench: after so many hours awake; takes so long; so many hours of being awake are forgiven
  drop: { fill: 0.5, pigeon: 0.05, most: 40 },   // on the spot: half rested, and a pigeon helps itself
  rumor: 9,   // seconds into the fight before somebody tells you how
  // ---- once his boss is beaten a thing comes back: gap = metres you must be away, wait = seconds after it broke, secs = the stretch, loud = the boing
  back: { gap: 2, wait: 0.7, hold: { hydrant: 22 } /* a broken one is Captain Pressure's present: it spouts first */, secs: 0.95, loud: 0.028, hear: 32, wide: { truck: 2.2, fountain: 2, cafe: 1.4, terrace: 1.4, picnic: 1.2, duckbig: 1.3, donut: 1.3, bikes: 1, couch: 1, stand: 1.2, cart: 1, arcade: 0.7, house: 0.5 }, house: 4 },
  KIND: { meter: 'meter', potty: 'loo', lamp: 'watts', duckbig: 'duck', bin: 'bin', bags: 'bin', vend: 'vend', hydrant: 'press', statue: 'mayor', statue2: 'mayor', statue3: 'mayor', tree: 'tree', gnome: 'king' },   // the rest: OF in cft-rubble-data.js
  SAY: {
    list: 'Somebody is counting the {what} you broke. You will hear about it after your next sleep.',
    yawn: ['Yaaawn. What day is it?', 'I have been up since yesterday.', 'My eyes want to go home. The rest of me should follow.', 'I just yawned with my whole coat.'],
    tired: ['I would trade my left shoe for a pillow.', 'That bench looks delicious.', 'Two days awake. The pigeons are starting to make sense.', 'I am so tired that my socks are asleep already.'],
    heavy: ['My eyelids are doing push ups. Downwards.', 'If I stand still, I will sleep. So I walk. Slowly.', 'I can hear my bed. It is saying my name.'],
    wait: ['I should lie down for a bit. Something tells me somebody is waiting for that.', 'I have unfinished business. It starts with a pillow.'],
    drop: ['You fell asleep standing up. A small crowd clapped.', 'You lay down for one second. It was not one second.', 'You slept on the pavement. Somebody put a tiny cone round you.'],
    nap: ['A bench nap. Ten out of ten. You have a stripe on your cheek.', 'You slept sitting up, like a proper grandpa.', 'A squirrel used you as furniture. You both needed it.'],
  },
  BOSS: {
    agent: { what: 'cars', rumor: 'you have to dodge his whole routine first. Then a loophole opens, and that is when you hit him', god: 'Dodge everything he has. Every contract has a loophole. Even mine.' },
    king: { what: 'gnomes', rumor: 'his fairies get dizzy and land. Hit them on the ground, and his throne folds up', god: 'Wait for the fairies to land, then hit them. Without fairies, his throne is just a mushroom.' },
    tree: { what: 'trees', rumor: 'his branches get stuck if you dodge long enough. Hit him then, and keep him out of the sunbeam', god: 'Dodge until his branches are stuck. And stand in the sunbeam yourself. I put it there for you.' },
    meter: { what: 'parking meters', rumor: 'you should watch the clock on his chest. When it runs out he looks for change, and then you hit him', god: 'His time will run out. Everybody\'s does. His is on his chest, so watch it, and then strike.' },
    loo: { what: 'portable toilets', rumor: 'he leans out to shout at you. Slam the door on him right then', god: 'When he leans out, slam the door. I have waited a long time to say that.' },
    watts: { what: 'street lamps', rumor: 'his own lightning is bad for him. Stand in the golden ring behind a lamp and let it hit that', god: 'Stand in the golden ring behind the lamp when his lightning comes. I should know. I invented lightning.' },
    duck: { what: 'giant ducks', rumor: 'she yawns in the middle of a fight. Jump on her beak when she does', god: 'When the duck yawns, jump on her beak. Yes. I heard myself say it.' },
    bin: { what: 'bins', rumor: 'he hides in a bin and cannot stop giggling. Kick the one that giggles', god: 'He hides, but he giggles. Kick the bin that giggles. Do not kick the others. They did nothing.' },
    vend: { what: 'vending machines', rumor: 'she tips over when she is angry. Step aside, and she lies there like a turtle', god: 'She will fall for you. Literally. Step aside, and hit her before she gets up.' },
    press: { what: 'hydrants', rumor: 'he takes a very deep breath now and then. Hit the yellow valve on his chest when he does', god: 'When he breathes in, hit the yellow valve. I made the flood once. This one is smaller.' },
    mayor: { what: 'statues', rumor: 'he only moves when you look away. So look away on purpose, step aside, and he runs into his own plinth', god: 'Turn your back on him, then step aside. Pride comes before the plinth.' },
    belle: { what: 'houses', rumor: 'you can hit her wrecking ball right back at her when it comes flying', god: 'When the ball comes to you, hit it back. What goes around comes around. That was my idea.' },
    chair: { what: 'sandwich boards', rumor: 'he cannot fight once his meeting is over. Stand on his agenda. One, then two, then three', god: 'One, two, three. Stand on his agenda in that order. I did my whole world in seven points, so you can do three.' },
    post: { what: 'mailboxes', rumor: 'one of his parcels has your name on it. Pick it up and take it back to him', god: 'Find the parcel with your name on it and return it to the sender. He has never recovered from that.' },
    judge: { what: 'benches', rumor: 'he falls asleep in his own court. Walk up to him. Do not run, or he wakes up', god: 'When he naps, walk. Do not run. I rested on the seventh day, and somebody ran past me too.' },
    duke: { what: 'road works', rumor: 'he shuts himself in when he is scared. Smash every barrier round him', god: 'He will build a wall around himself. Knock it down, all of it. It worked in Jericho.' },
    spoke: { what: 'bicycles', rumor: 'he rides rings round you to show off. Hit him when he comes close', god: 'Stand still while he circles you, and hit him as he passes. The earth goes round too. Nobody hits it.' },
    editor: { what: 'newspaper boxes', rumor: 'he hides behind his newspaper. Run round it and hit him from behind', god: 'He hides behind the news. Go round it. That is good advice on most days.' },
    couch: { what: 'couches', rumor: 'he cannot stand it when somebody blocks his television. So stand in front of it', god: 'Stand in front of his television. He will get up. I have been trying to get him up for years.' },
    friar: { what: 'snack bars', rumor: 'he has to serve when somebody rings his bell. Ring it three times', god: 'Ring his bell three times. He has to serve. So do I, but I have a longer queue.' },
    ogre: { what: 'arcade machines', rumor: 'there are tokens that light up. Collect them all before the time runs out', god: 'Collect the tokens when they light up. All of them. Yes, I play too. I am on level one.' },
  },
};
for (const id in D.REST.BOSS) { const b = D.REST.BOSS[id]; b.taunt = 'Do you think we forgot all the ' + b.what + ' you destroyed??'; b.rumor = 'I heard a rumor that ' + b.rumor + '.'; }
// who says it: three of them have a stage name (cft-payback.js VOICE)
D.REST.VOICE = { agent: 'percy', king: 'gnorbert', tree: 'barkimedes' };
})();
