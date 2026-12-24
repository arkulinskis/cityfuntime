// Filmstrips of your attacks (2026-12-24): window.JOB = {cols, cw, ch, rows: [{w, press: [frames], skip, every, view: 'side'
// | 'front' | null (the play camera), foe, pre, act, model}]} drawn on one canvas over the page (window.__cv).
(async () => {
  const JOB = window.JOB, G = window.__cft, W = G.W, F = G.fun, s = G.save, p = W.player.pos, THREE = W.THREE;
  window.CFT_TEST = window.CFT_TEST || {}; CFT_TEST.calm = true; CFT_TEST.moves = true; CFT_TEST.norender = true; W.pop = () => {}; W.burst = JOB.burst ? W.burst : () => {};
  s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 13; G.ui.closeAll && G.ui.closeAll(); G.rt.busy = false; W.controls.enabled = true;
  for (const k of Object.keys(CFT_DATA.ITEMS)) if (/^w_/.test(k)) s.owned[k] = 1;
  const q = W.randomWalkSpot(0, 0, 20, 200, (x, z, sg) => sg.car && sg.w >= 10) || W.nearestWalk(0, 0, 200);
  W.teleport(q.x, q.z, 0); G.stepSim(20);
  const cols = JOB.cols || 12, cw = JOB.cw || 200, chh = JOB.ch || 230;
  const cv = document.createElement('canvas'); cv.width = cols * cw; cv.height = JOB.rows.length * chh; const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.font = '14px sans-serif';
  const src = W.renderer.domElement; const log = [];
  for (let r = 0; r < JOB.rows.length; r++) {
    const R = JOB.rows[r];
    if (R.model !== undefined) { s.look = Object.assign({}, s.look); if (R.model) s.look.model = R.model; else delete s.look.model; W.setLook(G.playerLook()); for (let i = 0; i < 100 && R.model && !W.avatar.children.some(c => W.hasModel(c)); i++) await new Promise(f => setTimeout(f, 200)); }
    s.equip.weapon = R.w || null; if (G.rpg && s.rpg) s.rpg.eq.weapon = null; G.rt.hitstop = 0;
    for (const m of F.monsters.slice()) F.removeMonster(m); W.strike.clear(); G.stepSim(25);
    W.teleport(q.x, q.z, 0); W.player.face = 0; W.cam.yaw = 0; W.player.vel.x = W.player.vel.z = 0; G.stepSim(5); W.player.face = 0;
    if (R.foe) { const m = F.spawnMonster(R.foe, p.x, p.z - (R.fd || 1.7)); m.hp = m.mhp = 999; m.stun = 99; m.aggro = 0; if (m.plate) m.plate.visible = false; }
    if (R.pre) (new Function('G', 'W', R.pre))(G, W);
    const press = R.press || [0], n = cols * (R.every || 1), dt = 1 / 60; let f = 0;
    for (let c = 0; c < cols * (R.lines || 1); c++) {
      for (let e = 0; e < (R.every || 2) + (c ? 0 : R.skip || 0); e++, f++) { if (press.includes(f)) { W.player.face = 0; const ok = R.act ? (new Function('G', 'W', R.act))(G, W) : G.attack(); log.push(R.w + '@' + f + ':' + (W.swingInfo() ? W.swingInfo().name : '-') + ':' + ok); } G.rt.hitstop = 0; G.stepSim(1, false, dt); }
      W.cam.yaw = R.view === 'side' ? -Math.PI / 2 : R.view === 'front' ? Math.PI * 0.85 : R.view === 'q' ? -0.8 : 0; W.cam.pitch = R.pitch || 0.16; W.cam.dist = W.cam.cur = R.dist || (R.view ? 4 : 5.6);
      if (G.rt.arrow) G.rt.arrow.visible = false; W.render(); const h = src.height, z = R.zoom || 1.6, sh = h / z, sw = sh * cw / chh;
      const at = new THREE.Vector3(p.x, p.y + 1.05, p.z - (R.view ? 0.5 : 0)).project(W.camera), sx = (at.x * 0.5 + 0.5) * src.width, sy = (0.5 - at.y * 0.5) * h;
      g.drawImage(src, Math.max(0, Math.min(src.width - sw, sx - sw / 2)), Math.max(0, Math.min(h - sh, sy - sh / 2)), sw, sh, c * cw, r * chh, cw - 2, chh - 2);
      W.cam.yaw = 0;   // the figure turns with the camera while it aims or runs
      const si = W.swingInfo(); g.fillText(f + ' ' + (si ? si.name + ' ' + si.t.toFixed(2) : ''), c * cw + 5, r * chh + 16);
    }
  }
  document.body.appendChild(cv); cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#222'; if (window.__cv) window.__cv.remove(); window.__cv = cv;
  if (JOB.port) await fetch('http://127.0.0.1:' + JOB.port, { method: 'POST', mode: 'no-cors', body: cv.toDataURL('image/jpeg', 0.92) }); return 'LOG' + JSON.stringify(log);
})()
