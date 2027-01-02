/* cft-spot-data.js (2027-01-02): words and numbers for cft-spot.js (the stage a boss stands on). Only data: the pages outside the game load it too.
   SCOLD: what each boss thinks of you, said before it fights (id as in cft-payback.js REG). Lines are voiced: tools/vo_lines.mjs picks them up. No dashes. */
(function () {
'use strict';
const D = window.CFT_DATA;
D.SPOT = {
  lines: 2,            // how many things it says about you after its hello
  after: 1.3,          // seconds between its last word and its first attack
  near: 7, gone: 34,   // it talks from about this far; walk off further than that and it stops talking
  deaf: 1.6,           // seconds of talking before a hit of yours cuts it short
  grey: 1, wait: 0.5,  // how grey the city goes: in the fight, and while the giant waits to be seen
  dim: 0.4,            // and how much darker everything grey gets
  fade: [1.6, 1.1],    // per second: in, out
  light: { col: 0xffe3b0, k: 0.62, up: 0.35, reach: 3.4, night: 1.6 },   // the small light under its feet: strength, height, reach (times its size)
  mega: { secs: 5.5, grey: 0.85, far: 60 },   // the street giants (cft-camp.js): they only look at you first
  HINT: 'Only talking. Look at it, or hit it to begin!',
  RUDE: ['HOW RUDE!', 'I WAS TALKING!', 'NO MANNERS!'], GO: 'ENOUGH TALK!',
  MEGA: ['*looks you up and down* ... *is not impressed*', '*sniffs at your shoes* ... *wishes it had not*', '*measures you with one claw* ... *giggles*', '*yawns, right in your direction*', '*points at you, then at a small ant* ... *nods*', '*waits for the real hero to turn up*'],
  SCOLD: {
    agent: ['I have read your file. It is mostly skid marks.', 'You drive like somebody who found the keys in a cereal box.', 'You have no cover, no plan, and I see no clean shirt.'],
    king: ['You have feet like boats, and you look where you put neither of them!', 'My smallest gnome has better manners, and he is made of plaster!', 'Look at you. Tall for nothing!'],
    tree: ['You have no roots, little one. It shows.', 'I have grown mushrooms with more sense than you.', 'You are in a hurry. Squirrels are in a hurry. Nobody writes songs about squirrels.'],
    meter: ['Look at that posture! I have seen straighter bananas!', 'You could not stand still for one minute. I know. I timed it.', 'Shoes untied, pockets empty. A disgrace to the pavement!'],
    loo: ['Did you wash your hands? Show me. No. Do not show me.', 'You have the timing of a fire alarm.', 'Your mother taught you to knock. I can hear her sighing from here.'],
    watts: ['You are not very bright. I say that as a lamp.', 'I have lit the way for poets. And now, for you. How the evenings have changed.', 'You fight in the dark and you dress in it too.'],
    duck: ['Is that how you leave the house? In that?', 'You are far too thin to be this much trouble!', 'My youngest is two days old, and he crosses the road better than you!'],
    bin: ['I have seen better outfits in my bottom drawer. It is a bin bag.', 'I know what you throw away. You should eat more vegetables.', 'You have no taste. I have tasted everything, so I would know.'],
    vend: ['You have selected: violence. That item is sold out everywhere but here.', 'I have watched you choose a drink for nine minutes. Nine.', 'Your coins are sticky. I never said anything. I am saying it now.'],
    press: ['You have no patience! I have sixty years of it, and it is all coming out at once!', 'You call that a stance? I have been knocked over by smaller dogs!', 'I have put out fires with more going on upstairs than you!'],
    mayor: ['I have been looked down on by pigeons, and still I think less of you.', 'Nobody will ever make a statue of you. You cannot hold a pose.', 'I gave a speech about people like you. It was short. It was the word no.'],
    belle: ['Darling, that outfit. Was there nobody at home to stop you?', 'You have no rhythm, no range, and you are standing in my light.', 'I have had applause from empty seats with more feeling than you.'],
    chair: ['I have reviewed your performance. I used the small sheet of paper.', 'You have potential. So does a puddle.', 'The board has one question about you. The question is: why?'],
    post: ['You look like a parcel that was sat on! Twice!', 'I have delivered bricks with a better personality!', 'Stand up straight! You are bent! It says do not bend!'],
    judge: ['I have heard your excuses. I was asleep, and I still did not believe them.', 'I find you guilty of that haircut. No. Strike that. The hair is excellent. Guilty of the rest.', 'In all my years, I have never been sat on by anyone so unprepared.'],
    duke: ['You rush, you hurry, you arrive. How common.', 'I have left holes in the road with more depth than you.', 'You would finish a job on the same day. I can tell by your shoes.'],
    spoke: ['No helmet, no bell, no lights! And that is only your personality!', 'The bicycles held a vote about you. It was not close.', 'You go round in circles. I go round in circles. But I get somewhere!'],
    editor: ['I wrote a piece about you once. It was the weather.', 'You are not front page. You are the crossword. On a bad day.', 'There are three mistakes in the way you are standing.'],
    couch: ['You look tired. Just looking at you makes me tired.', 'All that running. And where did it get you? Here. In front of me.', 'I have lost things behind my cushions with more charm than you.'],
    friar: ['You have a lot on your shoulders, my child, and none of it is seasoned.', 'You are undercooked. I say it with love.', 'You eat standing up. I have seen it. I have prayed for you.'],
    ogre: ['You move like somebody else is holding the controller.', 'You skipped the tutorial. Everybody can tell.', 'I have beaten you already. In my head. Nine times. With one hand.'],
    taxman: ['You have lint in your pocket. I have already counted it.', 'I have seen your budget. I had to sit down. Then I had to lie down.', 'You smile like a person who keeps no receipts!'],
  },
};
})();
