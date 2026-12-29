"""The new models out in a real street: every Dex creature walking, the decor of a park and a street, and what it costs.

    CFT_GPU=1 [QUERY="&nomodels=1"] python -I tools/live/street_models.py OUTDIR

Pictures: dex-a/b/c (creatures walking towards you), park, street. INFO: frame ms, triangles, draw calls. nomodels=1 = the old shapes.
"""
import json
import os
import pathlib
import subprocess
import sys
import threading

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import harness  # noqa: E402

INIT = """(async () => { const NOM = /nomodels=1/.test(location.search); const G = window.__cft, W = G.W, s = G.save; G.ui.closeAll(); window.CFT_TEST = { norender: true, calm: true }; s.m['c1-couch'] = { s: 'done', done: 1 }; s.settings.colour = false; if (G.color) G.color.apply('snap'); s.clock = 11; W.teleport(0, 0); G.stepSim(1);
  for (let k = 0; k < 200; k++) { W.pumpAt(0, 0, 200); const c = W.groundCheck(0, 0, 230); if (c.subs && !c.unbuilt && (NOM || !W.packsReady || W.packsReady())) break; await new Promise(r => setTimeout(r, 100)); }
  const st = document.createElement('style'); st.textContent = '* { visibility: hidden !important; } canvas.shot-world { visibility: visible !important; }'; document.head.append(st); W.renderer.domElement.classList.add('shot-world'); return 'ok'; })()"""
DEX = """(async () => { const G = window.__cft, W = G.W, THREE = W.THREE, D = G.D.CHAOS, ids = (D.CRITTERS || []).concat(D.ROTS || D.ROT || D.BRAINROT || []).map(c => c.id), part = ids.slice(%d, %d); (window.__sh || []).forEach(o => W.scene.remove(o)); const list = window.__sh = [];
  const w = W.nearestWalk(0, 0, 200) || { x: 0, z: 0 }; let yaw = 0, best = 0; for (let a = 0; a < 24; a++) { const t = a * Math.PI / 12; let d = 0; while (d < 26 && W.clearAt(w.x + Math.sin(t) * d, w.z + Math.cos(t) * d, 1.2)) d++; if (d > best) { best = d; yaw = t; } }
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx; W.teleport(w.x - fx * 12, w.z - fz * 12); W.avatar.visible = false; G.stepSim(5);
  for (let i = 0; i < part.length; i++) { const o = G.chaos.model(part[i]), a = (i - (part.length - 1) / 2) * 1.9, x = w.x + fx * (6.5 + (i & 1) * 1.6) + rx * a, z = w.z + fz * (6.5 + (i & 1) * 1.6) + rz * a; o.position.set(x, W.groundAt(x, z) + 0.05, z); o.rotation.y = yaw + 0.35; W.scene.add(o); list.push(o); }
  for (let k = 0; k < (/nomodels=1/.test(location.search) ? 0 : 60) && list.some(o => !o.userData.mm); k++) await new Promise(r => setTimeout(r, 100)); for (let i = 0; i < 25; i++) list.forEach(o => o.userData.mm && W.creatureStep(o.userData.mm, 0.03, 1.2));
  const g = W.groundAt(w.x, w.z); W.cine = { pos: { x: w.x, y: g + 1.7, z: w.z }, look: { x: w.x + fx * 7, y: g + 0.8, z: w.z + fz * 7 }, fov: 62 }; window.CFT_TEST.norender = false; return 'INFO dex ' + part.join(' ') + ' sculpted ' + list.filter(o => o.userData.mm).length; })()"""
PLACE = """(async () => { const G = window.__cft, W = G.W; (window.__sh || []).forEach(o => W.scene.remove(o)); window.__sh = []; W.cine = null; let b = null, bn = -1; const pr = W.allDecor ? W.allDecor() : [];
  const cnt = {}; for (const s of W.subsNear(0, 0, 200)) for (const k in s.decor || {}) { const l = s.decor[k]; if (/flag|chalk|float|reed|lil/.test(k)) continue; for (let i = 0; i < l.length; i += 5) pr.push([l[i], l[i + 1], k]); }
  for (const q of pr) { const set = new Set(); let n = 0; for (const r of pr) if (Math.hypot(q[0] - r[0], q[1] - r[1]) < 16) { set.add(r[2]); n++; } const park = %s; const v = set.size * 3 + Math.min(n, 12); if (v > bn && (W.streetAt && Math.hypot(q[0], q[1]) < 170) && (park === (Math.hypot(q[0], q[1]) > 70))) { bn = v; b = q; } } if (!b) return 'none';
  let e = null; for (let a = 0; a < 16; a++) for (const d of [9, 7, 12]) { const x = b[0] + Math.cos(a * 0.393) * d, z = b[1] + Math.sin(a * 0.393) * d; let ok = W.clearAt(x, z, 0.6); for (let t = 0.15; ok && t < 0.8; t += 0.1) ok = !W.heightAt(x + (b[0] - x) * t, z + (b[1] - z) * t); if (ok && !e) e = { x, z }; } if (!e) e = { x: b[0] + 9, z: b[1] };
  W.teleport(e.x, e.z); W.avatar.visible = false; G.stepSim(4); const g = W.groundAt(e.x, e.z); W.cine = { pos: { x: e.x, y: g + 2.3, z: e.z }, look: { x: b[0], y: W.groundAt(b[0], b[1]) + 0.8, z: b[1] }, fov: 62 }; window.CFT_TEST.norender = false; return 'INFO at ' + b + ' score ' + bn; })()"""
COST = """(async () => { const W = window.__cft.W, gl = W.renderer.getContext(), px = new Uint8Array(4), t = []; for (let i = 0; i < 15; i++) { const a = performance.now(); W.frame(0.016, { budget: 0, render: true }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); } t.sort((a, b) => a - b); return 'INFO frame ' + t[7].toFixed(1) + ' ms ' + JSON.stringify(W.renderInfo ? W.renderInfo() : {}).slice(0, 300); })()"""

if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    server = harness.serve(0)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    steps = [{"waitFor": "document.querySelector('.cft-start-form')", "timeout": 60000},
             {"eval": "(() => { const f = document.querySelector('.cft-start-form'); f.elements.name.value = 'Tester'; f.elements.q.value = '%s'; f.requestSubmit(); return true; })()" % os.environ.get("CFT_START", "45.5265,-73.5715")},
             {"waitFor": "window.__cft && window.__cft.state() === 'play'", "timeout": 180000}, {"wait": 800},
             {"waitFor": "window.__cft.W.groundTextures === true", "timeout": 60000}, {"eval": INIT}]
    for n, js in [("dex-a", DEX % (0, 7)), ("dex-b", DEX % (7, 14)), ("dex-c", DEX % (14, 21)), ("street", PLACE % "false"), ("park", PLACE % "true")]:
        steps += [{"eval": js}, {"wait": 900}, {"shot": n}] + ([{"eval": COST}] if n in ("street", "park", "dex-a") else [])
    sf = out / "steps.json"
    sf.write_text(json.dumps(steps), encoding="utf-8")
    r = subprocess.run(["node", str(HERE / "gldrive.mjs"), "http://127.0.0.1:%d/?fresh=1&music=0&nointro=1&noperf=1%s" % (server.server_address[1], os.environ.get("QUERY", "")), str(sf), str(out)],
                       capture_output=True, text=True, env=dict(os.environ, WINDOW=os.environ.get("WINDOW", "1280,720")), encoding="utf-8", errors="replace", timeout=300)
    server.shutdown()
    for line in r.stdout.splitlines():
        if any(k in line for k in ("INFO", "EXCEPTION", "TIMEOUT", "ERROR", "none")):
            print(line[:500])
    print("pictures:", out)
