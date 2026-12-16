"""Download Poly Haven (CC0) models as glTF into a local cache.

  python3 assets/blender/scripts/polyhaven_fetch.py <cache_dir> <res> id [id ...]

Each model lands in <cache_dir>/<id>/<id>.gltf with its textures. Skips ids
already cached. Poly Haven assets are CC0: no attribution required, credited
in docs/credits.md anyway.
"""
import json
import sys
import urllib.request
from pathlib import Path

cache, res, ids = Path(sys.argv[1]), sys.argv[2], sys.argv[3:]
UA = {"User-Agent": "portfolio-asset-fetch/1.0"}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()


for i in ids:
    out = cache / i
    if (out / f"{i}.gltf").exists():
        print("cached", i)
        continue
    files = json.loads(get(f"https://api.polyhaven.com/files/{i}"))
    g = files["gltf"].get(res) or files["gltf"][sorted(files["gltf"])[0]]
    g = g["gltf"]
    out.mkdir(parents=True, exist_ok=True)
    (out / f"{i}.gltf").write_bytes(get(g["url"]))
    total = 0
    for rel, f in g.get("include", {}).items():
        p = out / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        data = get(f["url"])
        p.write_bytes(data)
        total += len(data)
    print("fetched", i, f"{total // 1024} KB")
