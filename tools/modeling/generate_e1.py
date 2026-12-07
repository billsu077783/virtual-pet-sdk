"""E1 editable Blender model. Hand-authored control cages, subdivision, local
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
 (.12,.69,.53,.61,-.14,0,2.25),(.30,.79,.60,.67,-.17,0,2.2),
 (.53,.77,.59,.68,-.17,0,2.2),(.72,.67,.52,.58,-.13,0,2.1),
 (.91,.56,.45,.46,-.09,0,2.1),(1.04,.53,.41,.43,-.035,0,2.2),
 (1.12,.65,.46,.46,.02,0,2.3),(1.19,.89,.61,.56,.075,0,2.55),
 (1.32,1.07,.74,.68,.09,0,2.55),(1.53,1.16,.82,.79,.045,0,2.42),
 (1.75,1.15,.86,.86,.015,0,2.3),(1.98,1.04,.82,.84,-.035,0,2.22),
 (2.19,.87,.72,.72,-.07,0,2.1),(2.37,.61,.53,.57,-.09,0,2.05),
 (2.49,.30,.29,.32,-.10,0,2),(2.53,.025,.025,.025,-.10,0,2)]
parts=[loft("body_main",body_rows,skin,32,3)]
for s,tag in [(-1,"L"),(1,"R")]:
    # Reference paws lean inwards, not vertical cylinders.
    arm=[(.04,.02,.03,.03,.46,s*.59,2),(.065,.21,.25,.24,.47,s*.58,2.4),
         (.15,.29,.29,.27,.49,s*.57,2.6),(.29,.285,.255,.27,.42,s*.54,2.35),
         (.47,.24,.22,.23,.33,s*.50,2.1),(.64,.18,.17,.19,.24,s*.41,2),
         (.78,.10,.10,.12,.12,s*.32,2),(.86,.015,.015,.015,.07,s*.30,2)]
    haunch=[(.04,.025,.03,.03,-.23,s*.67,2),(.07,.24,.32,.35,-.22,s*.66,2.3),
            (.19,.31,.37,.40,-.22,s*.65,2.4),(.37,.32,.36,.40,-.25,s*.63,2.2),
            (.57,.24,.28,.30,-.26,s*.55,2),(.73,.12,.16,.17,-.25,s*.44,2),
            (.79,.012,.02,.02,-.24,s*.42,2)]
    parts.append(loft("front_paw_"+tag,arm,skin,24,2))
    parts.append(loft("rear_leg_"+tag,haunch,skin,24,2))
body=finish(union_sculpt(parts,"body",.022,5))
# Projection onto evaluated final surface. Graphics are thin mesh patches,
# not raised balls, extruded strokes, or separate tubes on the face.
def surface(x,y,offset=.007):
    hit,loc,n,_=body.ray_cast(v((x,y,3.0)),v((0,0,-1)),distance=6)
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
def ribbon(name,points,width,material=ink,offset=.009):
    pts=catmull(points,10);verts=[];faces=[]
    for i,p in enumerate(pts):
        a=Vector(pts[max(0,i-1)]);b=Vector(pts[min(len(pts)-1,i+1)])
        t=(b-a).normalized();n=Vector((-t.y,t.x))
        factor=.25+.75*min(1,i/3,(len(pts)-1-i)/3)
        for side in (-1,0,1):
            q=Vector(p)+n*side*width*factor
            verts.append(surface(q.x,q.y,offset))
    for i in range(len(pts)-1):
        for j in range(2):
            a=i*3+j;faces.append((a,a+1,a+4,a+3))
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
    disk("eye_"+tag,(s*.43,1.73),.171,.177,ink,.013)
    disk("eye_glint_"+tag,(s*.43-.052,1.79),.022,.023,white,.018)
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
    ribbon("arm_crease_"+tag,[(s*.39,.54),(s*.35,.42),(s*.39,.30),(s*.44,.25)],.015,crest)
    for j,(x,y) in enumerate(((.14,2.105),(.245,2.17))):
        disk(f"browdrop_{tag}_{j}",(s*x,y),.047,.062,crest,.009,1.18,-s*.52)
# W-shaped mouth with visibly open lobes, the forehead's two arches and central diamond.
ribbon("mouth",[(-.115,1.48),(-.088,1.415),(-.056,1.42),(-.026,1.48),
               (0,1.445),(.026,1.48),(.056,1.42),(.088,1.415),(.115,1.48)],.027)
ribbon("forehead_arch",[(-.31,2.28),(-.26,2.22),(-.20,2.22),(-.12,2.30),
      (-.055,2.24),(0,2.20),(.055,2.24),(.12,2.30),(.20,2.22),(.26,2.22),(.31,2.28)],.024,crest)
disk("forehead_center",(0,2.065),.057,.062,crest,.011,1.15)
disk("forehead_drop",(0,1.945),.043,.064,crest,.011,1.4)
for i,(y,w) in enumerate(((.88,.31),(.71,.36),(.54,.34),(.37,.28))):
    ribbon("chest_"+str(i),[(-w,y),(-w*.52,y-.047),(0,y-.065),(w*.52,y-.047),(w,y)],.024,crest)
# A continuous, broad-rooted scalloped mane. Roots follow the actual back.
def dorsal(name,lo,hi,count):
    rows=[]
    for i in range(count*6+1):
        t=i/(count*6);y=lo+(hi-lo)*t
        scallop=math.sin(math.pi*t*count)**2
        cap=min(1,t*count*3,(1-t)*count*3)
        h=.045+(.115+.07*scallop)*cap
        rows.append((0,y,back(y)-h*.32,.055+.045*cap,h))
    return finish(sweep(name,rows,crest,18,2))
dorsal("dorsal_head",1.30,2.43,5)
dorsal("dorsal_body",.14,1.04,4)
# Crown hair is a tapered curved mesh, not a row of spheres.
crown=[]
for i,(x,h) in enumerate(((-.26,.19),(-.05,.30),(.15,.25))):
    crown.append(sweep("crown_"+str(i),[(x,2.41,-.15,.075,.09),(x+.02,2.53,-.13,.105,.10),
       (x+.10,2.53+h*.65,-.12,.08,.072),(x+.20,2.53+h,-.12,.025,.025)],crest,16,2))
finish(union_sculpt(crown,"mane",.013,3))
# A continuous, smooth taper with a gently upward-curving dorsal ridge.
tail_rows=[(.23,.28,-.63,.17,.17),(.40,.22,-.72,.20,.18),
           (.72,.17,-.72,.19,.16),(1.04,.24,-.60,.155,.137),
           (1.31,.40,-.43,.125,.115),(1.50,.65,-.27,.095,.085),
           (1.61,.91,-.16,.062,.059),(1.63,1.03,-.14,.034,.033)]
finish(sweep("tail_skin",tail_rows,skin,24,3))
ridges=[]
for i,(x,y,z,r,d) in enumerate(tail_rows[2:-1]):
    ridges.append(sweep("tail_fin_"+str(i),[(x-.065,y+r*.72,z,.050,.038),
       (x,y+r*1.08,z,.065,.050),(x+.045,y+r*1.5,z,.032,.024)],crest,12,2))
finish(join(ridges,"tail_crest"))
finish(sweep("tail_tip",[(1.62,.99,-.14,.046,.037),(1.65,1.08,-.13,.092,.070),
  (1.72,1.17,-.12,.145,.100),(1.81,1.32,-.14,.128,.085),(1.86,1.43,-.15,.076,.055),
  (1.89,1.52,-.16,.018,.014)],crest,20,3))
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
    assert sum(counts.values())<260000,counts
    # Record actual mesh depth and widths; don't treat these as visual approval.
    positions=[(p.co.x,p.co.z,-p.co.y) for p in body.data.vertices]
    def span(level,axis):
        data=[p[axis] for p in positions if abs(p[1]-level)<.045]
        return max(data)-min(data)
    dimensions={"head_width":span(1.64,0),"head_depth":span(1.64,2),
                "torso_depth":span(.42,2)}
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
    required={"body","eye_L","eye_R","eye_glint_L","eye_glint_R","whisker_L","whisker_R","tail_skin","tail_crest","tail_tip"}
    assert required<=names,required-names
    assert not any(n and n.startswith("cage_") for n in names)
    report={"variant":"E1","blender":bpy.app.version_string,"triangles":sum(counts.values()),
      "bytes":len(data),"mesh_counts":counts,"dimensions":dimensions,
      "editable_cages":len(src.objects),"source":"hand-authored numerical control cages, not calibrated scan or artist-approved sculpt"}
    args.output.with_suffix(".json").write_text(json.dumps(report,indent=2)+"\n")
    print("E1_REPORT",json.dumps(report))
if __name__=="__main__":main()
