"""Refresh the theme assets' cache-busting hashes in anvil.yaml (and icons.css).

    python tools/assets.py          (no -I: it needs PyYAML)

native_deps.head_html in anvil.yaml loads the app's own files as _/theme/<file>?v=<hash>. After changing any of them,
run this so browsers fetch the new copy. It also rebuilds icons.css from lh-kit.js. Anvil's own IDE edits to
head_html (Native Libraries) are kept: only the ?v= values change, and an engine file the loader names (ALL in cft-kit.js)
but head_html doesn't gets its tag.
"""
import hashlib
import pathlib
import re
import subprocess
import sys

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS = ROOT / "theme" / "assets"


class _Dumper(yaml.SafeDumper):
    pass


def _str(dumper, data):
    """Multi-line strings (head_html) as readable | blocks: easier diffs, and the legal/SEO kits patch that shape."""
    if "\n" in data:
        data = "\n".join(line.rstrip() for line in data.split("\n"))  # trailing spaces would force the quoted style
        return dumper.represent_scalar("tag:yaml.org,2002:str", data, style="|")
    return dumper.represent_scalar("tag:yaml.org,2002:str", data)


_Dumper.add_representer(str, _str)


def dump(meta):
    return yaml.dump(meta, Dumper=_Dumper, sort_keys=True, allow_unicode=True, width=120)


def main():
    subprocess.run([sys.executable, "-I", str(ROOT / "tools" / "build_icons.py")], check=True)
    path = ROOT / "anvil.yaml"
    meta = yaml.safe_load(path.read_text(encoding="utf-8"))
    head = meta["native_deps"]["head_html"]

    def fresh(m):
        f = ASSETS / m.group(1)
        if not f.exists():
            sys.exit("head_html loads _/theme/%s, but theme/assets/%s doesn't exist" % (m.group(1), m.group(1)))
        return "_/theme/%s?v=%s" % (m.group(1), hashlib.sha1(f.read_bytes()).hexdigest()[:10])

    # an engine file without a tag would load from the browser's old copy for ever: add what the loader (ALL in cft-kit.js) names
    order = re.findall(r"'([\w.-]+\.js)'", re.search(r"var ALL = \[(.*?)\]", (ASSETS / "cft-kit.js").read_text(encoding="utf-8"), re.S).group(1))
    for name in order:
        if "_/theme/%s?v=" % name not in head:
            line = re.search(r'^( *)<meta name="cft-asset" content="_/theme/cft-game\.js\?v=[0-9a-f]+">', head, re.M)
            head = head[:line.start()] + '%s<meta name="cft-asset" content="_/theme/%s?v=0">\n' % (line.group(1), name) + head[line.start():]
            print("anvil.yaml: %s added" % name)
    new = re.sub(r"_/theme/([\w.\-/]+)\?v=[0-9a-f]+", fresh, head)
    block = "head_html: |" in path.read_text(encoding="utf-8")
    if new != meta["native_deps"]["head_html"] or not block:
        meta["native_deps"]["head_html"] = new
        path.write_text(dump(meta), encoding="utf-8", newline="\n")
        print("anvil.yaml: asset hashes updated")
    else:
        print("anvil.yaml: asset hashes already current")


if __name__ == "__main__":
    main()
