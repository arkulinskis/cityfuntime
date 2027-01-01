"""Real clouds for the sky dome (2027-01-01), cut out of Poly Haven panoramas (CC0) after the threejs-polyhaven-sky skill.

    "C:/Program Files/Python311/python.exe" tools/sky_clouds.py FOLDER_WITH_THE_4K_HDR_FILES

The city's clock changes the sky's colours all day, so the photo itself can't hang there. From each panorama only the
clouds are kept: where they are (alpha) and how the light falls on them (shade, 128 = average). The dome's shader
(cft-world.js skyMat) paints them in the colours of the hour. Each picture is turned so its sun stands in the middle
(u = 0.5), so the game can turn the lit side of the clouds to its own sun.

Out: theme/assets/clouds-a.jpg  R = fair weather alpha, G = its shade, B = storm shade (a closed cover has no alpha)
     theme/assets/clouds-b.jpg  R = evening alpha, G = its shade
Both 4096 x 1024: the half of the panorama above the horizon, zenith at the top.
"""
import pathlib
import sys

import os
os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "0"
import cv2
import numpy as np

OUT = pathlib.Path(__file__).resolve().parent.parent / "theme" / "assets"
SRC = pathlib.Path(sys.argv[1])
FAIR, EVENING, STORM = "kloofendal_48d_partly_cloudy_puresky", "kloppenheim_06_puresky", "overcast_soil_puresky"


def load(name):
    im = cv2.imread(str(SRC / (name + ".hdr")), cv2.IMREAD_UNCHANGED).astype(np.float32)[:, :, ::-1]   # RGB, linear
    assert im.shape == (2048, 4096, 3), im.shape
    im = im[:1024]
    lum = im @ np.float32([0.2126, 0.7152, 0.0722])
    col = cv2.GaussianBlur(np.minimum(lum, np.percentile(lum, 99.9)), (0, 0), 20).max(axis=0)
    return np.roll(im, 2048 - int(col.argmax()), axis=1)


def wide(a, sigma, small=8):
    """A big soft blur that goes round the seam."""
    s = cv2.resize(a, (a.shape[1] // small, a.shape[0] // small), interpolation=cv2.INTER_AREA)
    p = min(s.shape[1] // 2, int(sigma / small * 3))
    s = np.concatenate([s[:, -p:], s, s[:, :p]], axis=1)
    s = cv2.GaussianBlur(s, (0, 0), sigma / small, borderType=cv2.BORDER_REPLICATE)[:, p:-p]
    return cv2.resize(s, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_CUBIC)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def clouds(im, lo, hi):
    """(alpha, shade): a cloud is whiter than the blue round it; how blue the clear sky is differs by place (paler low down)."""
    q = im[:, :, 0] / np.maximum(im[:, :, 2], 1e-4)                     # red against blue
    s = cv2.resize(q, (512, 128), interpolation=cv2.INTER_AREA)
    s = np.concatenate([s[:, -64:], s, s[:, :64]], axis=1)
    clear = cv2.erode(s, np.ones((25, 61), np.uint8))
    clear = cv2.GaussianBlur(clear, (0, 0), 9)[:, 64:-64]
    clear = cv2.resize(clear, (4096, 1024), interpolation=cv2.INTER_CUBIC)
    a = smooth(lo, hi, (q - clear) / np.maximum(0.25, 1.0 - clear))
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61))          # the shaded belly of a cloud is nearly as blue as the sky: what is ringed by cloud is cloud
    shut = cv2.GaussianBlur(cv2.morphologyEx(cv2.copyMakeBorder(a, 0, 0, 64, 64, cv2.BORDER_WRAP), cv2.MORPH_CLOSE, k), (0, 0), 7)[:, 64:-64]
    a = np.maximum(a, smooth(0.55, 1.0, shut) * 0.92)
    v = np.linspace(0, 1, 1024, dtype=np.float32)[:, None]
    a *= 1 - smooth(0.965, 1.0, v) * 0.6                                # the last bit above the horizon melts into the haze
    return a, shade(im, a)


def shade(im, a):
    lum = np.log(np.maximum(im @ np.float32([0.2126, 0.7152, 0.0722]), 1e-4))
    w = a + 1e-3
    near = wide(lum * w, 14, 2) / np.maximum(wide(w, 14, 2), 1e-3)      # the light of the nearest cloud, carried past its edge
    lum = lum * a + near * (1 - a)
    far = wide(lum * w, 300) / np.maximum(wide(w, 300), 1e-3)           # without the glare round the photo's sun
    return np.clip(0.5 + (lum - far) * 0.42, 0, 1)


def save(name, *planes):
    im = np.stack([np.clip(p, 0, 1) * 255 for p in planes], axis=2).round().astype(np.uint8)
    f = OUT / name
    cv2.imwrite(str(f), im[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 82, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])
    print(f.name, im.shape, f.stat().st_size // 1024, "KB; alpha covers %.0f%%" % (100 * planes[0].mean()))


fa, fs = clouds(load(FAIR), 0.13, 0.48)
ea, es = clouds(load(EVENING), 0.13, 0.5)
st = load(STORM)
save("clouds-a.jpg", fa, fs, shade(st, np.ones(st.shape[:2], np.float32)))
save("clouds-b.jpg", ea, es, np.full_like(es, 0.5))
