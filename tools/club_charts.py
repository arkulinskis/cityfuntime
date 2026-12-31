"""The dance charts of the clubs (theme/assets/cft-club.js): which arrow falls when, worked out from the music itself.

    "C:/Program Files/Python311/python.exe" tools/club_charts.py            all songs -> theme/assets/cft-club-data.js (between the two chart marks)
    "C:/Program Files/Python311/python.exe" tools/club_charts.py --check    only say how well arrows and music agree

Needs numpy, scipy, imageio_ffmpeg and the music library (APP_MAKER/media/public/music). For each song: onsets (rises of 48 frequency bands),
a beat grid of one steady tempo (all songs here have one), then per bar the strongest onsets on that grid, as many as the level allows. A bar
with the same rhythm as two bars before gets the same arrows, so a chorus can be learnt. Which way an arrow points follows the sound: brighter
goes to the right, darker to the left. The game starts the sound with Web Audio at `from`, so all times are seconds of the mp3.

A chart = tokens: gap (base 36, in sixteenths since the one before), then 0-3 = left up down right | a-d + length = hold | A-F = two at once
(left right, left up, left down, up right, up down, down right).
"""
import json
import pathlib
import subprocess
import sys

import numpy as np
from scipy import signal

APP = pathlib.Path(__file__).resolve().parent.parent
MUSIC = APP.parent / "APP_MAKER" / "media" / "public" / "music"
DATA = APP / "theme" / "assets" / "cft-club-data.js"
SR, HOP, B36 = 22050, 110, "0123456789abcdefghijklmnopqrstuvwxyz"
# id: file, beats a minute (looked for within 0.3 of it), section in seconds (its first and last bar), arrows a second: easy, normal, hard
SONGS = {
    "stress": ("dont-stress-out", 114, 25, 82, (0.95, 1.8, 2.9)),
    "love": ("how-do-you-love", 118, 16, 84, (1.0, 2.0, 3.2)),
    "neon": ("high-notes", 89, 0.5, 68, (0.9, 1.7, 2.8)),
    "control": ("losing-control", 114.75, 5, 72, (1.05, 2.1, 3.4)),
    "violins": ("dueling-violins", 132, 4.5, 72, (1.1, 2.2, 3.7)),
    "roller": ("my-love-for-you", 147, 0.5, 66, (1.1, 2.2, 3.6)),
    "leo": ("game-on-leo", 131, 27, 88, (1.1, 2.3, 3.8)),
    "big": ("big-game", 156, 0.5, 72, (1.2, 2.5, 4.2)),
}
PAIR = {(0, 3): "A", (0, 1): "B", (0, 2): "C", (1, 3): "D", (1, 2): "E", (2, 3): "F"}


def load(slug):
    import imageio_ffmpeg
    r = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", str(MUSIC / (slug + ".mp3")), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True)
    return np.frombuffer(r.stdout, np.float32)


def onsets(y):
    f, _, S = signal.stft(y, SR, nperseg=1024, noverlap=1024 - HOP, boundary="zeros")
    S, e, bands = np.abs(S), np.geomspace(40, 9000, 49), []
    for a, b in zip(e[:-1], e[1:]):
        m = (f >= a) & (f < max(b, a + 22))
        bands.append(S[m].sum(0) if m.any() else S[0] * 0)
    L = np.log1p(2000 * np.stack(bands) / np.max(bands))
    F = np.maximum(0, np.diff(L, axis=1, prepend=L[:, :1]))
    bright = (np.stack(bands) * np.arange(48)[:, None]).sum(0) / (np.stack(bands).sum(0) + 1e-9)
    return F, bright


def peaky(o):
    return np.maximum(0, o - np.convolve(o, np.ones(50) / 50, "same"))


def bias():
    """How far the onset curve is from the real moment (seconds): measured on clicks we made ourselves."""
    y = np.zeros(SR * 12, np.float32)
    rng = np.random.default_rng(1)
    for i in range(1, 22):
        k = int(i * 0.5 * SR)
        y[k:k + 900] += (rng.normal(0, 0.4, 900) * np.exp(-np.arange(900) / 200)).astype(np.float32)
    o = peaky(onsets(y)[0].mean(0))
    t = np.arange(len(o)) * HOP / SR
    z = np.sum(o * np.exp(-2j * np.pi * t / 0.5))
    return ((-np.angle(z) / (2 * np.pi) * 0.5) + 0.25) % 0.5 - 0.25


def chart(sid, off, say):
    slug, bpm, a, b, dens = SONGS[sid]
    y = load(slug)
    F, bright = onsets(y)
    o, low = peaky(F.mean(0)), peaky(F[:14].mean(0))
    fps, t = SR / HOP, np.arange(len(o)) * HOP / SR - off
    q = (t > a) & (t < b)
    power = lambda v: abs(np.sum(o * np.exp(-2j * np.pi * t * v / 60)))   # the whole song: a longer ruler is a finer one
    bpm = float(round(max(np.arange(bpm - 0.3, bpm + 0.3, 0.005), key=power), 2))
    if abs(bpm - round(bpm)) < 0.06:
        bpm = float(round(bpm))
    beat = 60 / bpm
    ph = (-np.angle(np.sum(o[q] * np.exp(-2j * np.pi * t[q] / beat))) / (2 * np.pi) * beat) % beat
    # the grid sits where the rises are: slid in steps of 2 ms, on beats and the eighths between them
    soft, ks = np.convolve(o, np.hanning(9) / 4, "same"), np.arange(int(a / beat) + 1, int(b / beat) - 1)
    hit = lambda x: soft[((x + off) * fps).round().astype(int)].sum()
    ph = max(np.arange(ph - beat / 4, ph + beat / 4, 0.002), key=lambda x: hit(x + ks * beat) + 0.5 * hit(x + (ks + 0.5) * beat))
    near = lambda curve, x, w=0.028: curve[max(0, int((x + off - w) * fps)):int((x + off + w) * fps) + 2].max(initial=0)
    # is the beat on the kick or between two? the louder half; and the bar starts where the bass does
    if sum(near(low, ph + k * beat + beat / 2) for k in range(int(a / beat), int(b / beat))) > 1.25 * sum(near(low, ph + k * beat) for k in range(int(a / beat), int(b / beat))):
        ph += beat / 2
    k0 = int(np.ceil((a - ph) / beat))
    down = max(range(4), key=lambda j: sum(near(low, ph + (k0 + j + 4 * i) * beat) for i in range(int((b - a) / beat / 4) - 1)))
    t0 = ph + (k0 + down) * beat
    bars = int((b - t0) / beat / 4)
    six = beat / 4
    slots = np.arange(bars * 16)
    st = np.array([near(o, t0 + i * six) for i in slots])
    br = np.array([bright[int((t0 + i * six + 0.03 + off) * fps)] for i in slots])
    loud = np.array([np.sqrt(np.mean(y[int((t0 + i * six) * SR):int((t0 + (i + 1) * six) * SR)] ** 2)) for i in slots])
    st = st / (np.array([st[max(0, i - 32):i + 32].max() for i in slots]) + 1e-9)
    out, fit = [], []
    for lv, d in enumerate(dens):
        rng, notes, memo = np.random.default_rng(lv + 7), [], {}
        weight = np.array([[1.6, 0, 0, 0, 1.2, 0, 0, 0, 1.45, 0, 0, 0, 1.2, 0, 0, 0], [1.5, 0, 0.75, 0, 1.2, 0, 0.8, 0, 1.4, 0, 0.75, 0, 1.2, 0, 0.85, 0], [1.4, 0.45, 0.9, 0.5, 1.15, 0.45, 0.95, 0.55, 1.35, 0.45, 0.9, 0.5, 1.15, 0.45, 0.95, 0.6]][lv])
        if lv == 1 and bpm < 100:
            weight = weight + np.array([0, 0, 0, 0.55] * 4)
        for bar in range(bars):
            s = st[bar * 16:bar * 16 + 16] * weight
            e = np.clip(loud[bar * 16:bar * 16 + 16].mean() / loud.mean(), 0.7, 1.3)
            if bar in (0, bars - 1):
                e *= 0.6
            want = max(1, int(round(d * beat * 4 * e)))
            pick = sorted(int(i) for i in np.argsort(-s)[:want] if s[i] > 0.07)
            if lv == 2:   # never three sixteenths in a row
                pick = [p for i, p in enumerate(pick) if not (i > 1 and p - pick[i - 2] == 2)]
            key = tuple(pick)
            old = memo.get(key)
            if old and bar - old[0] <= 8 and old[2] < 3:
                lanes = old[1]
                memo[key] = (old[0], old[1], old[2] + 1)
            else:
                lanes, last, last2 = [], notes[-1][1][-1] if notes else -1, -1
                for i, p in enumerate(pick):
                    g = p - pick[i - 1] if i else 8
                    c = br[bar * 16 + p] - (br[bar * 16 + pick[i - 1]] if i else br.mean())
                    w = np.array([1.0, 1.0, 1.0, 1.0]) + np.array([-0.5, 0.25, -0.25, 0.5]) * np.clip(c / (br.std() + 1e-6), -1.2, 1.2)
                    if last >= 0:
                        w[last] *= 0.15 if g > 2 else 0
                    if last2 >= 0 and g <= 2:
                        w[last2] *= 0.6
                    w = np.maximum(w, 0.02 * (np.arange(4) != last))
                    ln = int(rng.choice(4, p=w / w.sum()))
                    lanes.append(ln)
                    last2, last = last, ln
                memo[key] = (bar, lanes, 0)
            notes += [[bar * 16 + p, [ln], 0] for p, ln in zip(pick, lanes)]
        top = np.sort([st[n[0]] * loud[n[0]] for n in notes])[::-1]
        for i, n in enumerate(notes):
            gap = notes[i + 1][0] - n[0] if i + 1 < len(notes) else 8
            before = n[0] - notes[i - 1][0] if i else 8
            if lv and gap >= 6 and before >= 3:
                n[2] = min(gap - (3 if lv == 2 else 4), 12)
            elif lv and n[0] % 8 == 0 and gap >= 3 and before >= 3 and st[n[0]] * loud[n[0]] > top[int(len(top) * (0.1 if lv == 1 else 0.22))]:
                other = [k for k in range(4) if k != n[1][0] and {k, n[1][0]} != {1, 2}]
                n[1] = sorted([n[1][0], other[int(rng.integers(len(other)))]])
        s, at = "", 0
        for n in notes:
            g = n[0] - at
            while g > 35:
                sys.exit("%s: a gap of %d sixteenths" % (sid, g))
            s += B36[g] + (PAIR[tuple(n[1])] if len(n[1]) == 2 else "abcd"[n[1][0]] + B36[n[2]] if n[2] else str(n[1][0]))
            at = n[0]
        out.append(s)
        # how far is the nearest real onset from each arrow?
        d2 = []
        for n in notes:
            c = int((t0 + n[0] * six + off) * fps)
            w = o[c - 14:c + 15]
            if w.max(initial=0) > 0:
                d2.append((int(np.argmax(w * (1 - np.abs(np.arange(29) - 14) / 40))) - 14) / fps * 1000)
        fit.append("%d arrows, %.1f a second, median %+.0f ms, 80%% within %.0f ms" % (len(notes), len(notes) / (bars * 4 * beat), np.median(d2), np.percentile(np.abs(d2), 80)))
    say("%-8s %6.2f bpm, first bar at %.3f, %d bars (%.0f s): %s" % (sid, bpm, t0, bars, bars * 4 * beat, " | ".join(fit)))
    return {"file": slug, "bpm": bpm, "t0": round(t0, 3), "bars": bars, "lv": out}


def main():
    off = bias()
    print("the onset curve is %+.1f ms off (taken into account)" % (off * 1000))
    done = {sid: chart(sid, off, print) for sid in SONGS}
    if "--check" in sys.argv:
        return
    text = DATA.read_bytes().decode("utf-8")
    a, b = "// charts:start (tools/club_charts.py: do not edit by hand)\n", "// charts:end"
    body = "D.CLUB.CHARTS = {\n" + "".join("  %s: %s,\n" % (k, json.dumps(v, separators=(", ", ": "))) for k, v in done.items()) + "};\n"
    i, j = text.index(a) + len(a), text.index(b)
    DATA.write_bytes((text[:i] + body + text[j:]).encode("utf-8"))
    print("written:", DATA.name, len(body), "bytes")


if __name__ == "__main__":
    main()
