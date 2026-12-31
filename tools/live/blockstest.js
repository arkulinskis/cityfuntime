// The city in blocks (cft-blocks.js, 2026-12-29), run inside the game page by tools/live/game_test.py --blocks: every story has a block,
// the invitation at home, the ticket, the metro ride, its people standing over there, the arrow back to it, the colour rules (stashes,
// stores, missions). Results in window.__blkOut, done flag window.__blkDone.
window.__blkOut = []; window.__blkDone = false;
(async () => {
  const out = window.__blkOut, T0 = Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms));
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]'), info = m => out.push('INFO ' + m);
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, B = G.blocks, C = G.color, BL = D.BLOCKS, p = W.player.pos;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, noWhimsy: true }); delete window.CFT_TEST.campaign;
  const done = id => { s.m[id] = { s: 'done', done: 1 }; };
  const shut = async () => { for (let i = 0; i < 80; i++) { const c = document.querySelector('.cft-choose [data-k]'), d = document.querySelector('.cft-dlg'), o = d && d.querySelector('[data-k]:not(.lock)'); if (c) c.click(); else if (o) o.click(); else if (d) d.click(); else if (!W.cine) break; await sleep(50); } U.closeAll(); G.rt.busy = false; W.controls.enabled = true; };
  try {
    ok(!!B && !B.on() && B.pick(['x', 'f2']).length === 2, 'attached, and off in the older suites: their world is as it was');
    // ---------- the data
    const all = BL.LIST.flatMap(b => BL.ofBlock(b.id)), home = BL.ofBlock('home');
    ok(BL.LIST.length === 8 && all.length + home.length === D.MISSIONS.length && new Set(all).size === all.length, 'every mission lives in one block: home ' + home.length + ', ' + BL.LIST.map(b => b.e + ' ' + BL.ofBlock(b.id).length).join(', '));
    ok(BL.LIST.every(b => home.includes(b.intro) && G.getM(b.intro).steps.slice(-1)[0].ticket === b.id && G.VO !== null), 'every story starts at home and ends its first mission with an invitation');
    ok(D.LIFE.STAGES.every(q => q.spine.every(id => home.includes(id))), 'the main story never leaves home');
    ok(BL.LIST.every(b => BL.ofBlock(b.id).every(id => G.getM(id).req.m.every(r => r === b.intro || G.getM(r).blk === b.id))), 'no story waits for another one');
    // ---------- a new life, on the map of this city
    await shut(); s.settings.scenes = false; s.settings.colour = true; window.CFT_TEST.blocks = true; window.CFT_TEST.campaign = true; s.camp.intro = 'done'; s.camp.veteran = false;
    s.m = {}; done('c1-couch'); s.story = {}; s.metro = []; s.vplaces = s.vplaces.filter(v => v.kind !== 'metro'); s.track = null; s.life = { n: 1, start: { 1: 1 }, low: {}, end: {} }; s.xp = 0;
    const o = G.xz(s.color.origin); { const w = W.nearestWalk(o.x + 30, o.z + 20, 80); W.teleport(w.x, w.z); } G.stepSim(5);
    const t0 = performance.now(); await B.survey(); const st = B.state();
    ok(st.sure && Object.keys(st.at).length === 8 && Object.values(st.at).every(k => k !== '0_0'), 'the city was looked at (' + Math.round(performance.now() - t0) + ' ms): ' + JSON.stringify(st.at) + ' stores ' + JSON.stringify(st.st));
    ok(new Set(Object.values(st.at)).size === 8 && BL.LIST.every(b => st.stop[b.id]), 'eight stories, eight blocks, each with a stop: ' + BL.LIST.map(b => b.e + ' ' + (st.stop[b.id].real ? st.stop[b.id].name : 'made up')).join(', '));
    G.refreshAvailability(); ok(G.openMissions().every(id => !D.MISSIONS.find(m => m.id === id) || B.of(id) === 'home'), 'a new life sees its own block only');
    ok(B.list().filter(b => b.open).length === 1 && !/Quiet Quarter/.test(JSON.stringify(B.list())), 'the other blocks keep their secret');
    // ---------- the invitation
    s.xp = 1e6; done('c1-sleep'); G.refreshAvailability(); ok(s.m.f1 && s.m.f1.s === 'open', 'Fine, Inc. shows up at home');
    s.m.f1 = { s: 'active', st: G.getM('f1').steps.length - 1 }; s.track = 'f1'; G.beginStep('f1'); let heard = '';
    for (let i = 0; i < 200 && s.m.f1.s !== 'done'; i++) { G.stepSim(4); const d = document.querySelector('.cft-dlg'); if (d) { heard += d.textContent; const k = d.querySelector('[data-k]:not(.lock)'); (k || d).click(); } await sleep(40); }
    ok(s.m.f1.s === 'done' && /ticket/.test(heard), 'she comes over with a metro ticket'); await shut();
    G.blocks.tick(1, false); B.test.tickets(); ok(st.got.fine && s.metro.some(m => m.blk === 'fine') && s.metro.some(m => m.blk === 'home'), 'the ticket opens a station here (' + (s.metro.find(m => m.blk === 'home') || {}).name + ') and one over there');
    ok(B.open('fine') && !B.open('care') && B.tint(B.at('fine')), 'only that block opens, and it wears her colour');
    G.refreshAvailability(); ok(s.m.f2.s === 'open' && !G.openMissions().includes('f2'), 'her next chapter is not on the map at home');
    // ---------- the ride
    const hs = s.metro.find(m => m.blk === 'home'), fs = s.metro.find(m => m.blk === 'fine'), a = G.xz(hs), pl = G.allPlaces().find(q => q.kind === 'metro' && Math.hypot(q.pin.x - a.x, q.pin.z - a.z) < 200);
    ok(!!pl && G.fun.metroOpen(pl) && G.rides(pl).some(m => m.blk === 'fine'), 'the station at home is open and goes there');
    await G.metroTo(fs); for (let i = 0; i < 40; i++) { G.stepSim(4); B.tick(0.3, false); await sleep(30); }
    ok(B.here().includes('fine') && st.seen['fine!'], 'you come up in the Quiet Quarter, and it says hello'); await shut();
    {   // the way out leads to stairs you can go down, and stays on until you ride (2026-12-31)
      const act = G.activeMissions().slice(), was = {}; for (const id of act) { was[id] = s.m[id]; delete s.m[id]; } const g0 = B.goal(); ok(!!g0 && g0.label === 'The metro home', 'nothing to do: the arrow points to the metro home');
      let g = g0; for (let i = 0; i < 80 && !(B.entrance('fine', G.xz(B.stop('fine'))).pl || {}).pin; i++) { g = B.goal(); W.teleport(g.x, g.z); W.pumpAt(g.x, g.z, 30); G.stepSim(35); await sleep(60); }
      for (let i = 0; i < 30; i++) { g = B.goal(); W.teleport(g.x, g.z); W.pumpAt(g.x, g.z, 30); G.stepSim(35); await sleep(40); const e = B.entrance('fine', G.xz(B.stop('fine'))).pl; if (e && (e.spot || e.noStairs)) break; }
      g = B.goal(); W.teleport(g.x, g.z); G.stepSim(4); const it = G.interactions ? G.interactions() : null, e = B.entrance('fine', G.xz(B.stop('fine'))).pl; ok(!!B.goal() && Math.hypot(B.goal().x - W.player.pos.x, B.goal().z - W.player.pos.z) < 6, 'standing right there it is still on'); ok(!!e && G.fun.metroOpen(e) && G.rides(e).some(m => m.blk === 'home'), 'its stairs are open and go home (' + (e && e.name) + ', ' + (e && e.virtual ? 'made' : 'real') + ')'); const act1 = document.querySelector('[data-acttext]'); await sleep(200); G.stepSim(10); ok(/Ride the metro/.test((act1 || {}).textContent || ''), 'E rides: "' + ((act1 || {}).textContent || '') + '"'); void it; for (const id of act) s.m[id] = was[id];
    }
    const show = G.openMissions(); ok(show.includes('f2') && show.filter(id => G.getM(id).extra).length === 2 && !show.some(id => B.of(id) === 'home' && !G.save.spots[G.getM(id).giver + '@' + G.getM(id).at]), 'its chapter and two neighbours are on the map: ' + show.join(', '));
    const sp = G.giverSpot(G.getM('f2')), q = G.xz(sp); ok(B.test.keyAt(q.x, q.z) === B.at('fine') && !!s.spots['zoe@' + B.token(G.getM('f2'), G.getM('f2').at)], 'Zoe stands in this block: ' + sp.name);
    let bad = []; for (const id of BL.ofBlock('fine')) { const m = G.getM(id), k = G.xz(G.giverSpot(m)); if (B.test.keyAt(k.x, k.z) !== B.at('fine')) bad.push(id); } ok(!bad.length, 'so does everybody with a mission here ' + bad.join(', '));
    const pay0 = s.money; G.accept('f2'); await shut(); G.stepSim(10); ok(s.m.f2.s === 'active' && s.m.f2.tg !== undefined, 'her chapter starts over there');
    // ---------- the arrow leads back
    const hm = 'c1-bread'; s.m[hm] = { s: 'active', st: 0 }; G.beginStep(hm); await shut();
    { const w = G.homeSpot(); W.teleport(w.x, w.z); await W.loadStatus; for (let i = 0; i < 60; i++) { W.pumpAt(w.x, w.z, 30); const l = W.loadStatus(w.x, w.z, 200); if (l.total && l.built === l.total) break; await sleep(100); } }
    s.m.f2 = { s: 'active', st: 0 }; G.beginStep('f2'); const tg = s.m.f2.tg, fq = G.xz(fs), far = tg && G.xz(tg);
    ok(tg && (tg.kind === 'block' ? Math.hypot(far.x - fq.x, far.z - fq.z) < 5 : B.test.keyAt(far.x, far.z) === B.at('fine')), 'at home its arrow points to the Quiet Quarter (' + (tg && tg.name) + ')');
    for (let i = 0; i < 20; i++) { G.stepSim(4); await sleep(10); } ok(s.m.f2.st === 0, 'and standing at home does not finish it');
    // ---------- the colours
    const key = B.at('fine'), T = D.TUNE.color; s.camp.secrets = {}; const pg = C.progress(key), c = B.test.centre(key);
    ok(pg.need[0] === Math.ceil(pg.all[0] * 0.8) && pg.need[1] === Math.max(1, Math.ceil(pg.all[1] / 2)) && pg.need[2] === Math.ceil(BL.ofBlock('fine').length * 0.6), 'orange ' + pg.need[0] + ' of ' + pg.all[0] + ' stashes, purple ' + pg.need[1] + ' of ' + pg.all[1] + ' stores, green ' + pg.need[2] + ' of ' + pg.all[2] + ' missions');
    for (let i = 0; i < pg.need[0]; i++) { const l = G.ll(c.x + i * 20, c.z); s.camp.secrets['q' + Math.round(l.lat * 20000) + ':' + Math.round(l.lon * 20000)] = 1; }
    ok(C.progress(key).lv[0] === 1 && C.progress(key).lv[1] < 1, 'stashes fill orange alone');
    for (let i = 0; i < pg.need[1]; i++) s.color.b[key].lib['t' + i] = 4; ok(C.progress(key).lv[1] === 1, 'stores fill purple');
    for (const id of BL.ofBlock('fine').slice(0, pg.need[2])) done(id); C.mission('f2'); ok(C.progress(key).lv[2] === 1 && s.color.b[key].done, 'missions fill green, and the block is restored');
    ok(!C.progress('0_0').done && C.progress('0_0').all[2] === home.length, 'home counts the main story (' + home.length + ' missions)');
    U.phone('colour'); await sleep(200); const tx = document.querySelector('.cft-phone').textContent; ok(/Quiet Quarter/.test(tx) && /Show me the way/.test(tx) && /Somebody's block/.test(tx), 'the phone lists the city'); U.closeAll();
    ok(!G.story.awake || G.blocks.mayTake('fine', key, []) && !B.mayTake('care', key, []) && !B.mayTake('fine', '0_0', ['0_0']), 'villains keep to their own blocks, one street at home');
    window.CFT_TEST.drew = 0; U.fullmap && U.fullmap(); await sleep(100); U.closeAll();
    // ---------- everything invited, everything over
    for (const b of BL.LIST) done(b.intro); B.test.tickets(); ok(s.metro.filter(m => m.blk).length === 9 && BL.LIST.every(b => B.open(b.id)), 'nine tickets: every block can be reached');
    for (const id of ['f6', 'h6', 's6', 'k6', 'g6', 'b6']) done(id); s.m.end = undefined; delete s.m.end; delete s.m.party; G.refreshAvailability(); ok(s.m.end && s.m.party, 'the endings bring everybody to one table at home');
    B.settle(null); ok(new Set(Object.values(B.state().at)).size === 8, 'no answer from the map: the eight neighbours as they are');
    B.settle({ '1_0': { road: 20, stores: 2, metro: null, spot: { lat: 45, lon: -73 } }, '0_1': { road: 0, stores: 0, metro: null, spot: null } }); ok(BL.LIST.every(b => B.at(b.id) === '1_0'), 'by the sea: the stories share a block');
  } catch (e) { ok(false, 'blockstest crashed: ' + (e && e.stack || e)); }
  window.__blkDone = true;
})();
