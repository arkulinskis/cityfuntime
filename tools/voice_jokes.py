"""The voice from above tells jokes: tools/jokes.txt as clips (Kokoro on this PC, then a cathedral, thunder and a long pause).

    python tools/voice_jokes.py            render what is new, write theme/assets/cft-jokevo.js
    python tools/voice_jokes.py --force    everything again (raise DIR to cftjoke2 first: the clips are cached for a year)
    python -I C:/Users/arkvi/Documents/CLAUDE/APP_MAKER/media/r2_deploy.py --only=vo/cftjoke1/    then upload

Every clip: a low rumble, the setup (slow, very serious), a pause that is a bit too long, a thud, the punchline (one of four
ways of saying it, picked from the joke), sometimes a mutter once the echo has gone. Needs the Python that has kokoro (3.11).
"""
import argparse
import hashlib
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from scipy import signal

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from voice_missions import SR, Kokoro, level, mp3, trim  # noqa: E402

DIR = "vo/cftjoke1/"
OUT = HERE.parents[1] / "APP_MAKER" / "media" / "public" / DIR
MANIFEST = HERE.parent / "theme" / "assets" / "cft-jokevo.js"
GOD = "am_onyx*0.6+bm_george*0.4"
# speed of the reading, how deep it is played back, how long the pause before it is
WAYS = [("deadpan", 0.98, 0.84, 1.15), ("grand", 0.80, 0.80, 1.35), ("proud", 1.08, 0.90, 0.95), ("slow", 0.72, 0.84, 1.6)]


def jokes():
    out = []
    for row in (HERE / "jokes.txt").read_text(encoding="utf-8").splitlines():
        if row and not row.startswith("#"):
            p = [q.strip() for q in row.split("|")]
            out.append({"key": hashlib.md5((p[0] + "|" + p[1]).encode()).hexdigest()[:8], "setup": p[0], "punch": p[1], "after": p[2] if len(p) > 2 else ""})
    return out


def deep(a, by):
    return signal.resample(a, int(len(a) / by)).astype(np.float32)


def hall(rng, secs=2.6):
    n = int(secs * SR)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 2.6)
    ir = signal.lfilter(*signal.butter(2, 2600, fs=SR), ir)
    ir[: int(0.035 * SR)] = 0
    for d, g in ((0.09, 9), (0.17, 7), (0.31, 7), (0.52, 4.5), (0.78, 2.5)):   # the far walls answer
        ir[int(d * SR)] += g
    return ir / np.sqrt(np.sum(ir ** 2))


def rumble(rng, n):
    x = signal.sosfilt(signal.butter(3, [38, 170], "bandpass", fs=SR, output="sos"), rng.standard_normal(n))
    slow = signal.sosfilt(signal.butter(2, 1.6, fs=SR, output="sos"), rng.standard_normal(n + SR))[SR:]
    return x / x.std() * (0.55 + 0.45 * np.tanh(slow / slow.std()))


def thud(rng):
    t = np.arange(int(1.3 * SR)) / SR
    return np.sin(2 * np.pi * (52 * t + 38 * (1 - np.exp(-t * 9)) / 9)) * np.exp(-t * 4.2) + 0.5 * rumble(rng, len(t)) * np.exp(-t * 5)


def tell(kok, j):
    h = int(j["key"], 16)
    rng = np.random.default_rng(h)
    name, speed, by, pause = WAYS[h % 4]
    parts = [deep(trim(kok.say(j["setup"], GOD, 0.94)), 0.84), deep(trim(kok.say(j["punch"], GOD, speed)), by)]
    parts = [level(p, -19.0) for p in parts]
    at = [0.45, 0.45 + len(parts[0]) / SR + pause]
    if j["after"]:   # closer, quicker: it forgot the microphone was on
        parts.append(level(deep(trim(kok.say(j["after"], GOD, 1.12)), 0.90), -23.0))
        at.append(at[1] + len(parts[1]) / SR + 1.15)
    n = int((at[-1] + len(parts[-1]) / SR + 2.3) * SR)
    dry, send = np.zeros(n), np.zeros(n)
    for i, (p, t) in enumerate(zip(parts, at)):
        k = int(t * SR)
        dry[k: k + len(p)] += p
        send[k: k + len(p)] += p * (0.35 if i == 2 else 1.0)
    wet = signal.fftconvolve(send, hall(rng))[:n]
    env = signal.sosfiltfilt(signal.butter(1, 1.2, fs=SR, output="sos"), np.abs(send))
    low = rumble(rng, n) * (0.012 + 0.16 * np.clip(env, 0, 1))   # the ground answers when it speaks
    k = int((at[1] - 0.12) * SR)
    b = thud(rng)[: n - k]
    low[k: k + len(b)] += 0.20 * b
    x = dry * 0.8 + wet * 0.62 + low
    x[: int(0.4 * SR)] *= np.linspace(0, 1, int(0.4 * SR))
    x[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR)) ** 1.5
    x = np.tanh(x / np.abs(x).max() * 1.5) * 0.72
    return x.astype(np.float32), [round(at[1], 2), round(at[2], 2) if j["after"] else 0, round(n / SR, 1)], name


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--some", type=int, default=0, help="only the first N (a try)")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    old = {}
    if MANIFEST.exists() and not args.force:
        old = {r[0]: r for r in json.loads(MANIFEST.read_text(encoding="utf-8").split("window.CFT_JOKEVO = ")[1].rstrip().rstrip(";"))["list"]}
    todo, rows, t0, kok, waits = jokes()[: args.some or None], [], time.time(), None, []
    assert len({j["key"] for j in todo}) == len(todo)
    with ThreadPoolExecutor(4) as ex:
        for j in todo:
            f = OUT / (j["key"] + ".mp3")
            words = [j["setup"], j["punch"], j["after"]]
            if f.exists() and j["key"] in old and old[j["key"]][4:] == words:
                rows.append(old[j["key"]])
                continue
            kok = kok or Kokoro()
            x, at, _ = tell(kok, j)
            assert np.isfinite(x).all() and len(x) > 3 * SR, j
            waits.append(ex.submit(mp3, x, f))
            rows.append([j["key"], *at, *words])
        for w in waits:
            w.result()
    MANIFEST.write_bytes(("/* City Fun Time: the jokes from above (made by tools/voice_jokes.py from tools/jokes.txt; do not edit by hand).\n"
                          "   [clip, punchline at s, mutter at s (0 = none), length s, setup, punchline, mutter] */\n"
                          "window.CFT_JOKEVO = " + json.dumps({"dir": DIR, "list": rows}, separators=(",", ":"), ensure_ascii=False) + ";\n").encode("utf-8"))
    for p in OUT.glob("*.mp3"):
        if not args.some and p.stem not in {r[0] for r in rows}:
            p.unlink()
    print("%d jokes, %d new, %.1f min, %.1f MB, %.0f s" % (len(rows), len(waits), sum(r[3] for r in rows) / 60, sum(p.stat().st_size for p in OUT.glob("*.mp3")) / 1e6, time.time() - t0))


if __name__ == "__main__":
    main()
