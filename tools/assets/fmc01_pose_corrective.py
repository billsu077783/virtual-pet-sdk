"""Two-anchor FMC diagnostic PSD. Not a safe-range or production driver."""
import math
from mathutils import Quaternion
ARMS=("R26H_posX_shoulder","R26H_posX_elbow","R26H_posX_wrist","R26H_negX_shoulder","R26H_negX_elbow","R26H_negX_wrist")
ANCHORS=[[0.29925941716041754,0.15345526852253663,0.7426357799769744,0.42859265589163614,0.547590471558604,1.017213873379927,-0.1409214490911903,-0.8309584270888715,0.18167571210205666,0.29925941716041754,-0.15345526852253663,-0.7426357799769744,0.42859265589163614,-0.547590471558604,-1.017213873379927,-0.1409214490911903,0.8309584270888715,-0.18167571210205666],[-0.08762238070540573,-0.21732389492428486,-0.036948547873006665,-0.06168072439136876,-0.06905119171345275,0.04436125313860526,0.12229551630456853,-0.8780548469591282,-0.04856815665336244,-0.08762238070540573,0.21732389492428486,0.036948547873006665,-0.06168072439136876,0.06905119171345275,0.04436125313860526,0.12229551630456853,0.8780548469591282,0.04856815665336244]]
WIDTH=.45
def weights(f):
    out=[]
    for a in ANCHORS:
        norm=sum(x*x for x in a)
        s=sum(x*y for x,y in zip(f,a))/norm
        residual=math.sqrt(sum((x-s*y)**2 for x,y in zip(f,a))/norm)
        u=max(0,min(1,s));gate=max(0,min(1,1-residual/WIDTH))
        ext=max(0,min(1,1-max(0,s-1)/.25))
        out.append(u*u*(3-2*u)*gate*gate*(3-2*gate)*ext)
    total=max(1,sum(out))
    return [x/total for x in out]
def feature(arm,idle):
    out=[]
    for n in ARMS:
        x,y,z,w=idle[n]
        q=Quaternion((w,x,y,z)).inverted()@arm.pose.bones[n].rotation_quaternion
        q.normalize()
        if q.w<0:q.negate()
        v=(q.x,q.y,q.z); m=math.sqrt(sum(x*x for x in v))
        s=2*math.atan2(m,q.w)/m if m>1e-12 else 2
        out.extend(x*s for x in v)
    return out
def apply(arm,body,idle,enabled):
    sk=body.data.shape_keys if body and body.type=="MESH" else None
    names=("FMC01_corrective_92","FMC01_corrective_95")
    if not sk or not all(n in sk.key_blocks for n in names):
        if enabled:raise RuntimeError("Missing exact FMC correction keys")
        return
    ad=sk.animation_data
    if ad and (ad.action or any(not t.mute for t in ad.nla_tracks)):
        raise RuntimeError("Detach shape-key animation before diagnostic use")
    values=weights(feature(arm,idle)) if enabled else [0.,0.]
    for n,v in zip(names,values):sk.key_blocks[n].value=v
