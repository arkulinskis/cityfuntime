"""Gives the street its voices: what people say in speech bubbles of City Fun Time, as clips (Kokoro on this PC).

    python tools/voice_npcs.py            render what is new, write theme/assets/cft-npcvo.js
    python tools/voice_npcs.py --list     the lines, nothing rendered
    python tools/voice_npcs.py --force    everything again (raise DIR first: the clips are cached for a year)
    python -I C:/Users/arkvi/Documents/CLAUDE/APP_MAKER/media/r2_deploy.py --only=vo/cftnpc2/    then upload

Lines: tools/npc_lines.mjs. A folk line is said once by a woman (f) and once by a man (m). Creatures
make noises instead: tools/creature_noises.py. The voice is picked from the line's key, so a render is the same every time. Needs the Python that has kokoro (3.11).
"""
import argparse
import hashlib
import json
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from voice_missions import SR, Kokoro, mp3, trim  # noqa: E402

DIR = "vo/cftnpc2/"
OUT = HERE.parents[1] / "APP_MAKER" / "media" / "public" / DIR
MANIFEST = HERE.parent / "theme" / "assets" / "cft-npcvo.js"
# 2026-12-28, second round (the user: "the pedestrian voices need to be normal and encouraging ... the sound too raspy"): the
# clearest plain voices of Kokoro as they are. No blends past the real voice, nothing bent, no tricks on top
WOMEN = ["af_heart", "af_bella", "bf_emma", "af_sarah", "af_aoede", "af_kore"]
MEN = ["am_michael", "am_puck", "am_fenrir", "bm_george", "bm_fable"]


def plan(ln, who):
    h = int(hashlib.md5((ln["key"] + who).encode()).hexdigest(), 16)
    pool = {"f": WOMEN, "m": MEN}[who]
    return pool[h % len(pool)], (0.95 if ln["cast"] == "soft" else 1.0 + ((h >> 32) % 4) * 0.02)


def shape(a):
    a = trim(a).astype(np.float64)
    f = int(0.008 * SR), int(0.05 * SR)
    a[: f[0]] *= np.linspace(0, 1, f[0])
    a[-f[1]:] *= np.linspace(1, 0, f[1])
    a *= 0.085 / np.sqrt(np.mean(a ** 2) + 1e-12)   # the same loudness, and never squashed: that was part of the rasp
    return (a * min(1.0, 0.9 / np.abs(a).max())).astype(np.float32)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    r = subprocess.run(["node", str(HERE / "npc_lines.mjs")], capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        sys.exit("npc_lines.mjs failed:\n" + r.stderr)
    lines = json.loads(r.stdout)["lines"]
    lines = [ln for ln in lines if ln["cast"] != "beast"]
    jobs = [(ln, w) for ln in lines for w in "fm"]
    if args.list:
        for ln, w in jobs:
            print(w, *plan(ln, w), "|", ln["say"])
        return
    OUT.mkdir(parents=True, exist_ok=True)
    todo = [(ln, w) for ln, w in jobs if args.force or not (OUT / (ln["key"] + w + ".mp3")).exists()]
    print("%d lines, %d clips, %d to render" % (len(lines), len(jobs), len(todo)), flush=True)
    t0, bad = time.time(), []
    if todo:
        kok = Kokoro()
        with ThreadPoolExecutor(4) as ex:
            waits = []
            for i, (ln, w) in enumerate(todo):
                spec, speed = plan(ln, w)
                a = shape(kok.say(ln["say"], spec, speed))
                if len(a) < SR * 0.12 or not np.isfinite(a).all():
                    bad.append(ln["say"])
                waits.append(ex.submit(mp3, a, OUT / (ln["key"] + w + ".mp3")))
                if i % 200 == 199:
                    print("  %d  %.0f s" % (i + 1, time.time() - t0), flush=True)
            for w in waits:
                w.result()
    keys = {c: " ".join(ln["key"] for ln in lines if ln["cast"] == c) for c in ("folk", "soft")}
    MANIFEST.write_bytes(("/* City Fun Time: which speech bubbles have a voice (made by tools/voice_npcs.py; do not edit by hand).\n"
                          "   folk and soft: <media base><dir><key>f.mp3 and ...m.mp3. The key: CFTVoices.key (cft-voices.js) */\n"
                          "window.CFT_NPCVO = " + json.dumps(dict(dir=DIR, **keys), separators=(",", ":")) + ";\n").encode())
    used = {ln["key"] + w for ln, w in jobs}
    old = [p for p in OUT.glob("*.mp3") if p.stem not in used and not p.stem.startswith("c-")]   # c-: creature_noises.py
    for p in old:
        p.unlink()
    print("done in %.0f s, %.1f MB, %d old clips removed, odd: %s" % (time.time() - t0, sum(p.stat().st_size for p in OUT.glob("*.mp3")) / 1e6, len(old), bad))


if __name__ == "__main__":
    main()
