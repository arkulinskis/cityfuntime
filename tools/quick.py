"""The quick check for a branch (about a minute), and the long one before a release.

    python tools/quick.py             branch pushes: syntax of what changed, content, asset hashes, and the real game started once
                                      (a hit, aiming, the weapon wheel, scroll, the phone, Settings, leaving); prints which parts changed
    python tools/quick.py --no-game   the same without starting the game (a few seconds): text, numbers, docs
    python tools/quick.py --release   before a merge to master: check.py and every suite, four at a time; a suite that fails runs
                                      once more: FAILED = twice in a row, SHAKY = passed the second time

The rule (the user, 2026-12-26): "heavy testing before releases ... non main branches just do quick basic tests".
"""
import concurrent.futures as cf
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
SUITES = ("aim balance blocks boro build camp chaos cine cinema color combat foes folk fun game gfxset goals hero holes home house life magnet moves payback rogues rpg scale snag "
          "story strike stunt tale wacky wild wreck").split()
SMOKE = r"""(async () => { const G = window.__cft, W = G.W, U = G.ui, A = G.aim, bad = [], sleep = ms => new Promise(r => setTimeout(r, ms));
  const step = async (n, f) => { try { if (f() === false) bad.push(n); await sleep(120); } catch (e) { bad.push(n + ': ' + e.message); } };
  U.closeAll(); G.rt.busy = false;
  await step('walk', () => G.stepSim(30)); await step('hit', () => { A.main(true); A.main(false); G.stepSim(10); });
  await step('aim', () => { A.setAim(true); G.stepSim(3); return A.on(); }); await step('fire', () => { A.main(true); G.stepSim(3); A.main(false); });
  await step('stop aiming', () => { A.setAim(false); G.stepSim(3); return !A.on(); }); await step('scroll', () => A.cycle(1));
  await step('weapon wheel', () => A.wheel(true)); await step('close the wheel', () => { A.wheel(false, true); });
  await step('phone', () => { U.phone(); return U.isOpen(); }); await step('settings', () => { U.closeAll(); U.loadout(); return U.isOpen(); });
  await step('back to the street', () => { U.closeAll(); G.stepSim(30); return G.state() === 'play'; });
  const err0 = console.error; console.error = (...a) => { if (/^LEAVING/.test(a[0])) bad.push(a[0] + ': ' + (a[1] && a[1].message)); err0(...a); };
  await step('leave the game', () => { window.CFT_GAME_CTL.destroy(); return !window.__cft; });   // also what "Start over" does first
  return 'SMOKE ' + (bad.length ? 'BAD ' + bad.join(' | ') : 'OK'); })()"""


def run(cmd, secs=600, env=None):
    try:
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=secs, env=env)
        return r.returncode, (r.stdout or "") + (r.stderr or "")
    except subprocess.TimeoutExpired:
        return 1, "TIMEOUT after %d s" % secs


def changed():
    out = run(["git", "status", "--porcelain", "-uall"])[1].splitlines()
    names = {line[3:].strip('"') for line in out}
    names |= set(run(["git", "diff", "--name-only", "@{upstream}"])[1].split()) if run(["git", "rev-parse", "@{upstream}"])[0] == 0 else set()
    return sorted(n for n in names if (ROOT / n).is_file())


def parts(names):
    """The rows of "Parts of the game" in FIX_INDEX.md whose file changed."""
    rows = re.findall(r"^\| ([^|]+) \| `(cft-[\w-]+\.js)` \| ([^|]+) \| ([^|]+) \|$", (ROOT / "FIX_INDEX.md").read_text(encoding="utf-8"), re.M)
    touched = {pathlib.Path(n).name for n in names}
    return [(p.strip(), f, t.strip()) for p, f, _, t in rows if f in touched]


def suite(name):
    t0, out = time.time(), tempfile.mkdtemp(prefix="cft-%s-" % name)
    code, text = run([sys.executable, "-I", "tools/live/game_test.py", "--" + name, out], 420, dict(os.environ, CFT_GPU="1"))
    fails = [x for x in text.splitlines() if x.startswith("FAIL") or "EXCEPTION" in x or x.startswith("TIMEOUT")]
    return name, code == 0, len(re.findall(r"^PASS", text, re.M)), sorted(set(fails))[:6], time.time() - t0


def release():
    bad = []
    code, text = run([sys.executable, "tools/check.py"], 900)
    print(text[-900:] if code else "check.py: ok", flush=True)
    with cf.ThreadPoolExecutor(4) as ex:
        for n, ok, k, fails, secs in ex.map(suite, SUITES):
            print("%-8s %s  %d checks  %d s" % (n, "ok" if ok else "again...", k, secs), flush=True)
            if not ok:
                bad.append((n, fails))
    failed = []
    with cf.ThreadPoolExecutor(2) as ex:
        for (n, first), (_, ok, _, second, _) in zip(bad, ex.map(suite, [n for n, _ in bad])):
            print("%-8s %s\n   %s" % (n, "SHAKY (passed the second time)" if ok else "FAILED twice", "\n   ".join(first if ok else second)), flush=True)
            if not ok:
                failed.append(n)
    print("RELEASE CHECK " + ("FAILED: " + ", ".join(failed) if failed else "PASSED" if not code else "FAILED: check.py"))
    return 1 if failed or code else 0


def quick(game):
    t0, names, bad = time.time(), changed(), []
    js = [n for n in names if n.endswith((".js", ".mjs"))]
    with cf.ThreadPoolExecutor(8) as ex:
        for n, (code, text) in zip(js, ex.map(lambda n: run(["node", "--check", n] if "/live/landing/" not in str(n).replace("\\", "/") else ["node", "-e", "new (async()=>{}).constructor(require('fs').readFileSync(process.argv[1],'utf8'))", n]), js)):
            if code:
                bad.append("syntax %s: %s" % (n, text[:300]))
    for n in names:
        if n.endswith(".py"):
            try:
                compile((ROOT / n).read_text(encoding="utf-8"), n, "exec")
            except SyntaxError as e:
                bad.append("syntax %s: %s" % (n, e))
    code, text = run([sys.executable, "tools/assets.py"])
    if code:
        bad.append("assets.py: " + text[-300:])
    code, text = run(["node", "tools/live/content_check.mjs"])
    if code or "CONTENT OK" not in text:
        bad.append("content: " + text[-500:])
    code, text = run(["node", "tools/street_check.mjs"])
    print(text.strip()[-1500:])
    if code:
        bad.append("street life: " + text[-500:])
    if game and not bad:
        d = pathlib.Path(tempfile.mkdtemp(prefix="cft-quick-"))
        (d / "smoke.js").write_text(SMOKE, encoding="utf-8")
        code, text = run([sys.executable, "-I", "tools/live/game_test.py", "--eval", str(d / "smoke.js"), str(d)], 150, dict(os.environ, CFT_GPU="1"))
        if code or "SMOKE OK" not in text:
            bad.append("the game: " + "\n".join(x[:300] for x in text.splitlines() if re.search("SMOKE|EXCEPTION|ERROR|TIMEOUT", x))[:1200])
    for p, f, t in parts(names):
        print("changed: %-34s %-20s its own suite: %s" % (p, f, t))
    print("\n".join(bad))
    print("QUICK CHECK %s  (%d files, %d s)" % ("FAILED" if bad else "PASSED", len(names), time.time() - t0))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(release() if "--release" in sys.argv else quick("--no-game" not in sys.argv))
