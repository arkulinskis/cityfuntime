// Every shot of the mission scenes, measured on the picture itself (2026-12-25, toxic round 4: "cutscenes shot by a drunk
// pigeon"). Paste into a running game (play.mjs "eval"), then: __cineSweep({ places: [[lat, lon, name], ...], ids, n }).
// It plays intro, step lines and outro of each mission with the giver in the street (or absent: a call), you coming in
// standing, mid-roll, mid-jump or at a wall, and looks at every shot with a small depth picture of its own: is the speaker's
// face in the frame between the black bars, turned to the lens and not covered. Rows in __sweep.rows, shares in __sweep.sum().
(() => {
  const G = window.__cft, W = G.W, D = G.D, T3 = W.THREE, C = window.CFTCine, $ = q => document.querySelector(q), sleep = ms => new Promise(r => setTimeout(r, ms));
  const SW = window.__sweep = { rows: [], done: false, at: '' }, IW = 192, IH = 108;
  const dt3 = new T3.DepthTexture(IW, IH); dt3.type = T3.UnsignedIntType;
  const rt = new T3.WebGLRenderTarget(IW, IH, { type: T3.HalfFloatType, depthTexture: dt3 }), out = new T3.WebGLRenderTarget(IW, IH, { depthBuffer: false });
  const quad = new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { d: { value: dt3 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 v; uniform sampler2D d; void main(){ float x = texture2D(d, v).r; gl_FragColor = vec4(floor(x * 255.0) / 255.0, fract(x * 255.0), fract(x * 65025.0), 1.0); }' })), qs = new T3.Scene(), qc = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false; qs.add(quad);
  const buf = new Uint8Array(IW * IH * 4);
  function depth() {   // metres from the lens, per pixel of the picture on the screen right now
    const r = W.renderer, cam = W.camera, was = r.getRenderTarget(), up = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    r.setRenderTarget(rt); r.clear(); r.render(W.scene, cam); r.setRenderTarget(out); r.render(qs, qc);
    r.readRenderTargetPixels(out, 0, 0, IW, IH, buf); r.setRenderTarget(was); r.shadowMap.needsUpdate = up;
    const n = cam.near, f = cam.far;
    return (x, y) => { const i = (y * IW + x) * 4, z = buf[i] / 255 + buf[i + 1] / 65025 + buf[i + 2] / 16581375; return z > 0.99999 ? f : n * f / (f - z * (f - n)); };
  }
  const headP = fig => { const u = fig.userData, v = new T3.Vector3(), k = fig.getWorldScale(new T3.Vector3()).y; const b = (u.model && u.model.bones && u.model.bones.Head) || u.head; fig.updateWorldMatrix(true, true); if (b) { b.getWorldPosition(v); v.y += 0.1 * k; } else { const bx = new T3.Box3().setFromObject(fig); bx.getCenter(v); v.y = bx.max.y * 0.7 + bx.min.y * 0.3; } return { v, k, q: fig.getWorldQuaternion(new T3.Quaternion()) }; };
  function look(fig, at) {   // {in, seen, turned, size}
    const cam = W.camera, h = headP(fig), p = h.v.clone().project(cam), R = 0.11 * h.k, d = h.v.distanceTo(cam.position), hh = Math.tan(cam.fov * Math.PI / 360) * d;
    const bar = (() => { const b = $('.cft-cine-bar.bot'); return b ? 2 * b.offsetHeight / innerHeight : 0; })();
    const ry = R / hh, rx = ry / cam.aspect, inn = p.z < 1 && Math.abs(p.x) < 1 - rx && p.y + ry * 1.3 < 1 - bar && p.y - ry * 1.3 > -1 + bar;
    const f = new T3.Vector3(0, 0, -1).applyQuaternion(h.q), c = cam.position.clone().sub(h.v).setY(0).normalize(), turned = f.x * c.x + f.z * c.z;
    let n = 0, ok = 0;
    if (p.z < 1) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { if (x * x + y * y > 17) continue; const px = Math.floor((p.x + rx * x / 4 + 1) / 2 * IW), py = Math.floor((p.y + ry * y / 4 + 1) / 2 * IH); n++; if (px < 0 || py < 0 || px >= IW || py >= IH) continue; const z = at(px, py); if (Math.abs(z - d) < 0.4 * h.k + 0.05) ok++; }
    return { in: inn, seen: n ? ok / n : 0, turned, size: ry };
  }
  function measure(info) {
    const at = depth(), row = Object.assign({}, info), av = W.avatar, body = W.myBody();
    const dark = !!$('.cft-cine.dark'), call = $('[data-ccall]'), sp = info.fig; delete row.fig;
    row.card = dark; if (G.cine.looked && G.cine.looked.length) row.log = G.cine.looked.join(" "); row.call = !!(call && !call.hidden);
    let near = 0; for (let y = 14; y < IH - 14; y += 3) for (let x = 0; x < IW; x += 3) if (at(x, y) < 0.55) near++;
    row.lens = +(near / Math.ceil((IH - 28) / 3) / Math.ceil(IW / 3)).toFixed(2);
    if (sp) { const s = look(sp, at); row.sp = s; row.good = dark || (s.in && s.seen > 0.55 && s.turned > -0.1 && row.lens < 0.3);
      const dx = sp.position.x - av.position.x, dz = sp.position.z - av.position.z, f = new T3.Vector3(0, 0, -1).applyQuaternion(av.getWorldQuaternion(new T3.Quaternion())), l = Math.hypot(dx, dz) || 1, g = new T3.Vector3(0, 0, -1).applyQuaternion(sp.getWorldQuaternion(new T3.Quaternion()));
      row.gap = +l.toFixed(2); row.face = +((f.x * dx + f.z * dz) / l).toFixed(2); row.back = +(-(g.x * dx + g.z * dz) / l).toFixed(2); row.pair = l < 2.2 && row.face > 0.85 && row.back > 0.85 && f.y * f.y < 0.02;
    } else { const s = look(body, at); row.me = s; row.good = dark || (info.kind2 === 'call' && s.in && s.seen > 0.55 && s.turned > 0 && row.lens < 0.3); }
    SW.rows.push(row); return row;
  }
  const states = ['stand', 'roll', 'jump', 'wall', 'stand', 'run'];
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  async function wake() { for (let i = 0; i < 40 && (G.rt.busy || G.ui.isOpen()); i++) await sleep(50); }
  async function scene(o, fig, state) {
    const p = W.player.pos; await wake();
    if (fig) { const a = rnd() * 6.28; W.player.pos.set(fig.position.x + Math.sin(a) * 1.8, p.y, fig.position.z + Math.cos(a) * 1.8); if (!W.clearAt(p.x, p.z, 0.4)) W.stageBefore(fig, 1.8); p.y = W.surfaceAt(p.x, p.z); W.player.face = rnd() * 6.28; await sleep(120); }
    if (state === 'wall') { let b = null; for (let r = 1; r < 40 && !b; r += 0.7) for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (W.roofAt(x, z) != null) { b = { x: x - Math.sin(a) * 0.9, z: z - Math.cos(a) * 0.9, a }; break; } } if (b && W.clearAt(b.x, b.z, 0.3)) W.teleport(b.x, b.z, b.a); await sleep(120); }
    const act = () => { if (state === 'roll') W.dodge(1, 0.2, 1, true); if (state === 'jump') { W.player.vy = 8; W.player.grounded = false; } };
    act(); if (state === 'roll' || state === 'jump') await sleep(140);
    if (o.staged) { G.rt.busy = true; W.stageBefore(fig); }   // you pressed E: the game stages it itself (cft-game faceGiver) and stops the world
    const was = G.actorOf; G.actorOf = (who, r) => (fig && who === o.who ? fig : null);
    const t0 = performance.now(); let started = 0;
    window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { cine: true, cineHold: true }); delete window.CFT_TEST.norender;
    const run = G.cine.play(Object.assign({ actor: o.staged ? fig : null }, o)); let fin = false; run.then(() => { fin = true; });
    let last = '';
    while (!fin && performance.now() - t0 < 40000) {
      await sleep(30);
      const card = $('[data-ccard]'), sub = $('[data-csub]'); if (!card) continue;
      if (!started) started = performance.now() - t0;
      const title = !card.hidden && card.classList.contains('in'), txt = title ? 'card:' + card.className : sub && !sub.hidden ? $('[data-ctext]').textContent : '';
      if (!txt || txt === last) continue; last = txt; await sleep(260);
      const who = title ? o.who : null, line = title ? null : o.raw.find(r => G.text(C.speaker(r, o.who, D, o.kind).text, o.ctx) === txt), sp = line ? C.speaker(line, o.who, D, o.kind).id : who;
      const far = !!fig && !o.staged && !$('[data-ccall]').hidden, f = (sp === o.who || sp === 'everyone') && !far ? fig : null;   // too far off: it became a call
      const row = measure({ id: o.m.id, place: SW.at, kind: o.kind, state, who: sp, fig: f, title, kind2: f ? 'face' : sp === 'narrator' || sp === 'everyone' ? 'story' : 'call', start: Math.round(started) });
      if (SW.stop && SW.stop(row)) { SW.held = row; while (SW.held) await sleep(100); }
      for (let i = 0; i < 2 && !fin; i++) { const w = $('.cft-cine-wrap'); if (w) w.click(); await sleep(40); if ((title ? !card.classList.contains('in') : $('[data-ctext]') && $('[data-ctext]').textContent !== txt)) break; }
    }
    G.actorOf = was; G.rt.busy = false; await run;
  }
  window.__cineSweep = async function (o) {
    SW.done = false; SW.rows.length = 0; G.save.pref = G.save.pref || 'gf'; G.ui.closeAll();
    const ms = o.ids ? o.ids.map(id => D.MISSIONS.find(m => m.id === id)) : D.MISSIONS.slice(0, 10).concat(D.MISSIONS.filter((m, i) => i > 10 && i % 17 === 0)).slice(0, o.n || 99);
    for (const [lat, lon, name] of o.places) {
      SW.at = name; seed = 7; const c = G.xz({ lat, lon }); W.teleport(c.x, c.z); await sleep(o.load || 9000); const w = W.nearestWalk(c.x, c.z, 80) || c; W.teleport(w.x, w.z); await sleep(800);
      let k = 0;
      for (const m of ms) {
        k++; const q = W.randomWalkSpot ? W.randomWalkSpot(w.x, w.z, 4, 50) || w : w, st = W.standSpot(q.x, q.z, k % 4), fig = G.makeCastObj(m.giver); if (!fig) continue;
        fig.position.set(st.x, W.surfaceAt(st.x, st.z), st.z); fig.rotation.y = fig.userData.standYaw = st.yaw; W.scene.add(fig); W.teleport(st.x + 2, st.z); await sleep(300); for (let i = 0; i < 25 && fig.userData.modelId && !fig.userData.model; i++) await sleep(100);
        const place = C.introPlace(m, D), ctx = { place };
        if (m.intro && m.intro.length) await scene({ who: m.giver, raw: m.intro.slice(0, 4), kind: 'intro', m, ctx, vplace: place, staged: true }, fig, 'stand');
        if (m.outro && m.outro.length) await scene({ who: m.giver, raw: m.outro.slice(0, 3), kind: 'outro', m, ctx }, fig, states[k % 6]);
        W.scene.remove(fig);
        for (const s of m.steps) if (s.say && s.say.length && s.do !== 'choice') await scene({ who: s.who || m.giver, raw: s.say.slice(0, 2), kind: 'say', m, ctx }, null, states[(k + 2) % 6]);
        if (m.outro && m.outro.length && k % 2) await scene({ who: m.giver, raw: m.outro.slice(0, 1), kind: 'outro', m, ctx }, null, states[(k + 1) % 6]);
      }
    }
    SW.done = true; return SW.sum();
  };
  SW.sum = function (f) {
    const R = SW.rows.filter(f || (() => true)), pc = (a, b) => (b.length ? Math.round(100 * a.length / b.length) + '% of ' + b.length : '-'), F = R.filter(r => r.kind2 === 'face'), P = [...new Set(R.map(r => r.place))];
    const o = { all_good: pc(R.filter(r => r.good), R), face_good: pc(F.filter(r => r.good), F), in_frame: pc(F.filter(r => r.card || r.sp.in), F), unblocked: pc(F.filter(r => r.card || r.sp.seen > 0.55), F), turned: pc(F.filter(r => r.card || r.sp.turned > -0.1), F), lens_free: pc(R.filter(r => r.card || r.lens < 0.3), R), pair_face_to_face: pc(F.filter(r => r.pair && !r.card), F.filter(r => !r.card)), calls: pc(R.filter(r => r.kind2 === 'call' && r.good), R.filter(r => r.kind2 === 'call')), story: pc(R.filter(r => r.kind2 === 'story' && r.good), R.filter(r => r.kind2 === 'story')), cards: pc(R.filter(r => r.card), R), latest_start_ms: Math.max(...R.map(r => r.start)) };
    if (!f) for (const p of P) o[p] = pc(R.filter(r => r.place === p && r.good), R.filter(r => r.place === p));
    return JSON.stringify(o);
  };
  return 'sweep ready';
})()
