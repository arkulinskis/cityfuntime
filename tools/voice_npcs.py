"""Gives the street its odd voices: every speech bubble of City Fun Time as a clip (Kokoro on this PC, then bent out of shape).

    python tools/voice_npcs.py            render what is new, write theme/assets/cft-npcvo.js
    python tools/voice_npcs.py --list     the lines, nothing rendered
    python tools/voice_npcs.py --force    everything again (raise DIR to cftnpc2 first: the clips are cached for a year)
    python -I C:/Users/arkvi/Documents/CLAUDE/APP_MAKER/media/r2_deploy.py --only=vo/cftnpc1/    then upload

Lines: tools/npc_lines.mjs. A folk line is said once by a woman (f) and once by a man (m), a beast line by a creature (b).
The voice and the way of saying it (STYLES) are picked from the line's key, so a render is the same every time. What a
person adds (pitch, echo, tin can...) happens in the game: theme/assets/cft-voices.js. Needs the Python that has kokoro (3.11).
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
from voice_missions import SR, Kokoro, level, mp3, trim  # noqa: E402

DIR = "vo/cftnpc1/"
OUT = HERE.parents[1] / "APP_MAKER" / "media" / "public" / DIR
MANIFEST = HERE.parent / "theme" / "assets" / "cft-npcvo.js"
# blends, some pushed past the real voice (a negative share): nobody sounds quite like this
WOMEN = ["af_heart", "af_bella*1.4+am_onyx*-0.4", "af_nicole*0.6+bf_emma*0.4", "af_sky*1.3+bm_george*-0.3", "bf_emma*1.3+af_sky*-0.3", "bf_alice",
         "af_kore*0.5+bf_isabella*0.5", "af_aoede*1.4+af_nicole*-0.4", "bf_lily*1.2+am_adam*-0.2"]
MEN = ["am_puck", "am_fenrir*1.3+af_sky*-0.3", "bm_george*1.3+am_puck*-0.3", "am_santa", "bm_fable*0.6+am_puck*0.4", "bm_lewis*1.3+bf_emma*-0.3", "am_onyx*0.6+am_echo*0.4",
       "am_michael*1.3+af_nicole*-0.3", "bm_daniel*0.5+am_santa*0.5"]
BEASTS = ["am_santa*1.4+af_sky*-0.4", "af_sky*1.4+am_onyx*-0.4", "bm_fable*1.4+am_adam*-0.4", "af_nicole*1.5+bm_george*-0.5", "am_puck*0.5+bf_lily*0.5", "am_fenrir*1.4+bf_emma*-0.4"]


def curve(n, name, seed):
    """Speed over the clip: above 1 = faster and higher, below 1 = slower and lower."""
    u, t = np.linspace(0, 1, n), np.arange(n) / SR
    if name == "song":      # up and down like a lullaby
        return 1 + 0.13 * np.sin(2 * np.pi * 2.1 * t + seed)
    if name == "swoop":     # the end shoots up, as if everything were a question
        return 0.95 + 0.45 * np.clip((u - 0.62) / 0.38, 0, 1) ** 1.5
    if name == "droop":     # the batteries run out
        return 1.06 - 0.42 * np.clip((u - 0.55) / 0.45, 0, 1) ** 1.4
    if name == "hiccup":    # a squeak in the middle of a word
        c = 0.35 + 0.35 * ((seed * 7) % 1)
        return 0.98 + 0.6 * np.exp(-(((u - c) * n / SR) / 0.06) ** 2)
    if name == "sway":      # sleepy at first, then in a great hurry
        return 0.84 + 0.36 * u ** 1.2
    if name == "wobble":    # jelly
        return 1 + 0.065 * np.sin(2 * np.pi * 6.3 * t)
    if name == "drama":     # a big slow opening, a proud high middle
        return 0.86 + 0.26 * np.sin(np.pi * u) ** 2
    return 1 + 0.03 * np.sin(2 * np.pi * 1.1 * t + seed)   # soft


STYLES = ["song", "swoop", "droop", "hiccup", "sway", "wobble", "drama"]


def warp(x, rate):
    pos = np.cumsum(rate)
    pos = np.clip(pos - pos[0], 0, len(x) - 1)
    end = int(np.searchsorted(pos, len(x) - 1))
    if end >= len(x) and pos[-1] < len(x) - 2:   # slower than the clip is long: carry on at the last speed
        more = np.arange(pos[-1] + rate[-1], len(x) - 1, max(0.3, rate[-1]))
        pos = np.concatenate([pos, more])
    else:
        pos = pos[:end]
    return np.interp(pos, np.arange(len(x)), x).astype(np.float32)


def plan(ln, who):
    h = int(hashlib.md5((ln["key"] + who).encode()).hexdigest(), 16)
    pool = {"f": WOMEN, "m": MEN, "b": BEASTS}[who]
    style = "soft" if ln["cast"] == "soft" else STYLES[(h >> 16) % len(STYLES)]
    speed = 0.95 if ln["cast"] == "soft" else 0.92 + ((h >> 32) % 9) * 0.03
    return pool[h % len(pool)], style, speed, ((h >> 48) % 100) / 100


def shape(a, ln, who, style, seed):
    a = trim(a)
    a = warp(a, curve(len(a), style, seed))
    if who == "b":   # a rattle in the throat, a different one for every creature
        t = np.arange(len(a)) / SR
        a = a * (0.62 + 0.38 * np.sign(np.sin(2 * np.pi * (24 + 34 * seed) * t)) * np.abs(np.sin(2 * np.pi * (24 + 34 * seed) * t)) ** 0.5)
    f = int(0.005 * SR), int(0.03 * SR)
    a[: f[0]] *= np.linspace(0, 1, f[0])
    a[-f[1]:] *= np.linspace(1, 0, f[1])
    return level(a.astype(np.float32))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    r = subprocess.run(["node", str(HERE / "npc_lines.mjs")], capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        sys.exit("npc_lines.mjs failed:\n" + r.stderr)
    lines = json.loads(r.stdout)["lines"]
    jobs = [(ln, w) for ln in lines for w in ("b" if ln["cast"] == "beast" else "fm")]
    if args.list:
        for ln, w in jobs:
            print(w, *plan(ln, w)[:2], "|", ln["say"])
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
                spec, style, speed, seed = plan(ln, w)
                a = shape(kok.say(ln["say"], spec, speed), ln, w, style, seed)
                if len(a) < SR * 0.12 or not np.isfinite(a).all():
                    bad.append(ln["say"])
                waits.append(ex.submit(mp3, a, OUT / (ln["key"] + w + ".mp3")))
                if i % 200 == 199:
                    print("  %d  %.0f s" % (i + 1, time.time() - t0), flush=True)
            for w in waits:
                w.result()
    keys = {c: " ".join(ln["key"] for ln in lines if ln["cast"] == c) for c in ("folk", "soft", "beast")}
    MANIFEST.write_bytes(("/* City Fun Time: which speech bubbles have a voice (made by tools/voice_npcs.py; do not edit by hand).\n"
                          "   folk and soft: <media base><dir><key>f.mp3 and ...m.mp3; beast: <key>b.mp3. The key: CFTVoices.key (cft-voices.js) */\n"
                          "window.CFT_NPCVO = " + json.dumps(dict(dir=DIR, **keys), separators=(",", ":")) + ";\n").encode())
    used = {ln["key"] + w for ln, w in jobs}
    old = [p for p in OUT.glob("*.mp3") if p.stem not in used]
    for p in old:
        p.unlink()
    print("done in %.0f s, %.1f MB, %d old clips removed, odd: %s" % (time.time() - t0, sum(p.stat().st_size for p in OUT.glob("*.mp3")) / 1e6, len(old), bad))


if __name__ == "__main__":
    main()
