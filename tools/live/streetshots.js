// Pictures of the street-life files (docs/dev/street-life.md): game_test.py --streetshots [--only=outfits,back,poses,scenes,moments,bodies] OUTDIR
// Each picture is one call of window.__street(what, n): outfits / back / kids (a row of eight), poses, bodies, scenes (one each), moments (one each).
(() => {
  const G = window.__cft, W = G.W, s = G.save, p = W.player.pos, wait = ms => new Promise(r => setTimeout(r, ms));
  let line = [], timer = 0, spot = null;
  const clean = () => { clearInterval(timer); line.forEach(o => W.scene.remove(o.g)); line = []; W.cine = null; };
  const street = () => { if (!spot) { const q = W.randomWalkSpot(0, 0, 10, 260, (x, z, sg) => sg.car && sg.w >= 10 && !sg.br) || W.nearestWalk(0, 0, 200); spot = { x: q.x, z: q.z, yaw: q.yaw }; } W.teleport(spot.x, spot.z, spot.yaw); };
  // people next to each other across the road, the camera in front of them (behind = from the back)
  async function row(l, behind, gap) {
    street(); s.clock = 12; await wait(200);
    const yaw = spot.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx, n = l.length; gap = gap || 0.95;
    line = l.map((o, i) => { const g = o.g || W.person(o.look), c = i - (n - 1) / 2, x = p.x + fx * 9 + rx * c * gap, z = p.z + fz * 9 + rz * c * gap; g.position.set(x, W.standAt(x, z), z); g.rotation.y = behind ? yaw : yaw + Math.PI + (o.turn || 0); W.scene.add(g); return { g, pose: o.pose || null }; });
    timer = setInterval(() => line.forEach(o => W.animate(o.g, 0, 0.03, o.pose)), 30);
    const y = W.standAt(p.x + fx * 9, p.z + fz * 9), d = 0.62 * n * gap + 0.6; W.cine = { pos: { x: p.x + fx * (9 - d), y: y + 1.35, z: p.z + fz * (9 - d) }, look: { x: p.x + fx * 9, y: y + 0.98, z: p.z + fz * 9 }, fov: 42, face: yaw };
  }
  const bodies = kid => Object.keys(W.crowdModels()).filter(k => !!W.crowdModels()[k].kid === !!kid);
  const dressed = (id, i) => { const O = W.outfits()[id], M = W.crowdModels(), l = bodies(O.who === 'kid').filter(k => (O.who !== 'elder' || M[k].age >= 60) && (O.g == null || M[k].g === O.g)); const look = Object.assign(W.randomLook(900 + i * 7), { model: l[(i * 5 + 2) % l.length], h: 1, wild: null, dye: null, hat: null, beanie: null, silly: null }); W.crowdFor(look, O.who === 'kid' ? 'kid' : 'walk'); look.model = l[(i * 5 + 2) % l.length]; W.outfitFor(look, 'walk', id); return { look }; };
  window.__street = async (what, n) => {
    clean(); G.ui.closeAll(); window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { calm: true, noWhimsy: true });
    if (what === 'outfits' || what === 'back') { const l = Object.keys(W.outfits()).slice(n * 7, n * 7 + 7); await row(l.map((id, i) => dressed(id, n * 7 + i)), what === 'back'); return l; }
    if (what === 'bodies') { const l = bodies().slice(n * 7, n * 7 + 7); await row(l.map(model => ({ look: { model, h: 1 } }))); return l; }
    if (what === 'poses') { const l = Object.keys(W.poses).slice(n * 8, n * 8 + 8), b = bodies(); await row(l.map((pose, i) => ({ pose, look: { model: b[(i * 5 + n) % b.length], h: 1 }, turn: i % 2 ? 0.7 : 0 })), false, 1.15); return l; }
    if (what === 'scenes') {
      const id = W.crowd.ids[n], def = W.crowd.acts.scenes[id]; if (!def) return null; s.clock = def.night ? 22 : 12; let sc = null;
      for (let t = 0; t < 8 && !sc; t++) { const q = t ? W.findArea(['park', 'grass'], 3000) || W.randomWalkSpot(0, 0, 50, 400) : p; W.teleport(q.x + t, q.z + t, 0); await wait(120); sc = W.crowd.show(id); }
      if (!sc) return id + ': no room'; const back = def.r + 3, a = sc.yaw + 0.35, fx = -Math.sin(a), fz = -Math.cos(a); W.teleport(sc.x + fx * (back + 3), sc.z + fz * (back + 3), 0); const y = W.standAt(sc.x, sc.z);
      W.cine = { pos: { x: sc.x + fx * back, y: y + 1.9, z: sc.z + fz * back }, look: { x: sc.x, y: y + 0.85, z: sc.z }, fov: 46, face: 0 }; return id;
    }
    const Q = G.surprise, id = Q.ids[n]; s.clock = 12; if (Q.now) Q.stop(); let ok = false;
    for (let t = 0; t < 12 && !ok; t++) { const q = W.randomWalkSpot(0, 0, 20, 300); W.teleport(q.x, q.z, q.yaw); await wait(250); ok = Q.start(id); }
    const o = Q.now && Q.now.objs[0]; if (o) { W.cam.yaw = Math.atan2(-(o.position.x - p.x), -(o.position.z - p.z)); W.cam.pitch = 0.2; W.cam.dist = W.cam.cur = 5; } return id + (ok ? '' : ': did not start');
  };
  return Object.keys(W.outfits()).length + ' outfits, ' + W.crowd.ids.length + ' scenes, ' + G.surprise.ids.length + ' moments, ' + Object.keys(W.poses).length + ' poses, ' + bodies().length + ' bodies';
})()
