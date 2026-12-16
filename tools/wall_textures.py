"""Wall materials for the building facades (2026-12-15; the user: "replace flat grey surfaces with PBR materials: brick,
concrete... add normal maps, roughness variation, dirt, wear, cracks").

    python tools/wall_textures.py [SHEET.jpg]

Packs one photographed Poly Haven set (CC0; cached in blender-studio/assets/polyhaven) per facade style into
  theme/assets/wall-<name>.jpg     1024 px colour x ambient occlusion (the shader divides it by its average colour)
  theme/assets/wall-<name>-n.jpg   512 px: red, green = tangent normal (x right, y up), blue = roughness
The order is cft-gfx's WALL_TEX (= facadeStyle 0..5), which also holds each photo's real size in metres. Bump ?v= there.
"""
import json, pathlib, sys, urllib.request
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "theme" / "assets"
CACHE = ROOT.parent / "blender-studio" / "assets" / "polyhaven"
SETS = {"redbrick": "red_bricks_04", "buffbrick": "whitewashed_brick", "stucco": "grey_plaster_02", "concrete": "concrete_wall_008",
        "siding": "weathered_plank_siding", "stone": "sandstone_blocks_05"}
RES = "2k"


def get(url, dest=None):
    if dest and dest.exists():
        return dest.read_bytes()
    data = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "blender-studio/1.0"}), timeout=120).read()
    if dest:
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
    return data


def maps(asset):
    f = json.loads(get(f"https://api.polyhaven.com/files/{asset}", CACHE / asset / "_files.json"))
    out = {}
    for key, name in (("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough"), ("AO", "ao")):
        if key in f:
            url = f[key][RES]["jpg"]["url"]
            dest = CACHE / asset / RES / url.split("/")[-1]
            get(url, dest)
            out[name] = dest
    return out


def px(path, size, mode="RGB"):
    return np.asarray(Image.open(path).convert(mode).resize((size, size), Image.LANCZOS), np.float32) / 255


def main():
    tiles = []
    for name, asset in SETS.items():
        m = maps(asset)
        c = px(m["diff"], 1024)
        if "ao" in m:
            c = c * (0.35 + 0.65 * px(m["ao"], 1024, "L")[:, :, None])
        n, r = px(m["nor"], 512), px(m["rough"], 512, "L")
        Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(OUT / f"wall-{name}.jpg", quality=86)
        Image.fromarray((np.dstack([n[:, :, 0], n[:, :, 1], r]) * 255).astype(np.uint8)).save(OUT / f"wall-{name}-n.jpg", quality=90, subsampling=0)
        print(name, asset, "rough %.2f" % r.mean(), [(OUT / f"wall-{name}{s}.jpg").stat().st_size // 1024 for s in ("", "-n")], "KB")
        tiles.append(Image.open(OUT / f"wall-{name}.jpg").resize((420, 420)))
    if len(sys.argv) > 1:
        sheet = Image.new("RGB", (1260, 840))
        for i, t in enumerate(tiles):
            sheet.paste(t, (i % 3 * 420, i // 3 * 420))
        sheet.save(sys.argv[1])


if __name__ == "__main__":
    main()
