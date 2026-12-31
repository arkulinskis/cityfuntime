"""Every called boss in a real fight in the street: one picture each while it attacks, and what a frame costs.

    CFT_GPU=1 python -I tools/live/boss_shots.py OUTDIR [ID,ID...] [--old]

ID    king agent tree meter loo watts duck bin vend press mayor, or mega:KIND (a figment as a MEGA). --old = the simple shapes.
INFO lines: milliseconds between frames (median, slowest 5%) and the triangles of the whole picture.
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

SET = r"""(async () => { const G = window.__cft, W = G.W, s = G.save; G.ui.closeAll(); window.CFT_TEST = { calm: true, noLuck: true, outposts: false }; G.debugGod = true; s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 13; s.settings.colour = false;
  if (W.latePacks) W.latePacks(); for (let i = 0; i < 100 && W.packsReady && !OLD && !(W.packsReady() && W.packsReady(true)); i++) await new Promise(r => setTimeout(r, 100)); return 'INFO packs ' + [...(W.packs || [])].join(' '); })()"""
GO = r"""(async () => { const G = window.__cft, W = G.W, F = G.fun, K = G.camp, id = ID, p = W.player.pos, wait = ms => new Promise(r => setTimeout(r, ms)); G.ui.closeAll(); G.rt.busy = false; if (G.payback.boss) G.payback.leave(); if (K.megas) for (const m of K.megas.slice()) m.hp = 0; await wait(700); for (const m of F.monsters.slice()) F.removeMonster(m);
  let far = null, at = () => null; W.cine = null; if (id.startsWith('mega:')) { const k = id.slice(5); W.needMonster(k); for (let i = 0; i < 60 && !W.monsterReady(k); i++) await wait(100); const def = G.D.CAMPAIGN.MEGA.find(d => d.kind === k); for (const q of K.megas.slice()) K.test.removeMega(q); const m = def && K.spawnMega(p.x + 9, p.z, def); if (!m) return 'INFO ' + id + ' is no MEGA'; m.cd = 99; at = () => m; far = m; }
  else { for (let i = 0; i < 40 && G.payback.boss; i++) await wait(100); G.payback.start(id); at = () => G.payback.boss; }
  const look = () => { const b = at(); if (b) { W.cam.yaw = Math.atan2(-(b.x - p.x), -(b.z - p.z)); W.cam.pitch = 0.12; } }; for (let i = 0; i < 45; i++) { look(); await wait(100); const b = at(); if (i > 20 && b && b.act && b.act.t / b.act.T > 0.45) break; }
  if (far) { const b = far, h = b.h || 8, y = W.groundAt(b.x, b.z), put = () => { const q = { x: b.x - Math.cos(-0.5) * h * 1.5, z: b.z + Math.sin(-0.5) * h * 1.5 }; W.cine = { pos: { x: q.x, y: Math.max(y + h * 0.35, W.groundAt(q.x, q.z) + 1.5), z: q.z }, look: { x: b.x, y: y + h * 0.42, z: b.z }, fov: 50 }; }; put(); b.stun = 3; await wait(500); put(); }
  const ts = []; let last = performance.now(); await new Promise(done => { const f = t => { ts.push(t - last); last = t; look(); ts.length < 50 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); }); ts.shift(); ts.sort((a, b) => a - b);
  const b = at(); return 'INFO ' + id + (b ? '' : ' DID NOT COME') + ' frame ' + ts[ts.length >> 1].toFixed(1) + ' ms, slow ' + ts[Math.floor(ts.length * 0.95)].toFixed(1) + ' ms, ' + W.renderer.info.render.triangles + ' triangles'; })()"""


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    old = "--old" in sys.argv
    out = pathlib.Path(args[0]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    ids = args[1].split(",") if len(args) > 1 else "king agent tree meter loo watts duck bin vend press mayor".split()
    server = harness.serve(0)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    steps = [{"waitFor": "document.querySelector('.cft-start-form')", "timeout": 60000},
             {"eval": "(() => { const f = document.querySelector('.cft-start-form'); f.elements.name.value = 'Tester'; f.elements.q.value = '45.5262,-73.5695'; f.requestSubmit(); return true; })()"},
             {"waitFor": "window.__cft && window.__cft.state() === 'play'", "timeout": 180000}, {"wait": 1500}, {"eval": SET.replace("OLD", "true" if old else "false")}]
    names = ["%02d-%s" % (i, k.replace(":", "-")) for i, k in enumerate(ids)]
    for k, n in zip(ids, names):
        steps += [{"eval": GO.replace("ID", json.dumps(k))}, {"shot": n}]
    sf = out / "steps.json"
    sf.write_text(json.dumps(steps), encoding="utf-8")
    env = dict(os.environ, WINDOW="1100,760")
    r = subprocess.run(["node", str(HERE / "gldrive.mjs"), "http://127.0.0.1:%d/?fresh=1&music=0&nointro=1&noperf=1%s" % (server.server_address[1], "&nomodels=1" if old else ""), str(sf), str(out)],
                       capture_output=True, text=True, env=env, encoding="utf-8", errors="replace", timeout=600)
    server.shutdown()
    for line in r.stdout.splitlines():
        if "INFO" in line or any(k in line for k in ("EXCEPTION", "TIMEOUT", "EVAL ERROR", "driver error")):
            print(line)
    pics = [p for p in (out / (n + ".png") for n in names) if p.exists()]
    if len(pics) > 1:
        lay = "|".join("%s_%s" % ("+".join(["w0"] * (i % 3)) or "0", "+".join(["h0"] * (i // 3)) or "0") for i in range(len(pics)))
        f = "".join("[%d]scale=640:-2[v%d];" % (i, i) for i in range(len(pics))) + "".join("[v%d]" % i for i in range(len(pics))) + "xstack=inputs=%d:layout=%s:fill=gray" % (len(pics), lay)
        subprocess.run(["ffmpeg", "-y", "-v", "error"] + [x for p in pics for x in ("-i", str(p))] + ["-filter_complex", f, "-frames:v", "1", str(out / "sheet.png")])
    print("pictures:", out)


if __name__ == "__main__":
    with slots.take("browser", 3):
        main()
