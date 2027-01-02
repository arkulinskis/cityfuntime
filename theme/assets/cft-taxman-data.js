/* cft-taxman-data.js (2026-12-31): words and numbers for cft-taxman.js (the tax man: a boss for every million you earn, and half your money
   if he wins). Only data: the pages outside the game load it too.
   Every line in LINES is spoken by 'taxman' (same shape as D.GRUDGE.BOSS.x.LINES: {kind: [line, ...]}); a changed line needs a new recording.
   Rules: PG, unhinged about paperwork, pennies and joy being taxable; made up, no real office, country or logo; no "Name: " at the start of
   a line, no dashes; nobody is ever killed. */
(function () {
'use strict';
const D = window.CFT_DATA;
D.TAXMAN = {
  // ---- when he comes. The million that counts is the highest you ever carried (pocket only): save.taxman.paid = how many are settled
  million: 1000000,
  rest: 10,            // you beat him: he stays away until you have so many millions more than the most you had then (the user, 2027-01-01)
  savings: false,      // only the cash you carry counts and is halved (true: the bank too, as until 2027-01-01)
  notice: 150,         // (75 until 2027-01-01: now there is time to walk to a bank) seconds from the first letter to "he is here" (play time)
  again: 25,           // the same when you left the game in the middle of the fight
  countdown: 10,       // the last seconds are counted on the screen
  patience: 150,       // so long he waits for a fitting moment (not driving, no mission step running); after that he comes anyway, as soon as you can stand
  // ---- how strong. n = which million this is (1, 2, 3 ...)
  atk: 0.21, atkMore: 0.02, atkMost: 0.31,    // share of your full health a hit costs, + per further million, at most
  pierce: 0.8,                                // so much of your armour he ignores
  hits: 14, hitsMore: 2, hitsMost: 20,        // good hits for a third of his health, + per further million, at most
  quick: 0.16,                                // he winds up this much faster at level `quickAt` (nothing at level 1)
  quickAt: 400,
  gear: { most: 40, add: 1 },                 // the better your weapon, the deeper it bites: `most` x bare hands = (1 + add) x the slice of him
  shot: 0.7,                                  // what a shot is worth next to a blow
  // he is only at full strength until he has won or lost once (save.taxman.lost + .won): then you know his routine. All of it stays in the save
  known: { hits: 12, hitsLess: 1.5, hitsMin: 7, atk: 0.17, atkLess: 0.015, atkMin: 0.12, open: [4.2, 6], pierce: 0.5, quick: 0.5, refund: 0.6,   // Less: for every further time he beat you
    hitsWon: 1, atkWon: 0.015,                // and a little harder again for every time you beat him
    intro: 'You know this routine now, and he is out of surprises: he hits softer, his ink runs out for longer, and good weapons bite deep.' },
  // giving it away (mission s-charity, Nonna Rosa's kitchen): at a bank or a community centre. Her order takes everything you earn from then on (cft-bank.js)
  give: { slack: 25000, happy: [[1, 1], [1000, 3], [100000, 8]] },
  refund: 0.35,                               // your health back when a phase is over: a tax refund
  deduct: 6,                                  // seconds a deduction (your weapon, or half your size) lasts
  // ---- what it costs, what it pays
  take: 0.5,                                  // of your money, when he wins
  wake: 0.6,                                  // the health you go on with then
  reward: 100000, rewardMore: 25000,          // cash when you win, + per further million
  xp: [900, 90],                              // + per level
  free: { days: 3, interest: 5 },             // "tax free" after a win: so many game days your savings earn this many times the interest
  // his present for good: every `cd` seconds your next hit on a figment brings down a stamp as big as a car
  stamp: { cd: 9, cdLess: 1, cdMin: 5, r: 4.2, share: 0.55, big: 0.08 },
  t: {   // the row cft-payback.js reads (like D.GRUDGE.BOSS.x)
    n: 'Mr. Cuthbert Decimal, the Tax Man', short: 'The Tax Man', e: '🧾', chip: '🧾', from: 'Office of Everything You Have', after: 1e9, warn: [], WARN: [],
    open: [3, 4.8], speed: 7.4, near: 6.5, far: 30, rest: 0.45, back: 60, atk: 0.21, hits: 9,
    tag: '💥 OUT OF INK! HIT HIM!', intro: 'You made a million. He would like half. Dodge the whole routine: when his ink runs out, hit him with everything.',
    won: ['✅ PAID IN FULL!', 'Every few seconds your hit now brings down a giant stamp, and for three days your savings grow five times as fast.'],
    TONK: ['DEDUCTIBLE!', 'NOT IN MY BOOKS!', 'WRONG FORM!', 'FILED!', 'EXEMPT!'], HIT: ['REFUND!', 'KA-CHING!', 'AUDIT THIS!', 'WRITE THAT OFF!', 'RECEIPT PLEASE!', 'NET LOSS!'],
    // the order of his attacks, per phase. After the last one: phase 1 he is out of ink; 2 and 3 he splits "in triplicate" first
    SEQ: [['stamps', 'blades', 'whip', 'spotlight', 'stamps'], ['deduct', 'cage', 'digits', 'hole', 'whip', 'stamps'], ['tornado', 'blades', 'compound', 'hole', 'digits', 'cage', 'stamps']],
    HINT: { idle: 'Dodge until his ink runs out!', stamps: 'Red: keep moving, a stamp for every step!', blades: 'Stand between the blades. They come back!', whip: 'Blue: jump over the receipt!', spotlight: 'Run! Do not let the light count you!',
      deduct: 'Stand between the minus signs!', cage: 'Orange: run out of the red tape!', digits: 'Red: out of the line, again and again!', hole: 'Run away from the briefcase!', tornado: 'Lead the whirlwind into him!', compound: 'Smash the coins before they double!', triple: 'Two are only paper! Hit the real one!', caged: 'Hit the red tape, quickly!' },
    LINES: {
      hello: ['Good day! Cuthbert Decimal, Office of Everything You Have. Congratulations on your million. I have come to visit my half.'],
      again: ['You left in the middle of a form! Nobody leaves in the middle of a form!', 'I kept your place. I keep everything.'],
      catchup: ['Running is exercise, and exercise is a taxable benefit!', 'I know where you live. You wrote it in box four!', 'Every step you take is a business trip!', 'There is no abroad! I checked!'],
      ride: ['A vehicle! Is that a luxury item? Everything is a luxury item!'],
      roof: ['A roof terrace? You did not declare a roof terrace!'],
      stamps: ['Overdue! Overdue! Over you!', 'I have been licking stamps since Tuesday!', 'Stamp, stamp, stamp! Mummy, look at me!', 'This one is for the ink shortage!'],
      blades: ['Twenty per cent off! Off your hair!', 'Percentages! Fresh from the grinder!', 'I sharpen them on orphaned decimals!'],
      whip: ['May I have a receipt for that? I may!', 'It has all your sandwiches on it!', 'Itemised! Every! Single! Biscuit!'],
      spotlight: ['An audit light! Dance, little ledger, dance!', 'What is in your pockets? What is in your other pockets?', 'I saw a smile! Smiles are income!'],
      deduct: ['Deduction!', 'I am taking that off! And that! And that!', 'Let us round you down!'],
      cage: ['Red tape! I knit it myself!', 'You are being processed! Please hold! Please hold yourself!'],
      digits: ['Carry the one! Carry it to the hospital wing!', 'My calculator walks now. I did not ask it to.', 'Seven! Four! Nine! Nine! Nine!'],
      hole: ['In you go! There is room next to my lunch!', 'My briefcase is hungry, and it only eats net worth!', 'Do not look into it. It asks for forms.'],
      tornado: ['Release the paperwork!', 'Form nine! Form ninety! Form nine hundred!', 'Mind the wind! I have not stapled it!'],
      compound: ['Compound interest! Look at them breed!', 'Money makes money makes money makes me giggle!'],
      triple: ['In triplicate!', 'Sign here, here, and me!', 'White copy, pink copy, and yours truly!'],
      covered: ['You cannot hit me. You have not filled in the hitting form!', 'Objection noted, folded, and eaten!', 'I am tax exempt! I exempted me!'],
      open: ['No! My ink! I am out of ink!', 'Who moved my decimal point?', 'My pen! We were engaged!', 'I cannot count! What comes after two?'],
      phase: ['You made me lose count. Now I must start again from the beginning of money!', 'I tax the rain! I tax the giggles! I tax the space between your toes!'],
      ouch: ['Ow! My bottom line!', 'That was my writing arm!', 'My lovely round figures!', 'You dented my integrity! It was a rental!', 'I felt that in my third decimal!'],
      smash: ['My babies! They had nearly become a yacht!'],
      own: ['My own forms! They turned on me!'],
      flee: ['You may go. Your shadow stays. It is collateral!'],
      won: ['Half for you, half for me. I love sharing. I cry every time.'],
      saw: ['Now hold still. This is the part I do for pleasure.'],
      half: ['Look at it sparkle! It never even knew it was yours!'],
      receipt: ['Sign here. And here. And smile, that will be extra.'],
      bye: ['Lovely doing business with you. See you at the next million. Unless you give it to charity first. Then I may not touch it. I hate that rule.'],
      avoid: ['Good news! I am coming for your million. Bad news, for me: if you give it to charity before I land, I may not touch a penny. Any bank takes it. Please do not do that.'],
      lost: ['Paid? In full? Nobody has ever paid in full. What do I do with my hands now?'],
      deal: ['Take my stamp. And three days without me. I shall lie in a meadow and count nothing. Perhaps one flower.'],
    } },
  // what is written, not spoken
  NOTICE: [
    ['📨 A letter from the sky', 'It says: "Congratulations on your million. We are so happy for us. P.S. Money you give to charity I may not touch. Any bank takes it. Please do not." Signed, the Tax Man.'],
    ['📮 Second notice', 'It says: "I am putting on my good hat." Give what is over your million to charity, or put it in the bank, and he turns round.'],
    ['🧾 FINAL NOTICE', 'It says: "Look up."'],
  ],
  BACK: ['🧾 Unfinished business', 'The Tax Man has kept your place. He is on his way back.'],
  RECEIPT: { head: 'OFFICE OF EVERYTHING YOU HAVE', no: 'Receipt no. ', rows: ['BEFORE', 'TAKEN', 'LEFT'], extras: [['Smiling in public', 0], ['Use of the pavement', 0], ['One sunset, partly cloudy', 0], ['Breathing, both ways', 0]], incl: 'included',
    foot: 'Your things and your homes are still yours. So is everything in the bank: he only counts your pocket. He comes back when you carry your next million. To keep him away, use the bank: savings, investments, or Nonna Rosa\'s kitchen.', beat: 'You know his routine now. Next time he can be beaten.', btn: 'I acknowledge this' },
};
D.RPG.ACH.push(
  { id: 'taxman1', cat: 'Monsters', e: '🧾', n: 'Paid in Full', d: 'Beat the Tax Man', k: 'taxdown', c: 1, pts: 50, title: 'the Untaxable' },
  { id: 'giver1', cat: 'People', e: '🍲', n: 'Lighter Pockets', d: 'Give $100,000 to the kitchen', k: 'given', c: 100000, pts: 25 },
  { id: 'giver2', cat: 'People', e: '🫶', n: 'A Million, Elsewhere', d: 'Give $1,000,000 to the kitchen', k: 'given', c: 1000000, pts: 50, title: 'the Generous' },
  { id: 'taxman3', cat: 'Monsters', e: '🎩', n: 'Three Good Hats', d: 'Beat the Tax Man at three different millions', k: 'taxdown', c: 3, pts: 100, title: 'the Loophole' },
);
})();
