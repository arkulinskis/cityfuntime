/* cft-bank-data.js (2027-01-01): words and numbers for cft-bank.js (where every dollar you earn goes: pocket, savings, investments, Nonna Rosa's kitchen). Only data: the pages outside the game load it too. */
(function () {
'use strict';
const D = window.CFT_DATA;
D.BANK = {
  shares: [0, 10, 25, 50],      // % of everything you earn that can go by itself into savings, and into investments
  interest: 0.01,               // savings, a day
  // investments: a day is good with chance `up`. Good days and bad days lie between these; over a long time about 2 % a day, never safe
  fund: { up: 0.64, good: [0.01, 0.08], bad: [-0.06, -0.005], keep: 14, min: 10 },   // keep: so many days are drawn; min: less than that is not worth a headline
  news: {
    good: ['Pigeons discover bread futures', 'Somebody found the other sock', 'Lemonade sales up, nobody knows why', 'Nonna Rosa said one nice thing about money', 'Every bus was on time for eleven minutes', 'The moon looked expensive last night', 'Local goose invests everything in ponds', 'Cheese is having a wonderful week'],
    bad: ['Banana prices slip', 'The chief economist is hiding under a desk', 'Somebody opened an umbrella indoors', 'Market closed early to look for its keys', 'Bubble company turns out to be a bubble', 'Nobody bought a tuba today', 'An analyst sneezed and everybody sold', 'The chart was held upside down until noon'],
  },
};
})();
