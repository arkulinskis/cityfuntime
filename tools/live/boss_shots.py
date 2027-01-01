"""Every called boss in a real fight in the street: one picture each while it attacks, and what a frame costs.

    CFT_GPU=1 python -I tools/live/boss_shots.py OUTDIR [ID,ID...] [--old | --moves]

ID    king agent tree meter loo watts duck bin vend press mayor, or mega:KIND (a figment as a MEGA). --old = the simple shapes. --moves = ten moments of each (cft-rubble.js).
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

SET = r"""(async () => { const G = window.__cft, W = G.W, s = G.save; G.ui.closeAll(); window.CFT_TEST = { calm: true, noLuck: true, outposts: false, payback: true }; G.debugGod = true; s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 13; s.settings.colour = false;
  if (W.latePacks) W.latePacks(); if (W.askPiece && !OLD) for (const q of ['belle', 'judge', 'ogre']) W.askPiece('s_rb_' + q); for (let i = 0; i < 100 && W.packsReady && !OLD && !(W.packsReady() && W.packsReady(true)); i++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 1500)); return 'INFO packs ' + [...(W.packs || [])].join(' '); })()"""
GO = r"""(async () => { const G = window.__cft, W = G.W, F = G.fun, K = G.camp, id = ID, p = W.player.pos, wait = ms => new Promise(r => setTimeout(r, ms)); G.ui.closeAll(); G.rt.busy = false; if (G.payback.boss) G.payback.leave(); if (K.megas) for (const m of K.megas.slice()) m.hp = 0; await wait(700); for (const m of F.monsters.slice()) F.removeMonster(m);
  let far = null, at = () => null; W.cine = null; if (id.startsWith('mega:')) { const k = id.slice(5); W.needMonster(k); for (let i = 0; i < 60 && !W.monsterReady(k); i++) await wait(100); const def = G.D.CAMPAIGN.MEGA.find(d => d.kind === k); for (const q of K.megas.slice()) K.test.removeMega(q); const m = def && K.spawnMega(p.x + 9, p.z, def); if (!m) return 'INFO ' + id + ' is no MEGA'; m.cd = 99; at = () => m; far = m; }
  else { for (let i = 0; i < 40 && G.payback.boss; i++) await wait(100); G.payback.start(id); at = () => G.payback.boss; }
  const look = () => { const b = at(); if (b) { W.cam.yaw = Math.atan2(-(b.x - p.x), -(b.z - p.z)); W.cam.pitch = 0.12; } }; for (let i = 0; i < 45; i++) { look(); await wait(100); const b = at(); if (i > 20 && b && b.act && b.act.t / b.act.T > 0.45) break; }
  if (far) { const b = far, h = b.h || 8, y = W.groundAt(b.x, b.z), put = () => { const q = { x: b.x - Math.cos(-0.5) * h * 1.5, z: b.z + Math.sin(-0.5) * h * 1.5 }; W.cine = { pos: { x: q.x, y: Math.max(y + h * 0.35, W.groundAt(q.x, q.z) + 1.5), z: q.z }, look: { x: b.x, y: y + h * 0.42, z: b.z }, fov: 50 }; }; put(); b.stun = 3; await wait(500); put(); }
  const ts = []; let last = performance.now(); await new Promise(done => { const f = t => { ts.push(t - last); last = t; look(); ts.length < 50 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); }); ts.shift(); ts.sort((a, b) => a - b);
  const b = at(); return 'INFO ' + id + (b ? '' : ' DID NOT COME') + ' frame ' + ts[ts.length >> 1].toFixed(1) + ' ms, slow ' + ts[Math.floor(ts.length * 0.95)].toFixed(1) + ' ms, ' + W.renderer.info.render.triangles + ' triangles'; })()"""


# --moves: one boss of cft-rubble.js, frozen in the middle of each thing it does, seen from the front: each attack winding up and just gone off, the one chance, off balance, beaten
MOVE = r"""(async () => { const G = window.__cft, W = G.W, Y = G.payback, p = W.player.pos, id = ID, want = WANT, t0 = performance.now(); W.cine = null; G.rt.hitstop = 0; G.fun.heal(9999); p.inv = 1;
  const wait = ms => new Promise(r => setTimeout(r, ms)); if (!Y.boss || Y.boss.id !== id) { if (Y.boss) Y.leave(); await wait(300); G.ui.closeAll(); G.rt.busy = false; Y.start(id); await wait(500); } const b = Y.boss; if (!b) return 'INFO ' + id + ' DID NOT COME'; if (b.ph < 2) b.ph = 2;
  const S = b.t.SEQ[2], acts = [...new Set([].concat(...b.t.SEQ))]; let was = null, done = false; const [k, n] = want.split(':');
  if (k === 'dizzy') { b.win = null; b.act = null; b.hp = Math.max(b.hp, 1); if (b.R.opened) b.R.opened(b); b.open = 5; } if (k === 'beaten') { b.win = null; b.act = null; b.ph = 2; b.hp = 0.001; b.open = 5; Y.test.hurt({ word: '' }); }
  while (performance.now() - t0 < 8000) { await new Promise(requestAnimationFrame); const B = Y.boss; if (!B) break; W.cam.yaw = Math.atan2(-(B.x - p.x), -(B.z - p.z)); const a = B.act;
    if (k === 'up' || k === 'off') { const i = acts[+n % acts.length]; if (!a && !B.win && was !== i) { B.t.SEQ[2] = [i]; B.i = 0; } if (k === 'up' && a && a.id === i && a.t / a.T > 0.72) done = true; if (k === 'off' && was === i && !a) { await wait(110); done = true; } was = a ? a.id : was; }
    if (k === 'win') { if (!B.win && !a) { B.i = 99; B.t.SEQ[2] = [acts[0]]; } if (B.win && B.win.t && !B.w1) { B.w1 = performance.now(); } if (B.w1 && performance.now() - B.w1 > 900) done = true; }
    if (k === 'dizzy' && performance.now() - t0 > 700) done = true; if (k === 'beaten' && performance.now() - t0 > 1300) done = true; if (done) break; }
  b.t.SEQ[2] = S; G.rt.hitstop = 3; const B = Y.boss || b, o = B.obj, y = o.position.y, f = o.rotation.y + 0.35, h = B.h || 4, d = 6.2; W.cine = { pos: { x: B.x - Math.sin(f) * d, y: y + h * 0.6, z: B.z - Math.cos(f) * d }, look: { x: B.x, y: y + h * 0.52, z: B.z }, fov: 50, t: 1e9 }; await wait(260); return 'INFO ' + id + ' ' + want + (done ? '' : ' NOT SEEN (wait ' + (B.wait || 0).toFixed(1) + ', i ' + B.i + ', ph ' + B.ph + ', busy ' + G.rt.busy + ', win ' + !!B.win + ', open ' + (B.open || 0).toFixed(1) + ', menu ' + G.ui.isOpen() + ', state ' + G.state() + ', clock ' + G.rt.t.toFixed(1) + ')') + (B.act ? ' ' + B.act.id : ''); })()"""
MOVES = ["up:0", "off:0", "up:1", "off:1", "up:2", "up:3", "off:3", "win", "dizzy", "beaten"]


# --giant: the entrance (cft-payback.js intro): he stands there and you have not seen him (the eyes at the edge of the screen), he points, he rushes, he has landed
GIANT = r"""(async () => { const G = window.__cft, W = G.W, Y = G.payback, p = W.player.pos, want = WANT, wait = ms => new Promise(r => setTimeout(r, ms)); W.cine = null; G.rt.hitstop = 0; G.fun.heal(9999); G.ui.closeAll(); G.rt.busy = false;
  if (want === 'far') { if (Y.boss) Y.leave(); await wait(200); delete Y.save()[ID]; W.cam.yaw = W.player.face = 0; const b = Y.start(ID, false, true); if (!b || !b.intro) return 'INFO ' + ID + ' NO GIANT'; W.cam.yaw = Math.atan2(-(b.x - p.x), -(b.z - p.z)) + 1.5; await wait(900); return 'INFO ' + ID + ' at ' + Math.hypot(b.x - p.x, b.z - p.z).toFixed(0) + ' m'; }
  const t0 = performance.now(), b = Y.boss; while (b && performance.now() - t0 < 9000) { await new Promise(requestAnimationFrame); W.cam.yaw = Math.atan2(-(b.x - p.x), -(b.z - p.z)); W.cam.pitch = 0.1; const I = b.intro; if (want === 'point' && I && I.p === 1 && I.t > 1.3) break; if (want === 'rush' && I && I.p === 2 && I.t > 0.5) break; if (want === 'here' && !I) { await wait(700); break; } } G.rt.hitstop = 1.2; await wait(150); return true; })()"""
STAGES = ["far", "point", "rush", "here"]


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
    if "--giant" in sys.argv:
        names = ["%s-%d-%s" % (k, i, m) for k in ids for i, m in enumerate(STAGES)]
        for k in ids:
            for i, m in enumerate(STAGES):
                steps += [{"eval": GIANT.replace("ID", json.dumps(k)).replace("WANT", json.dumps(m))}, {"shot": "%s-%d-%s" % (k, i, m)}]
        ids = []
    if "--moves" in sys.argv:
        todo = [(k, m) for k in ids for m in MOVES]
        names = ["%s-%d-%s" % (k, i, m.replace(":", "")) for k in ids for i, m in enumerate(MOVES)]
        for (k, m), n in zip(todo, names):
            steps += [{"eval": MOVE.replace("ID", json.dumps(k)).replace("WANT", json.dumps(m))}, {"shot": n}]
        ids = []
    for k, n in zip(ids, names):
        steps += [{"eval": GO.replace("ID", json.dumps(k))}, {"shot": n}]
    sf = out / "steps.json"
    sf.write_text(json.dumps(steps), encoding="utf-8")
    env = dict(os.environ, WINDOW="1100,760")
    r = subprocess.run(["node", str(HERE / "gldrive.mjs"), "http://127.0.0.1:%d/?fresh=1&music=0&nointro=1&noperf=1%s" % (server.server_address[1], "&nomodels=1" if old else ""), str(sf), str(out)],
                       capture_output=True, text=True, env=env, encoding="utf-8", errors="replace", timeout=900)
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
