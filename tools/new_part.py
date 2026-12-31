"""Start a new part of the game: every file and every list entry it needs, in one go.

    python tools/new_part.py kites "Kites you can fly from rooftops"            a part: G.kites in theme/assets/cft-kites.js, with a test
    python tools/new_part.py kites "..." --needs fun --data --pins secret       it needs G.fun, has its own words file (D.KITES), draws pins on the maps
    python tools/new_part.py --tidy                                             only put the load table in docs/dev/architecture.md in order

It writes the part, its test (tools/live/kitestest.js, --kites) and the entries in: ALL / DATA (cft-kit.js), the table of parts (cft-parts.js),
the suites (tools/live/suites.py), "Parts of the game" (FIX_INDEX.md), the load table (docs/dev/architecture.md) and anvil.yaml. The part loads
and ticks at once and does nothing yet. How to go on: docs/dev/changing-code.md, "Adding a new part". Checks: python tools/quick.py
"""
import argparse
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS = ROOT / "theme" / "assets"
ARCH = ROOT / "docs" / "dev" / "architecture.md"

PART = """/* cft-%(n)s.js (%(day)s): %(what)s.

     G.%(n)s = CFT%(N)s.attach(G, api)   its row: cft-parts.js     words and numbers: %(words)s     test: --%(n)s (tools/live/%(n)stest.js)
     .tick(dt, still)   still = a menu is open or a scene runs: move nothing%(pinsdoc)s
     .destroy()         leaving the game: take down what you put up (meshes, page elements, listeners)
   In the save: G.save.%(n)s, made on first use (st()), so older saves need nothing. */
(function () {
'use strict';
window.CFT%(N)s = { attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, { P, pick, rnd, clamp, gy, dist, onFoot, busy, calm } = CFTParts.tools(G), S = {};
  const st = () => G.save.%(n)s || (G.save.%(n)s = {});

  S.tick = function (dt, still) {
    if (still) return;
  };
%(pins)s  S.destroy = function () {};
  return S;
} };
})();
"""
DATA = """/* cft-%(n)s-data.js (%(day)s): words and numbers for cft-%(n)s.js (%(what)s). Only data: the pages outside the game load it too. */
(function () {
'use strict';
const D = window.CFT_DATA;
D.%(U)s = {
};
})();
"""
TEST = """// %(what)s (%(day)s), run inside the game page by tools/live/game_test.py (--%(n)s). Lines: PASS / FAIL count, INFO is only shown.
window.__%(n)sOut = []; window.__%(n)sDone = false;
(async () => {
  const out = window.__%(n)sOut, ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m), G = window.__cft, U = G.ui;
  window.CFT_TEST = { norender: true, calm: true, outposts: false }; U.closeAll(); G.debugGod = true;
  try {
    ok(!!G.%(n)s, 'the part is there'); G.stepSim(30);
    ok(!G.parts.broken.some(b => b.part === '%(n)s'), 'and ticks');
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  G.debugGod = false; window.__%(n)sDone = true;
})();
"""


def read(p):
    return (ROOT / p).read_text(encoding="utf-8")


def write(p, text):
    (ROOT / p).write_bytes(text.encode("utf-8"))   # bytes: no Windows line ends
    print("  " + str(p))


def once(text, old, new):
    if text.count(old) != 1:
        sys.exit("new_part.py: expected one %r, found %d. Nothing after this line was written." % (old, text.count(old)))
    return text.replace(old, new)


def files(name):
    return re.findall(r"'([\w.-]+\.js)'", re.search(r"var %s = \[(.*?)\]" % name, read("theme/assets/cft-kit.js"), re.S).group(1))


def tidy(new=None):
    """The load table in architecture.md: a row per file of ALL, in that order, numbered."""
    text = read("docs/dev/architecture.md")
    rows = dict(re.findall(r"^\| \d+b? \| ([\w.-]+\.js) \| (.*)$", text, re.M))
    rows.update(new or {})
    order = files("ALL")
    missing = [f for f in order if f not in rows]
    if missing:
        sys.exit("no text for: " + ", ".join(missing))
    table = "".join("| %d | %s | %s\n" % (i, f, rows[f]) for i, f in enumerate(order, 1))
    first = re.search(r"^\| \d+b? \| [\w.-]+\.js \|", text, re.M).start()
    last = [m for m in re.finditer(r"^\| \d+b? \| [\w.-]+\.js \| .*\n", text, re.M)][-1].end()
    write("docs/dev/architecture.md", text[:first] + table + text[last:])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("name", nargs="?")
    ap.add_argument("what", nargs="?")
    ap.add_argument("--needs", default="", help="parts it can't do without, separated by spaces")
    ap.add_argument("--data", action="store_true", help="a words and numbers file of its own")
    ap.add_argument("--pins", default="", help="kind of its pins on the big map: keep, small, secret, fight, move")
    ap.add_argument("--tidy", action="store_true")
    a = ap.parse_args()
    if a.tidy:
        return tidy()
    if not a.name or not a.what or not re.fullmatch(r"[a-z][a-z0-9]{2,14}", a.name):
        sys.exit("A name of 3 to 15 small letters and a description in quotes: python tools/new_part.py kites \"Kites you can fly\"")
    n, parts = a.name, read("theme/assets/cft-parts.js")
    known = set(re.findall(r"name: '(\w+)'", parts))
    if n in known or (ASSETS / ("cft-%s.js" % n)).exists() or re.search(r"\bG\.%s\b" % n, read("theme/assets/cft-game.js")):
        sys.exit("G.%s or cft-%s.js is taken." % (n, n))
    if [x for x in a.needs.split() if x not in known]:
        sys.exit("No such part in cft-parts.js: %s. There are: %s" % (a.needs, " ".join(sorted(known))))
    import datetime
    v = dict(n=n, N=n.capitalize(), U=n.upper(), what=a.what.rstrip("."), day=datetime.date.today().isoformat(),
             words="D.%s (cft-%s-data.js)" % (n.upper(), n) if a.data else "cft-content.js (D.TUNE)",
             pinsdoc="\n     .markers(list)     its pins on the maps: {x, z, color, r, emoji, ring}" if a.pins else "",
             pins="  S.markers = function (list) {};\n" if a.pins else "")
    print("written:")
    write("theme/assets/cft-%s.js" % n, PART % v)
    write("tools/live/%stest.js" % n, TEST % v)
    kit, rows = read("theme/assets/cft-kit.js"), {"cft-%s.js" % n: "`CFT%s` | %s (since %s) | its header |" % (v["N"], v["what"], v["day"])}
    if a.data:
        write("theme/assets/cft-%s-data.js" % n, DATA % v)
        kit = kit.replace("'cft-blocks-data.js'", "'cft-%s-data.js', 'cft-blocks-data.js'" % n)   # in DATA and ALL; blocks-data stays the last data file
        rows["cft-%s-data.js" % n] = "adds `D.%s` | words and numbers of cft-%s.js | its header |" % (v["U"], n)
    write("theme/assets/cft-kit.js", once(kit, "'cft-parts.js'", "'cft-%s.js', 'cft-parts.js'" % n))
    row = "  { name: '%s', is: 'CFT%s',%s%s tick: 'play'%s },   // %s\n" % (
        n, v["N"], " needs: '%s'," % a.needs if a.needs else "", " data: '%s'," % v["U"] if a.data else "", ", pins: '%s'" % a.pins if a.pins else "", v["what"])
    mark = "  // new parts go here"
    write("theme/assets/cft-parts.js", once(parts, mark, row + mark))
    mark = "    # new suites go here"
    write("tools/live/suites.py", once(read("tools/live/suites.py"), mark, '    %-12s("%stest.js", "__%sDone", "__%sOut", 300000, True),\n%s' % ('"%s":' % n, n, n, n, mark)))
    index = read("FIX_INDEX.md")
    line = "| %s | `cft-%s.js`%s | `CFT%s` (`G.%s`) | --%s |\n" % (v["what"], n, ", words in `cft-%s-data.js`" % n if a.data else "", v["N"], n, n)
    at = "| Play-test panel (?debug=1) |"
    write("FIX_INDEX.md", once(index, at, line + at))
    tidy(rows)
    print(subprocess.run([sys.executable, str(ROOT / "tools" / "assets.py")], capture_output=True, text=True).stdout.strip())
    print("G.%s is in the game. Next: write it in theme/assets/cft-%s.js, then python tools/quick.py" % (n, n))


if __name__ == "__main__":
    main()
