/* Runs inside bake.html (tools/babies/bake.mjs): builds random Little Hero App children with its own 3D engine
   (LH.l3d.hero.build) and bakes each one into six rigid parts City Fun Time can animate cheaply:
   body, head (pivot at the neck), armL, armR (pivot at the shoulder), legL, legR (pivot at the hip; the shoes ride on
   the leg). Every part is ONE mesh with vertex colours (the material colours), so a baby costs six draw calls.
   Node "baby_<i>": scale = 1 / height (the baby is 1 unit tall), facing +z as in the Little Hero App (the game turns it).
   window.bakeAll(n) -> posts the GLB to /save/babies.glb. */
(function () {
  'use strict';
  var L = LH.l3d, T = L.T;

  function floatAttr(a) {   // quantized / interleaved / normalized -> plain Float32 (readable through getX)
    var n = a.count, s = a.itemSize, out = new Float32Array(n * s);
    for (var i = 0; i < n; i++) for (var k = 0; k < s; k++) out[i * s + k] = a.getComponent ? a.getComponent(i, k) : [a.getX(i), a.getY(i), a.getZ(i), a.getW && a.getW(i)][k];
    return new T.BufferAttribute(out, s);
  }
  function piece(mesh, rel, color) {
    var src = mesh.geometry, g = new T.BufferGeometry();
    g.setAttribute('position', floatAttr(src.attributes.position));
    if (src.attributes.normal) g.setAttribute('normal', floatAttr(src.attributes.normal)); else g.computeVertexNormals();
    if (src.index) g.setIndex(Array.from(src.index.array)); else { var ix = []; for (var i = 0; i < g.attributes.position.count; i++) ix.push(i); g.setIndex(ix); }
    if (src.drawRange && src.drawRange.count !== Infinity && src.index) g.setIndex(Array.from(src.index.array).slice(src.drawRange.start, src.drawRange.start + src.drawRange.count));
    g.applyMatrix4(rel);
    var c = new Float32Array(g.attributes.position.count * 3);
    for (var j = 0; j < c.length; j += 3) { c[j] = color[0]; c[j + 1] = color[1]; c[j + 2] = color[2]; }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    return g;
  }
  function colorOf(m) {
    var h = m.color ? m.color.getHex() : 0xff00ff;   // sRGB: the game draws in display colours
    return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
  }
  // every visible mesh under o (skipping hidden moods), with its matrix relative to root
  function meshes(o, out) {
    if (!o.visible) return out;
    if (o.isMesh && o.geometry && o.geometry.attributes.position) out.push(o);
    o.children.forEach(function (c) { meshes(c, out); });
    return out;
  }
  function bakeOne(look, idx) {
    var c = L.hero.build(look, { pose: 'stand', mood: 'happy' });
    c.walk(0, 0);
    c.obj.updateMatrixWorld(true);
    var B = c.B, hip = -B.hip, sh = -B.sh, w = B.bw / 2;
    var box = new T.Box3().setFromObject(c.obj), H = box.max.y - Math.min(0, box.min.y);
    var parts = { body: [], head: [], armL: [], armR: [], legL: [], legR: [] };
    var pivot = {
      body: new T.Vector3(0, 0, 0), head: c.head.getWorldPosition(new T.Vector3()),
      armL: new T.Vector3(-(w - 8), sh - 16, 0), armR: new T.Vector3(w - 8, sh - 16, 0),
      legL: new T.Vector3(-B.legx, hip + 6, 0), legR: new T.Vector3(B.legx, hip + 6, 0)
    };
    var handSet = new Set(c.hands);
    var tmp = new T.Box3(), ctr = new T.Vector3();
    c.obj.children.forEach(function (ch, k) {
      var list = meshes(ch, []);
      if (!list.length) return;
      var which;
      if (ch === c.head) which = 'head';
      else if (k === 0) which = 'body';
      else {
        tmp.setFromObject(ch); tmp.getCenter(ctr);
        var side = ctr.x < 0 ? 'L' : 'R';
        if (handSet.has(ch)) which = 'arm' + side;
        else which = (tmp.max.y < (hip + sh) / 2 + 4 ? 'leg' : 'arm') + side;
      }
      list.forEach(function (m) {
        var mats = Array.isArray(m.material) ? m.material : [m.material], mat = mats[0];
        if (!mat || (mat.transparent && mat.opacity < .9)) return;   // glass lenses: left out
        var rel = new T.Matrix4().makeTranslation(-pivot[which].x, -pivot[which].y, -pivot[which].z).multiply(m.matrixWorld);
        parts[which].push(piece(m, rel, colorOf(mat)));
      });
    });
    var root = new T.Group(); root.name = 'baby_' + idx;
    root.scale.setScalar(1 / H);
    var tris = 0;
    Object.keys(parts).forEach(function (k) {
      if (!parts[k].length) return;
      var g = T.mergeGeometries(parts[k], false);
      if (!g) { console.warn('merge failed', idx, k); return; }
      g = T.mergeVertices(g, 1e-3);
      tris += g.index.count / 3;
      var mesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .6 }));
      mesh.name = k;
      var node = new T.Group(); node.name = k; node.position.copy(pivot[k]); node.add(mesh);
      root.add(node);
    });
    root.userData = { size: look.size, hair: look.hair, outfit: look.outfit, tris: tris };
    c.dispose();
    return root;
  }
  window.bakeAll = async function (n) {
    var scene = new T.Scene(), sizes = ['a1', 'toddler', 'a3', 'toddler'], info = [];
    for (var i = 0; i < n; i++) {
      var look = LH.randomLook({ size: sizes[i % sizes.length] });
      if (look.hat && ['wizard', 'nickhat'].indexOf(look.hat) >= 0) look.hat = 'none';
      var r = bakeOne(look, i);
      scene.add(r); info.push(r.userData);
    }
    var buf = await new T.GLTFExporter().parseAsync(scene, { binary: true });
    var res = await fetch('/save/babies.glb', { method: 'POST', body: buf });
    return JSON.stringify({ ok: res.ok, bytes: buf.byteLength, info: info });
  };
})();
