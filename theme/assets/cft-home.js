/* City Fun Time: your homes from the inside (2026-12-30, the user: "can you make properties enterable? so they can show stuff that i bought?...
   you did a great job with a cinema, so something like that"). E at your door (cft-game.js, G.homes) goes in. You walk round in a room that
   is open towards you, like a stage: seven of them, one per D.APARTMENTS tier, and in it stands what you own:
     furniture (D.ITEMS type 'furniture')   each at its own place, and each does something with E
     gear and rides                         in frames on the side walls; boards, scooter and bicycle stand by the door
     films you saw, city blocks you own     posters and flags · sweetheart, children, pets, on the couch Cousin Max: they live here
   G.home = CFTHome.attach(G, {bump})
     .enter(home)   a row of save.homes; resolves when you are back on the street      .on
     .test          {room, go(id), spots()} for tools/live/hometest.js
   The room is drawn by cft-inside.js (G.inside.enter). Metres: x left to right, z 0 = the back wall, towards you = +z. A thing = a function
   in THINGS(o) that adds shapes with o.add, blocks the floor with o.solid and offers E with o.spot. A new piece of furniture: a row in
   D.ITEMS, a function in THINGS, a place in PLAN.
   State: save.homeFun = {d: day, got: {piano: 1...}}: what cheers you up once a day. Counters: homevisits. Words: DATA at the end. */
(function () {
'use strict';
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(Math.random() * a.length)], mix = (a, b, k) => a + (b - a) * k;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, save = () => G.save, X = D.HOME, S = { on: false, room: null };
  let alive = true;
  const chirp = (...a) => { if (G.chaos) G.chaos.synth.chirp(...a); };
  // something nice, once a day
  function daily(key, happy, energy) { const s = save(); if (!s.homeFun || s.homeFun.d !== s.day) s.homeFun = { d: s.day, got: {} }; if (s.homeFun.got[key]) return false; s.homeFun.got[key] = 1; if (happy) G.addHappy(happy); if (energy) G.addEnergy(energy); G.dirty(); return true; }

  S.enter = async function (home) {
    if (S.on || !G.inside || G.inside.on) return null;
    if (W.ride().mode !== 'foot' && (G.save.equip.ride || W.ride().mode === 'drive')) G.toggleRide();
    const h = home || save().apt, room = make(h); S.on = true; S.room = room; let r = null;
    try { r = await G.inside.enter(room); } finally { S.on = false; S.room = null; }
    if (!alive) return null;
    api.bump('homevisits'); G.dirty(true);
    if (r && r.sleep) await G.sleep();   // a mission waits for this night: it goes on in the street
    if (r && r.phone) U.phone('homes');
    return r;
  };

  // ------------------------------------------------------------------ one home
  function make(home) {
    const tier = clamp(home.tier || 0, 0, 6), R = X.rooms[tier], { w, d, h } = R, s = save(), own = k => !!s.owned[k], apt = D.APARTMENTS[tier];
    const o = { name: apt.n, cls: 'cft-homein', music: true, result: {} };
    let K = null, me = null, t = 0, near = null, busy = false, sit = null, sayT = 0, step = 0, yaw = 0, drag = null, clockAt = -1, view = null;
    const solids = [], spots = [], ticks = [], folk = [], keys = {}, stick = { x: 0, y: 0, id: null };
    const pos = { x: -w / 2 + 1, z: d - 1.3, yaw: -Math.PI / 2 }, cam = { x: 0, y: 2.4, z: d + 3, lx: 0, ly: 1, lz: 1 };
    o.html = '<p class="cft-hall-say" data-say hidden></p><div class="cft-home-t"><b>' + apt.e + ' ' + esc(apt.n) + '</b><span>' + esc(home.label || '') + '</span><span data-me></span></div>' +
      '<div class="cft-home-b"><button type="button" data-a="use" class="cft-home-e" hidden><kbd>E</kbd><span data-e></span></button><button type="button" data-a="phone">📱 <span>Your homes</span></button><button type="button" data-a="leave">🚪 <span>Leave</span><kbd>Esc</kbd></button></div>' +
      '<div class="cft-home-stick" data-stick><i></i></div>';
    const $ = q => K.el.querySelector(q), say = (x, who) => { const e = $('[data-say]'); e.innerHTML = (who ? '<b>' + esc(who) + ':</b> ' : '') + esc(x); e.hidden = false; sayT = 3.6; };
    const night = () => { const c = G.save.clock; return c < 6.5 || c > 19.5 ? 1 : c < 8 ? (8 - c) / 1.5 : c > 18 ? (c - 18) / 1.5 : 0; };

    o.build = function (k) {
      K = k; S.kit = k; const { scene, camera, rbox, canvasTex } = K, lam = p => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, p)), low = (x, y) => 0.62 + 0.38 * clamp(y / 1.6, 0, 1);
      camera.near = 0.1; camera.far = 60; camera.updateProjectionMatrix(); scene.background = new THREE.Color(0x15101f);
      const L = o.L = { hemi: new THREE.HemisphereLight(0xfff2dc, 0xb5a2a4, 0.72), sun: new THREE.DirectionalLight(0xfff0d0, 0.5), lamp: new THREE.PointLight(0xffc987, 0.6, Math.max(w, d) * 1.3, 1.4) };
      L.sun.position.set(-w * 0.4, h * 2, d * 1.4); L.lamp.position.set(w * 0.12, h - 0.4, d * 0.55); scene.add(L.hemi, L.sun, L.lamp);
      const P = K.parts(), glowP = K.parts(), soft = canvasTex(128, 128, (g, n) => { const q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.5, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); });
      const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (r1, r2, len, n) => new THREE.CylinderGeometry(r1, r2, len, n || 18), ball = (r, n) => new THREE.SphereGeometry(r, n || 16, 12);
      const add = (geo, c, x, y, z, a, sh) => P.add(geo, c, x, y, z, 0, a || 0, 0, sh === false ? null : low);
      const sheet = (gw, gh, mat, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); scene.add(m); return m; };
      const pic = (cw, ch, paint) => new THREE.MeshBasicMaterial({ map: canvasTex(cw, ch, paint) });
      const emo = (e, bg) => pic(128, 128, (g, n) => { g.fillStyle = bg || '#fff8ea'; g.fillRect(0, 0, n, n); g.font = '78px "cft-emoji", "Segoe UI Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, n / 2, n / 2 + 6); });
      const shadow = (x, z, a, b) => { const m = sheet(a, b, new THREE.MeshBasicMaterial({ map: soft, color: 0x100818, transparent: true, opacity: 0.42, depthWrite: false }), x, 0.012 + shadow.n++ * 0.0006, z, -Math.PI / 2); m.renderOrder = 1; }; shadow.n = 0;
      const solid = (x, z, a, b) => solids.push([x - a / 2, x + a / 2, z - b / 2, z + b / 2]);
      const spot = (id, x, z, r, text, fn) => { const q = { id, x, z, r, t: text, fn }; spots.push(q); return q; };

      // ---- the shell: floor, walls, ceiling (seen from below only), skirting
      const grain = canvasTex(512, 512, (g, n) => {
        g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
        if (R.floor === 'plank' || R.floor === 'herring') { const m = R.floor === 'plank' ? 8 : 4; for (let i = 0; i < m; i++) for (let j = 0; j < 3; j++) { const v = 205 + Math.random() * 50 | 0, a = n / m, b = n / 2, y = (j * b + (i * 137) % b) - b; g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(i * a, y, a, b); g.strokeStyle = 'rgba(40,20,10,.35)'; g.lineWidth = 2; g.strokeRect(i * a, y, a, b); g.strokeStyle = 'rgba(60,30,10,.10)'; for (let q = 0; q < 5; q++) { const x = i * a + Math.random() * a; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 5, y + b / 3, x - 5, y + b / 1.5, x, y + b); g.stroke(); } } }
        else if (R.floor === 'marble') { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 232 + ((i + j) % 2) * 18; g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(i * 128, j * 128, 127, 127); g.strokeStyle = 'rgba(120,110,130,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(i * 128, j * 128 + Math.random() * 128); g.bezierCurveTo(i * 128 + 40, j * 128 + 20, i * 128 + 80, j * 128 + 110, i * 128 + 127, j * 128 + Math.random() * 128); g.stroke(); } }
        else { for (let i = 0; i < 260; i++) { const v = 200 + Math.random() * 50 | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.35)'; g.beginPath(); g.arc(Math.random() * n, Math.random() * n, 6 + Math.random() * 40, 0, 7); g.fill(); } } });
      const tile = (tex, u, v) => { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(u, v); return tex; };
      const fl = sheet(w, d, new THREE.MeshLambertMaterial({ map: tile(grain, w / 3, d / 3), color: R.floorC }), 0, 0, d / 2, -Math.PI / 2); fl.receiveShadow = false;
      const wallTex = canvasTex(512, 512, (g, n) => {
        const q = g.createLinearGradient(0, 0, 0, n); q.addColorStop(0, '#fff'); q.addColorStop(0.75, '#f3f3f3'); q.addColorStop(1, '#a9a4ac'); g.fillStyle = q; g.fillRect(0, 0, n, n);
        if (R.wall === 'brick') { for (let y = 0; y < 24; y++) for (let x = -1; x < 9; x++) { const v = 0.72 + Math.random() * 0.28; g.fillStyle = 'rgba(' + (255 * v | 0) + ',' + (245 * v | 0) + ',' + (240 * v | 0) + ',.9)'; g.fillRect(x * 57 + (y % 2) * 28 + 2, y * 21.3 + 2, 53, 17.5); } g.globalCompositeOperation = 'multiply'; g.fillStyle = q; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'source-over'; }
        else if (R.wall === 'stripe') { g.fillStyle = 'rgba(120,80,60,.10)'; for (let x = 0; x < 16; x++) g.fillRect(x * 32, 0, 14, n); }
        else if (R.wall === 'panel') { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 5; for (let x = 0; x < 4; x++) g.strokeRect(x * 128 + 16, 300, 96, 180); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(0, 276, n, 9); } });
      const wallMat = u => new THREE.MeshLambertMaterial({ map: (q => { q.needsUpdate = true; q.wrapS = THREE.RepeatWrapping; q.repeat.set(u, 1); return q; })(wallTex.clone()), color: R.wallC });
      sheet(w, h, wallMat(Math.round(w / 3)), 0, h / 2, 0); sheet(d, h, wallMat(Math.round(d / 3)), -w / 2, h / 2, d / 2, 0, Math.PI / 2); sheet(d, h, wallMat(Math.round(d / 3)), w / 2, h / 2, d / 2, 0, -Math.PI / 2);
      sheet(w, d, new THREE.MeshLambertMaterial({ color: R.ceil || 0xf3ead9 }), 0, h, d / 2, Math.PI / 2);
      const TR = R.trim; add(box(w, 0.12, 0.04), TR, 0, 0.06, 0.02); for (const q of [-1, 1]) { add(box(0.04, 0.12, d), TR, q * (w / 2 - 0.02), 0.06, d / 2); add(box(0.12, h, 0.12), TR, q * (w / 2 + 0.05), h / 2, d + 0.05, 0, false); }
      add(box(w + 0.24, 0.16, 0.14), TR, 0, -0.07, d + 0.05, 0, false);

      // ---- the windows and what is outside them (repainted as the day goes on)
      view = canvasTex(1024, 512, g => outside(g)); const vm = new THREE.MeshBasicMaterial({ map: view });
      const win = (x, y, ww, wh, bars) => {
        const g = new THREE.PlaneGeometry(ww, wh), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x + (u.getX(i) - 0.5) * ww) / w + 0.5, clamp((y + (u.getY(i) - 0.5) * wh) / h, 0, 1)); const m = new THREE.Mesh(g, vm); m.position.set(x, y, 0.015); scene.add(m);
        const f = 0.07; for (const q of [-1, 1]) { add(box(f, wh + f, 0.09), TR, x + q * ww / 2, y, 0.05, 0, false); add(box(ww + f, f, 0.09), TR, x, y + q * wh / 2, 0.05, 0, false); } add(box(ww + 0.24, 0.05, 0.2), TR, x, y - wh / 2 - 0.05, 0.1, 0, false);
        const n = bars || 1; for (let i = 1; i <= n; i++) add(box(0.04, wh, 0.05), TR, x - ww / 2 + i * ww / (n + 1), y, 0.04, 0, false); if (wh > 1.1) add(box(ww, 0.04, 0.05), TR, x, y + (R.glass ? 0 : wh * 0.12), 0.04, 0, false);
        const p = sheet(ww * 0.95, 2.4, new THREE.MeshBasicMaterial({ map: soft, color: 0xffe2a8, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }), x + 0.3, 0.03, 1.5, -Math.PI / 2); p.renderOrder = 2; (o.patches = o.patches || []).push(p);
        if (R.curtain) for (const q of [-1, 1]) for (let i = 0; i < 4; i++) add(rbox(0.12, wh + 0.45, 0.09, 0.04), i % 2 ? R.curtain : new THREE.Color(R.curtain).multiplyScalar(0.86).getHex(), x + q * (ww / 2 + 0.13 + i * 0.1 - 0.12), y - 0.08, 0.13, 0, false);
      };
      for (const q of R.windows) win(q[0], q[1], q[2], q[3], q[4]);

      // ---- the door you came through
      { const dx = -w / 2, dz = d - 1.3; add(box(0.1, 2.12, 1.06), TR, dx + 0.02, 1.06, dz); add(rbox(0.09, 2.0, 0.9, 0.02), R.door || 0x8e3b2f, dx + 0.06, 1.0, dz); for (const y of [0.55, 1.4]) add(rbox(0.03, 0.6, 0.6, 0.01), new THREE.Color(R.door || 0x8e3b2f).multiplyScalar(0.8).getHex(), dx + 0.11, y, dz); add(ball(0.045), 0xf0b93a, dx + 0.16, 1.0, dz - 0.33);
        add(rbox(0.75, 0.03, 1.0, 0.01), 0x9a5b3c, dx + 0.62, 0.015, dz); const mat = pic(256, 160, (g, a, b) => { g.fillStyle = '#9a5b3c'; g.fillRect(0, 0, a, b); g.strokeStyle = '#f3d9a8'; g.lineWidth = 8; g.strokeRect(12, 12, a - 24, b - 24); g.fillStyle = '#f3d9a8'; g.font = '700 54px Fredoka, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HOME', a / 2, b / 2 + 3); }); const mm = sheet(0.9, 0.62, mat, dx + 0.62, 0.035, dz, -Math.PI / 2); mm.rotation.z = Math.PI / 2;
        spot('door', dx + 0.5, dz, 1.0, '🚪 Leave', () => G.inside.leave()); }

      glowP.add(ball(0.01, 4), 0xffffff, 0, -1, 0);
      const T = THINGS({ add, box, cyl, ball, rbox, sheet, pic, emo, shadow, solid, spot, scene, canvasTex, glow: glowP, P, soft });
      const plan = PLAN(); for (const id of Object.keys(plan)) if (T[id]) T[id](...plan[id]);
      deco({ add, box, cyl, ball, rbox, sheet, pic, emo, shadow, solid, scene });
      collection({ add, rbox, sheet, emo, pic });
      scene.add(P.mesh(lam())); const gm = glowP.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })); scene.add(gm);

      // ---- you and everybody who lives here
      me = K.me(); if (me) { me.visible = true; K.seat(me, pos.x, 0, pos.z, pos.yaw); o.mood = me.userData.moodRest; me.userData.moodRest = 'smile'; }
      family(); blobs(soft); look(9); clockAt = -1; daylight();
      K.el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { act(b.dataset.a); b.blur(); } });
      const inp = K.el.querySelector('.cft-in');
      inp.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = inp.getBoundingClientRect(), touch = e.pointerType !== 'mouse';
        if (touch && stick.id == null && e.clientX - r.left < r.width * 0.45) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; const q = $('[data-stick]'); q.style.left = e.clientX - r.left + 'px'; q.style.top = e.clientY - r.top + 'px'; q.classList.add('on'); } else drag = { id: e.pointerId, x: e.clientX }; try { inp.setPointerCapture(e.pointerId); } catch (err) { /* gone already */ } });
      inp.addEventListener('pointermove', e => { if (e.pointerId === stick.id) { stick.x = clamp((e.clientX - stick.ox) / 52, -1, 1); stick.y = clamp((e.clientY - stick.oy) / 52, -1, 1); $('[data-stick] i').style.transform = 'translate(' + stick.x * 34 + 'px,' + stick.y * 34 + 'px)'; } else if (drag && e.pointerId === drag.id) { yaw = clamp(yaw - (e.clientX - drag.x) * 0.004, -0.75, 0.75); drag.x = e.clientX; } });
      const end = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('[data-stick]').classList.remove('on'); } else if (drag && e.pointerId === drag.id) drag = null; }; inp.addEventListener('pointerup', end); inp.addEventListener('pointercancel', end);
      document.addEventListener('keyup', up, true); window.addEventListener('blur', calm);
    };

    // ---- where everything goes: [x, z, angle] per thing you own (or that belongs to the place)
    function PLAN() {
      const q = {}, tv = R.tv, bx = w / 2 - (tier > 1 && own('bed') ? 1.25 : 0.95);
      if (tier) q.kitchen = [-w / 2 + R.kitchen / 2 + 0.1, R.kitchen]; else q.mess = [];
      q.sleepbed = [bx, tier > 1 && own('bed')];
      q[own('sofa') || tier === 0 || tier > 3 ? 'sofa' : 'stool'] = [tv, 3.15]; q.rug = [tv, 2.3];
      if (own('tv')) q.tv = [tv, 0.34]; else q.radio = [tv, 0.34];
      if (own('console')) q.console = [tv + 0.62, 0.5];
      if (own('guitar') || tier === 0) q.guitar = [w / 2 - 0.45, d - 0.9];
      if (own('plant_home') || tier === 3) q.plant = [bx - (own('bed') ? 1.35 : 0.95), 0.45];
      if (own('art') && tier > 1) q.art = [R.art || 0, 0];
      if (own('aquarium') && tier > 1) q.aquarium = [-w / 2 + 0.36, 2.5];
      if (own('crib') && tier > 1) q.crib = [w / 2 - 0.6, 3.25];
      if (own('piano') && tier > 2) q.piano = [-w / 2 + (tier > 3 ? 2.5 : 1.9), d - (tier > 3 ? 2.6 : 2.2)];
      if (own('hottub') && tier > 3) q.hottub = [w / 2 - 2.6, d - 1.9];
      for (const [i, id] of ['bicycle', 'kickscooter', 'skateboard'].entries()) if (own(id)) q['ride' + i] = [id, -w / 2 + 0.3, d - 2.35 - i * 0.62];
      return q;
    }

    function THINGS(k) {
      const { add, box, cyl, ball, rbox, sheet, pic, shadow, solid, spot, scene, canvasTex, glow } = k, WOOD = R.wood, DK = 0x2a2230;
      const at = (x, z, a) => (geo, c, lx, ly, lz, ra, sh) => add(geo, c, x + lx * Math.cos(a) + lz * Math.sin(a), ly, z - lx * Math.sin(a) + lz * Math.cos(a), a + (ra || 0), sh);
      const T = {
        kitchen(x, len) {
          const n = Math.max(2, Math.round(len / 0.62)), cw = len / n; shadow(x, 0.45, len + 0.7, 1.5); solid(x, 0.33, len + 0.05, 0.66);
          for (let i = 0; i < n; i++) { const cx = x - len / 2 + cw * (i + 0.5); add(box(cw - 0.01, 0.84, 0.58), R.cab, cx, 0.44, 0.3); add(rbox(cw - 0.07, 0.68, 0.025, 0.01), new THREE.Color(R.cab).multiplyScalar(1.12).getHex(), cx, 0.46, 0.6); add(box(cw * 0.4, 0.02, 0.03), 0xd9c9a0, cx, 0.74, 0.625); if (tier > 1 && !R.glass && i) { add(box(cw - 0.01, 0.62, 0.32), R.cab, cx, 1.95, 0.17); add(rbox(cw - 0.07, 0.52, 0.025, 0.01), new THREE.Color(R.cab).multiplyScalar(1.12).getHex(), cx, 1.95, 0.34); } }
          add(rbox(len + 0.06, 0.05, 0.66, 0.015), tier > 4 ? 0xf0ece6 : 0x6b4c36, x, 0.89, 0.33, 0, false); const fx = x - len / 2 + 0.36;
          add(rbox(0.7, 1.86, 0.66, 0.06), R.fridge, fx, 0.95, 0.35); add(box(0.7, 0.015, 0.02), DK, fx, 1.25, 0.685); for (const y of [0.95, 1.45]) add(box(0.03, 0.34, 0.04), 0xcfd3d6, fx + 0.27, y, 0.7); add(rbox(0.09, 0.07, 0.02, 0.01), 0xff5c8a, fx - 0.14, 1.52, 0.69); add(rbox(0.09, 0.09, 0.02, 0.01), 0xffc21f, fx, 1.6, 0.69);
          add(box(0.5, 0.012, 0.4), 0x18151d, x + len / 2 - 0.4, 0.921, 0.32, 0, false); for (const [a, b] of [[-0.12, -0.09], [0.12, 0.09], [0.12, -0.1], [-0.12, 0.1]]) add(cyl(0.075, 0.075, 0.012), 0x3c3744, x + len / 2 - 0.4 + a, 0.93, 0.32 + b, 0, false);
          add(cyl(0.11, 0.09, 0.13), 0xe0483a, x + len / 2 - 0.28, 1.0, 0.24, 0, false); add(cyl(0.12, 0.12, 0.012), 0xb8342a, x + len / 2 - 0.28, 1.07, 0.24, 0, false); add(ball(0.02), DK, x + len / 2 - 0.28, 1.09, 0.24, 0, false);
          const bw = x + 0.05; add(cyl(0.13, 0.07, 0.07), 0xf6efe2, bw, 0.95, 0.34, 0, false); for (const [a, b, c] of [[-0.05, 0, 0xe8453c], [0.05, 0.02, 0xffc21f], [0, -0.04, 0x7ac74f]]) add(ball(0.045), c, bw + a, 1.0, 0.34 + b, 0, false);
          spot('kitchen', x, 0.95, 1.2, '🍳 Cook something', () => { chirp(300, 200, 0.2, 'triangle', 0.06); if (daily('cook', 2, 25)) { G.sfx.pick(); say(pick(X.cook) + ' +25 ⚡'); } else say(X.full); pose('cheer', 1); });
        },
        mess() {   // Cousin Max's place
          const x = -w / 2 + 1.1; shadow(x, 0.5, 2, 1.4); solid(x, 0.36, 1.5, 0.7); add(rbox(0.8, 0.9, 0.55, 0.05), 0x1f1b26, x - 0.25, 0.46, 0.34); add(box(0.68, 0.6, 0.02), 0x4b4456, x - 0.25, 0.38, 0.625); for (let i = 0; i < 5; i++) add(cyl(0.022, 0.022, 0.03), 0xffc21f, x - 0.5 + i * 0.12, 0.82, 0.6);
          for (let i = 0; i < 4; i++) add(box(0.42, 0.05, 0.42), i % 2 ? 0xd9a06a : 0xe8c08a, x + 0.55 + (i % 2) * 0.03, 0.03 + i * 0.055, 0.42, i * 0.3);
          spot('kitchen', x + 0.3, 1.0, 1.1, '🍕 Cold pizza', () => { if (daily('cook', 1, 15)) say('Day-old pepperoni. Still a classic. +15 ⚡'); else say('Only crusts left.'); });
          spot('amp', x - 0.5, 1.0, 0.7, '🔊 Turn it up', () => { [110, 147, 165, 220].forEach((f, i) => setTimeout(() => chirp(f, f, 0.35, 'sawtooth', 0.06), i * 140)); say('WUB. The neighbours bang on the wall. In time.', 'Max'); pose('dance', 2.4); });
        },
        sleepbed(x, king) {
          const bw = king ? 1.85 : 1.15, z = 1.2, c = king ? 0x6b4eff : R.bed; shadow(x, z, bw + 1, 3.1); solid(x, z - 0.05, bw, 2.2);
          add(rbox(bw + 0.12, king ? 1.25 : 0.85, 0.1, 0.05), king ? 0x4c2f8f : WOOD, x, king ? 0.64 : 0.44, 0.12); if (king) for (let i = -2; i <= 2; i++) add(rbox(bw / 5 - 0.04, 0.6, 0.07, 0.03), 0x7a55d8, x + i * bw / 5, 0.9, 0.18);
          add(rbox(bw, 0.24, 2.1, 0.04), WOOD, x, 0.18, z); add(rbox(bw - 0.04, 0.24, 2.02, 0.09), 0xfbf6ea, x, 0.4, z); add(rbox(bw + 0.05, 0.16, 1.35, 0.07), c, x, 0.5, z + 0.36); add(rbox(bw + 0.06, 0.09, 0.3, 0.04), 0xfff3d6, x, 0.56, z - 0.33);
          for (const q of king ? [-0.45, 0.45] : [0]) add(rbox(0.62, 0.17, 0.4, 0.08), 0xffffff, x + q, 0.58, 0.44); if (king) add(rbox(0.36, 0.3, 0.14, 0.06), 0xffc21f, x, 0.7, 0.66);
          spot('bed', x - bw / 2 - 0.25, z + 0.3, 1.0, '😴 Sleep until 7:00', sleep);
          const lx = x - bw / 2 - 0.32; if (tier) { add(rbox(0.4, 0.45, 0.36, 0.03), WOOD, lx, 0.24, 0.26); solid(lx, 0.26, 0.4, 0.36); add(cyl(0.03, 0.06, 0.2), 0xd9a441, lx, 0.56, 0.24, 0, false); glow.add(cyl(0.09, 0.15, 0.18), 0xffe0a0, lx, 0.74, 0.24); lampGlow(lx, 0.75, 0.3); }
        },
        sofa(x, z) {
          const c = R.sofa, dk = new THREE.Color(c).multiplyScalar(0.82).getHex(), wd = tier > 3 ? 2.5 : 2.0; shadow(x, z, wd + 0.9, 1.9); solid(x, z + 0.06, wd, 0.86);
          add(rbox(wd, 0.26, 0.86, 0.08), dk, x, 0.24, z); add(rbox(wd, 0.58, 0.24, 0.1), c, x, 0.5, z + 0.36); for (const q of [-1, 1]) add(rbox(0.24, 0.5, 0.9, 0.1), c, x + q * (wd / 2 - 0.1), 0.38, z); const n = tier > 3 ? 3 : 2, cw = (wd - 0.44) / n;
          for (let i = 0; i < n; i++) add(rbox(cw - 0.02, 0.17, 0.66, 0.07), new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.12).getHex(), x + (i - (n - 1) / 2) * cw, 0.42, z - 0.06); add(rbox(0.36, 0.34, 0.13, 0.06), 0xffc21f, x - wd / 2 + 0.42, 0.62, z + 0.16, 0.3); add(rbox(0.34, 0.32, 0.13, 0.06), 0x2bb3a3, x + wd / 2 - 0.42, 0.62, z + 0.16, -0.3);
          o.seat = { x: x + cw / 2, z: z - 0.08, free: [x - cw / 2, tier > 3 ? x + cw * 1.02 : null] }; spot('sofa', x, z - 0.75, 1.25, '🛋️ Sit down', () => settle(o.seat.x, o.seat.z));
        },
        stool(x, z) { shadow(x, z, 1.3, 1.3); solid(x, z, 0.5, 0.5); add(rbox(0.62, 0.34, 0.62, 0.14), 0xff8a5c, x, 0.2, z); o.seat = { x, z, free: [] }; spot('sofa', x, z - 0.6, 1.0, '🪑 Sit on the beanbag', () => settle(x, z)); },
        rug(x, z) { const m = sheet(tier > 3 ? 3.6 : 2.5, 1.9, pic(512, 270, (g, a, b) => { g.fillStyle = R.rug[0]; g.fillRect(0, 0, a, b); g.strokeStyle = R.rug[1]; g.lineWidth = 14; g.strokeRect(20, 20, a - 40, b - 40); g.lineWidth = 7; for (let i = 0; i < 6; i++) { const cx = 76 + i * 72; g.beginPath(); g.moveTo(cx, 60); g.lineTo(cx + 34, b / 2); g.lineTo(cx, b - 60); g.lineTo(cx - 34, b / 2); g.closePath(); g.stroke(); } }), x, 0.009, z, -Math.PI / 2); m.material.color.setHex(0xe8e0ea); },
        tv(x, z) {
          shadow(x, z + 0.1, 2.4, 1.3); solid(x, z, 1.7, 0.42); add(rbox(1.75, 0.4, 0.42, 0.04), WOOD, x, 0.24, z); add(box(0.8, 0.02, 0.01), DK, x, 0.26, z + 0.215); add(rbox(1.72, 0.99, 0.06, 0.03), 0x121016, x, 1.0, z + 0.02, 0, false); add(box(0.4, 0.06, 0.2), 0x121016, x, 0.47, z);
          let ch = 0, last = -1; const scr = canvasTex(256, 144, g => channel(g, 0, 0)); sheet(1.62, 0.9, new THREE.MeshBasicMaterial({ map: scr }), x, 1.0, z + 0.056); const gl = sheet(3.4, 2.4, new THREE.MeshBasicMaterial({ map: k.soft, color: 0x7fb0ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }), x, 0.04, z + 1.1, -Math.PI / 2);
          ticks.push(() => { const f = Math.floor(t * 8); if (f !== last) { last = f; scr.userData.paint(g => channel(g, ch, t)); gl.material.color.setHex([0x7fb0ff, 0xffd27f, 0x9fffb0, 0xff9fd0][ch]); gl.material.opacity = 0.13 + Math.random() * 0.05; } });
          spot('tv', x - 0.5, z + 0.85, 0.95, '📺 Change the channel', () => { ch = (ch + 1) % 4; chirp(900, 700, 0.05, 'square', 0.05); say(X.tv[ch]); daily('tv', 1); });
        },
        radio(x, z) { shadow(x, z + 0.05, 1.7, 1.1); solid(x, z, 1.1, 0.4); add(rbox(1.1, 0.5, 0.4, 0.03), WOOD, x, 0.26, z); add(rbox(0.5, 0.28, 0.2, 0.05), 0xe8453c, x, 0.65, z); add(cyl(0.012, 0.012, 0.36), 0xcfd3d6, x + 0.2, 0.95, z - 0.05); for (const q of [-0.13, 0.13]) add(box(0.17, 0.17, 0.01), 0xf6efe2, x + q, 0.65, z + 0.105);
          spot('tv', x, z + 0.8, 1.0, '📻 Radio', () => { say('Nothing but weather and accordion. A TV would look good here (electronics shops).'); [392, 494, 587, 494].forEach((f, i) => setTimeout(() => chirp(f, f, 0.2, 'triangle', 0.08), i * 170)); pose('dance', 1.6); }); },
        console(x, z) { add(rbox(0.3, 0.07, 0.22, 0.02), 0xf4f1ff, x, 0.475, z - 0.08, 0, false); add(box(0.02, 0.02, 0.01), 0x35e07a, x + 0.1, 0.48, z + 0.035, 0, false); add(rbox(0.17, 0.05, 0.11, 0.025), 0x6b4eff, x - 0.08, 0.03, z + 0.5);
          spot('console', x + 0.25, z + 0.75, 0.75, '🎮 One quick game', () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => setTimeout(() => chirp(f, f, 0.08, 'square', 0.05), i * 95)); const n = 1000 + Math.floor(Math.random() * 90) * 100; const st = save(), best = n > (st.homeBest || 0); if (best) st.homeBest = n; say(best ? 'NEW HIGH SCORE: ' + n + '!' : n + ' points. The best is ' + st.homeBest + '.'); if (best) pose('cheer', 1.4); daily('console', 2); }); },
        guitar(x, z) { const g = at(x, z, -0.7); shadow(x, z, 0.8, 0.8); solid(x, z, 0.4, 0.4); g(cyl(0.02, 0.16, 0.5, 6), DK, 0, 0.25, 0.08); g(cyl(0.17, 0.17, 0.08).rotateX(Math.PI / 2), 0xd9782d, 0, 0.42, 0); g(cyl(0.13, 0.13, 0.08).rotateX(Math.PI / 2), 0xe08a3a, 0, 0.64, 0); g(cyl(0.05, 0.05, 0.085).rotateX(Math.PI / 2), 0x2a1a10, 0, 0.55, 0.002); g(box(0.05, 0.56, 0.03), 0x5b3a22, 0, 0.98, 0.02); g(box(0.08, 0.14, 0.03), 0x2a1a10, 0, 1.3, 0.015);
          spot('guitar', x - 0.55, z - 0.3, 0.95, '🎸 Play a riff', () => tune('sawtooth', 0.5, 0.045)); },
        plant(x, z) { shadow(x, z, 0.9, 0.9); solid(x, z, 0.36, 0.36); add(cyl(0.18, 0.13, 0.3), 0xe07a4a, x, 0.15, z); add(cyl(0.16, 0.16, 0.02), 0x3a2618, x, 0.3, z); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.055, g = new THREE.SphereGeometry(0.17, 8, 6); g.scale(1, 0.22, 0.5); g.rotateZ(0.5 + (i % 3) * 0.22); add(g, i % 2 ? 0x3f9e4d : 0x5cbf5a, x + Math.cos(a) * r * 1.5, 0.52 + i * 0.075, z + Math.sin(a) * r * 1.5, -a, false); } add(cyl(0.015, 0.025, 0.95), 0x5b7a3a, x, 0.7, z);
          spot('plant', x, z + 0.6, 0.75, '🪴 Water it', () => { say(daily('plant', 1) ? 'Glug glug. It stands up a little straighter.' : 'It has had enough. It is a plant, not a fish.'); chirp(900, 300, 0.3, 'sine', 0.05); }); },
        art(x) { const y = Math.min(h - 0.95, 1.95); add(rbox(1.24, 0.94, 0.05, 0.02), 0xd9a441, x, y, 0.045, 0, false); sheet(1.1, 0.8, pic(330, 240, (g, a, b) => { const q = g.createLinearGradient(0, 0, 0, b); q.addColorStop(0, '#2b2a6b'); q.addColorStop(0.55, '#ff7a59'); q.addColorStop(1, '#ffd27f'); g.fillStyle = q; g.fillRect(0, 0, a, b); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(a * 0.68, b * 0.5, 34, 0, 7); g.fill(); g.fillStyle = '#1f1a3d'; for (let i = 0; i < 12; i++) { const hh = 40 + (i * 53) % 90; g.fillRect(i * 28, b - hh, 24, hh); } g.fillStyle = '#ffd400'; g.beginPath(); g.ellipse(92, b - 100, 34, 22, 0, 0, 7); g.arc(118, b - 128, 16, 0, 7); g.fill(); g.fillStyle = '#ff8a1f'; g.fillRect(130, b - 130, 16, 7); }), x, y, 0.075);
          spot('art', x - 0.5, 2.65, 0.8, '🖼️ Admire it', () => { say(pick(X.art)); daily('art', 1); }); },
        aquarium(x, z) { shadow(x, z, 1.2, 2.0); solid(x, z, 0.5, 1.3); add(rbox(0.46, 0.62, 1.3, 0.03), WOOD, x, 0.32, z); add(rbox(0.48, 0.05, 1.32, 0.015), DK, x, 0.655, z); add(rbox(0.48, 0.05, 1.32, 0.015), DK, x, 1.33, z); add(box(0.4, 0.07, 1.22), 0xf2dba0, x, 0.71, z, 0, false); for (let i = 0; i < 7; i++) { const g = new THREE.ConeGeometry(0.03, 0.2 + (i % 3) * 0.1, 5); add(g, i % 2 ? 0x35a05a : 0x4cc26a, x - 0.1 + (i % 3) * 0.08, 0.84, z - 0.52 + i * 0.17, 0, false); }
          const wm = new THREE.Mesh(box(0.43, 0.62, 1.25), new THREE.MeshBasicMaterial({ color: 0x49b8ff, transparent: true, opacity: 0.3, depthWrite: false })); wm.position.set(x, 0.99, z); wm.renderOrder = 4; scene.add(wm); lampGlow(x + 0.3, 1.0, z, 0x59c8ff, 1.9); let rush = 0;
          const fish = [0xff7a1f, 0xffd23f, 0xff5c8a, 0x7a5cff, 0xff7a1f].map((c, i) => { const p = K.parts(), b = ball(0.06, 10); b.scale(0.5, 0.75, 1.2); p.add(b, c, 0, 0, 0); const tl = new THREE.ConeGeometry(0.05, 0.08, 4); tl.rotateX(Math.PI / 2); tl.scale(0.3, 1, 1); p.add(tl, c, 0, 0, 0.095); p.add(ball(0.012, 6), 0x111111, 0.026, 0.015, -0.045); p.add(ball(0.012, 6), 0x111111, -0.026, 0.015, -0.045); const m = p.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })); m.userData.i = i; scene.add(m); return m; });
          ticks.push(dt => { rush = Math.max(0, rush - dt); for (const m of fish) { const i = m.userData.i, q = t * (0.5 + i * 0.13) + i * 2, zz = rush ? Math.sin(q * 3) * 0.12 : Math.sin(q) * 0.5, dir = rush ? Math.cos(q * 3) : Math.cos(q); m.position.set(x + Math.sin(q * 1.7) * 0.1, rush ? 1.2 + Math.sin(t * 9 + i) * 0.03 : 0.85 + i * 0.07 + Math.sin(q * 2.3) * 0.04, z + zz); m.rotation.y = dir > 0 ? Math.PI : 0; } });
          spot('aquarium', x + 0.65, z, 0.85, '🐠 Feed the fish', () => { rush = 4; say(daily('fish', 2) ? 'They remember you. For three seconds, but still.' : 'Seconds! They act like they never eat.'); chirp(700, 1100, 0.15, 'sine', 0.07); }); },
        crib(x, z) { shadow(x, z, 1.4, 1.7); solid(x, z, 0.8, 1.2); for (const q of [-1, 1]) { add(rbox(0.76, 0.05, 0.05, 0.02), 0xffffff, x, 0.92, z + q * 0.58); add(rbox(0.76, 0.05, 0.05, 0.02), 0xffffff, x, 0.3, z + q * 0.58); add(rbox(0.05, 0.05, 1.16, 0.02), 0xffffff, x + q * 0.38, 0.92, z); add(rbox(0.05, 0.05, 1.16, 0.02), 0xffffff, x + q * 0.38, 0.3, z); for (let i = 0; i < 7; i++) add(cyl(0.013, 0.013, 0.6, 6), 0xffffff, x + q * 0.38, 0.61, z - 0.48 + i * 0.16); for (const r of [-1, 1]) add(cyl(0.03, 0.03, 1.0, 8), 0xffffff, x + q * 0.38, 0.5, z + r * 0.58); } add(rbox(0.7, 0.12, 1.1, 0.05), 0xbfe3ff, x, 0.4, z); add(rbox(0.66, 0.08, 0.7, 0.04), 0xffd1e3, x, 0.48, z + 0.16);
          const mob = new THREE.Group(); mob.position.set(x, 1.5, z); scene.add(mob); ['🌙', '⭐', '🦆'].forEach((e, i) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, g => { g.font = '46px "cft-emoji", "Segoe UI Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 32, 35); }), transparent: true })); q.scale.setScalar(0.2); q.position.set(Math.cos(i / 3 * TAU) * 0.22, 0, Math.sin(i / 3 * TAU) * 0.22); mob.add(q); }); ticks.push(dt => { mob.rotation.y += dt * 0.7; });
          // the youngest lies in it (2026-12-30): awake until you sing, then asleep, breathing
          let sung = -99; const kid = s.kids[s.kids.length - 1], lay = kid && s.day - kid.born <= 12 && W.crowd && W.crowd.make ? ['babyup', 'babyzz'].map(k => { const o = W.crowd.make(k); o.position.set(x, 0.42, z); o.rotation.y = 0; scene.add(o); return o; }) : null;
          if (lay) ticks.push(() => { const zz = t - sung > 1.6 && t - sung < 90 || s.clock > 20 || s.clock < 7; lay[0].visible = !zz; lay[1].visible = zz; lay[1].scale.y = 1 + Math.sin(t * 1.6) * 0.05; lay[0].rotation.z = Math.sin(t * 3) * 0.05; });
          spot('crib', x - 0.75, z, 0.8, '🍼 Lullaby', () => { sung = t; [523, 659, 784, 659, 523, 392].forEach((f, i) => setTimeout(() => chirp(f, f, 0.5, 'sine', 0.07), i * 330)); say(s.kids.length ? s.kids[s.kids.length - 1].name + ' hums along, off key. Just like you.' : 'You sing to the empty crib. It is good practice.'); daily('crib', 2); }); },
        piano(x, z) { const g = at(x, z, Math.PI), B = 0x16131c; shadow(x, z, 2.6, 2.6); solid(x, z - 0.1, 1.55, 1.5); const sh = new THREE.Shape(); sh.moveTo(-0.75, 0.4); sh.lineTo(0.75, 0.4); sh.lineTo(0.75, -0.2); sh.bezierCurveTo(0.75, -0.7, 0.15, -0.5, 0.05, -1.0); sh.bezierCurveTo(-0.05, -1.3, -0.75, -1.3, -0.75, -0.8); sh.closePath(); const body = new THREE.ExtrudeGeometry(sh, { depth: 0.26, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, curveSegments: 14 }); body.rotateX(Math.PI / 2);
          g(body.clone(), B, 0, 0.98, 0.1, 0, false); const lid = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false, curveSegments: 14 }); lid.rotateX(Math.PI / 2); lid.translate(0.75, 0, 0); lid.rotateZ(-0.62); lid.translate(-0.75, 0, 0); g(lid, 0x231f2c, 0, 1.0, 0.08, 0, false); g(cyl(0.01, 0.01, 0.7, 6), 0xd9a441, 0.5, 1.3, -0.1, 0, false);
          g(box(1.4, 0.05, 0.24), 0xfbf7ee, 0, 0.8, 0.62, 0, false); g(box(1.5, 0.07, 0.3), B, 0, 0.74, 0.6); for (const q of [-0.73, 0.73]) g(box(0.06, 0.16, 0.3), B, q, 0.82, 0.6); for (let i = 0; i < 24; i++) if (![2, 6, 9, 13, 16, 20, 23].includes(i)) g(box(0.026, 0.03, 0.14), B, -0.66 + i * 0.057, 0.838, 0.57, 0, false); for (const [a, b] of [[-0.62, 0.3], [0.62, 0.3], [-0.35, -0.9]]) g(cyl(0.05, 0.035, 0.72, 10), B, a, 0.36, b); g(rbox(0.75, 0.1, 0.34, 0.04), 0x8e1526, 0, 0.5, 1.12); for (const q of [-0.3, 0.3]) g(box(0.05, 0.46, 0.26), B, q, 0.23, 1.12);
          solid(x, z - 1.12, 0.7, 0.3); spot('piano', x, z - 1.55, 1.1, '🎹 Play something', () => { settle(x, z - 1.1, 0, Math.PI); tune('triangle', 0.62, 0.11); }); },
        hottub(x, z) { shadow(x, z, 3.2, 3.2); solid(x, z, 1.9, 1.9); add(cyl(1.02, 0.98, 0.62, 28), 0x7a4a2c, x, 0.31, z); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; add(box(0.02, 0.6, 0.02), 0x54301b, x + Math.cos(a) * 1.02, 0.31, z + Math.sin(a) * 1.02, -a); } const rim = new THREE.TorusGeometry(0.98, 0.07, 10, 36); rim.rotateX(Math.PI / 2); add(rim, 0xa0683f, x, 0.63, z, 0, false);
          const wt = sheet(1.86, 1.86, new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (g, n) => { const q = g.createRadialGradient(n / 2, n / 2, 10, n / 2, n / 2, n / 2); q.addColorStop(0, '#c8fbff'); q.addColorStop(0.7, '#4fd0e8'); q.addColorStop(0.97, '#2aa0c8'); q.addColorStop(1, 'rgba(42,160,200,0)'); g.fillStyle = q; g.beginPath(); g.arc(n / 2, n / 2, n / 2, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(30 + Math.random() * 196, 30 + Math.random() * 196, 3 + Math.random() * 9, 0, 7); g.stroke(); } }), transparent: true }), x, 0.645, z, -Math.PI / 2); lampGlow(x, 0.8, z, 0x59e0ff, 2.6);
          const bub = [...Array(16)].map(() => { const m = new THREE.Mesh(ball(0.035, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); m.userData.p = Math.random(); scene.add(m); return m; }); ticks.push(dt => { wt.rotation.z += dt * 0.25; for (const m of bub) { m.userData.p += dt * 0.9; if (m.userData.p > 1 || m.userData.a == null) { m.userData.p = 0; m.userData.a = Math.random() * TAU; m.userData.r = Math.random() * 0.8; } const p = m.userData.p; m.position.set(x + Math.cos(m.userData.a) * m.userData.r, 0.65 + p * 0.14, z + Math.sin(m.userData.a) * m.userData.r); m.scale.setScalar(Math.sin(p * Math.PI) + 0.01); } });
          spot('hottub', x - 1.2, z, 1.25, '♨️ Get in', () => { settle(x, z, -0.12, 0); say(daily('tub', 4, 30) ? 'Ahhhh. Every bruise from every figment, gone. +30 ⚡' : 'Your fingers are raisins already. Worth it.'); }); },
      };
      ['bicycle', 'kickscooter', 'skateboard'].forEach((id, i) => { T['ride' + i] = (kind, x, z) => { const m = W.vehicle(kind === 'bicycle' ? 'bike' : kind, D.VEHICLES[kind].color), g = new THREE.Group(); g.add(m); g.position.set((x + 0.12) * W.CHAR_K, 0, z * W.CHAR_K); g.rotation.y = kind === 'bicycle' ? 0 : 0.2; m.scale.setScalar(W.CHAR_K); m.traverse(q => { q.userData.shared = true; }); K.people.add(g); if (kind === 'skateboard') { m.rotation.x = -1.25; m.position.y = 0.42 * W.CHAR_K; } solid(x + 0.1, z, 0.4, kind === 'bicycle' ? 1.5 : 0.7); }; });
      return T;
    }
    function lampGlow(x, y, z, c, sz) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: o.gt || (o.gt = K.canvasTex(64, 64, (g, n) => { const q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); q.addColorStop(0, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); })), color: c || 0xffb860, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); m.scale.setScalar(sz || 1.2); K.scene.add(m); (o.glows = o.glows || []).push(m); }

    // ---- what belongs to the place itself
    function deco(k) {
      const { add, box, cyl, ball, rbox, sheet, pic, shadow, solid } = k, big = tier > 3;
      if (tier === 1) { add(cyl(0.07, 0.07, w, 12).rotateZ(Math.PI / 2), 0x9a9aa2, 0, h - 0.18, 0.25, 0, false); add(cyl(0.05, 0.05, w, 12).rotateZ(Math.PI / 2), 0xb87345, 0, h - 0.36, 0.18, 0, false); add(cyl(0.07, 0.07, h, 12), 0x9a9aa2, w / 2 - 0.2, h / 2, 0.2); }
      if (tier === 0) { const po = [['#ff5c8a', 'LOUD', 'since birth'], ['#2b2a6b', 'THE', 'POTHOLES']]; po.forEach((q, i) => sheet(0.62, 0.86, pic(200, 280, (g, a, b) => { g.fillStyle = q[0]; g.fillRect(0, 0, a, b); g.fillStyle = '#ffe14d'; g.font = '800 50px Fredoka, system-ui'; g.textAlign = 'center'; g.fillText(q[1], a / 2, 110, a - 20); g.font = '800 30px Fredoka, system-ui'; g.fillText(q[2], a / 2, 160, a - 20); g.font = '70px "cft-emoji", "Segoe UI Emoji"'; g.fillText('🎸', a / 2, 250); }), -w / 2 + 0.9 + i * 0.85, 1.65, 0.03, 0, 0)); }
      if (tier === 3) { for (let i = 0; i < 3; i++) { add(cyl(0.14, 0.1, 0.22), 0xe07a4a, R.windows[1][0] - 0.6 + i * 0.6, 0.11, 0.3); add(ball(0.17), i % 2 ? 0x4fae5a : 0x6cc56a, R.windows[1][0] - 0.6 + i * 0.6, 0.38, 0.3); for (let j = 0; j < 4; j++) add(ball(0.035, 8), 0xe8453c, R.windows[1][0] - 0.6 + i * 0.6 + Math.cos(j * 1.7) * 0.13, 0.36 + j * 0.04, 0.42, 0, false); } solid(R.windows[1][0], 0.3, 1.5, 0.4); }
      if (tier === 4) for (let i = 0; i < 4; i++) { const x = -w / 2 + 1.6 + i * (w - 3.2) / 3; add(box(0.16, 0.24, d), 0x3a4048, x, h - 0.14, d / 2, 0, false); if (i % 3 === 0) add(box(0.2, h, 0.2), 0x3a4048, x, h / 2, 0.12); }
      if (tier === 5) { const x = w / 2 - 0.3, z = d - 3.6; shadow(x - 0.2, z, 1.4, 2.4); solid(x, z, 0.6, 1.7); add(rbox(0.5, 1.2, 1.7, 0.03), 0xf4efe6, x, 0.6, z); add(box(0.1, 0.72, 0.9), 0x1a1214, x - 0.24, 0.42, z); add(rbox(0.62, 0.09, 1.9, 0.02), 0xffffff, x - 0.02, 1.24, z); const fire = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.13 - i * 0.02, 0.42, 8), new THREE.MeshBasicMaterial({ color: [0xff6a1f, 0xffa52e, 0xffe07a][i] })); m.position.set(x - 0.3, 0.33, z - 0.2 + i * 0.2); K.scene.add(m); return m; }); for (let i = 0; i < 3; i++) add(cyl(0.05, 0.05, 0.6, 8).rotateX(Math.PI / 2), 0x5b3a22, x - 0.3, 0.1 + (i === 2 ? 0.07 : 0), z + (i - 1) * 0.04, i * 0.4); lampGlow(x - 0.45, 0.5, z, 0xff8a3a, 2.6); ticks.push(() => fire.forEach((m, i) => { m.scale.set(1, 0.8 + 0.35 * Math.abs(Math.sin(t * (7 + i * 2) + i)), 1); })); spots.push({ id: 'fire', x: x - 0.9, z, r: 1, t: '🔥 Warm your hands', fn: () => { say(pick(['Crackle. Pop. Nobody asks you for anything.', 'You poke it. It sparks. You feel like a wizard.'])); daily('fire', 2); } }); }
      if (big || tier === 2) { const x = tier === 2 ? -0.9 : -w / 2 + 3.6 + (tier > 4 ? 0.8 : 0), z = tier === 2 ? 4.6 : 3.4; shadow(x, z, 2.4, 2); solid(x, z, 1.1, 1.1); add(cyl(0.62, 0.62, 0.05, 28), R.wood, x, 0.74, z); add(cyl(0.06, 0.09, 0.7), R.wood, x, 0.37, z); add(cyl(0.34, 0.36, 0.04), R.wood, x, 0.02, z); for (const a of [0.4, 2.2, 4.1]) { const q = x + Math.cos(a) * 0.92, r = z + Math.sin(a) * 0.92; add(cyl(0.2, 0.2, 0.05), R.sofa, q, 0.46, r); for (let i = 0; i < 3; i++) add(cyl(0.016, 0.02, 0.45, 6), R.wood, q + Math.cos(i * 2.1) * 0.13, 0.22, r + Math.sin(i * 2.1) * 0.13); solid(q, r, 0.34, 0.34); } add(cyl(0.05, 0.07, 0.18), 0x7fd1c7, x, 0.86, z, 0, false); for (let i = 0; i < 5; i++) add(ball(0.045, 8), [0xff5c8a, 0xffc21f, 0xffffff][i % 3], x + Math.cos(i * 1.3) * 0.07, 1.0 + (i % 2) * 0.05, z + Math.sin(i * 1.3) * 0.07, 0, false); }
      // a lamp that hangs over the middle
      const lx = R.tv, lz = 2.4, ly = h - (big ? 1.0 : 0.55); add(cyl(0.01, 0.01, h - ly, 6), 0x2a2230, lx, (h + ly) / 2, lz, 0, false); add(cyl(0.05, big ? 0.36 : 0.26, 0.2, 24), R.lamp || 0xffc21f, lx, ly, lz, 0, false); const bulb = new THREE.Mesh(ball(0.08), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); bulb.position.set(lx, ly - 0.09, lz); K.scene.add(bulb); lampGlow(lx, ly - 0.12, lz, 0xffc070, 1.6); o.L.lamp.position.set(lx, ly - 0.3, lz);
    }

    // ---- the walls of fame: what you wear, carry and ride, in frames; films you saw; blocks you own
    function collection(k) {
      const { add, rbox, sheet, emo } = k, items = Object.keys(s.owned).filter(q => s.owned[q] && D.ITEMS[q] && (D.ITEMS[q].type === 'gear' || D.ITEMS[q].type === 'vehicle' || D.ITEMS[q].type === 'license')).sort((a, b) => D.ITEMS[b].p - D.ITEMS[a].p), rows = h > 3.2 ? 3 : 2, y0 = 1.35;
      const put = (side, z, i, e, name) => { const y = y0 + (i % rows) * 0.52, x = side * (w / 2 - 0.03); add(rbox(0.05, 0.46, 0.46, 0.015), [0xd9a441, 0x6b4eff, 0xf4efe6][(i + (side > 0 ? 1 : 0)) % 3], x, y, z, 0, false); sheet(0.37, 0.37, emo(e, ['#fff8ea', '#ffe9f1', '#e6f6ff', '#eafbe4'][i % 4]), x - side * 0.03, y, z, 0, -side * Math.PI / 2); o.frames.push({ side, z, name }); };
      o.frames = []; let i = 0; const left = [], right = [];
      for (let z = (own('aquarium') && tier > 1 ? 3.6 : 1.7); z < d - 2.1; z += 0.56) left.push(z); const film = (G.cinema ? G.cinema.films : []).filter(f => (s.cinema && s.cinema.seen || {})[f.id]).slice(0, tier ? 3 : 1), z0 = own('crib') && tier > 1 ? 4.4 : 2.8; for (let z = z0 + film.length * 0.74; z < d - (tier === 5 ? 4.8 : 0.5); z += 0.56) right.push(z);
      const slots = left.flatMap(z => [...Array(rows)].map((_, r) => [-1, z, r])).concat(right.flatMap(z => [...Array(rows)].map((_, r) => [1, z, r])));
      for (const q of items) { const sl = slots[i]; if (!sl) break; put(sl[0], sl[1], sl[2], D.ITEMS[q].e, D.ITEMS[q].e + ' ' + D.ITEMS[q].n); i++; }
      o.shown = i;
      film.forEach((f, n) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { if (K && G.inside.kit() === K) { const m = sheet(0.62, 0.93, new THREE.MeshBasicMaterial({ map: (q => { q.needsUpdate = true; return q; })(new THREE.Texture(im)) }), w / 2 - 0.02, 1.62, z0 + n * 0.74, 0, -Math.PI / 2); m.name = 'film'; } }; im.src = new URL((window.CFT_ASSET_BASE || '_/theme/') + f.pic + '?v=1', document.baseURI).href; });
      const blocks = Object.values(s.turf || {}).filter(q => q.own).length; if (blocks && tier) for (let n = 0; n < Math.min(14, blocks); n++) { const g = new THREE.ConeGeometry(0.1, 0.2, 3); g.rotateX(Math.PI); g.scale(1, 1, 0.12); add(g, [0xff5c8a, 0xffc21f, 0x35c46a, 0x38a8f8, 0x8b6bff][n % 5], -w / 2 + 0.6 + n * 0.3, h - 0.2 - Math.sin(n / 13 * Math.PI) * 0.1, 0.12, 0, false); }   // bunting: one flag per block you own
    }

    // ---- who is at home
    function family() {
      const sofa = o.seat, put = (fig, name, x, z, yw, lines, seat, kind) => { K.seat(fig, x, seat ? 0 : 0, z, yw); folk.push({ fig, name, x, z, yaw: yw, lines, seat, kind, tx: x, tz: z, wait: 1 + Math.random() * 4 }); if (fig.userData) fig.userData.moodRest = 'smile'; };
      if (tier === 0) put(G.makeCastObj('max'), D.CAST.max.n, -w / 2 + 2.3, 1.7, Math.PI + 0.4, X.max);
      else {
        if (s.partner && D.CAST[s.partner]) { const n = D.CAST[s.partner].n, f = G.makeCastObj(s.partner); if (sofa && sofa.free[0] != null) put(f, n, sofa.free[0], sofa.z, 0, X.love, true); else put(f, n, R.tv - 1.2, 2, Math.PI, X.love); }
        s.kids.slice(0, 3).forEach((q, i) => put(G.makeCastObj(i ? 'kid:' + i : 'kid'), q.name, R.tv - 0.7 + i * 0.7, 1.75, Math.PI * (0.8 + i * 0.2), X.kid, false, 'walk'));
      }
      s.pets.slice(0, 3).forEach((q, i) => put(W.animal(q.kind, q.kind === 'dog' ? 0xf0e6d6 : 0xff9a3d), q.name, R.tv + 0.9 - i * 1.4, d - 1.6, 1, q.kind === 'dog' ? X.dog : X.cat, false, 'pet'));
    }
    function blobs(tex) { const mk = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: tex, color: 0x100818, transparent: true, opacity: 0.5, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 3; K.scene.add(m); return m; }; o.blob = mk(); for (const f of folk) f.blob = mk(); }

    // ---- what E does
    function pose(p, secs) { o.pose = p; o.poseT = secs; }
    function settle(x, z, y, yw) { if (sit) return; sit = { x, z, y: y || 0, yaw: yw == null ? 0 : yw, from: [pos.x, pos.z], t: 0 }; near = null; }
    function rise() { if (!sit) return; const q = sit; sit = null; pos.x = q.from[0]; pos.z = q.from[1]; if (me) me.position.y = 0; }
    function tune(type, len, vol) { const m = pick(X.tunes); say('♪ ' + m[0]); m[1].forEach((n, i) => setTimeout(() => { if (alive && S.room === o && n) chirp(n, n, len, type, vol); }, i * 260)); if (daily('music', 2)) G.addStat('charm', 0.1, true); }
    async function sleep() {
      if (busy) return; busy = true;
      if (G.activeMissions().some(id => { const q = G.curStep(id); return q && q.do === 'sleep'; })) { o.result.sleep = true; G.inside.leave(); return; }
      K.cover(true, ''); await new Promise(r => setTimeout(r, G.inside.quick ? 10 : 500)); await G.sleep(); if (!K) return; clockAt = -1; daylight(); rise(); K.cover(false); busy = false; say(pick(X.morning));
    }
    function act(a) {
      if (!K || G.inside.kit() !== K) return;
      if (a === 'use') { if (sit) { if (sit.relax) return; rise(); return; } if (near && !busy) { const n = near; if (n.fig) talk(n); else n.fn(); } }
      else if (a === 'relax') { G.passTime(1); const f = folk.length && tier; G.addEnergy(15); G.addHappy(f ? 5 : 2); if (f && s.partner) G.addRel(s.partner, 2); clockAt = -1; daylight(); say(f ? 'An hour together. +15 ⚡ +5 😊' : 'An hour later. +15 ⚡'); }
      else if (a === 'leave') G.inside.leave();
      else if (a === 'phone') { o.result.phone = true; G.inside.leave(); }
    }
    function talk(f) { const q = f.lines[f.n = ((f.n == null ? Math.floor(Math.random() * f.lines.length) : f.n + 1) % f.lines.length)]; say(q, f.name); f.talk = 2.4; if (f.kind === 'pet') chirp(f.lines === X.dog ? 420 : 900, f.lines === X.dog ? 260 : 620, 0.14, 'triangle', 0.09); if (daily('hug:' + f.name, 2) && f.lines === X.love && s.partner) G.addRel(s.partner, 2); }
    const CODE = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
    const up = e => { const c = CODE[e.code]; if (c) keys[c] = 0; }, calm = () => { for (const c in keys) keys[c] = 0; };
    o.key = e => {
      const c = CODE[e.code]; if (c) { keys[c] = 1; return true; } if (e.repeat) return true;
      if (e.code === 'KeyE' || e.code === 'Enter' && !/^BUTTON$/.test(e.target.tagName || '')) { act('use'); return true; } if (e.code === 'KeyR' && sit) { act('relax'); return true; } if (e.code === 'Space') { if (sit) rise(); else pose('cheer', 0.8); return true; }
      if (e.code === 'Escape') { act('leave'); return true; }
      return /^(Key|Digit|Tab)/.test(e.code) && e.code !== 'Tab';
    };

    // ---- outside: the sky of this hour, and as much of the city as this floor can see
    function outside(g) {
      const a = 1024, b = 512, c = G.save.clock, nt = night(), q = g.createLinearGradient(0, 0, 0, b), dusk = c > 17 && c < 20.5 || c > 5.5 && c < 8; const col = (x, y) => '#' + new THREE.Color(x).lerp(new THREE.Color(y), nt).getHexString();
      q.addColorStop(0, col(0x5bb4f5, 0x0d1030)); q.addColorStop(0.6, dusk ? '#ff9a6b' : col(0xbfe6ff, 0x2a2560)); q.addColorStop(1, dusk ? '#ffd08a' : col(0xeaf7ff, 0x4a3a78)); g.fillStyle = q; g.fillRect(0, 0, a, b);
      if (nt > 0.6) { g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 90; i++) g.fillRect((i * 197) % a, (i * 71) % 260, 2, 2); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(820, 90, 34, 0, 7); g.fill(); } else { g.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y, r] of [[160, 90, 34], [205, 80, 44], [250, 95, 30], [640, 140, 30], [680, 128, 40], [722, 144, 26]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
      const far = R.high || 0, base = b * (0.98 - far * 0.30);   // high up: roofs below you; low: the house across the street fills it
      for (let l = 0; l < 3; l++) { g.fillStyle = [col(0x9db7d6, 0x252250), col(0x7c8fb8, 0x1c1a42), col(0xb5674e, 0x15122e)][l]; const n = 16 - l * 3, bw = a / n; for (let i = 0; i < n; i++) { const hh = (60 + ((i * 83 + l * 41) % 150)) * (1 - l * 0.18) * (far ? 1 : 1.75), x = i * bw, y = base - hh + l * 46; g.fillRect(x, y, bw - 3, b); const keep = g.fillStyle; for (let yy = y + 12; yy < b; yy += 24) for (let xx = x + 8; xx < x + bw - 14; xx += 19) { const lit = (xx * 7 + yy * 13 + l) % 5 < 2; g.fillStyle = nt > 0.4 ? (lit ? '#ffd98a' : 'rgba(255,255,255,.05)') : 'rgba(255,255,255,.28)'; g.fillRect(xx, yy, 9, 13); } g.fillStyle = keep; } }
      if (!far) { for (let i = 0; i < 7; i++) { g.fillStyle = col(0x4f9e4a, 0x16301f); const x = 60 + i * 155; g.beginPath(); g.arc(x, 430, 62, 0, 7); g.arc(x + 44, 455, 48, 0, 7); g.fill(); } }
    }
    function daylight() {
      const c = Math.floor(G.save.clock * 4); if (c === clockAt || !view) return; clockAt = c; view.userData.paint(g => outside(g)); const n = night(), L = o.L;
      L.hemi.intensity = mix(0.8, 0.5, n); L.hemi.color.setHex(n > 0.5 ? 0xd8c8ff : 0xfff4e2); L.sun.intensity = mix(0.55, 0.12, n); L.sun.color.setHex(n > 0.5 ? 0x8fa0ff : 0xfff0d0); L.lamp.intensity = mix(0.35, 1.0, n);
      for (const p of o.patches || []) { p.material.opacity = mix(0.3, 0.1, n); p.material.color.setHex(n > 0.5 ? 0x7f8fff : 0xffe2a8); } for (const q of o.glows || []) q.material.opacity = mix(0.28, 0.6, n);
    }
    function channel(g, ch, tt) {
      const a = 256, b = 144, E = (e, x, y, sz) => { g.font = sz + 'px "cft-emoji", "Segoe UI Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, x, y); };
      if (ch === 0) { g.fillStyle = '#5bb4f5'; g.fillRect(0, 0, a, 96); g.fillStyle = '#49b04f'; g.fillRect(0, 96, a, 48); E('🦆', (tt * 40) % 320 - 30, 92 - Math.abs(Math.sin(tt * 6)) * 14, 46); }
      else if (ch === 1) { g.fillStyle = '#2b2a6b'; g.fillRect(0, 0, a, b); E('🌦️', 70, 62, 60); g.fillStyle = '#fff'; g.font = '800 30px Fredoka, system-ui'; g.fillText('IT DEPENDS', 176, 62, 120); g.fillStyle = '#ffc21f'; g.fillRect(0, 118, a, 26); g.fillStyle = '#1f1a3d'; g.font = '700 17px Fredoka, system-ui'; g.textAlign = 'left'; g.fillText('POTHOLE WINS AWARD   ·   PIGEONS DENY EVERYTHING   ·   ', 256 - (tt * 50) % 760, 132); }
      else if (ch === 2) { g.fillStyle = '#ffe1b8'; g.fillRect(0, 0, a, b); E('🍳', 128, 92, 60); E('🥚', 128, 24 + ((tt * 60) % 56), 26); E('👨‍🍳', 44, 76, 52); }
      else { g.fillStyle = '#ff5c8a'; g.fillRect(0, 0, a, b); g.fillStyle = 'rgba(255,255,255,.2)'; for (let i = 0; i < 8; i++) g.fillRect(((i * 40 + tt * 60) % 320) - 32, 0, 16, b); E('🕺', 90, 80 + Math.sin(tt * 8) * 8, 60); E('🐈', 172, 84 - Math.sin(tt * 8) * 8, 52); }
    }

    // ---- walking and looking
    const free = (x, z) => { const r = 0.24; if (x < -w / 2 + r || x > w / 2 - r || z < r || z > d - 0.25) return false; for (const q of solids) if (x > q[0] - r && x < q[1] + r && z > q[2] - r && z < q[3] + r) return false; return true; };
    function look(k) {
      const asp = K.camera.aspect, tall = asp < 1, tx = sit ? sit.x : pos.x, tz = sit ? sit.z : pos.z, back = tall ? 6.6 : 5.2, lim = Math.max(0, w / 2 - 0.5), a = yaw;
      const gx = clamp(clamp(tx * 0.8, -lim, lim) + Math.sin(a) * back, -lim, lim), gz = Math.max(tz + 2.6, Math.min(tz + back * Math.cos(a), d + (tall ? 3.6 : 2.6))), gy = Math.min(h - 0.12, 2.35 + (h - 2.7) * 0.4), n = Math.min(1, k);
      cam.x += (gx - cam.x) * n; cam.y += (gy - cam.y) * n; cam.z += (gz - cam.z) * n; cam.lx += (clamp(tx * 0.92, -lim, lim) - cam.lx) * n; cam.ly += (0.98 - cam.ly) * n; cam.lz += (tz - 0.9 - cam.lz) * n;
      const c = K.camera, f = tall ? 62 : 48; if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } c.position.set(cam.x, cam.y, cam.z); c.lookAt(cam.lx, cam.ly, cam.lz);
    }
    o.tick = function (dt) {
      dt = Math.min(dt, 0.1); t += dt; if (!K || G.inside.kit() !== K) return;
      if (sayT > 0 && (sayT -= dt) <= 0) $('[data-say]').hidden = true;
      let mx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + stick.x, mz = (keys.b ? 1 : 0) - (keys.f ? 1 : 0) + stick.y, L = Math.hypot(mx, mz), sp = 0;
      if (busy) L = 0;
      if (sit) { sit.t += dt; if (L > 0.3 && sit.t > 0.5) rise(); else { if (me) { me.position.set(sit.x * W.CHAR_K, sit.y * W.CHAR_K, sit.z * W.CHAR_K); me.rotation.y = sit.yaw; W.animate(me, 0, dt, 'sit'); } } }
      if (!sit) {
        if (L > 0.15) {
          if (L > 1) { mx /= L; mz /= L; L = 1; } sp = (keys.run ? 4.6 : 2.7) * L; const c = Math.cos(yaw), sn = Math.sin(yaw), vx = mx * c + mz * sn, vz = -mx * sn + mz * c, n = Math.hypot(vx, vz) || 1, st = sp * dt, nx = pos.x + vx / n * st, nz = pos.z + vz / n * st, stuck = !free(pos.x, pos.z);
          if (stuck || free(nx, pos.z)) pos.x = clamp(nx, -w / 2 + 0.24, w / 2 - 0.24); if (stuck || free(pos.x, nz)) pos.z = clamp(nz, 0.24, d - 0.25);
          const want = Math.atan2(-vx, -vz), df = Math.atan2(Math.sin(want - pos.yaw), Math.cos(want - pos.yaw)); pos.yaw += df * Math.min(1, dt * 12); if ((step += sp * dt) > 1.1) { step = 0; if (G.sfx.feet) G.sfx.feet('step'); }
        }
        if (o.poseT > 0) o.poseT -= dt; else o.pose = null;
        if (me) { me.position.set(pos.x * W.CHAR_K, 0, pos.z * W.CHAR_K); me.rotation.y = pos.yaw; W.animate(me, sp * W.CHAR_K, dt, sp ? null : o.pose || null); }
      }
      o.blob.position.set(sit ? sit.x : pos.x, 0.03, sit ? sit.z : pos.z);
      for (const f of folk) {
        let v = 0; if (f.talk > 0) { f.talk -= dt; f.yaw = Math.atan2(-(pos.x - f.x), -(pos.z - f.z)); }
        else if (f.kind) { f.wait -= dt; const dx = f.tx - f.x, dz = f.tz - f.z, L2 = Math.hypot(dx, dz); if (L2 > 0.1) { v = f.kind === 'pet' ? 1.3 : 1.0; const nx = f.x + dx / L2 * v * dt, nz = f.z + dz / L2 * v * dt; if (free(nx, nz)) { f.x = nx; f.z = nz; f.yaw = Math.atan2(-dx, -dz); } else { f.tx = f.x; f.tz = f.z; v = 0; } } else if (f.wait <= 0) { f.wait = 3 + Math.random() * 6; f.tx = clamp(f.x + (Math.random() - 0.5) * 4, -w / 2 + 0.6, w / 2 - 0.6); f.tz = clamp(f.z + (Math.random() - 0.5) * 3, 0.8, d - 0.6); } }
        if (!f.seat) { f.fig.position.set(f.x * W.CHAR_K, 0, f.z * W.CHAR_K); f.fig.rotation.y = f.yaw; } f.blob.position.set(f.x, 0.03, f.z); W.animate(f.fig, v * W.CHAR_K, dt, f.seat ? 'sit' : f.talk > 0 && f.kind !== 'pet' ? 'talk' : null);
      }
      for (const q of ticks) q(dt); daylight(); look(dt * 5);
      // ---- the nearest thing to do
      let b = null, bd = 9; if (!sit && !busy) { for (const q of spots) { const e = Math.hypot(q.x - pos.x, q.z - pos.z); if (e < q.r && e / q.r < bd) { bd = e / q.r; b = q; } } for (const f of folk) { const e = Math.hypot(f.x - pos.x, f.z - pos.z); if (e < 1.15 && e / 1.3 < bd) { bd = e / 1.3; b = f; } } } near = b;
      let txt = sit ? 'Get up' : b ? b.t || (b.kind === 'pet' ? '🤚 Pet ' : '💬 ') + b.name : ''; const btn = $('[data-a="use"]');
      if (!txt && Math.abs(pos.x) > w / 2 - 1) { const f = o.frames.filter(q => q.side === Math.sign(pos.x) && Math.abs(q.z - pos.z) < 0.3); if (f.length) txt = '\u0001' + f.map(q => q.name).join(' · '); }
      const cap = txt[0] === '\u0001'; if (cap) txt = txt.slice(1); if (btn.dataset.t !== txt) { btn.dataset.t = txt; btn.hidden = !txt; btn.classList.toggle('cap', cap); btn.disabled = cap; $('[data-e]').textContent = txt; }
      const rx = o.relaxB || (o.relaxB = (() => { const q = document.createElement('button'); q.type = 'button'; q.dataset.a = 'relax'; q.innerHTML = '🛋️ <span>Relax for an hour</span><kbd>R</kbd>'; btn.after(q); return q; })()); rx.hidden = !sit;
      const st = save(), line = '⚡ ' + Math.round(st.energy) + ' · 😊 ' + Math.round(st.happy || 0) + ' · ' + String(Math.floor(st.clock) % 24).padStart(2, '0') + ':' + String(Math.floor(st.clock % 1 * 6) * 10).padStart(2, '0'); if (o.line !== line) { o.line = line; $('[data-me]').textContent = line; }
    };
    o.ready = () => t > 0.4 && [me].concat(folk.map(f => f.fig)).every(g => !g || !g.userData.modelId || g.userData.model);
    o.close = () => { document.removeEventListener('keyup', up, true); window.removeEventListener('blur', calm); if (me) me.userData.moodRest = o.mood; S.kit = null; };
    S.test = { room: o, pos, spots: () => spots.map(q => q.id), folk: () => folk.map(f => f.name), free, near: () => near, sit: () => sit, act, go(id) { rise(); const q = spots.find(z => z.id === id); if (!q) return false; pos.x = q.x; pos.z = q.z; return free(q.x, q.z); }, size: [w, d] };
    return o;
  }
  S.destroy = () => { alive = false; };
  return S;
}

// ------------------------------------------------------------------ DATA
// rooms, one per D.APARTMENTS tier: metres; windows = [x, y, width, height, bars]; tv, art = x on the back wall; high = how far down the city is
const DATA = {
  rooms: [
    { w: 6.4, d: 5.6, h: 2.7, floor: 'plank', floorC: 0xb98a5e, wall: 'stripe', wallC: 0xe9b98c, trim: 0x7a4a2c, wood: 0x8a5a36, tv: 0.3, bed: 0x4f86c6, sofa: 0xc2703d, rug: ['#7a2f4a', '#f2b134'], windows: [[0.55, 1.75, 1.3, 1.15]], curtain: 0x6b8e5a, lamp: 0xe8453c },
    { w: 6.8, d: 5.8, h: 2.7, floor: 'stone', floorC: 0x9d968f, wall: 'brick', wallC: 0xd08468, trim: 0x4a3a34, wood: 0x8a5a36, tv: 0.55, kitchen: 1.9, cab: 0x5f8f8a, fridge: 0xf2e6c8, bed: 0x4f86c6, sofa: 0x3f7f9a, rug: ['#e8dcc0', '#c2513d'], windows: [[-2.2, 2.1, 1.3, 0.55], [0.6, 2.1, 1.3, 0.55]], lamp: 0xffc21f },
    { w: 8.4, d: 6.6, h: 2.9, floor: 'plank', floorC: 0xe2b880, wall: 'plain', wallC: 0xffe9bf, trim: 0xffffff, wood: 0xb9804e, tv: 0.55, art: 3.0, kitchen: 2.3, cab: 0xf4efe2, fridge: 0xff8a7a, bed: 0xff9a5c, sofa: 0xf2a03d, rug: ['#fff3d6', '#ff8a5c'], windows: [[-1.1, 1.75, 1.5, 1.6], [0.95, 1.9, 1.7, 1.5]], curtain: 0xffffff, lamp: 0xff8a5c, high: 0.35 },
    { w: 10.4, d: 7.2, h: 2.9, floor: 'plank', floorC: 0xc98f5c, wall: 'plain', wallC: 0xc4e4d2, trim: 0xffffff, wood: 0x9a6a3e, tv: 1.0, art: 4.1, kitchen: 2.6, cab: 0x4f8f78, fridge: 0xf4f1ea, bed: 0x5cb88f, sofa: 0x3f8f7a, rug: ['#fdf4dc', '#4f8f78'], windows: [[1.0, 1.85, 1.9, 1.5], [-1.15, 1.3, 1.7, 2.3]], curtain: 0xfdf4dc, lamp: 0xffffff, high: 0.5 },
    { w: 13, d: 8.4, h: 4.4, floor: 'plank', floorC: 0x96613a, wall: 'brick', wallC: 0xc9745a, trim: 0x2f343b, wood: 0x6e4428, tv: 0.6, art: 4.9, kitchen: 3.2, cab: 0x2f343b, fridge: 0xc9ced4, bed: 0x44506a, sofa: 0x9a4a2c, rug: ['#2f343b', '#f2b134'], windows: [[-1.4, 2.2, 2.0, 3.0, 3], [1.1, 2.5, 2.2, 2.6, 3], [3.4, 2.6, 1.4, 2.4, 2]], lamp: 0x2f343b, high: 0.6, ceil: 0xd9c9b8 },
    { w: 13.4, d: 9, h: 3.4, floor: 'herring', floorC: 0xb87f4c, wall: 'panel', wallC: 0x6d93b8, trim: 0xffffff, wood: 0x7d4f2f, tv: 0.6, art: 4.9, kitchen: 3.4, cab: 0xf4efe6, fridge: 0x35506b, bed: 0x35506b, sofa: 0xb5475f, rug: ['#f4e3c2', '#8e1f3a'], windows: [[-1.6, 1.8, 1.7, 2.2, 1], [0.6, 2.0, 1.9, 1.9, 1], [2.9, 1.8, 1.7, 2.2, 1]], curtain: 0xb5475f, lamp: 0xf0b93a },
    { w: 16, d: 9.6, h: 4.2, floor: 'marble', floorC: 0xf6efe8, wall: 'plain', wallC: 0xe9e2ee, trim: 0xd9a441, wood: 0x3b2a3a, tv: 0.6, art: -5.2, kitchen: 3.6, cab: 0x2a2436, fridge: 0x1b1822, bed: 0x6b4eff, sofa: 0xf2ece2, rug: ['#2a2456', '#d9a441'], windows: [[2.05, 2.05, 11.6, 3.7, 6]], lamp: 0xd9a441, high: 1, glass: true },
  ],
  cook: ['An omelette the size of a hubcap.', 'Pasta. Too much pasta. Never too much pasta.', 'Toast, but fancy.', 'Soup that tastes like Sunday.'], full: 'You are full. The fridge light says goodnight.',
  tv: ['Channel 1: a duck, live, all day.', 'Channel 2: the weather. It depends.', 'Channel 3: eggs. Only eggs.', 'Channel 4: So You Think Your Cat Can Dance.'],
  art: ['A duck watches the sun go down over the city. You feel seen.', 'The longer you look, the more the duck knows.', 'The seller said it would grow in value. It already did, to you.'],
  morning: ['Good morning! The city left you a clean slate.', 'You slept like a parked car.', 'You dreamed about pigeons in suits again.'],
  max: ['Hey roomie! Mi couch es su couch.', 'I wrote a song about you. It has one chord. It is a GOOD chord.', 'Do not sit on the left cushion. We have an agreement, the cushion and I.', 'When you get your own place, you still visit. Deal?'],
  love: ['You are home! Best part of my day.', 'Come sit. The cushion missed you.', 'I made tea. Then I drank your tea. I will make more tea.', 'Look at this place. Look what you built.'],
  kid: ['Watch me! Are you watching? Watch!', 'I drew you. You are the big one.', 'Can the duck on TV live with us?'], dog: ['*tail goes like a helicopter*', '*brings you one sock*', '*sits on your foot. This is your life now.*'], cat: ['*looks at you as if you pay rent. You do.*', 'Prrrrrrr.', '*pushes nothing off the table, slowly*'],
  // old tunes that belong to everybody (Hz, 0 = a rest)
  tunes: [['Ode to Joy', [330, 330, 349, 392, 392, 349, 330, 294, 262, 262, 294, 330, 330, 0, 294, 294]], ['Twinkle, Twinkle', [262, 262, 392, 392, 440, 440, 392, 0, 349, 349, 330, 330, 294, 294, 262]], ['Für Elise', [659, 622, 659, 622, 659, 494, 587, 523, 440, 0, 262, 330, 440, 494]]],
};
if (window.CFT_DATA) window.CFT_DATA.HOME = DATA;
window.CFTHome = { attach, DATA };
})();
