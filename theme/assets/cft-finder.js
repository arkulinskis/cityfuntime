/* City Fun Time: the Nosy-O-Meter, a hot-and-cold finder for the stashes in the tight gaps (2026-12-28, the user: "how do i find the
   objects in the tight streets? can there be a hot or cold device i can enable to make it easier to find? can be voiced so you can find
   it with ears"). X (or the 👃 button, or phone -> Colour) switches it on and off. While it is on:
     beeps    faster and higher the closer the nearest hidden stash is; they come from the side it is on, and sound dull when it is
              behind you: turn until they are clear and in the middle, then walk
     a voice  freezing, cold, warm, hot, boiling; "warmer" / "colder" while you walk
     a card   the same for the eyes: the word, five bars and an arrow to the side it is on
   It stays with one stash until another one is clearly nearer. Quiet in scenes, talks and menus; no voice over a joke from above.
     G.finder = CFTFinder.attach(G)   .toggle(on?)  .found()  .sense() -> {d, pan, front, level} or null  .tick(dt, paused)  .destroy()
   Knobs: D.TUNE.finder. State: settings.finder. Voice: tools/voice_finder.py (vo/cftnose1/). Test: tools/live/snagtest.js. */
(function () {
'use strict';
const LV = ['freezing', 'cold', 'warm', 'hot', 'boiling'], ICON = ['🧊', '❄️', '🌤️', '🔥', '🌋'], COL = ['#7cc4ff', '#5b8def', '#ffb52e', '#ff7a2f', '#ff3355'];
// how many takes there are of each (tools/voice_finder.py LINES)
const VO = { on: 2, off: 1, freezing: 3, cold: 3, warm: 3, hot: 3, boiling: 3, warmer: 3, colder: 3, found: 2, none: 1 };
function attach(G) {
  const D = G.D, W = G.W, U = G.ui, T = D.TUNE.finder, shell = U.canvas.parentElement, S = { log: [], beeps: 0 };
  let alive = true, ax = null, cur = null, beepT = 0, lookT = 0, sinceSaid = 99, level = -1, ref = null, last = null, voice = null, turn = 0, hinted = false;
  const el = document.createElement('button'); el.type = 'button'; el.className = 'cft-nose'; el.hidden = true;
  el.innerHTML = '<span data-ni aria-hidden="true">👃</span><b data-nt></b><i class="cft-nbars" aria-hidden="true"><u></u><u></u><u></u><u></u><u></u></i><em data-na aria-hidden="true"></em><kbd>X</kbd>';
  (shell.querySelector('.cft-tc') || shell).appendChild(el); el.addEventListener('click', () => { S.toggle(); el.blur(); });
  const $ = q => el.querySelector(q), set = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  const root = () => window.CFT_VO_BASE || ((window.ArkMusic && window.ArkMusic.base) || 'https://arkvital-media.addanapp.workers.dev/').replace(/music\/?$/, '');
  const loud = () => G.save.settings.sound && !(window.CFT_TEST && window.CFT_TEST.mute !== false);
  const on = S.on = () => !!G.save.settings.finder, story = () => !!(G.storyOn && G.storyOn()) && !(G.life && G.life.quiet && G.life.quiet());
  const busy = () => !!(W.cine || U.talking() || G.rt.busy || U.menuOpen() || G.camp && G.camp.inIntro && G.camp.inIntro());
  const spots = () => { const c = G.camp, had = (G.save.camp && G.save.camp.secrets) || {}; return c ? c.spots.filter(s => !had[s.id]) : []; };
  // the stash it points at: the nearest, but it keeps its choice until another is clearly nearer
  function pick() {
    const p = W.player.pos, far = s => Math.hypot(s.x - p.x, s.z - p.z); let b = null, bd = T.range;
    for (const s of spots()) { const d = far(s); if (d < bd) { bd = d; b = s; } }
    if (cur && b && cur !== b && spots().includes(cur) && far(cur) < bd + T.keep && far(cur) < T.range) b = cur;
    if (b !== cur) { ref = null; level = -1; } cur = b;
  }
  S.sense = function () {
    if (!cur) return null;
    const p = W.player.pos, dx = cur.x - p.x, dz = cur.z - p.z, d = Math.hypot(dx, dz) || 0.01, y = W.cam.yaw, sn = Math.sin(y), cs = Math.cos(y);
    let k = 0; while (k < 4 && d < T.bands[k]) k++;
    return { d, pan: (dx * cs - dz * sn) / d, front: -(dx * sn + dz * cs) / d, level: k };
  };
  function audio() { if (!ax) ax = new (window.AudioContext || window.webkitAudioContext)(); if (ax.state === 'suspended') ax.resume(); return ax; }
  function beep(q) {
    S.beeps++; if (!loud()) return;
    try { const a = audio(), t = a.currentTime, near = 1 - Math.min(1, q.d / T.bands[0]), o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(), pan = a.createStereoPanner ? a.createStereoPanner() : null;
      o.type = 'triangle'; o.frequency.setValueAtTime(330 + 850 * near * near, t); o.frequency.exponentialRampToValueAtTime((330 + 850 * near * near) * 1.12, t + 0.07);
      f.type = 'lowpass'; f.frequency.value = q.front > 0 ? 5200 : 900 + 1500 * (1 + q.front);   // behind you: dull
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(T.beep * (q.front > 0 ? 1 : 0.7), t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      o.connect(f); f.connect(g); if (pan) { pan.pan.value = Math.max(-1, Math.min(1, q.pan)) * 0.9; g.connect(pan); pan.connect(window.CFTVolume.out(a, 'sfx')); } else g.connect(window.CFTVolume.out(a, 'sfx'));
      o.start(t); o.stop(t + 0.16);
    } catch (e) { /* no audio */ }
  }
  function say(key) {
    if (G.jokes && G.jokes.now && key !== 'found') return; sinceSaid = 0; S.log.push(key); if (S.log.length > 60) S.log.shift(); if (!loud()) return;
    try { if (voice) voice.pause(); voice = new Audio(root() + 'vo/cftnose1/' + key + (turn++ % VO[key]) + '.mp3'); window.CFTVolume.play(voice, T.vol); const v = voice.play(); if (v && v.catch) v.catch(() => {}); } catch (e) { /* no audio */ }
  }
  S.toggle = function (want) {
    const now = want == null ? !on() : !!want; if (now === on() && want != null) return now;
    G.save.settings.finder = now; G.dirty(); cur = null; level = -1; ref = null; beepT = 0.9; lookT = 0; last = null; say(now ? 'on' : 'off');
    U.feed('👃', now ? 'Nosy-O-Meter on: beeps get faster the closer you are' : 'Nosy-O-Meter off'); draw(null); return now;
  };
  S.changed = () => { const v = on(); G.save.settings.finder = !v; S.toggle(v); };   // the tick box in the phone wrote the setting itself
  S.found = () => { cur = null; level = -1; ref = null; beepT = 1.8; if (on()) say('found'); };
  function draw(q) {
    // off: the button turns up when something is hidden close by, so you learn that it exists
    const near = !on() && story() && !busy() && spots().some(s => Math.hypot(s.x - W.player.pos.x, s.z - W.player.pos.z) < T.offer);
    el.hidden = !story() || !(on() || near); if (el.hidden) return;
    el.classList.toggle('on', on()); el.setAttribute('aria-pressed', on()); el.title = on() ? 'Nosy-O-Meter: hot and cold for hidden stashes. X switches it off' : 'Something is hidden near here. X: the Nosy-O-Meter beeps the way';
    const k = q ? q.level : -1; set($('[data-ni]'), on() && q ? ICON[k] : '👃'); set($('[data-nt]'), !on() ? 'Something hidden here' : q ? LV[k].toUpperCase() : 'Nothing near');
    el.style.setProperty('--nc', q ? COL[k] : '#8a84a8'); el.querySelectorAll('u').forEach((u, i) => u.classList.toggle('f', on() && i <= k));
    set($('[data-na]'), !on() || !q ? '' : q.d < 3 ? '⬇' : Math.abs(q.pan) < 0.3 ? (q.front > 0 ? '⬆' : '⬇') : q.pan < 0 ? '⬅' : '➡');
  }
  S.tick = function (dt, paused) {
    if (!alive) return; lookT -= dt; sinceSaid += dt;
    if (lookT <= 0) { lookT = 0.25; if (on()) pick(); draw(on() ? S.sense() : null); }
    if (!on() || !story()) return; if (paused || busy()) return;
    const q = S.sense();
    if (!q) { if (last !== 'none' && sinceSaid > 3) { last = 'none'; say('none'); } return; } last = 'some';
    beepT -= dt; if (beepT <= 0) { beepT = T.fast + (T.slow - T.fast) * Math.pow(Math.min(1, q.d / T.bands[0]), 0.8); beep(q); }
    // the word: at once when it gets hotter, a little past the line when it gets colder (no chatter on the border)
    if (level < 0 || q.level > level || (q.level < level && q.d > T.bands[level - 1] * 1.12)) { if (sinceSaid > T.gap) { level = q.level; ref = q.d; say(LV[level]); } }
    else { if (ref == null) ref = q.d; const by = Math.max(7, ref * 0.16);
      if (sinceSaid > T.trend && Math.abs(q.d - ref) > by) { say(q.d < ref ? 'warmer' : 'colder'); ref = q.d; } }
  };
  S.VO = VO; S.at = () => cur;
  S.destroy = () => { alive = false; el.remove(); if (voice) voice.pause(); if (ax) ax.close().catch(() => {}); };
  return S;
}
window.CFTFinder = { attach };
})();
