"""FMC55: fixed-camera material replay of shared seat root trajectory.
Blender 4.5.17 -b --python-exit-code 1 --python fmc-seat-path-render.py -- OUTPUT_DIR
OUTPUT_DIR contains private playback.glb with 97 keys at 32 fps.
No asset admission. Never include generated bone-display meshes in grounding.
"""
import bpy,sys,math,numpy as np
from pathlib import Path
from mathutils import Vector
a=Path(sys.argv[sys.argv.index('--')+1]);bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.render.fps=32;sc.render.fps_base=1
bpy.ops.import_scene.gltf(filepath=str(a/'playback.glb'))
rig=next(o for o in sc.objects if o.type=='ARMATURE');assert len(rig.data.bones)==35
# Only glTF mesh nodes, never Blender-generated custom bone shapes.
import struct,json
raw=(a/'playback.glb').read_bytes();n=struct.unpack_from('<I',raw,12)[0]
gltf=json.loads(raw[20:20+n]);mesh_names={x['name'] for x in gltf['nodes'] if 'mesh' in x}
meshes=[o for o in sc.objects if o.type=='MESH' and o.name in mesh_names]
missing=mesh_names-{o.name for o in meshes}
if missing=={'dragon_mesh'}:
 # Blender renames the skinned body to Mesh_0 for these exact private
 # playback variants. Verify vertex count and original morph identity.
 candidates=[o for o in sc.objects if o.type=='MESH' and o.name=='Mesh_0' and len(o.data.vertices)==154746 and o.data.shape_keys and 'jawCorrectHalf' in o.data.shape_keys.key_blocks]
 assert len(candidates)==1
 meshes+=candidates;missing.clear()
assert not missing and len(meshes)==len(mesh_names)
def mesh_bounds():
 dg=bpy.context.evaluated_depsgraph_get();lo=np.full(3,np.inf);hi=-lo.copy()
 for ob in meshes:
  eo=ob.evaluated_get(dg);mesh=eo.to_mesh()
  try:
   co=np.empty(len(mesh.vertices)*3,np.float32);mesh.vertices.foreach_get('co',co);co=co.reshape(-1,3)
   ids=np.empty(len(mesh.loops),np.int32);mesh.loops.foreach_get('vertex_index',ids)
   if len(ids):
    mat=np.array(eo.matrix_world);v=co[np.unique(ids)]@mat[:3,:3].T+mat[:3,3]
    lo=np.minimum(lo,v.min(0));hi=np.maximum(hi,v.max(0))
  finally:eo.to_mesh_clear()
 return Vector(lo),Vector(hi)
sc.frame_set(0);lo,hi=mesh_bounds();center=(lo+hi)/2;size=max(hi-lo)
assert math.isfinite(lo.z)
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=4;sc.cycles.use_denoising=True
sc.render.threads_mode='FIXED';sc.render.threads=6;sc.render.resolution_x=400;sc.render.resolution_y=400;sc.render.resolution_percentage=100
sc.world=bpy.data.worlds.new('Studio');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.24,.24,.24,1);sc.world.node_tree.nodes['Background'].inputs[1].default_value=.65
bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=2.75;sc.camera=cam
for dd,power,sz in [((2,-3,3),420,3),((-2,-1,1),240,3),((0,2,3),300,2)]:
 bpy.ops.object.light_add(type='AREA');l=bpy.context.object;l.data.energy=power*size**2;l.data.shape='DISK';l.data.size=sz*size;l.location=center+Vector(dd)*size;l.rotation_euler=(center-l.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,lo.z-.001));plane=bpy.context.object;mat=bpy.data.materials.new('Ground');mat.diffuse_color=(.42,.42,.42,1);plane.data.materials.append(mat)
rows=[]
for i in range(0,97,8):
 sc.frame_set(i);bpy.context.view_layer.update()
 minz=mesh_bounds()[0].z
 aim=Vector((0,-.15,-.05));direction=Vector((4.5,-1.5,1.0));cam.location=aim+direction*size;cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
 sc.render.filepath=str(a/('side-%03d.png'%i));bpy.ops.render.render(write_still=True)
 root=bpy.data.objects.get('FMC55_DiagnosticRoot')
 rows.append(dict(frame=i,minZ=minz,relativeGround=minz-lo.z,root=list(root.location) if root else None))
 print('FMC55 rendered',i,rows[-1],flush=True)
for i in [0,32,64]:
 sc.frame_set(i);bpy.context.view_layer.update()
 aim=Vector((0,-.15,-.05));direction=Vector((.2,-4.5,.8));cam.location=aim+direction*size;cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
 sc.render.filepath=str(a/('front-%03d.png'%i));bpy.ops.render.render(write_still=True)
(a/'render-report-corrected.json').write_text(json.dumps(rows,indent=2))
