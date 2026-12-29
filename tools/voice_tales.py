"""Voice The Runaway Book (cft-tale-data.js): every line of the storybook missions and the battle, one voice per character.

    python tools/voice_tales.py            new or changed lines only, writes theme/assets/cft-talevo.js
    python tools/voice_tales.py --list     print the lines
    python tools/voice_tales.py --only yaga[,tin]   do these again

Kokoro on this PC, with the machinery of voice_missions.py. The clips have a folder of their own, APP_MAKER/media/public/vo/cfttale1/, so the
clean-up of voice_missions.py never touches them. cft-talevo.js adds them to window.CFT_VO with a file name that leads there ("../cfttale1/x").
Then, from APP_MAKER: python -I media/r2_deploy.py --only=vo/cfttale1/    and here: python tools/assets.py
"""
import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import voice_missions as V  # noqa: E402

FOLDER = "cfttale1"
OUT = V.OUT.parent / FOLDER
MANIFEST = HERE.parent / "theme" / "assets" / "cft-talevo.js"
CACHE = OUT / "_takes.json"
PROC = "t1"

# speaker -> (Kokoro voice or blend, speed, pitch factor)
VOICES = {
    "alice": ("bf_lily*0.6+bf_emma*0.4", 0.93, 1.13),       # a polite English girl who has stopped being surprised
    "toad": ("bm_lewis*0.6+bm_fable*0.4", 1.16, 0.93),      # out of breath with self-regard
    "pooh": ("am_santa*0.45+bm_fable*0.55", 0.76, 0.96),    # slow, kind, thinking about lunch
    "holmes": ("bm_daniel", 1.13, 1.0),                     # quick and exact
    "pinocchio": ("am_puck*0.4+af_sky*0.6", 0.9, 1.24),     # a small boy made of wood
    "quixote": ("bm_george*0.6+em_alex*0.4", 0.88, 0.95),   # noble, elderly, on fire
    "tin": ("am_eric*0.7+am_liam*0.3", 0.92, 1.0),          # gentle, inside a tin
    "yaga": ("bf_isabella*0.5+am_santa*0.5", 0.93, 1.06),   # very old, not impressed
    "blank": ("af_nicole*0.8+af_sky*0.2", 0.9, 1.1),        # a whisper of paper
}
V.VOICES.update(VOICES)
SR = V.SR


def echo(x, delays):
    n = len(x) + int(max(d for d, _ in delays) * SR) + 1
    y = np.zeros(n, np.float32)
    y[: len(x)] = x
    for d, g in delays:
        i = int(d * SR)
        y[i: i + len(x)] += g * x
    return y


def wobble(x, hz, depth):
    t = np.arange(len(x)) / SR
    return (x * (1 - depth * (0.5 + 0.5 * np.sin(2 * np.pi * hz * t)))).astype(np.float32)


# the quirk of each voice, kept light so every word stays clear
QUIRK = {
    "tin": lambda x: echo(x, [(0.0043, 0.5), (0.0091, 0.32), (0.0137, 0.2)]),
    "toad": lambda x: wobble(x, 34, 0.32),
    "yaga": lambda x: wobble(x, 6.5, 0.3),
    "blank": lambda x: echo(x, [(0.021, 0.3), (0.13, 0.16), (0.27, 0.08)]),
    "pinocchio": lambda x: echo(x, [(0.0021, 0.35)]),
}


def file_of(ln):
    return hashlib.md5(("%s|%s|%s|%s" % (PROC, V.voice_of(ln["speaker"]), ln["speaker"], ln["say"])).encode("utf-8")).hexdigest()[:12]


def lines():
    r = subprocess.run(["node", str(HERE / "vo_lines.mjs"), "--tales"], capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        sys.exit("vo_lines.mjs failed:\n" + r.stderr)
    return [ln for ln in json.loads(r.stdout)["lines"] if re.search(r"[a-zA-Z]{2}", ln["say"])]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--only", default="")
    args = ap.parse_args()
    todo = lines()
    if args.list:
        for ln in todo:
            print("%-10s %s" % (ln["speaker"], ln["say"]))
        return print(len(todo), "lines")
    OUT.mkdir(parents=True, exist_ok=True)
    takes = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    only, kok, made = set(filter(None, args.only.split(","))), None, 0
    for ln in todo:
        f = ln["file"] = file_of(ln)
        if (OUT / (f + ".mp3")).exists() and f in takes and ln["speaker"] not in only:
            continue
        kok = kok or V.Kokoro()
        a = V.render(kok, ln)
        if ln["speaker"] in QUIRK:
            a = V.level(QUIRK[ln["speaker"]](a))
        V.mp3(a, OUT / (f + ".mp3"))
        takes[f] = [round(len(a) / SR, 2), V.envelope(a)]
        made += 1
    used = {ln["file"] for ln in todo}
    for p in OUT.glob("*.mp3"):
        if p.stem not in used:
            p.unlink()
            takes.pop(p.stem, None)
    CACHE.write_text(json.dumps(takes), encoding="utf-8")
    clips = {ln["key"]: ["../%s/%s" % (FOLDER, ln["file"])] + takes[ln["file"]] for ln in todo}
    body = ("/* City Fun Time: the voices of The Runaway Book (made by tools/voice_tales.py with Kokoro; do not edit by hand). Loaded after cft-vo.js:\n"
            "   the same list, files in <media base>vo/%s/. */\n(function () { const V = window.CFT_VO = window.CFT_VO || { dir: 'vo/cft/', clips: {} }; Object.assign(V.clips, " % FOLDER
            + json.dumps(clips, separators=(",", ":"), ensure_ascii=False) + "); })();\n")
    MANIFEST.write_bytes(body.encode("utf-8"))
    print("%d new clips; %d lines, %.1f minutes, %.1f MB in %s" % (made, len(todo), sum(takes[f][0] for f in used) / 60, sum((OUT / (f + ".mp3")).stat().st_size for f in used) / 1e6, OUT))


if __name__ == "__main__":
    main()
