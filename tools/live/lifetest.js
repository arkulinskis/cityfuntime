// The five needs + praise that names the deed (2026-12-26), run inside the game page by tools/live/game_test.py --life:
// every spine can be played in its stage, the map keeps to the stages you reached, quiet -> loud -> quiet, the cards, the talk
// halfway, what passers-by say, the last night (sit down next to it), full colour at the end, the switch back, old saves.
// Results in window.__lifeOut, done flag window.__lifeDone.
window.__lifeOut = []; window.__lifeDone = false;
(async () => {
  const out = window.__lifeOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m), sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, L = G.life, H = G.hero, LI = D.LIFE, ST = LI.STAGES, sim = n => G.stepSim(n);
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false });
  const c0 = k => s.counters[k] || 0, card = () => document.querySelector('.cft-lifecard');
  const done = ids => { for (const id of ids) s.m[id] = { s: 'done', done: s.day }; }, wipe = () => { for (const k of Object.keys(s.m)) delete s.m[k]; };
  const upTo = (stage, n) => { wipe(); for (const q of ST) { if (q.id < stage) done(q.spine); else if (q.id === stage) done(q.spine.slice(0, n)); } G.refreshAvailability(); L.calc(); };
  const shut = async () => { for (let i = 0; i < 40; i++) { if (!U.isOpen()) return; U.closeAll(); await sleep(30); } };
  try {
    ok(!!L, 'the life module is attached (G.life)');
    ok(!L.on() && L.figMul(true) === 1 && L.allow('mega') === null, 'off in the older suites: their world is as it was');
    // ---------- the data: every mission of a spine only builds on this stage or an earlier one
    const bad = []; for (const q of ST) for (const id of q.spine) { if (!G.MISSION[id]) { bad.push(id + '?'); continue; } const walk = r => { const m = G.MISSION[r]; for (const x of (m.req && m.req.m) || []) { if (L.stageOf(x) > q.id) bad.push(id + ' needs ' + x + ' (stage ' + L.stageOf(x) + ')'); else walk(x); } }; walk(id); }
    ok(!bad.length, 'every step of every stage can be reached inside it ' + bad.join(', '));
    const at = ST.map(q => D.MISSIONS.filter(m => L.stageOf(m.id) === q.id).length); ok(at.every(n => n >= 3) && at.reduce((a, b) => a + b) === D.MISSIONS.length, 'all ' + D.MISSIONS.length + ' missions have their stage (' + at.join(' + ') + ')');
    ok(!D.CHATTER.concat(...ST.map(q => [...q.calm, ...q.tense]), ...Object.values(D.PRAISE).map(p => p.say)).some(t => /figment|monster|slime|static\b/i.test(t)), 'no passer-by ever mentions a figment');

    // ---------- on: the first morning
    await shut(); s.settings.scenes = false; const keep = JSON.stringify(s.m), life0 = s.life; window.CFT_TEST.campaign = true; s.camp.intro = 'done'; s.camp.veteran = false; s.life = {}; G.setRide(null); wipe(); s.xp = G.xpAt(8); s.partner = s.partner || 'sam'; G.refreshAvailability(); L.calc();
    ok(L.on() && L.stage() === 1 && L.stress() < 0.05, 'a new life starts in stage 1, quiet');
    ok(G.openMissions().filter(id => G.MISSION[id]).length === 1, 'one mission on the map to begin with (' + G.openMissions().join(', ') + ')');
    ok(!G.allow('night') && !G.allow('mega') && !G.allow('day'), 'no figments of its own accord yet');
    const line = []; let monotone = true, worst = '';
    for (const q of ST.slice(0, 5)) { let a = -1; for (let n = 0; n < q.spine.length; n++) { upTo(q.id, n); if (L.stage() !== q.id) worst += ' ' + q.id + ':' + n; if (L.stress() < a) monotone = false; a = L.stress(); const open = G.openMissions().filter(id => G.MISSION[id] && !G.MISSION[id].vil); if (!open.some(id => q.spine.includes(id))) worst += ' none@' + q.id + ':' + n + '(' + q.spine[n] + ')'; if (open.some(id => L.stageOf(id) > q.id)) worst += ' early@' + q.id; if (open.length > L.cap()) worst += ' many@' + q.id + ':' + open.length; } line.push(a.toFixed(2)); }
    ok(monotone, 'inside a stage it only gets louder (ends at ' + line.join(', ') + ')');
    ok(!worst, 'the next step is always on the map, nothing from later stages, never more than the cap' + worst);
    upTo(2, 0); const a0 = [L.figMul(true), G.allow('day'), G.allow('mega')]; upTo(2, 5); const a1 = [L.figMul(true), G.allow('day'), G.allow('mega')]; upTo(3, 0); const a2 = [L.figMul(true), G.allow('day'), G.allow('mega')];
    ok(a0[0] < 0.4 && a1[0] > 0.9 && a2[0] < 0.4 && !a0[1] && a1[1] && !a2[1] && !a0[2] && a1[2] && !a2[2], 'quiet, then loud with day figments and a MEGA, then quiet again (' + [a0, a1, a2].map(x => x[0].toFixed(2)).join(' -> ') + ')');
    upTo(3, 0); L.test.st().wild.critters = 1; ok(G.allow('critters') && G.allow('toys'), 'the nice things stay');
    // what people say follows it
    const says = () => { const x = new Set(); for (let i = 0; i < 60; i++) x.add(L.street()); return [...x]; }; upTo(4, 0); const c4 = says(); upTo(4, 12); const t4 = says();
    ok(c4.every(t => ST[3].calm.includes(t)) && t4.every(t => ST[3].tense.includes(t)), 'passers-by: warm when it is quiet, worried when it is loud');
    // the picture
    upTo(5, 7); for (let i = 0; i < 20; i++) L.tick(0.5, true); const grey = W.moodSat; upTo(5, 0); for (let i = 0; i < 20; i++) L.tick(0.5, true); ok(grey < 0.85 && W.moodSat > 1, 'loud = greyer (' + grey.toFixed(2) + '), quiet = colour (' + W.moodSat.toFixed(2) + ')');

    // ---------- the page turns: end card, colour, next card; then the talk halfway
    upTo(1, 99); s.life = { n: 1, start: { 1: 1 } }; L.calc(); F.spawnMonster('slime', W.player.pos.x + 8, W.player.pos.z, { event: 900 });
    const turn = L.test.turnPage(); for (let i = 0; i < 40 && !card(); i++) await sleep(50);
    ok(card() && /The first two hundred/.test(card().textContent) && document.querySelectorAll('.cft-pyr .done').length === 1, 'stage 1 done: its card, one step of the pyramid lit');
    ok(!F.monsters.filter(m => !m.guard).length, 'and the figments are gone');
    card().querySelector('[data-go]').click(); for (let i = 0; i < 40 && !(card() && /shoes/.test(card().textContent)); i++) await sleep(50);
    ok(card() && /Somewhere to put your shoes/.test(card().textContent) && document.querySelector('.cft-pyr .now b').textContent === ST[1].n, 'then the next need'); if (card()) card().querySelector('[data-go]').click(); await turn;
    ok(s.life.n === 2 && s.life.end[1] && s.life.start[2], 'told once, remembered');
    upTo(2, 3); L.calc(); const low = L.test.lowBeat(); await sleep(120); { const g = L.test.guest, p = W.player.pos; ok(!!G.actorOf('rosa', 9) || (g && Math.hypot(g.obj.position.x - p.x, g.obj.position.z - p.z) < 4), 'whoever wants a word is really there'); }
    ok(!!document.querySelector('.cft-dlg') && /Rosa/.test(document.querySelector('.cft-dlg-name').textContent), 'halfway, somebody notices (Nonna Rosa)');
    for (let i = 0; i < 30 && document.querySelector('.cft-dlg'); i++) { const o = document.querySelector('.cft-dlg [data-k]'); if (o) o.click(); else document.querySelector('.cft-dlg').click(); await sleep(40); } await low; ok(s.life.low[2], 'the talk ends whatever you answer');
    U.phone('camp'); await sleep(120); ok(document.querySelectorAll('.cft-lifepage .cft-pyr > div').length === 5 && /What it takes/.test(document.querySelector('.cft-phone').textContent), 'the phone shows the pyramid and what is left'); await shut();
    sim(12); ok(/🔑/.test(document.querySelector('[data-mcount]').textContent), 'the chip on the map card says where you are (' + document.querySelector('[data-mcount]').textContent + ')');

    // ---------- a bad day: call somebody
    upTo(3, 6); s.life = { n: 3, start: { 3: 1 }, low: { 1: 1, 2: 1 }, end: {} }; L.calc(); const n0 = L.figMul(true); ok(L.canCall() && /Rosa/.test(L.callWho()), 'loud: you can call the last one who asked how you are (' + L.callWho() + ')');
    const call = L.call(); for (let i = 0; i < 30 && L.test.talking; i++) { const o = document.querySelector('.cft-dlg'); if (o) o.click(); await sleep(40); } await call; ok(L.figMul(true) < n0 * 0.7 && !L.canCall(), 'it gets quieter for a while (' + n0.toFixed(2) + ' -> ' + L.figMul(true).toFixed(2) + '), once a day');
    G.rt.t += 60 * LI.CALL.mins + 1; ok(Math.abs(L.figMul(true) - n0) < 0.01, 'and then the day goes on');

    // ---------- the last night
    upTo(6, 8); s.life = { n: 6, start: { 6: 1 }, end: { 5: 1 } }; L.calc(); s.m['z-pan'] = { s: 'active', st: 0, b: s.counters.sat_with || 0, p: 0 }; G.track && G.track('z-pan');
    s.clock = 14; const dd = s.day; sim(1); for (let i = 0; i < 60 && (s.clock < 20.5 || L.test.talking); i++) { sim(0.5); await sleep(60); }
    ok(s.clock >= 20.5 && s.day === dd, 'her last mission by day: you help until it gets dark (' + s.clock.toFixed(1) + ')'); ok(L.hush() && !G.allow('chaosEvents') && !L.warm(), 'and nothing silly happens that night'); sim(3);
    const one = L.test.one; ok(!!one && L.figMul(true) === 0, 'the last night: one figment, no others'); ok(!!L.goal(), 'the arrow leads to it');
    if (one) { W.teleport(one.x + 3, one.z); sim(3); const it = G.peek(); ok(it && /Sit down/.test(it.t), 'E: ' + (it && it.t)); const big = one.obj.scale.x, sit = L.test.sitWith();
      for (let i = 0; i < 80 && L.test.talking; i++) { const o = document.querySelector('.cft-dlg [data-k]'); if (o) o.click(); else if (document.querySelector('.cft-dlg')) document.querySelector('.cft-dlg').click(); sim(4); await sleep(40); } await sit; sim(150);
      ok((s.counters.sat_with || 0) > 0 && one.obj.scale.x < big * 0.3, 'you sat with it, and it got small (' + big.toFixed(1) + ' -> ' + one.obj.scale.x.toFixed(2) + ')');
      ok(s.day === dd + 1 && s.clock < 8 && !W.cine, 'it is morning, the next day, and you stand up'); }
    await shut(); done(['z-pan']); for (const id of ['z-noises', 'z-tea', 'z-knob']) delete s.m[id]; L.calc(); G.color.apply();   // a save from before the quiet chapter grew
    ok(L.healed() && W.colorIsOff() && L.figMul(true) === 0 && !G.allow('night') && !G.allow('mega') && G.allow('critters'), 'the ending: full colour everywhere, no figments, the squirrels stay');
    ok(says().every(t => LI.HEALED.includes(t)), 'and the street says good morning');
    L.toggleLoud(); ok(G.allow('mega') && L.figMul(true) === 1 && !W.colorIsOff(), 'whoever misses the fights can let them back in'); L.toggleLoud(); ok(W.colorIsOff(), 'and turn it down again');
    { const ck = s.clock; s.clock = 21; L.test.smallT = 0; for (let i = 0; i < 12 && !L.test.small; i++) { L.test.smallT = 0; L.tick(0.1, true); } const q = L.test.small; if (q) { W.teleport(q.x + 1.5, q.z); const it = L.interaction(W.player.pos); if (it) it.fn(); ok(it && /Nod/.test(it.t) && c0('nods') > 0, 'some evenings a small one sits near you: you nod, it nods back'); } else ok(false, 'nobody came by in the evening'); s.clock = ck; }
    // a mission that needs figments still gets them, in any stage
    upTo(1, 3); s.m['c1-floor'] = { s: 'active', st: 0, b: 0, p: 0 }; ok(G.allow('night'), 'a mission about figments brings them out');

    // ---------- a new life counts its dollars, an older one gets one card
    { const pay = id => { upTo(id, 0); return G.payOf({ money: 100 }).money; }; const a = [1, 2, 3, 4].map(pay); ok(a[0] < a[1] && a[1] < a[2] && a[2] <= a[3] && a[0] >= 5, 'missions pay little at first (' + a.join(', ') + ')'); }
    { upTo(4, 0); s.life = { n: 1, start: { 1: 1 }, low: {}, end: {} }; L.calc(); const tp = L.test.turnPage(); let heads = []; for (let i = 0; i < 160 && L.test.talking; i++) { const c = card(); if (c) { const h = c.textContent.slice(0, 40); if (!heads.includes(h)) heads.push(h); c.querySelector('[data-go]').click(); } await sleep(40); } await tp; ok(heads.length <= 2 && s.life.end[1] && s.life.end[3] && s.life.n === 4, 'three chapters at once: only the newest gets its cards (' + heads.length + ')'); }

    // ---------- praise names the deed
    await shut(); delete window.CFT_TEST.campaign; H.deeds.length = 0; const ped = W.life.peds.find(q => !q.ctl); const said = []; const say0 = W.say; W.say = function (o, t) { said.push(t); return say0.apply(this, arguments); };
    const near = () => { const q = W.life.peds.find(x => !x.ctl && x.obj.parent); if (q) q.hold = 0; if (q) W.teleport(q.obj.position.x + 2, q.obj.position.z); return q; };
    if (near()) { const speak = () => { near(); G.rt.t += 30; U.clearBanners(); said.length = 0; const r = H.test.compliment(); return r ? said[0] : null; };
      ok(speak() === null, 'nothing done: no praise at all');
      H.did('perfect'); H.did('smash', { n: 9 }); const p1 = speak(); ok(D.PRAISE.perfect.say.includes(p1), 'a perfect dodge: "' + p1 + '"');
      H.did('web', { n: 4 }); const p2 = speak(); ok(p2 && D.PRAISE.web.say.some(t => t.replace('{n}', 4) === p2), 'chained webs: "' + p2 + '"');
      H.deeds.length = 0; H.event('mission', { m: G.MISSION['c1-bread'] }); const p3 = speak(); ok(p3 && /Rosa/.test(p3), 'a mission: "' + p3 + '"');
      H.deeds.length = 0; H.did('dodge', { n: 1 }); ok(speak() === null, 'one ordinary dodge is not worth a speech'); }
    else info('nobody on the street to say anything'); void ped;
    W.say = say0; for (const k of Object.keys(s.m)) delete s.m[k]; Object.assign(s.m, JSON.parse(keep)); s.life = life0; G.refreshAvailability();
  } catch (e) { ok(false, 'lifetest crashed: ' + (e && e.stack || e)); }
  window.__lifeDone = true;
})();
