// Lessons while you play (cft-learn.js) against the pretend course app in harness.py: sounds never stop the lesson, text does.
(async function () {
  const out = window.__learnOut = [], ok = (c, t) => out.push((c ? 'PASS ' : 'FAIL ') + t), sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const G = window.__cft, W = G.W, U = G.ui, F = G.fun, L = G.learn, p = W.player.pos;
    const sim = async s => { for (let i = 0; i < s * 5; i++) { G.stepSim(6); await sleep(40); } };
    if (window.CFT_TEST) window.CFT_TEST.calm = true;
    window.CFT_LEARN_HOST = location.origin; await fetch('/_/api/play/start', { method: 'POST', body: '{}' });
    Object.assign(L.state, { key: 'k'.repeat(43), on: true, cls: 'en' });
    U.closeAll(); for (let i = 0; i < 25 && !L.speaking(); i++) await sim(0.4);
    ok(L.speaking(), 'the lesson plays' + (L.speaking() ? '' : ' (waits: ' + L.reason() + ')'));
    // sounds
    const m = F.spawnMonster('slime', p.x + 6, p.z, {}); m.mad = G.rt.t + 60; m.atkMul = 0; await sim(1);
    ok(L.speaking() && L.reason() === null, 'an angry figment next to you: it goes on'); F.removeMonster(m);
    const by = W.life.peds[0]; if (by) W.say(by.obj, 'What a lovely day for a walk.', 3); await sim(0.6);
    ok(L.speaking(), 'somebody in the street speaks: it goes on');
    L.duck(true); ok(L.speaking() && L.reason() === null, 'softer under a boss\'s line, not stopped'); L.duck(false);
    G.rt.race = { fake: 1 }; const race = L.reason(); G.rt.race = null; ok(race === null, 'a race does not stop it');
    // text
    const d = U.dialog({ name: 'Pat', e: '🙂', lines: ['Something to read.'] }); await sim(0.6);
    ok(!L.speaking() && L.reason() === 'talk', 'a talk to read: it waits');
    U.closeAll(); await Promise.race([d, sleep(300)]); for (let i = 0; i < 10 && !L.speaking(); i++) await sim(0.5);
    ok(L.speaking(), 'and goes on after it' + (L.speaking() ? '' : ' (waits: ' + L.reason() + ')'));
    U.phone('map'); await sim(0.6); ok(!L.speaking(), 'a menu to read: it waits'); U.closeAll();
    L.act('leave');
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack || e)); }
  window.__learnDone = true;
})();
