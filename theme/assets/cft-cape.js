/* City Fun Time: the jacket cape (2026-12-24). The user: "upgrade the umbrella gliding. Instead of the umbrella icon update
   the design to be the person's jacket opening up and hands opening kind of like a batman's cape."
   One cloth for the player: two scalloped wing panels hung from the arms (neck -> shoulder -> elbow -> wrist -> a tip past the
   hand) down to the ankles, with ribs, a bright lining, piping along the hem and jacket sleeves over the arms. The joints
   are read every frame (a glTF model's bones, else the built figure's), so it fits every character and pose.
   const C = CFTCape.create(THREE, {scene})
   C.update(dt, body, f)   f = {k: 0 folded .. 1 open (may overshoot), pro, worn, col, lin, flare 0-1, speed m/s, turn, show}
   Cheap: 2 x 189 points moved on the CPU while it shows, 3 draws; the ribs, hem and quilting are drawn in the shader.
   pro = the glider jacket from the shop: longer tips, a glowing hem, stars, and folded it hangs as a short cape (worn). */
(function () {
'use strict';
const NU = 20, NV = 8, RIBS = 4, TU = 8, TR = 7, TRAIL = 18;

function create(THREE, o) {
  const V = () => new THREE.Vector3();
  const nWing = (NU + 1) * (NV + 1), nTube = (TU + 1) * TR;
  const pos = new Float32Array(nWing * 2 * 3), uv = new Float32Array(nWing * 2 * 2), idx = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
    const n = s * nWing + i * (NV + 1) + j;
    uv[n * 2] = i / NU; uv[n * 2 + 1] = j / NV;
    if (i < NU && j < NV) {
      const a = n, b = n + NV + 1, c = n + 1, d = b + 1;   // the outside of the jacket is the front face on both wings
      if (s) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const tpos = new Float32Array(nTube * 2 * 3), tidx = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < TU; i++) for (let j = 0; j < TR; j++) {
    const n = s * nTube, a = n + i * TR + j, b = n + i * TR + (j + 1) % TR, c = a + TR, d = b + TR;
    tidx.push(a, b, c, b, d, c);
  }
  const tgeo = new THREE.BufferGeometry();
  tgeo.setAttribute('position', new THREE.BufferAttribute(tpos, 3).setUsage(THREE.DynamicDrawUsage));
  tgeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(tpos.length), 3).setUsage(THREE.DynamicDrawUsage));
  tgeo.setIndex(tidx);

  const U = { uCol: { value: new THREE.Color(0x3355aa) }, uLin: { value: new THREE.Color(0xffc21f) }, uPro: { value: 0 }, uT: { value: 0 }, uFold: { value: 0 } };
  const cloth = inside => {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: inside ? THREE.BackSide : THREE.FrontSide });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'attribute vec2 uv2c; varying vec2 vC;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vC = uv2c;');
      sh.fragmentShader = 'varying vec2 vC; uniform vec3 uCol, uLin; uniform float uPro, uT, uFold;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float nr = ${RIBS}.0, x = vC.x * nr, d = abs(fract(x + 0.5) - 0.5), fw = max(fwidth(x), 0.002);
        float rib = 1.0 - smoothstep(0.03, 0.03 + fw * 1.5, d);
        float fv = max(fwidth(vC.y), 0.002), hem = smoothstep(0.945 - fv, 0.945, vC.y);
        float sag = 1.0 - 0.22 * (1.0 - 4.0 * (d - 0.5) * (d - 0.5));              // the cloth between two ribs falls away: softer light there
        vec2 q = vec2(x * 2.5 + vC.y * 7.0, x * 2.5 - vC.y * 7.0), aq = abs(fract(q) - 0.5), fq = fwidth(q);
        float quilt = 1.0 - smoothstep(0.0, 0.05 + max(fq.x, fq.y), min(0.5 - aq.x, 0.5 - aq.y));
        quilt *= 1.0 - smoothstep(0.25, 0.6, max(fq.x, fq.y));
        ` + (inside ? `
        vec3 c = mix(uLin * 0.8, uLin * 1.08, vC.y) * sag;
        c = mix(c, uLin * 0.62, quilt * 0.55);
        c = mix(c, uCol * 0.55, rib);
        c = mix(c, uCol, hem);
        ` : `
        vec3 c = uCol * sag * (0.94 + 0.12 * step(0.5, fract(x * 0.5)));
        c = mix(c, uCol * 0.5 + 0.02, rib);
        c += vec3(0.10) * (1.0 - smoothstep(0.0, 0.02 + fw, abs(d - 0.045)));       // the ridge beside a rib catches the light
        c = mix(c, uLin, hem);
        if (uPro > 0.5) { // the glider jacket: two racing stripes that echo the hem, and a scatter of stars
          float st = smoothstep(0.80 - fv, 0.80, vC.y) - smoothstep(0.83, 0.83 + fv, vC.y) + smoothstep(0.86 - fv, 0.86, vC.y) - smoothstep(0.875, 0.875 + fv, vC.y);
          c = mix(c, uLin, clamp(st, 0.0, 1.0) * 0.9);
          vec2 g = vec2(x * 3.0, vC.y * 9.0), cell = floor(g), pq = fract(g) - 0.5; float h = fract(sin(dot(cell, vec2(12.9, 78.2))) * 43758.5);
          float star = (1.0 - smoothstep(0.05, 0.16, length(pq))) * step(0.72, h) * (0.6 + 0.4 * sin(uT * 3.0 + h * 40.0));
          c = mix(c, uLin * 1.2 + 0.2, star * (1.0 - hem));
        }`) + `
        diffuseColor.rgb = c;`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += ' + (inside ? 'diffuseColor.rgb * 0.6' : 'uLin * (hem * (0.12 + 0.75 * uPro)) + diffuseColor.rgb * 0.07') + ';');
    };
    m.customProgramCacheKey = () => 'cft-cape' + (inside ? 'i' : 'o');
    return m;
  };
  geo.setAttribute('uv2c', geo.attributes.uv);
  const outer = new THREE.Mesh(geo, cloth(false)), inner = new THREE.Mesh(geo, cloth(true));
  const sleeveMat = new THREE.MeshLambertMaterial({ color: 0xffffff }); sleeveMat.color = U.uCol.value;
  const sleeves = new THREE.Mesh(tgeo, sleeveMat);
  if (o.gfx) { o.gfx.rim(outer.material, true); o.gfx.rim(inner.material, true); o.gfx.rim(sleeveMat); }   // the sun shines through the open cloth (cft-gfx RIM, 2026-12-25)
  const group = new THREE.Group(); group.add(outer, inner, sleeves);
  for (const m of [outer, inner, sleeves]) { m.frustumCulled = false; m.receiveShadow = false; }
  outer.castShadow = true; group.visible = false; o.scene.add(group);

  // the wind streaks off the two wing tips: ribbons through the last TRAIL places the tips have been
  const rp = new Float32Array(TRAIL * 2 * 2 * 3), rc = new Float32Array(TRAIL * 2 * 2 * 3), ri = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < TRAIL - 1; i++) { const a = (s * TRAIL + i) * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage)); rg.setAttribute('color', new THREE.BufferAttribute(rc, 3).setUsage(THREE.DynamicDrawUsage)); rg.setIndex(ri);
  const ribbon = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  ribbon.frustumCulled = false; ribbon.visible = false; o.scene.add(ribbon);
  const trail = [[], []];
  let trailT = 0, glow = 0;

  const J = {}; for (const k of ['sL', 'eL', 'wL', 'sR', 'eR', 'wR', 'aL', 'aR', 'neck', 'mid']) J[k] = V();
  const side = V(), down = V(), back = V(), t1 = V(), t2 = V(), L = V(), dir = V(), P = V(), tipL = V(), tipR = V(), base = V(), ax = V(), n1 = V(), n2 = V(), org = V();
  const BONE = { sL: 'LeftUpperArm', eL: 'LeftLowerArm', wL: 'LeftHand', sR: 'RightUpperArm', eR: 'RightLowerArm', wR: 'RightHand', aL: 'LeftFoot', aR: 'RightFoot' };
  const PART = { sL: 'armL', eL: 'elbowL', wL: 'handL', sR: 'armR', eR: 'elbowR', wR: 'handR', aL: 'footL', aR: 'footR' };
  let T = 0;
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  function joints(body) {
    const u = body.userData, B = u.model && u.model.bones;
    if (!u.armL) return false;
    body.updateMatrixWorld(true);
    for (const k in BONE) { const n = (B && B[BONE[k]]) || u[PART[k]]; if (!n) return false; J[k].setFromMatrixPosition(n.matrixWorld).sub(org); }
    J.neck.addVectors(J.sL, J.sR).multiplyScalar(0.5); J.mid.addVectors(J.aL, J.aR).multiplyScalar(0.5);
    side.subVectors(J.sR, J.sL).normalize(); down.subVectors(J.mid, J.neck);
    down.addScaledVector(side, -down.dot(side)).normalize();
    back.crossVectors(down, side);
    return true;
  }
  // THE FOLDED CAPE LIES ON YOUR BACK (2026-12-27, the user: "it clips through the shirt and gives a weird overlaying effect"): it
  // was a flat sheet 8 cm behind the neck, so shoulder blades and thick shirts came through. Now the body is measured once, in
  // its rest pose: how far the back sticks out at every height and width (shirt, hood and rucksack included). The cloth hangs
  // just outside that and is carried by the same bones (chest, spine, hips), so it bends with you. Lengths in M (body height).
  const FR = 18, FC = 13, FA = 0.74, FW = 0.3, OFF = 0.026, fits = new WeakMap();
  function fitBack(u) {
    const m = u.model; if (!m || !m.bones) return null;
    if (fits.has(m)) return fits.get(m);
    fits.set(m, null);
    const B = m.bones, inv = {}, at = {}, skins = [];
    m.obj.traverse(q => { if (q.isSkinnedMesh) { skins.push(q); q.skeleton.bones.forEach((b, i) => { if (!inv[b.name]) { inv[b.name] = q.skeleton.boneInverses[i]; at[b.name] = V().setFromMatrixPosition(q.skeleton.boneInverses[i].clone().invert()); } }); } });
    if (!['Hips', 'Spine', 'Chest', 'LeftUpperArm', 'RightUpperArm', 'LeftFoot', 'RightFoot', 'LeftUpperLeg'].every(k => at[k] && B[k])) return null;
    const nk = V().addVectors(at.LeftUpperArm, at.RightUpperArm).multiplyScalar(0.5), ft = V().addVectors(at.LeftFoot, at.RightFoot).multiplyScalar(0.5);
    const sd = V().subVectors(at.RightUpperArm, at.LeftUpperArm).normalize(), dn = V().subVectors(ft, nk); dn.addScaledVector(sd, -dn.dot(sd)).normalize();
    const bk = V().crossVectors(dn, sd), M = nk.distanceTo(ft) / 1.38, dep = new Float32Array(FR * FC).fill(-1), p = V();
    for (const q of skins) {   // every piece (body, suit, shoes...) is packed in a space of its own: through its chest bone into the first one's
      const ch = q.skeleton.bones.findIndex(b => b.name === 'Chest'); if (ch < 0) continue;
      const own = inv.Chest.clone().invert().multiply(q.skeleton.boneInverses[ch]).multiply(q.bindMatrix);
      const P0 = q.geometry.attributes.position, I = q.geometry.attributes.skinIndex, W4 = q.geometry.attributes.skinWeight, bones = q.skeleton.bones;
      const skip = bones.map(b => /Head|Eye|Lid|Lip|Jaw|Hair|LowerArm|Hand|Finger|Thumb|Foot|Toe|LowerLeg/.test(b.name));
      for (let i = 0; i < P0.count; i++) {
        let best = 0, w = -1; const ww = [W4.getX(i), W4.getY(i), W4.getZ(i), W4.getW(i)], ii = [I.getX(i), I.getY(i), I.getZ(i), I.getW(i)];
        for (let c = 0; c < 4; c++) if (ww[c] > w) { w = ww[c]; best = ii[c]; }
        if (skip[best]) continue;
        p.fromBufferAttribute(P0, i).applyMatrix4(own).sub(nk);
        const r = p.dot(dn) / M / FA * (FR - 1), c = (p.dot(sd) / M / FW * 0.5 + 0.5) * (FC - 1), d = p.dot(bk) / M;
        if (r < -1 || r > FR || c < -0.5 || c > FC - 0.5) continue;
        for (let a = Math.max(0, Math.floor(r)); a <= Math.min(FR - 1, Math.ceil(r)); a++) for (let b = Math.max(0, Math.floor(c)); b <= Math.min(FC - 1, Math.ceil(c)); b++) if (d > dep[a * FC + b]) dep[a * FC + b] = d;
      }
    }
    // cloth, not cling film: it spans the hollows (every spot at least the middle of its neighbours) and falls straight from what sticks out above
    { const o0 = dep.slice(); for (let a = 0; a < FR; a++) for (let b = 0; b < FC; b++) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const x = a + i, y = b + j; if (x >= 0 && x < FR && y >= 0 && y < FC) dep[a * FC + b] = Math.max(dep[a * FC + b], o0[x * FC + y] - 0.004); } }   // a bump counts for the spots round it too
    for (let k = 0; k < 14; k++) { const o0 = dep.slice(), g = (a, b) => o0[Math.max(0, Math.min(FR - 1, a)) * FC + Math.max(0, Math.min(FC - 1, b))];
      for (let a = 0; a < FR; a++) for (let b = 0; b < FC; b++) dep[a * FC + b] = Math.max(o0[a * FC + b], (g(a, b - 1) + g(a, b + 1)) / 2, (g(a - 1, b) + g(a + 1, b)) / 2, a ? g(a - 1, b) - 0.012 : -1); }
    const along = q => V().subVectors(at[q], nk).dot(dn) / M;
    const fit = { M, nk, sd, dn, bk, dep, inv, B, aC: along('Chest'), aS: along('Spine'), aH: along('Hips'), aL: along('LeftUpperLeg') };
    fits.set(m, fit); return fit;
  }
  const mC = new THREE.Matrix4(), mS = new THREE.Matrix4(), mH = new THREE.Matrix4(), r1 = V(), r2 = V(), tb = V(), leg = V(), kick = [0, 0];
  let fit = null;
  function fitFrame(u) {   // this frame's bones, and how far each thigh swings back under the cloth
    fit = fitBack(u); if (!fit) return;
    const B = fit.B; mC.multiplyMatrices(B.Chest.matrixWorld, fit.inv.Chest); mS.multiplyMatrices(B.Spine.matrixWorld, fit.inv.Spine); mH.multiplyMatrices(B.Hips.matrixWorld, fit.inv.Hips);
    tb.copy(fit.bk).transformDirection(mS);
    ['Left', 'Right'].forEach((s, i) => { const a = B[s + 'UpperLeg'], b = B[s + 'LowerLeg']; kick[i] = a && b ? Math.max(0, -0.1 + leg.setFromMatrixPosition(b.matrixWorld).sub(r1.setFromMatrixPosition(a.matrixWorld)).normalize().dot(tb)) : 0; });
  }
  function onBack(out, a, x, puff) {   // a: down from the neck, x: across (right +), puff: extra room behind, all in M; world space - org
    const r = Math.max(0, Math.min(FR - 1.001, a / FA * (FR - 1))), c = Math.max(0, Math.min(FC - 1.001, (x / FW * 0.5 + 0.5) * (FC - 1))), i = Math.floor(r), j = Math.floor(c), fr = r - i, fc = c - j, D = fit.dep;
    const d = Math.max(-0.02, (D[i * FC + j] * (1 - fc) + D[i * FC + j + 1] * fc) * (1 - fr) + (D[(i + 1) * FC + j] * (1 - fc) + D[(i + 1) * FC + j + 1] * fc) * fr);
    r1.copy(fit.nk).addScaledVector(fit.dn, a * fit.M).addScaledVector(fit.sd, x * fit.M).addScaledVector(fit.bk, (d + OFF + puff) * fit.M);
    if (a <= fit.aS) { const k = Math.max(0, Math.min(1, (a - fit.aC) / Math.max(1e-4, fit.aS - fit.aC))); out.copy(r1).applyMatrix4(mC).lerp(r2.copy(r1).applyMatrix4(mS), k); }
    else { const k = Math.max(0, Math.min(1, (a - fit.aS) / Math.max(1e-4, fit.aH - fit.aS))); out.copy(r1).applyMatrix4(mS).lerp(r2.copy(r1).applyMatrix4(mH), k); }
    return out.sub(org);
  }
  // the leading edge: neck, shoulder, elbow, wrist, tip, 0 .. 1
  function lead(R, u, tip, M, out) {
    const s = R ? J.sR : J.sL, e = R ? J.eR : J.eL, w = R ? J.wR : J.wL, k = u / 0.94;
    if (u < 0.16) out.lerpVectors(J.neck, s, u / 0.16);
    else if (u < 0.52) out.lerpVectors(s, e, (u - 0.16) / 0.36);
    else if (u < 0.86) out.lerpVectors(e, w, (u - 0.52) / 0.34);
    else out.copy(w).addScaledVector(t1.subVectors(w, e).normalize(), (u - 0.86) / 0.14 * tip * M);
    out.addScaledVector(back, 0.05 * M).addScaledVector(down, -0.035 * M * Math.min(1, k * 3));
    return out;
  }
  function wings(f) {
    const M = J.neck.distanceTo(J.mid) / 1.38, len = J.neck.distanceTo(J.mid) * 1.06, k = f.k, sp = Math.min(1, f.speed / 12);
    const tip = f.pro ? 0.62 : 0.46, flap = (0.018 + 0.05 * sp) * M, fl = f.flare || 0, turn = f.turn || 0;
    let n = 0;
    for (let s = 0; s < 2; s++) for (let i = 0; i <= NU; i++) {
      const u = i / NU, sg = s ? 1 : -1, x = u * RIBS, fr = x - Math.floor(x), bay = Math.sin(Math.PI * fr);   // 0 on a rib, 1 between two
      lead(s, u, tip, M, L);
      // how far the cloth hangs there: to the ankles in the middle, shorter towards the hand; concave between the ribs
      const c = len * (1 - (f.pro ? 0.42 : 0.47) * Math.pow(u, 1.3)) * (1 - 0.17 * Math.pow(bay, 0.8));
      dir.copy(down).addScaledVector(side, sg * 0.42 * u * (1 - 0.6 * fl)).normalize();
      for (let j = 0; j <= NV; j++, n++) {
        const v = j / NV, vv = v * v;
        P.copy(L).addScaledVector(dir, c * v);
        // the air fills it: a bulge towards the back between the ribs and along the chord; the hem flutters
        const air = Math.sin(Math.PI * Math.pow(v, 0.75));
        const wave = Math.sin(T * 15 - v * 5.5 + u * 9 + s * 1.7) * 0.6 + Math.sin(T * 23.7 - v * 8 + u * 17 + s) * 0.4;
        P.addScaledVector(back, M * (air * (0.09 + 0.10 * bay * (0.5 + 0.5 * sp)) - 0.10 * u * v) + wave * flap * vv * (0.35 + 0.65 * bay)
          - fl * 0.42 * vv * M * (0.5 + 0.5 * u) + turn * sg * 0.12 * vv * u * M);
        if (k < 0.999) { // folded: gathered on the back like a short cape; the top opens first, the hem snaps after it
          const kk = smooth(k * 1.45 - 0.45 * v);
          if (fit) onBack(t2, -0.03 + v * 0.67, sg * u * (0.17 + 0.05 * v), 0.009 * (1 + Math.cos(u * 14)) * (0.4 + v) + v * vv * 0.2 * sp + (0.5 + 0.5 * Math.sin(T * (4 + 8 * sp) - v * 3 + u * 2 * sg)) * 0.04 * v * (0.3 + sp)
            + Math.max(kick[s], kick[1 - s] * (1 - u)) * Math.max(0, 0.02 + v * 0.67 - fit.aL) * 1.15);
          else t2.copy(J.neck).addScaledVector(side, sg * u * (0.17 + 0.05 * v) * M).addScaledVector(down, (0.02 + v * 0.62) * M)   // a built figure, no model
            .addScaledVector(back, (0.125 + 0.05 * v + 0.016 * Math.cos(u * 14) * (0.4 + v) + v * vv * 0.2 * sp + Math.sin(T * (4 + 8 * sp) - v * 3 + u * 2 * sg) * 0.03 * v * (0.3 + sp)) * M);
          P.lerpVectors(t2, P, kk);
        } else if (k > 1) P.addScaledVector(back, (k - 1) * 0.6 * v * M);   // the snap: it cracks past open and settles
        pos[n * 3] = P.x; pos[n * 3 + 1] = P.y; pos[n * 3 + 2] = P.z;
      }
      if (i === NU) (s ? tipR : tipL).copy(L);
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.attributes.normal.needsUpdate = true;
    // sleeves: a jacket arm round the figure's arm, puffier at the shoulder, a cuff at the wrist
    const kk = smooth(k); sleeves.visible = kk > 0.05;
    if (!sleeves.visible) return M;
    n = 0;
    for (let s = 0; s < 2; s++) { const S = s ? J.sR : J.sL, E = s ? J.eR : J.eL, W = s ? J.wR : J.wL;
      for (let i = 0; i <= TU; i++) {
        const q = i / TU;
        if (q < 0.5) base.lerpVectors(S, E, q * 2); else base.lerpVectors(E, W, (q - 0.5) * 2 * 0.95);
        ax.subVectors(q < 0.5 ? E : W, q < 0.5 ? S : E).normalize();
        n1.crossVectors(ax, back).normalize(); n2.crossVectors(ax, n1);
        const r = (q === 1 ? 0.052 : 0.078 - 0.026 * q + (i === TU - 1 ? 0.008 : 0) + Math.sin(T * 13 + q * 9 + s) * 0.002) * M * kk;
        for (let j = 0; j < TR; j++, n++) { const a = j / TR * 6.2832; P.copy(base).addScaledVector(n1, Math.cos(a) * r).addScaledVector(n2, Math.sin(a) * r); tpos[n * 3] = P.x; tpos[n * 3 + 1] = P.y; tpos[n * 3 + 2] = P.z; }
      } }
    tgeo.attributes.position.needsUpdate = true; tgeo.computeVertexNormals(); tgeo.attributes.normal.needsUpdate = true;
    return M;
  }
  function streaks(dt, f, M) {
    glow += ((f.k > 0.6 ? Math.min(1, f.speed / 7) : 0) - glow) * Math.min(1, dt * 5);
    trailT += dt;
    ribbon.visible = glow > 0.02 && trail[0].length > 1;
    if (glow <= 0.02) { trail[0].length = trail[1].length = 0; return; }
    if (trailT > 0.028 || !trail[0].length) { trailT = 0;   // an empty trail (just cleared, a fast screen) has no point to copy
      [tipL, tipR].forEach((t, s) => { trail[s].unshift(t.clone().add(org)); if (trail[s].length > TRAIL) trail[s].pop(); }); }
    let n = 0;
    for (let s = 0; s < 2; s++) for (let i = 0; i < TRAIL; i++) {
      const q = trail[s][Math.min(i, trail[s].length - 1)], q0 = i === 0 ? (s ? tipR : tipL) : null;
      if (q0) P.copy(q0).add(org); else P.copy(q);
      const a = Math.pow(1 - i / (TRAIL - 1), 1.6) * glow * 0.42, w = 0.022 * M * (1 - 0.6 * i / TRAIL);
      for (const e of [-1, 1]) { rp[n * 3] = P.x; rp[n * 3 + 1] = P.y + e * w; rp[n * 3 + 2] = P.z; rc[n * 3] = a * (f.pro ? U.uLin.value.r : 0.9); rc[n * 3 + 1] = a * (f.pro ? U.uLin.value.g : 0.96); rc[n * 3 + 2] = a * (f.pro ? U.uLin.value.b : 1); n++; }
    }
    rg.attributes.position.needsUpdate = true; rg.attributes.color.needsUpdate = true;
  }
  const C = { group, U, tips: [tipL, tipR] };
  C.update = function (dt, body, f) {
    const on = !!(body && f.show && (f.k > 0.02 || f.worn));
    if (group.visible !== on) group.visible = on;
    if (!on) { ribbon.visible = false; trail[0].length = trail[1].length = 0; glow = 0; return; }
    T += dt; U.uT.value = T; U.uPro.value = f.pro ? 1 : 0;
    U.uCol.value.set(f.col); U.uLin.value.set(f.lin);
    { const c = U.uCol.value, l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; if (l < 0.16) { const a = (0.24 - l); c.r += a * 0.85; c.g += a * 0.95; c.b += a * 1.25; } }   // a black jacket reads as dark blue-grey cloth, so its folds show
    body.getWorldPosition(org); group.position.copy(org);
    if (!joints(body)) { group.visible = false; return; }
    fitFrame(body.userData);
    streaks(dt, f, wings(f));
  };
  // the lining: the sticker colour furthest from the jacket's own
  C.lining = function (col) {
    const a = new THREE.Color(col); let best = 0xffc21f, bd = -1;
    for (const h of [0xffb700, 0xff3d7f, 0x14c78f, 0x23aef5, 0x8b5cf6, 0xff6a1a]) { const b = new THREE.Color(h), d = Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b); if (d > bd) { bd = d; best = h; } }
    return best;
  };
  C.warm = [group, ribbon];
  C.dispose = function () { o.scene.remove(group, ribbon); for (const g of [geo, tgeo, rg]) g.dispose(); outer.material.dispose(); inner.material.dispose(); sleeveMat.dispose(); ribbon.material.dispose(); };
  return C;
}
window.CFTCape = { create };
})();
