"""Take turns: several people (or agents) model on one PC, and it must not run out of memory.

    python -I tools/slots.py blender tools/models_x.py -- args      headless Blender, at most 3 at once on this PC
    with slots.take("browser", 2): ...                              from Python (tools/live/model_shots.py)
"""
import contextlib
import msvcrt
import os
import pathlib
import subprocess
import sys
import tempfile
import time

BLENDER = r"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"


@contextlib.contextmanager
def take(kind, most):
    d = pathlib.Path(tempfile.gettempdir()) / "cft-slots"
    d.mkdir(exist_ok=True)
    said = False
    while True:
        for i in range(most):
            f = open(d / ("%s-%d" % (kind, i)), "a+b")
            try:
                f.seek(0)
                msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError:
                f.close()
                continue
            try:
                yield i
            finally:
                f.seek(0)
                msvcrt.locking(f.fileno(), msvcrt.LK_UNLCK, 1)
                f.close()
            return
        if not said:
            print("waiting for a free %s slot..." % kind, flush=True)
            said = True
        time.sleep(1)


if __name__ == "__main__":
    with take("blender", 3):
        r = subprocess.run([BLENDER, "-b", "--factory-startup", "--python-exit-code", "1", "-P", sys.argv[2]] + sys.argv[3:], capture_output=True, text=True, encoding="utf-8", errors="replace", env=dict(os.environ, PYTHONIOENCODING="utf-8"))
    for line in (r.stdout + r.stderr).splitlines():
        if not line.startswith(("Fra:", "Blender ", "Read prefs", "Saved:", "Info:", "Time:")) and line.strip():
            print(line)
    sys.exit(r.returncode)
