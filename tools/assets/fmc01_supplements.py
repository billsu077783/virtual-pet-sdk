"""FMC-01 diagnostic paw, breathing and tongue controls; not certified limits."""
import bpy
from bpy.props import FloatProperty,PointerProperty
from bpy.types import PropertyGroup,Panel,Operator
BODY_PAIRS={s+"_paw":("FMC_"+s+"_paw_curl","FMC_"+s+"_paw_extend") for s in ("posX","negX")}
TONGUE_PAIRS={"tongue_vertical":("FMC_tongue_up","FMC_tongue_down"),"tongue_lateral":("FMC_tongue_right","FMC_tongue_left")}
FIELDS=tuple(BODY_PAIRS)+("breath",)+tuple(TONGUE_PAIRS)
def bind():
    arm=bpy.data.objects.get("full_body_diagnostic_v4")
    body=bpy.data.objects.get("Mesh_0");tongue=bpy.data.objects.get("tongue")
    if not arm or arm.type!="ARMATURE" or len(arm.data.bones)!=35 or not body or not tongue or tongue.parent!=arm or tongue.parent_bone!="jaw_probe":raise RuntimeError("Expected FMC diagnostic asset")
    b=body.data.shape_keys;t=tongue.data.shape_keys
    if not b or not t or "FMC_breath" not in b.key_blocks or not all(n in b.key_blocks for pair in BODY_PAIRS.values() for n in pair) or not all(n in t.key_blocks for pair in TONGUE_PAIRS.values() for n in pair):raise RuntimeError("Missing supplemental morphs")
    for obj in (arm,body,tongue,b,t):
        ad=obj.animation_data
        if ad and (ad.action or any(not a.mute for a in ad.nla_tracks)):raise RuntimeError("Detach active actions and mute NLA")
    return b.key_blocks,t.key_blocks
def apply(context,p):
    b,t=bind()
    for pairs,keys in ((BODY_PAIRS,b),(TONGUE_PAIRS,t)):
        for k,(positive,negative) in pairs.items():
            v=getattr(p,k);keys[positive].value=max(0,v);keys[negative].value=max(0,-v)
    b["FMC_breath"].value=p.breath
    context.view_layer.update()
def changed(self,context):
    try:apply(context,self)
    except RuntimeError as e:print("FMC supplements:",e)
class FMCSupplements(PropertyGroup):pass
FMCSupplements.__annotations__={k:FloatProperty(name=k,min=0 if k=="breath" else -1,max=1,default=0,update=changed) for k in FIELDS}
class FMCSupplementReset(Operator):
    bl_idname="fmc.reset_supplements";bl_label="Reset supplementary controls"
    def execute(self,context):
        try:
            bind()
            p=context.scene.fmc_supplements
            for k in FIELDS:setattr(p,k,0)
            apply(context,p)
        except RuntimeError as e:
            self.report({"ERROR"},str(e));return {"CANCELLED"}
        return {"FINISHED"}
class FMC_PT_Supplements(Panel):
    bl_label="FMC-01 paw / breath / tongue probes";bl_space_type="VIEW_3D";bl_region_type="UI";bl_category="FMC-01"
    def draw(self,context):
        l=self.layout;p=context.scene.fmc_supplements
        l.operator("fmc.reset_supplements")
        for k in FIELDS:l.prop(p,k)
CLASSES=(FMCSupplements,FMCSupplementReset,FMC_PT_Supplements)
def register():
    for c in CLASSES:bpy.utils.register_class(c)
    bpy.types.Scene.fmc_supplements=PointerProperty(type=FMCSupplements)
def unregister():
    del bpy.types.Scene.fmc_supplements
    for c in reversed(CLASSES):bpy.utils.unregister_class(c)
if __name__=="__main__":register()
