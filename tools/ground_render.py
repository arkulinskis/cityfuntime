"""Ground textures re-rendered in Blender (2026-11-27; replaces tools/ground_textures.py's colour x AO photos).

    blender -b -P tools/ground_render.py [-- name ... --masks]   (no names = all eight layers)

For each layer: the Poly Haven CC0 set (colour, normal, roughness, displacement; cached in
blender-studio/assets/polyhaven) on a 3 x 3 tile plane that is really displaced (1.3 M faces), lit by an even white
sky (so the light comes from everywhere: crevices, gaps between stones and the undersides of leaves go dark the way
they do outside, without a sun direction that would fight the game's own sun). An orthographic camera renders the
centre tile top-down (its neighbours cast the occlusion over the edges, so the tile is seamless):
  theme/assets/ground-<name>.jpg     1024 px colour (the game divides it by its average colour; see TEX in cft-world)
  theme/assets/ground-<name>-n.jpg   512 px tangent-space normal map (x = +u, y = +v), rendered from the displaced
                                     surface + the set's own normal map; cft-world's groundify lights it with the sun.
  theme/assets/ground-<name>-m.jpg   512 px masks (2026-12-15): red = height (0 low .. 1 high), green = roughness. The
                                     wet-ground shader (cft-world groundPBR) fills the low parts with water first.
asphalt and sidewalk (2026-12-15, the user: "make it look as much as possible like the enhanced image"): asphalt is a
Poly Haven set like the others; sidewalk is modelled here (slab_maps: cast concrete slabs 1.5 x 2 m on a 6 m tile, with
tooled joints, uneven settling, cracks, chips, stains and gum, over Poly Haven concrete).
Bump `?v=` in loadGround after re-rendering.
"""
import bpy, os, sys, math, tempfile
import numpy as np
sys.path.insert(0, os.path.expanduser("~/Documents/CLAUDE/blender-studio/lib"))
import polyhaven, render

OUT = os.environ.get("GROUND_OUT") or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets")
# game layer -> Poly Haven id, displacement (fraction of one tile), extra normal-map strength
SETS = {
    "asphalt": ("asphalt_02", 0.004, 1.0),
    "sidewalk": ("slabs", 0.006, 1.0),          # modelled: slab_maps()
    "grass": ("leafy_grass", 0.030, 1.0),
    "forest": ("forest_leaves_02", 0.030, 1.0),
    "bricks": ("pavement_03", 0.012, 1.0),
    "sand": ("sand_01", 0.010, 0.8),
    "ground": ("grass_path_3", 0.022, 1.0),
    "path": ("concrete_floor_01", 0.006, 0.8),
}


def load_px(path, size, grey=False):
    """An image file as a float array (size, size[, 3]), row 0 = bottom (v = 0), values as stored (no colour transform)."""
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = "Non-Color"
    im.scale(size, size)
    a = np.empty(size * size * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    a = a.reshape(size, size, 4)
    return a[:, :, 0].copy() if grey else a[:, :, :3].copy()


def save_px(a, path, quality=92):
    """A float array (h, w) or (h, w, 3), row 0 = bottom -> a JPEG / PNG file, values as given."""
    h, w = a.shape[:2]
    if a.ndim == 2:
        a = np.repeat(a[:, :, None], 3, 2)
    out = np.ones((h, w, 4), np.float32)
    out[:, :, :3] = np.clip(a, 0, 1)
    im = bpy.data.images.new("out", w, h, alpha=False)
    im.colorspace_settings.name = "Non-Color"
    im.pixels.foreach_set(out.ravel())
    im.filepath_raw = path
    im.file_format = "PNG" if path.endswith(".png") else "JPEG"
    im.save(quality=quality)
    bpy.data.images.remove(im)


def noise(size, cells, rng):
    """Seamless value noise 0..1 with `cells` cells across."""
    g = rng.random((cells, cells))
    t = np.arange(size) / size * cells
    i = t.astype(int)
    f = t - i
    f = f * f * (3 - 2 * f)
    a, b = g[np.ix_(i % cells, i % cells)], g[np.ix_(i % cells, (i + 1) % cells)]
    c, d = g[np.ix_((i + 1) % cells, i % cells)], g[np.ix_((i + 1) % cells, (i + 1) % cells)]
    fx, fy = f[None, :], f[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


SLAB_M, SLAB_U, SLAB_V = 6.0, 1.5, 2.0      # the tile, a slab along the street (u) and across it (v), in metres


def slab_maps(size=2048):
    """The cast concrete pavement as a texture set (diff, disp, nor, rough in a temp folder), all seamless."""
    rng = np.random.default_rng(11)
    ax = (np.arange(size) + 0.5) / size * SLAB_M
    X, Y = np.meshgrid(ax, ax)
    nu, nv = int(SLAB_M / SLAB_U), int(SLAB_M / SLAB_V)
    iu, iv = (X / SLAB_U).astype(int), (Y / SLAB_V).astype(int)
    fu, fv = X - iu * SLAB_U, Y - iv * SLAB_V
    wob = (noise(size, 48, rng) - 0.5) * 0.010                      # the joints are hand-tooled, not ruler-straight
    e = np.minimum(np.minimum(fu, SLAB_U - fu), np.minimum(fv, SLAB_V - fv)) + wob * 0.5
    # chipped arrises: the edge eats into the slab here and there
    chip = np.clip((noise(size, 70, rng) - 0.74) * 5, 0, 1) * np.clip((noise(size, 9, rng) - 0.45) * 4, 0, 1)
    e2 = e - chip * 0.03
    joint = 1 - np.clip((e2 - 0.004) / 0.005, 0, 1)                 # the open joint itself
    edge = np.clip((e2 - 0.004) / 0.028, 0, 1)
    edge = 1 - (1 - edge) ** 2                                      # its rounded, trowelled shoulder
    rnd = lambda a, b: rng.uniform(a, b, (nv, nu))[iv, iu]
    tone, off = rnd(0.84, 1.1), rnd(-1, 1)
    tilt = rnd(-1, 1) * (fu / SLAB_U - 0.5) + rnd(-1, 1) * (fv / SLAB_V - 0.5)
    # cracks: distance to wandering polylines, wrapped round the tile
    crack = np.full((size, size), 9.0, np.float32)
    for k in range(7):
        si, sj = rng.integers(0, nu), rng.integers(0, nv)
        x, y = (si + rng.uniform(0.15, 0.85)) * SLAB_U, sj * SLAB_V
        a = math.pi / 2 + rng.uniform(-0.5, 0.5)
        for _ in range(rng.integers(9, 18)):
            a += rng.uniform(-0.55, 0.55)
            a += (math.pi / 2 - a) * 0.12
            l = rng.uniform(0.07, 0.18)
            x2, y2 = x + math.cos(a) * l, y + math.sin(a) * l
            px = (X - x + SLAB_M / 2) % SLAB_M - SLAB_M / 2
            py = (Y - y + SLAB_M / 2) % SLAB_M - SLAB_M / 2
            dx, dy = x2 - x, y2 - y
            t = np.clip((px * dx + py * dy) / (l * l), 0, 1)
            crack = np.minimum(crack, np.hypot(px - t * dx, py - t * dy))
            x, y = x2, y2
    crack = crack + (noise(size, 160, rng) - 0.5) * 0.006
    ck = 1 - np.clip((crack - 0.0015) / 0.006, 0, 1)
    maps = polyhaven.texture_maps("concrete_floor_01", "2k")
    worn = polyhaven.texture_maps("concrete_floor_worn_001", "2k")
    half = size // 2                                                # fine aggregate: the photo twice across the tile
    tile2 = lambda a: np.tile(a, (2, 2) + (1,) * (a.ndim - 2))
    agg, aggh = tile2(load_px(maps["diff"], half)), tile2(load_px(maps["disp"], half, True))
    wc, wh, wr = load_px(worn["diff"], size), load_px(worn["disp"], size, True), load_px(worn["rough"], size, True)
    agg, wc = agg / agg.mean((0, 1)), wc / wc.mean((0, 1))
    stain = noise(size, 5, rng) * 0.5 + noise(size, 13, rng) * 0.3 + noise(size, 37, rng) * 0.2
    damp = np.clip((0.22 - e) / 0.22, 0, 1) ** 2 * noise(size, 24, rng)
    g = tone * (0.80 + 0.36 * stain) * (1 - 0.34 * damp)
    col = np.array([0.555, 0.545, 0.525]) * g[:, :, None] * (0.72 + 0.28 * agg) * (0.5 + 0.5 * wc)
    for k in range(46):                                             # old chewing gum and oil drips
        gx, gy, r = rng.uniform(0, SLAB_M), rng.uniform(0, SLAB_M), rng.uniform(0.008, 0.024)
        d = np.hypot((X - gx + SLAB_M / 2) % SLAB_M - SLAB_M / 2, (Y - gy + SLAB_M / 2) % SLAB_M - SLAB_M / 2)
        col *= (1 - 0.5 * np.clip((r - d) / (r * 0.4), 0, 1))[:, :, None]
    col *= (1 - 0.62 * np.maximum(joint, ck))[:, :, None]
    moss = np.clip(joint + np.clip((0.02 - e) / 0.02, 0, 1) * 0.5, 0, 1) * np.clip((noise(size, 11, rng) - 0.5) * 4, 0, 1)
    col = col * (1 - 0.55 * moss[:, :, None]) + np.array([0.25, 0.29, 0.14]) * 0.55 * moss[:, :, None]
    # height in metres: shoulder 5 mm, joint 10 mm, settling +-4 mm, cracks 5 mm, surface 1 mm
    h = edge * 0.005 - joint * 0.010 + off * 0.002 + tilt * 0.005 - ck * 0.005 + (wh - 0.5) * 0.0022 + (aggh - 0.5) * 0.0012
    h += (noise(size, 8, rng) - 0.5) * 0.004                        # shallow dishes where puddles sit
    px = SLAB_M / size
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px)
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
    n = np.dstack([-gx, -gy, np.ones_like(gx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    lo, hi = h.min(), h.max()
    d = tempfile.mkdtemp(prefix="slabs-")
    out = {k: os.path.join(d, k + ".png") for k in ("diff", "disp", "nor", "rough")}
    save_px(col, out["diff"])
    save_px((h - lo) / (hi - lo), out["disp"])
    save_px(n * 0.5 + 0.5, out["nor"])
    save_px(np.clip(0.80 + (wr - wr.mean()) * 0.6 + (stain - 0.5) * 0.2, 0, 1), out["rough"])
    return out


_maps = {}


def maps_for(ph):
    if ph not in _maps:
        _maps[ph] = slab_maps() if ph == "slabs" else polyhaven.texture_maps(ph, "2k")
    return _maps[ph]


def mask_for(name, size=512):
    """ground-<name>-m.jpg: red = height stretched to 0..1 (2nd to 98th percentile), green = roughness, blue spare."""
    maps = maps_for(SETS[name][0])
    h = load_px(maps["disp"], size, True)
    lo, hi = np.percentile(h, 2), np.percentile(h, 98)
    r = load_px(maps["rough"], size, True) if "rough" in maps else np.full((size, size), 0.8)
    save_px(np.dstack([(h - lo) / max(hi - lo, 1e-4), r, np.zeros_like(h)]), os.path.join(OUT, f"ground-{name}-m.jpg"), 90)


def scene_for(name):
    return scene_for_set(*SETS[name])


def scene_for_set(ph, disp, nstr):
    """The displaced 3 x 3 tile plane of one Poly Haven set, sky, camera. -> (plane, material, normals material)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    render.gpu()
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.cycles.samples = 256
    sc.cycles.use_denoising = True
    sc.render.film_transparent = False
    maps = maps_for(ph)
    # plane: 3 x 3 tiles of 1 x 1 (UV repeats per tile), subdivided for real displacement
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=1152, y_subdivisions=1152, size=3)
    pl = bpy.context.active_object
    for l in pl.data.uv_layers[0].data:
        l.uv = (l.uv[0] * 3, l.uv[1] * 3)
    tex = bpy.data.textures.new("disp", "IMAGE")
    tex.image = bpy.data.images.load(maps["disp"])
    tex.image.colorspace_settings.name = "Non-Color"
    tex.extension = "REPEAT"
    d = pl.modifiers.new("disp", "DISPLACE")
    d.texture = tex
    d.texture_coords = "UV"
    d.strength = disp
    d.mid_level = 0.5
    m = bpy.data.materials.new(ph)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    def img(key, nc):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(maps[key])
        if nc:
            n.image.colorspace_settings.name = "Non-Color"
        return n
    col = img("diff", False)
    nt.links.new(col.outputs["Color"], b.inputs["Base Color"])
    if "rough" in maps:
        nt.links.new(img("rough", True).outputs["Color"], b.inputs["Roughness"])
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = nstr
    nt.links.new(img("nor", True).outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    pl.data.materials.append(m)
    # normal-out material (world normal -> colour) for the second pass
    mn = bpy.data.materials.new("normals")
    mn.use_nodes = True
    t2 = mn.node_tree
    for n in list(t2.nodes):
        if n.type != "OUTPUT_MATERIAL":
            t2.nodes.remove(n)
    out = next(n for n in t2.nodes if n.type == "OUTPUT_MATERIAL")
    im2 = t2.nodes.new("ShaderNodeTexImage")
    im2.image = bpy.data.images.load(maps["nor"], check_existing=True)
    im2.image.colorspace_settings.name = "Non-Color"
    nm2 = t2.nodes.new("ShaderNodeNormalMap")
    nm2.inputs["Strength"].default_value = nstr
    t2.links.new(im2.outputs["Color"], nm2.inputs["Color"])
    vm = t2.nodes.new("ShaderNodeVectorMath")
    vm.operation = "MULTIPLY_ADD"
    vm.inputs[1].default_value = (0.5, 0.5, 0.5)
    vm.inputs[2].default_value = (0.5, 0.5, 0.5)
    t2.links.new(nm2.outputs["Normal"], vm.inputs[0])
    em = t2.nodes.new("ShaderNodeEmission")
    t2.links.new(vm.outputs[0], em.inputs["Color"])
    t2.links.new(em.outputs[0], out.inputs["Surface"])
    # even white sky
    w = bpy.data.worlds.new("sky")
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (1, 1, 1, 1)
    bg.inputs[1].default_value = 1.0
    # top-down orthographic camera on the centre tile
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 1.0
    cam.location = (0, 0, 2)
    cam.rotation_euler = (0, 0, 0)
    cam.data.clip_end = 10
    sc.camera = cam
    sc.render.resolution_x = sc.render.resolution_y = 1024
    sc.render.pixel_aspect_x = sc.render.pixel_aspect_y = 1
    return pl, m, mn


def main():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only_masks = "--masks" in a         # just the -m.jpg files (seconds)
    a = [n for n in a if not n.startswith("--")]
    for name in (a or list(SETS)):
        mask_for(name)
        if only_masks:
            continue
        pl, m, mn = scene_for(name)
        sc = bpy.context.scene
        sc.render.image_settings.file_format = "JPEG"
        sc.render.image_settings.quality = 88
        sc.render.filepath = os.path.join(OUT, f"ground-{name}.jpg")
        bpy.ops.render.render(write_still=True)
        # normals: emission only, one clean sample per pixel area (no denoise, no AA blur beyond the filter)
        pl.data.materials[0] = mn
        sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0
        sc.cycles.samples = 16
        sc.cycles.use_denoising = False
        sc.render.resolution_x = sc.render.resolution_y = 512
        sc.render.image_settings.quality = 92
        sc.render.filepath = os.path.join(OUT, f"ground-{name}-n.jpg")
        bpy.ops.render.render(write_still=True)
        print("GROUND", name)


if __name__ == "__main__":
    main()
