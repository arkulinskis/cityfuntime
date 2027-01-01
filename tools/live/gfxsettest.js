// The graphics button and its panel (2026-12-24), run inside the game page by tools/live/game_test.py (--gfxset, and in the
// full run): the ✨ button opens the panel, every preset applies at once and still draws a picture, the switches, the choice
// is saved, the governor steps down and tells you once, the phone agrees, objects swap models by distance, smashing still
// works on the pooled objects. Results in window.__gfxOut, done flag window.__gfxDone.
window.__gfxOut = []; window.__gfxDone = false;
(async () => {
  const out = window.__gfxOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, R = W.renderer, $ = q => document.querySelector(q);
  const key = code => document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: false, calm: true });
  // the picture: how bright it is on average and how much it varies (a black or blank frame has no variation)
  const picture = () => { G.stepSim(2, true); const c = document.createElement('canvas'); c.width = 64; c.height = 40; const g = c.getContext('2d'); W.render(); g.drawImage(R.domElement, 0, 0, 64, 40); const d = g.getImageData(0, 0, 64, 40).data; let m = 0, v = 0; for (let i = 0; i < d.length; i += 4) m += d[i]; m /= d.length / 4; for (let i = 0; i < d.length; i += 4) v += (d[i] - m) ** 2; return { m, sd: Math.sqrt(v / (d.length / 4)), tris: W.renderInfo().triangles, calls: W.renderInfo().calls }; };
  try {
    U.closeAll(); G.rt.busy = false; s.clock = 12;
    // 2026-12-25: everything is on until somebody chooses otherwise; an old Auto save moves over once
    { const keep = s.settings.gfx, q0 = s.settings.quality, all = p => W.fxList.every(f => p.fx[f.k]);
      delete s.settings.gfx; s.settings.quality = 'auto'; let g = G.gfxOf(); W.setGfx(g); ok(g.preset === 'gorgeous' && g.def && all(W.perf()) && W.perf().shadows, 'a new game starts with every one of the ' + W.fxList.length + ' effects on, and shadows');
      s.settings.gfx = { preset: 'auto', sw: {} }; ok(G.gfxOf().preset === 'gorgeous', 'a save on the old default (Auto) gets everything too');
      s.settings.gfx = { preset: 'smooth', sw: {} }; ok(G.gfxOf().preset === 'smooth' && !G.gfxOf().def, 'a preset somebody picked before stays');
      delete s.settings.gfx; W.setGfx(G.gfxOf()); const px = W.perf().px; W.perfTest(1 / 20, 400); const slow = W.perf();
      ok(slow.px < px && all(slow) && slow.level === 0, 'slow frames with the default: fewer pixels (' + px.toFixed(2) + ' -> ' + slow.px.toFixed(2) + '), every effect still on');
      W.perfTest(1 / 100, 6000); ok(W.perf().px > slow.px, 'and sharp again when there is time: ' + W.perf().px.toFixed(2));
      G.setGfx({ sw: { fx_fire: 'off' } }); g = G.gfxOf(); ok(g.def && !W.perf().fx.fire && W.perf().fx.mirror, 'switching one effect off leaves the others and the care for speed');
      G.setGfx({ preset: 'auto', sw: {} }); ok(G.gfxOf().preset === 'auto', 'Auto chosen in the new panel stays Auto');
      s.settings.gfx = keep; s.settings.quality = q0; if (!keep) delete s.settings.gfx; W.setGfx(G.gfxOf()); }
    const btn = $('[data-gfx]'), r = btn.getBoundingClientRect();
    ok(r.width >= 24 && r.top < innerHeight * 0.3 && r.right <= innerWidth && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === btn, 'the graphics button is at the top of the screen and nothing covers it');
    btn.click(); ok(!!$('.cft-gfx') && document.querySelectorAll('.cft-gfx [data-gp]').length === 5, 'it opens the panel with Auto and four presets');
    await sleep(700); ok(/\d+ fps/.test($('.cft-fps').textContent), 'the panel shows the frame rate: ' + $('.cft-fps').textContent);
    ok(!$('.cft-mapwrap, .cft-fmap-wrap'), 'the button does not open the map underneath');
    const pics = {}, progs = R.info.programs.length;
    for (const p of ['gorgeous', 'pretty', 'smooth', 'potato']) {
      $('.cft-gfx [data-gp="' + p + '"]').click();
      pics[p] = Object.assign(picture(), W.perf());
      ok(W.perf().preset === p && pics[p].sd > 8 && pics[p].m > 8 && s.settings.gfx.preset === p, p + ' applies at once, draws and is saved: ' + Math.round(pics[p].tris / 1000) + 'k triangles, ' + pics[p].calls + ' draws, x' + pics[p].pixelRatio.toFixed(2) + ' pixels');
      ok($('.cft-gfx [data-gp="' + p + '"]').getAttribute('aria-pressed') === 'true', p + ' is marked in the panel');
    }
    ok(pics.potato.tris < pics.gorgeous.tris * 0.7 && pics.potato.pixelRatio < pics.gorgeous.pixelRatio && pics.potato.calls < pics.gorgeous.calls, 'Potato draws much less than Gorgeous');
    ok(pics.gorgeous.fxq === 3 && pics.pretty.fxq === 2 && pics.smooth.fxq === 1 && pics.potato.fxq === 0, 'the light effects follow the preset (fxq 3, 2, 1, 0)');
    info('shader programs before / after all presets: ' + progs + ' / ' + R.info.programs.length);
    ok(pics.potato.shadows && pics.smooth.shadows, 'every preset keeps its shadows, Potato near you only');
    $('.cft-gfx [data-gs="shadows"][data-gv="off"]').click(); ok(!W.perf().shadows, 'only the switch turns them off');
    $('.cft-gfx [data-gs="shadows"][data-gv="on"]').click(); ok(W.perf().shadows && picture().sd > 8, 'the shadow switch overrides the preset');
    $('.cft-gfx [data-gs="crowd"][data-gv="busy"]').click(); ok(W.perf().pedK === 1 && W.perf().shadows && s.settings.gfx.sw.crowd === 'busy', 'people and traffic: Busy, and the shadows stay on');
    $('.cft-gfx [data-gp="gorgeous"]').click(); ok(!Object.keys(s.settings.gfx.sw).length, 'choosing a preset clears the switches');
    // each effect: its switch works alone, still draws, builds no shader, and is saved
    { picture(); const P = W.post, U4 = W.gfx.U, prog0 = R.info.programs.length, seen = {
        mirror: () => P.on.mirror, decals: () => P.on.decals, ao: () => P.on.ao, rays: () => P.on.rays, grade: () => P.on.grade, bloom: () => P.bloomOn, wear: () => U4.uFx.value > 0, rooms: () => U4.uRoom.value > 0,
        through: () => W.gfx.fx4[0] > 0, rim: () => W.gfx.sunC[3] > 0, mist: () => W.gfx.haze4[0] > 0, relief: () => W.groundU.gDisp.value > 0, caustics: () => W.groundU.gCau.value > 0, sealight: () => W.groundU.gBio.value > 0, fire: () => W.fxOn('fire'),
        ivy: () => U4.uIvy.value > 0, shade: () => W.fxOn('shade'), skyshow: () => W.fxOn('skyshow'), drift: () => W.fxOn('drift'), gust: () => W.fxOn('gust'), blur: () => P.on.blur, focus: () => P.on.focus,
        near: () => W.gfx.haze4[2] > 0, bounce: () => W.gfx.haze4[3] > 0, glass: () => U4.uGlass.value > 0, crisp: () => P.on.crisp, lag: () => W.fxOn('lag') };
      ok(W.fxList.every(f => seen[f.k]) && Object.keys(seen).length === W.fxList.length, 'the test knows every effect');
      const bad = [];
      for (const f of W.fxList) { const sel = '.cft-gfx [data-ge="' + f.k + '"]'; const a = !!seen[f.k]() && $(sel).getAttribute('aria-checked') === 'true';
        $(sel).click(); const q = picture(), b = !seen[f.k]() && $(sel).getAttribute('aria-checked') === 'false' && s.settings.gfx.sw['fx_' + f.k] === 'off' && q.sd > 8;
        $(sel).click(); picture(); if (!a || !b || !seen[f.k]()) bad.push(f.k + ':' + a + b + !!seen[f.k]()); }
      ok(!bad.length, 'every effect goes off and on by its own switch' + (bad.length ? ': ' + bad : ''));
      ok(R.info.programs.length - prog0 <= 1, 'the switches build no shaders: ' + prog0 + ' -> ' + R.info.programs.length);
      $('.cft-gfx [data-ga="off"]').click(); ok(W.fxList.every(f => !W.perf().fx[f.k]) && picture().sd > 8, 'All off'); $('.cft-gfx [data-ga="on"]').click(); ok(W.fxList.every(f => W.perf().fx[f.k]) && picture().sd > 8, 'All on'); }
    { // edge smoothing: four levels, each draws, is saved and says what it does
      const P = W.post, want = { off: [0, 1], light: [1, 1], strong: [1, 1], ultra: [1, 1.5] }, bad = [], says = new Set();
      for (const v of ['off', 'light', 'strong', 'ultra']) { $('.cft-gfx [data-gs="aa"][data-gv="' + v + '"]').click(); const q = picture(), a = P.aa; says.add($('.cft-gaa').textContent);
        if (q.sd < 8 || !!a.fx !== !!want[v][0] || (v === 'ultra' ? !(P.ss > 1 && P.ss <= 1.5) : P.ss !== 1) || s.settings.gfx.sw.aa !== v) bad.push(v + ' ' + JSON.stringify(a) + ' x' + P.ss + ' sd ' + Math.round(q.sd)); }
      ok(!bad.length && says.size === 4, 'Edge smoothing: Off, Light, Strong and Ultra each draw, are saved and say what they do' + (bad.length ? ': ' + bad : ''));
      $('.cft-gfx [data-gp="gorgeous"]').click(); picture(); ok(P.aa.fx && P.ss === 1, 'and it is on without choosing it'); }
    { // fire, marks, stickers
      const n0 = W.decals().marks, f = G.camp.spawnFire(W.player.pos.x + 6, W.player.pos.z + 6, 1.2); G.stepSim(40, true);
      const fl = f && f.obj.children.find(m => m.userData.flame), cone = f && f.obj.children.find(m => m.userData.s);
      ok(f && fl.visible && !cone.visible && W.decals().marks > n0, 'a fire burns with the living flame and scorches the ground');
      G.setGfx({ sw: { fx_fire: 'off' } }); G.stepSim(3); ok(!fl.visible && cone.visible, 'with the switch off the old flames are back'); G.setGfx({ sw: {} }); f.t = f.life + 1; G.stepSim(2);
      for (let i = 0; i < 70; i++) W.decal({ x: i, y: 0, z: 0, kind: 1, color: 0xff0000 }); ok(W.decals().marks === 48, 'at most 48 marks'); }
    $('.cft-gfx [data-gx]').click(); ok(!$('.cft-gfx'), 'the panel closes');
    key('KeyO'); ok(!!$('.cft-gfx'), 'O opens it too'); U.closeAll();
    // the phone's Settings page shows the same choice
    U.phone('settings'); await sleep(200);
    const on = $('.cft-chipb.on[data-act="quality"]'); ok(on && on.dataset.id === 'gorgeous', 'the phone settings agree: ' + (on && on.textContent));
    const ph = $('[data-act="quality"][data-id="smooth"]'); if (ph) ph.click(); ok(W.perf().preset === 'smooth' && s.settings.gfx.preset === 'smooth', 'choosing in the phone applies at once'); U.closeAll();
    // saves from before the panel
    const keep = s.settings.gfx, q0 = s.settings.quality; delete s.settings.gfx;
    ok([['high', 'gorgeous'], ['medium', 'pretty'], ['low', 'potato'], ['auto', 'gorgeous']].every(([a, b]) => { s.settings.quality = a; return G.gfxOf().preset === b; }), 'older saves keep their choice'); s.settings.quality = q0; s.settings.gfx = keep;
    // auto: starts at the top, steps down on slow frames, tells you once
    G.setGfx({ preset: 'auto', sw: {} }); const top = W.perf().level; ok(top === (W.perf().igpu ? 3 : 0), 'Auto starts at the top on this card (level ' + top + ', ' + W.perf().gpu.slice(0, 60) + ')');
    ok(W.isIntegrated('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)') && W.isIntegrated('ANGLE (Intel, Intel(R) UHD Graphics 620)') && W.isIntegrated('ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)') && W.isIntegrated('ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics)') && !W.isIntegrated('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU)') && !W.isIntegrated('ANGLE (AMD, AMD Radeon RX 6600 XT)') && !W.isIntegrated('ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics)') && !W.isIntegrated('ANGLE (Apple, ANGLE Metal Renderer: Apple M2)'), 'integrated graphics chips are recognised, graphics cards are not');
    let told = 0; const old = W.onSlow; W.onSlow = (l, n) => { told++; old(l, n); }; G.rt.gfxTold = false; if (s.said) for (const k of Object.keys(s.said)) if (/Running slowly/i.test(k)) delete s.said[k]; W.perfTest(1 / 20, 200);
    ok(W.perf().level > top && told >= 1, 'slow frames bring the level down: ' + W.perf().level + ' after 10 slow seconds');
    for (let i = 0; i < 60 && !/Switch a few effects off/.test($('[data-toast]').textContent); i++) { U.clearBanners(); await sleep(100); }   // a tip waits for a quiet moment
    ok(/Switch a few effects off/.test($('[data-toast]').textContent) && btn.classList.contains('pulse'), 'and it says so, pointing at the button: "' + $('[data-toast]').textContent.slice(0, 90) + '" · ' + [...document.querySelectorAll('.cft-banner, [data-banner]')].map(e => e.className + ':' + e.textContent.slice(0, 60)).join(' | '));
    const low = W.perf().level; W.perfTest(1 / 100, 2500); ok(W.perf().level < low, 'fast frames bring it back up: ' + W.perf().level); W.onSlow = old;
    G.setGfx({ preset: 'smooth', sw: {} }); W.perfTest(1 / 15, 200); ok(W.perf().level === 3, 'a preset you chose is never changed for you');
    // windows at night hold still (toxic round 3: "haunted disco windows"): the same picture with the windows' clock 0.2 s apart,
    // three times back and forth so only what that clock changes counts; the largest change of any 16 px patch, out of 255
    G.setGfx({ preset: 'gorgeous', sw: {} });
    if (W.gfx) {
      const U = W.gfx.U, c0 = s.clock, yaw0 = W.cam.yaw, B = 8, w = 640, h = 360, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d', { willReadFrequently: true }), get = Object.getOwnPropertyDescriptor(U.uTime, 'value'); let t = 200, worst = 0, calm = 0;
      s.clock = 23; G.stepSim(4, true); Object.defineProperty(U.uTime, 'value', { configurable: true, enumerable: true, get: () => t, set() {} });
      const snap = q => { t = q; W.render(); g.drawImage(R.domElement, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, o = new Float32Array(w * h / B / B * 3); for (let i = 0; i < w * h; i++) { const b = (((i / w | 0) / B | 0) * (w / B) + ((i % w) / B | 0)) * 3; for (let k = 0; k < 3; k++) o[b + k] += d[i * 4 + k] / B / B; } return o; };
      try {
        for (const turn of [0, 1.57, 3.14, 4.71]) { W.cam.yaw = yaw0 + turn; snap(200); snap(200);
          for (let k = 0; k < 8; k++) { const a = snap(200 + k * 0.6), b = snap(200.2 + k * 0.6), a2 = snap(200 + k * 0.6), b2 = snap(200.2 + k * 0.6);
            for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.min(Math.abs(a[i] - b[i]), Math.abs(b[i] - a2[i]), Math.abs(a2[i] - b2[i]))); } }
        calm = U.uCalm.value;
      } finally { Object.defineProperty(U.uTime, 'value', get); s.clock = c0; W.cam.yaw = yaw0; }
      ok(worst < 20, 'windows at night hold still: at most ' + worst.toFixed(1) + ' of 255 in 0.2 s (it was 141)');
      ok(calm === (matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0), 'and not even a TV glows softer and brighter with reduced motion');
    }
    // objects: each picks its own model by distance
    G.setGfx({ preset: 'gorgeous', sw: {} }); picture();
    const P = W.pools(); info('pools ' + P.pools + ' of ' + P.all + ', ' + P.inst + ' objects in the picture');
    ok(P.pools > 8 && P.inst > 50, 'trees, lamps, cars and furniture are drawn from shared pools');
    const e = W.nearestSmash(W.player.pos.x, W.player.pos.z, 120);
    if (e) { W.teleport(e.x + 3, e.z + 3, 0); W.cam.yaw = Math.atan2(3, 3); picture(); const at = () => { let n = 0; for (const p of W.pools().list.values()) { const A = p.im.instanceMatrix.array, m = p.im.matrix.elements; for (let i = 0; i < p.im.count; i++) if (p.im.visible && Math.hypot(A[i * 16 + 12] + m[12] - e.x, A[i * 16 + 14] + m[14] - e.z) < 0.05) n++; } return n; };
      const a = at(); W.hitProp(e, 99, { x: 1, z: 0 }); picture(); const b = at(); ok(a > 0 && b < a, 'smashing a ' + e.k + ' takes it out of the picture (' + a + ' -> ' + b + ')'); }
    else info('nothing to smash near');
    G.setGfx({ preset: 'auto', sw: {} });
    { // every car you can bump into is drawn (2026-12-29, "invisible cars"): parked ones in view, and traffic
      const pp = W.player.pos, x0 = pp.x, z0 = pp.z, y0 = W.player.heading, T = window.THREE, f = new T.Vector3(), miss = []; let parked = 0, moving = 0, spots = 0;
      const near = (x, z) => { for (const p of W.pools().list.values()) { const im = p.im, A = im.instanceMatrix.array, e = im.matrix.elements, b = im.geometry.boundingSphere; if (!im.visible || !b || b.radius < 1.4 || b.radius > 3.6) continue; for (let i = 0; i < p.n; i++) if (Math.abs(A[i * 16 + 12] + e[12] - x) < 0.15 && Math.abs(A[i * 16 + 14] + e[14] - z) < 0.15 && A[i * 16 + 5] > 0.3) return true; } return false; };
      const roads = []; for (const s1 of W.subsNear(x0, z0, 420)) for (const list of Object.entries(s1.props || {})) if (/^(car\d|van)$/.test(list[0])) for (let i = 0; i < list[1].length; i += 4) { const x = list[1][i], z = list[1][i + 1], out = Math.max(s1.x0 - x, x - s1.x1, s1.z0 - z, z - s1.z1); if (Math.hypot(x - x0, z - z0) < 420) roads.push([out, x, z]); }
      roads.sort((a, b) => b[0] - a[0]); const go = []; for (const q of roads) if (go.length < 14 && go.every(o => Math.hypot(o[1] - q[1], o[2] - q[2]) > 25)) go.push(q);   // first the cars furthest out of their own sub-tile
      for (const q of go) { W.teleport(q[1] + 6, q[2] + 6, Math.PI / 4); G.stepSim(16, true); W.render(); G.stepSim(14, true); W.render(); spots++; const cam = W.camera; f.set(0, 0, -1).transformDirection(cam.matrixWorld);
        const seen = new Set(); for (let dx = -30; dx <= 30; dx++) for (let dz = -30; dz <= 30; dz++) { const c = W.carAt(pp.x + dx, pp.z + dz, 0.2); if (c) seen.add(c); }
        for (const c of seen) { const dx = c.x - cam.position.x, dz = c.z - cam.position.z, d = Math.hypot(dx, dz); if ((dx * f.x + dz * f.z) / d < 0.85) continue; parked++; if (!c.loose && !near(c.x, c.z)) miss.push('parked ' + d.toFixed(0) + ' m'); }
        for (const c of W.traffic()) { moving++; let n = 0; if (c.obj.parent) c.obj.traverseVisible(o => { if (o.isMesh && o.geometry.attributes.position) n += o.geometry.attributes.position.count; }); if (n < 300) miss.push('traffic ' + c.kind); } }
      ok(parked > 10 && !miss.length, 'every solid car is drawn: ' + parked + ' parked and ' + moving + ' driving at ' + spots + ' places, furthest ' + (go[0] ? go[0][0].toFixed(0) : 0) + ' m out of its sub-tile' + (miss.length ? '; NOT drawn: ' + miss.length + ' (' + miss.slice(0, 4).join(', ') + ')' : ''));
      W.teleport(x0, z0, y0); G.stepSim(16, true); W.render(); }
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack || e)); }
  window.__gfxDone = true;
})();
