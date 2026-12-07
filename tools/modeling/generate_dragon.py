"""D1 offline organic-volume experiment. Generates actual 3D GLB, not sprites.
The four sitting drawings are uncalibrated; volumes below are artistic estimates.
Python/scikit-image/trimesh are build-time only, never SDK runtime dependencies.
"""
import argparse
import json
import time
from pathlib import Path
import numpy as np
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes
import trimesh
from trimesh.visual.material import PBRMaterial
from trimesh.visual.texture import TextureVisuals

SKIN = (184, 201, 188)
CREST = (98, 123, 107)
HORN = (215, 188, 145)
INNER = (230, 220, 198)
INK = (32, 44, 39)
WHITE = (255, 255, 255)
scene = trimesh.Scene()
report = {"variant": "D1", "meshes": {}}


def material(rgb, roughness=.58):
    c = np.array(rgb, dtype=float) / 255
    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    return PBRMaterial(baseColorFactor=np.r_[c, 1.], metallicFactor=0., roughnessFactor=roughness)


def add(name, mesh, rgb, roughness=.58, check=True):
    mesh.fix_normals()
    assert np.isfinite(mesh.vertices).all(), name
    assert len(mesh.faces) > 0, name
    if check:
        assert mesh.is_watertight, f"{name} is not watertight"
        assert mesh.volume > 0, f"{name} has inverted volume"
    mesh.visual = TextureVisuals(material=material(rgb, roughness))
    scene.add_geometry(mesh, geom_name=name, node_name=name)
    report["meshes"][name] = {"vertices": len(mesh.vertices), "triangles": len(mesh.faces),
        "watertight": bool(mesh.is_watertight), "extents": mesh.extents.round(4).tolist()}
    return mesh


def sm(a, b, k):
    h = np.maximum(k - np.abs(a-b), 0) / k
    return np.minimum(a,b) - h*h*k*.25


def ell(x,y,z,c,r):
    return (np.sqrt(((x-c[0])/r[0])**2 + ((y-c[1])/r[1])**2 + ((z-c[2])/r[2])**2)-1)*min(r)


def profile(rows, n):
    a=np.asarray(rows,float)
    interp=PchipInterpolator(a[:,0],a[:,1:],axis=0)
    def field(x,y,z):
        yc=np.clip(y,a[0,0],a[-1,0])
        vals=interp(yc)
        w=np.maximum(vals[...,0],.003)
        d=np.maximum(vals[...,1],.003)
        zc=vals[...,2]
        q=(np.abs(x/w)**n + np.abs((z-zc)/d)**n)**(1/n)
        radial=(q-1)*np.minimum(w,d)
        return np.maximum(radial,np.maximum(a[0,0]-y,y-a[-1,0]))
    return field


# Large cheek/jaw envelope. Crucially depth has its own profile, not a
# uniform extrusion: rounded forehead, full cheek/muzzle, substantial rear skull.
head = profile([
    (1.06,.025,.025,.16),(1.12,.47,.38,.14),(1.21,.83,.67,.10),
    (1.37,1.015,.80,.055),(1.58,1.075,.88,.015),(1.82,1.025,.90,-.015),
    (2.04,.91,.81,-.055),(2.23,.73,.67,-.08),(2.43,.45,.43,-.10),
    (2.53,.19,.20,-.11),(2.56,.003,.003,-.11)],2.35)
torso = profile([
    (.035,.004,.004,-.16),(.075,.54,.43,-.18),(.19,.77,.65,-.20),
    (.39,.82,.73,-.22),(.64,.75,.71,-.24),(.84,.62,.61,-.19),
    (1.02,.49,.47,-.12),(1.17,.39,.34,-.055),(1.28,.003,.003,-.03)],2.1)


def body_field(x,y,z):
    d=sm(head(x,y,z),torso(x,y,z),.105)
    # Four planted paws, with long sloping front legs and rounded rear thighs.
    for s in (-1,1):
        limb=ell(x,y,z,(s*.49,.66,.30),(.205,.43,.265))
        limb=sm(limb,ell(x,y,z,(s*.60,.30,.46),(.26,.31,.30)),.095)
        limb=sm(limb,ell(x,y,z,(s*.61,.145,.59),(.285,.135,.29)),.075)
        haunch=ell(x,y,z,(s*.61,.37,-.30),(.37,.39,.49))
        haunch=sm(haunch,ell(x,y,z,(s*.72,.14,-.23),(.30,.13,.40)),.08)
        d=sm(d,limb,.063)
        d=sm(d,haunch,.08)
    return d


def sculpt(name, field, bounds, color, step=.022, relax=5, roughness=.58):
    lo,hi=np.asarray(bounds[0]),np.asarray(bounds[1])
    dims=np.ceil((hi-lo)/step).astype(int)+1
    axes=[np.linspace(lo[i],hi[i],dims[i],dtype=np.float32) for i in range(3)]
    x,y,z=np.ix_(*axes)
    v=np.broadcast_to(field(x,y,z),tuple(dims)).astype(np.float32,copy=True)
    assert np.min(v)<0<np.max(v), name
    # Boundary is deliberately outside the surface: reject clipped models.
    assert all(np.min(a)>0 for a in (v[0],v[-1],v[:,0],v[:,-1],v[:,:,0],v[:,:,-1])), f"{name} grid clipped"
    verts,faces,_,_=marching_cubes(v,0,spacing=tuple((hi-lo)/(dims-1)),allow_degenerate=False)
    mesh=trimesh.Trimesh(vertices=verts+lo,faces=faces,process=True)
    if relax:
        trimesh.smoothing.filter_taubin(mesh,lamb=.48,nu=.50,iterations=relax)
    return add(name,mesh,color,roughness)


def path_field(points, radii, k=.05, axis_scale=(1,1,1)):
    p=np.asarray(points,float)/np.asarray(axis_scale)
    r=np.asarray(radii,float)
    scale=np.array(axis_scale)
    def field(x,y,z):
        x,y,z=x/scale[0],y/scale[1],z/scale[2]
        d=100.
        for i in range(len(p)-1):
            a,b=p[i],p[i+1]
            v=b-a
            t=np.clip(((x-a[0])*v[0]+(y-a[1])*v[1]+(z-a[2])*v[2])/np.dot(v,v),0,1)
            rr=r[i]+(r[i+1]-r[i])*t
            seg=np.sqrt((x-a[0]-t*v[0])**2+(y-a[1]-t*v[1])**2+(z-a[2]-t*v[2])**2)-rr
            d=sm(d,seg,k)
        return d
    return field


def dense(points,radii,n=16):
    t=np.linspace(0,1,len(points))
    u=np.linspace(0,1,n)
    return PchipInterpolator(t,points,axis=0)(u), PchipInterpolator(t,radii)(u)


def stroke(name,points,radii,color,step=.009,scale=(1,1,1),relax=2):
    p,r=dense(points,radii)
    extent=np.max(r)*np.asarray(scale)+.055
    return sculpt(name,path_field(p,r,.025,scale),(p.min(axis=0)-extent,p.max(axis=0)+extent),
                  color,step,relax)


def front(x,y):
    # Find the actual front surface along Z, avoiding embedded/floating marks.
    zs=np.linspace(1.45,-1.25,300)
    ds=body_field(x,y,zs)
    hits=np.where(ds<=0)[0]
    if not len(hits):
        raise ValueError(f"surface point outside body {x},{y}")
    i=int(hits[0])
    a,b=zs[max(i-1,0)],zs[i]
    for _ in range(15):
        m=(a+b)*.5
        if body_field(x,y,m)<=0: b=m
        else: a=m
    return (a+b)*.5


def mark(name,xy,r,color=CREST,offset=.004):
    pts=np.array([(x,y,front(x,y)+offset) for x,y in xy])
    rr=[r*.5]+[r]*(len(xy)-2)+[r*.5]
    return stroke(name,pts,rr,color,step=.007,relax=2)


def oval(name,center,r,color,roughness=.5,turn=0.):
    m=trimesh.creation.icosphere(subdivisions=3)
    m.apply_scale(r)
    m.apply_transform(trimesh.transformations.rotation_matrix(turn,[0,1,0]))
    m.apply_translation(center)
    return add(name,m,color,roughness)


def build():
    main=sculpt("body",body_field,((-1.30,-.06,-1.08),(1.30,2.66,1.14)),SKIN,.018,7,.52)
    assert len(main.split(only_watertight=False))==1, "body must be one connected solid"
    # Explicit cross-section volume checks, not just the bounding box of the horns.
    ys=main.vertices[:,1]
    for label,level,minimum in (("head_depth",1.7,1.60),("torso_depth",.42,1.20)):
        vs=main.vertices[np.abs(ys-level)<.035]
        depth=float(np.ptp(vs[:,2]))
        assert depth>=minimum,(label,depth)
        report[label]=round(depth,4)
    # Sculpted antlers are branching rounded volumes with substantial depth.
    for s in (-1,1):
        tag="L" if s<0 else "R"
        root=[s*.49,2.28,-.05]
        stem=[root,[s*.57,2.48,-.06],[s*.67,2.75,-.09],[s*.68,3.02,-.12]]
        a,ar=dense(stem,[.15,.15,.17,.155])
        b,br=dense([[s*.58,2.53,-.07],[s*.38,2.73,-.08],[s*.35,2.86,-.09]],[.13,.14,.13])
        c,cr=dense([[s*.64,2.65,-.09],[s*.87,2.82,-.12],[s*.95,2.87,-.13]],[.14,.15,.12])
        af,bf,cf=path_field(a,ar,.045),path_field(b,br,.045),path_field(c,cr,.045)
        pts=np.vstack((a,b,c))
        sculpt("horn_"+tag,lambda x,y,z:sm(sm(af(x,y,z),bf(x,y,z),.13),cf(x,y,z),.13),
               (pts.min(axis=0)-.24,pts.max(axis=0)+.24),HORN,.014,6,.46)
        # Solid tapered ears, oriented diagonally in 3D (not planar extrusion).
        stroke("ear_"+tag,[[s*.70,2.05,-.12],[s*.93,2.16,-.16],[s*1.12,2.29,-.24]],
               [.16,.175,.075],SKIN,.014,(1,.8,.75),4)
        stroke("ear_inset_"+tag,[[s*.85,2.13,-.045],[s*.99,2.22,-.073],[s*1.08,2.27,-.12]],
               [.075,.097,.040],INNER,.01,(1,.8,.40),3)
        # Rounded eyes are embedded at the actual curved face, not mounted
        # like protruding buttons. Geometry names identify animation pivots.
        x=s*.425;y=1.70;z=front(x,y)
        oval("eye_"+tag,(x,y,z-.009),(.161,.171,.058),INK,.25,s*.18)
        oval("eye_glint_"+tag,(x-.043,y+.05,z+.047),(.025,.026,.009),WHITE,.30,s*.18)
        # Cheek dimples, curls following sides and rounded taper at the tip.
        mark("cheek_"+tag,[(s*.70,1.53),(s*.76,1.49),(s*.80,1.50)],.024)
        q=[s*.78,1.44,front(s*.78,1.44)]
        stroke("whisker_"+tag,[q,[s*.93,1.39,q[2]+.015],[s*1.10,1.47,.47],
            [s*1.26,1.57,.26],[s*1.27,1.67,.17],[s*1.17,1.72,.15],[s*1.09,1.64,.17]],
            [.030,.038,.036,.035,.032,.027,.012],CREST,.009)
        for j,x0 in enumerate((.48,.61,.73)):
            mark(f"toe_{tag}_{j}",[(s*x0,.105),(s*(x0-.015),.15),(s*(x0-.032),.20)],.017,INK)
        for j,(xx,yy) in enumerate(((.16,2.11),(.25,2.18))):
            mark(f"browdrop_{tag}_{j}",[(s*xx,yy+.045),(s*(xx-.03),yy),(s*xx,yy-.032)],.024)
    mark("mouth",[(-.095,1.46),(-.065,1.40),(-.032,1.445),(0,1.415),(.032,1.445),(.065,1.40),(.095,1.46)],.025,INK,.008)
    mark("forehead_arch",[(-.32,2.27),(-.25,2.20),(-.19,2.23),(-.12,2.31),(-.05,2.22),
                          (0,2.19),(.05,2.22),(.12,2.31),(.19,2.23),(.25,2.20),(.32,2.27)],.022)
    for i,y in enumerate((2.075,1.97)):
        mark("central_"+str(i),[(0,y+.046),(-.033,y),(0,y-.043),(.033,y),(0,y+.046)],.019)
    for i,(y,w) in enumerate(((.99,.26),(.80,.35),(.61,.37),(.43,.31))):
        mark("chest_"+str(i),[(-w,y),(-w*.55,y-.050),(0,y-.075),(w*.55,y-.050),(w,y)],.021)
    # A single continuous dorsal ridge follows the actual rear envelope.
    # Lobes are tapering swept solids fused to a narrow connected base.
    def back(y):
        zs=np.linspace(-1.30,.3,260)
        h=np.where(body_field(0,y,zs)<=0)[0]
        return float(zs[h[0]])
    def ridge(name,y0,y1,count):
        ys=np.linspace(y0,y1,36)
        pts=[[0,y,back(y)+.035] for y in ys]
        base=path_field(pts,[.073]*len(pts),.025,(.95,1,1))
        lobes=[]
        for y in np.linspace(y0+.07,y1-.07,count):
            z=back(y)
            lobes.append(path_field([[0,y-.055,z+.035],[0,y+.055,z-.15],[0,y+.13,z-.17]],
                                     [.095,.086,.040],.028,(.75,1,1)))
        def field(x,y,z):
            d=base(x,y,z)
            for l in lobes:d=sm(d,l(x,y,z),.055)
            return d
        sculpt(name,field,((-.23,y0-.19,-1.29),(.23,y1+.23,.23)),CREST,.014,4)
    ridge("dorsal_head",1.30,2.40,5)
    ridge("dorsal_body",.20,1.05,4)
    # Three organic crown tufts blended to one shared root.
    tuft_base=path_field([[-.28,2.46,-.10],[0,2.53,-.10],[.29,2.49,-.10]],[.09,.10,.08],.06)
    branches=[path_field([[x,2.49,-.10],[x+.08,2.66+height,-.12],[x+.20,2.72+height,-.13]],
                          [.095,.09,.033],.04) for x,height in [(-.25,-.06),(-.05,.04),(.13,0)]]
    def tuft_field(x,y,z):
        d=tuft_base(x,y,z)
        for l in branches:d=sm(d,l(x,y,z),.075)
        return d
    sculpt("mane",tuft_field,((-.50,2.28,-.36),(.56,2.95,.18)),CREST,.014,5)
    # Wide back-rooted tail, with curved depth and rounded, sculpted flame tip.
    tail_pts=[[.24,.32,-.68],[.58,.22,-.77],[.94,.20,-.69],[1.30,.33,-.47],[1.60,.62,-.22],[1.73,.96,-.10]]
    stroke("tail_skin",tail_pts,[.24,.23,.205,.165,.105,.065],SKIN,.016,relax=5)
    curve,_=dense(tail_pts,[.24,.23,.205,.165,.105,.065],24)
    ridge_pts=curve[2:-3].copy();ridge_pts[:,1]+=np.linspace(.16,.076,len(ridge_pts))
    stroke("tail_crest",ridge_pts,[.045+.028*np.sin(i*1.15)**2 for i in range(len(ridge_pts))],CREST,.011,(.85,1,1))
    ff=path_field([[1.71,.93,-.10],[1.80,1.10,-.09],[1.91,1.32,-.12]],[.095,.155,.042],.06,(1,1,.80))
    gf=path_field([[1.77,1.06,-.09],[1.67,1.19,-.08],[1.71,1.28,-.10]],[.09,.095,.025],.035,(1,1,.8))
    sculpt("tail_tip",lambda x,y,z:sm(ff(x,y,z),gf(x,y,z),.09),((1.42,.72,-.42),(2.16,1.53,.22)),CREST,.012,5)
    report["triangles"]=sum(m["triangles"] for m in report["meshes"].values())


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    started=time.monotonic()
    build()
    args.output.parent.mkdir(parents=True,exist_ok=True)
    data=trimesh.exchange.gltf.export_glb(scene,include_normals=True)
    assert data[:4]==b"glTF"
    args.output.write_bytes(data)
    imported=trimesh.load(str(args.output),force="scene")
    assert len(imported.geometry)==len(scene.geometry)
    report.update(bytes=len(data),generation_seconds=round(time.monotonic()-started,3))
    args.output.with_suffix(".json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps({"D1":report["triangles"],"bytes":len(data),"head_depth":report["head_depth"],
                      "torso_depth":report["torso_depth"],"seconds":report["generation_seconds"]}))
