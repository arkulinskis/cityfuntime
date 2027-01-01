"""The things you do in the villain missions (cft-encore.js), seen while they happen: two pictures each, one sheet per six.

    CFT_GPU=1 python -I tools/live/encore_shots.py OUTDIR [MISSION,MISSION...] [--old] [--clean]     --old = the simple shapes, --clean = no buttons or bubbles (the fan guide)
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
from boss_shots import SET  # noqa: E402

ALL = "f7 f8 h7 h8 s7 s8 k7 k8 g7 g8 b7 b8 z-noises z-small z-tea z-knob z-words z-name z-next".split()
GO = r"""(async () => { const G = window.__cft, W = G.W, S = G.story, E = G.encore, s = G.save, D = G.D, id = ID, p = W.player.pos, wait = ms => new Promise(r => setTimeout(r, ms)), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  W.cine = null; G.ui.closeAll(); G.rt.busy = false; for (const m of G.fun.monsters.slice()) G.fun.removeMonster(m); for (const o of G.activeMissions()) G.abandon(o); const m = G.getM(id), n = m.steps.findIndex(q => E.acts.includes(q.act)), step = m.steps[n], a = step.act;
  s.m[id] = { s: 'active', st: n, k: undefined }; G.beginStep(id); const ms = s.m[id]; ms.k = 0; for (let i = 0; i < 20 && !S.kit.R(id).c; i++) { const g = S.goal(id, step, ms); if (g && far(g, p) > 20) W.teleport(g.x + 6, g.z, 0); await wait(300); G.rt.busy = false; G.ui.closeAll(); } const R = S.kit.R(id); if (!R.c) return 'INFO ' + id + ' did not start';
  const use = () => { const it = S.interaction(p); if (it) it.fn(); return !!it; }, near = (q, d) => { W.teleport(q.x + (d || 1.4), q.z + 0.4, 0); };
  await wait(1200); let at = R.c, dist = 7.5, up = 2.6, lift = 1.1;
  if (a === 'giggles') { at = R.list[0]; near(at, 2); await wait(300); use(); await wait(900); dist = 5; } else if (a === 'takes') { at = R.d; dist = 6; await wait(1000); } else if (a === 'queue') { const q = R.slot(R.list.length); p.x = q.x; p.z = q.z; at = R.slot(4); R.up = 1.2; dist = 8; } else if (a === 'gifts') { await wait(400); at = R.list[0] || R.c; dist = 4.2; up = 1.6; lift = 0.6; } else if (a === 'whatif') { at = p; dist = 6; await wait(1500); } else if (a === 'falls') { for (let i = 0; i < 60 && !R.list.some(q => q.s === 'fall'); i++) await wait(100); at = R.list.find(q => q.s === 'fall') || R.list[0]; dist = 5; } else if (a === 'fronts') { at = R.list[0]; dist = 9; up = 3; lift = 2; } else if (a === 'plants') { R.on = R.list[1]; near(R.list[1], 1); R.list[2].k = 1; await wait(1700); } else if (a === 'pairs') { at = R.list[0]; dist = 4; } else if (a === 'whisper') { at = R.q || R.c; near(at, 1.2); await wait(400); use(); await wait(1500); dist = 4; } else if (a === 'noises') { for (let i = 0; i < 30 && !R.b; i++) await wait(100); at = R.b; dist = 10; up = 3; lift = 2.2; } else if (a === 'chores') { dist = 7; lift = 1.4; } else if (a === 'circle') { near(R.seat, 0.3); await wait(300); use(); await wait(900); dist = 5.5; up = 3; lift = 0.7; } else if (a === 'dial') { up = 5.5; dist = 8; lift = 0.6; } else if (a === 'badday') { use(); await wait(2600); at = p; dist = 8; } else if (a === 'tame') { near({ x: R.c.x - Math.sin(R.yaw) * 1.5, z: R.c.z - Math.cos(R.yaw) * 1.5 }, 0.2); await wait(300); use(); W.teleport(R.c.x - Math.sin(R.yaw) * 5, R.c.z - Math.cos(R.yaw) * 5, 0); await wait(3600); dist = 4; up = 1.6; lift = 0.4; } else if (a === 'newone') { at = R.q; dist = 5; } else if (a === 'band') dist = 8.5; else if (a === 'puff') { await wait(1500); at = R.list[0]; dist = 8; lift = 1.4; up = 3; }
  const y = W.groundAt(at.x, at.z), yaw = a === 'fronts' ? at.yaw + 0.5 : a === 'tame' ? R.yaw + 0.5 : null; let best = null; for (let i = 0; i < 16; i++) { const b = yaw != null ? yaw + i * 0.2 : i / 16 * 6.283, q = { x: at.x - Math.sin(b) * dist, z: at.z - Math.cos(b) * dist }; if (W.clearAt(q.x, q.z, 0.8)) { best = q; break; } } best = best || { x: at.x, z: at.z + dist };
  window.__cineT && clearInterval(window.__cineT); window.__cineT = setInterval(() => { W.cine = { pos: { x: best.x, y: Math.max(y + up, W.groundAt(best.x, best.z) + 1.3), z: best.z }, look: { x: at.x, y: y + lift, z: at.z }, fov: 52 }; }, 60); await wait(500); return 'INFO ' + id + ' ' + a + ' ok'; })()"""


CLEAN = "(() => { const c = window.__cft.W.renderer.domElement; for (let n = c; n && n !== document.body; n = n.parentElement) for (const e of n.parentElement.children) if (e !== n) e.style.visibility = 'hidden'; return true; })()"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    old = "--old" in sys.argv
    out = pathlib.Path(args[0]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    ids = args[1].split(",") if len(args) > 1 else ALL
    server = harness.serve(0)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    steps = [{"waitFor": "document.querySelector('.cft-start-form')", "timeout": 60000},
             {"eval": "(() => { const f = document.querySelector('.cft-start-form'); f.elements.name.value = 'Tester'; f.elements.q.value = '45.5262,-73.5695'; f.requestSubmit(); return true; })()"},
             {"waitFor": "window.__cft && window.__cft.state() === 'play'", "timeout": 180000}, {"wait": 1500}, {"eval": SET.replace("OLD", "true" if old else "false")}]
    names = []
    for k in ids:
        steps += [{"eval": GO.replace("ID", json.dumps(k))}] + ([{"eval": CLEAN}, {"wait": 300}] if "--clean" in sys.argv else []) + [{"shot": k + "-a"}, {"wait": 700}, {"shot": k + "-b"}, {"eval": "clearInterval(window.__cineT); window.__cft.W.cine = null; true"}]
        names += [k + "-a", k + "-b"]
    sf = out / "steps.json"
    sf.write_text(json.dumps(steps), encoding="utf-8")
    r = subprocess.run(["node", str(HERE / "gldrive.mjs"), "http://127.0.0.1:%d/?fresh=1&music=0&nointro=1&noperf=1%s" % (server.server_address[1], "&nomodels=1" if old else ""), str(sf), str(out)],
                       capture_output=True, text=True, env=dict(os.environ, WINDOW="1000,700"), encoding="utf-8", errors="replace", timeout=900)
    server.shutdown()
    for line in r.stdout.splitlines():
        if "INFO" in line or any(k in line for k in ("EXCEPTION", "TIMEOUT", "EVAL ERROR", "driver error")):
            print(line)
    pics = [p for p in (out / (n + ".png") for n in names) if p.exists()]
    for s in range(0, len(pics), 8):
        l = pics[s:s + 8]
        if len(l) < 2:
            continue
        lay = "|".join("%s_%s" % ("+".join(["w0"] * (i % 2)) or "0", "+".join(["h0"] * (i // 2)) or "0") for i in range(len(l)))
        f = "".join("[%d]scale=760:-2[v%d];" % (i, i) for i in range(len(l))) + "".join("[v%d]" % i for i in range(len(l))) + "xstack=inputs=%d:layout=%s:fill=gray" % (len(l), lay)
        subprocess.run(["ffmpeg", "-y", "-v", "error"] + [x for p in l for x in ("-i", str(p))] + ["-filter_complex", f, "-frames:v", "1", str(out / ("sheet%d.jpg" % (s // 8)))])
    print("pictures:", out)


if __name__ == "__main__":
    with slots.take("browser", 3):
        main()
