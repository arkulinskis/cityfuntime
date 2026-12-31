/* cft-family-data.js (2026-12-30): how your partner, children, pets and friend help in a fight. The user: "i have all these followers now,
   my wife, baby, cat, dog.. they do nothing during fights". They make figments vulnerable, they don't hurt them. Numbers and words; the machinery: cft-family.js.
   Rule of the story: nobody but you sees the figments. They help because they believe you. Nobody can hurt them.
   LINES are recorded for her and for him (tools/vo_lines.mjs -> tools/voice_missions.py). */
(function () {
'use strict';
const D = window.CFT_DATA;
D.FAMILY = {
  r: 17,          // metres round you in which they join in
  back: 4,        // seconds a figment turns on you after you hit it (it stays wide open)
  oops: [1.3, 2.4],   // seconds between two swings at your family; every one misses
  megaEvery: 12,  // seconds before a giant goes soft again because of them
  boss: { secs: 0.35, most: 2 },   // a boss who is open: longer by this much a touch, and at most
  partner: { cd: 2.6, things: ['bouquet', 'book', 'teddy', 'baguette', 'loaf'], kiss: { under: 0.4, heal: 0.35, cd: 45 } },
  kid: { cd: 2, things: ['balloon', 'ball', 'teddy'] },
  friend: { cd: 2.8, things: ['sandwich', 'book', 'ball'] },
  dog: { cd: 1.7, speed: 11, hold: 4 },
  cat: { cd: 4.2, scratches: 4 },
  baby: { cd: 13, all: 3, r: 17 },   // one good scream: everything near is open for `all` seconds, its own one for good
  WORDS: { dog: ['WOOF!', 'GRRR!', 'CHOMP!', 'MINE NOW!'], hold: ['HE WON\'T LET GO!', 'GOOD BOY!'], cat: ['HISS!', 'SCRATCH!', 'MROW!', 'NINE LIVES!'], baby: ['WAAAAAH!', 'BABY SIREN!'], partner: ['TAKE THAT!', 'BULLSEYE!', 'HANDS OFF!'], kid: ['PEW!', 'SPLAT!', 'GOT IT!'], friend: ['TEAMWORK!', 'HEY!', 'BONK!'], kiss: ['BETTER!'], oops: ['MISSED!', 'WHIFF!', 'HOW EMBARRASSING!', 'OOPS!', 'NOT EVEN CLOSE!', 'IT IS BLUSHING!'] },
  gap: 24,        // seconds between two things your partner says
  LINES: {
    fight: ['I cannot see what you are hitting, but I am hitting it too!', 'Whatever it is, it picked the wrong family!', 'I am throwing this on trust!', 'Did I get it? Tell me I got it!', 'Nobody bothers my favourite person! Not even nobody!'],
    kiss: ['Hold still. There. All better.', 'Come here, you are a mess. One kiss, and then back at it.'],
    won: ['Is it gone? We are so good at this!', 'I have no idea what we just beat, but we beat it!'],
  },
};
})();
