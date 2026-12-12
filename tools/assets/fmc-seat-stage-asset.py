"""Build a private shared-seat development candidate, preserving original animation channels.
Usage: python fmc-seat-stage-asset.py SOURCE.glb FIXTURE.npz CORRECTIVES.npz OUT.glb
No production asset admission. The chosen profile is FMC56, user-reviewed visually.
"""
import hashlib, json, struct, sys
from pathlib import Path
import numpy as np
SOURCE="115ee35f78d3a9eb056996b115f8e3cfe41d33c5b5da16c9358fb1fba979c78c"
FIXTURE="20e898479297726cd73f6fead8e6753e472f54970a873b432e6acc67b0b8d5e8"
CORRECTIVES="010836d79f1e601f10bf18a366f6d635543b2665a6e51a64daab0399256c94fb"
def checked(p,sha):
    data=Path(p).read_bytes()
    if hashlib.sha256(data).hexdigest()!=sha:raise ValueError("Wrong private source: "+str(p))
    return data
def build(source,fixture,correctives):
    raw=checked(source,SOURCE)
    checked(fixture,FIXTURE);checked(correctives,CORRECTIVES)
    with np.load(fixture,allow_pickle=False) as f, np.load(correctives,allow_pickle=False) as c:
        pos=f["pos"];weld=c["weld"];groups=c["group_positions"];crouch=c["fmc56"];straight=c["straight"]
    if pos.shape!=(154746,3) or groups.shape!=(76928,3) or not np.array_equal(pos,groups[weld]):raise ValueError("Invalid coordinate mapping")
    n=struct.unpack_from("<I",raw,12)[0];d=json.loads(raw[20:20+n]);b=bytearray(raw[28+n:])
    def get(i):
        a=d["accessors"][i];v=d["bufferViews"][a["bufferView"]];dt=np.dtype({5123:"<u2",5125:"<u4",5126:"<f4"}[a["componentType"]]);k={"SCALAR":1,"VEC3":3}[a["type"]]
        if "sparse" in a or v["buffer"]!=0:raise ValueError("Unexpected accessor")
        return np.ndarray((a["count"],k),dtype=dt,buffer=b,offset=v.get("byteOffset",0)+a.get("byteOffset",0),strides=(v.get("byteStride",k*dt.itemsize),dt.itemsize)).copy()
    def append(arr,typ,bounds=False):
        arr=np.ascontiguousarray(arr,dtype="<f4")
        if not np.isfinite(arr).all():raise ValueError("Invalid morph")
        b.extend(bytes((-len(b))%4));off=len(b);b.extend(arr.tobytes());i=len(d["bufferViews"])
        d["bufferViews"].append({"buffer":0,"byteOffset":off,"byteLength":arr.nbytes})
        a={"bufferView":i,"componentType":5126,"count":len(arr),"type":typ}
        if bounds:a.update(min=arr.min(axis=0).tolist(),max=arr.max(axis=0).tolist())
        d["accessors"].append(a);return len(d["accessors"])-1
    mesh=d["meshes"][d["nodes"][0]["mesh"]]
    if d["nodes"][0]["name"]!="dragon_mesh" or len(mesh["weights"])!=26 or len(d["animations"])!=100 or len(mesh["primitives"])!=7:raise ValueError("Unexpected source layout")
    offset=0
    for p in mesh["primitives"]:
        P=get(p["attributes"]["POSITION"]);ids=np.unique(get(p["indices"]))
        w=weld[offset:offset+len(ids)]
        if not np.array_equal(P[ids].astype(float),pos[offset:offset+len(ids)]):raise ValueError("Primitive mapping mismatch")
        for delta in (crouch,straight):
            a=np.zeros_like(P);a[ids]=delta[w];p["targets"].append({"POSITION":append(a,"VEC3",True)})
        offset+=len(ids)
    if offset!=len(pos):raise ValueError("Missing vertices")
    mesh["weights"] += [0,0];mesh["extras"]["targetNames"] += ["FMC_crouchSupport","FMC_straightRound"]
    count=0
    for anim in d["animations"]:
        for ch in anim["channels"]:
            if ch["target"]!={"node":0,"path":"weights"}:continue
            s=anim["samplers"][ch["sampler"]]
            if s.get("interpolation","LINEAR")!="LINEAR" or sum(c["sampler"]==ch["sampler"] for c in anim["channels"])!=1:raise ValueError("Unexpected shared morph sampler")
            old=get(s["output"]).reshape(-1,26)
            if len(old)!=d["accessors"][s["input"]]["count"]:raise ValueError("Wrong weight key count")
            new=np.pad(old,((0,0),(0,2))).reshape(-1,1)
            s["output"]=append(new,"SCALAR");count+=1
    if count!=15:raise ValueError("Wrong original morph track count")
    d["buffers"][0]["byteLength"]=len(b)
    j=json.dumps(d,separators=(",",":")).encode();j+=b" "*((-len(j))%4)
    return struct.pack("<4sIIII",b"glTF",2,28+len(j)+len(b),len(j),0x4e4f534a)+j+struct.pack("<II",len(b),0x004e4942)+b
if __name__=="__main__":
    if len(sys.argv)!=5:raise SystemExit(__doc__)
    raw=build(*sys.argv[1:4])
    with Path(sys.argv[4]).open("xb") as f:f.write(raw)
    print(hashlib.sha256(raw).hexdigest(),len(raw))
