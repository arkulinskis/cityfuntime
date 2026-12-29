// The city in blocks (2026-12-29). The user: "smartly separate them by block. Like each block has its bad guys. The open domain
// characters have their own block too. The starting game learning mechanics has its own block. That will give the user a reason to
// travel from block to block by metro and liberate those ... the main game has Maslow's pyramid, and then all the bad guy blocks as
// DLCs ... make sure the bad guys from other blocks do have an introduction in the main block."
// Your own 2 km block = learning the game + the main story (the five needs). The eight blocks round it have one story each. The
// first mission of every story is played at home and ends with an invitation and a metro ticket; the rest is played over there.
// Loaded after every other data file: it sorts missions that exist already (m.blk = the block's id; none = home) and frees them from
// needing another story first. Machinery: cft-blocks.js (G.blocks). The words of the stories stay in their own files.
//   id, side (D.STORY.SIDES, takes streets), ch (chapter), n (name of the block), e, col, tint, tease (before the invitation),
//   hello (the first time you walk in), intro (the mission at home), after / lvl (when it comes), stage (of the five needs),
//   side missions that moved here (`more`), invite = [who, lines] said right after the intro mission's work is done
(function () {
'use strict';
const D = window.CFT_DATA;
if (!D || !D.STORY || !D.SUPER || D.BLOCKS) return;

const BL = D.BLOCKS = {
  HOME: { id: 'home', n: 'Your Block', e: '🏠', col: '#ffc21f' },
  LIST: [
    { id: 'fine', side: 'fine', ch: 11, n: 'The Quiet Quarter', e: '🤍', col: '#d9ccb4', tint: [1.08, 0.95, 0.76, 0.32], who: 'Fine, Inc.',
      tease: 'It is very quiet over here. Even the pigeons are whispering.', hello: 'Everything here has been approved, folded and turned down. The music shops are open. They sell silence, by the metre.',
      intro: 'f1', after: ['c1-sleep'], lvl: 2, stage: 1, more: ['s-mime', 's-zoe-flyers', 's-zoe-opener', 's-zoe-melody', 's-glitter', 's-night-owl'],
      invite: ['fine', ['You have pulled down three sheets. We have more sheets. We have a whole block of them.', 'Our head office is one stop away. It has a lift that apologises.', 'Here is a metro ticket. Do come. Or don\'t. We would be equally fine.']] },
    { id: 'book', ch: 15, n: 'The Loose Pages', e: '📖', col: '#b08a4a', tint: [1.18, 0.98, 0.7, 0.3], who: 'The Runaway Book',
      tease: 'There are wet footprints on this street, and they are made of ink.', hello: 'Everybody who fell out of the book landed here. Mind the ink. It has opinions.',
      intro: 'tl-alice', after: ['c1-rosa'], lvl: 2, stage: 1, more: ['s-prof-quiz', 's-prof-overdue', 's-prof-field', 's-prof-final', 's-museum'],
      invite: ['alice', ['The others ran that way, one block over. I\'d have gone after them, but I was the size of a teaspoon at the time.', 'Somebody gave me two metro tickets. They are return tickets. I do hope that means something.']] },
    { id: 'odd', ch: 19, n: 'Vending Heights', e: '🥤', col: '#4dc3e8', tint: [0.8, 1.08, 1.25, 0.28], who: 'The Odd Machines',
      tease: 'Something hums behind the bins here. It stops when you listen.', hello: 'The machines moved here for the bins. There are seven more cans in this block, and seven new ways to miss them.',
      intro: 'o1', after: ['c1-coffee'], lvl: 2, stage: 1, more: ['s-ufo', 's-magnet', 's-moon', 's-sockbaron', 's-decaf'],
      invite: ['machine', ['I am moving. One stop down the line. The bins are better there.', 'There are seven more cans. You will have to find me first. I am shy, and I have wheels.', 'Take this metro ticket. It was returned by a man who decided to stay home. He is very happy.']] },
    { id: 'care', side: 'care', ch: 16, n: 'The Safe Zone', e: '🦺', col: '#ff7a1a', tint: [1.5, 0.78, 0.3, 0.26], who: 'The Department of Careful',
      tease: 'There is a cone at this corner. Behind it is a smaller cone, in case.', hello: 'Nobody has fallen over here for eleven days. Nobody has stood up, either.',
      intro: 'k1', after: ['c3-kai'], lvl: 4, stage: 3, more: ['s-banana', 's-keys', 's-kai-spots', 's-kai-trick', 's-unhinged', 's-demolition', 's-mega'],
      invite: ['careful', ['You knocked them over. That is fine. I am calm. I have only written it down four times.', 'One block over, there are rails on the rails. You should see it. Slowly.', 'Here is your metro ticket. Hold the handrail. Then hold the other handrail.']] },
    { id: 'club', side: 'club', ch: 13, n: 'Ten to Seven', e: '🌇', col: '#ff9a7a', tint: [1.5, 0.76, 0.76, 0.28], who: 'The Snail and the Evergreen Club',
      tease: 'It is ten to seven here. It was ten to seven an hour ago.', hello: 'Everybody here is thirty-four and a half. The gym never closes, and neither does the evening.',
      intro: 's1', after: ['c2-room'], lvl: 3, stage: 3, more: ['s-pigeons', 's-kim-iron', 's-kim-5k', 's-kim-intervals', 's-early-bird', 's-kim-marathon', 's-kim-gym', 's-gym'],
      invite: ['snail', ['I am moving house. One stop down the line. It will take me until Thursday.', 'There is a doctor over there who would like me in a jar. She is very friendly. I would keep an eye on the friendly.', 'I bought you a metro ticket. It is a little bit wet.']] },
    { id: 'star', side: 'star', ch: 12, n: 'The Set', e: '🌟', col: '#ffc21f', tint: [1.5, 1.08, 0.3, 0.24], who: 'The Main Character',
      tease: 'Every lamp on this street is pointing at an empty spot. It is shaped a lot like you.', hello: 'Quiet on set! This whole block is about you. You are played by somebody else.',
      intro: 'h1', after: ['c4-jay'], lvl: 5, stage: 4, more: ['s-noor-pigeon', 's-noor-night', 's-noor-water', 's-noor-tour', 's-leaves', 's-cinema', 's-heartthrob'],
      invite: ['star', ['I\'ve got my own block now! There\'s a camera on every corner. They all know my good side. It\'s all of them.', 'Come and watch! I put a metro ticket in your pocket. I was you at the time.']] },
    { id: 'green', side: 'green', ch: 17, n: 'The Other Side', e: '🌱', col: '#3fbf3f', tint: [0.55, 1.35, 0.4, 0.26], who: 'Greener & Greener',
      tease: 'The grass is very green over here. It squeaks when you step on it.', hello: 'Every window here looks at a nicer window. You already wish you lived opposite.',
      intro: 'g1', after: ['c5-meet'], lvl: 6, stage: 4, more: ['s-names', 's-benny-donut', 's-benny-critic', 's-benny-poutine', 's-tomas-lesson', 's-parking', 's-priya-network'],
      invite: ['gwen', ['You rolled it UP! That was only the sample, darling. The real one is a whole block.', 'It\'s one stop away, just across from here. Everything is just across from here. That\'s the business.', 'Here\'s your metro ticket. Mine\'s a window seat.']] },
    { id: 'buzz', side: 'buzz', ch: 18, n: 'Full Signal', e: '🔔', col: '#a259ff', tint: [0.95, 0.6, 1.5, 0.28], who: 'Buzz',
      tease: 'Your phone just buzzed. It says "you are here". You knew that.', hello: 'Hey! You\'re here! Everybody has been told! Nobody has looked up!',
      intro: 'b1', after: ['c4-crew'], lvl: 6, stage: 4, more: ['s-jay-loot', 's-jay-battery', 's-stickers', 's-eggs', 's-prank-war', 's-brainrot', 's-brainrot2'],
      invite: ['buddy', ['Hey! You unplugged three! That\'s okay! I\'ve got four hundred more, one stop away! It\'s ALL poles!', 'I sent you a metro ticket. Did you get it? I sent it again. Did you get it?', 'They announce the stop! They announce it the whole way there!']] },
  ],
  BACK: 'You are done here for now. The metro takes you home, or to somebody else\'s block.',
  JOBS: 5,          // a block without a story: do this many odd jobs in it (the share below of them is enough) for its green
};
BL.byId = {}; for (const b of BL.LIST) BL.byId[b.id] = b;

const MI = {}; for (const m of D.MISSIONS) MI[m.id] = m;
for (const b of BL.LIST) {
  const line = D.MISSIONS.filter(m => m.ch === b.ch && m.id !== 'end' && m.id !== 'party'), first = MI[b.intro];
  if (!first) { b.off = true; b.line = []; b.more = []; continue; }   // its words are not loaded (tools), or not on this site
  b.line = line.filter(m => m !== first).map(m => m.id); b.more = b.more.filter(id => MI[id]);
  const mine = new Set(b.line.concat(b.more, b.intro));
  first.req = Object.assign({}, first.req, { m: b.after.slice(), lvl: b.lvl });
  if (D.LIFE) D.LIFE.AT[b.intro] = b.stage;
  first.steps.push({ do: 'choice', who: b.invite[0], at: 'here', text: 'An invitation ' + b.e, say: b.invite[1], ticket: b.id });
  for (const id of b.line.concat(b.more)) {   // nothing here waits for another story: only for the invitation and what comes before it in this block
    const m = MI[id], r = Object.assign({}, m.req); r.m = (r.m || []).filter(q => mine.has(q)); if (!r.m.length) r.m = [b.intro];
    m.req = r; m.blk = b.id;
  }
  for (const id of b.more) { MI[id].ch = b.ch; MI[id].extra = true; }   // the people of the neighbourhood, over there: in this block's chapter
}
// Rosa has more than one oven
const say = (id, l) => { if (MI[id]) MI[id].intro = [l].concat(MI[id].intro); };
say('s3', 'You found my other oven! I come here on Wednesdays, for the peace. There is no peace.');
say('k2', 'Yes, I bake here, too. One oven is a shop. Two ovens is a family.');
say('g3', 'This is my little shop on the other side. I only wanted to see what my bread looks like from here.');
if (MI['s-intern']) MI['s-intern'].req.m = ['s-smooth'];
for (const id of ['end', 'party']) if (MI[id] && D.LIFE) D.LIFE.AT[id] = 1;   // everybody at one table: at home, as soon as three stories are over
if (D.CAMPAIGN && MI['s-smooth']) MI['s-smooth'].req = Object.assign({ m: ['c1-couch'] }, MI['s-smooth'].req);
const LISTS = {};
BL.ofBlock = id => LISTS[id] || (LISTS[id] = D.MISSIONS.filter(m => (m.blk || 'home') === id).map(m => m.id));
})();
