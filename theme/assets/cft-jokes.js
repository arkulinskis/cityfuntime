/* City Fun Time: a voice from above tells a joke on the way to the next thing (2026-12-28, the user: "everytime you collect
   something and have to run and get another thing then the joke can play. it can be done in a voice of god so with echo rumblings.
   if it is a final thing to collect then no joke is said"; later: "nice to get a joke after taking the first picture. same applies to
   other missions too"). Between two errands of a mission: things to collect, pictures, visits, deliveries, shopping, places to go.
   Only while there is another one to do, not in the quiet last missions, never in a
   race or a chase, never over somebody who is talking, and not with a figment on you. One at a time: what you pick up during a joke
   starts no second one. All of them are heard once before any comes back. With the sound off you get the words alone.
   The words are shown too: the setup, then the punchline when it is said. Clips: tools/voice_jokes.py + tools/jokes.txt.
     G.jokes = CFTJokes.attach(G)   .fetched(missionId) by collect(), completeStep, visits and deliveries in cft-game.js   .tick(dt)   .stop()   .now   .destroy()
   Knobs: D.TUNE.jokes. State: save.jokes (how many were told). Setting: "Jokes from above" (settings.jokes). */
(function () {
'use strict';
function attach(G) {
  const D = G.D, W = G.W, U = G.ui, T = D.TUNE.jokes, V = window.CFT_JOKEVO || { list: [] }, L = V.list, shell = U.canvas.parentElement;
  const S = { now: null, told: 0 }; let alive = true, ax = null, wait = null;
  const box = document.createElement('div'); box.className = 'cft-joke'; box.hidden = true; box.setAttribute('role', 'status'); box.innerHTML = '<p data-a></p><p data-b></p>'; (shell.querySelector('.cft-hud') || shell).appendChild(box);
  const [A, B] = box.children, root = () => window.CFT_VO_BASE || ((window.ArkMusic && window.ArkMusic.base) || 'https://arkvital-media.addanapp.workers.dev/').replace(/music\/?$/, '');
  const loud = () => G.save.settings.sound && !(window.CFT_TEST && window.CFT_TEST.mute !== false);
  const order = i => { const n = L.length, r = Math.floor(i / n); return (i * 67 + r * 31) % n; };   // 67 shares no factor with the list's length (the suite checks): each once, far apart
  const ERRAND = new Set(['collect', 'photo', 'visit', 'deliver', 'buy', 'go', 'pay', 'dance', 'quiz']);
  // how many errands are still to run in this step (0 = none: no joke)
  const left = id => { const st = G.curStep(id), ms = G.save.m[id]; if (!st || !ms || ms.s === 'done' || !ERRAND.has(st.do) || st.at === 'here' || /^z-/.test(id)) return 0;
    return st.do === 'collect' ? (ms.items ? ms.items.filter(q => !q[2]).length : 0) : st.do === 'visit' ? st.kinds.length - (ms.p || []).length : st.do === 'deliver' ? (st.n || 1) - (+ms.p || 0) : 1; };
  // A step is done and the next one has begun. After the last thing to collect only another round of the same kind counts (bringing it back is not).
  S.next = (id, was) => { const st = G.curStep(id); if (st && ERRAND.has(was) && (was !== 'collect' || ['collect', 'photo', 'visit', 'buy'].includes(st.do))) S.fetched(id); };
  const busy = () => { const p = W.player.pos, F = G.fun, rt = G.rt; return !!(U.talking() || rt.busy || rt.race || rt.chase || W.cine || F && (F.dying || F.monsters.some(m => !m.dead && m.mad > rt.t && Math.hypot(m.x - p.x, m.z - p.z) < 14))); };
  S.on = () => alive && L.length > 0 && G.save.settings.jokes !== false && !(window.CFT_TEST && !window.CFT_TEST.jokes);
  S.left = left; S.order = order;
  S.fetched = id => { if (!(G.learn && G.learn.active()) && S.on() && !S.now && left(id) > 0) wait = { id, t: T.after, n: left(id) }; };
  function audio() { if (!ax) ax = new (window.AudioContext || window.webkitAudioContext)(); if (ax.state === 'suspended') ax.resume(); return ax; }
  function tell(id) {
    const s = G.save, i = s.jokes >= 0 ? s.jokes : 0, q = L[order(i)], j = S.now = { id, q, t: 0, said: 0, ready: !loud() }; s.jokes = i + 1; G.dirty(); S.told++;
    if (loud()) { try { audio(); } catch (e) { j.ready = true; return; }
      const late = setTimeout(() => { j.ready = true; }, 2500);   // a slow line: the words don't wait for ever
      fetch(root() + V.dir + q[0] + '.mp3').then(r => { if (!r.ok) throw new Error('joke ' + r.status); return r.arrayBuffer(); }).then(b => ax.decodeAudioData(b)).then(buf => {
        if (S.now !== j || j.ready) return; clearTimeout(late); const src = j.src = ax.createBufferSource(), g = j.g = ax.createGain(); src.buffer = buf; g.gain.value = T.vol; src.connect(g); g.connect(window.CFTVolume.out(ax, 'speech')); src.start(); j.ready = true;
      }).catch(() => { j.ready = true; }); }
  }
  S.stop = function () { const j = S.now; wait = null; S.now = null; box.hidden = true; if (j && j.src) { try { j.g.gain.setTargetAtTime(0, ax.currentTime, 0.12); j.src.stop(ax.currentTime + 0.6); } catch (e) { /* it had ended */ } } };
  S.tick = function (dt) {
    if (wait) { if (!S.on() || !left(wait.id)) wait = null; else if ((wait.t -= dt) <= 0) { if (!busy()) { const id = wait.id; wait = null; tell(id); } else if (wait.t < -T.patience) wait = null; } }
    const j = S.now; if (!j || !j.ready) return;
    if (!S.on() || U.talking() || W.cine || document.hidden) return S.stop();   // somebody has something to say
    j.t += dt; const q = j.q;
    if (j.said < 1 && j.t > 0.4) { j.said = 1; A.textContent = q[4]; B.textContent = ''; box.hidden = false; }
    if (j.said < 2 && j.t > q[1]) { j.said = 2; B.textContent = q[5]; }
    if (j.said < 3 && q[2] && j.t > q[2]) { j.said = 3; A.textContent = q[5]; B.textContent = '(' + q[6] + ')'; }
    if (j.t > q[3] - 0.6) { box.hidden = true; if (j.t > q[3]) S.now = null; }
  };
  S.destroy = () => { S.stop(); alive = false; box.remove(); if (ax) ax.close().catch(() => {}); };
  return S;
}
window.CFTJokes = { attach };
})();
