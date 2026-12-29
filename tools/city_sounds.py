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


def l_rain():
    x = band(noise(9), 900, 9000, 1) * 0.35 + band(pink(9), 200, 3000, 1) * 0.25
    for _ in range(1500):   # drops: each a tiny ringing tick
        f = R.uniform(1200, 5200)
        put(x, tone([f], 0.018, R.uniform(180, 420), [1]), R.uniform(0, 8.9), R.uniform(0.2, 1.3) ** 2)
    return ringing(x, 8)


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


def l_sizzle():
    x = band(noise(7), 2500, 11000, 1) * 0.25
    for _ in range(1100):
        n = int(R.uniform(0.002, 0.012) * SR)
        put(x, R.standard_normal(n) * np.exp(-np.linspace(0, 6, n)), R.uniform(0, 6.9), R.uniform(0.2, 1) ** 3 * 2.2)
    return ringing(band(x, 1200, 12000, 1), 6)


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


def s_coo():
    out = []
    for f, beats in ((430, ((0, .28), (.36, .62), (1.08, .3))), (395, ((0, .2), (.26, .55)))):
        y = np.zeros(int(1.6 * SR))
        for at, L in beats:
            t = T(L)
            v = f * (1 + 0.09 * np.sin(np.pi * t / L)) * (1 + 0.012 * np.sin(2 * np.pi * 24 * t))
            ph = 2 * np.pi * np.cumsum(v) / SR
            put(y, (np.sin(ph) + 0.22 * np.sin(2 * ph) + 0.05 * np.sin(3 * ph)) * np.sin(np.pi * t / L) ** 0.6 * (0.8 + 0.2 * np.sin(2 * np.pi * 24 * t)), at)
        out.append(y + band(noise(1.6), 300, 900) * 0.01)
    return out


def s_bell():   # a church bell: the partials a cast bell has, the hum an octave below
    f = 330
    x = tone([f * r for r in (0.5, 1, 1.2, 1.5, 2, 2.67, 3.01, 4.1)], 5.5, 0.7, [.5, .7, .6, .35, 1, .4, .3, .2])
    put(x, band(noise(0.03), 800, 5000) * np.exp(-T(0.03) * 150), 0, 0.6)
    return [x]


def s_metro():   # under your feet: it comes, rolls over the joints, and goes
    x, t = band(pink(8), 35, 260, 2), T(8)
    for k in np.arange(0.8, 7, 0.62):
        for d in (0, 0.13):
            put(x, band(noise(0.12), 60, 500) * np.exp(-T(0.12) * 35), k + d, 3.5)
    return [x * np.sin(np.pi * t / 8) ** 1.3]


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
LOOPS = {"far": .5, "birds": .55, "rain": .6, "wind": .5, "cricket": .3, "car": .6, "engine": .4, "purr": .5, "sizzle": .4, "crowd": .5}
SHOTS = {"thunder": .9, "siren": .5, "bikebell": .35, "shop": .4, "walk": .16, "wings": .6, "coo": .35, "bell": .6, "metro": .8, "boom": .9}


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
