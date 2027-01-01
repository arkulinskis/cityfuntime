/* City Fun Time: the play-test panel (2026-11-17). Off for everyone unless the address has ?debug=1 (remembered in this
   browser; ?debug=0 turns it off again). A 🐞 button opens a panel to jump straight to what you want to test (time of day,
   figments, swagger, outposts, cars, money, levels) and a "Copy note info" button that copies where you are and what is
   going on, to paste next to a play-test note (PLAYTEST.md) so the fix can go straight to the right code.

   const Dbg = CFTDebug.attach(G)   (cft-game.js, after G.hero; returns null when debug is off)
   Dbg.info() -> the note text. G.debugGod = true: no damage. */
(function () {
'use strict';
const KEY = 'cityfuntime.debug';

function enabled() {
  try {
    const q = new URLSearchParams(location.search).get('debug');
    if (q === '1') localStorage.setItem(KEY, '1');
    if (q === '0') localStorage.removeItem(KEY);
    return localStorage.getItem(KEY) === '1';
  } catch (e) { return false; }
}

function attach(G) {
  if (!enabled()) return null;
  const D = G.D, W = G.W, U = G.ui, s = () => G.save, P = () => W.player.pos;
  const shell = U.canvas.parentElement;
  const near = (list, f) => list.slice().sort((a, b) => Math.hypot(f(a).x - P().x, f(a).z - P().z) - Math.hypot(f(b).x - P().x, f(b).z - P().z))[0];
  const goTo = (x, z, label) => { const w = W.nearestWalk(x + 6, z + 4, 40) || { x: x + 6, z: z + 4 }; W.teleport(w.x, w.z); U.toast('🐞 ' + (label || 'Moved')); };
  const facing = () => ({ x: -Math.sin(W.player.face), z: -Math.cos(W.player.face) });
  const dayKinds = () => Object.keys(D.MONSTERS).filter(k => D.MONSTERS[k].w > 0 && !D.MONSTERS[k].boss && (s().clock >= 21.5 || s().clock < 5 || !D.MONSTERS[k].night));
  const spawnAhead = (o, n) => { const p = P(), f = facing(); let m = null; for (let i = 0; i < (n || 1); i++) m = G.fun.spawnMonster(dayKinds()[Math.floor(Math.random() * dayKinds().length)], p.x + f.x * (7 + i) + f.z * (i - 1) * 2, p.z + f.z * (7 + i) - f.x * (i - 1) * 2, Object.assign({ event: 600 }, o || {})); return m; };
  const story = () => { if (!s().m['c1-couch'] || s().m['c1-couch'].s !== 'done') s().m['c1-couch'] = { s: 'done', done: s().day }; };

  const ACTIONS = [
    ['Time', [
      ['🌅 8:00', () => { s().clock = 8; }], ['☀️ 12:00', () => { s().clock = 12; }], ['🌇 19:00', () => { s().clock = 19; }], ['🌙 23:00', () => { s().clock = 23; }],
    ]],
    ['You', [
      ['💵 +$500', () => { s().money += 500; U.hud.bump('money'); }],
      ['⭐ Level up', () => { G.addXp(Math.max(1, G.xpAt(G.level() + 1) - s().xp + 1), 'quest'); }],
      ['❤️ Full health + energy', () => { G.fun.heal(99999); s().energy = G.maxEnergy(); }],
      ['🛡️ God mode', () => { G.debugGod = !G.debugGod; U.toast('🐞 God mode ' + (G.debugGod ? 'on' : 'off')); }],
      ['📖 Skip the first mission', () => { story(); G.dirty(true); }],
    ]],
    ['Fights', [
      ['👾 A figment', () => { story(); spawnAhead(); }],
      ['🔵 Champion pack', () => { story(); spawnAhead({ champ: true }, 3); }],
      ['❗ One winding up', () => { story(); const m = spawnAhead(); const p = P(), f = facing(); m.x = p.x + f.x * 2.2; m.z = p.z + f.z * 2.2; G.fun.windUp(m); }],
      ['🧹 Clear figments', () => { for (const m of G.fun.monsters.slice()) G.fun.removeMonster(m, true); }],
    ]],
    ['Hype', [
      ['✨ Fill swagger', () => { story(); G.hero.swag(200); }],
      ['💬 Compliment', () => { story(); G.hero.test.compliment(); }],
      ['📸 Fan', () => { story(); G.hero.test.fan(false); }],
      ['🎁 Gift', () => { story(); G.hero.test.fan(true); }],
      ['🔊 Hype Max/Some/Off', () => { const v = s().settings.hype || 'max'; s().settings.hype = v === 'max' ? 'some' : v === 'some' ? 'off' : 'max'; U.toast('🐞 Hype: ' + s().settings.hype); }],
    ]],
    ['Chaos', [   // the chaos update (cft-chaos.js)
      ['🎯 Ranged weapons', () => { story(); for (const k of Object.keys(D.ITEMS)) if (D.ITEMS[k].weapon && D.ITEMS[k].weapon.ranged === 'proj') s().owned[k] = true; if (G.aim) { G.aim.pickGun('w_balloon', true); G.aim.select('gun'); } if (G.camp && G.camp.addAmmo) G.camp.addAmmo(60); U.toast('🐞 Every shooter is on your belt: scroll to switch, hold right to aim, left click to fire'); }],
      ['🫘 Jetpack', () => { story(); s().owned.jetpack = true; G.wearShop('jetpack'); }],
      ['🦇 Swoop Jacket', () => { story(); s().owned.glidebrella = true; G.wearShop('glidebrella'); }],
      ['🍅 Shooters', () => { story(); const p = P(), f = facing(); ['tomato', 'spitter', 'gull', 'wifi'].forEach((k, i) => G.fun.spawnMonster(k, p.x + f.x * (9 + i * 2) + f.z * (i - 1.5) * 4, p.z + f.z * (9 + i * 2) - f.x * (i - 1.5) * 4)); }],
      ['❓ Brainrot', () => { story(); if (!G.chaos) return; const p = P(), f = facing(), b = D.CHAOS.BRAINROT[Math.floor(Math.random() * D.CHAOS.BRAINROT.length)]; G.chaos.spawnRot(b.id, p.x + f.x * 7, p.z + f.z * 7); U.toast('🐞 ' + b.n); }],
      ['🪅 Toys', () => { story(); if (!G.chaos) return; const p = P(), f = facing(); G.chaos.spawnPinata(p.x + f.x * 5 + f.z * 3, p.z + f.z * 5 - f.x * 3); G.chaos.spawnBall(p.x + f.x * 4 - f.z * 2, p.z + f.z * 4 + f.x * 2); G.chaos.spawnHole(p.x + f.x * 8, p.z + f.z * 8); G.chaos.spawnCushion(p.x + f.x * 2.5, p.z + f.z * 2.5); }],
      ['🌀 Chaos event', () => { story(); const ids = D.EVENTS.filter(e => e.chaos).map(e => e.id); if (G.fun.event) { G.fun.event.t = 1e9; } setTimeout(() => { const id = ids[Math.floor(Math.random() * ids.length)]; U.toast('🐞 ' + (G.fun.startEvent(id) ? id : id + ' could not start here')); }, 300); }],
    ]],
    ['Weird: when', [   // the clock of all weird things (cft-fun.js weirdTick)
      ['🎲 The next one, now', () => { story(); if (G.fun.event) G.fun.endEvent(); if (G.surprise) G.surprise.stop(); G.fun.whim.set(0); U.toast('🐞 Close this panel: it comes in a few seconds' + (G.fun.whimBlock() ? ' (now: ' + G.fun.whimBlock() + ')' : '')); }],
      ['⏱️ How long until the next one', () => { U.toast('🐞 ' + Math.max(0, Math.round(G.fun.whim.left())) + ' s of play' + (G.fun.whimBlock() ? ', held up by: ' + G.fun.whimBlock() : '')); }],
      ['🛑 Stop what is going on', () => { if (G.fun.event) G.fun.endEvent(); if (G.surprise) G.surprise.stop(); }],
      ...D.EVENTS.filter(e => !e.wacky).map(e => [e.n, () => { story(); if (G.fun.event) G.fun.endEvent(); if (!G.fun.startEvent(e.id)) U.toast('🐞 It could not start here'); }]),
      ['🐋 The sky whale', () => { story(); U.toast('🐞 ' + (G.chaos && G.chaos.whale() ? 'Look up in a moment' : 'There is one already')); }],
    ]],
    ['Weird: play', D.EVENTS.filter(e => e.wacky).map(e => [e.n, () => { story(); if (G.fun.event) G.fun.endEvent(); if (!G.fun.startEvent(e.id)) U.toast('🐞 It could not start here (get out of the car, or go where there are people)'); }])],   // cft-wacky.js
    ...(G.encore ? [['Villain missions: straight to the part you play', D.MISSIONS.filter(m => m.steps.some(q => G.encore.acts.includes(q.act))).map(m => [m.title, () => {   // cft-encore.js
      story(); for (const id of G.activeMissions()) G.abandon(id); const n = m.steps.findIndex(q => G.encore.acts.includes(q.act)); s().m[m.id] = { s: 'open' }; G.accept(m.id); const g = s().m[m.id]; if (g.st < n) { g.st = n; const q = m.steps[n]; g.k = 0; g.tg = null; if (G.beginStep) G.beginStep(m.id); else if (G.story.ACTS[q.act]) G.story.ACTS[q.act].begin(m.id, q, g); } U.toast('🐞 ' + m.title);
    }])]] : []),
    ['Figments', [   // the ladder (cft-foes.js)
      ['👾 Meet the next one', () => { story(); if (!G.foes) return; const k = G.foes.order().find(q => !G.foes.met(q)); if (!k) { U.toast('🐞 You know them all'); return; } const p = P(), f = facing(), m = G.fun.spawnMonster(k, p.x + f.x * 12, p.z + f.z * 12); if (m) G.foes.introduce(m); }],
      ['🌈 One of every colour', () => { story(); if (!G.foes) return; const p = P(), f = facing(), ks = G.foes.order(); D.FOES.tints.forEach((t, i) => G.fun.spawnMonster(ks[i % ks.length], p.x + f.x * 11 + f.z * (i - (D.FOES.tints.length - 1) / 2) * 2.2, p.z + f.z * 11 - f.x * (i - (D.FOES.tints.length - 1) / 2) * 2.2, { tint: t.id })); }],
      ['📏 Every size', () => { story(); const p = P(), f = facing(); D.FOES.bulks.forEach((b, i) => G.fun.spawnMonster('slime', p.x + f.x * 11 + f.z * (i - (D.FOES.bulks.length - 1) / 2) * 4, p.z + f.z * 11 - f.x * (i - (D.FOES.bulks.length - 1) / 2) * 4, { bulk: b.id })); }],
    ]],
    ['Campaign', [   // the campaign update (cft-camp.js)
      ['⏭️ Skip the opening', () => { if (G.camp) { G.camp.skipIntro(); U.toast('🐞 Opening skipped'); } }],
      ['🦖 MEGA', () => { story(); if (!G.camp) return; const p = P(), f = facing(); G.camp.spawnMega(p.x + f.x * 40, p.z + f.z * 40); }],
      ['🔥 Fire', () => { story(); if (!G.camp) return; const p = P(), f = facing(); for (let i = 0; i < 4; i++) G.camp.spawnFire(p.x + f.x * (5 + i * 1.5), p.z + f.z * (5 + i * 1.5), 1.2); }],
      ['⛈️ Storm', () => { story(); if (G.camp) G.camp.test.startStorm(40); }],
      ['🎒 Refill', () => { if (!G.camp) return; const c = s().camp; c.ammo = 60; c.elem = 40; c.foam = 100; U.toast('🐞 Ammo and powers full'); }],
      ['🌀 Next crazy thing', () => { const next = D.MISSIONS.find(m => !s().m[m.id] || s().m[m.id].s !== 'done'); if (next) { s().m[next.id] = { s: 'done', done: s().day }; U.toast('🐞 Marked done: ' + next.title); } }],
      ['🔍 Nearest secret', () => { if (!G.camp) return; const p = P(), q = G.camp.spots.filter(x => !s().camp.secrets[x.id]).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (q) { W.teleport(q.x - q.uz * 3, q.z + q.ux * 3); U.toast('🐞 Secret ' + q.id + ' (gap ' + q.gap.toFixed(1) + ' m)'); } else U.toast('🐞 No secret found yet: walk around'); }],
    ]],
    ['Payback', G.payback ? [   // cft-payback.js, cft-focus.js, cft-partner.js
      ['💼 The insurance man', () => { story(); G.payback.leave(); delete G.payback.save().ap; G.payback.start('agent'); }],
      ['👑 The gnome king', () => { story(); G.payback.leave(); delete G.payback.save().kp; G.payback.start('king'); }],
      ['🌳 The tree boss', () => { story(); G.payback.leave(); delete G.payback.save().tp; G.payback.start('tree'); }],
      ['🌿 Photosynthesis on / off', () => { const p = G.payback.save(); p.tree = p.tree === 'done' ? undefined : 'done'; U.toast('🐞 Photosynthesis ' + (p.tree ? 'on' : 'off')); }],
      ['🍄 Gnomes on G', () => { story(); G.payback.save().king = 'done'; G.payback.test.cool0(); U.toast('🐞 Press G near a figment'); }],
      ['🚗 Cars bounce on / off', () => { const p = G.payback.save(); p.agent = p.agent === 'done' ? undefined : 'done'; if (p.agent) G.payback.test.tough(); else G.W.toughCars = false; U.toast('🐞 Cars ' + (p.agent ? 'bounce' : 'blow up again')); }],
      ['👁️ Time stops while aiming', () => { story(); if (s().focus) { delete s().focus; U.toast('🐞 Off again'); } else G.focus.give(); }],
      ['💗 A sweetheart who notices', () => { story(); s().partner = s().partner || 'sam'; G.partner.on('mega'); }],
    ] : []],
    ['Bosses from the street', G.grudge ? [   // cft-grudge.js: each fight, and its present
      ...[['meter', '🅿️ Major Meter'], ['loo', '🚽 The Loo Tenant'], ['watts', '💡 Sir Watts-a-Lot (makes it night)'], ['duck', '🦆 Quackzilla'], ['bin', '🦝 Baron von Bin'], ['vend', '🥤 Vendetta'], ['press', '🚒 Captain Pressure'], ['mayor', '🗿 The Marble Mayor']].map(([id, n]) => [n, () => { story(); if (id === 'watts') s().clock = 21; G.payback.leave(); delete G.payback.save()[id + '_p']; G.payback.start(id); }]),
      ['🎁 All eight presents on / off', () => { const p = G.payback.save(), on = p.loo !== 'done'; for (const id of ['meter', 'loo', 'watts', 'duck', 'bin', 'vend', 'press', 'mayor']) p[id] = on ? 'done' : undefined; if (on) { s().owned.duck = true; G.grudge.test.cool0(); } U.toast(on ? '🐞 All eight: Y flushes, U is the duck' : '🐞 Off again'); }],
    ] : []],
    ['Bosses from the rubble', G.rubble ? [   // cft-rubble.js: each fight, and its present
      ...Object.entries(G.D.RUBBLE.BOSS).map(([id, t]) => [t.e + ' ' + t.n, () => { story(); G.payback.leave(); delete G.payback.save()[id + '_p']; G.payback.start(id); }]),
      ['🎁 All ten presents on / off', () => { const p = G.payback.save(), on = p.belle !== 'done'; for (const id in G.D.RUBBLE.BOSS) p[id] = on ? 'done' : undefined; if (on) G.rubble.test.life0(); U.toast(on ? '🐞 All ten presents: no keys needed' : '🐞 Off again'); }],
    ] : []],
    ['Sleep and giants', G.rest ? [   // cft-rest.js
      ['👁️ A giant now (the next boss you have not beaten)', () => { story(); const sv = G.payback.save(), l = G.payback.ids().filter(id => D.REST.BOSS[id] && sv[id] !== 'done'), id = l[Math.floor(Math.random() * l.length)]; G.payback.leave(); if (id) G.payback.start(id, false, true); }],
      ['📝 Three bosses on the list', () => { story(); const sv = G.payback.save(); for (const id of ['judge', 'post', 'belle']) { sv[id] = 'due'; G.rest.listed(id); } }],
      ['⏰ Just woke up (the next one speaks in 5 s)', () => { story(); G.rest.woke({}); G.rest.test.callT = D.REST.call - 5; }],
      ['🥱 A day later without sleep', () => { G.save.rest.at -= 24 * 60; U.toast('🐞 ' + G.rest.say()); }],
      ['🗣️ A rumour for this fight', () => { if (G.payback.boss) G.rest.rumor(G.payback.boss); else U.toast('🐞 Start a fight first'); }],
      ['🟦 Break what is near (beaten bosses: it comes back)', () => { const p = W.player.pos; for (let i = 0; i < 8; i++) { const e = W.nearestSmash(p.x, p.z, 40); if (e) W.hitProp(e, 99, { x: 1, z: 0 }); } }],
    ] : []],
    ['The Tax Man', G.taxman ? [   // cft-taxman.js
      ['🧾 Tax Man now', () => { story(); G.taxman.now(); }],
      ['📨 His letters first (20 s)', () => { story(); G.taxman.notice(20); }],
      ['😱 Lose to the Tax Man', () => { story(); G.taxman.lose(); }],
      ['✅ Win', () => { story(); G.taxman.win(); }],
      ['💰 +$1,000,000', () => { story(); s().money += 1e6; U.hud.bump('money'); }],
      ['🥊 He has beaten you once (weaker)', () => { const q = G.taxman.save(); q.lost = q.lost ? 0 : 1; U.toast('🐞 ' + (q.lost ? 'He knows you: weaker' : 'First visit: full strength')); }],
      ['🫙 Rosa\'s jar', () => { G.taxman.save().given = G.taxman.save().given || 1; U.givePanel(); }],
      ['🖃 His stamp on / off', () => { const q = G.taxman.save(); q.won = q.won ? 0 : 1; U.toast('🐞 The stamp is ' + (q.won ? 'yours' : 'gone')); }],
    ] : []],
    ['Super powers', D.SUPER ? [   // odd cans (cft-super.js)
      ['🥫 All cans, rank 1', () => { story(); D.SUPER.LIST.forEach(d => G.super.unlock(d.id)); }],
      ['🥫 All cans, rank 5', () => { story(); D.SUPER.LIST.forEach(d => { G.super.unlock(d.id); s().super.own[d.id] = D.SUPER.MAX; }); U.toast('🐞 Every can at rank 5 (the points are not checked)'); }],
      ['⏱️ Cans are full', () => { if (G.super) { G.super.test.cool(); U.toast('🐞 Press Z'); } }],
    ] : []],
    ['Big scenes', G.show ? Object.keys(G.show.scenes).map(k => [k.split(':')[0], () => { const [id, kind] = k.split(':'), m = D.MISSIONS.find(q => q.id === id); story(); G.ui.closeAll(); if (!m) return void (G.life && G.life.tour && G.life.tour());   /* 'needs': the five floors, no mission */ G.cine.play({ who: m.giver, raw: m[kind], ctx: { place: '' }, vplace: '', kind, m }); if (!G.show.now) U.toast('🐞 No room for it here: go to a park'); }]) : []],
    ['Surprises', D.SURPRISE ? (G.surprise ? G.surprise.ids : []).map(id => [id, () => { story(); G.surprise.stop(); if (!G.surprise.start(id)) U.toast('🐞 No room for it here'); }]) : []],
    ['New villains', ['k', 'g', 'b', 'o'].map(ch => [{ k: '🦺 Careful', g: '🌱 Greener', b: '🔔 Buzz', o: '🥤 Odd Machine' }[ch] + ': next mission', () => {   // finishes the ones before it and starts the next one
      story(); const l = D.MISSIONS.filter(m => m.ch === { k: 16, g: 17, b: 18, o: 19 }[ch] && m.id !== 'party'), cur = l.find(m => s().m[m.id] && s().m[m.id].s === 'active');
      if (cur) { G.story.endAct(cur.id); s().m[cur.id] = { s: 'done', done: s().day }; }
      const n = l.find(m => !s().m[m.id] || s().m[m.id].s !== 'done'); if (n) { G.accept(n.id); G.track(n.id); U.toast('🐞 Started: ' + n.title); } else U.toast('🐞 That story is finished');
    }])],
    ['Villains', [   // the story round (cft-story.js)
      ...Object.keys(D.STORY.SIDES).map(k => [D.STORY.SIDES[k].e + ' Takes this block', () => { story(); if (!G.story) return; const p = P(), v = G.story.takeOver(k, p.x, p.z); U.toast('🐞 ' + (v ? D.STORY.SIDES[k].n + ' is here' : 'No room for the props here')); }]),
      ['🐌 Snail at 40 m', () => { story(); if (G.story) { const p = P(), f = facing(); G.story.putSnail(p.x + f.x * 40, p.z + f.z * 40); } }],
      ['🌅 Next villain move', () => { story(); if (G.story) { G.story.force = true; G.story.newDay([]); G.story.force = false; U.toast('🐞 One game day of villainy'); } }],
      ['⏭️ Skip villain mission', () => { const n = D.MISSIONS.find(m => m.vil && !m.tale && (!s().m[m.id] || s().m[m.id].s !== 'done')); if (n) { s().m[n.id] = { s: 'done', done: s().day }; U.toast('🐞 Marked done: ' + n.title); } }],
    ]],
    ['Storybook', [   // The Runaway Book (cft-tale.js)
      ['📖 Next friend', () => { story(); G.refreshAvailability && G.refreshAvailability(); const m = D.MISSIONS.find(q => q.tale && (!s().m[q.id] || s().m[q.id].s !== 'done')); if (!m) return; for (const r of m.req.m) s().m[r] = { s: 'done', done: s().day }; if (!s().m[m.id] || s().m[m.id].s !== 'active') s().m[m.id] = { s: 'open' }; const q = G.giverSpot(m), a = q && G.xz(q); if (a) goTo(a.x, a.z, D.CAST[m.giver].n); }],
      ['⏭️ Friend helped', () => { const m = D.MISSIONS.find(q => q.tale && (!s().m[q.id] || s().m[q.id].s !== 'done')); if (m) { if (G.story) G.story.endAct(m.id); s().m[m.id] = { s: 'done', done: s().day }; U.toast('🐞 Marked done: ' + m.title); if (G.tale) G.tale.onMission(m); } }],
      ['🖋️ Start the war', () => { story(); for (const w of D.TALE.cast()) s().m['tl-' + w] = { s: 'done', done: s().day }; const w = D.TALE.WAR; s().m[w] = { s: 'active', st: 0 }; s().track = w; G.beginStep(w); const q = s().m[w].tg, a = q && G.xz(q); if (a) goTo(a.x, a.z, 'The Last Page'); }],
      ['🎨 Next storybook look', () => { if (!G.tale) return; const l = [null].concat(Object.keys(D.TALE.LOOKS)); G.tale.preview = l[(l.indexOf(G.tale.preview) + 1) % l.length]; U.toast('🐞 ' + (G.tale.preview ? D.TALE.LOOKS[G.tale.preview].slice(0, 2).join(' ') : 'No storybook look')); }],
    ]],
    ['Cinema', G.cinema ? [
      ['🏠 Go home (with everything)', () => { story(); for (const k in G.D.ITEMS) if (['furniture', 'gear', 'vehicle'].includes(G.D.ITEMS[k].type)) G.save.owned[k] = true; G.home.enter(Object.assign({}, G.save.apt, { tier: Math.max(4, G.save.apt.tier) })); }],
      ['🎬 To the door', () => { story(); const q = G.cinema.goal(); if (q) goTo(q.x, q.z, q.label); }],
      ...G.cinema.films.map(f => ['🍿 ' + f.n, () => { story(); G.ui.closeAll(); G.cinema.watch(f.id, G.cinema.guests()[0] || null, null); }]),
    ] : []],
    ['Dance clubs', G.club ? [
      ['🪩 To the door', () => { story(); const q = G.club.goal(); if (q) goTo(q.x, q.z, q.label); }],
      ...Object.keys(G.D.CLUB.THEMES).map(k => [G.D.CLUB.THEMES[k].e + ' ' + G.D.CLUB.THEMES[k].n, () => { story(); G.ui.closeAll(); G.club.enter({ name: G.D.CLUB.NAMES.find(q => q[1] === k)[0] }, { theme: k, teach: false }); }]),
      ['💃 Dance by itself', () => { window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { dance: window.CFT_TEST && window.CFT_TEST.dance ? null : 'perfect', music: true, club: true, voice: true, norender: false }); U.toast('🐞 In a club: a perfect dancer is ' + (window.CFT_TEST.dance ? 'on' : 'off')); }],
      ['🏆 Win this song', () => { const g = G.club.test && G.club.test.game(); if (!g) return U.toast('🐞 Start a song in a club first'); g.score += 200000; g.worth = g.max; g.over = true; }],
      ['🎬 The club mission', () => { story(); G.save.m['s-club'] = { s: 'active', st: 0 }; G.save.track = 's-club'; G.beginStep('s-club'); }],
    ] : []],
    ['Go to', [
      ['🍩 Tom Hearton\'s', () => { const pl = near(W.places.filter(q => q.kind === 'hearton'), q => q.pin); if (pl) goTo(pl.pin.x, pl.pin.z, pl.name); else U.toast('🐞 None loaded here'); }],
      ['🛒 Grocery', () => { const pl = near(W.places.filter(q => q.kind === 'grocery' && !(s().hero.out || {})[q.id]), q => q.pin); if (pl) goTo(pl.pin.x, pl.pin.z, pl.name); }],
      ['🚇 Metro', () => { const pl = near(W.places.filter(q => q.kind === 'metro' && !q.virtual), q => q.pin); if (pl) goTo(pl.pin.x, pl.pin.z, pl.name || 'Metro'); }],
      ['❗ Mission person', () => { const sp = near([...(G.rt.spots || new Map()).values()].filter(x => x.open && x.open.length), q => q); if (sp) goTo(sp.x, sp.z, (D.CAST[sp.who] || {}).n); }],
      ['🚗 Parked car', () => { let pc = null; const p = P(); for (let r = 2; r < 200 && !pc; r += 3) for (let a = 0; a < 6.28 && !pc; a += 0.4) pc = W.borrowable(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 1.5); if (pc) { W.teleport(pc.x + 2 * pc.uz, pc.z - 2 * pc.ux); U.toast('🐞 Press E to borrow it'); } }],
      ['🏠 Home', () => { const h = G.homeSpot(); goTo(h.x, h.z, 'Home'); }],
    ]],
  ];

  // ------------------------------------------------------------------ the note info
  function info() {
    const sv = s(), p = P(), ll = G.ll(p.x, p.z), h = sv.clock;
    let pl = null, pd = 60; for (const q of G.allPlaces()) { const d = Math.hypot(q.pin.x - p.x, q.pin.z - p.z); if (d < pd) { pd = d; pl = q; } }
    const act = G.activeMissions().map(id => { const ms = sv.m[id]; return id + ' (step ' + ((ms && ms.st) || 0) + ')'; });
    const mons = G.fun ? G.fun.monsters.filter(m => Math.hypot(m.x - p.x, m.z - p.z) < 40).map(m => m.kind + (m.champ ? '*' : '') + (m.outpost ? '@outpost' : '') + (m.guard ? '@guard' : '')) : [];
    const hv = G.hero ? G.hero.summary() : {};
    const ver = ((document.querySelector('meta[name="cft-asset"][content*="cft-game.js"]') || {}).content || '').split('v=')[1] || '?';
    const broke = G.parts ? G.parts.broken : [];
    return ['CFT note info · build ' + ver + ' · ' + new Date().toISOString().slice(0, 16).replace('T', ' '),
      'where: ' + ll.lat.toFixed(5) + ',' + ll.lon.toFixed(5) + ' · ' + (W.streetAt(p.x, p.z) || '?') + (pl ? ' · near ' + (pl.name || pl.kind) + ' (' + pl.kind + (pl.virtual ? ', made-up' : '') + ', ' + Math.round(pd) + ' m)' : ''),
      'time: day ' + sv.day + ' ' + String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 60)).padStart(2, '0') + ' · level ' + G.level() + ' · $' + Math.round(sv.money) + ' · hp ' + (G.fun ? Math.round(G.fun.hp()) + '/' + G.fun.maxHp() : '?') + ' · energy ' + Math.round(sv.energy) + '/' + G.maxEnergy(),
      'ride: ' + (W.ride().kind || 'on foot') + (G.hero && G.hero.borrowed ? ' (borrowed)' : '') + ' · quality ' + (W.renderer.shadowMap.enabled ? 'high' : 'low') + ' · hype ' + (sv.settings.hype || 'max') + ' · swagger ' + hv.swag + (hv.main ? ' (MAIN)' : ''),
      'missions: ' + (act.join(', ') || 'none active') + (sv.track ? ' · tracking ' + sv.track : ''),
      'figments near: ' + (mons.join(', ') || 'none') + ' · smashed this visit: ' + W.smashCount() + ' · outposts freed: ' + Object.keys((sv.hero || {}).out || {}).length,
      'chaos: ' + (G.chaos ? 'mayhem ' + G.chaos.mayhem().rank + ' ' + G.chaos.mayhem().pts + ' · aura ' + ((sv.chaos || {}).aura || 0) + ' · flying ' + (G.chaos.flying() || 'no') + ' · fuel ' + Math.round(G.chaos.fuel() * 100) + '% · event ' + (G.fun.event ? G.fun.event.id : 'none') + ' · critters ' + G.chaos.critters.length + ' · brainrot ' + G.chaos.rot.map(r => r.id).join('/') : 'off'),
      'screen: ' + innerWidth + 'x' + innerHeight + (matchMedia('(pointer: coarse)').matches ? ' touch' : '') + ' · ' + navigator.userAgent.replace(/^.*?\) /, '').slice(0, 60)].concat(broke.map(b => 'BROKEN: ' + b.part + ' ' + b.what + ' (x' + b.times + ')')).join('\n');
  }

  // ------------------------------------------------------------------ the panel
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'cft-dbg-btn'; btn.title = 'Play-test panel (`)'; btn.textContent = '🐞';
  shell.appendChild(btn);
  let panel = null;
  function close() { if (panel) { panel.remove(); panel = null; } }
  function open() {
    if (panel) { close(); return; }
    panel = document.createElement('div');
    panel.className = 'cft-dbg';
    panel.innerHTML = '<div class="cft-dbg-h"><b>🐞 Play-test panel</b><button type="button" data-x aria-label="Close">✕</button></div>' +
      ACTIONS.map((g, gi) => '<div class="cft-dbg-g"><span>' + g[0] + '</span>' + g[1].map((a, ai) => '<button type="button" data-a="' + gi + ':' + ai + '">' + a[0] + '</button>').join('') + '</div>').join('') +
      '<div class="cft-dbg-g"><button type="button" class="wide" data-copy>📋 Copy note info</button></div><textarea readonly rows="7" data-info></textarea>' +
      '<p>Changes your save. Turn off with ?debug=0.</p>';
    shell.appendChild(panel);
    panel.querySelector('[data-info]').value = info();
    panel.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-x')) { close(); return; }
      if (b.hasAttribute('data-copy')) { const t = info(); panel.querySelector('[data-info]').value = t; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => U.toast('📋 Copied: paste it with your note'), () => { const ta = panel.querySelector('[data-info]'); ta.select(); U.toast('Select-all is ready: Ctrl+C'); }); return; }
      const [gi, ai] = (b.dataset.a || '').split(':').map(Number);
      const a = ACTIONS[gi] && ACTIONS[gi][1][ai];
      if (a) { try { a[1](); } catch (err) { U.toast('🐞 ' + err.message); } G.dirty(); panel.querySelector('[data-info]').value = info(); }
    });
    panel.addEventListener('keydown', e => e.stopPropagation());
  }
  btn.addEventListener('click', open);
  const onKey = e => { if (e.code === 'Backquote' && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) { e.preventDefault(); open(); } };
  document.addEventListener('keydown', onKey);
  return { info, open, close, destroy() { document.removeEventListener('keydown', onKey); close(); btn.remove(); } };
}

window.CFTDebug = { attach, enabled };
})();
