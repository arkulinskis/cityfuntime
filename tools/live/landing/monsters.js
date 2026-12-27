// The cut-out monsters: walking loops for the ones that run about on the page, one portrait of every kind for the parade.
const q = W.randomWalkSpot(0, 0, 20, 260, (x, z, sg) => sg.car && sg.w >= 10 && Math.abs(sg.x2 - sg.x1) < Math.abs(sg.z2 - sg.z1) * 0.5) || W.nearestWalk(0, 0, 200);
let best = null; for (let h = 7; h < 17; h += 0.25) { LS.hour(h); LS.step(1); const d = W.skySun(), v = d.x * 0.9 + d.z * 0.4 - Math.abs(d.y - 0.45) * 0.5; if (!best || v > best.v) best = { v, h }; } LS.hour(best.h);
const kinds = Object.keys(D.MONSTERS), walk = ['duck', 'goose', 'cone', 'bin', 'rat', 'tomato', 'hermit', 'cart', 'pothole', 'stoplight'], info = {};
W.teleport(q.x, q.z, 0); LS.step(10); for (const k of kinds) F.spawnMonster(k, p.x, p.z - 9, { event: 1 }); await LS.settle(4000); LS.clear();
const real = x => { const m = [].concat(x.material)[0]; return !(m && (m.blending === THREE.AdditiveBlending || m.isShaderMaterial || (m.transparent && m.depthWrite === false))); };
for (const k of kinds) {
  W.teleport(q.x, q.z, 0); LS.step(3); const m = F.spawnMonster(k, p.x, p.z - 13, { event: 300 }); m.hp = m.mhp = 999; m.mcd = 99; m.aggro = 999; if (m.plate) m.plate.visible = false; LS.step(50); const o = m.obj;
  const bx = new THREE.Box3(); o.updateMatrixWorld(true); o.traverse(x => { if (x.isMesh && x.visible && real(x) && !(m.plate && x === m.plate)) bx.expandByObject(x); }); const h = bx.max.y - bx.min.y, wd = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z), T = Math.min(6, Math.max(h, wd) * 1.2);
  info[k] = [+h.toFixed(2), +wd.toFixed(2), +T.toFixed(2)];
  const cut = (name, sz, an) => LS.save(LS.cut([o], { at: o.position, yaw: o.rotation.y, angle: an, size: sz, tall: T, foot: 0.1, skip: x => !real(x) }), name);
  await cut('faces/' + k + '.png', 448, 0.6);
  if (walk.includes(k)) for (let i = 0; i < 40; i++) { LS.step(3); await cut('mon/' + k + '/' + String(i).padStart(3, '0') + '.png', 320, 0.45); }
  LS.clear();
}
return JSON.stringify(info);
