"""FMC78 scoped forepaw/torso overlap audit.

Run with Blender 4.5.17:
blender -b -t 4 -P tools/assets/fmc78-paw-contact-audit.py -- <private-build-directory>

The directory must contain arm-playback.glb (14 seconds, 16 fps, 225 frames).
This is a diagnostic on dominant-weight triangle subsets, not a collision solver
or certification of the entire surface or continuous interframe motion.
"""
import bpy, sys, json, numpy as np, hashlib
from pathlib import Path
from mathutils.bvhtree import BVHTree
p = Path(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = 16
sc.render.fps_base = 1
bpy.ops.import_scene.gltf(filepath=str(p / 'arm-playback.glb'))
ob = max((o for o in sc.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
m = ob.data
m.calc_loop_triangles()
t = np.empty(len(m.loop_triangles) * 3, np.int32)
m.loop_triangles.foreach_get('vertices', t)
t = t.reshape(-1, 3)
groups = {g.index: g.name for g in ob.vertex_groups}
def weights(names):
    ids = {i for i, n in groups.items() if n in names}
    if len(ids) != len(names):
        raise ValueError('Missing semantic vertex groups: ' + repr(names))
    return np.array([sum(g.weight for g in v.groups if g.group in ids) for v in m.vertices])
a = weights(['R26H_posX_wrist'])
b = weights(['R26H_negX_wrist'])
c = weights(['pelvis_probe', 'spine_probe', 'chest_probe'])
def faces(w, other):
    return t[np.all((w[t] > .6) & (other[t] < .2), axis=1)]
A = faces(a, b+c)
B = faces(b, a+c)
C = faces(c, a+b)
if min(len(A),len(B),len(C)) == 0:
    raise ValueError('Empty contact audit region')
def overlap(x, y):
    return len([(i,j) for i,j in x[0].overlap(y[0]) if not set(x[1][i]) & set(y[1][j])])
def trees(v, tri):
    ids, ii = np.unique(tri, return_inverse=True)
    return BVHTree.FromPolygons(v[ids].tolist(), ii.reshape(-1,3).tolist(), all_triangles=True), tri
def frame(f):
    sc.frame_set(int(f), subframe=float(f % 1))
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    eo = ob.evaluated_get(dg)
    mm = eo.to_mesh()
    try:
        v = np.empty(len(mm.vertices)*3, np.float32)
        mm.vertices.foreach_get('co', v)
        v = v.reshape(-1,3)
        mat = np.array(eo.matrix_world)
        v = v @ mat[:3,:3].T + mat[:3,3]
        if len(v) != len(m.vertices) or not np.isfinite(v).all():
            raise ValueError('Invalid evaluated mesh')
        x,y,z = [trees(v, tri) for tri in [A,B,C]]
        return dict(frame=f, positiveTorso=overlap(x,z), negativeTorso=overlap(y,z), paws=overlap(x,y))
    finally:
        eo.to_mesh_clear()
rows = []
for f in range(225):
    r = frame(f)
    rows.append(r)
    print(r, flush=True)
(p/'collision-dense-report.json').write_text(json.dumps({
    'assetSha256': hashlib.sha256((p/'arm-playback.glb').read_bytes()).hexdigest(),
    'mask': [len(A),len(B),len(C)], 'rows': rows,
    'scope': 'dominant-weight paw/torso and paw/paw, integer frames only',
    'admitted': False
}, indent=2))
