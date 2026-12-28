/* City Fun Time: faces that feel something (2026-12-28, the user: "give emotions to the main character, like smiling when the
   mission is complete ... make expressions on their faces when they speak. just the quest givers").
   The people are MakeHuman models with a lower lip bone and two eyelid bones, nothing for a smile or a frown. So the skin itself
   is moved: the eyelids and the lip say where the face is, and every muscle below is a soft push on the skin around one spot
   (metres, in the head's own space: x to the side, y up, the face looks down -z). Worked out once per model, on the processor,
   and only while a face is changing; nothing is downloaded and no shader is built. Only for faces somebody asked a mood of.
     const F = CFTFaces.create(THREE)       by cft-world.js
     F.set(u, mood, secs)                   u = a figure's userData; secs = how long before it goes back to F.rest(u, mood)
     F.tick(u, m, dt) -> {lid, op, nod, tilt} or null     from syncModels, m = u.model; F.drop(u) frees it
     CFTFaces.moodOf(line, who, kind)       the mood of a mission line: from its words, else the person's own way of looking */
(function () {
'use strict';
// sl / sr smile left and right (minus = mouth corners down), ck cheeks up, bu brows up, bi inner ends up (worry), bd brows down and together,
// pk lips pushed together, lid eyes narrowed (minus = wide), op mouth open, nod chin down, tilt head to the side
const MOODS = {
  calm: { sl: 0.26, sr: 0.26, bu: 0.14, bi: 0.14 },
  smile: { sl: 0.85, sr: 0.85, ck: 0.6, bu: 0.32, bi: 0.15, lid: 0.08, tilt: 0.03 },
  joy: { sl: 1.2, sr: 1.2, ck: 1, bu: 0.55, bi: 0.15, lid: 0.16, op: 0.11, nod: -0.06, tilt: 0.05 },
  laugh: { sl: 1.25, sr: 1.25, ck: 1.1, bu: 0.45, bi: 0.25, lid: 0.42, op: 0.26, nod: -0.12 },
  proud: { sl: 0.55, sr: 0.7, ck: 0.35, bu: 0.3, lid: 0.18, nod: -0.1 },
  smirk: { sl: 0.02, sr: 0.95, ck: 0.25, bu: 0.25, lid: 0.2, tilt: -0.07 },
  love: { sl: 0.95, sr: 0.95, ck: 0.5, bi: 0.4, lid: 0.18, tilt: 0.09 },
  sad: { sl: -0.85, sr: -0.85, bi: 1, lid: 0.22, nod: 0.12, tilt: 0.04 },
  worried: { sl: -0.45, sr: -0.45, bi: 0.9, bu: 0.3, lid: -0.1 },
  angry: { sl: -0.5, sr: -0.5, bd: 1, pk: 0.25, lid: 0.2, nod: 0.07 },
  firm: { sl: -0.12, sr: -0.02, bd: 0.6, lid: 0.12, nod: 0.03 },
  surprised: { bu: 1, pk: 0.35, lid: -0.28, op: 0.35, nod: -0.05 },
  thinking: { sl: -0.15, sr: 0.2, bu: 0.3, bd: 0.25, pk: 0.3, lid: 0.12, tilt: 0.1 },
  tired: { sl: -0.3, sr: -0.3, bi: 0.35, lid: 0.45, nod: 0.1 },
  ouch: { sl: -0.6, sr: -0.6, bd: 0.8, ck: 0.5, lid: 0.75, op: 0.25 },
};
const SKIN = ['sl', 'sr', 'ck', 'bu', 'bi', 'bd', 'pk'], BONE = ['lid', 'op', 'nod', 'tilt'], ALL = SKIN.concat(BONE);

function create(THREE) {
  const F = { made: 0, writes: 0 }, src = new WeakMap(), g2 = (a, b) => Math.exp(-a * a - b * b), st = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // how far muscle k at full strength moves the skin at (x, y, z); L = {ey, my, mz: the height of the eyes and the mouth, how far forward the lips are}
  function push(k, x, y, z, L, o) {
    const ax = Math.abs(x), s = x < 0 ? -1 : 1; o[0] = o[1] = o[2] = 0;
    if (z > L.mz + 0.075) return o;
    const front = 1 - st(L.mz + 0.045, L.mz + 0.075, z);
    if (k === 'sl' || k === 'sr') {
      const side = k === 'sr' ? st(-0.012, 0.012, x) : 1 - st(-0.012, 0.012, x), c = g2((ax - 0.027) / 0.0155, (y - L.my - 0.001) / 0.0135) * side * front, fold = g2((ax - 0.034) / 0.012, (y - L.my - 0.018) / 0.014) * side * front;
      o[0] = s * (0.0065 * c + 0.002 * fold); o[1] = 0.0088 * c + 0.0035 * fold; o[2] = 0.0022 * c - 0.0016 * fold;
    } else if (k === 'ck') {
      const c = g2((ax - 0.037) / 0.016, (y - (L.ey - 0.027)) / 0.014) * front, low = g2((ax - 0.031) / 0.017, (y - (L.ey - 0.0105)) / 0.0045) * front;
      o[1] = 0.0035 * c + 0.0022 * low; o[2] = -0.0034 * c;
    } else if (k === 'pk') {
      const c = g2((ax - 0.022) / 0.012, (y - L.my) / 0.013) * front, mid = g2(ax / 0.016, (y - L.my) / 0.012) * front;
      o[0] = -s * 0.0055 * c; o[2] = -0.0034 * mid;
    } else {
      const band = st(L.ey + 0.0055, L.ey + 0.0125, y) * (1 - st(L.ey + 0.02, L.ey + 0.052, y)) * front * (1 - st(0.052, 0.07, ax));
      if (k === 'bu') o[1] = 0.0078 * band;
      else if (k === 'bi') { const c = 1 - st(0.012, 0.05, ax); o[1] = (0.0095 * c - 0.003 * st(0.03, 0.055, ax)) * band; o[0] = -s * 0.0018 * c * band * st(0, 0.008, ax); }
      else { const c = 1 - st(0.014, 0.05, ax); o[1] = (-0.0068 * c - 0.0012) * band; o[0] = -s * 0.0034 * c * band * st(0, 0.008, ax); o[2] = -0.0016 * c * band; }
    }
    return o;
  }
  // the vertices of geometry g that a face moves, with what each muscle does to their place and their light. Once per model.
  function prepare(o, bones, k) {
    if (src.has(o.geometry)) return src.get(o.geometry);
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, J = g.attributes.skinIndex, S = g.attributes.skinWeight, sk = o.skeleton, hi = sk.bones.indexOf(bones.Head), li = sk.bones.indexOf(bones.LipLower);
    let out = null;
    if (hi >= 0 && N && J && !/teeth|low-poly|hair|short|bob|pony|afro|fedora|glasses|tongue/i.test(o.name)) {
      const A = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[hi], o.bindMatrix), B = new THREE.Matrix3().setFromMatrix4(A.clone().invert()), v = new THREE.Vector3(), n = new THREE.Vector3(), Nm = new THREE.Matrix3().setFromMatrix4(A), Ni = Nm.clone().invert();
      out = { A, B, Ni, Nm, P, N, J, S, hi, li, k, v, n, ids: null };
    }
    src.set(o.geometry, out); return out;
  }
  function weightOf(q, i, at) { let w = 0; if (q.J.getX(i) === at) w += q.S.getX(i); if (q.J.getY(i) === at) w += q.S.getY(i); if (q.J.getZ(i) === at) w += q.S.getZ(i); if (q.J.getW(i) === at) w += q.S.getW(i); return w; }
  function measure(list, m) {   // where the eyes and the lips are
    let my = -9, mz = 9; const eye = new THREE.Vector3(), q0 = list[0].q, o0 = list[0].o, at = o0.skeleton.bones.indexOf(m.bones.LidL);
    if (at < 0) return null;
    eye.setFromMatrixPosition(o0.skeleton.boneInverses[at].clone().invert()).applyMatrix4(o0.skeleton.boneInverses[q0.hi]).divideScalar(q0.k);
    for (const { q } of list) { if (q.li < 0) continue; for (let i = 0; i < q.P.count; i++) { if (weightOf(q, i, q.li) < 0.4) continue; q.v.fromBufferAttribute(q.P, i).applyMatrix4(q.A).divideScalar(q.k); if (Math.abs(q.v.x) < 0.007 && q.v.y < eye.y - 0.056 && q.v.z < eye.z) { my = Math.max(my, q.v.y); mz = Math.min(mz, q.v.z); } } }
    if (my < -1) { my = eye.y - 0.068; mz = eye.z - 0.03; }
    return { ey: eye.y, my, mz };
  }
  function deltas(q, L) {
    if (q.ids) return;
    const ids = [], D = [], R = [], a = [0, 0, 0], b = [0, 0, 0], d = new THREE.Vector3(), h = 0.0015, n0 = SKIN.length;
    for (let i = 0; i < q.P.count; i++) {
      q.v.fromBufferAttribute(q.P, i).applyMatrix4(q.A).divideScalar(q.k); const { x, y, z } = q.v;
      if (z > L.mz + 0.075 || y > L.ey + 0.055 || y < L.my - 0.05) continue;
      if (weightOf(q, i, q.hi) + (q.li < 0 ? 0 : weightOf(q, i, q.li)) < 0.02) { /* an eyelid: it goes along too */ }
      const row = []; let any = 0; for (const k of SKIN) { push(k, x, y, z, L, a); any = Math.max(any, Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2])); row.push(a[0], a[1], a[2]); }
      if (any < 0.00012) continue;
      q.n.fromBufferAttribute(q.N, i).applyMatrix3(q.Nm).normalize(); const nx = q.n.x, ny = q.n.y, nz = q.n.z;
      ids.push(i);
      for (let c = 0; c < n0; c++) {
        d.set(row[c * 3], row[c * 3 + 1], row[c * 3 + 2]).multiplyScalar(q.k).applyMatrix3(q.B); D.push(d.x, d.y, d.z);
        // the light: a pushed skin leans, n' = n - (gradient of the push)n
        const gr = []; for (let e = 0; e < 3; e++) { push(SKIN[c], x + (e === 0 ? h : 0), y + (e === 1 ? h : 0), z + (e === 2 ? h : 0), L, a); push(SKIN[c], x - (e === 0 ? h : 0), y - (e === 1 ? h : 0), z - (e === 2 ? h : 0), L, b); gr.push(-((a[0] - b[0]) * nx + (a[1] - b[1]) * ny + (a[2] - b[2]) * nz) / (2 * h)); }
        d.set(gr[0], gr[1], gr[2]); const s = 1 / (new THREE.Vector3(1, 0, 0).applyMatrix3(q.Nm).length() || 1); d.applyMatrix3(q.Ni).multiplyScalar(1 / s).multiplyScalar(1); R.push(d.x, d.y, d.z);
      }
    }
    q.ids = Uint32Array.from(ids); q.D = Float32Array.from(D); q.R = Float32Array.from(R);
  }
  // gives one figure its own skin: the same geometry with its own places and normals
  function wear(u, m) {
    const list = []; m.obj.traverse(o => { if (!o.isSkinnedMesh) return; const q = prepare(o, m.bones, m.k); if (q) list.push({ o, q }); });
    const f = { list: [], w: {}, on: {} }; for (const k of ALL) { f.w[k] = 0; f.on[k] = 0; }
    const L = list.length && m.bones.LidL ? measure(list, m) : null; if (!L) return f;
    for (const { o, q } of list) {
      deltas(q, L); if (!q.ids.length) continue;
      const g0 = o.geometry, g = new THREE.BufferGeometry(), n = q.P.count, p = new Float32Array(n * 3), r = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { p[i * 3] = q.P.getX(i); p[i * 3 + 1] = q.P.getY(i); p[i * 3 + 2] = q.P.getZ(i); r[i * 3] = q.N.getX(i); r[i * 3 + 1] = q.N.getY(i); r[i * 3 + 2] = q.N.getZ(i); }
      for (const a in g0.attributes) g.setAttribute(a, g0.attributes[a]);
      g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(r, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(g0.index); g.boundingSphere = g0.boundingSphere;
      o.geometry = g; o.userData.faceOf = g0; o.userData.faceGeo = g; f.list.push({ o, g, q, p, r, g0 }); F.made++;
    }
    return f;
  }
  function write(f) {
    const n = SKIN.length, w = SKIN.map(k => f.on[k]);
    for (const { g, q, p, r } of f.list) {
      const { ids, D, R, P, N } = q;
      for (let j = 0; j < ids.length; j++) {
        const i = ids[j], b = j * n * 3; let x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), c = N.getY(i), e = N.getZ(i);
        for (let k = 0; k < n; k++) { const s = w[k]; if (!s) continue; const h = b + k * 3; x += D[h] * s; y += D[h + 1] * s; z += D[h + 2] * s; a += R[h] * s; c += R[h + 1] * s; e += R[h + 2] * s; }
        const l = Math.hypot(a, c, e) || 1; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; r[i * 3] = a / l; r[i * 3 + 1] = c / l; r[i * 3 + 2] = e / l;
      }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    }
    F.writes++;
  }
  F.set = (u, mood, secs) => { if (!u || !MOODS[mood]) return; u.mood = mood; u.moodT = secs || 0; };
  F.rest = (u, mood) => { if (u) u.moodRest = mood; };
  F.tick = function (u, m, dt, near) {
    if (!u.mood && !u.moodRest && !m.face) return null;
    if (u.mood && u.moodT > 0 && (u.moodT -= dt) <= 0) u.mood = null;
    const f = m.face || (near ? (m.face = wear(u, m)) : null); if (!f) return null;
    const t = MOODS[u.mood || u.moodRest] || {}, talk = u.mouthOpen || 0, e = 1 - Math.exp(-dt * 9); let off = 0; f.t = (f.t || 0) + dt;
    f.talk = (f.talk || 0) + (talk - (f.talk || 0)) * e;
    for (const k of ALL) {
      let v = t[k] || 0; if (k === 'bu') v += f.talk * 0.35 * (0.5 + 0.5 * Math.sin(f.t * 2.3)); else if (k === 'op' && talk > 0.02) v *= 0.35;   // brows go with the voice
      f.w[k] += (v - f.w[k]) * e; off = Math.max(off, SKIN.includes(k) ? Math.abs(f.w[k] - f.on[k]) : 0);
    }
    if (near && off > 0.012) { for (const k of SKIN) f.on[k] = Math.abs(f.w[k]) < 0.004 ? 0 : f.w[k]; write(f); }
    return f.w;
  };
  F.drop = u => { const f = u && u.model && u.model.face; if (!f) return; for (const x of f.list) { x.o.geometry = x.g0; x.o.userData.faceOf = x.o.userData.faceGeo = null; x.g.dispose(); } u.model.face = null; };
  F.MOODS = MOODS;
  return F;
}

// ------------------------------------------------------------------ what a line feels like
const WAY = { max: 'smile', rosa: 'smile', kai: 'smile', star: 'proud', priya: 'proud', fine: 'calm', sam: 'love', dmitri: 'firm', bouchard: 'firm', okafor: 'calm', noor: 'calm', jay: 'thinking', kim: 'firm', zoe: 'smirk', grandpa: 'smile', luna: 'calm',
  chad: 'smirk', ollie: 'smile', benny: 'worried', evergreen: 'proud', mayor: 'proud', adjuster: 'firm', kid: 'joy', tomas: 'firm', busker: 'smile', tourist: 'smile', marcel: 'firm' };
const RULES = [
  ['laugh', /\bha+h?a\b|\bhaha|\blol\b|hilarious|funniest|laugh(ed|ing) (so|out)/i],
  ['sad', /\bcry(ing)?\b|\bcried\b|\bmiss (you|her|him|them|it|my)\b|\blonely\b|\balone\b|\bdied\b|\bfuneral\b|(?<!not )\bsorry\b|\bgoodbye\b|\bhurts?\b|never came|doesn't call|broke my heart|\bgave up\b|\blost (him|her|my|everything)\b|\bsad\b/i],
  ['worried', /\bcareful\b|\bplease\b|\bafraid\b|\bscared\b|\bworr(y|ied)\b|are you (okay|ok|all right)|you okay|\bhelp me\b|\btrouble\b|\bfever\b|\bdanger|\bnervous\b|\bpanic|\bhurry\b|\buh[- ]?oh\b|\bstolen\b|\bmissing\b|\bdisappeared\b/i],
  ['angry', /\bhow dare\b|\bstole\b|\bthief\b|\bthieves\b|\bhate\b|\bget out of here\b|\bliar\b|\bfurious\b|\bruin(ed|ing)?\b|\brevenge\b|\bcheat(ed|er|ing)?\b/i],
  ['surprised', /\bwhat\?!|\?!|!\?|\bno way\b|\bwait\b[.,!]|\bi knew it\b|\boh!|\bwhoa\b|\bwow\b|\bunbelievable\b|\bseriously\?|\breally\?/i],
  ['love', /\blove(ly|d)?\b|\bdate\b|\bbeautiful\b|\bengaged\b|\bmarr(y|ied)\b|\bheart\b|\bsweet\b|\bkiss|\bhug\b|\btiny socks\b/i],
  ['tired', /\btired\b|\bsleep(y|ing)?\b|\blong day\b|\bexhausted\b|\byawn/i],
  ['proud', /\blegend\b|\brespect\b|\bnot bad\b|\bwell done\b|\bproud\b|\bchampion\b|\bearned\b|\byou will do\b|\bgood work\b|\bnice work\b|\bimpress/i],
  ['joy', /\bperfect\b|\bamazing\b|\byes!|\byou did it\b|\bincredible\b|\bbest\b.*!|\bthank(s| you)\b|\bwonderful\b|\bfantastic\b|\bdelicious\b|\bhooray\b|\bparty\b|\bcongrat/i],
  ['smirk', /\bobviously\b|\bcuz\b.*\?|\btechnically\b|\bdon't tell\b|\bsecret\b|\btrust me\b|\bbet\b|\bsure\.\.\.|\bbetween us\b/i],
  ['firm', /\bbonk\b|\bfight\b|\bdefeat\b|\bstop (him|her|them|it)\b|\blisten\b|\brules?\b|\bdeadline\b|\bnow go\b|\bdo not\b|\bmust\b/i],
  ['thinking', /\bmaybe\b|\bperhaps\b|\bhmm*\b|\bi wonder\b|\bi think\b|\bstrange\b|\bweird\b|\bodd\b|\bi don't know\b/i],
];
function moodOf(line, who, kind) {
  const t = String(line || '').replace(/^[^:]{2,24}:\s/, '');
  for (const [m, re] of RULES) if (re.test(t)) return m;
  const shout = (t.match(/!/g) || []).length, way = WAY[who] || 'smile';
  if (shout >= 1) return way === 'firm' ? 'proud' : 'joy';
  if (/\?\s*$/.test(t)) return way === 'firm' ? 'thinking' : way;
  return kind === 'outro' && (way === 'calm' || way === 'thinking' || way === 'worried') ? 'smile' : way;
}
// you, while somebody talks to you: you feel along
const BACK = { laugh: 'laugh', joy: 'joy', love: 'smile', proud: 'proud', sad: 'sad', worried: 'worried', angry: 'worried', surprised: 'surprised', smirk: 'smile', firm: 'firm', thinking: 'thinking', tired: 'smile', smile: 'smile', calm: 'calm' };
window.CFTFaces = { create, moodOf, MOODS, back: m => BACK[m] || 'smile' };
})();
