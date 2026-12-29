"""The sounds of the city (vo/cftcity1/): loops and one-off sounds for theme/assets/cft-city.js.

    python tools/city_sounds.py FOLDER [name ...]   FOLDER holds the originals, <id>.wav (32 kHz mono); no names = all of them
    python -I C:/Users/arkvi/Documents/CLAUDE/APP_MAKER/media/r2_deploy.py --only=vo/cftcity1/    then upload

Prints the D.CITY_CLIPS line for cft-content.js. Half are made here from noise and tones, half are cut from recordings whose
sources and licences are in docs/dev/city-sounds.md. A loop file is one round with a bit of the next round on both ends, so the
game loops inside it (from 0.25 s) and the silence an mp3 adds is never heard. File names: a-z, 0-9 and dashes only.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 32000
OUT = Path(__file__).resolve().parents[2] / "APP_MAKER" / "media" / "public" / "vo" / "cftcity1"
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".")
R = np.random.default_rng(67)


def band(x, lo, hi, n=2):
    if lo:
        x = signal.sosfilt(signal.butter(n, lo, "high", fs=SR, output="sos"), x)
    return signal.sosfilt(signal.butter(n, hi, "low", fs=SR, output="sos"), x) if hi else x


def T(s):
    return np.arange(int(s * SR)) / SR


def noise(s):
    return R.standard_normal(int(s * SR))


def pink(s):
    n = int(s * SR)
    f = np.fft.rfft(R.standard_normal(n))
    f[1:] /= np.sqrt(np.arange(1, len(f)))
    f[0] = 0
    x = np.fft.irfft(f, n)
    return x / x.std()


def tone(fs, s, decay, amps=None):
    t = T(s)
    return sum((amps[i] if amps else 1 / (i + 1)) * np.sin(2 * np.pi * f * t + i) * np.exp(-t * decay * (1 + 0.35 * i)) for i, f in enumerate(fs))


def put(y, x, at, g=1.0):
    i = int(at * SR)
    m = min(len(x), len(y) - i)
    if m > 0:
        y[i:i + m] += x[:m] * g


def src(name, a=0.0, b=None, by=1.0, lo=60, hi=None):
    sr, x = wavfile.read(SRC / (name + ".wav"))
    x = x[int(a * sr):int(b * sr) if b else None].astype(np.float64) / 32768
    if by != 1:
        x = signal.resample(x, int(len(x) / by))
    return band(x, lo, hi)


def even(x, k=0.6, secs=0.4):   # a steady level for a loop: the loud moments come down, the quiet ones up
    e = np.sqrt(signal.sosfiltfilt(signal.butter(1, 1 / secs, fs=SR, output="sos"), x ** 2).clip(0) + 1e-12)
    return x * (np.median(e) / np.maximum(e, np.median(e) * 0.2)) ** k


def ringing(x, s):   # one round of s seconds out of a longer piece: the end melts into the start
    n, f = int(s * SR), len(x) - int(s * SR)
    y = x[:n].copy()
    w = np.sin(np.linspace(0, np.pi / 2, f))
    y[:f] = y[:f] * w + x[n:n + f] * w[::-1]
    return y


# ---------------------------------------------------------------- loops: name -> one seamless round
def l_far():
    return ringing(even(src("day", 42, 72, lo=90, hi=5000), 0.7, 1.0), 28)


def l_birds():
    x = src("birds", 0.5, 14.5, lo=1500, hi=9000)
    return ringing(x, 13)


def l_rainfall():   # real rain (2026-12-28, the user: "the rain sounds weird": the first one was noise with 1,500 ringing ticks in it)
    x = src("rain1", 7, 35, lo=170, hi=6500)
    y = src("rain1", 14, 42, lo=300, hi=5000)   # the same rain a few seconds later, laid under it: more drops, fewer single ones
    x = even(x / x.std() + 0.6 * y / y.std(), 0.8, 0.5)
    return ringing(x, 26)


def l_wind():
    x, t = pink(13), T(13)
    g = 0.6 + 0.3 * np.sin(2 * np.pi * t / 6 + 1) + 0.15 * np.sin(2 * np.pi * t / 2.4)
    whistle = signal.sosfilt(signal.butter(2, [420, 620], "band", fs=SR, output="sos"), x) * (0.4 + 0.4 * np.sin(2 * np.pi * t / 4))
    return ringing(band(x, 80, 520, 1) * g + whistle, 12)


def l_cricket():
    y = np.zeros(int(9 * SR))
    for f, rate, g in ((4550, 1.0, 1.0), (4200, 0.77, 0.5), (4900, 1.27, 0.35)):   # three of them; a chirp is a handful of wing strokes
        at = R.uniform(0, 0.5)
        while at < 8.7:
            for j in range(5):
                t = T(0.017)
                ph = 2 * np.pi * np.cumsum(f * (1 + 0.012 * np.cos(np.pi * t / 0.017))) / SR + R.uniform(0, 6)
                put(y, (np.sin(ph) + 0.25 * np.sin(2 * ph)) * np.sin(np.pi * t / 0.017) ** 1.3, at + j * 0.031, g * (0.5 + 0.12 * j) * R.uniform(.85, 1))
            at += R.uniform(0.5, 0.72) / rate
    ir = R.standard_normal(int(0.25 * SR)) * np.exp(-T(0.25) * 22)
    w = signal.fftconvolve(y, ir)[: len(y)]
    return ringing(y + w / w.std() * y.std() * 0.45 + band(pink(9), 300, 6000, 1) * 0.012, 8)


def l_car():   # tyres on asphalt with a motor deep under it; the game turns the speed up and down
    x = band(pink(5), 150, 1500, 1) + band(noise(5), 500, 2600, 1) * 0.35
    t = T(5)
    return ringing(x * (1 + 0.08 * np.sin(2 * np.pi * 3 * t)) + 0.5 * sum(np.sin(2 * np.pi * 52 * k * t + k * k) / k for k in range(1, 7)), 4)


def l_engine():   # your own car: a four-stroke's firing beat, a whole number of turns long
    t, f = T(2), 45.0
    x = sum(a * np.sin(2 * np.pi * f * h * t + h * h * 0.7) for h, a in ((0.5, .5), (1, 1), (1.5, .45), (2, .8), (3, .5), (4, .38), (5, .2), (6, .2), (8, .12), (10, .07)))
    puff = (0.5 + 0.5 * np.sin(2 * np.pi * f * t)) ** 3
    nz = ringing(band(noise(2.2), 200, 1800, 1), 2)
    return np.tanh(x * 0.8) + nz * puff * 0.8


def l_purr():
    t = T(4)
    x = np.zeros(int(4.6 * SR))
    for k in np.arange(0, 4.5, 1 / 26):   # a purr is a row of soft knocks, 26 a second, stronger on the way out
        n = 0.035
        put(x, (band(noise(n), 90, 900, 1) + 0.9 * np.sin(2 * np.pi * 140 * T(n))) * np.exp(-T(n) * 95), k + R.uniform(0, 0.004), (0.7 + 0.3 * np.sin(2 * np.pi * k / 2)) * R.uniform(.7, 1))
    breath = band(noise(4.6), 500, 2500, 1) * 0.02
    return ringing(x + breath, 4)


def l_fountain():
    return ringing(even(src("fountain", 6, 27, lo=150), 0.5), 20)


def l_river():   # the same water, slower and deeper: a river, the lake
    return ringing(even(src("fountain", 28, 46, by=0.62, lo=80, hi=5000), 0.6), 26)


def l_fire():
    x = even(src("fire", 1, 21, lo=100), 0.4)
    x = x / x.std() + band(pink(20), 50, 260, 1)[: len(x)] * 0.7
    for _ in range(240):   # and wood that cracks
        n = int(R.uniform(0.004, 0.02) * SR)
        put(x, band(R.standard_normal(n + 8), 700, 6000, 1) * np.exp(-np.linspace(0, 7, n + 8)), R.uniform(0, 19.5), R.uniform(0.3, 1) ** 2 * 14)
    return ringing(x, 19)


def l_works():   # behind the barrier: a digger, clatter, a truck backing up
    return ringing(even(src("constr", 180, 203, lo=80, hi=7000), 0.5), 21)


def l_sizzle():
    return ringing(even(src("fire", 3, 23, lo=900), 0.6), 18)


def l_crowd():   # a terrace: our own street voices, twenty at once and far enough that no word can be made out
    fs, x = sorted((OUT.parent / "cftnpc2").glob("*.mp3")), np.zeros(int(17 * SR))
    for f in R.choice(np.array(fs, dtype=object), 95, replace=False):
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
        v = np.frombuffer(raw, np.float32).astype(np.float64)
        put(x, v / (v.std() + 1e-6), R.uniform(0, 15.5), R.uniform(0.3, 1))
    ir = R.standard_normal(int(0.5 * SR)) * np.exp(-T(0.5) * 9)
    wet = signal.fftconvolve(x, ir)[: len(x)]
    return ringing(even(band(x / x.std() * 0.6 + wet / wet.std() * 0.7, 180, 2600), 0.4, 0.5)[int(0.4 * SR):], 15)


# ---------------------------------------------------------------- one-off sounds: name -> its takes
def s_thunder():
    a, b = src("thunder", 16, 21.5, lo=30, hi=3000), src("thunder2", 4.2, 10.5, lo=30, hi=3000)
    return [a * np.linspace(1, 0, len(a)) ** 1.2, b * np.linspace(1, 0, len(b)) ** 0.8]


def s_siren():   # a long way off: it wails up and down and fades
    t = T(7)
    ph = 2 * np.pi * np.cumsum(950 + 330 * np.sin(2 * np.pi * t / 3.4 - 1.5)) / SR
    x = np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)
    e = signal.fftconvolve(x, R.standard_normal(int(0.8 * SR)) * np.exp(-T(0.8) * 6))[: len(x)]
    return [(x / x.std() * 0.4 + e / e.std() * 0.7) * np.sin(np.pi * t / 7) ** 1.2]


def s_bikebell():
    y = np.zeros(int(1.3 * SR))
    for k in range(7):
        put(y, tone([2350, 3610, 5230], 0.7, 7, [1, .6, .35]), k * 0.045, 0.6 + 0.1 * (k % 2))
    put(y, tone([2350, 3610, 5230], 0.7, 6, [1, .6, .35]), 0.42, 1.1)
    return [y]


def s_shop():   # ding-dong over the door
    y = np.zeros(int(1.7 * SR))
    put(y, tone([1318, 2640, 3970], 1.4, 4, [1, .35, .15]), 0)
    put(y, tone([1046, 2095, 3150], 1.3, 3.6, [1, .35, .15]), 0.28)
    return [y]


def s_walk():   # the soft cuckoo of a Montreal crossing
    y = np.zeros(int(0.55 * SR))
    for f, at in ((1175, 0), (932, 0.22)):
        t = T(0.2)
        put(y, np.sin(2 * np.pi * f * t) * np.sin(np.pi * t / 0.2) ** 0.7, at)
    return [y]


def s_wings():   # a flock going up: papery feathers, every bird a flutter that never quite stops between two flaps
    out = []
    for birds, s in ((5, 1.6), (3, 1.3)):
        t, y = T(s), np.zeros(int(s * SR))
        for b in range(birds):
            rate, ph = R.uniform(8.5, 11), R.uniform(0, 6.28)
            flap = 0.35 + 0.65 * (0.5 + 0.5 * np.sin(2 * np.pi * rate * t * (1 - 0.12 * t) + ph)) ** 1.5
            y += (band(noise(s), 900, 5200, 1) + 0.25 * band(noise(s), 350, 900, 1)) * flap * np.clip(t / 0.12, 0, 1) * np.exp(-t * R.uniform(1.6, 2.6))
        out.append(y)
    return out


def s_bell():   # a church bell: the partials a cast bell has, the hum an octave below
    f = 330
    x = tone([f * r for r in (0.5, 1, 1.2, 1.5, 2, 2.67, 3.01, 4.1)], 5.5, 0.7, [.5, .7, .6, .35, 1, .4, .3, .2])
    put(x, band(noise(0.03), 800, 5000) * np.exp(-T(0.03) * 150), 0, 0.6)
    return [x]


def s_metro():   # under your feet: the train rolls in, squeals, stops
    x = src("metro", 9, 23, lo=30, hi=2500)
    return [x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 0.6]


def modes(lo, hi, n, s, decay, soft=0.5):
    """A thing being struck: n rings at random places between lo and hi Hz, the higher the shorter, so no note stands out."""
    t, y = T(s), np.zeros(int(s * SR))
    for f in np.exp(R.uniform(np.log(lo), np.log(hi), n)):
        y += np.sin(2 * np.pi * f * t + R.uniform(0, 6.28)) * np.exp(-t * decay * (f / lo) ** soft * R.uniform(.7, 1.4)) * R.uniform(.3, 1) * (lo / f) ** 0.3
    return y / np.abs(y).max()


def s_wood():   # a plank cracks, the pieces fall
    out = []
    for lo in (160, 210, 130):
        y = np.zeros(int(1.1 * SR))
        put(y, modes(lo, lo * 9, 22, 0.3, 38), 0.004, 1)
        for k in range(9):   # the crack itself: a burst of tiny snaps
            n = R.uniform(0.004, 0.014)
            put(y, band(noise(n), 900, 8000, 1) * np.exp(-T(n) * 350), R.beta(1, 3) * 0.16, R.uniform(.25, .7))
        for k in range(6):
            q = lo * R.uniform(1.5, 3)
            put(y, modes(q, q * 7, 14, 0.12, 75), 0.2 + 0.12 * k + R.uniform(0, 0.07), R.uniform(.15, .5) * (1 - k / 8))
        out.append(y)
    return out


def s_bin():   # a tin bin goes over, its lid rattles round
    out = []
    for lo in (230, 300):
        y = np.zeros(int(1.6 * SR))
        put(y, modes(lo, lo * 26, 60, 0.7, 7, 0.45), 0, 1)
        put(y, band(noise(0.08), 300, 9000, 1) * np.exp(-T(0.08) * 60), 0, 0.5)
        at, gap = 0.2, 0.16
        while gap > 0.02 and at < 1.45:
            put(y, modes(lo * 2.2, lo * 32, 45, 0.3, 16, 0.4), at + R.uniform(0, 0.02), 0.6 * (gap / 0.16) ** 0.5)
            at += gap
            gap *= 0.85
        out.append(y)
    return out


def s_leaf():   # a bush, a flower bed, a crown of leaves coming down: hundreds of soft brushes, no pops
    out = []
    for s in (1.0, 1.4):
        t, y = T(s), np.zeros(int(s * SR))
        for _ in range(60):
            L = R.uniform(0.05, 0.16)
            e = np.sin(np.pi * T(L) / L) ** 2
            c = R.uniform(2200, 5500)
            put(y, band(noise(L), c * 0.6, c * 1.7, 1) * e, R.beta(1.1, 2.2) * (s - 0.17), R.uniform(.2, .8))
        out.append(y * np.clip(t / 0.03, 0, 1))
    return out


def s_stone():   # stone breaks and the bits roll
    out = []
    for f in (420, 330):
        y = np.zeros(int(1.3 * SR))
        put(y, band(noise(0.18), 70, 1500, 1) * np.exp(-T(0.18) * 28), 0, 1.6)
        for k in range(26):
            at = R.beta(1, 2.4) * 1.1
            put(y, tone([f * R.uniform(2, 6) * r for r in (1, 1.71, 2.6)], 0.05, 110, [1, .7, .5]) + band(noise(0.05), 800, 6000, 1) * np.exp(-T(0.05) * 120) * 0.8, at, R.uniform(.2, .7) * (1 - at / 1.4))
        out.append(y)
    return out


def s_soft():   # something big and squashy: a rubbery boing
    out = []
    for f in (150, 200):
        t = T(0.7)
        ph = 2 * np.pi * np.cumsum(f * (1 + 0.9 * np.exp(-t * 14)) * (1 + 0.16 * np.sin(2 * np.pi * 13 * t) * np.exp(-t * 4))) / SR
        out.append((np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.15 * np.sin(3 * ph)) * np.exp(-t * 6))
    return out


def s_piano():   # somebody dropped a piano: a fistful of wrong keys and the strings going on
    out = []
    for ks in ((28, 33, 34, 40, 45, 51, 52), (24, 30, 31, 37, 42, 46, 58)):
        y = np.zeros(int(3 * SR))
        for n in ks:
            f = 27.5 * 2 ** (n / 12)
            put(y, tone([f * h * np.sqrt(1 + 0.0006 * h * h) for h in range(1, 11)], 2.9, 1.1, [1 / h ** 0.9 for h in range(1, 11)]), R.uniform(0, 0.07), R.uniform(.6, 1))
        put(y, modes(90, 900, 20, 0.4, 25), 0, 5)
        out.append(y)
    return out


def s_dishes():   # cups and plates
    out = []
    for n in (9, 6):
        y = np.zeros(int(1.2 * SR))
        for _ in range(n):
            f = R.uniform(1700, 3800)
            put(y, tone([f * r for r in (1, 1.58, 2.32, 3.4)], 0.35, R.uniform(14, 30), [1, .8, .6, .4]) + 0, R.beta(1, 2) * 0.8, R.uniform(.3, 1))
            put(y, band(noise(0.012), 3000, 12000, 1) * np.exp(-T(0.012) * 300), R.beta(1, 2) * 0.8, .6)
        out.append(y)
    return out


def s_glass():
    a = hits("glass3", 1, 1.4, lo=300)[0]
    return [a, signal.resample(a, int(len(a) * 1.18))]


def s_metal():
    a = hits("pole2", 1, 1.1, lo=80)[0]
    return [a, signal.resample(a, int(len(a) * 0.86))]


def s_crash():   # two cars, or a car and a wall: a thud, sheet metal folding, glass in it
    b, g, out = hits("boom1", 1, 0.8, lo=40, hi=900)[0], s_glass()[1], []
    for lo in (170, 210):
        y = np.zeros(int(1.9 * SR))
        put(y, b / np.abs(b).max(), 0, 0.9)
        for k in range(5):
            put(y, modes(lo * (1 + 0.3 * k), lo * 30, 70, 0.5, 13, 0.4), 0.05 * k * R.uniform(.7, 1.3), 0.8 / (1 + 0.5 * k))
        put(y, band(noise(0.35), 400, 7000, 1) * np.exp(-T(0.35) * 13), 0.01, 0.3)
        put(y, g / np.abs(g).max(), 0.12, 0.5)
        put(y, modes(lo * 3, lo * 30, 40, 0.3, 16, 0.4), 0.75, 0.2)
        out.append(y)
    return out


def s_horn():
    return hits("horn", 3, 0.75, lo=150)


def s_bushorn():
    return hits("bushorn", 2, 0.9, lo=100)


def s_dog():   # three single barks, each let ring out
    return [src("dog", a, b, lo=120, hi=9000) for a, b in ((0.02, 0.42), (1.47, 1.85), (3.33, 3.75))]


def s_coo():
    x = src("coo", 0, None, lo=250, hi=3000)
    n = int(0.15 * SR)
    x[-n:] *= np.linspace(1, 0, n)
    return [x]


def s_boom():
    x = band(pink(2.6), 25, 900, 1) * np.exp(-T(2.6) * 2.6) + 1.6 * np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-T(2.6) * 9)) / SR) * np.exp(-T(2.6) * 3)
    put(x, noise(0.05) * np.exp(-T(0.05) * 60), 0, 1.5)
    return [np.tanh(x * 1.4)]


def hits(name, n, secs, lo=60, hi=None, by=1.0, gap=0.35):
    """The n clearest single sounds of a recording: each starts where it gets loud and lasts secs, or until the next one."""
    x = src(name, by=by, lo=lo, hi=hi)
    e = np.sqrt(signal.sosfiltfilt(signal.butter(1, 30, fs=SR, output="sos"), x ** 2).clip(0) + 1e-12)
    out, used, m = [], [], int(gap * SR)
    for i in np.argsort(e[:: SR // 200])[::-1] * (SR // 200):
        if len(out) >= n:
            break
        if any(abs(i - j) < max(m, int(secs * SR * 0.8)) for j in used) or e[i] < e.max() * 0.2:
            continue
        a = i
        while a > max(0, i - int(0.25 * SR)) and e[a] > e[i] * 0.08:
            a -= 32
        used.append(i)
        y = x[a:a + int(secs * SR)].copy()
        out.append(y * np.minimum(1, np.linspace(3, 0, len(y))))
    return out


# name: how loud in the game
LOOPS = {"far": .5, "birds": .55, "rainfall": .42, "wind": .5, "cricket": .3, "car": .6, "engine": .4, "purr": .5, "sizzle": .3, "crowd": .5, "fountain": .55, "river": .5, "fire": .7, "works": .45}
SHOTS = {"thunder": .9, "siren": .5, "bikebell": .35, "shop": .4, "walk": .16, "wings": .6, "coo": .35, "dog": .75, "bell": .6, "metro": .8, "boom": .9, "horn": .5, "bushorn": .55, "glass": .7, "metal": .6, "bin": .55, "wood": .7, "leaf": .6,
         "stone": .7, "soft": .5, "crash": .85, "piano": .7, "dishes": .5}


def save(name, x, peak, rate="80k"):
    x = x - x.mean()
    pk = np.percentile(np.abs(x), 99.97)
    x = np.tanh(x / pk * 1.1) / np.tanh(1.1) * peak
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", rate, str(OUT / (name + ".mp3"))], input=(x.clip(-1, 1) * 32767).astype("<i2").tobytes(), check=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    only, L, S = sys.argv[2:], {}, {}
    for k, g in LOOPS.items():
        if only and k not in only:
            continue
        x = globals()["l_" + k]()
        L[k] = [round(len(x) / SR, 4), g]
        e = int(0.4 * SR)
        save(k, np.concatenate([x[-int(0.2 * SR):], x, x[:e]]), 0.8)
    for k, g in SHOTS.items():
        if only and k not in only:
            continue
        takes = globals()["s_" + k]()
        S[k] = [len(takes), g]
        for i, x in enumerate(takes):
            n = min(SR // 200, len(x) // 8)
            x = x.copy()
            x[:n] *= np.linspace(0, 1, n)
            x[-n * 6:] *= np.linspace(1, 0, n * 6)
            save(k + str(i), x, 0.92)
    js = lambda d: "{ " + ", ".join("%s: [%g, %g]" % (k, v[0], v[1]) for k, v in d.items()) + " }"
    print("D.CITY_CLIPS = { loops: %s,\n  shots: %s };" % (js(L), js(S)))


if __name__ == "__main__":
    main()
