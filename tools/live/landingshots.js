// The landing page's pictures, clips and cut-out figures, taken from the running game (landing_shots.py starts this).
// Every picture on #landing comes from here: after a change to how the game looks, run landing_shots.py again.
// window.LS: the camera crew. Time only passes when a job steps it (performance.now is replaced), so clips are smooth.
(() => {
  const G = window.__cft, W = G.W, F = G.fun, s = G.save, p = W.player.pos, THREE = W.THREE, D = window.CFT_DATA;
  const src = W.renderer.domElement, gl = W.renderer.getContext();
  window.CFT_TEST = { calm: true, moves: true, norender: true };
  let vt = performance.now(); performance.now = () => vt;
  G.rt.slowmo = 1e9; G.rt.slowK = 1e-9;   // the game's own loop stands still
  s.m['c1-couch'] = { s: 'done', done: 1 }; s.settings.colour = false; s.settings.wet = 'dry'; W.colorOff(true); W.skySat = 1; W.wetMode = 'dry';
  s.camp.intro = 'done'; G.ui.closeAll(); G.rt.busy = false; W.controls.enabled = true;
  // crisp pictures (2026-12-30, the user: "make sure it does not look hazy"): every pixel of the window, no mist, no soft background,
  // no motion blur, no dark corners. Take them in a big window (WINDOW=2560,1607) and let landing_pack.py make them smaller.
  W.setGfx({ preset: 'gorgeous', sw: { res: 'max', fx_mist: 'off', fx_blur: 'off', fx_focus: 'off', fx_rays: 'off' } });
  const crisp = () => { const P = W.post && W.post.params; if (LS.dark) { if (P) P.vig = 0; if (W.scene.fog) { W.scene.fog.near = 500; W.scene.fog.far = 3000; } return; }   // evening and night keep the game's own glow
    if (P) { P.vig = 0; P.con = Math.max(P.con, 1.08); P.bloom = Math.min(P.bloom, 0.3); if (LS.expose && P.exposure !== LS.exposed) LS.exposed = P.exposure *= LS.expose; } if (W.scene.fog) { W.scene.fog.near = 700; W.scene.fog.far = 3000; } };
  for (const k of Object.keys(D.ITEMS)) if (/^w_/.test(k)) s.owned[k] = 1;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const LS = window.LS = {
    G, W, F, s, p, THREE, D, wait,
    // n steps of 1/60 s; the last one drawn
    step(n, draw) { for (let i = 0; i < n; i++) { vt += 1000 / 60; W.input.hold = LS.holdJump || false; G.rt.hitstop = 0; G.stepSim(1, false, 1 / 60); } if (draw) LS.draw(); },
    draw() { if (LS.nobody) W.avatar.visible = W.cape.group.visible = false; if (G.rt.arrow) G.rt.arrow.visible = false; if (G.rt.beam) G.rt.beam.visible = false; crisp(); W.render(); },
    // cut-scenes run on the browser's frames: own() takes those over, then frame(ms) is the only thing that moves time
    own() { const q = []; window.requestAnimationFrame = f => q.push(f); LS.frame = ms => { vt += ms; for (const f of q.splice(0)) try { f(vt); } catch (e) { console.error(e); } }; },
    // the light beams over missions, homes and loot are signs for a player, not part of a picture
    noBeams() { W.scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.position || !o.material || !o.material.transparent) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (b.max.y - b.min.y > 20 && b.max.x - b.min.x < 8) o.layers.disableAll(); }); },
    hour(h) { s.clock = h; W.setClock(h); },
    async settle(ms) { const end = Date.now() + ms; while (Date.now() < end) { W.pumpAt && W.pumpAt(p.x, p.z, 30); LS.step(1); LS.draw(); await wait(30); } },
    clear() { for (const m of F.monsters.slice()) F.removeMonster(m); },
    look(x, z, dist, pitch, y) { const yaw = Math.atan2(-(x - p.x), -(z - p.z)); W.cam.yaw = yaw; W.cam.pitch = pitch == null ? 0.12 : pitch; if (dist) W.cam.dist = W.cam.cur = dist; return yaw; },
    eye(x, y, z, lx, ly, lz, fov) { W.cine = { pos: { x, y, z }, look: { x: lx, y: ly, z: lz }, fov: fov || 50 }; },
    save(cv, name, q) { return new Promise(r => cv.toBlob(async b => { for (let k = 0; ; k++) { try { await fetch('/_/save?name=' + encodeURIComponent(name), { method: 'POST', body: b }); break; } catch (e) { if (k > 3) throw e; await wait(300); } } r(name); }, /png$/.test(name) ? 'image/png' : 'image/jpeg', q || 0.95)); },
    grab(w, h) { LS.draw(); const c = document.createElement('canvas'); c.width = w || src.width; c.height = h || src.height; const k = Math.max(c.width / src.width, c.height / src.height), sw = c.width / k, sh = c.height / k; c.getContext('2d').drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, c.width, c.height); return c; },
    async shot(name, w, h) { return LS.save(LS.grab(w, h), name + '.jpg'); },
    // a clip at 30 frames a second: each(i) sets things up, then two steps pass
    async film(name, n, each, w, h) { for (let i = 0; i < n; i++) { if (each) each(i); LS.step(2); LS.noBeams(); await LS.save(LS.grab(w, h), name + '/' + String(i).padStart(4, '0') + '.jpg', 0.96); } },
    // a cut-out: only these objects, see-through behind. The camera stands off to the figure's side, a little in front.
    cut(objs, o) {
      o = o || {}; const S = o.size || 448, V = o.tall || 2.7, at = o.at || p, yaw = (o.yaw || 0), a = o.angle == null ? 0.42 : o.angle, R = W.renderer;
      LS.rt = LS.rt && LS.rt.width === S * 2 ? LS.rt : new THREE.WebGLRenderTarget(S * 2, S * 2, { samples: 4 });
      const c = LS.cam = LS.cam || new THREE.PerspectiveCamera(14, 1, 0.5, 60), d = V / 2 / Math.tan(7 * Math.PI / 180); c.layers.set(9);
      const y = at.y + V * (0.5 - (o.foot || 0.1)), up = o.up == null ? 0.16 : o.up; c.position.set(at.x + Math.cos(yaw + a) * d, y + d * up, at.z - Math.sin(yaw + a) * d); c.lookAt(at.x, y, at.z); c.updateMatrixWorld(true);
      if (!LS.lit) { LS.lit = 1; W.scene.traverse(q => { if (q.isLight) q.layers.enable(9); }); }
      const on = []; for (const b of objs) b && b.traverse(q => { if (q.isMesh && !(o.skip && o.skip(q))) { q.layers.enable(9); on.push([q, q.frustumCulled]); q.frustumCulled = false; } });
      W.render();   // bones, hair and cape where they belong
      const bg = W.scene.background, fog = W.scene.fog; W.scene.background = null; W.scene.fog = null; const cc = new THREE.Color(); R.getClearColor(cc); const ca = R.getClearAlpha();
      R.setClearColor(0, 0); R.setRenderTarget(LS.rt); R.clear(); R.render(W.scene, c);
      const px = new Uint8Array(S * S * 16); R.readRenderTargetPixels(LS.rt, 0, 0, S * 2, S * 2, px); R.setRenderTarget(null); R.setClearColor(cc, ca); W.scene.background = bg; W.scene.fog = fog;
      for (const [q, f] of on) { q.layers.disable(9); q.frustumCulled = f; }
      const big = document.createElement('canvas'); big.width = big.height = S * 2; const g = big.getContext('2d'), im = g.createImageData(S * 2, S * 2), n = S * 2;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const A = ((n - 1 - j) * n + i) * 4, B = (j * n + i) * 4, al = px[A + 3], q = o.solid ? 1 : al ? 255 / al : 0; im.data[B] = px[A] * q; im.data[B + 1] = px[A + 1] * q; im.data[B + 2] = px[A + 2] * q; im.data[B + 3] = o.solid ? (al > 70 ? 255 : 0) : al; }
      g.putImageData(im, 0, 0); const cv = document.createElement('canvas'); cv.width = cv.height = S; const h = cv.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(big, 0, 0, S, S); return cv;
    },
    me() { return [W.avatar, W.cape && (W.cape.obj || W.cape.group || W.cape.mesh)]; },
  };
  return 'ready';
})()
