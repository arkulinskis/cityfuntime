"""The noises creatures make in City Fun Time: small, round and whimsical, no words (2026-12-28, the user: "the creatures can make
noises that are weird and whimsical. the sound too raspy"). Made from smooth sine partials that glide between vowels, so there is
nothing in them that could rasp: no noise, no clipping, no square edges.

    python tools/creature_noises.py        writes media/public/vo/cftnpc2/c-<family><0-9>.mp3 (upload: see voice_npcs.py)

Families (cft-voices.js NOISES picks one per creature): coo, burble, squee, hum, trill, hoot, wow, giggle.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

SR, HERE = 24000, Path(__file__).resolve().parent
OUT = HERE.parents[1] / "APP_MAKER" / "media" / "public" / "vo" / "cftnpc2"
VOWEL = {"oo": (330, 800), "oh": (480, 950), "ah": (780, 1250), "eh": (560, 1800), "ee": (310, 2300), "mm": (240, 700)}


def note(secs, f, vowels, vib=(5.5, 0.012), soft=0.03, tail=0.09):
    """One syllable. f = pitches it glides through, vowels = mouth shapes it glides through."""
    n = int(secs * SR)
    u, t = np.linspace(0, 1, n), np.arange(n) / SR
    k = np.linspace(0, 1, len(f))
    ease = u * u * (3 - 2 * u)
    f0 = np.exp(np.interp(ease, k, np.log(f))) * (1 + vib[1] * np.sin(2 * np.pi * vib[0] * t) * np.clip(u * 4, 0, 1))
    ph = 2 * np.pi * np.cumsum(f0) / SR
    kv = np.linspace(0, 1, max(2, len(vowels)))
    vs = [VOWEL[v] for v in (vowels if len(vowels) > 1 else vowels * 2)]
    f1, f2 = (np.interp(ease, kv, [v[i] for v in vs]) for i in (0, 1))
    out = np.zeros(n)
    for h in range(1, 13):
        fh = f0 * h
        amp = (np.exp(-((fh - f1) / 230) ** 2) + 0.5 * np.exp(-((fh - f2) / 320) ** 2) + (0.55 if h == 1 else 0.0)) / h ** 0.35
        out += np.where(fh < 5200, amp, 0) * np.sin(ph * h)
    a = np.clip(np.minimum(t / soft, (secs - t) / tail), 0, 1)
    return out * (a * a * (3 - 2 * a))


def song(parts, gap=0.04):
    out = [np.zeros(int(0.02 * SR))]
    for p in parts:
        out += [p, np.zeros(int(gap * SR))]
    return np.concatenate(out)


def make(family, r):
    u = r.uniform
    if family == "coo":
        b = u(330, 430)
        return song([note(0.16, [b, b * 1.12], ["oo"]), note(u(0.4, 0.6), [b * 1.1, b * 1.35, b * 0.95], ["oo", "oh", "oo"])], 0.05)
    if family == "burble":   # bubbles coming up
        b = u(200, 270)
        return song([note(u(0.07, 0.13), [b * s, b * s * u(1.6, 2.2)], ["oo", "oh"], soft=0.012, tail=0.05) for s in r.uniform(0.85, 1.7, r.integers(4, 8))], 0.018)
    if family == "squee":
        b = u(620, 800)
        return song([note(0.1, [b, b * 1.3], ["ee"], tail=0.05), note(u(0.28, 0.45), [b * 1.15, b * 1.6, b * 1.3], ["ee", "eh", "ee"], vib=(8, 0.03))], 0.03)
    if family == "hum":
        b = u(150, 200)
        return song([note(u(0.22, 0.34), [b * s, b * s * 1.04], ["mm", "oh", "mm"], tail=0.12) for s in r.choice([1, 1.125, 1.25, 1.5, 1.335], 3, replace=False)], 0.03)
    if family == "trill":
        b = u(480, 620)
        return song([note(u(0.45, 0.6), [b, b * 1.25, b * 1.05], ["oo", "eh"], vib=(u(17, 21), 0.07)), note(0.14, [b * 1.3, b * 1.7], ["ee"])], 0.03)
    if family == "hoot":
        b = u(270, 340)
        return song([note(0.14, [b, b], ["oo"]), note(0.14, [b, b], ["oo"]), note(u(0.35, 0.5), [b * 1.02, b * 1.5, b * 1.42], ["oo"], vib=(6, 0.02))], 0.07)
    if family == "wow":   # a big soft question
        b = u(210, 290)
        return song([note(u(0.55, 0.8), [b * 0.9, b * 1.5, b * 0.8, b * 1.2], ["oo", "ah", "oo", "ee"], vib=(4, 0.02))])
    b = u(380, 480)   # giggle
    m = int(r.integers(4, 7))
    return song([note(0.09, [b * (1.3 - 0.07 * i), b * (1.12 - 0.07 * i)], ["eh", "oh"], soft=0.014, tail=0.05) for i in range(m)], 0.045)


def finish(x):
    x = np.concatenate([x, np.zeros(int(0.35 * SR))])
    y = x.copy()
    for d, g in ((0.031, 0.22), (0.053, 0.16), (0.089, 0.11), (0.143, 0.07)):   # a small tiled room
        k = int(d * SR)
        y[k:] += g * x[:-k]
    y *= 0.085 / np.sqrt(np.mean(y[np.abs(y) > 1e-3] ** 2))
    return y * min(1, 0.85 / np.abs(y).max())


def main():
    import imageio_ffmpeg
    OUT.mkdir(parents=True, exist_ok=True)
    n = 0
    for q, fam in enumerate(["coo", "burble", "squee", "hum", "trill", "hoot", "wow", "giggle"]):
        for i in range(8):
            x = finish(make(fam, np.random.default_rng(100 * q + i + 5)))
            assert np.isfinite(x).all() and 0.3 < len(x) / SR < 2.5, (fam, i, len(x) / SR)
            r = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-codec:a", "libmp3lame", "-b:a", "64k",
                                str(OUT / ("c-%s%d.mp3" % (fam, i)))], input=(x * 32767).astype("<i2").tobytes(), capture_output=True)
            if r.returncode:
                sys.exit(r.stderr.decode("utf-8", "replace"))
            n += 1
    print(n, "noises")


if __name__ == "__main__":
    main()
