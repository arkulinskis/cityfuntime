"""The voice of the Nosy-O-Meter (cft-finder.js): short words, Kokoro on this PC, clips vo/cftnose1/<key><n>.mp3.

    python tools/voice_finder.py
    python -I C:/Users/arkvi/Documents/CLAUDE/APP_MAKER/media/r2_deploy.py --only=vo/cftnose1/    then upload

The same lines, in the same order, are VO in theme/assets/cft-finder.js (the suite counts them). Needs the Python that has kokoro (3.11).
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from voice_missions import SR, Kokoro, level, mp3, trim  # noqa: E402

OUT = HERE.parents[1] / "APP_MAKER" / "media" / "public" / "vo" / "cftnose1"
VOICE = "bf_emma"
# key: speed, lines
LINES = {
    "on": (1.0, ["Nosy-O-Meter on. Follow the beeps.", "Nose on. Let's be nosy."]),
    "off": (0.95, ["Nose off."]),
    "freezing": (0.88, ["Freezing.", "Brr. Ice cold.", "Freezing cold. Try another way."]),
    "cold": (0.92, ["Cold.", "Still cold.", "Cold, but not hopeless."]),
    "warm": (1.0, ["Warm.", "Ooh. Warm.", "Nice and warm."]),
    "hot": (1.1, ["Hot!", "Hot, hot, hot!", "Very hot! Look between the buildings."]),
    "boiling": (1.18, ["Boiling! It's right here!", "Burning hot! Look around you!", "Ow! You're practically standing on it!"]),
    "warmer": (1.05, ["Warmer.", "Getting warmer.", "Yes, this way."]),
    "colder": (0.95, ["Colder.", "Getting colder.", "No, the other way."]),
    "found": (1.05, ["You found it! Good nose.", "There it is! Wonderfully nosy."]),
    "none": (0.98, ["I smell nothing here. Try a few streets away."]),
}

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    kok = Kokoro()
    for key, (speed, lines) in LINES.items():
        for i, text in enumerate(lines):
            a = level(trim(kok.say(text, VOICE, speed)), -16.0)
            mp3(a, OUT / ("%s%d.mp3" % (key, i)))
            print("%-10s %.1f s  %s" % (key + str(i), len(a) / SR, text))
