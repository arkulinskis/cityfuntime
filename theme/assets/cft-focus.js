/* City Fun Time: super visibility (2026-12-30). The user: "all pictures taken of all the creatures now gives you super visibility mode.
   this mode allows you to stop time completely while aiming." Words: D.FOCUS (cft-payback-data.js).
   const X = CFTFocus.attach(G, api)   by cft-game.js after G.aim (G.focus = X). api: {bump}
   Every creature of the Dex photographed -> save.focus = 1 for good. From then on, while you hold the right button to aim on foot, the world
   gets a frame of next to nothing (cft-game.js step(): dt 1e-5, W.frame({still}): you, your camera and your sight keep the real one).
   Shots leave your hand and hang in the air until you let go. Every figment and creature near you is marked through walls meanwhile.
   X.have() · X.still() is time standing now? · X.live(dt) what still runs · X.tick(dt) · Tests: tools/live/paybacktest.js */
(function () {
'use strict';
function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, T = D.FOCUS, shell = U.canvas.parentElement;
  let alive = true, on = false, lookT = 0, marks = [], t0 = 0;
  const X = {};
  X.have = () => !!G.save.focus;
  X.all = () => { const d = G.chaos && G.chaos.summary(); return !!d && d.dexGot >= d.dexAll; };
  X.still = () => alive && X.have() && !!G.aim && G.aim.on() && !W.aimSoft && G.state() === 'play' && !G.rt.busy && !U.isOpen() && W.ride().mode !== 'drive' && !(G.fun && G.fun.dying);
  const tint = document.createElement('div'); tint.className = 'cft-still'; tint.hidden = true; tint.innerHTML = '<b>👁️ TIME STANDS STILL</b><small>Let go and it all happens at once</small>'; shell.insertBefore(tint, shell.querySelector('[data-layer]'));
  const DOTG = new W.THREE.RingGeometry(0.78, 1, 28), mats = {};
  const matOf = c => mats[c] || (mats[c] = new W.THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, fog: false, side: W.THREE.DoubleSide }));
  function show() {   // a ring round everything alive, also behind walls
    const p = W.player.pos, put = (x, y, z, r, c) => { const m = new W.THREE.Mesh(DOTG, matOf(c)); m.position.set(x, y, z); m.scale.setScalar(r); m.renderOrder = 60; W.scene.add(m); marks.push(m); }, near = (x, z) => Math.hypot(x - p.x, z - p.z) < T.r;
    for (const m of G.fun.monsters) if (!m.dead && !m.hidden && near(m.x, m.z)) put(m.x, m.obj.position.y + (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1) * 0.5, m.z, Math.max(0.8, m.r * 1.5), 0xff3b5c);
    if (G.camp) for (const m of G.camp.megas) if (!m.dead && near(m.x, m.z)) put(m.x, W.standAt(m.x, m.z) + m.h * 0.5, m.z, m.r * 1.4, 0xffc21f);
    if (G.chaos) for (const c of G.chaos.rot.concat(G.chaos.critters)) if (c.obj && c.obj.parent && near(c.x, c.z)) put(c.x, c.obj.position.y + 0.7, c.z, 0.7, 0x35e0c5);
  }
  function hide() { for (const m of marks) W.scene.remove(m); marks = []; }
  function set(v) {
    if (v === on) return; on = v; tint.hidden = !v; shell.classList.toggle('stilled', v); W.frozen = v; G.rt.still = v;
    if (v) { t0 = performance.now(); show(); api.bump('timestops'); if (G.chaos) G.chaos.synth.chirp(700, 120, 0.4, 'sine', 0.06); } else { hide(); if (G.chaos && performance.now() - t0 > 250) G.chaos.synth.chirp(140, 900, 0.22, 'sine', 0.06); }
  }
  X.update = () => { set(X.still()); if (on) for (const m of marks) m.quaternion.copy(W.camera.quaternion); return on; };
  X.live = dt => { G.aim.tick(dt, false); G.fun.coolTick(dt); };
  X.give = quiet => { if (G.save.focus) return; G.save.focus = 1; G.dirty(true); if (quiet) return; U.banner(T.e + ' ' + T.n + '!', T.d, 'done'); U.confetti(); G.log(T.n + ': time stops while you aim', T.e); };
  X.tick = function (dt) { if (!alive || X.have() || (lookT -= dt) > 0) return; lookT = 3; if (!G.rt.busy && X.all()) X.give(); };
  X.destroy = () => { set(false); alive = false; tint.remove(); DOTG.dispose(); for (const c in mats) mats[c].dispose(); };
  return X;
}
window.CFTFocus = { attach };
})();
