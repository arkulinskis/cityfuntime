/* cft-villains-data.js (2027-01-01): words and numbers for cft-villains.js (the Villain Dex: everybody who comes when you wreck the city, how close each one is, what to smash next and where). Only data: the pages outside the game load it too. */
(function () {
'use strict';
const D = window.CFT_DATA;
D.VILLAINS = {
  look: 220,      // so far the gold arrow looks for the next thing to smash (metres)
  houses: 130,    // the same for houses
  again: 1.2,     // seconds between two looks
  nearer: 0.7,    // another one takes over only when it is this much nearer
  // the pictures in villain-faces.webp, 6 in a row, in this order (a new boss: add the picture at the end and its name here)
  FACES: ['agent', 'king', 'tree', 'meter', 'loo', 'watts', 'duck', 'bin', 'vend', 'press', 'mayor', 'belle', 'chair', 'post', 'judge', 'duke', 'spoke', 'editor', 'couch', 'friar', 'ogre', 'tax'],
  // what: one and many of them · where: where they stand
  BOSS: {
    agent: { what: ['parked car', 'parked cars'], where: 'They stand along nearly every street.' },
    king: { what: ['garden gnome', 'garden gnomes'], where: 'Gangs of them stand on grass, in parks and at playgrounds. A few are on the pavement.' },
    tree: { what: ['tree', 'trees'], where: 'Parks and green streets.' },
    meter: { what: ['parking meter', 'parking meters'], where: 'Right at the kerb, in streets with parked cars.' },
    loo: { what: ['portable toilet', 'portable toilets'], where: 'Parks, sports fields and squares.' },
    watts: { what: ['street lamp', 'street lamps'], where: 'Along every bigger street.' },
    duck: { what: ['giant duck', 'giant ducks'], where: 'Playgrounds, parks and beaches.' },
    bin: { what: ['bin or rubbish bag', 'bins and rubbish bags'], where: 'On every pavement.' },
    vend: { what: ['vending machine', 'vending machines'], where: 'On pavements and squares.' },
    press: { what: ['fire hydrant', 'fire hydrants'], where: 'At the kerb, near street corners.' },
    mayor: { what: ['statue', 'statues'], where: 'Squares and parks first, pavements too.' },
    belle: { what: ['house', 'houses'], where: 'Everywhere. Keep hitting one: when the cracks glow, it is nearly down.' },
    chair: { what: ['sandwich board', 'sandwich boards'], where: 'On the pavement, in streets with shops.' },
    post: { what: ['mailbox', 'mailboxes'], where: 'On pavements, here and there.' },
    judge: { what: ['bench', 'benches'], where: 'Parks and squares.' },
    duke: { what: ['cone, barrier or bollard', 'cones, barriers and bollards'], where: 'On pavements and where the road is closed.' },
    spoke: { what: ['bike', 'bikes'], where: 'At the kerb, locked to a rack.' },
    editor: { what: ['newspaper box', 'newspaper boxes'], where: 'At the kerb, in busy streets.' },
    couch: { what: ['couch', 'couches'], where: 'Somebody always leaves one on the pavement.' },
    friar: { what: ['café table, food truck or snack stand', 'café tables, food trucks and snack stands'], where: 'Squares, pavements with cafés, and picnics in the park.' },
    ogre: { what: ['power cabinet or arcade sign', 'power cabinets and arcade signs'], where: 'The grey boxes at the kerb.' },
  },
  // the presents of the first three (the others: won[1] of each boss)
  WON: {
    agent: 'Cars do not blow up any more. They bounce.',
    king: 'Press G: the gnomes charge at the nearest figments.',
    tree: 'In daylight, outside, your health comes back faster.',
  },
  T: {
    head: 'Every one of them loves one thing in this city. Smash enough of it, go to sleep, and they come for you. Beat them and you keep a present.',
    all: 'You beat every one of them. The city is yours. What is left of it.',
    next: '👉 Next one to call', here: '⚔️ Out looking for you', due: '😴 Waiting for you to sleep', won: '🏆 Beaten', some: 'Somebody',
    smash: 'Smash {n} more {what}', dueD: 'You have smashed enough. Go to bed (or nap on a bench at night). About a minute after you wake up, they are here.',
    dueN: 'They come one at a time, one for every sleep.', onD: 'You have met, and it is not settled. They come back for you.', night: 'Only comes after dark, from eight in the evening.',
    hunt: '🎯 Show me where', stop: '✋ Stop looking', goal: 'Smash {what}', look: 'Look for {what}', sub: '{n} more and somebody comes for you', none: 'No {what} near here. {where} The arrow shows one as soon as you get close.',
    found: '🎯 Follow the arrow to the nearest {what}.', present: '🎁 The present: ', keep: '🎁 You keep: ', how: '💡 How to win: ',
    tax: 'Carry {$} in your pocket and he comes to collect half.', taxNo: 'Rather not meet him? Put your money in the bank, invest it or give some away before you carry that much.', taxOn: 'He is on his way to you.',
    city: '🎭 And the ones who want the whole city', cityD: 'They do not wait for you to smash anything. They take over streets, one story at a time.', cityB: 'Open Takeovers',
  },
};
})();
