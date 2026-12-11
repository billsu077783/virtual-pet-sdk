import bpy,sys,json,numpy as np,hashlib
from pathlib import Path
from mathutils.bvhtree import BVHTree
p=Path(sys.argv[sys.argv.index('--')+1]); out=Path(sys.argv[sys.argv.index('--')+2])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.render.fps=25;sc.render.fps_base=1
bpy.ops.import_scene.gltf(filepath=str(p/'walk-playback.glb'))
ob=max((o for o in sc.objects if o.type=='MESH'),key=lambda o:len(o.data.vertices))
m=ob.data;m.calc_loop_triangles();t=np.empty(len(m.loop_triangles)*3,np.int32);m.loop_triangles.foreach_get('vertices',t);t=t.reshape(-1,3)
groups={g.index:g.name for g in ob.vertex_groups};print(groups,flush=True)
def weight(names):
 ids={i for i,n in groups.items() if n in names};assert ids,names
 return np.array([sum(g.weight for g in v.groups if g.group in ids) for v in m.vertices])
a=weight([s for s in groups.values() if s.startswith('posX_') and any(k in s for k in ['hip','knee','ankle'])])
b=weight([s for s in groups.values() if s.startswith('negX_') and any(k in s for k in ['hip','knee','ankle'])])
c=weight([s for s in groups.values() if s.startswith('tail_')])
def faces(w,other):return t[np.all((w[t]>.6)&(other[t]<.2),axis=1)]
regions=[faces(a,b+c),faces(b,a+c),faces(c,a+b)]
assert all(len(x)>0 for x in regions)
maps=[np.unique(tri,return_inverse=True) for tri in regions]
def tree(v,i):
 ids,ii=maps[i];return BVHTree.FromPolygons(v[ids].tolist(),ii.reshape(-1,3).tolist(),all_triangles=True)
def overlap(trees,i,j):
 return sum(not set(regions[i][a])&set(regions[j][b]) for a,b in trees[i].overlap(trees[j]))
n=len(json.loads((p/'blender-audit.json').read_text()))
frames=[i/2 for i in range(2*n-1)]
rows=[]
for f in frames:
 sc.frame_set(int(f),subframe=f-int(f));bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();eo=ob.evaluated_get(dg);mm=eo.to_mesh()
 try:
  v=np.empty(len(mm.vertices)*3,np.float32);mm.vertices.foreach_get('co',v);v=v.reshape(-1,3);mat=np.array(eo.matrix_world);v=v@mat[:3,:3].T+mat[:3,3]
  trees=[tree(v,i) for i in range(3)]
  rows.append(dict(frame=f,legs=overlap(trees,0,1),positiveTail=overlap(trees,0,2),negativeTail=overlap(trees,1,2)))
 finally:eo.to_mesh_clear()
print('RESULT',p.name,[len(x) for x in regions],len(rows),{k:max(x[k] for x in rows) for k in ('legs','positiveTail','negativeTail')},flush=True)
out.write_text(json.dumps(dict(assetSha=hashlib.sha256((p/'walk-playback.glb').read_bytes()).hexdigest(),mask=[len(x) for x in regions],rows=rows),indent=2))
