// The street behind Honkzilla on #landing, taken apart for cft-honk.js: the same picture again and again with less in it, and how
// far away everything is. Rue Saint-Denis side street, Montréal: "45.5195,-73.5745". WINDOW=3088,1509. landing_pack.py street packs it.
document.head.insertAdjacentHTML('beforeend', '<style>.cft-game > div { visibility: hidden !important }</style>');
Object.defineProperty(W, 'capeWorn', { get: () => true, set() {} });
const yaw = -2.1468, ax = -Math.sin(yaw), az = -Math.cos(yaw), rx = -az, rz = ax, R = W.renderer;
LS.hour(10.5); W.teleport(236.5, -187.35, yaw); await LS.settle(2500); LS.nobody = true; LS.clear(); W.pop = () => null; W.post.params.vig = 0;
const m = G.camp.spawnMega(p.x + ax * 34, p.z + az * 34, D.CAMPAIGN.MEGA.find(x => x.id === 'honk')); m.cd = 99; LS.step(8);
const O = { x: m.x, y: W.groundAt(m.x, m.z), z: m.z }, H = m.h, cam = W.camera;
const cx = m.x - ax * 44 + rx * 0.5, cz = m.z - az * 44 + rz * 0.5, eye = [cx, W.groundAt(cx, cz) + 2.4, cz];
p.x = m.x - ax * 62; p.z = m.z - az * 62; LS.eye(...eye, m.x + rx * 11, O.y + 9, m.z + rz * 11, 64); LS.step(1); W.frame(1e-6, { budget: 1e9, render: false }); W.frame(0.02, { budget: 1e9, render: true });
m.obj.rotation.y = yaw + Math.PI - 0.9; LS.draw(); await LS.shot('ref', R.domElement.width, R.domElement.height);   // what the live goose has to look like
G.camp.megas.length = 0; m.obj.visible = false; if (m.label) m.label.visible = false; if (m.tag) m.tag.visible = false; if (m.heart) m.heart.visible = false; if (m.rings) m.rings.forEach(r => { r.mesh.visible = false; });
const V = new THREE.Vector3(), M = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), names = new Map(Object.entries(W.MAT).map(([k, v]) => [v, k]));
const where = (o, i) => { o.getMatrixAt(i, M); V.setFromMatrixPosition(M).applyMatrix4(o.matrixWorld); const dx = V.x - m.x, dz = V.z - m.z; return [dx * ax + dz * az, dx * rx + dz * rz]; };
const pick = (f, r, test, near) => { const out = []; W.scene.traverse(o => { if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { const q = where(o, i); if (Math.hypot(q[0] - f, q[1] - r) < near && test(names.get(o.material) || '', o)) { const A = new THREE.Matrix4(); o.getMatrixAt(i, A); if (Math.abs(A.determinant()) > 1e-9) out.push({ o, i, A }); } } }); return out; };
const hide = (l, on) => l.forEach(q => { q.o.setMatrixAt(q.i, on ? ZERO : q.A); q.o.instanceMatrix.needsUpdate = true; });
// one car as a real model: the goose throws it
const cars = pick(-26.8, -5.8, n => /car|tint|blobRect/.test(n), 1.2), c = cars.filter(q => q.o.visible && names.get(q.o.material) === 'car').sort((a, b) => b.o.geometry.attributes.position.count - a.o.geometry.attributes.position.count)[0], geo = c.o.geometry, col = new THREE.Color(1, 1, 1); if (c.o.instanceColor) c.o.getColorAt(c.i, col);
const attrs = {}; for (const k in geo.attributes) { const a = geo.attributes[k]; attrs[k] = [a.itemSize, a.count, a.array.constructor.name, a.normalized]; await fetch('/_/save?name=car-' + k + '.bin', { method: 'POST', body: new Float32Array(Array.from({ length: a.count * a.itemSize }, (_, i) => (a.normalized ? a.array[i] / (a.array instanceof Uint8Array ? 255 : a.array instanceof Int8Array ? 127 : a.array instanceof Int16Array ? 32767 : 65535) : a.array[i]))) }); }
if (geo.index) await fetch('/_/save?name=car-index.bin', { method: 'POST', body: new Uint32Array(geo.index.array) });
const CM = c.A.clone().premultiply(c.o.matrixWorld);
hide(cars, true); hide(pick(-38.2, -5.8, n => /car|tint|blobRect/.test(n), 1.2), true);   // that one, and the one half out of the picture
const TREES = { yellow: [-21.4, -8.9], pink: [-34.2, 6.5], green: [-21.4, 6.5] }, trees = {};
for (const k in TREES) { trees[k] = pick(...TREES[k], n => /^(trunk|crown)N?$/.test(n), 1.5); hide(trees[k], true); }
// beams, dust and other glowing things in the air are not part of the street
W.scene.children.forEach(o => { if ((o.isMesh || o.isGroup) && o.visible) { const n = o.isMesh && names.get(o.material); if (o.isPoints || (o.isMesh && !o.isInstancedMesh && o.material.type === 'MeshBasicMaterial' && !o.material.map)) o.visible = false; } });
const beams = []; W.scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.visible && o.geometry.attributes.position) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y; if (h > 40 && w < 8 && o.material.transparent) { o.visible = false; beams.push([o.material.type, w, h]); } } if (o.isPoints) o.visible = false; });
// depth at twice the size -> how much of each pixel this layer covers + the distance (as 0.5 / metres, 24 bits)
const w = R.domElement.width, h = R.domElement.height, mk = () => new THREE.WebGLRenderTarget(w * 2, h * 2, { depthTexture: Object.assign(new THREE.DepthTexture(w * 2, h * 2, THREE.UnsignedIntType), { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }) });
let prev = mk(), cur = mk(); const out = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene();
const q = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, s: { value: new THREE.Vector2(0.25 / w, 0.25 / h) }, nf: { value: new THREE.Vector2(cam.near, cam.far) }, first: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `precision highp float; varying vec2 u; uniform sampler2D a, b; uniform vec2 s, nf; uniform float first;
  float inv(float d) { return d >= .9999999 ? 0. : (nf.y - d * (nf.y - nf.x)) / (nf.x * nf.y); }
  void main() { float c = 0., z = 0.; for (int i = 0; i < 4; i++) { vec2 o = u + s * vec2(i == 0 || i == 2 ? -1. : 1., i < 2 ? -1. : 1.); float n = inv(texture2D(a, o).x), p = first > .5 ? 0. : inv(texture2D(b, o).x); if (n > p * 1.002 + 1e-6) { c += .25; z = max(z, n); } }
    float e = clamp(z * .5, 0., .999999) * 255.; vec3 k; k.x = floor(e); e = (e - k.x) * 255.; k.y = floor(e); k.z = floor((e - k.y) * 255.); gl_FragColor = vec4(k / 255., c); }`, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), q));
async function layer(name, first) {
  LS.draw(); await LS.save(LS.grab(w, h), name + '.png');
  const bg = W.scene.background; W.scene.background = null; R.setRenderTarget(cur); R.clear(); R.render(W.scene, cam);
  q.uniforms.a.value = cur.depthTexture; q.uniforms.b.value = prev.depthTexture; q.uniforms.first.value = first ? 1 : 0; R.setRenderTarget(out); R.render(sc, oc);
  const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(out, 0, 0, w, h, px); R.setRenderTarget(null); W.scene.background = bg; await fetch('/_/save?name=' + name + '.depth', { method: 'POST', body: px });
}
const mats = new Set(); W.scene.traverse(o => { if (o.isInstancedMesh && !/^blob/.test(names.get(o.material) || '') && (o.parent !== W.scene || /trunkN|crownN|car/.test(names.get(o.material) || ''))) mats.add(o.material); });
const skyOnly = []; const show = v => mats.forEach(t => { t.colorWrite = t.depthWrite = v; });
show(false); await layer('base', true); show(true); [prev, cur] = [cur, prev]; await layer('mid');
const full = prev; [prev, cur] = [cur, prev];
for (const k in trees) { hide(trees[k], false); await layer(k); hide(trees[k], true); }   // each against the street without it (prev stays)
W.scene.children.forEach(o => { if (o.visible && !o.isLight && !(o.isMesh && o.material.type === 'ShaderMaterial')) { o.visible = false; skyOnly.push(o); } }); LS.draw(); await LS.save(LS.grab(w, h), 'sky.png');
const lights = []; W.scene.traverse(o => { if (o.isLight && o.intensity > 0) lights.push([o.type, o.color.getHex(), o.groundColor ? o.groundColor.getHex() : 0, o.intensity, o.target ? o.position.clone().sub(o.target.position).normalize().toArray() : []]); });
const info = { size: [w, h], fov: cam.fov, aspect: cam.aspect, near: cam.near, eye: [eye[0] - O.x, eye[1] - O.y, eye[2] - O.z], quat: cam.quaternion.toArray(), yaw, h: H, lights, car: { attrs, index: geo.index ? geo.index.count : 0, color: col.toArray(), matrix: CM.premultiply(new THREE.Matrix4().makeTranslation(-O.x, -O.y, -O.z)).toArray(), mat: { type: c.o.material.type, rough: c.o.material.roughness, metal: c.o.material.metalness, map: !!c.o.material.map } }, counts: Object.fromEntries(Object.entries(trees).map(([k, v]) => [k, v.length])), cars: cars.length, beams };
await fetch('/_/save?name=info.json', { method: 'POST', body: JSON.stringify(info) });
return JSON.stringify(info);
