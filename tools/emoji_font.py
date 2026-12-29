"""A small colour font with the newer emoji the game uses (2019 on), for computers and phones whose own font lacks them.

    python tools/emoji_font.py NotoColorEmoji-Regular.ttf     writes theme/assets/cft-emoji.woff2, then run tools/assets.py

2026-12-28, the user: "some items have a square box instead of an icon ... in menu gui and the hud": Windows 10 stops at the emoji of
2019, older phones earlier. cft-kit.js loads the font only where one is missing (family "cft-emoji" in every font list). Run this
again after using a new emoji; --check lists the ones the font does not have. The source: Noto Color Emoji, SIL Open Font License
(github.com/google/fonts/tree/main/ofl/notocoloremoji). Needs fonttools + brotli.
"""
import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "theme" / "assets" / "cft-emoji.woff2"
# the blocks and single signs added since Emoji 12 (2019)
NEW = re.compile("[\U0001F7E0-\U0001F7F0\U0001F90C-\U0001F90F\U0001F93F\U0001F971-\U0001F972\U0001F977-\U0001F97F\U0001F9A3-\U0001F9AF\U0001F9BA-\U0001F9BF\U0001F9C3-\U0001F9CF\U0001FA70-\U0001FAFF\U0001F90D\U0001F90E\U0001F6D5-\U0001F6D7\U0001F6DC-\U0001F6DF\U0001F6FA-\U0001F6FC]")


def used():
    files = [*(ROOT / "theme" / "assets").glob("cft-*.js"), ROOT / "theme" / "assets" / "app.css", *(ROOT / "client_code").rglob("*.*"), *(ROOT / "server_code").rglob("*.py")]
    return {ord(c) for f in files if f.is_file() for c in NEW.findall(f.read_text(encoding="utf-8", errors="replace"))}


want = used()
if "--check" in sys.argv:
    gone = want - set(TTFont(OUT).getBestCmap())
    print("missing in cft-emoji.woff2:", " ".join(map(chr, sorted(gone))) or "none")
    sys.exit(1 if gone else 0)
font = TTFont(sys.argv[1])
o = subset.Options(flavor="woff2", layout_features=[], name_IDs=[0, 1, 2, 13, 14], notdef_outline=False, hinting=False)
s = subset.Subsetter(o)
s.populate(unicodes=sorted(want))
s.subset(font)
if "SVG " in font:   # the same pictures twice: every browser that lacks these emoji reads the COLR ones
    del font["SVG "]
font.flavor = "woff2"
font.save(OUT)
print("%d emoji, %d KB" % (len(want), OUT.stat().st_size // 1024))
