"""FMC-01 face diagnostic panel for exact imported fused project.
Uses existing V6.2 corrective formulas; independent eye controls are probes.
Not a new asset, expression rig, or safe-range certificate.
"""
import bpy, math
from mathutils import Quaternion, Vector
from bpy.props import FloatProperty, PointerProperty
from bpy.types import PropertyGroup, Panel, Operator

BONES=("jaw_probe","posX_eye_probe","negX_eye_probe","posX_ear","negX_ear","posX_mane","negX_mane","rear_mane")
KEYS={"Mesh_0":("jawCorrectHalf","jawCorrectFull","noseScrunch","nostrilPlus","nostrilMinus"),
      "lid_overlay_+1":("blink25","blink50","blink75","blink100"),
      "lid_overlay_-1":("blink25","blink50","blink75","blink100")}
FIELDS={"jaw":(0,1),"blinkPlus":(0,1),"blinkMinus":(0,1),
        "gazePlusX":(-1,1),"gazePlusY":(-1,1),"gazeMinusX":(-1,1),"gazeMinusY":(-1,1),
        "earPlus":(-1,1),"earMinus":(-1,1),"mane":(-1,1),"tongue":(0,1),
        "noseScrunch":(0,1),"nostrilPlus":(0,1),"nostrilMinus":(0,1)}
def bind():
    arm=bpy.data.objects.get("full_body_diagnostic_v4")
    tongue=bpy.data.objects.get("tongue")
    if not arm or arm.type!="ARMATURE" or len(arm.data.bones)!=35 or not all(n in arm.pose.bones for n in BONES):
        raise RuntimeError("Expected exact 35-bone FMC diagnostic project")
    if not tongue or tongue.parent!=arm or tongue.parent_bone!="jaw_probe":
        raise RuntimeError("Tongue attachment mismatch")
    keys={}
    for name,expected in KEYS.items():
        o=bpy.data.objects.get(name)
        if not o or not o.data.shape_keys:
            raise RuntimeError("Morph binding mismatch: "+name)
        names=tuple(k.name for k in o.data.shape_keys.key_blocks)
        prefix=("Basis",)+expected
        extras=names[len(prefix):]
        allowed={"FMC01_corrective_92","FMC01_corrective_95","FMC_lipRound","FMC_lipWide"} | {"FMC_"+side+"_"+kind for side in ("negX","posX") for kind in ("browUp","browDown","cornerUp","cornerDown","cheekPuff","cheekLift")}
        allowed |= {"FMC_breath"} | {"FMC_"+side+"_paw_"+kind for side in ("posX","negX") for kind in ("curl","extend")}
        if names[:len(prefix)]!=prefix or (name=="Mesh_0" and not set(extras)<=allowed) or (name!="Mesh_0" and extras):
            raise RuntimeError("Morph binding mismatch: "+name)
        keys[name]=o.data.shape_keys
    for obj in [arm,tongue,*keys.values()]:
        ad=obj.animation_data
        if ad and (ad.action or any(not t.mute for t in ad.nla_tracks)):
            raise RuntimeError("Detach active actions and mute NLA before using diagnostics")
    # importer leaves tongue local Y offset from bone tail; preserve original neutral
    return arm,tongue,keys
def corrective(a,n):
    t=max(0,min(1,a))*n;i=min(n-1,int(t));u=t-i
    w=[0.]*n
    if i:w[i-1]=1-u
    w[i]+=u
    return w
def axis(a,angle):
    return Quaternion(Vector(a),math.radians(angle))
def apply(context,p):
    arm,tongue,keys=bind()
    if "fmc_tongue_neutral" not in tongue:
        tongue["fmc_tongue_neutral"]=list(tongue.location)
    rot={"jaw_probe":axis((1,0,0),10*p.jaw)}
    for side in ("Plus","Minus"):
        name="posX" if side=="Plus" else "negX"
        x=getattr(p,"gaze"+side+"X");y=getattr(p,"gaze"+side+"Y")
        rot[name+"_eye_probe"]=axis((1,0,0),-7*y)@axis((0,1,0),10*x)
        e=getattr(p,"ear"+side)
        rot[name+"_ear"]=axis((0,0,1),(1 if side=="Plus" else -1)*(8 if e>=0 else 12)*e)
        rot[name+"_mane"]=axis((0,1,0),8*p.mane)
    rot["rear_mane"]=axis((0,1,0),10*p.mane)
    for name,q in rot.items():
        b=arm.pose.bones[name];b.rotation_mode="QUATERNION";b.rotation_quaternion=q
    weights=corrective(p.jaw,2)+[p.noseScrunch,p.nostrilPlus,p.nostrilMinus]
    for name,values in (("Mesh_0",weights),("lid_overlay_+1",corrective(p.blinkPlus,4)),("lid_overlay_-1",corrective(p.blinkMinus,4))):
        for k,v in zip(KEYS[name],values):keys[name].key_blocks[k].value=v
    z=.004*p.tongue*p.jaw
    tongue.location=Vector(tongue["fmc_tongue_neutral"])+Vector((0,.35*z,z))
    context.view_layer.update()
def changed(self,context):
    try:apply(context,self)
    except RuntimeError as e:print("FMC face:",e)
class FMCFaceProps(PropertyGroup):
    pass
for k,(lo,hi) in FIELDS.items():
    FMCFaceProps.__annotations__ = getattr(FMCFaceProps,"__annotations__",{})
    FMCFaceProps.__annotations__[k]=FloatProperty(name=k,min=lo,max=hi,default=0,update=changed)
class FMCFaceReset(Operator):
    bl_idname="fmc.reset_face";bl_label="Reset face only"
    def execute(self,context):
        try:
            bind();p=context.scene.fmc_face
            for k in FIELDS:setattr(p,k,0)
            apply(context,p)
        except RuntimeError as e:
            self.report({"ERROR"},str(e));return {"CANCELLED"}
        return {"FINISHED"}
class FMC_PT_FacePanel(Panel):
    bl_label="FMC-01 face probes (not safe limits)"
    bl_space_type="VIEW_3D";bl_region_type="UI";bl_category="FMC-01"
    def draw(self,context):
        l=self.layout;p=context.scene.fmc_face
        l.operator("fmc.reset_face")
        for group in (("jaw","tongue"),("blinkPlus","blinkMinus"),("gazePlusX","gazePlusY","gazeMinusX","gazeMinusY"),("noseScrunch","nostrilPlus","nostrilMinus"),("earPlus","earMinus","mane")):
            b=l.box()
            for k in group:b.prop(p,k)
CLASSES=(FMCFaceProps,FMCFaceReset,FMC_PT_FacePanel)
def register():
    for c in CLASSES:bpy.utils.register_class(c)
    bpy.types.Scene.fmc_face=PointerProperty(type=FMCFaceProps)
def unregister():
    del bpy.types.Scene.fmc_face
    for c in reversed(CLASSES):bpy.utils.unregister_class(c)
if __name__=="__main__":register()
