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
    ok(!pics.potato.shadows && pics.smooth.shadows, 'Potato has no shadows, Smooth keeps them');
    $('.cft-gfx [data-gs="shadows"][data-gv="on"]').click(); ok(W.perf().shadows && picture().sd > 8, 'the shadow switch overrides the preset');
    $('.cft-gfx [data-gs="crowd"][data-gv="busy"]').click(); ok(W.perf().pedK === 1 && W.perf().shadows && s.settings.gfx.sw.crowd === 'busy', 'people and traffic: Busy, and the shadows stay on');
    $('.cft-gfx [data-gp="gorgeous"]').click(); ok(!Object.keys(s.settings.gfx.sw).length, 'choosing a preset clears the switches');
    $('.cft-gfx [data-gx]').click(); ok(!$('.cft-gfx'), 'the panel closes');
    key('KeyO'); ok(!!$('.cft-gfx'), 'O opens it too'); U.closeAll();
    // the phone's Settings page shows the same choice
    U.phone('settings'); await sleep(200);
    const on = $('.cft-chipb.on[data-act="quality"]'); ok(on && on.dataset.id === 'gorgeous', 'the phone settings agree: ' + (on && on.textContent));
    const ph = $('[data-act="quality"][data-id="smooth"]'); if (ph) ph.click(); ok(W.perf().preset === 'smooth' && s.settings.gfx.preset === 'smooth', 'choosing in the phone applies at once'); U.closeAll();
    // saves from before the panel
    const keep = s.settings.gfx, q0 = s.settings.quality; delete s.settings.gfx;
    ok([['high', 'gorgeous'], ['medium', 'pretty'], ['low', 'potato'], ['auto', 'auto']].every(([a, b]) => { s.settings.quality = a; return G.gfxOf().preset === b; }), 'older saves keep their choice'); s.settings.quality = q0; s.settings.gfx = keep;
    // auto: starts at the top, steps down on slow frames, tells you once
    G.setGfx({ preset: 'auto', sw: {} }); const top = W.perf().level; ok(top === (W.perf().igpu ? 3 : 0), 'Auto starts at the top on this card (level ' + top + ', ' + W.perf().gpu.slice(0, 60) + ')');
    ok(W.isIntegrated('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)') && W.isIntegrated('ANGLE (Intel, Intel(R) UHD Graphics 620)') && W.isIntegrated('ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)') && W.isIntegrated('ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics)') && !W.isIntegrated('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU)') && !W.isIntegrated('ANGLE (AMD, AMD Radeon RX 6600 XT)') && !W.isIntegrated('ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics)') && !W.isIntegrated('ANGLE (Apple, ANGLE Metal Renderer: Apple M2)'), 'integrated graphics chips are recognised, graphics cards are not');
    let told = 0; const old = W.onSlow; W.onSlow = (l, n) => { told++; old(l, n); }; W.perfTest(1 / 20, 200);
    ok(W.perf().level > top && told >= 1, 'slow frames bring the level down: ' + W.perf().level + ' after 10 slow seconds');
    ok(/lighter/.test($('[data-toast]').textContent) && btn.classList.contains('pulse'), 'and it says so, pointing at the button');
    const low = W.perf().level; W.perfTest(1 / 100, 2500); ok(W.perf().level < low, 'fast frames bring it back up: ' + W.perf().level); W.onSlow = old;
    G.setGfx({ preset: 'smooth', sw: {} }); W.perfTest(1 / 15, 200); ok(W.perf().level === 3, 'a preset you chose is never changed for you');
    // objects: each picks its own model by distance
    G.setGfx({ preset: 'gorgeous', sw: {} }); picture();
    const P = W.pools(); info('pools ' + P.pools + ' of ' + P.all + ', ' + P.inst + ' objects in the picture');
    ok(P.pools > 8 && P.inst > 50, 'trees, lamps, cars and furniture are drawn from shared pools');
    const e = W.nearestSmash(W.player.pos.x, W.player.pos.z, 120);
    if (e) { W.teleport(e.x + 3, e.z + 3, 0); W.cam.yaw = Math.atan2(3, 3); picture(); const at = () => { let n = 0; for (const p of W.pools().list.values()) { const A = p.im.instanceMatrix.array, m = p.im.matrix.elements; for (let i = 0; i < p.im.count; i++) if (p.im.visible && Math.hypot(A[i * 16 + 12] + m[12] - e.x, A[i * 16 + 14] + m[14] - e.z) < 0.05) n++; } return n; };
      const a = at(); W.hitProp(e, 99, { x: 1, z: 0 }); picture(); const b = at(); ok(a > 0 && b < a, 'smashing a ' + e.k + ' takes it out of the picture (' + a + ' -> ' + b + ')'); }
    else info('nothing to smash near');
    G.setGfx({ preset: 'auto', sw: {} });
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack || e)); }
  window.__gfxDone = true;
})();
