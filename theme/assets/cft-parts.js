/* cft-parts.js (2026-12-30): every part of the game that plugs into the rules object G, in one table. cft-game.js hands it the wheel:

     G.parts = CFTParts.run(G, api)   attaches all of them, in the order of LIST
     G.parts.tick(dt, paused, busy)   once per step, in the same order (a row with `before` runs earlier)
     G.parts.markers(tag)             their pins on the maps
     G.parts.destroy()                in the opposite order
     G.parts.call('learn', 'tick', dt)   one part by name, for the few that run at a moment of their own
     G.hook('onSmash', fn)            listen to something the world does (W.on...) next to whoever listens already
     G.parts.broken                   what went wrong: {part, what, times}; also in the play-test panel's note info

   A NEW PART = one row here (or let `python tools/new_part.py <name> "<what it is>"` do everything). Nothing in cft-game.js changes.
   A part that throws is reported once as "PART <name>" (console, note info) and the others go on: before, one mistake in
   the first part stopped all those behind it, every frame. Every test fails on such a line (console.error); on a player's
   device it also goes to the admin error list.

   A row: name    G.<name>
          is      the global its file sets, with attach(G, api)
          needs   parts it can't do without (attached earlier); data: tables of D it can't do without
          tick    'play'  tick(dt, true while a menu is open or a scene runs)     'menu'  tick(dt, true while a menu is open)
                  'zero'  tick(0 while a menu is open or a scene runs)            'zeroMenu'  tick(0 while a menu is open)
                  'always'  tick(dt)                                              none: no tick, or somebody else calls it
          before  tick before that part instead of at its place in the list
          pins    it has markers(list): the kind of its pins on the big map (cft-ui.js MAP_KINDS), true = none, or pin => kind
          forget  G.<name> is null again after destroy: others ask whether it is there

   CFTParts.tools(G) = the little helpers every part used to write again (see there). */
(function () {
'use strict';
const LIST = [
  { name: 'fun', is: 'CFTFun', tick: 'play', pins: 'keep' },                                  // street life, fights
  { name: 'rpg', is: 'CFTRpg', tick: 'play' },                                                // loot, talents, achievements
  { name: 'hero', is: 'CFTHero', tick: 'play' },                                              // praise, outposts (its pins lie under the places: cft-ui.js)
  { name: 'chaos', is: 'CFTChaos', needs: 'fun', tick: 'play', pins: 'secret' },              // toys, shooters, critters
  { name: 'camp', is: 'CFTCamp', needs: 'fun', tick: 'play', pins: m => m.edge ? 'keep' : m.emoji === '🔥' ? 'fight' : m.kind || 'secret' },   // the campaign; a MEGA always shows
  { name: 'wild', is: 'CFTWild', needs: 'fun', tick: 'play', pins: 'secret' },                // wind, water, climbing
  { name: 'finder', is: 'CFTFinder', tick: 'menu', pins: 'keep' },                            // Rex, the sniffer dog you rent
  { name: 'jokes', is: 'CFTJokes', tick: 'zeroMenu', before: 'finder' },                      // a voice from above between two things to collect
  { name: 'snag', is: 'CFTSnag', needs: 'fun', tick: 'play' },                                // small games round the things you collect
  { name: 'voices', is: 'CFTVoices', tick: 'always' },                                        // people talk out loud
  { name: 'roofs', is: 'CFTRoofs', needs: 'fun', tick: 'play', pins: 'secret' },              // weird rooftops
  { name: 'moves', is: 'CFTMoves', needs: 'fun', tick: 'zero' },                              // attack patterns + what they draw on the ground
  { name: 'foes', is: 'CFTFoes', needs: 'fun', data: 'FOES', tick: 'always' },                // which figments you meet, sizes, colours
  { name: 'wacky', is: 'CFTWacky', needs: 'chaos', tick: 'play', pins: 'keep' },              // wacky street events (24: cft-wacky.js + cft-weird.js)
  { name: 'aim', is: 'CFTAim', needs: 'fun', tick: 'play', pins: 'secret' },                  // aiming, weapon choice, web
  { name: 'blocks', is: 'CFTBlocks', needs: 'fun', data: 'BLOCKS', tick: 'play', pins: 'keep' },   // which story lives in which 2 km block
  { name: 'color', is: 'CFTColor', needs: 'fun', tick: 'play' },                              // squares that start grey
  { name: 'story', is: 'CFTStory', needs: 'color', data: 'STORY', tick: 'play', pins: 'fight', forget: true },   // the villains
  { name: 'payback', is: 'CFTPayback', needs: 'story moves', data: 'PAYBACK', tick: 'play', before: 'foes' },    // the insurance man, the gnome king (pins: like hero)
  { name: 'focus', is: 'CFTFocus', needs: 'aim', data: 'FOCUS', tick: 'always', before: 'foes' },   // time stops while you aim
  { name: 'partner', is: 'CFTPartner', data: 'SWEET', tick: 'play', before: 'foes' },         // what your sweetheart says about it all
  { name: 'super', is: 'CFTSuper', needs: 'fun', data: 'SUPER', tick: 'play' },               // super powers from odd cans
  { name: 'rogues', is: 'CFTRogues', needs: 'story', data: 'SUPER' },                         // three more villains: adds to G.story, no G.rogues
  { name: 'surprise', is: 'CFTSurprise', needs: 'fun', data: 'SURPRISE', tick: 'play' },      // small things that just happen
  { name: 'inside', is: 'CFTInside' },                                                        // rooms inside buildings (drawn by cft-game frame)
  { name: 'cinema', is: 'CFTCinema', needs: 'inside', tick: 'play', pins: 'keep' },           // the cinemas
  { name: 'home', is: 'CFTHome', needs: 'inside' },                                           // your homes from the inside
  { name: 'tale', is: 'CFTTale', needs: 'story', data: 'TALE', tick: 'play', forget: true },  // The Runaway Book
  { name: 'life', is: 'CFTLife', needs: 'camp', data: 'LIFE', tick: 'play', before: 'blocks', forget: true },    // the five needs
  { name: 'stunt', is: 'CFTStunt', needs: 'fun', tick: 'play', pins: 'move' },                // car tricks and courses
  { name: 'wreck', is: 'CFTWreck', needs: 'fun', tick: 'menu', before: 'build' },             // knocking buildings down
  { name: 'house', is: 'CFTHouse', needs: 'aim wreck', tick: 'play', pins: true },            // the house gun + telekinesis
  { name: 'babies', is: 'CFTBabies', needs: 'fun', tick: 'play', pins: true, before: 'house' },   // baby minions
  { name: 'build', is: 'CFTBuild', needs: 'aim', tick: 'play', pins: true },                  // building things, your rooftop base
  { name: 'show', is: 'CFTShow' },                                                            // the big scenes (cft-cine.js runs them)
  { name: 'dance', is: 'CFTDance' },                                                          // the arrow game (ticks after the camera: cft-game updateArrow)
  { name: 'learn', is: 'CFTLearn' },                                                          // lessons instead of the music (ticks before it: cft-game tick)
  { name: 'cine', is: 'CFTCine' },                                                            // voiced scenes
  { name: 'doing', is: 'CFTDoing', data: 'DOING', tick: 'play' },   // What missions talk about, seen: what you carry, hand over, eat, push and put down
  { name: 'family', is: 'CFTFamily', needs: 'fun', data: 'FAMILY', tick: 'play' },   // Your family and pets help you in a fight
  { name: 'grudge', is: 'CFTGrudge', needs: 'payback', data: 'GRUDGE', tick: 'play' },   // Eight more bosses you call by smashing things, and what they give you
  { name: 'club', is: 'CFTClub', needs: 'inside', data: 'CLUB', tick: 'play', pins: 'keep' },   // Dance clubs around the city: walk in, dance with falling arrows
  { name: 'taxman', is: 'CFTTaxman', needs: 'payback', data: 'TAXMAN', tick: 'play', pins: 'keep' },   // The tax man: a boss for every million you earn, and half your money if he wins
  { name: 'encore', is: 'CFTEncore', needs: 'story', data: 'ENCORE', tick: 'play' },   // Second helpings of the six villains and the quiet last chapter: the missions between and after, and what you do in them
  { name: 'rubble', is: 'CFTRubble', needs: 'payback grudge', data: 'RUBBLE', tick: 'play' },   // Ten bosses that come when you wreck the city, and what they give you
  { name: 'rest', is: 'CFTRest', needs: 'payback', data: 'REST', tick: 'play' },   // Sleep: how tired you are, one boss per sleep, what comes back when you beat its boss, and who whispers how to beat it
  { name: 'bank', is: 'CFTBank', data: 'BANK', tick: 'play' },   // Where every dollar you earn goes: pocket, savings, investments, Nonna Rosa's kitchen
  { name: 'villains', is: 'CFTVillains', needs: 'payback', data: 'VILLAINS', tick: 'play' },   // The villain dex: everybody who comes when you wreck the city, how close each one is, what to smash next and where
  { name: 'tower', is: 'CFTTower', needs: 'story', data: 'TOWER', tick: 'play', pins: 'keep' },   // The Tower: every achievement you earned is a floor you can buy (mission, free placing, elevator)
  { name: 'parade', is: 'CFTParade', needs: 'payback tower', data: 'PARADE', tick: 'play' },   // Parades: ten million turns a beaten villain into a real parade (party planner mission, floats, your partner sees it)
  { name: 'spot', is: 'CFTSpot', needs: 'payback', data: 'SPOT', tick: 'play' },   // The stage a boss stands on: the city goes grey and dim, a small light comes on under its feet, and it tells you what it thinks of you before it fights
  // new parts go here (tools/new_part.py)
  { name: 'city', is: 'CFTCity', tick: 'menu', before: 'roofs' },                             // the sounds of the city; attached late: it listens to what the others hook
  { name: 'debug', is: 'CFTDebug' },                                                          // the play-test panel (?debug=1)
];

function run(G, api) {
  const D = G.D, on = [], ticks = [], broken = [], words = s => (s ? s.split(' ') : []);
  const oops = (part, what, e) => {
    const msg = what + ': ' + ((e && e.message) || e), b = broken.find(q => q.part === part && q.what === msg);
    if (b) { b.times++; return; }
    broken.push({ part, what: msg, times: 1 });
    console.error('PART ' + part + ' ' + msg, (e && e.stack) || '');
    // the admin error list (server_code/AppStatus.py): the engine's own errors never reached it. The first five of a visit, no player data
    if (broken.length <= 5 && window.CFT && window.CFT.api) window.CFT.api('log_client_error', ['PART ' + part, msg.slice(0, 1000), String((e && e.stack) || '').slice(0, 4000), location.pathname + location.hash], true).catch(() => {});
  };
  const call = (name, fn, ...a) => { const o = G[name]; if (!o || !o[fn]) return undefined; try { return o[fn](...a); } catch (e) { oops(name, fn, e); } };
  // The world tells one listener per event (W.onSmash = ...). This puts yours behind the one that is there; what yours returns counts, if anything.
  G.hook = function (event, fn, who) {
    const W = G.W, prev = W[event];
    W[event] = function (...a) { const r = prev ? prev.apply(this, a) : undefined; let mine; try { mine = fn.apply(this, a); } catch (e) { oops(who || event, event, e); } return mine === undefined ? r : mine; };
  };
  for (const r of LIST) {
    const X = window[r.is];
    if (!X || words(r.needs).some(n => !G[n]) || words(r.data).some(n => !D[n])) continue;
    try { const o = X.attach(G, api); if (o) G[r.name] = o; on.push(r); } catch (e) { oops(r.name, 'attach', e); }
  }
  for (const r of on) if (r.tick && !r.before) ticks.push(r);
  for (const r of on) if (r.tick && r.before) { const i = ticks.findIndex(q => q.name === r.before); ticks.splice(i < 0 ? ticks.length : i, 0, r); }
  return {
    list: on, broken, call,
    order: () => ticks.map(r => r.name),
    tick(dt, paused, busy) {
      const still = paused || busy;
      for (const r of ticks) {
        const o = G[r.name]; if (!o) continue;
        try {
          if (r.tick === 'play') o.tick(dt, still); else if (r.tick === 'menu') o.tick(dt, paused);
          else o.tick(r.tick === 'zero' ? (still ? 0 : dt) : r.tick === 'zeroMenu' ? (paused ? 0 : dt) : dt);
        } catch (e) { oops(r.name, 'tick', e); }
      }
    },
    markers(list) {
      for (const r of on) if (r.pins && G[r.name]) {
        const n = list.length; call(r.name, 'markers', list);
        for (let i = n; i < list.length; i++) { const m = list[i]; if (typeof r.pins === 'function') m.kind = r.pins(m); else if (!m.kind && r.pins !== true) m.kind = r.pins; }
      }
    },
    destroy(off) {   // off(name, fn): how cft-game leaves (one that breaks must not stop the rest)
      for (const r of on.slice().reverse()) { const o = G[r.name]; if (!o) continue; if (o.destroy) off(r.name, () => o.destroy()); if (r.forget) G[r.name] = null; }
    },
  };
}

/* The helpers nearly every part wrote for itself (20 copies of some). New parts take them from here; one line at the top:
     const { P, pick, rnd, clamp, gy, dist, onFoot, busy, calm, synth } = CFTParts.tools(G); */
function tools(G) {
  const W = G.W;
  return {
    P: () => W.player.pos,                                              // where you stand
    pick: a => a[Math.floor(Math.random() * a.length)],
    rnd: (a, b) => a + Math.random() * (b - a),
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    gy: (x, z) => W.standAt(x, z),                                      // the height you would stand at there
    dist: q => Math.hypot(q.x - W.player.pos.x, q.z - W.player.pos.z),   // from you
    onFoot: () => W.ride().mode === 'foot',                             // no board, bike or car
    busy: () => G.rt.busy || G.ui.isOpen() || G.state() !== 'play' || !!(G.dreaming && G.dreaming()),   // a menu, a scene, the opening dream: don't start anything now
    calm: () => !!(window.CFT_TEST && window.CFT_TEST.calm),            // a test wants nothing to happen by itself
    synth: () => (G.chaos && G.chaos.synth) || { chirp() {}, noise() {} },   // made-up sounds
  };
}
window.CFTParts = { LIST, run, tools };
})();
