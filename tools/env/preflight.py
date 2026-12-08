"""Run via Blender --background --factory-startup --python-exit-code 1 --python ... -- INPUT_GLB OUTPUT_DIR [OLD_BLEND]."""
import bpy, bmesh, sys, json, os, math
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
source=Path(args[0]).resolve(); out=Path(args[1]).resolve(); out.mkdir(parents=True, exist_ok=True)
report={'version':bpy.app.version_string,'source':str(source),'tests':{}}
def passed(name, **details):
    report['tests'][name]={'status':'pass',**details}
    (out/'report.json').write_text(json.dumps(report,indent=2))
if len(args)>2:
    bpy.ops.wm.open_mainfile(filepath=str(Path(args[2]).resolve()))
    passed('existing_blend_open',objects=len(bpy.data.objects))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']; assert meshes
passed('actual_glb_import',meshes=len(meshes),vertices=sum(len(o.data.vertices) for o in meshes),polygons=sum(len(o.data.polygons) for o in meshes),materials=len(bpy.data.materials),armatures=sum(o.type=='ARMATURE' for o in bpy.context.scene.objects),actions=len(bpy.data.actions))
# Preserve private source, write independent project and export only to output.
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=str(out/'imported.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'roundtrip.glb'),export_format='GLB')
assert (out/'roundtrip.glb').stat().st_size>20
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=str(out/'roundtrip.glb'))
assert any(o.type=='MESH' for o in bpy.context.scene.objects)
passed('actual_glb_roundtrip',bytes=(out/'roundtrip.glb').stat().st_size,note='Import/export readability only; not full animation or geometry parity.')
# Synthetic editing/baking test, not a modification of real asset.
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16)
obj=bpy.context.object; bm=bmesh.new(); bm.from_mesh(obj.data); initial=len(bm.verts)
bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=1,use_grid_fill=True)
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces)); assert len(bm.verts)>initial
assert all(e.is_manifold for e in bm.edges)
bm.to_mesh(obj.data); bm.free(); obj.data.update()
passed('bmesh_edit',vertices=len(obj.data.vertices),polygons=len(obj.data.polygons))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(); bpy.ops.object.mode_set(mode='OBJECT')
mat=bpy.data.materials.new('Verification teal'); mat.use_nodes=True; obj.data.materials.append(mat)
nt=mat.node_tree; bsdf=nt.nodes.get('Principled BSDF'); bsdf.inputs['Base Color'].default_value=(0.08,0.48,0.36,1); bsdf.inputs['Roughness'].default_value=.45
im=bpy.data.images.new('Bake',width=128,height=128); tex=nt.nodes.new('ShaderNodeTexImage'); tex.image=im; nt.nodes.active=tex
scene=bpy.context.scene; scene.render.engine='CYCLES'; scene.cycles.device='CPU'; scene.cycles.samples=8
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'COLOR'},margin=4)
im.filepath_raw=str(out/'bake.png'); im.file_format='PNG'; im.save(); assert (out/'bake.png').stat().st_size>100
assert max(im.pixels[:])>0
passed('cycles_material_bake',bytes=(out/'bake.png').stat().st_size)
# Test actual renderer headlessly.
nt.links.new(tex.outputs['Color'],bsdf.inputs['Base Color'])
bpy.ops.object.camera_add(location=(3,-4,2)); cam=bpy.context.object; cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler(); scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(2,-3,4)); light=bpy.context.object; light.data.energy=800; light.data.shape='DISK'; light.data.size=4; light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
scene.world=bpy.data.worlds.new('World'); scene.world.use_nodes=True
scene.render.resolution_x=320; scene.render.resolution_y=320; scene.render.resolution_percentage=100; scene.render.image_settings.file_format='PNG'; scene.render.filepath=str(out/'render.png')
bpy.ops.render.render(write_still=True); assert (out/'render.png').stat().st_size>100
passed('cycles_cpu_render',bytes=(out/'render.png').stat().st_size)
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=str(out/'smoke.blend'))
passed('blend_save',bytes=(out/'smoke.blend').stat().st_size)
print(json.dumps(report,indent=2))
