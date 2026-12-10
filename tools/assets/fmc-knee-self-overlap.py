"""Blender diagnostic: non-adjacent triangle overlaps within a fixed knee region.
Run: blender -b --python-exit-code 1 --python fmc-knee-self-overlap.py -- INPUT_DIR
INPUT_DIR/screen.json lists cases; each NNN.npz contains posX_verts/negX_verts
(shape T,3,3) and posX_ids/negX_ids (shape T,3), using fixed welded IDs.
This is a discrete region diagnostic, not a complete self-collision certificate.
"""
import json
import sys
from pathlib import Path
import numpy as np
from mathutils.bvhtree import BVHTree

def count_overlap(vertices, ids):
    if vertices.ndim != 3 or vertices.shape[1:] != (3, 3) or not len(vertices):
        raise ValueError("Expected nonempty triangle positions")
    if ids.shape != vertices.shape[:2] or not np.issubdtype(ids.dtype, np.integer):
        raise ValueError("Invalid welded vertex IDs")
    if not np.isfinite(vertices).all() or np.any(ids < 0):
        raise ValueError("Invalid triangle data")
    v = vertices.reshape(-1, 3).tolist()
    tree = BVHTree.FromPolygons(v, [(i, i + 1, i + 2) for i in range(0, len(v), 3)],
                               all_triangles=True, epsilon=0)
    return sum(1 for a, b in tree.overlap(tree)
               if a < b and not set(ids[a]).intersection(ids[b]))

def main(folder):
    rows = json.loads((folder / "screen.json").read_text())
    if not isinstance(rows, list) or not rows:
        raise ValueError("Missing cases")
    for i, row in enumerate(rows):
        with np.load(folder / f"{i:03}.npz", allow_pickle=False) as data:
            row["self"] = {s: count_overlap(data[s + "_verts"], data[s + "_ids"])
                           for s in ("posX", "negX")}
        print(row["id"], row["self"], flush=True)
    (folder / "self.json").write_text(json.dumps(rows, indent=2) + "\n")

if __name__ == "__main__":
    main(Path(sys.argv[sys.argv.index("--") + 1]))
