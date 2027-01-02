// The Villain Dex (2027-01-01): the page, the suggestion, the arrow, and the phone's categories. Run inside the game page by tools/live/game_test.py (--villains). Lines: PASS / FAIL count, INFO is only shown.
window.__villainsOut = []; window.__villainsDone = false;
(async () => {
  const out = window.__villainsOut, ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m), G = window.__cft, U = G.ui, D = G.D, W = G.W, s = G.save, V = G.villains, sleep = ms => new Promise(r => setTimeout(r, ms));
  window.CFT_TEST = { norender: true, calm: true, outposts: false }; U.closeAll(); G.debugGod = true;
  const body = () => document.querySelector('[data-pbody]'), act = v => { const b = document.querySelector('[data-act="villain"][data-v="' + v + '"]'); if (b) b.click(); return !!b; };
  try {
    ok(!!V, 'the part is there');
    const ids = G.payback.ids().filter(i => i !== 'taxman'); ok(ids.length === 21 && ids.every(i => D.VILLAINS.BOSS[i] && D.VILLAINS.FACES.includes(i)), 'every boss that comes for smashing has a page entry and a picture (' + ids.length + ')');
    const words = ids.map(i => G.payback.words(i)); ok(words.every(t => t.n && t.after > 0), 'and its words');
    // a fresh life
    s.payback = {}; for (const k in s.counters) if (/^(rb_|smash_|wrecks$|trees_down$)/.test(k)) s.counters[k] = 0; s.taxman = undefined; s.money = 500; s.track = null; G.rt.pinGoal = null; G.marks().nav = null;
    ok(!V.started() && V.list().every(q => q.state === 'call' && !q.met), 'a new life has met nobody');
    s.counters.smash_meter = 9; ok(V.started() && V.next().id === 'meter' && V.next().left === 2, 'nine meters down: that one is suggested, ' + V.next().left + ' to go');
    U.phone('vdex'); const t0 = body().textContent;
    ok(document.querySelectorAll('.cft-vcard').length === 22 && /0 \/ 22 villains/.test(t0), '22 cards, the Tax Man too'); ok(/Smash 2 more parking meters/.test(body().querySelector('.cft-vbig').textContent), 'the top says what to smash');
    ok(!ids.some(i => t0.includes(G.payback.words(i).n)) && !/undefined|NaN|\{\w+\}/.test(t0), 'names stay a secret until you meet them'); ok(document.querySelector('[data-ptitle]').textContent === 'Villain Dex', 'the page is called Villain Dex');
    act('see:judge'); await sleep(30); ok(/more benches/.test(body().querySelector('.cft-vbig').textContent), 'tapping a card shows that one');
    // all its states
    s.payback = { meter: 'done', agent: 'done', king: 'on', tree: 'due', watts: 'due' }; U.closeAll(); U.phone('vdex'); const t1 = body().textContent;
    ok(/2 \/ 22/.test(t1) && t1.includes(G.payback.words('meter').short) && t1.includes(G.payback.words('king').n) && /How to win: [A-Z]/.test(t1) && !/rumor|\.\./.test(t1) && [...document.querySelectorAll('.cft-vcard b')].every(b => b.textContent), 'beaten and met ones have names, and a way to win'); ok(V.waiting() === 2, 'two wait for you to sleep');
    act('see:agent'); ok(/You keep/.test(body().querySelector('.cft-vbig').textContent), 'a beaten one says what you keep'); act('see:watts'); ok(/after dark/.test(body().querySelector('.cft-vbig').textContent), 'Sir Watts only comes after dark');
    act('see:tax'); ok(/in your pocket/.test(body().querySelector('.cft-vbig').textContent) && !/undefined|NaN/.test(body().textContent), 'the Tax Man: what to carry'); U.closeAll();
    for (const i of ids) s.payback[i] = 'done'; s.taxman = { paid: 1, won: 1, lost: 0 }; U.phone('vdex'); ok(/22 \/ 22/.test(body().textContent) && !V.next() && !/undefined/.test(body().textContent), 'all beaten: 22 / 22'); U.closeAll();
    // the arrow: for every boss something real, or a word about where
    s.payback = {}; s.taxman = undefined; const found = [], not = []; for (const i of ids) (V.find(i) ? found : not).push(i); out.push('INFO from here the arrow knows ' + found.length + ' of 21; not near: ' + not.join(', ')); ok(found.length >= 12 && ['agent', 'belle', 'tree', 'bin'].every(i => found.includes(i)), 'most of them have something to smash near the start');
    const q = found.find(i => !['agent', 'belle', 'tree', 'king'].includes(i)); U.phone('vdex'); act('see:' + q); ok(act('hunt:' + q), 'Show me where'); ok(!U.phoneOn(), 'closes the phone'); G.stepSim(40);
    const g = G.currentGoal(); ok(g && g.label === 'Smash ' + D.VILLAINS.BOSS[q].what[1] && /more and somebody/.test(g.sub), 'the gold arrow goes there: ' + (g && g.label + ' · ' + g.sub));
    const at = V.find(q), e = W.nearestKind(at.x, at.z, 3, at.k), n0 = V.list().find(x => x.id === q).n; W.hitProp(e, 99, { x: 1, z: 0 }); G.stepSim(200);
    if (W.isSmashed(e.key)) { const g2 = G.currentGoal(); ok(!g2 || Math.hypot(g2.x - at.x, g2.z - at.z) > 0.5, 'smashed: the arrow goes on to the next'); ok(V.list().find(x => x.id === q).n === n0 + 1, 'and it counts'); } else out.push('INFO no way to smash it from here');
    { V.stop(); const k = D.VILLAINS.look; D.VILLAINS.look = D.VILLAINS.houses = 0.01; V.hunt('duck'); G.stepSim(40); ok(!G.currentGoal() && /^Look for giant ducks/.test(V.card().t), 'none near: the card says what to look for, and no arrow leads elsewhere'); D.VILLAINS.look = k; D.VILLAINS.houses = 130; V.stop(); V.hunt(q); }
    s.payback[q] = 'due'; G.stepSim(40); ok(!V.hunting(), 'called: the arrow stops'); V.hunt('bin'); G.rt.pinGoal = Object.assign(G.ll(W.player.pos.x + 200, W.player.pos.z), { name: 'x' }); G.stepSim(40); ok(!V.hunting(), 'another goal ends it too'); G.rt.pinGoal = null;
    // the phone's categories
    s.settings.allApps = true; U.phone(); const gs = [...document.querySelectorAll('.cft-agroup')]; ok(gs.length === 7 && gs.every(x => x.querySelector('h4').textContent && x.querySelectorAll('.cft-app').length <= 5), 'seven categories, one row each: ' + gs.map(x => x.querySelector('h4').textContent).join(' · '));
    const cut = [...document.querySelectorAll('.cft-app b')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent); ok(!cut.length, 'no name is cut off ' + cut.join());
    U.closeAll(); ok(!G.parts.broken.some(b => b.part === 'villains'), 'and ticks');
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  G.debugGod = false; window.__villainsDone = true;
})();
