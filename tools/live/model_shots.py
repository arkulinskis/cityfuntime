"""Showroom: any model of the game on a grey floor in the game's own light, one close picture each and a contact sheet.

    CFT_GPU=1 python -I tools/live/model_shots.py OUTDIR ITEM[,ITEM...] [--old] [--turn=DEG] [--clip=walk]

ITEM  dex:squirrel    a creature (critterModel)            decor:gnome      a decor piece        prop:rake   what a hand holds
      mon:brute    a figment (mon:slime/pinkblob = one of its models)
      shield:pan      an off-hand shield                   ride:bike        a vehicle            animal:dog  a street animal
      piece:name      a piece of a pack (mod-*.glb)        js:EXPR          any expression that gives an Object3D (G, W, D, THREE at hand; no commas)
--old = with ?nomodels=1: the simple shapes, to compare. --clip: idle, walk, run for creatures. INFO lines: size (m) and triangles.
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
sys.path.insert(0, str(HERE.parent))
import harness  # noqa: E402
import slots  # noqa: E402

SET = r"""(async () => { const G = window.__cft, W = G.W, D = G.D, THREE = W.THREE; G.ui.closeAll(); window.CFT_TEST = { norender: true, calm: true }; G.save.m['c1-couch'] = { s: 'done', done: 1 }; G.save.clock = 11; G.save.settings.colour = false; if (G.color) G.color.apply('snap'); W.teleport(0, 0); G.stepSim(2);
  for (let i = 0; i < 60 && !(W.packsReady && W.packsReady()) && !OLD; i++) await new Promise(r => setTimeout(r, 100));
  if (!OLD && W.latePacks) { W.latePacks(); for (let i = 0; i < 40 && !W.packsReady(true); i++) await new Promise(r => setTimeout(r, 100)); }
  const y = W.groundAt(0, 0) + 60, floor = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 0.2, 48), new THREE.MeshLambertMaterial({ color: 0x5f646b })); floor.position.set(45, y - 0.1, 45); floor.receiveShadow = true; W.scene.add(floor);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 40, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0x74828f, side: THREE.BackSide, fog: false })); back.position.set(45, y + 10, 45); W.scene.add(back);
  window.__room = { y, o: null, OLD }; const st = document.createElement('style'); st.textContent = '.cft-hud,.cft-pin,[class*="cft-way"],[class*="cft-mark"]{display:none!important}'; document.head.appendChild(st); for (const e of W.renderer.domElement.parentElement.children) if (e !== W.renderer.domElement) e.style.display = 'none'; W.avatar.visible = false; return 'ok'; })()"""
ITEM = r"""(async () => { const G = window.__cft, W = G.W, D = G.D, THREE = W.THREE, R = window.__room, item = ITEMS, i = item.indexOf(':'), kind = item.slice(0, i), id = item.slice(i + 1); if (R.o) W.scene.remove(R.o);
  let o; if (kind === 'dex') { o = G.chaos.model(id); if (!R.OLD) for (let k = 0; k < 50 && !o.userData.mm; k++) await new Promise(r => setTimeout(r, 100)); }
  else if (kind === 'mon') { const [k, n] = id.split('/'); W.needMonster(k); for (let q = 0; q < 80 && !(n ? W.monModels[n] : W.monsterReady(k)); q++) await new Promise(r => setTimeout(r, 100)); for (let q = 0; q < 40; q++) { o = W.monster(k); if (!n || ((o.userData.mm || o.userData.model || {}).name === n)) break; } }
  else if (kind === 'decor') o = W.decorMesh(id); else if (kind === 'prop') o = W.propMesh(id); else if (kind === 'shield') o = W.shieldMesh(id, 0x38bdf8); else if (kind === 'ride') o = W.vehicle(id); else if (kind === 'animal') { o = W.animal(id); await new Promise(r => setTimeout(r, 1500)); }
  else if (kind === 'piece') { const m = new W.Merge(); m.box(0.1, 0.1, 0.1, 0xff00ff, 0, 0.05, 0); o = W.usePiece(m.mesh(), id, 0xe8453c); } else o = eval(id);
  const g = new THREE.Group(); g.add(o); o.updateMatrixWorld(true); const mm = o.userData && (o.userData.mm || o.userData.model); if (mm && mm.acts) { const a = mm.acts[CLIP] || mm.acts.idle; for (const k in mm.acts) mm.acts[k].stop(); a.reset().play(); mm.mixer.update(a.getClip().duration * 0.3); }
  const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); o.position.sub(new THREE.Vector3(c.x, b.min.y, c.z)); g.position.set(45, R.y, 45); g.rotation.y = Math.PI + TURN * Math.PI / 180; W.scene.add(g); R.o = g;
  let t = 0; o.traverse(q => { if (q.isMesh && q.visible) t += (q.geometry.index ? q.geometry.index.count : q.geometry.attributes.position.count) / 3 * (q.count != null && q.isInstancedMesh ? q.count : 1); });
  const r = Math.max(s.y, Math.hypot(s.x, s.z) * 0.8, 0.12), d = r * 1.75; W.cine = { pos: { x: 45, y: R.y + s.y * 0.5 + d * 0.3, z: 45 + Math.min(d, 18) }, look: { x: 45, y: R.y + s.y * 0.48, z: 45 }, fov: 42 }; window.CFT_TEST.norender = false; return 'INFO ' + item + ' ' + [s.x, s.y, s.z].map(v => v.toFixed(2)).join(' x ') + ' m, ' + Math.round(t) + ' triangles'; })()"""


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flag = {a.split("=")[0][2:]: (a.split("=", 1) + [""])[1] for a in sys.argv[1:] if a.startswith("--")}
    out, items = pathlib.Path(args[0]).resolve(), args[1].split(",")
    out.mkdir(parents=True, exist_ok=True)
    server = harness.serve(0)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    old = "old" in flag
    steps = [{"waitFor": "document.querySelector('.cft-start-form')", "timeout": 60000},
             {"eval": "(() => { const f = document.querySelector('.cft-start-form'); f.elements.name.value = 'Tester'; f.elements.q.value = '45.5262,-73.5695'; f.requestSubmit(); return true; })()"},
             {"waitFor": "window.__cft && window.__cft.state() === 'play'", "timeout": 180000}, {"wait": 1500}, {"eval": SET.replace("OLD", "true" if old else "false").replace("{ y, o: null, " + ("true" if old else "false") + " }", "{ y, o: null, OLD: " + ("true" if old else "false") + " }")}]
    names = []
    for k, it in enumerate(items):
        n = "%02d-%s%s" % (k, "".join(c if c.isalnum() else "-" for c in it)[:40], "-old" if old else "")
        names.append(n)
        steps += [{"eval": ITEM.replace("ITEMS", json.dumps(it)).replace("CLIP", json.dumps(flag.get("clip") or "idle")).replace("TURN", str(float(flag.get("turn") or -32)))}, {"wait": 900}, {"shot": n}]
    sf = out / "steps.json"
    sf.write_text(json.dumps(steps), encoding="utf-8")
    env = dict(os.environ, WINDOW=os.environ.get("WINDOW", "760,640"))
    r = subprocess.run(["node", str(HERE / "gldrive.mjs"), "http://127.0.0.1:%d/?fresh=1&music=0&nointro=1&noperf=1%s" % (port, "&nomodels=1" if old else ""), str(sf), str(out)],
                       capture_output=True, text=True, env=env, encoding="utf-8", errors="replace", timeout=900)
    server.shutdown()
    for line in r.stdout.splitlines():
        if "INFO" in line or any(k in line for k in ("EXCEPTION", "TIMEOUT", "EVAL ERROR", "driver error")):
            print(line)
    pics = [p for p in (out / (n + ".png") for n in names) if p.exists()]
    if len(pics) > 1:   # the contact sheet
        cols = min(4, len(pics))
        lay = "|".join("%s_%s" % ("+".join(["w0"] * (i % cols)) or "0", "+".join(["h0"] * (i // cols)) or "0") for i in range(len(pics)))
        f = "".join("[%d]scale=480:-2[v%d];" % (i, i) for i in range(len(pics))) + "".join("[v%d]" % i for i in range(len(pics))) + "xstack=inputs=%d:layout=%s:fill=gray" % (len(pics), lay)
        sheet = out / ("sheet%s.png" % ("-old" if old else ""))
        q = subprocess.run(["ffmpeg", "-y", "-v", "error"] + [x for p in pics for x in ("-i", str(p))] + ["-filter_complex", f, "-frames:v", "1", str(sheet)], capture_output=True, text=True)
        print("sheet:", sheet if not q.returncode else q.stderr[-300:])
    print("pictures:", out)


if __name__ == "__main__":
    with slots.take("browser", 3):   # several of us may be at it (3 windows on this PC, like game_test.py)
        main()
