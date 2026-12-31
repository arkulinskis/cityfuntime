/* City Fun Time: inside a building (2026-12-29, the user: "this is the first time we are doing an inside the building experience so you might
   want to set up some stuff"). A room is its own small 3D scene, drawn by the game's renderer instead of the city. While you are inside, the
   city sleeps: no clock, no figments, no traffic, nothing to miss. Rooms: the cinema (cft-cinema.js), your homes (cft-home.js).
     G.inside = CFTInside.attach(G)     G.inside.on   a room is open (cft-game.js frame() then calls G.inside.frame and nothing else)
     await G.inside.enter(room)         fades out, builds, fades in; resolves with room.result once you are back on the street
     G.inside.leave()                   fades out, puts everything back
   A room = { name, html (its own buttons, inside the overlay), cls, build(kit), tick(dt), key(e) -> true when it used the key, close() }
   kit = { THREE, scene, camera, ov (the overlay), el, cover(on, text), parts, rbox, ...helpers below }
     kit.parts()                        collects shapes into ONE mesh: .add(geometry, colour, x, y, z, rx, ry, rz), .mesh(material)
     kit.rbox(w, h, d, r)               a box with round edges, centred
     kit.canvasTex(w, h, paint)         a drawn picture as a texture
     kit.people                         a group in which 1 unit = 1 real metre for people (on the street they are drawn at W.CHAR_K)
     kit.seat(figure, x, y, z, yaw)     puts somebody there; kit.me() = you, borrowed from the street and given back at the end
   Colours: the game draws in display colours (no sRGB step), so a film or a photo on a MeshBasicMaterial looks exactly as it is.
   Rooms use MeshLambertMaterial; the city's own light tricks (sun rim, clouds, street lamps, wet, the grey city) are off in here.
   Test: tools/live/cinematest.js (--cinema). */
(function () {
'use strict';
const sleep = ms => new Promise(r => setTimeout(r, ms)), frameOnce = () => new Promise(r => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
function attach(G) {
  const W = G.W, U = G.ui, THREE = W.THREE, R = W.renderer, I = { on: false, room: null, frames: 0 };
  let alive = true, K = null, ended = null, rt = null, size = new THREE.Vector2(), light0 = null, going = false;
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene();
  const last = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 u; uniform sampler2D t; void main() { vec3 c = texture2D(t, u).rgb; float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5; gl_FragColor = vec4(c + n / 255.0, 1.0); }' });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), last); quad.frustumCulled = false; quadScene.add(quad);

  // ------------------------------------------------------------------ shapes
  function rbox(w, h, d, r) {
    r = Math.min(r == null ? 0.03 : r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001); const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 1 });
    g.translate(0, 0, -(d - 2 * r) / 2); return g;
  }
  function parts() {
    const P = [], N = [], C = [], UV = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color(), nm = new THREE.Matrix3();
    const o = {
      add(geo, color, x, y, z, rx, ry, rz, shade) {   // shade(x, y, z) 0..1: painted shadow, e.g. darker towards the floor
        const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; if (!n) g.computeVertexNormals();
        q.setFromEuler(e.set(rx || 0, ry || 0, rz || 0)); m.compose(v.set(x || 0, y || 0, z || 0), q, one); nm.getNormalMatrix(m); const nn = g.attributes.normal;
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); col.set(color); const k = shade ? shade(v.x, v.y, v.z) : 1; C.push(col.r * k, col.g * k, col.b * k);
          v.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); UV.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
        }
        return o;
      },
      geo() { const g = new THREE.BufferGeometry(), F = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); F('position', P, 3); F('normal', N, 3); F('color', C, 3); F('uv', UV, 2); g.computeBoundingSphere(); return g; },
      mesh(mat) { return new THREE.Mesh(o.geo(), mat || new THREE.MeshLambertMaterial({ vertexColors: true })); },
    };
    return o;
  }
  function canvasTex(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); paint(g, w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); t.userData = { g, paint: p => { p(g, w, h); t.needsUpdate = true; } }; return t; }

  // ------------------------------------------------------------------ you, borrowed from the street
  let mine = null;
  function me() {
    if (mine) return mine.b;
    const b = W.myBody(), u = b && b.userData; if (!b) return null;
    mine = { b, parent: b.parent, pos: b.position.clone(), rot: b.rotation.clone(), vis: b.visible, hid: [] };
    for (const s of ['handR', 'handL']) if (u[s]) for (const c of u[s].children) if (c.visible) { c.visible = false; mine.hid.push(c); }   // no bat at the cinema
    if (u.shield && u.shield.visible) { u.shield.visible = false; mine.hid.push(u.shield); }
    return b;
  }
  function giveBack() {
    if (!mine) return; const { b, parent, pos, rot, vis, hid } = mine; mine = null;
    for (const c of hid) c.visible = true;
    parent.add(b); b.position.copy(pos); b.rotation.copy(rot); b.visible = vis; b.userData.poseKey = undefined; b.userData.blendFrom = null; W.animate(b, 0, 0, null);
  }

  // ------------------------------------------------------------------ in and out
  I.enter = async function (room) {
    if (I.on || going || !alive) return null;
    going = true;
    const html = '<div class="cft-in ' + (room.cls || '') + '">' + (room.html || '') + '<div class="cft-in-cover" data-cover><span data-covert></span></div></div>';
    const ov = U.overlay(html, 'cft-in-wrap'), el = ov.el, cov = el.querySelector('[data-cover]');
    const cover = (on, text) => { cov.classList.toggle('on', !!on); el.querySelector('[data-covert]').textContent = text || ''; };
    const key = e => { if (!U.isTop(ov) || !I.room) return; if (/^(INPUT)$/.test(e.target.tagName || '') && e.code !== 'Escape') return; if (room.key && room.key(e)) { e.preventDefault(); e.stopPropagation(); } };
    void cov.offsetWidth; cover(true, room.name); U.cineMode(true); G.rt.busy = true;
    document.addEventListener('keydown', key, true);
    if (window.ArkMusic && !room.music) window.ArkMusic.pause();   // room.music: at home it plays on
    if (G.learn) G.learn.tick(0.01);   // a lesson waits outside
    await sleep(I.quick ? 0 : 480);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80); scene.background = new THREE.Color(0x050308);
    const people = new THREE.Group(); people.scale.setScalar(1 / W.CHAR_K); scene.add(people);
    const figs = new Set();
    K = { THREE, scene, camera, ov, el, cover, parts, rbox, canvasTex, people, figs, me,
      seat(f, x, y, z, yaw) { people.add(f); f.position.set(x * W.CHAR_K, y * W.CHAR_K, z * W.CHAR_K); f.rotation.set(0, yaw || 0, 0); figs.add(f); return f; } };
    I.room = room; let failed = null;
    try { room.build(K); } catch (e) { failed = e; console.warn('[cft] inside', e); }
    const done = new Promise(r => { ended = r; });
    I.key = key; I.on = true; going = false;
    if (failed) { I.leave(); return done; }
    // the shaders of a new room are built behind the cover, not in front of you
    try { W.insideLights(true); R.compile(scene, camera); } catch (e) { /* they are built when first drawn */ } finally { W.insideLights(false); }
    const t0 = performance.now(); let n = 0;
    while (alive && I.room === room && (n < 3 || (room.ready && !room.ready() && performance.now() - t0 < 7000))) { await frameOnce(); n = I.frames; if (performance.now() - t0 > 9000) break; }
    if (I.room === room) cover(false);
    return done;
  };
  I.leave = async function () {
    if (!I.on || going) return; going = true; const room = I.room, k = K;
    if (room.stop) room.stop();
    k.cover(true, ''); await sleep(I.quick ? 0 : 480);
    try { if (room.close) room.close(); } catch (e) { console.warn('[cft] inside close', e); }
    const you = mine && mine.b; giveBack(); I.on = false; I.room = null; K = null; if (G.payback) G.payback.outside();
    document.removeEventListener('keydown', I.key, true);
    k.scene.traverse(o => { if (o.userData && o.userData.shared) return; if (figOf(o, k.people)) return; if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); } });
    for (const f of k.figs) if (f !== you && f.parent) { f.parent.remove(f); W.removeObj(f); }
    if (rt) { rt.dispose(); rt = null; }
    U.cineMode(false); G.rt.busy = false; G.rt.last = performance.now();
    if (window.ArkMusic && !room.music) window.ArkMusic.resume();
    await sleep(I.quick ? 0 : 60); k.cover(false); if (!I.quick) await sleep(260);
    k.ov.close(); going = false; const r = ended; ended = null; if (r) r(room.result);
  };
  const figOf = (o, people) => { for (let p = o; p; p = p.parent) if (p === people) return true; return false; };   // people's shapes and pictures are shared with the street

  // ------------------------------------------------------------------ every frame
  I.frame = function (dt) {
    const k = K, room = I.room; if (!k || !room) return;
    if (G.city) G.city.tick(dt, true);
    if (room.tick) room.tick(dt);
    if (!I.on || K !== k) return;
    R.getDrawingBufferSize(size); const w = Math.max(1, size.x), h = Math.max(1, size.y);
    if (k.camera.aspect !== w / h) { k.camera.aspect = w / h; k.camera.updateProjectionMatrix(); }
    if (window.CFT_TEST && window.CFT_TEST.norender) { I.frames++; return; }
    if (R.capabilities.isWebGL2 && !rt) rt = new THREE.WebGLRenderTarget(w, h, { samples: R.shadowMap.enabled ? 4 : 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    if (rt && (rt.width !== w || rt.height !== h)) rt.setSize(w, h);
    k.camera.updateMatrixWorld(); k.scene.updateMatrixWorld();
    W.insideLights(true);
    try {
      for (const f of k.figs) if (f.visible && f.parent) W.syncOne(f, dt);
      R.setRenderTarget(rt); R.clear(); R.render(k.scene, k.camera);
      if (rt) { last.uniforms.t.value = rt.texture; R.setRenderTarget(null); R.render(quadScene, quadCam); }
    } finally { R.setRenderTarget(null); W.insideLights(false); }
    I.frames++;
  };
  I.kit = () => K; I.rbox = rbox; I.canvasTex = canvasTex; I.parts = parts;
  I.destroy = () => { alive = false; if (I.on) { try { if (I.room.stop) I.room.stop(); if (I.room.close) I.room.close(); } catch (e) { /* leaving anyway */ } document.removeEventListener('keydown', I.key, true); I.on = false; I.room = null; } if (rt) rt.dispose(); quad.geometry.dispose(); last.dispose(); };
  return I;
}
window.CFTInside = { attach };
})();
