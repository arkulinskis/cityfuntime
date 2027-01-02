/* cft-spot.js (2027-01-02): the stage a boss stands on. The user: "the beautiful design of the bosses gets missed sometimes, because they attack right
   away and the world is too bright around them. make the world gray for the moment of their attack, and have them not attack for a bit. Maybe they can
   criticise the character ... let them also have a little light under their legs so their design can get a nice lit up highlight."

     G.spot = CFTSpot.attach(G, api)   its row: cft-parts.js     words and numbers: D.SPOT (cft-spot-data.js)     test: --spot (tools/live/spottest.js)
     S.want(o, k, r, h)   "this one is on stage now": o = {x, z}, k = how grey (0..1), r / h = its width and height in metres. Ask EVERY frame: the
                          moment nobody asks (beaten, gone, you blacked out, you left) the colour and the light go back by themselves
     S.on                 somebody is on stage (cft-hero.js leaves the light alone then)      S.k   how grey it is right now
     .tick(dt, still)
   Who asks: every boss of cft-payback.js (fight()), the street giants of cft-camp.js (megaTick).
   The grey itself: W.setGloom(k) (cft-world.js, the colour blocks): houses, ground, trees, parked things and the sky; people, figments, the boss, what
   is drawn on the ground and everything that moves keep their colour. The light is the one cft-hero.js made at the start: no new light, so nothing
   has to be rebuilt in the middle of play. What it says before it fights: lecture() in cft-payback.js.
   In the save: nothing. */
(function () {
'use strict';
window.CFTSpot = { attach(G) {
  const W = G.W, D = G.D, THREE = W.THREE, T = D.SPOT, { clamp, gy } = CFTParts.tools(G), S = { on: false, k: 0 };
  let ask = null, glow = null, lit = 0, last = null;
  const L0 = () => G.hero && G.hero.light;
  // the pool of light on the ground, bright at its edge like a footlight ring
  function pool() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 63);
    g.addColorStop(0, 'rgba(255,226,170,.62)'); g.addColorStop(0.55, 'rgba(255,210,140,.42)'); g.addColorStop(0.74, 'rgba(255,232,190,.6)'); g.addColorStop(0.82, 'rgba(255,200,120,.2)'); g.addColorStop(1, 'rgba(255,190,100,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 10, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.renderOrder = 3; m.visible = m.frustumCulled = false; W.scene.add(m); return m;
  }
  let gx = 1e9, gz = 1e9, gs = 0;
  function drape(s, y) {   // it lies on the ground, also on a slope
    const q = glow.position; if (Math.hypot(q.x - gx, q.z - gz) < 0.3 && Math.abs(s - gs) < s * 0.06) return; gx = q.x; gz = q.z; gs = s;
    const a = glow.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, clamp(gy(q.x + a.getX(i) * s, q.z + a.getZ(i) * s) - y, -3, 3)); a.needsUpdate = true;
  }
  S.want = function (o, k, r, h) { if (!ask || k >= ask.k) ask = { x: o.x, z: o.z, k, r: r || 1, h: h || 3 }; };
  S.tick = function (dt, still) {
    if (still) { ask = null; return; }
    const q = ask, to = q ? q.k : 0; ask = null; if (q) last = q;
    if (S.k !== to) { const s = dt * T.fade[to > S.k ? 0 : 1]; S.k = Math.abs(to - S.k) <= s ? to : S.k + Math.sign(to - S.k) * s; W.setGloom(S.k, T.dim * (1 - 0.85 * W.night)); }
    lit = clamp(lit + (q ? dt * 1.4 : -dt * 2), 0, 1); S.on = lit > 0; if (!last) return;
    const L = L0(), e = last, y = gy(e.x, e.z), pulse = 1 + Math.sin(G.rt.t * 2.3) * 0.05;
    if (L) {
      if (!S.on) { L.intensity = 0; L.color.setHex(0xffd36b); L.distance = 14; }   // as cft-hero.js made it
      else { const c = W.camera.position, dx = c.x - e.x, dz = c.z - e.z, d = Math.hypot(dx, dz) || 1, out = e.r * 1.25 + 1.2; L.color.setHex(T.light.col); L.distance = Math.max(7, e.h * T.light.reach); L.position.set(e.x + dx / d * out, y + T.light.up + e.h * 0.05, e.z + dz / d * out); L.intensity = T.light.k * (1 + T.light.night * W.night) * lit * pulse * (1 + Math.min(e.h, 20) * 0.03); }   // on your side of it, low: it shines up at what you see
    }
    if (S.on) { glow = glow || pool(); glow.visible = true; const s = (e.r + 1.1) * 1.5 * (0.6 + 0.4 * lit); glow.scale.set(s, 1, s); glow.position.set(e.x, y + 0.09, e.z); drape(s, y); glow.material.opacity = lit * 0.85 * pulse; } else { if (glow) glow.visible = false; last = null; }
  };
  S.destroy = function () { W.setGloom(0); if (glow) W.scene.remove(glow); };
  return S;
} };
})();
