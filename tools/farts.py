"""The three whoopee cushion sounds (vo/cftfart1/): real recordings, trimmed, a little deeper, evened out and loud.

    python tools/farts.py FOLDER      FOLDER holds the originals from Wikimedia Commons, named as in TAKES
    python -I C:/Users/arkvi/Documents/CLAUDE/APP_MAKER/media/r2_deploy.py --only=vo/cftfart1/    then upload

2026-12-28, the user: "replace the existing sound with 3 better sounding farts and louder". Played by fartSound in cft-chaos.js.
Licences (credited in the game's settings; the changed clips stay under the same licence):
  long     "Flatulence.wav" by JohnSumisu, CC BY-SA 3.0, commons.wikimedia.org/wiki/File:Flatulence.wav
  wobble   "Flatulences 03°2° JJZh.ogg" by Prononcateur, CC BY-SA 4.0, commons.wikimedia.org/wiki/File:Flatulences_03°2°_JJZh.ogg
  sputter  "Flatulence d'Aimée.ogg" by PlatypussyPatrick, CC BY-SA 4.0, commons.wikimedia.org/wiki/File:Flatulence_d'Aimée.ogg
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy import signal

SR = 24000
OUT = Path(__file__).resolve().parents[2] / "APP_MAKER" / "media" / "public" / "vo" / "cftfart1"
# name: file, from s, to s, how much deeper it is played
TAKES = {"long": ("flatulence.wav", 1.03, 3.1, 0.95), "wobble": ("flatulences-03.ogg", 0.28, 1.44, 0.9), "sputter": ("flatulence-aimee.ogg", 0.13, 1.12, 0.92)}


def make(src, a, b, by, out):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = signal.sosfilt(signal.butter(2, 45, "high", fs=SR, output="sos"), np.frombuffer(raw, np.float32)[int(a * SR):int(b * SR)])
    x = signal.resample(x, int(len(x) / by))
    env = np.sqrt(signal.sosfiltfilt(signal.butter(1, 12, fs=SR, output="sos"), x ** 2).clip(0) + 1e-9)
    top = env.max()
    x = x / top * (top / np.maximum(env, top * 0.06)) ** 0.45 * np.clip((env / top - 0.025) / 0.05, 0, 1)   # evened out, the room noise gated
    x = np.tanh(x * 0.95)
    x *= 0.97 / np.abs(x).max()
    n = SR // 80
    x[: n // 3] *= np.linspace(0, 1, n // 3)
    x[-n * 4:] *= np.linspace(1, 0, n * 4)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "96k", str(out)], input=(x * 32767).astype("<i2").tobytes(), check=True)
    print("%-8s %.2f s, %.1f dB" % (out.stem, len(x) / SR, 20 * np.log10(x.std())))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (f, a, b, by) in TAKES.items():
        make(Path(sys.argv[1]) / f, a, b, by, OUT / (name + ".mp3"))
