"""E2 reference-guided revision of the E1 Blender model. Hand-authored control cages, subdivision, local
sculpt unions and projected surface graphics. Not a manual studio sculpt.
All coordinates in the design frame: x right, y up, z forward.
Build-time dependency only. The .blend retains the original editable cages.
"""
import argparse
import json
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = 'METRIC'
src = bpy.data.collections.new("01_EDITABLE_CONTROL_CAGES")
out = bpy.data.collections.new("02_EXPORT_MODEL")
bpy.context.scene.collection.children.link(src)
bpy.context.scene.collection.children.link(out)
exported = []
def v(p):
    return Vector((p[0], -p[2], p[1]))
def mat(name, color, roughness):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    rgb=[a/255 for a in color]
    lin=[a/12.92 if a<.04045 else ((a+.055)/1.055)**2.4 for a in rgb]
    p.inputs["Base Color"].default_value=(*lin,1)
    p.inputs["Roughness"].default_value=roughness
    p.inputs["Metallic"].default_value=0
    m.diffuse_color=(*lin,1)
    return m
skin=mat("Jade • soft ceramic", (184,201,188),.52)
crest=mat("Jade • dark accents",(92,118,102),.57)
horn=mat("Warm ivory",(215,188,145),.47)
inner=mat("Warm ear",(230,220,198),.62)
ink=mat("Graphic dark ink",(31,45,39),.63)
white=mat("Tiny eye highlight",(249,249,241),.55)
def active(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active=o
def normals(o):
    bm=bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(o.data);bm.free()
    o.data.update()
def smooth(o):
    for p in o.data.polygons:p.use_smooth=True
def make(name,vertices,faces,material,collection=out):
    me=bpy.data.meshes.new(name+"_mesh")
    me.from_pydata([v(p) for p in vertices],[],faces);me.update()
    o=bpy.data.objects.new(name,me);collection.objects.link(o)
    o.data.materials.append(material);normals(o);smooth(o)
    return o
def remember(o):
    backup=o.copy();backup.data=o.data.copy();backup.name="cage_"+o.name
    src.objects.link(backup)
    return backup
def subdiv(o,level=2):
    remember(o)
    active(o);m=o.modifiers.new("Editable Catmull-Clark surface","SUBSURF")
    m.levels=level;m.render_levels=level
    bpy.ops.object.modifier_apply(modifier=m.name);smooth(o)
    return o
def finish(o,name=None):
    if name:o.name=name
    exported.append(o);return o
def spow(x,p):
    return math.copysign(abs(x)**p,x)
def loft(name,rows,material,sides=24,level=2):
    # y, width, anterior depth, posterior depth, depth center, horizontal center, exponent
    verts=[];faces=[]
    for y,w,df,db,zc,xc,n in rows:
        for j in range(sides):
            a=math.tau*j/sides; ss=math.sin(a);cc=math.cos(a)
            verts.append((xc+w*spow(cc,2/n),y,zc+(df if ss>=0 else db)*spow(ss,2/n)))
    for i in range(len(rows)-1):
        for j in range(sides):
            a=i*sides+j;b=i*sides+(j+1)%sides
            faces.append((a,b,b+sides,a+sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple((len(rows)-1)*sides+j for j in range(sides)))
    return subdiv(make(name,verts,faces,material),level)
def sweep(name,rows,material,sides=16,level=2):
    # x,y,z, radius perpendicular in xy, depth radius
    # A continuous control cage: no accumulating capsule smooth-min artifacts.
    verts=[];faces=[]
    for i,(x,y,z,r,d) in enumerate(rows):
        before=Vector(rows[max(0,i-1)][:3]);after=Vector(rows[min(len(rows)-1,i+1)][:3])
        t=(after-before).normalized()
        ref=Vector((0,0,1))
        if abs(t.dot(ref))>.96:ref=Vector((1,0,0))
        a=t.cross(ref).normalized(); b=t.cross(a).normalized()
        c=Vector((x,y,z))
        for j in range(sides):
            theta=math.tau*j/sides
            verts.append(tuple(c+a*(r*math.cos(theta))+b*(d*math.sin(theta))))
    for i in range(len(rows)-1):
        for j in range(sides):
            a=i*sides+j;b=i*sides+(j+1)%sides
            faces.append((a,b,b+sides,a+sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple((len(rows)-1)*sides+j for j in range(sides)))
    return subdiv(make(name,verts,faces,material),level)
def join(objects,name):
    active(objects[0])
    for o in objects:o.select_set(True)
    bpy.ops.object.join();o=bpy.context.object;o.name=name
    return o
def union_sculpt(objects,name,voxel=.025,iters=4):
    # Local Blender sculpt union, not an implicit field for the entire character.
    o=join(objects,name);active(o)
    m=o.modifiers.new("Local sculpt union","REMESH");m.mode='VOXEL'
    m.voxel_size=voxel;m.use_smooth_shade=True
    bpy.ops.object.modifier_apply(modifier=m.name)
    m=o.modifiers.new("Relax sculpt surface","SMOOTH");m.factor=.65;m.iterations=iters
    bpy.ops.object.modifier_apply(modifier=m.name)
    normals(o);smooth(o);return o
# Front reference measurements are approximate proportions, not calibrated cameras.
# Head width ~2.3, torso with haunches ~1.9, horn span ~1.75, total height ~3.2.
# Single head/torso control cage, with broad blended neck and independent back depth.
body_rows=[
 (.035,.03,.03,.03,-.08,0,2),(.045,.52,.42,.44,-.10,0,2.2),
 (.12,.72,.54,.64,-.15,0,2.25),(.30,.84,.62,.74,-.19,0,2.2),
 (.53,.86,.62,.75,-.19,0,2.2),(.72,.80,.56,.65,-.15,0,2.1),
 (.91,.70,.49,.53,-.09,0,2.1),(1.04,.67,.45,.48,-.035,0,2.2),
 (1.12,.74,.51,.52,.02,0,2.3),(1.19,.92,.64,.61,.075,0,2.45),
 (1.32,1.07,.74,.68,.09,0,2.55),(1.53,1.16,.82,.79,.045,0,2.42),
 (1.75,1.15,.86,.86,.015,0,2.3),(1.98,1.04,.82,.84,-.035,0,2.22),
 (2.19,.87,.72,.72,-.07,0,2.1),(2.37,.61,.53,.57,-.09,0,2.05),
 (2.49,.30,.29,.32,-.10,0,2),(2.53,.025,.025,.025,-.10,0,2)]
parts=[loft("body_main",body_rows,skin,32,3)]
for s,tag in [(-1,"L"),(1,"R")]:
    # Reference paws lean inwards, not vertical cylinders.
    arm=[(.04,.02,.03,.03,.60,s*.56,2),(.065,.22,.29,.26,.64,s*.55,2.3),
         (.15,.30,.34,.29,.68,s*.54,2.3),(.29,.28,.31,.28,.60,s*.51,2.2),
         (.47,.225,.26,.24,.48,s*.47,2.1),(.64,.165,.19,.20,.35,s*.40,2),
         (.78,.10,.12,.12,.22,s*.34,2),(.86,.015,.015,.015,.12,s*.30,2)]
    haunch=[(.04,.025,.03,.03,-.19,s*.76,2),(.07,.24,.37,.37,-.18,s*.76,2.3),
            (.19,.32,.42,.44,-.19,s*.75,2.4),(.37,.33,.39,.44,-.25,s*.72,2.2),
            (.57,.25,.28,.32,-.26,s*.62,2),(.73,.12,.16,.17,-.25,s*.49,2),
            (.79,.012,.02,.02,-.24,s*.45,2)]
    parts.append(loft("front_paw_"+tag,arm,skin,24,2))
    parts.append(loft("rear_leg_"+tag,haunch,skin,24,2))
body=finish(union_sculpt(parts,"body",.024,3))
# Projection onto evaluated final surface. Graphics are thin mesh patches,
# not raised balls, extruded strokes, or separate tubes on the face.
def surface(x,y,offset=.007,rear=False):
    direction=-1 if rear else 1
    hit,loc,n,_=body.ray_cast(v((x,y,3.0*direction)),v((0,0,-direction)),distance=6)
    if not hit:raise ValueError(f"Surface landmark outside model: {x:.3f}, {y:.3f}")
    p=loc+n*offset
    return (p.x,p.z,-p.y)
def back(y):
    hit,loc,_,_=body.ray_cast(v((0,y,-3)),v((0,0,1)),distance=6)
    if not hit:raise ValueError("Back landmark outside model "+str(y))
    return -loc.y
def catmull(points,per=10):
    p=[Vector(a) for a in points];res=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(len(p)-1,i+2)]
        for j in range(per):
            t=j/per
            res.append(tuple(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)))
    res.append(tuple(p[-1]))
    return res
def ribbon(name,points,width,material=ink,offset=.009,rear=False):
    pts=catmull(points,10);verts=[];faces=[]
    for i,p in enumerate(pts):
        a=Vector(pts[max(0,i-1)]);b=Vector(pts[min(len(pts)-1,i+1)])
        t=(b-a).normalized();n=Vector((-t.y,t.x))
        factor=.25+.75*min(1,i/3,(len(pts)-1-i)/3)
        for side in (-1,0,1):
            q=Vector(p)+n*side*width*factor
            verts.append(surface(q.x,q.y,offset,rear))
    for i in range(len(pts)-1):
        for j in range(2):
            a=i*3+j;face=(a,a+1,a+4,a+3);faces.append(tuple(reversed(face)) if rear else face)
    return finish(make(name,verts,faces,material))
def disk(name,c,rx,ry,material,offset=.012,exponent=2,angle=0):
    verts=[surface(*c,offset)];faces=[];n=40;rings=7
    for i in range(1,rings+1):
        r=i/rings
        for j in range(n):
            t=math.tau*j/n; x=rx*r*spow(math.cos(t),2/exponent);y=ry*r*spow(math.sin(t),2/exponent)
            xx=c[0]+x*math.cos(angle)-y*math.sin(angle);yy=c[1]+x*math.sin(angle)+y*math.cos(angle)
            verts.append(surface(xx,yy,offset))
    for j in range(n):faces.append((0,1+j,1+(j+1)%n))
    for i in range(rings-1):
        for j in range(n):
            a=1+i*n+j;b=1+i*n+(j+1)%n;faces.append((a,b,b+n,a+n))
    return finish(make(name,verts,faces,material))
for s,tag in [(-1,"L"),(1,"R")]:
    # Broad ears with a tapered, three-dimensional leaf profile and inset.
    finish(sweep("ear_"+tag,[(s*.77,2.13,-.05,.055,.045),
      (s*.86,2.18,-.055,.13,.12),(s*1.02,2.30,-.075,.17,.135),
      (s*1.17,2.37,-.10,.12,.085),(s*1.23,2.37,-.12,.025,.023)],skin,20,2))
    finish(sweep("ear_inner_"+tag,[(s*.89,2.18,.043,.024,.025),
      (s*1.01,2.29,.052,.085,.043),(s*1.15,2.35,.014,.060,.027),
      (s*1.18,2.35,.002,.008,.008)],inner,16,2))
    # The front/back reference includes two lateral mane lobes under each ear.
    # These have true volume and attach to the rear-lateral skull rather than
    # adding a flat decal or a second pair of ears.
    side_a=sweep("side_mane_upper_"+tag,[(s*.88,1.96,-.19,.075,.095),
       (s*1.04,2.00,-.21,.118,.14),(s*1.18,1.93,-.27,.104,.115),
       (s*1.20,1.83,-.30,.026,.032)],crest,16,2)
    side_b=sweep("side_mane_lower_"+tag,[(s*.96,1.78,-.21,.070,.09),
       (s*1.11,1.80,-.24,.115,.13),(s*1.25,1.72,-.30,.088,.10),
       (s*1.24,1.60,-.34,.025,.028)],crest,16,2)
    finish(join([side_a,side_b],"side_mane_"+tag))
    # Three tapered branches, deliberately narrower at root and separated at tips.
    a=sweep("antler_stem_"+tag,[(s*.46,2.32,-.08,.08,.075),(s*.51,2.44,-.08,.095,.085),
      (s*.61,2.64,-.10,.105,.104),(s*.65,2.86,-.12,.128,.125),
      (s*.63,3.04,-.15,.142,.136),(s*.61,3.14,-.15,.075,.070),(s*.61,3.17,-.15,.015,.015)],horn,20,2)
    b=sweep("antler_inner_"+tag,[(s*.58,2.63,-.10,.09,.09),(s*.48,2.74,-.12,.105,.10),
      (s*.35,2.83,-.14,.12,.105),(s*.32,2.92,-.15,.08,.07),(s*.33,2.96,-.15,.012,.012)],horn,18,2)
    c=sweep("antler_outer_"+tag,[(s*.62,2.69,-.10,.09,.08),(s*.73,2.78,-.13,.108,.105),
      (s*.84,2.87,-.17,.115,.11),(s*.87,2.94,-.18,.070,.065),(s*.87,2.97,-.18,.012,.012)],horn,18,2)
    finish(union_sculpt([a,b,c],"horn_"+tag,.013,3))
    # Eyes are clean graphic patches, roughly 14% of head width each.
    disk("eye_"+tag,(s*.445,1.76),.176,.182,ink,.013)
    disk("eye_glint_"+tag,(s*.445-.052,1.82),.020,.021,white,.018)
    # Fine crescent cheek mark and compact, reference-like curved whisker.
    ribbon("cheek_"+tag,[(s*.72,1.55),(s*.77,1.53),(s*.80,1.54)],.024)
    p=surface(s*.76,1.44,.020)
    finish(sweep("whisker_"+tag,[(p[0],p[1],p[2],.013,.013),
       (s*.89,1.41,p[2]-.025,.035,.031),(s*1.02,1.46,.57,.035,.032),
       (s*1.19,1.53,.34,.036,.033),(s*1.31,1.61,.22,.032,.032),
       (s*1.28,1.70,.20,.030,.028),(s*1.18,1.71,.21,.028,.025),
       (s*1.11,1.65,.25,.015,.015)],crest,16,2))
    for j,x in enumerate((.45,.57,.69)):
        ribbon(f"toe_{tag}_{j}",[(s*x,.085),(s*(x-.025),.15),(s*(x-.04),.20)],.023)
    # Interior arm curve is visible as a narrow contour accent, not a shoulder seam.
    ribbon("arm_crease_"+tag,[(s*.39,.61),(s*.29,.51),(s*.30,.40),(s*.37,.30)],.021,crest)
    ribbon("haunch_crease_"+tag,[(s*.78,.57),(s*.68,.50),(s*.68,.37),(s*.75,.29)],.018,crest)
    for j,(x,y) in enumerate(((.14,2.105),(.245,2.17))):
        disk(f"browdrop_{tag}_{j}",(s*x,y),.047,.062,crest,.009,1.18,-s*.52)
# W-shaped mouth with visibly open lobes, the forehead's two arches and central diamond.
ribbon("mouth",[(-.115,1.49),(-.091,1.435),(-.062,1.424),(-.032,1.465),
      (0,1.488),(.032,1.465),(.062,1.424),(.091,1.435),(.115,1.49)],.025)
ribbon("forehead_arch",[(-.30,2.27),(-.255,2.225),(-.21,2.22),(-.17,2.265),
      (-.135,2.29),(-.09,2.265),(-.045,2.22),(0,2.208),(.045,2.22),
      (.09,2.265),(.135,2.29),(.17,2.265),(.21,2.22),(.255,2.225),(.30,2.27)],.021,crest)
disk("forehead_center",(0,2.065),.050,.065,crest,.011,1.55)
disk("forehead_drop",(0,1.945),.043,.064,crest,.011,1.4)
for i,(y,w) in enumerate(((.88,.31),(.71,.36),(.54,.34),(.37,.28))):
    ribbon("chest_"+str(i),[(-w,y),(-w*.52,y-.047),(0,y-.065),(w*.52,y-.047),(w,y)],.024,crest)
# The supplied rear drawing includes three short curved marks left of the ridge.
for i,(y,w) in enumerate(((.89,.14),(.69,.15),(.49,.13))):
    ribbon("back_mark_"+str(i),[(-.34-w,y),(-.34,y-.033),(-.34+w,y)],.018,crest,.009,True)
# A continuous scalloped mane with a low base and narrower distinct tips.
def dorsal(name,lo,hi,count):
    rows=[]
    for i in range(count*6+1):
        t=i/(count*6);y=lo+(hi-lo)*t
        scallop=math.sin(math.pi*t*count)**2
        cap=min(1,t*count*3,(1-t)*count*3)
        h=.035+(.050+.105*scallop)*cap
        rows.append((0,y,back(y)-h*.25,.045+.027*cap,h))
    return finish(sweep(name,rows,crest,18,2))
dorsal("dorsal_head",1.24,2.43,5)
dorsal("dorsal_body",.14,1.10,4)
# Crown hair is a tapered curved mesh, not a row of spheres.
crown=[]
for i,(x,h) in enumerate(((-.26,.19),(-.05,.30),(.15,.25))):
    crown.append(sweep("crown_"+str(i),[(x,2.41,-.15,.075,.09),(x+.02,2.53,-.13,.105,.10),
       (x+.10,2.53+h*.65,-.12,.08,.072),(x+.20,2.53+h,-.12,.025,.025)],crest,16,2))
finish(union_sculpt(crown,"mane",.013,3))
# A continuous, smooth taper with a gently upward-curving dorsal ridge.
tail_rows=[(.23,.28,-.63,.19,.19),(.40,.24,-.85,.23,.20),
           (.75,.18,-.91,.22,.19),(1.09,.25,-.78,.18,.15),
           (1.36,.43,-.54,.14,.12),(1.54,.67,-.33,.105,.09),
           (1.64,.94,-.19,.075,.064),(1.66,1.04,-.16,.042,.039)]
finish(sweep("tail_skin",tail_rows,skin,24,3))
ridges=[]
for i,(x,y,z,r,d) in enumerate(tail_rows[2:-1]):
    ridges.append(sweep("tail_fin_"+str(i),[(x-.065,y+r*.72,z,.050,.038),
       (x,y+r*1.08,z,.065,.050),(x+.045,y+r*1.5,z,.032,.024)],crest,12,2))
finish(join(ridges,"tail_crest"))
tip_main=sweep("tail_tip_main",[(1.65,1.00,-.16,.047,.042),(1.69,1.11,-.15,.104,.081),
  (1.77,1.24,-.14,.138,.105),(1.87,1.39,-.15,.112,.085),(1.92,1.50,-.16,.061,.050),
  (1.95,1.56,-.17,.012,.012)],crest,20,2)
tip_lobe=sweep("tail_tip_lobe",[(1.70,1.11,-.15,.065,.059),(1.63,1.24,-.14,.096,.078),
  (1.63,1.36,-.15,.069,.055),(1.69,1.42,-.16,.014,.012)],crest,16,2)
finish(union_sculpt([tip_main,tip_lobe],"tail_tip",.012,3))
# Save both authored cages and the resolved export mesh for editing.
# Cages are hidden by default and not included in GLB.
src.hide_render=True;src.hide_viewport=True
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--output",type=Path,required=True)
    parser.add_argument("--blend",type=Path,required=True)
    args=parser.parse_args()
    args.output=args.output.resolve();args.blend=args.blend.resolve()
    args.output.parent.mkdir(parents=True,exist_ok=True);args.blend.parent.mkdir(parents=True,exist_ok=True)
    bpy.context.view_layer.update()
    counts={}
    for o in exported:
        o.data.calc_loop_triangles()
        counts[o.name]=len(o.data.loop_triangles)
        assert counts[o.name]>0,o.name
        assert all(math.isfinite(a) for p in o.data.vertices for a in p.co),o.name
    assert len(exported)==len(set(o.name for o in exported))
    assert sum(counts.values())<285000,counts
    # Record actual mesh depth and widths; don't treat these as visual approval.
    positions=[(p.co.x,p.co.z,-p.co.y) for p in body.data.vertices]
    def span(level,axis):
        data=[p[axis] for p in positions if abs(p[1]-level)<.045]
        return max(data)-min(data)
    dimensions={"head_width":span(1.64,0),"head_depth":span(1.64,2),
                "torso_depth":span(.42,2),"torso_width":span(.42,0),"neck_width":span(1.04,0)}
    assert dimensions["neck_width"]/dimensions["head_width"]>.54,dimensions
    assert dimensions["head_depth"]>1.3 and dimensions["torso_depth"]>1.0,dimensions
    bpy.ops.object.select_all(action='DESELECT')
    for o in exported:o.select_set(True)
    bpy.context.view_layer.objects.active=body
    bpy.ops.wm.save_as_mainfile(filepath=str(args.blend))
    bpy.ops.export_scene.gltf(filepath=str(args.output),export_format='GLB',
       use_selection=True,export_yup=True,export_animations=False)
    data=args.output.read_bytes();assert data[:4]==b'glTF'
    # Validate the glTF node contract without requiring the SDK runtime.
    import struct
    length,kind=struct.unpack_from("<II",data,12);assert kind==0x4e4f534a
    gltf=json.loads(data[20:20+length])
    names={n.get("name") for n in gltf["nodes"]}
    required={"body","eye_L","eye_R","eye_glint_L","eye_glint_R","whisker_L","whisker_R","tail_skin","tail_crest","tail_tip","side_mane_L","side_mane_R","back_mark_0","back_mark_1","back_mark_2"}
    assert required<=names,required-names
    assert not any(n and n.startswith("cage_") for n in names)
    report={"variant":"E2","blender":bpy.app.version_string,"triangles":sum(counts.values()),
      "bytes":len(data),"mesh_counts":counts,"dimensions":dimensions,
      "editable_cages":len(src.objects),"source":"hand-authored numerical control cages, not calibrated scan or artist-approved sculpt"}
    args.output.with_suffix(".json").write_text(json.dumps(report,indent=2)+"\n")
    print("E2_REPORT",json.dumps(report))
if __name__=="__main__":main()
