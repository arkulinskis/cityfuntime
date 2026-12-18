// Bake random Little Hero App children into theme/assets/babies.glb (the baby minions, cft-babies.js).
//   node tools/babies/bake.mjs [count=12] [lhb folder=../little-hero-books-components]
// Uses the Little Hero App's own 3D engine and hero kit (its tools/3d/node_modules: three r171, esbuild, gltf-transform)
// in headless Chrome with a real GPU (its tools/live/drive.mjs), then welds + quantizes the result with gltf-transform.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawnSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), cft = path.resolve(here, '../..');
const n = +(process.argv[2] || 12), lhb = path.resolve(process.argv[3] || path.join(cft, '../little-hero-books-components'));
const mods = path.join(lhb, 'tools/3d/node_modules'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cft-babies-'));
const { build } = createRequire(path.join(mods, 'x.js'))('esbuild');
await build({ entryPoints: [path.join(here, 'entry.js')], bundle: true, minify: true, format: 'iife', globalName: 'LH_THREE', target: 'es2019',
  nodePaths: [mods], outfile: path.join(tmp, 'three-bake.js'), legalComments: 'none', footer: { js: 'window.LH_THREE=LH_THREE;' } });
const raw = path.join(tmp, 'babies-raw.glb');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (q.method === 'POST' && u === '/save/babies.glb') { const b = []; q.on('data', d => b.push(d)); q.on('end', () => { fs.writeFileSync(raw, Buffer.concat(b)); s.end('ok'); }); return; }
  const f = u.startsWith('/lh/') ? path.join(lhb, u.slice(4)) : u.startsWith('/bundle/') ? path.join(tmp, u.slice(8)) : u.startsWith('/babies/') ? path.join(here, u.slice(8)) : null;
  if (!f || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const out = path.join(tmp, 'drive');
fs.writeFileSync(path.join(tmp, 's.json'), JSON.stringify([{ waitFor: 'window.READY3D', timeout: 60000 }, { eval: `window.bakeAll(${n})` }]));
const p = spawn('node', [path.join(lhb, 'tools/live/drive.mjs'), `http://127.0.0.1:${srv.address().port}/babies/bake.html`, path.join(tmp, 's.json'), out],
  { env: { ...process.env, GL: '1', WINDOW: '800,600' }, stdio: 'inherit' });
await new Promise(r => p.on('exit', r));
srv.close();
if (!fs.existsSync(raw)) { console.error('no GLB came back; see', out); process.exit(1); }
const dest = path.join(cft, 'theme/assets/babies.glb'), cli = path.join(mods, '@gltf-transform/cli/bin/cli.js');
const step = (...a) => { const r = spawnSync('node', [cli, ...a], { stdio: 'inherit' }); if (r.status) process.exit(r.status); };
step('weld', raw, path.join(tmp, 'w.glb'));
step('simplify', path.join(tmp, 'w.glb'), path.join(tmp, 's.glb'), '--ratio', '0.35', '--error', '0.004');   // half-size people: a third of the triangles is plenty
step('quantize', path.join(tmp, 's.glb'), dest);   // KHR_mesh_quantization: three r149's GLTFLoader reads it without a decoder
console.log('wrote', dest, fs.statSync(dest).size, 'bytes');
