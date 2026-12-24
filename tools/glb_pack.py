"""A small GLB writer for the game's own static shapes (2026-12-24): one node per mesh, packed attributes, about a third of the
size of Blender's float export. Used by tree_models.py, prop_models.py and city_models.py (numpy only, runs inside Blender too).

    write(path, {name: {"p": (n, 3) metres, y up, "n": (n, 3), "i": (m,), "c": (n, 3) 0..1 or None, "k": (n,) or None, "uv": (n, 2) or None}})

Positions are int16 steps of node.extras.q metres (cft-world unpackGeo multiplies them back), normals int8, colours, surface
classes and uv normalised bytes / shorts. three's GLTFLoader reads the file as usual (KHR_mesh_quantization).
"""
import json
import struct

import numpy as np


def write(path, meshes):
    blob, views, acc, ms, nodes = bytearray(), [], [], [], []

    def add(a, comp, kind, norm=False, target=34962, mm=None):
        a = np.ascontiguousarray(a)
        while len(blob) % 4:
            blob.append(0)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": target})
        if a.ndim == 2:
            views[-1]["byteStride"] = a.strides[0]
        blob.extend(a.tobytes())
        d = {"bufferView": len(views) - 1, "componentType": comp, "count": len(a), "type": kind}
        if norm:
            d["normalized"] = True
        if mm:
            d["min"], d["max"] = mm
        acc.append(d)
        return len(acc) - 1

    pad = lambda a, w: np.concatenate([a, np.zeros((len(a), w - a.shape[1]), a.dtype)], 1)
    for name, m in meshes.items():
        p = np.asarray(m["p"], np.float64)
        q = max(1e-5, float(np.abs(p).max()) / 32700)
        ip = np.round(p / q).astype(np.int16)
        at = {"POSITION": add(pad(ip, 4), 5122, "VEC3", mm=(ip.min(0).tolist(), ip.max(0).tolist())),
              "NORMAL": add(pad(np.round(np.asarray(m["n"]) * 127).astype(np.int8), 4), 5120, "VEC3", True)}
        if m.get("c") is not None:
            at["_COL"] = add(pad(np.round(np.clip(m["c"], 0, 1) * 255).astype(np.uint8), 4), 5121, "VEC3", True)
        if m.get("k") is not None:
            at["_MK"] = add(np.asarray(m["k"]).astype(np.uint8), 5121, "SCALAR")
        if m.get("uv") is not None:
            uv = np.asarray(m["uv"], np.float64)
            at["TEXCOORD_0"] = add(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16), 5123, "VEC2", True)
        i = np.asarray(m["i"]).ravel()
        idx = add(i.astype(np.uint16), 5123, "SCALAR", target=34963) if len(p) < 65535 else add(i.astype(np.uint32), 5125, "SCALAR", target=34963)
        ms.append({"name": name, "primitives": [{"attributes": at, "indices": idx}]})
        nodes.append({"name": name, "mesh": len(ms) - 1, "extras": {"q": q}})
    while len(blob) % 4:
        blob.append(0)
    g = {"asset": {"version": "2.0", "generator": "City Fun Time glb_pack.py"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"],
         "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": ms, "accessors": acc, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}
    j = json.dumps(g, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(blob)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(blob), b"BIN\0") + bytes(blob))
    return 28 + len(j) + len(blob)


def from_blender(o):
    """A joined Prop (prop_models.py: _COL, _MK vertex attributes, z up, faces +y) as packed arrays, y up, corners merged."""
    me = o.data
    me.calc_loop_triangles()
    nl = len(me.loops)
    vi = np.empty(nl, np.int32); me.loops.foreach_get("vertex_index", vi)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    no = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get("vector", no); no = no.reshape(-1, 3)
    col = np.empty(len(co) * 3, np.float32); me.attributes["_COL"].data.foreach_get("vector", col); col = col.reshape(-1, 3)
    mk = np.empty(len(co), np.float32); me.attributes["_MK"].data.foreach_get("value", mk)
    tl = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("loops", tl)
    row = np.concatenate([vi[:, None].astype(np.float64), np.round(no * 40)], 1)
    _, first, inv = np.unique(row, axis=0, return_index=True, return_inverse=True)
    v = vi[first]; yup = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
    return {"p": yup(co[v]), "n": yup(no[first]), "c": col[v], "k": np.round(mk[v]), "i": np.asarray(inv).ravel()[tl]}
