"""Townspeople under a crazy hairdo (2026-12-29): cft-figures bareHead() takes a model's own hair off, and its picture still had
that hair's shadow baked in (a dark fringe across the face, a dark patch down the shirt). This works the shadow out again
without the hair, lifts the difference from the picture, and paints a short-cropped scalp in the person's own hair colour.
Only the picture inside the .glb changes; the mesh stays byte for byte the same.

Works on the characters with a name too (one mesh and one picture per part there: the skin and the clothes are done).

    blender -b -P bare_scalp.py -- OUT_DIR THREADS crowd-w3-xxxx.glb [more .glb]     (python tools/cast_models/build.py --bare runs it)
"""
import json
import math
import os
import re
import struct
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from crowd_looks import CROWD

CAST_HAIR = dict(ava="#2a1c16", diego="#141010", grace="#b9b6b2", kenji="#121010", lena="#d8b878", marcus="#0e0c0b", nora="#1a1210",
                 raj="#15110f", zoe="#3a2418", vitalijs="#2a2019")      # build_cast.py CAST hair_col (that file needs MPFB to load)
HAIR_MESH = re.compile(r"^(bob|ponytail|short|afro|long|braid)\d", re.I)   # cft-figures: the same names
CROWN, RX, RZ = 0.105, 0.083, 0.102                      # the skull of cft-hair.js
EDGE = [(0, 2.02), (0.8, 1.98), (1.2, 1.72), (1.45, 1.44), (1.75, 1.44), (2.1, 1.42), (2.55, 1.1), (math.pi, 1.02)]   # its LOW_EDGE


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def hairline(az):
    a = np.abs(az)
    out = np.full_like(a, EDGE[-1][1])
    for (x0, y0), (x1, y1) in zip(EDGE, EDGE[1:]):
        m = (a >= x0) & (a <= x1)
        out[m] = y0 + (y1 - y0) * smooth(x0, x1, a[m])
    return out


def picture(o):
    b = next(n for n in o.data.materials[0].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    look = [b.inputs["Base Color"].links[0].from_node]
    while look:                      # (the import can put a mix with a plain colour in between)
        n = look.pop()
        if n.type == "TEX_IMAGE":
            return n.image
        look += [k.from_node for i in n.inputs for k in i.links]


def bake(o, kind, samples, attr=None):
    size = tuple(picture(o).size)
    nt = o.data.materials[0].node_tree
    img = bpy.data.images.new(kind, *size, alpha=True, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = img
    nt.nodes.active = n
    n.select = True
    out = next(x for x in nt.nodes if x.type == "OUTPUT_MATERIAL")
    old = out.inputs["Surface"].links[0].from_socket
    if attr:
        at = nt.nodes.new("ShaderNodeAttribute")
        at.attribute_name = attr
        em = nt.nodes.new("ShaderNodeEmission")
        nt.links.new(at.outputs["Color"], em.inputs["Color"])
        nt.links.new(em.outputs[0], out.inputs["Surface"])
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.context.scene.cycles.samples = samples
    bpy.ops.object.bake(type="EMIT" if attr else "AO", margin=6)
    nt.links.new(old, out.inputs["Surface"])
    nt.nodes.remove(n)
    a = np.empty(size[0] * size[1] * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(size[1], size[0], 4)


def blur(a, r):
    for ax in (0, 1):
        a = sum(np.roll(a, k, ax) for k in range(-r, r + 1)) / (2 * r + 1)
    return a


def grow(a, r):
    for ax in (0, 1):
        a = np.max([np.roll(a, k, ax) for k in range(-r, r + 1)], 0)
    return a


def one(path, out, threads):
    name = os.path.basename(path).split("-")
    crowd = name[0] == "crowd"
    cid = name[1] if crowd else name[0]
    spec = CROWD[cid] if crowd else dict(hair="own mesh", hair_col=CAST_HAIR[cid])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.render.threads_mode = "FIXED"
    sc.render.threads = threads
    bpy.ops.import_scene.gltf(filepath=path)
    skins = [x for x in bpy.data.objects if x.type == "MESH" and x.vertex_groups]
    called = lambda x: x.data.materials[0].name.split(".")[1] if "." in x.data.materials[0].name else ""      # "ava.bob02.m"
    todo = skins if crowd else [x for x in skins if called(x) == "body"] + [x for x in skins if "suit" in called(x)]
    done = {}
    for o in todo:
        done[picture(o).name] = part(o, cid, spec, crowd, not crowd and o is not todo[0], [x for x in skins if HAIR_MESH.match(called(x))], out)
    put(path, out, cid, done)


def part(o, cid, spec, crowd, cloth, wigs, out):
    sc = bpy.context.scene
    rig = next(x for x in bpy.data.objects if x.type == "ARMATURE")
    if not sc.world:
        sc.world = bpy.data.worlds.new("w")
        sc.world.light_settings.distance = 0.12
    for x in bpy.data.objects:
        x.hide_render = False
    me = o.data
    nv = len(me.vertices)
    co = np.empty(nv * 3, np.float32)
    me.vertices.foreach_get("co", co)
    M = np.array(o.matrix_world)
    co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    hp = np.array(rig.matrix_world @ rig.data.bones["Head"].head_local)
    P = np.stack([co[:, 0] - hp[0], co[:, 2] - hp[2], -(co[:, 1] - hp[1])], 1)      # the game's axes: +y up, the face looks to -z
    names = [g.name for g in o.vertex_groups]
    kind = [0 if re.search("Head|Neck|Lid|Lip", n) else 1 if re.search("Chest|Spine|Arm", n) else 2 if "Hips" in n else 3 if "Hand" in n else 4 for n in names]
    head = names.index("Head")
    grp, hw = np.zeros(nv, int), np.zeros(nv)
    for v in me.vertices:
        s = [0] * 5
        for g in v.groups:
            s[kind[g.group]] += g.weight
            if g.group == head:
                hw[v.index] = g.weight
        grp[v.index] = int(np.argmax(s))
    # the picture's four quarters: skin is where the hands are, hair where there is head and no leg (cft-figures sortTris)
    uv = np.empty(len(me.loops) * 2, np.float32)
    me.uv_layers[0].data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    faces = [(p.index, list(p.vertices), p.loop_start) for p in me.polygons]
    cell = lambda l: (1 if uv[l, 0] > 0.5 else 0) + (2 if uv[l, 1] > 0.5 else 0)
    cnt = np.zeros((4, 5), int)
    for _, vs, l in faces:
        cnt[cell(l), grp[vs[0]]] += 1
    skin = int(np.argmax(cnt[:, 3])) if crowd else 0
    hair_cells = [c for c in range(4) if crowd and spec["hair"] and c != skin and cnt[c, 0] > 60 and not cnt[c, 4]]
    hair_faces = [i for i, vs, l in faces if cell(l) in hair_cells]
    hv = np.zeros(nv, bool)
    for i, vs, l in faces:
        if cell(l) in hair_cells:
            hv[vs] = True
    if not cloth:
        q = P[(hw > 0.6) & ~hv]
        top = q[:, 1].max()
        nz = q[(np.abs(q[:, 0]) < 0.012) & (q[:, 1] > top - 0.23) & (q[:, 1] < top - 0.12)]
        ny = nz[np.argmin(nz[:, 2]), 1]
        y = ny + 0.034
        up = q[q[:, 1] - y > 0.05]
        f, b = up[:, 2].min(), up[:, 2].max()
        sx = np.clip((np.abs(q[q[:, 1] - y > 0.05][:, 0]).max() + 0.003) / 0.0905, 0.8, 1.3)
        sy, sz, z = np.clip((top - y + 0.004) / 0.1145, 0.8, 1.45), np.clip(((b - f) / 2 + 0.003) / 0.111, 0.8, 1.25), np.clip((f + b) / 2 - 0.004, -0.02, 0.02)
        e = np.stack([P[:, 0] / (RX * sx), (P[:, 1] - y) / (CROWN * sy), (P[:, 2] - z) / (RZ * sz)], 1)
        r = np.linalg.norm(e, axis=1) + 1e-6
        below = np.arccos(np.clip(e[:, 1] / r, -1, 1)) - hairline(np.arctan2(e[:, 0], e[:, 2]))      # radians under the hairline
        below = np.where((hw + (grp == 0) > 0.5) & (r < 1.3), below, 1.0)
        # an ear is not hair: it stands out from the side of the head
        behind = q[(np.abs(q[:, 1] - y) < 0.035) & (q[:, 2] > z + 0.03)]      # the head right behind the ears is its widest: what stands out further is ear
        wide = np.abs(behind[:, 0]).max()
        ear = (np.abs(P[:, 0]) > wide + 0.003) & (P[:, 1] < y + 0.045) & (P[:, 2] < z + 0.035)
        print("EARS", cid, "head", round(float(wide), 3), "corners", int(ear.sum()), flush=True)
        below = np.where(ear, np.maximum(below, 0.3), below)
        at = me.attributes.new("below", "FLOAT_COLOR", "POINT")
        val = np.clip(0.5 + below, 0, 1).astype(np.float32)
        at.data.foreach_set("color", np.stack([val, val, val, np.ones(nv, np.float32)], 1).ravel())
    full = bake(o, "ao", 64)
    sk = None if cloth else bake(o, "below", 1, "below")
    for x in wigs:
        x.hide_render = True
    if hair_faces:
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="DESELECT")
        bpy.ops.object.mode_set(mode="OBJECT")
        for i in hair_faces:
            me.polygons[i].select = True
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.separate(type="SELECTED")
        bpy.ops.object.mode_set(mode="OBJECT")
        for x in bpy.data.objects:
            if x.type == "MESH" and x is not o:
                x.hide_render = True
    clean = bake(o, "clean", 64)
    shade = lambda a: 0.25 + 0.75 * np.clip(blur(a[..., 0], 2), 0.0, 1) ** 0.8
    ratio = np.clip(shade(clean) / shade(full), 1, 4)
    tex = picture(o)
    W, H = tex.size
    pix = np.empty(W * H * 4, np.float32)
    tex.pixels.foreach_get(pix)
    pix = pix.reshape(H, W, 4)
    yy, xx = np.mgrid[0:H, 0:W]
    quarter = (xx >= W // 2) * 1 + (yy >= H // 2) * 2 if crowd else xx * 0 + (1 if cloth else 0)
    top = int(np.argmax([cnt[c, 1] if c != skin and c not in hair_cells else -1 for c in range(4)])) if crowd else 1      # the shirt's quarter
    lift = (quarter == skin) | (quarter == top)          # eyes, glasses, brows and shoes stay as they are
    # (Blender counts v upwards, like uv after the import, so the quarters agree with cell())
    pix[..., :3] = np.where(lift[..., None], np.clip(pix[..., :3] * ratio[..., None], 0, 1), pix[..., :3])
    # where the shadow ended sharply a thin dark line stays behind: closed from both sides
    ends = (grow(ratio, 3) / -grow(-ratio, 3) > 1.35) & lift
    shut = np.stack([-grow(-grow(pix[..., c], 4), 4) for c in range(3)], -1)
    soft = blur(ends.astype(np.float32), 2)[..., None]
    pix[..., :3] = pix[..., :3] * (1 - soft) + np.stack([blur(shut[..., c], 1) for c in range(3)], -1) * soft
    if spec["hair"] and not cloth:
        rng = np.random.default_rng(5)
        n = rng.random((H, W)).astype(np.float32)
        grain = blur(n, 1)
        grain = np.clip((grain - 0.5) * 3 + 0.5, 0, 1)
        m = (1 - smooth(-0.05, 0.07, sk[..., 0] - 0.5 + (grain - 0.5) * 0.1)) * (quarter == skin) * (sk[..., 3] > 0.5) * 0.9
        h = spec["hair_col"].lstrip("#")
        hc = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
        hc = hc * 0.62 + 0.035
        paint = hc[None, None] * (0.82 + 0.36 * grain)[..., None] * shade(clean)[..., None] ** 0.5
        pix[..., :3] = pix[..., :3] * (1 - m[..., None]) + paint * m[..., None]
    new = bpy.data.images.new("new", W, H, alpha=True)
    new.colorspace_settings.name = tex.colorspace_settings.name
    new.pixels.foreach_set(pix.ravel())
    sc.render.image_settings.file_format = "WEBP"
    f0 = os.path.join(out, "%s-%s.webp" % (cid, "cloth" if cloth else "skin"))
    new.file_format = "WEBP"
    new.filepath_raw = f0
    new.save(quality=84)
    print("LIFT", cid, o.name, "hair faces", len(hair_faces), "cells", hair_cells, "skin", skin, "lift", round(float(ratio.max()), 2), flush=True)
    return f0


def put(path, out, cid, done):
    """The new pictures back into the .glb: {image name: file}."""
    raw = open(path, "rb").read()
    n0 = struct.unpack("<I", raw[12:16])[0]
    j = json.loads(raw[20:20 + n0])
    bin_ = raw[20 + n0 + 8:]
    new = {im["bufferView"]: done[k] for im in j["images"] for k in done if im["name"] == k.split(".")[0]}
    assert len(new) == len(done), (new, done)
    parts, pos = [], 0
    for i, bv in enumerate(j["bufferViews"]):
        d = open(new[i], "rb").read() if i in new else bin_[bv.get("byteOffset", 0):bv.get("byteOffset", 0) + bv["byteLength"]]
        bv["byteOffset"], bv["byteLength"] = pos, len(d)
        d += b"\0" * (-len(d) % 4)
        parts.append(d)
        pos += len(d)
    j["buffers"][0]["byteLength"] = pos
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    body = struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", pos, 0x004E4942) + b"".join(parts)
    open(os.path.join(out, cid + ".glb"), "wb").write(struct.pack("<III", 0x46546C67, 2, 12 + len(body)) + body)
    print("BARE", cid, "size", 12 + len(body), "was", len(raw), flush=True)


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]
    os.makedirs(a[0], exist_ok=True)
    for p in a[2:]:
        one(p, a[0], int(a[1]))
