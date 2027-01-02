/* Honkzilla, live at the top of the landing page (2026-12-27, the user: "it can be a picture at first then suddenly the duck start
   biting and misbehaving"). The street is the game's own street taken apart into layers with real distances (tools/live/landing/
   street.js -> landing_pack.py street), the goose is the game's model (mon-goose.glb), the car too. The first frame is exactly the
   picture under it (land-goose.webp, made by tools/live/honk_shots.py), so nobody sees the change until it moves.
     var h = CFTHonk.mount(hero, {say(x, y, text, cls), snack() -> {x, y, eat()} | null, stomp(), ready()})
     h.pause(v)   h.poke(clientX, clientY) -> true when that was the goose   h.end()
   One coroutine (function*) per trick; each yields once a frame. Knobs: T. Loaded by cft-land.js with CFT.load3d(). */
(function () {
  'use strict';
  var T = {
    still: 1.7,                  // seconds it stays a picture
    rest: [2.2, 4],              // seconds between tricks
    maxPx: 4.2e6,                // most pixels drawn
    sway: 1.1                    // metres the camera moves with the mouse
  };
  var FIRST = ['word', 'tree', 'stomp', 'car', 'screen', 'snack'];
  // the part of the picture's plane that land-goose.webp (wide) and land-goose-tall.webp (phones) show: left, right, bottom, top
  // (tangents, straight ahead = 0). cft-honk crops them the way the page's CSS crops the picture (object-fit: cover).
  var VIEW = { wide: [-1.22, 1.22, -0.6, 0.6], tall: [-0.66, 0.14, -0.44, 0.5] };

  function mount(hero, o) {
    var THREE = window.THREE, dead = false, paused = false, raf = 0, base = o.base || '_/theme/', img = hero.querySelector('img.land-art');
    var phone = innerWidth < 760, cv = document.createElement('canvas'), R, scene, cam, info, S = {}, G = {}, now = 0, last = 0, seen = true, off = [], alive = false;
    var V3 = THREE.Vector3, Q = THREE.Quaternion, v1 = new V3(), v2 = new V3(), v3 = new V3(), q1 = new Q(), q2 = new Q(), q3 = new Q(), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), eu = new THREE.Euler();
    var rnd = function (a, b) { return a + Math.random() * (b - a); }, clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, ease = function (k) { return k * k * (3 - 2 * k); }, out = function (k) { return 1 - Math.pow(1 - k, 3); };
    var listen = function (el, ev, fn, p) { el.addEventListener(ev, fn, p); off.push(function () { el.removeEventListener(ev, fn, p); }); };
    cv.className = 'land-live'; cv.setAttribute('aria-hidden', 'true');

    /* ---- files ---- */
    function pic(name) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = base + name; }); }
    function glb(name) { return new Promise(function (ok, no) { new THREE.GLTFLoader().load(base + name, ok, undefined, no); }); }
    function tex(i) { var t = new THREE.Texture(i); t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; }

    /* ---- the street: each layer is a sheet of points at the distance the game measured ---- */
    function sheet(name, d) {
      var L = info.layers[name], gw = L.grid[0], gh = L.grid[1], st = phone && name === 'base' ? 2 : 1, w = Math.floor((gw - 1) / st) + 1, h = Math.floor((gh - 1) / st) + 1;
      var pos = new Float32Array(w * h * 3), uv = new Float32Array(w * h * 2), ok = new Uint8Array(w * h), idx = [], b = L.box, U = L.uv || [0, 0, 1, 1], ty = Math.tan(info.fov * Math.PI / 360), tx = ty * info.aspect, n = 0, mid = new V3(), low = 1e9;
      for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
        var gi = Math.min(gw - 1, i * st), gj = Math.min(gh - 1, j * st), k = j * w + i, a = ((L.at + gj) * d.width + gi) * 4, a2 = ((info.tall + L.at + gj) * d.width + gi) * 4, code = d.data[a] * 256 + d.data[a2];
        var fx = gi / (gw - 1), fy = gj / (gh - 1), ix = b[0] + (b[2] - b[0]) * fx, iy = b[1] + (b[3] - b[1]) * fy;
        uv[k * 2] = U[0] + (U[2] - U[0]) * fx; uv[k * 2 + 1] = 1 - (U[1] + (U[3] - U[1]) * fy);
        if (!code) continue; ok[k] = 1;
        var z = Math.exp((code - 1) / 65000 * Math.log(3000)); v1.set((ix * 2 - 1) * tx * z, (1 - iy * 2) * ty * z, -z).applyQuaternion(S.quat).add(S.eye); v1.toArray(pos, k * 3); mid.add(v1); n++; low = Math.min(low, v1.y);
      }
      for (j = 0; j < h - 1; j++) for (i = 0; i < w - 1; i++) { var p = j * w + i, q = p + 1, r = p + w, s = r + 1; if (ok[p] && ok[r] && ok[q]) idx.push(p, r, q); if (ok[q] && ok[r] && ok[s]) idx.push(q, r, s); }
      mid.divideScalar(n || 1); if (name !== 'base' && name !== 'mid') { for (k = 0; k < w * h; k++) if (ok[k]) { pos[k * 3] -= mid.x; pos[k * 3 + 1] -= low; pos[k * 3 + 2] -= mid.z; } }
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
      var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: name === 'base' ? S.tBase : S.tThings, transparent: true, alphaTest: 0.03, side: THREE.DoubleSide })); m.frustumCulled = false;
      if (name !== 'base' && name !== 'mid') { m.position.set(mid.x, low, mid.z); m.userData.home = m.position.clone(); m.userData.mid = new V3(mid.x, mid.y, mid.z); }
      return m;
    }
    function build(f) {
      info = f[0]; S.eye = new V3().fromArray(info.eye); S.quat = new Q().fromArray(info.quat); S.tBase = tex(f[1]); S.tThings = tex(f[2]); S.tSky = tex(f[3]);
      var c = document.createElement('canvas'); c.width = f[4].width; c.height = f[4].height; var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(f[4], 0, 0); var d = g.getImageData(0, 0, c.width, c.height);
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(50, 1, 0.3, 3500);
      var y = info.yaw; S.ax = new V3(-Math.sin(y), 0, -Math.cos(y)); S.rx = new V3(Math.cos(y), 0, -Math.sin(y));   // down the street, and to its right
      var ty = Math.tan(info.fov * Math.PI / 360) * 2600, sky = new THREE.Mesh(new THREE.PlaneGeometry(ty * 2 * info.aspect * 1.25, ty * 2 * 1.25), new THREE.MeshBasicMaterial({ map: S.tSky, depthWrite: false }));
      sky.position.set(0, 0, -2600).applyQuaternion(S.quat).add(S.eye); sky.quaternion.copy(S.quat); sky.renderOrder = -5; sky.frustumCulled = false; scene.add(sky);
      var uvs = sky.geometry.attributes.uv; for (var i = 0; i < uvs.count; i++) uvs.setXY(i, (uvs.getX(i) - 0.5) * 1.25 + 0.5, (uvs.getY(i) - 0.5) * 1.25 + 0.5);
      S.base = sheet('base', d); S.base.renderOrder = 1; scene.add(S.base);
      var sh = new THREE.Mesh(S.base.geometry, new THREE.ShadowMaterial({ opacity: 0.5, color: 0x141225, depthWrite: false })); sh.receiveShadow = true; sh.renderOrder = 2; sh.frustumCulled = false; scene.add(sh);
      var up = new Float32Array(S.base.geometry.attributes.position.count * 3); for (i = 1; i < up.length; i += 3) up[i] = 1; S.base.geometry.setAttribute('normal', new THREE.BufferAttribute(up, 3));
      S.mid = sheet('mid', d); S.mid.renderOrder = 3; scene.add(S.mid);
      S.trees = {}; ['green', 'yellow', 'pink'].forEach(function (n, i) { var m = S.trees[n] = sheet(n, d); m.renderOrder = 4 + i; scene.add(m); });
      var B = info.lights[1], C = info.lights[2]; scene.add(new THREE.HemisphereLight(0xf1f5ff, 0xa79f90, 1.02));
      var sun = new THREE.DirectionalLight(B[1], B[3] * 0.8); sun.position.fromArray(B[4]).multiplyScalar(90); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 10, far: 200 }); sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.12; sun.shadow.radius = 3; sun.target.position.copy(S.ax).multiplyScalar(-14); sun.position.add(sun.target.position); scene.add(sun, sun.target);
      var fill = new THREE.DirectionalLight(C[1], C[3]); fill.position.fromArray(C[4]); scene.add(fill);
      goose(f[5]); carIn(f[6]); leaves();
    }

    /* ---- the goose: the game's model; idle and walk come with it, neck, head and beak are moved here ---- */
    function lit(old) {
      old.traverse(function (n) {
        if (!n.isMesh) return; n.frustumCulled = false; n.castShadow = true; n.receiveShadow = true; var m = n.material;
        [m.map, m.emissiveMap].forEach(function (t) { if (t) { t.encoding = THREE.LinearEncoding; t.anisotropy = 4; t.needsUpdate = true; } });
        m.envMapIntensity = 0; m.metalness = 0; m.metalnessMap = null;
        m.onBeforeCompile = function (sh) {   // the sky draws its edge, like the game's figments (cft-gfx rim)
          sh.fragmentShader = sh.fragmentShader.replace('#include <output_fragment>', '#include <output_fragment>\n{ float r = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.); gl_FragColor.rgb += vec3(.55, .68, .85) * r * .28; gl_FragColor.rgb = pow(clamp(gl_FragColor.rgb, 0., 1.), vec3(1.06)); }');
        };
      });
    }
    function goose(gl) {
      var o3 = gl.scene; lit(o3); var box = new THREE.Box3().setFromObject(o3); G.k = info.h / (box.max.y - box.min.y); G.g = new THREE.Group(); G.b = new THREE.Group(); G.b.add(o3); G.g.add(G.b); G.b.scale.setScalar(G.k); o3.position.y = -box.min.y; scene.add(G.g);
      ['n1', 'n2', 'n3', 'head', 'beak', 'wingL', 'wingR', 'handL', 'handR', 'secL', 'secR'].forEach(function (n) { G[n] = o3.getObjectByName(n); }); G.head0 = G.head.position.clone(); G.neckDir = G.head0.clone().normalize(); G.neckLen = G.head0.length();
      // n2 and n3, the middle of the neck, hang on n1 like the head does: how far along the neck each sits. What the tricks turn starts every frame from the clip's own pose (clean)
      G.mid = [G.n2, G.n3].map(function (b) { return { b: b, f: b.position.dot(G.neckDir) / G.neckLen }; }); G.clean = [G.n1, G.n2, G.n3, G.head, G.wingL, G.wingR, G.handL, G.handR, G.secL, G.secR].map(function (b) { return { b: b, p: b.position.clone(), q: b.quaternion.clone() }; });
      G.tip = new V3(0, 0.025, 0.62);   // the tip of the beak, from the head
      G.mix = new THREE.AnimationMixer(o3); G.act = {}; gl.animations.forEach(function (a) { G.act[a.name] = G.mix.clipAction(a); }); G.act.Idle.play(); G.act.Walk.play(); G.act.Walk.setEffectiveWeight(0);
      // what the tricks set: where it stands, which way it faces, where the beak wants to be (reach 0..1), what it looks at
      Object.assign(G, { off: new V3(), offTo: new V3(), yaw: 0.6, yawTo: 0.6, jaw: 0.04, jawTo: 0.04, reach: 0, at: new V3(), look: new V3(), lookK: 0, lookTo: 0, roll: 0, rollTo: 0, up: 0, flap: 0, squash: 0, gulp: 0, stoop: 0, front: 0, neck: 1, walk: 0, speed: 7 });
    }
    var bk = new V3(), v4 = new V3(), v5 = new V3();
    function face(a) { return v1.copy(S.ax).multiplyScalar(-Math.cos(a)).addScaledVector(S.rx, Math.sin(a)); }   // 0 = at you, + = to your right
    function poseGoose(dt) {
      var k = 1 - Math.exp(-dt * 9), kq = 1 - Math.exp(-dt * 26);
      var gap = v2.copy(G.offTo).sub(G.off), far = gap.length(), step = Math.min(far, G.speed * dt * (0.35 + Math.min(1, far / 4))); if (far > 1e-3) G.off.addScaledVector(gap, step / far);
      G.walk += ((far > 0.25 ? 1 : 0) - G.walk) * k; G.act.Walk.setEffectiveWeight(G.walk); G.act.Idle.setEffectiveWeight(1 - G.walk); G.act.Walk.timeScale = 1 + G.speed / 9;
      G.yaw += (G.yawTo - G.yaw) * (1 - Math.exp(-dt * 6)); G.jaw += (G.jawTo - G.jaw) * kq; G.roll += (G.rollTo - G.roll) * k; G.lookK += (G.lookTo - G.lookK) * k;
      G.clean.forEach(function (c) { c.b.position.copy(c.p); c.b.quaternion.copy(c.q); }); G.mix.update(dt); G.clean.forEach(function (c) { c.p.copy(c.b.position); c.q.copy(c.b.quaternion); });
      var f = face(G.yaw); G.g.position.copy(G.off); G.g.position.y = G.up; G.g.rotation.y = Math.atan2(f.x, f.z);
      var sy = 1 - G.squash; G.b.scale.set(G.k / Math.sqrt(sy), G.k * sy, G.k / Math.sqrt(sy));
      if (G.flap > 0.001) wings(G.flap);
      G.beak.rotation.x = G.jaw;
      if (G.neck !== 1) { G.head.position.multiplyScalar(G.neck); G.mid.forEach(function (m) { m.b.position.multiplyScalar(G.neck); }); } G.head.scale.setScalar(1); G.n1.scale.setScalar(1);
      if (G.gulp > 0) { var s = 1 + 0.32 * Math.sin(Math.min(1, G.gulp) * Math.PI); G.n1.scale.set(s, 1, s); G.head.scale.set(1 / s, 1, 1 / s); }
      G.g.updateMatrixWorld(true);
      beakAt(bk); var sc = screen(bk), top = 0.2 * C.H, st = clamp((top - sc.y) / (0.16 * C.H), 0, 1); G.stoop += (st - G.stoop) * (1 - Math.exp(-dt * 10));
      if (G.stoop > 0.005) stretch(ray(sc.x, top + 0.12 * C.H, Math.max(6, bk.sub(cam.position).dot(v3.set(0, 0, -1).applyQuaternion(cam.quaternion)) - 4), bk), G.stoop * (1 - G.reach));
      if (G.lookK > 0.01) aimHead(G.look, G.lookK * 0.9, true);
      if (G.reach > 0.001) stretch(G.at, G.reach);
      if (G.jaw > 0.1) { G.head.quaternion.multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), -G.jaw * 0.4)); G.head.updateMatrixWorld(true); }
      if (G.roll) { G.head.quaternion.multiply(q1.setFromAxisAngle(v1.set(0, 0, 1), G.roll)); G.head.updateMatrixWorld(true); }
    }
    // folded (0) to wide open (1): out to the side, up, and the long feathers fan out (the same as the clips of tools/figment_goose.py)
    function wings(f) {
      [[G.wingL, G.handL, G.secL, 1], [G.wingR, G.handR, G.secR, -1]].forEach(function (w) {
        w[0].quaternion.premultiply(q1.setFromAxisAngle(v1.set(0, 1, 0), 1.45 * f * w[3])).premultiply(q1.setFromAxisAngle(v1.set(0, 0, 1), -0.5 * f * w[3]));
        w[1].quaternion.multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), 0.77 * f)); w[2].quaternion.multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), -0.7 * f));
      });
    }
    // turn the head (only) towards a point, right side up whatever the neck does; mild = like an animal, no further round than it can
    function aimHead(p, w, mild) {
      var par = G.head.parent; par.updateWorldMatrix(true, false); v2.setFromMatrixPosition(M4.multiplyMatrices(par.matrixWorld, M5.makeTranslation(G.head.position.x, G.head.position.y, G.head.position.z))); v1.copy(p).sub(v2).normalize();
      if (mild) { var by = G.g.rotation.y, a = Math.atan2(v1.x, v1.z) - by; a = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.7, 1.7) + by; var y = clamp(v1.y, -0.7, 0.5), f = Math.sqrt(1 - y * y); v1.set(Math.sin(a) * f, y, Math.cos(a) * f); }
      q1.setFromEuler(eu.set(-Math.asin(clamp(v1.y, -1, 1)), Math.atan2(v1.x, v1.z), 0, 'YXZ')); q3.setFromRotationMatrix(M5.extractRotation(par.matrixWorld)).invert(); q1.premultiply(q3); G.head.quaternion.slerp(q1, w); G.head.updateMatrixWorld(true);
    }
    // the whole neck goes for a point: it points there and gets as long as it takes
    function stretch(p, w) {
      // head-on (G.front 0..1): the head hangs straight in front of the camera, looking in; the neck goes to where the head is
      var par = G.n1.parent, tip = G.tip.length(), fr = G.front * w; v4.copy(p); if (fr > 0) { v5.copy(p).sub(cam.position).normalize(); v4.addScaledVector(v5, tip * G.k * fr); v5.copy(cam.position); }
      M4.copy(par.matrixWorld).invert(); v1.copy(v4).applyMatrix4(M4).sub(G.n1.position); var len = Math.max(0.12, v1.length() - tip * 0.9 * (1 - fr)); v2.copy(v1).normalize(); q2.setFromUnitVectors(G.neckDir, v2);
      G.n1.quaternion.slerp(q2, w); G.head.position.lerp(v5.copy(G.neckDir).multiplyScalar(len), w); G.mid.forEach(function (m) { m.b.position.lerp(v5.copy(G.neckDir).multiplyScalar(len * m.f), w); m.b.quaternion.slerp(q2.identity(), w); }); if (fr > 0) v5.copy(cam.position); G.n1.updateMatrixWorld(true); aimHead(fr > 0 ? v5.lerp(p, 1 - G.front) : p, w, false);
    }
    function beakAt(t) { return t.copy(G.tip).applyMatrix4(G.head.matrixWorld); }

    /* ---- the car it throws, and leaves ---- */
    function carIn(gl) {
      var m = null; gl.scene.traverse(function (n) { if (n.isMesh) m = n; }); var q = (m.userData.q || (m.parent && m.parent.userData.q) || 1);
      if (m.geometry.attributes._col) m.geometry.setAttribute('color', m.geometry.attributes._col);
      var mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 }); S.car = new THREE.Group(); var b = new THREE.Mesh(m.geometry, mt); b.scale.setScalar(q); b.castShadow = b.receiveShadow = true; b.frustumCulled = false; S.car.add(b); S.carB = b;
      M4.fromArray(info.car); var s = new V3(); M4.decompose(S.car.position, S.car.quaternion, s); S.car.userData = { s0: q, home: S.car.position.clone(), q: S.car.quaternion.clone(), mid: S.car.position.clone().add(v1.set(0, 0.8, 0)) }; scene.add(S.car);
    }
    function leaves() {
      var g = new THREE.PlaneGeometry(0.34, 0.26), m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); S.lv = new THREE.InstancedMesh(g, m, 90); S.lv.frustumCulled = false; S.lv.renderOrder = 8; S.lvs = []; S.lv.setColorAt(0, new THREE.Color(1, 1, 1));
      M4.makeScale(0, 0, 0); for (var i = 0; i < 90; i++) { S.lvs.push({ t: 9 }); S.lv.setMatrixAt(i, M4); } S.lvI = 0; scene.add(S.lv);
    }
    function burst(p, n, cols, r) { for (var i = 0; i < n; i++) { var l = S.lvs[S.lvI], c = new THREE.Color(cols[Math.random() * cols.length | 0]); S.lv.setColorAt(S.lvI, c); S.lvI = (S.lvI + 1) % 90; l.t = 0; l.p = p.clone().add(v1.set(rnd(-r, r), rnd(-r, r) * 0.7, rnd(-r, r))); l.v = new V3(rnd(-6, 6), rnd(1, 9), rnd(-6, 6)); l.r = new THREE.Euler(rnd(0, 6), rnd(0, 6), 0); l.w = rnd(3, 9); l.s = rnd(1, 2.3); } S.lv.instanceColor.needsUpdate = true; }
    function leafTick(dt) {
      var any = false; S.lvs.forEach(function (l, i) { if (l.t > 3) return; any = true; l.t += dt; l.v.y -= 9 * dt; l.v.multiplyScalar(1 - 1.6 * dt); l.p.addScaledVector(l.v, dt); l.r.x += l.w * dt; l.r.y += l.w * 0.6 * dt; if (l.p.y < 0.1) { l.p.y = 0.1; l.v.set(0, 0, 0); l.w = 0; } M4.compose(l.p, q1.setFromEuler(l.r), v1.setScalar(l.t > 2.4 ? Math.max(0, (3 - l.t) / 0.6) * l.s : l.s)); S.lv.setMatrixAt(i, M4); }); if (any) S.lv.instanceMatrix.needsUpdate = true;
    }

    /* ---- the camera: exactly the picture at rest; the mouse, footsteps and bites move it ---- */
    var C = { x: 0, y: 0, tx: 0, ty: 0, k: 0, shake: 0, roll: 0, jolt: new V3(), W: 1, H: 1 };
    function size() {
      var r = cv.getBoundingClientRect(); if (!r.width) return; C.W = r.width; C.H = r.height; phone = innerWidth < 760;
      var d = Math.min(devicePixelRatio || 1, 2) * (S.drop || 1); d = Math.min(d, Math.sqrt(T.maxPx / (C.W * C.H))); R.setPixelRatio(d); R.setSize(C.W, C.H, false);
    }
    function lens() {   // the same crop as the picture's object-fit: cover
      var tall = o.view ? o.view === 'tall' : /tall/.test(img.currentSrc || ''), v = VIEW[tall ? 'tall' : 'wide'], w = v[1] - v[0], h = v[3] - v[2], a = C.W / C.H, pos = o.view ? [50, 50] : (getComputedStyle(img).objectPosition || '50% 50%').split(' ').map(parseFloat), l = v[0], t = v[3], cw = w, ch = h;
      if (a > w / h) { ch = w / a; t = v[3] - (h - ch) * pos[1] / 100; } else { cw = h * a; l = v[0] + (w - cw) * pos[0] / 100; }
      var n = cam.near; cam.projectionMatrix.makePerspective(l * n, (l + cw) * n, t * n, (t - ch) * n, n, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }
    function camera(dt) {
      C.x += (C.tx - C.x) * (1 - Math.exp(-dt * 3)); C.y += (C.ty - C.y) * (1 - Math.exp(-dt * 3)); C.shake = Math.max(0, C.shake - dt * 1.5); C.roll *= Math.exp(-dt * 5); C.jolt.multiplyScalar(Math.exp(-dt * 6));
      var s = C.shake * C.shake, dx = (C.x * T.sway + Math.sin(now * 0.5) * 0.35) * C.k, dy = (-C.y * 0.35 + Math.sin(now * 0.37) * 0.12) * C.k;
      cam.position.copy(S.eye).addScaledVector(S.rx, dx + Math.sin(now * 47) * s * 0.5 + C.jolt.x).addScaledVector(S.ax, C.jolt.z); cam.position.y += Math.max(-1.2, dy + Math.sin(now * 61) * s * 0.5 + C.jolt.y);
      cam.quaternion.copy(S.quat).premultiply(q1.setFromAxisAngle(v1.set(0, 1, 0), dx / 46)); cam.quaternion.multiply(q1.setFromAxisAngle(v1.set(0, 0, 1), C.roll + Math.sin(now * 39) * s * 0.03)); lens(); cam.updateMatrixWorld(true);
    }
    // page point <-> street
    function ray(x, y, far, t) { t.set(x / C.W * 2 - 1, 1 - y / C.H * 2, 0.5).applyMatrix4(cam.projectionMatrixInverse).applyMatrix4(cam.matrixWorld).sub(cam.position); var d = t.dot(v3.set(0, 0, -1).applyQuaternion(cam.quaternion)); return t.multiplyScalar(far / d).add(cam.position); }
    function screen(p) { v3.copy(p).project(cam); return { x: (v3.x + 1) / 2 * C.W, y: (1 - v3.y) / 2 * C.H }; }
    function say(p, text, cls) { var s = p.isVector3 ? screen(p) : p; o.say(clamp(s.x, 60, C.W - 60), clamp(s.y, 60, C.H - 20), text, cls || ''); }

    /* ---- tricks ---- */
    var dtNow = 0;
    function* wait(s) { for (var t = 0; t < s; t += dtNow) yield; }
    function* over(s, fn) { for (var t = 0; t < s; t += dtNow) { fn(Math.min(1, t / s)); yield; } fn(1); }
    // the strike: draw back with the beak open, then go. target() may move
    function* strike(target, o2) {
      o2 = o2 || {}; var from = new V3(), back = new V3(), t = new V3(), w0 = G.reach; G.jawTo = o2.jaw || 0.62; beakAt(from); t.copy(target());
      back.copy(from).lerp(t, -0.16); back.y += o2.jaw > 0.9 ? -1.5 : 2.2; G.look.copy(t); G.lookTo = 1;
      yield* over(o2.wind || 0.34, function (k) { k = ease(k); G.at.copy(from).lerp(back, k); G.reach = w0 + (0.8 - w0) * k; G.flap = 0.35 * k; });
      yield* over(o2.fast || 0.13, function (k) { G.at.copy(back).lerp(t.copy(target()), k * k); G.reach = 0.8 + 0.2 * k; });
      G.jawTo = 0.02; C.shake = Math.max(C.shake, o2.hit || 0.35); G.flap = 0.1;
    }
    function* letGo(s) { var r = G.reach, f = G.flap; yield* over(s || 0.5, function (k) { G.reach = r * (1 - ease(k)); G.flap = f * (1 - k); }); G.reach = 0; G.flap = 0; }
    function* honk(big) {
      G.lookTo = 1; G.look.copy(cam.position); yield* over(0.16, function (k) { G.squash = 0.1 * k; }); G.jawTo = 0.75; C.shake = Math.max(C.shake, big ? 0.85 : 0.5); say(beakAt(v2), big ? 'HOOOONK!' : 'HONK!', 'honk');
      yield* over(0.75, function (k) { var s = Math.sin(k * Math.PI); G.squash = 0.1 * (1 - out(k)) - 0.05 * s; G.neck = 1 + 0.4 * s; G.flap = 0.8 * s * (0.7 + 0.3 * Math.sin(k * 60)); G.jaw = 0.55 + 0.15 * Math.sin(k * 70); }); G.squash = G.flap = 0; G.neck = 1; G.jawTo = 0.04;
    }
    var words = [];
    function split() { var h = hero.querySelector('h1'); if (!h || h._w) return; h._w = 1; var ws = h.textContent.trim().split(/\s+/); h.textContent = ''; ws.forEach(function (w, i) { if (i) h.appendChild(document.createTextNode(' ')); var s = document.createElement('span'); s.className = 'land-word'; s.textContent = w; h.appendChild(s); words.push(s); }); }
    function boxOf(el) { el.style.transform = ''; var r = el.getBoundingClientRect(), c = cv.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; }
    var TRICK = {
      // it takes a word of the headline by its edge, shakes it, and throws it
      word: function* () {
        var list = words.map(function (w) { return { el: w, b: boxOf(w) }; }).filter(function (w) { return w.b.w > 60 && (phone ? w.b.y < C.H - 40 : w.b.x < C.W * 0.62); }); if (!list.length || dead) return;
        var w = list[Math.random() * list.length | 0], b = w.b, gx = phone ? b.x + b.w * 0.5 : b.x + 6, gy = phone ? b.y + 8 : b.y + b.h * 0.55, D = 27, at = new V3(), tip = new V3();
        G.yawTo = phone ? 0.2 : 1.15; G.offTo.copy(S.ax).multiplyScalar(-6).addScaledVector(S.rx, phone ? 0 : 2.5); G.speed = 9; G.look.copy(ray(gx, gy, D, at)); G.lookTo = 1; yield* wait(0.9);
        yield* strike(function () { return ray(gx, gy, D, at); }); say({ x: gx, y: gy }, 'CHOMP!'); w.el.classList.add('held');
        var hold = function (rot) { var s = screen(beakAt(tip)); w.el.style.transform = 'translate(' + (s.x - gx).toFixed(1) + 'px,' + (s.y - gy).toFixed(1) + 'px) rotate(' + rot.toFixed(3) + 'rad)'; }, goal = new V3();
        yield* over(1.15, function (k) { ray(gx - (phone ? 0 : 46) * k + Math.sin(k * 34) * 20 * k, gy + (phone ? -60 * k : 0) + Math.cos(k * 29) * 15, D, goal); G.at.copy(goal); G.rollTo = Math.sin(k * 34) * 0.4; hold(Math.sin(k * 34) * 0.12 * k); });
        yield* over(0.26, function (k) { ray(gx - (phone ? 10 : 130) * k, gy - 190 * out(k), D, goal); G.at.copy(goal); hold(-0.5 * k); });   // out it comes
        G.rollTo = 0; G.jawTo = 0.6; w.el.classList.add('bitten'); var s0 = screen(beakAt(tip)), x0 = s0.x - gx, y0 = s0.y - gy, el = w.el, tt = 0;
        fly(function (dt) { tt += dt; var k = Math.min(1, tt / 1.15); if (dead) k = 1; el.style.transform = k < 1 ? 'translate(' + (x0 * (1 - k)).toFixed(1) + 'px,' + (y0 * (1 - k) - Math.sin(k * Math.PI) * 170).toFixed(1) + 'px) rotate(' + (-0.5 - (Math.PI * 2 - 0.5) * k).toFixed(3) + 'rad)' : ''; if (k === 1) { el.classList.remove('held'); el.classList.add('landed'); setTimeout(function () { el.classList.remove('landed'); }, 500); setTimeout(function () { el.classList.remove('bitten'); }, 7000); } return k < 1; });
        yield* wait(0.18); G.jawTo = 0.04; G.look.copy(cam.position); yield* letGo(0.6); G.offTo.set(0, 0, 0); yield* wait(0.5);
      },
      tree: function* () {
        var n = S.trees.yellow.visible ? 'yellow' : S.trees.green.visible ? 'green' : null; if (!n) return; if (phone && n === 'green') return; var t = S.trees[n], u = t.userData, cols = n === 'yellow' ? ['#f7b21c', '#e08a12', '#ffd052'] : ['#5fc21e', '#3d9412', '#9be35a'], at = u.mid.clone(), tip = new V3(), d = new V3(), left = n === 'yellow';
        G.yawTo = left ? -0.75 : 0.75; G.offTo.copy(S.ax).multiplyScalar(-5).addScaledVector(S.rx, left ? -1.5 : 0); G.look.copy(at); G.lookTo = 1; yield* wait(1.1);
        yield* strike(function () { return at; }, { hit: 0.5 }); say(at, 'CRUNCH!'); burst(at, 34, cols, 2);
        yield* over(0.75, function (k) { var s = Math.sin(k * 40); G.at.copy(at).addScaledVector(S.rx, s * 0.9 * k); t.rotation.set(0, 0, 0); t.rotateOnWorldAxis(S.ax, s * 0.14 * k); G.rollTo = s * 0.3; if (Math.random() < 0.2) burst(at, 2, cols, 2); });
        d.copy(t.position).sub(beakAt(tip)); burst(u.home, 8, ['#4a3a2c', '#6b5846'], 0.8); C.shake = 0.5; G.jawTo = 0.16; var sa = screen(at), high = ray(sa.x + C.W * (left ? 0.1 : -0.1), C.H * 0.24, 29, new V3());
        yield* over(0.5, function (k) { G.at.copy(at).lerp(high, out(k)); G.g.updateMatrixWorld(true); t.position.copy(beakAt(tip)).add(d); t.rotation.set(0, 0, 0); t.rotateOnWorldAxis(S.ax, 0.7 * k); });
        yield* over(0.95, function (k) { G.at.copy(high); G.at.y += Math.sin(k * 25) * 0.5; G.jaw = 0.3 + 0.3 * Math.sin(k * 25); var s = 1 - k; t.scale.setScalar(Math.max(0.001, s)); t.position.copy(beakAt(tip)).addScaledVector(d, s); if (Math.random() < 0.35) burst(tip, 2, cols, 0.8); });
        t.visible = false; G.jawTo = 0.02; G.rollTo = 0; G.look.copy(cam.position); yield* letGo(0.5); yield* over(0.6, function (k) { G.gulp = k; }); G.gulp = 0; yield* wait(0.25); G.jawTo = 0.4; say(beakAt(tip), 'BURP.', 'small'); C.shake = 0.25; burst(tip, 6, cols, 0.5); yield* wait(0.35); G.jawTo = 0.04; G.offTo.set(0, 0, 0);
        var w = 0; fly(function (dt) { w += dt; if (w < 9) return true; var k = Math.min(1, (w - 9) / 0.7), s = k < 1 ? 1 - Math.pow(2, -9 * k) * Math.cos(k * 10) : 1; t.visible = true; t.position.copy(u.home); t.rotation.set(0, 0, 0); t.scale.setScalar(Math.max(0.01, s)); return k < 1; });
        yield* wait(0.4);
      },
      car: function* () {
        var c = S.car, u = c.userData, at = u.mid.clone(), tip = new V3(), hold = new V3(0, 0, 0); if (c.userData.away || (phone && screen(at).x < 30)) return;
        G.yawTo = -0.7; G.offTo.copy(S.ax).multiplyScalar(-8).addScaledVector(S.rx, -1); G.look.copy(at); G.lookTo = 1; yield* wait(1.2); yield* strike(function () { return at; }, { hit: 0.55 }); say(at, 'CLANG!'); yield* over(0.4, function (k) { c.rotation.setFromQuaternion(q1.copy(u.q)); c.rotateOnWorldAxis(S.ax, Math.sin(k * 30) * 0.12 * k); G.rollTo = Math.sin(k * 30) * 0.25; }); u.away = 1; hold.set(0, -1.1, 0); fly(function (dt) { if (!u.away) return false; S.carB.scale.lerp(v1.setScalar(u.s0 * (c.position.y > 3 || u.held ? 1.7 : 1)), Math.min(1, dt * 6)); return !u.hit; });
        u.held = 1; var ua = screen(at), up = ray(ua.x + C.W * 0.09, C.H * 0.3, 27, new V3()), carry = function (r) { c.position.copy(beakAt(tip)).add(hold); c.quaternion.copy(u.q).premultiply(q1.setFromAxisAngle(S.ax, r)); };
        G.jawTo = 0.14; yield* over(0.55, function (k) { G.at.copy(at).lerp(up, out(k)); carry(-0.4 * k); }); say(c.position, 'BEEP BEEP!', 'small');
        yield* over(1.3, function (k) { var s = Math.sin(k * 42); G.at.copy(up).addScaledVector(S.rx, s * 1.8); G.at.y += Math.cos(k * 31) * 0.8; G.rollTo = s * 0.35; carry(-0.4 + s * 0.5); });
        yield* over(0.28, function (k) { G.at.copy(up).addScaledVector(S.ax, 7 * k); G.at.y += 3 * k; carry(-0.4 - k); }); G.jawTo = 0.6; G.rollTo = 0; u.held = 0;
        var p0 = c.position.clone(), end = S.eye.clone().addScaledVector(S.rx, phone ? 1 : 3).add(v2.set(0, 9, 0)), t = 0, q0 = c.quaternion.clone(), ax2 = new V3(0.7, 0.2, 0.6).normalize();   // over your head
        fly(function (dt) {
          t += dt; if (t < 1.05) { var k = t / 1.05; c.position.copy(p0).lerp(end, k); c.position.y += Math.sin(k * Math.PI) * 5; c.quaternion.copy(q0).premultiply(q1.setFromAxisAngle(ax2, k * 9)); return true; }
          if (t < 4.2) { if (c.visible) { c.visible = false; C.shake = 0.6; o.say(C.W * 0.4, C.H * 0.7, 'CRASH!', ''); } return true; }
          var f = t - 4.2, y = 30 - 24 * f * f; c.visible = true; c.quaternion.copy(u.q); c.position.copy(u.home); if (y > 0) { c.position.y += y; return true; }
          if (!u.hit) { u.hit = t; S.carB.scale.setScalar(u.s0); C.shake = Math.max(C.shake, 0.45); burst(u.home, 10, ['#d9d5e6', '#a9a6b8'], 1); } var b = t - u.hit, s = Math.exp(-b * 6) * Math.cos(b * 22) * 0.35; S.carB.scale.y = S.carB.scale.x * (1 - s); if (b > 1) { S.carB.scale.y = S.carB.scale.x; u.hit = u.away = 0; return false; } return true;
        });
        yield* wait(0.35); G.look.copy(cam.position); G.jawTo = 0.04; yield* letGo(0.6); G.offTo.set(0, 0, 0); yield* wait(1);
      },
      // it comes for the camera, takes it in its beak and shakes it
      screen: function* () {
        G.yawTo = 0.12; G.look.copy(cam.position); G.lookTo = 1; G.offTo.copy(S.ax).multiplyScalar(-17).addScaledVector(S.rx, -1); G.speed = 15; yield* steps(1.25);
        var at = new V3(), aim = function () { return ray(C.W * (phone ? 0.5 : 0.36), C.H * 0.62, 3.6, at); };
        fly(function (dt) { G.front = Math.min(1, G.front + dt * 4); return G.front < 1; }); yield* strike(aim, { wind: 0.42, fast: 0.17, jaw: 0.95, hit: 0.9 }); o.say(C.W * (phone ? 0.5 : 0.36), C.H * 0.5, 'CHOMP!', 'honk'); G.jawTo = 0.6;
        yield* over(1.1, function (k) { var s = Math.sin(k * 30) * (1 - k * 0.5); C.roll = s * 0.16; C.jolt.set(s * 0.5, Math.cos(k * 26) * 0.35, 0); G.at.copy(aim()); G.jaw = 0.5 + 0.3 * Math.cos(k * 26); G.rollTo = s * 0.4; });
        G.rollTo = 0; G.jawTo = 0.3; yield* letGo(0.5); G.front = 0; say(beakAt(at), 'BLEH.', 'small'); G.speed = 9; G.jawTo = 0.04; G.offTo.set(0, 0, 0); yield* wait(1.6);
      },
      stomp: function* () {
        G.look.copy(cam.position); G.lookTo = 1; G.yawTo = 0.35; yield* wait(0.4);
        for (var i = 0; i < 3; i++) { yield* over(0.16, function (k) { G.squash = 0.16 * ease(k); }); var h = 2.2 + i * 1.3; yield* over(0.42 + i * 0.05, function (k) { G.up = Math.sin(k * Math.PI) * h; G.squash = -0.08 * Math.sin(k * Math.PI); G.flap = Math.sin(k * Math.PI); }); G.up = 0; G.flap = 0; C.shake = Math.min(1, 0.65 + i * 0.14); hop(0.6 + i * 0.35); if (i === 2) say(v2.set(0, 2, 0), 'THUD!', 'honk'); if (o.stomp) o.stomp(); burst(v2.set(0, 0.4, 0), 8, ['#d9d5e6', '#a9a6b8'], 4); yield* over(0.16, function (k) { G.squash = 0.18 * (1 - k); }); }
        yield* wait(0.3); yield* honk(false);
      },
      // one of the little monsters at the front ends up in the beak
      snack: function* () {
        var m = o.snack && o.snack(); if (!m || phone) { yield* TRICK.word(); return; } var at = new V3(), D = 9, eat = function () { var q = m.at(); return q ? ray(q.x, q.y, D, at) : at; }; eat(); G.look.copy(at); G.lookTo = 1; G.yawTo = 0.3; G.speed = 13; G.offTo.copy(S.ax).multiplyScalar(-17); yield* steps(1.3);
        if (!m.at()) { G.offTo.set(0, 0, 0); return; } yield* strike(eat, { hit: 0.55 }); m.eat(); say(at, 'NOM!'); yield* wait(0.12); G.look.copy(cam.position); yield* letGo(0.55); yield* over(0.6, function (k) { G.gulp = k; G.jaw = 0.12 + 0.12 * Math.sin(k * 40); }); G.gulp = 0; G.speed = 9; G.offTo.set(0, 0, 0); yield* wait(1.2);
      }
    };
    function* steps(s) { for (var t = 0, n = 0; t < s; t += dtNow) { if (t > n * 0.3) { n++; C.shake = Math.max(C.shake, 0.34); hop(0.18); } yield; } }
    function hop(v) { S.hopV = Math.max(S.hopV || 0, v * 7); }
    var flying = []; function fly(fn) { flying.push(fn); }
    var job = null, queue = null, poked = 0;
    function* life() {
      yield* wait(o.still == null ? T.still : o.still);
      // a picture; then its head turns to you
      G.lookTo = 1; G.look.copy(cam.position); C.k = 0; yield* over(0.5, function (k) { C.k = 0; }); yield* wait(0.55); G.rollTo = 0.35; yield* wait(0.5); G.rollTo = 0; G.yawTo = 0.45; yield* over(0.3, function () {});
      fly(function (dt) { C.k = Math.min(1, C.k + dt / 2.5); return C.k < 1; }); if (o.awake) o.awake(); yield* honk(true); queue = FIRST.slice(); var before = '';
      for (;;) {
        yield* idle(before ? rnd(T.rest[0], T.rest[1]) : 0.5);
        if (poked) { var p = poked; poked = 0; yield* snap(p); continue; }
        if (!queue.length) { queue = FIRST.slice().sort(function () { return Math.random() - 0.5; }); if (queue[0] === before) queue.push(queue.shift()); }
        before = queue.shift(); yield* TRICK[before]();
      }
    }
    // between tricks its eyes follow the pointer
    function* idle(s) { G.yawTo = 0.6; G.lookTo = 0.95; for (var t = 0; t < s && !poked; t += dtNow) { if (C.px != null) ray(C.px, C.py, 22, G.look); else G.look.copy(cam.position).addScaledVector(S.rx, Math.sin(now * 0.8) * 14); yield; } }
    function* snap(p) { var at = new V3(); G.yawTo = clamp((p.x / C.W - 0.35) * 3, -0.9, 1.2); yield* strike(function () { return ray(p.x, p.y, 24, at); }, { wind: 0.2, hit: 0.4 }); say(p, ['OI!', 'SNAP!', 'HISS!'][Math.random() * 3 | 0]); yield* wait(0.15); G.look.copy(cam.position); yield* letGo(0.45); }

    /* ---- the clock ---- */
    var slow = 0, frames = 0;
    function tick(dt) {
      dtNow = dt; now += dt; job.next(); for (var i = flying.length - 1; i >= 0; i--) if (!flying[i](dt)) flying.splice(i, 1);
      if (S.hopV || S.hopY) { S.hopY = Math.max(0, (S.hopY || 0) + (S.hopV || 0) * dt); S.hopV = S.hopY > 0 ? S.hopV - 30 * dt : 0; S.mid.position.y = S.hopY; for (var n in S.trees) { var t = S.trees[n]; if (t.visible && t.scale.x === 1 && t.rotation.x === 0) t.position.y = t.userData.home.y + S.hopY * 0.7; } if (!S.car.userData.away) S.car.position.y = S.car.userData.home.y + S.hopY * 1.4; }
      camera(dt); poseGoose(dt); leafTick(dt);
    }
    function draw() { R.render(scene, cam); }
    function loop(t) {
      if (dead) return; raf = requestAnimationFrame(loop); var raw = (t - last) / 1000; last = t; if (paused || !seen || document.hidden || o.manual) return;
      if (raw > 0 && raw < 0.4) { slow += raw; if (++frames === 90) { if (slow / 90 > 0.034 && (S.drop || 1) > 0.5) { S.drop = (S.drop || 1) * 0.72; size(); } slow = frames = 0; } }
      tick(Math.max(0.001, Math.min(0.05, raw))); draw();
    }
    function ready() {
      size(); job = life(); camera(0); poseGoose(1e-4); draw(); alive = true; cv.classList.add('on'); split(); setTimeout(function () { hero.classList.add('is-live'); }, 60); if (o.ready) o.ready(); last = performance.now(); raf = requestAnimationFrame(loop);
    }
    R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.manual }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.setClearColor(0x8fc4ee);
    img.closest('picture').insertAdjacentElement('afterend', cv);
    var stop = function () { dead = true; cancelAnimationFrame(raf); off.forEach(function (f) { f(); }); words.forEach(function (w) { w.style.transform = ''; w.className = 'land-word'; }); hero.classList.remove('is-live'); cv.remove(); if (scene) scene.traverse(function (n) { if (n.geometry) n.geometry.dispose(); if (n.material) { ['map', 'normalMap', 'roughnessMap', 'emissiveMap'].forEach(function (k) { if (n.material[k]) n.material[k].dispose(); }); n.material.dispose(); } }); R.dispose(); };
    listen(cv, 'webglcontextlost', function () { stop(); });   // the picture is still there
    var went = Promise.all([fetch(base + 'land-street.json?v=5').then(function (r) { return r.json(); }), pic('land-street.webp?v=5'), pic('land-street-things.webp?v=5'), pic('land-street-sky.webp?v=5'), pic('land-street-depth.png?v=5'), glb('mon-goose.glb?v=5'), glb('land-car.glb?v=5')]).then(function (f) { 
      if (dead) return; build(f);   // then the graphics card's part in small bites, so the page under it still scrolls (2027-01-01: it was one long stop)
      var bite = function (fn) { return function () { return new Promise(function (ok) { setTimeout(ok, 30); }).then(function () { if (!dead) fn(); }); }; }, p = Promise.resolve();
      [S.tSky, S.tBase, S.tThings].forEach(function (t) { p = p.then(bite(function () { R.initTexture(t); })); });
      return p.then(bite(function () { R.compile(scene, cam); })).then(bite(ready));
    });
    went.catch(function (e) { if (!dead) stop(); console.warn('Honkzilla stays a picture: ' + (e && e.message || e)); });
    listen(window, 'resize', function () { if (alive) size(); });
    listen(hero, 'pointermove', function (e) { var r = cv.getBoundingClientRect(); C.px = e.clientX - r.left; C.py = e.clientY - r.top; C.tx = clamp(C.px / r.width * 2 - 1, -1, 1); C.ty = clamp(C.py / r.height * 2 - 1, -1, 1); }, { passive: true });
    var io = new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; }, { threshold: 0.12 }); io.observe(cv); off.push(function () { io.disconnect(); });
    return {
      end: stop, pause: function (v) { paused = v; }, went: went,
      poke: function (x, y) {
        if (!alive || paused) return false; var r = cv.getBoundingClientRect(), p = { x: x - r.left, y: y - r.top }; if (p.x < 0 || p.y < 0 || p.x > r.width || p.y > r.height) return false;
        var a = screen(v2.copy(G.g.position).setY(info.h * 0.42)), b = screen(G.head.getWorldPosition(v2)), u = Math.abs(screen(v2.copy(G.g.position).setY(info.h)).y - screen(G.g.position).y); if (Math.hypot(p.x - a.x, p.y - a.y) > u * 0.34 && Math.hypot(p.x - b.x, p.y - b.y) > u * 0.2) return false; poked = p; return true;
      },
      debug: function () { return { G: G, C: C, S: S, T: T, TRICK: TRICK, scene: scene, cam: cam, R: R, tick: tick, draw: draw, size: size, view: function (v) { o.view = v; lens(); }, alive: alive, words: words, info: info, run: function (n) { job = (function* () { yield* TRICK[n](); for (;;) yield; })(); }, honk: function () { job = (function* () { yield* honk(true); for (;;) yield; })(); } }; }
    };
  }
  window.CFTHonk = { mount: mount, VIEW: VIEW };
})();
