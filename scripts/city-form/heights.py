#!/usr/bin/env python3
"""
City form, step 2 of 3: a height for each outline, where a satellite saw one.

Outside Bangkok almost no building in Thailand has a recorded height. Google Open
Buildings 2.5D Temporal (2023, CC BY 4.0) models them from Sentinel-2 images.
The rule is City Hub's own (scripts/bake-city-buildings.py):
  median height inside the outline, from at least 24 m2 and at least half of it
  seen as built. Anything less stays unknown. No default, no guess from type.
A recorded height always wins; this only fills gaps.

  python3 scripts/city-form/heights.py RAW_DIR OUT_DIR TILE_INDEX.json
"""
import concurrent.futures as cf
import json
import os
import sys
from pathlib import Path

os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_MAX_RETRY="4", GDAL_HTTP_RETRY_DELAY="2", GDAL_HTTP_MULTIPLEX="YES", VSI_CACHE="TRUE")
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import transform
from rasterio.windows import from_bounds

RAW, OUT, TILES = Path(sys.argv[1]), Path(sys.argv[2]), json.load(open(sys.argv[3]))
ANCHORS = json.load(open(Path(__file__).with_name("anchors.json")))
OUT.mkdir(parents=True, exist_ok=True)
RES, HALF = 1.0, 1060  # read at 1 m: the model itself resolves about 4 m


def city(cid):
    at = ANCHORS[cid]
    features = json.load(open(RAW / f"{cid}.json"))["buildings"]["solids"]["features"]
    epsg = 32647 if at["lng"] < 102 else 32648
    best = None
    for zone in (epsg, 65295 - epsg):
        (cx,), (cy,) = transform("EPSG:4326", f"EPSG:{zone}", [at["lng"]], [at["lat"]])
        size = int(2 * HALF / RES)
        height, seen, touched = np.zeros((size, size), "f4"), np.zeros((size, size), "f4"), 0
        for e, uri, x0, y1, sx, _, w, h in TILES:
            x1, y0 = x0 + w * sx, y1 - h * sx
            l, r, b, t = max(cx - HALF, x0), min(cx + HALF, x1), max(cy - HALF, y0), min(cy + HALF, y1)
            if e != zone or l >= r or b >= t:
                continue
            with rasterio.open(uri.replace("gs://", "/vsicurl/https://storage.googleapis.com/")) as src:
                shape = (max(1, round((t - b) / RES)), max(1, round((r - l) / RES)))
                part = src.read([2, 3], window=from_bounds(l, b, r, t, src.transform), out_shape=(2, *shape), masked=True).filled(0)
            i, j = round((cy + HALF - t) / RES), round((l - cx + HALF) / RES)
            hh, ww = min(shape[0], size - i), min(shape[1], size - j)
            here = part[1][:hh, :ww] > seen[i:i + hh, j:j + ww]
            height[i:i + hh, j:j + ww][here] = part[0][:hh, :ww][here]
            seen[i:i + hh, j:j + ww][here] = part[1][:hh, :ww][here]
            touched += 1
        if touched and (best is None or (seen > 0.5).sum() > best[3]):
            best = (zone, height, seen, int((seen > 0.5).sum()), cx, cy)
        if best is not None and best[3] > 20000:
            break
    out = [None] * len(features)
    if best:
        zone, height, seen, _, cx, cy = best
        shapes = []
        for i, f in enumerate(features):
            polys = []
            for poly in f["geometry"]["coordinates"]:
                rings = []
                for ring in poly:
                    xs, ys = transform("EPSG:4326", f"EPSG:{zone}", [p[0] for p in ring], [p[1] for p in ring])
                    rings.append(list(zip(xs, ys)))
                polys.append(rings)
            shapes.append(({"type": "MultiPolygon", "coordinates": polys}, i + 1))
        owner = rasterize(shapes, out_shape=height.shape, transform=from_origin(cx - HALF, cy + HALF, RES, RES), dtype="int32")
        ok = (owner > 0) & (seen >= 0.5) & (height > 0)
        size = np.bincount(owner.ravel(), minlength=len(features) + 1)
        order = np.argsort(owner[ok], kind="stable")
        ids, values = owner[ok][order], height[ok][order]
        for i, start, count in zip(*np.unique(ids, return_index=True, return_counts=True)):
            if count >= 24 / RES**2 and count >= size[i] / 2:
                out[i - 1] = round(float(np.median(values[start:start + count])), 1)
    json.dump(out, open(OUT / f"{cid}.json", "w"))
    got = [h for h in out if h]
    return f"{cid}: {len(got)}/{len(out)} median {np.median(got) if got else 0:.1f} max {max(got) if got else 0:.0f}"


if __name__ == "__main__":
    todo = [c for c in ANCHORS if (RAW / f"{c}.json").exists() and not (OUT / f"{c}.json").exists()]
    with cf.ProcessPoolExecutor(12) as pool:
        for job in cf.as_completed({pool.submit(city, c): c for c in todo}):
            try:
                print(job.result(), flush=True)
            except Exception as error:  # noqa: BLE001
                print("FAILED", error, flush=True)
