/* cft-family-data.js (2026-12-30): how your partner, children, pets and friend help in a fight. The user: "i have all these followers now,
   my wife, baby, cat, dog.. they do nothing during fights". Numbers and words; the machinery: cft-family.js.
   Rule of the story: nobody but you sees the figments. They help because they believe you. Nobody can hurt them.
   LINES are recorded for her and for him (tools/vo_lines.mjs -> tools/voice_missions.py). */
(function () {
'use strict';
const D = window.CFT_DATA;
D.FAMILY = {
  r: 17,          // metres round you in which they join in
  dmg: 0.55,      // x what your bare hand does at your level; every k below multiplies it
  mega: 0.004,    // of a giant's health a hit takes
  partner: { k: 0.9, cd: 2.6, stun: 0.5, things: ['bouquet', 'book', 'teddy', 'baguette', 'loaf'], kiss: { under: 0.4, heal: 0.35, cd: 45 } },
  kid: { k: 0.6, cd: 2, stun: 0.3, things: ['balloon', 'ball', 'teddy'] },
  friend: { k: 0.8, cd: 2.8, stun: 0.4, things: ['sandwich', 'book', 'ball'] },
  dog: { k: 0.8, cd: 1.7, stun: 0.7, speed: 11, hold: 4, holdStun: 2.6 },   // every 4th bite he does not let go
  cat: { k: 0.35, cd: 4.2, stun: 0.25, scratches: 4 },
  baby: { k: 0.3, cd: 13, stun: 2.4, r: 9 },                               // one good scream: everything near stops
  WORDS: { dog: ['WOOF!', 'GRRR!', 'CHOMP!', 'MINE NOW!'], hold: ['HE WON\'T LET GO!', 'GOOD BOY!'], cat: ['HISS!', 'SCRATCH!', 'MROW!', 'NINE LIVES!'], baby: ['WAAAAAH!', 'BABY SIREN!'], partner: ['TAKE THAT!', 'BULLSEYE!', 'HANDS OFF!'], kid: ['PEW!', 'SPLAT!', 'GOT IT!'], friend: ['TEAMWORK!', 'HEY!', 'BONK!'], kiss: ['BETTER!'] },
  gap: 24,        // seconds between two things your partner says
  LINES: {
    fight: ['I cannot see what you are hitting, but I am hitting it too!', 'Whatever it is, it picked the wrong family!', 'I am throwing this on trust!', 'Did I get it? Tell me I got it!', 'Nobody bothers my favourite person! Not even nobody!'],
    kiss: ['Hold still. There. All better.', 'Come here, you are a mess. One kiss, and then back at it.'],
    won: ['Is it gone? We are so good at this!', 'I have no idea what we just beat, but we beat it!'],
  },
};
})();
