"""Everybody with a name, lined up in the game's own light: what they wear (cft-cast-outfits.js) and how it sits.

    CFT_GPU=1 python -I tools/live/cast_shots.py OUTDIR [--ids=rosa,kim] [--views=front,back,side,bust,bustback,walk,sit,wave,cheer,dance,phone,talk,far] [--per=4] [--plain]

Each picture is a row of --per people in one view; sheet-<view>.png puts a view's rows together. far = the light version they get from
16 m on, photographed with a long lens. --plain = without their outfits (before / after).
--ids also takes sam:bf (Sam as a man), crews (the twelve bosses) or crew:latte (one of them), body:w4 (a passer-by with that body, no outfit) and wed:rosa (that person in wedding clothes).
INFO lines: draw calls and triangles per person, for the clothes alone and for everything.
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
  const y = W.groundAt(0, 0) + 60, C = 45, floor = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 0.2, 48), new THREE.MeshLambertMaterial({ color: 0x6a6f76 })); floor.position.set(C, y - 0.1, C); floor.receiveShadow = true; W.scene.add(floor);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 60, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0x8d9aa6, side: THREE.BackSide, fog: false })); back.position.set(C, y + 10, C); W.scene.add(back);
  const st = document.createElement('style'); st.textContent = '.cft-hud,.cft-pin,[class*="cft-way"],[class*="cft-mark"]{display:none!important}'; document.head.appendChild(st); for (const e of W.renderer.domElement.parentElement.children) if (e !== W.renderer.domElement) e.style.display = 'none'; W.avatar.visible = false;
  for (const [k, b] of [['vera', 'w13'], ['coco', 'w2']]) if (!D.CAST[k]) D.CAST[k] = { n: k, body: b, look: { glasses: k === 'vera', wild: k === 'vera' ? 13 : 4, named: true } };   /* they come with the tower and the parades; until then a stand-in */
  const make = id => { const p = G.save.pref, [kind, name] = id.split(':'); if (kind === 'body') return W.person({ model: name, clothes: null, shirt: 0x3f9e8f, pants: 0x2f3e63 });
    if (kind === 'crew') return G.bossObj(D.CREWS.find(c => c.id === name));
    if (kind === 'wed') { const l = G.castLook(name); if (!l.model) W.crowdFor(l, null, { match: true, own: D.OWN_LOOK[name] }); l.outfit = 'bride'; return W.person(l); }
    if (id === 'sam:bf') G.save.pref = 'bf'; const o = G.makeCastObj(id.split(':')[0]); G.save.pref = p; return o; };
  const made = {}; let on = [], timer = 0;
  const WHO = Object.keys(D.CAST).filter(k => { const c = D.CAST[k]; return !c.animal && !c.tale && !c.me && !['snail', 'goose', 'machine'].includes(k); });
  const POSE = { walk: [1.5, null], sit: [0, 'sit'], wave: [0, 'wave'], cheer: [0, 'cheer'], dance: [0, 'dance'], phone: [0, 'phone'], talk: [0, 'talk'] };
  window.__row = async (ids, view) => {
    clearInterval(timer); on.forEach(o => { o.visible = false; o.position.y = y - 40; }); on = [];   /* out of the scene for a while = no longer animated */
    const far = view === 'far', bust = view.startsWith('bust'), n = ids.length, gap = bust ? 0.84 : 1.0;
    for (const id of ids) { const o = made[id] || (made[id] = make(id)); on.push(o); }
    on.forEach((o, i) => { o.position.set(C + (i - (n - 1) / 2) * gap, y, C); o.rotation.y = view === 'back' || view === 'bustback' ? 0 : view === 'side' || view === 'walk' ? Math.PI - 0.85 : Math.PI; o.visible = true; W.scene.add(o); });
    for (let k = 0; k < 120 && W.modelsOn() && on.some(o => o.userData.modelId && !W.hasModel(o)); k++) await new Promise(r => setTimeout(r, 100));
    const [sp, pose] = POSE[view] || [0, null]; timer = setInterval(() => on.forEach(o => W.animate(o, sp, 0.03, pose)), 30);
    const d = far ? 24 : 7.7, fov = far ? 4.7 : bust ? 8.4 : 14.4;
    W.cine = { pos: { x: C, y: y + (bust ? 1.45 : 1.2), z: C + d }, look: { x: C, y: y + (bust ? 1.37 : 1.0), z: C }, fov }; window.CFT_TEST.norender = false;
    await new Promise(r => setTimeout(r, 500));
    return 'INFO ' + view + ' ' + on.map((o, i) => { let all = 0, tri = 0, cl = 0, ct = 0; const M = o.userData.model || {}, wear = new Set((M.outfit || []).concat(M.clothes || [])); o.traverse(q => { if (!q.isMesh || !q.visible) return; for (let p = q; p && p !== o; p = p.parent) if (!p.visible) return; const t = (q.geometry.index ? q.geometry.index.count : q.geometry.attributes.position.count) / 3; all++; tri += t; if (wear.has(q)) { cl++; ct += t; } }); return ids[i] + ' ' + all + ' draws ' + Math.round(tri) + ' tris (clothes ' + cl + ', ' + Math.round(ct) + ')'; }).join(' · ');
  };
  return WHO; })()"""


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flag = {a.split("=")[0][2:]: (a.split("=", 1) + [""])[1] for a in sys.argv[1:] if a.startswith("--")}
    out = pathlib.Path(args[0]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    views, per = (flag.get("views") or "front,back,side").split(","), int(flag.get("per") or 4)
    if flag.get("ids"):
        who = flag["ids"].split(",")
        if "crews" in who:
            i = who.index("crews")
            who[i:i + 1] = ["crew:" + c for c in "pigeons latte skaterats grannies buskers squirrels spandex donuts murals dogpark influencers oldmoney".split()]
    else:   # the same list the page makes, from the data files
        js = ("import{DATA}from'./tools/engine_files.mjs';import{createRequire}from'node:module';globalThis.window={};const r=createRequire(process.cwd()+'/x.js');for(const f of DATA)r('./theme/assets/'+f);"
              "const D=window.CFT_DATA;console.log(Object.keys(D.CAST).filter(k=>{const c=D.CAST[k];return!c.animal&&!c.tale&&!c.me&&!['snail','goose','machine'].includes(k)}).join())")
        who = subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, cwd=str(HERE.parents[1]), timeout=60).stdout.strip().split(",")
        who += [k for k in ("sam:bf", "vera", "coco") if k not in who]
    server = harness.serve(0)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    steps = [{"waitFor": "document.querySelector('.cft-start-form')", "timeout": 60000},
             {"eval": "(() => { const f = document.querySelector('.cft-start-form'); f.elements.name.value = 'Tester'; f.elements.q.value = '45.5262,-73.5695'; f.requestSubmit(); return true; })()"},
             {"waitFor": "window.__cft && window.__cft.state() === 'play'", "timeout": 120000}, {"wait": 1200}, {"eval": SET}]
    rows = [who[i:i + per] for i in range(0, len(who), per)]
    names = {}
    for v in views:
        for k, r in enumerate(rows):
            n = "%s-%02d" % (v, k)
            names.setdefault(v, []).append(n)
            steps += [{"eval": "window.__row(%s, '%s')" % (json.dumps(r), v)}, {"wait": 350}, {"shot": n}]
    sf = out / "steps.json"
    sf.write_text(json.dumps(steps), encoding="utf-8")
    env = dict(os.environ, WINDOW=os.environ.get("WINDOW", "%d,1000" % min(1900, 430 * per)))
    q = ("&nooutfits=1" if "plain" in flag else "") + os.environ.get("QUERY", "")
    r = subprocess.run(["node", str(HERE / "gldrive.mjs"), "http://127.0.0.1:%d/?fresh=1&music=0&nointro=1&noperf=1%s" % (server.server_address[1], q), str(sf), str(out)],
                       capture_output=True, text=True, env=env, encoding="utf-8", errors="replace", timeout=400)
    server.shutdown()
    for line in r.stdout.splitlines():
        if "INFO" in line or any(k in line for k in ("EXCEPTION", "TIMEOUT", "EVAL ERROR", "driver error")):
            print(line[:900])
    for v, l in names.items():   # one sheet per view
        pics = [str(out / (n + ".png")) for n in l if (out / (n + ".png")).exists()]
        if len(pics) > 1:
            f = "".join("[%d]scale=%d:-2[v%d];" % (i, 300 * per, i) for i in range(len(pics))) + "".join("[v%d]" % i for i in range(len(pics))) + "vstack=inputs=%d" % len(pics)
            subprocess.run(["ffmpeg", "-y", "-v", "error"] + [x for p in pics for x in ("-i", p)] + ["-filter_complex", f, "-frames:v", "1", str(out / ("sheet-%s.png" % v))])
    print("who:", ",".join(who), "\npictures:", out)


if __name__ == "__main__":
    with slots.take("browser", 3):
        main()
