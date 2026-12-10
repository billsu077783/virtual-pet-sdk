#!/usr/bin/env python3
"""Restore the exact private FMC23 diagnostic asset from three historical ZIPs.
Never upload the reconstructed GLB to the public repository. No network required.
"""
import argparse, hashlib, json, struct, zipfile
from pathlib import Path
import numpy as np

INTEGRATED="c7a129b494205c64fccd0a03ff8d59fdfed72dfc27bc7884a95f2858c1ea1dcc"
PRIOR="5b9afeda86f6ceb0fb8ff1937ad4181db1c54c833e659ab7374ade498501d928"
BILATERAL="6feebf06000a13724a2827511884b00ced5bbb17a03b072fbbc30b8bfa623d5d"
FMC23="e9b2031e26965039a8105f580de81b7db3f0c873df8ed903e81dddb492d1e4cd"
def verify(raw,sha,size=None):
    if (size is not None and len(raw)!=size) or hashlib.sha256(raw).hexdigest()!=sha:
        raise ValueError("Asset hash or size mismatch: "+sha)
def parse(raw):
    magic,version,size,n,tag=struct.unpack_from("<4sIIII",raw)
    if (magic,version,size,tag)!=(b"glTF",2,len(raw),0x4e4f534a):
        raise ValueError("Invalid GLB")
    l,t=struct.unpack_from("<II",raw,20+n)
    if t!=0x004e4942 or l+28+n!=size:raise ValueError("Invalid BIN")
    return json.loads(raw[20:20+n]),28+n
def shoulder(raw,p,source,target):
    if p["source_sha256"]!=source or p["candidate_sha256"]!=target:
        raise ValueError("Unexpected patch lineage")
    verify(raw,source,117606508)
    raw=bytearray(raw);d,start=parse(raw)
    for aid,rows,k in [(p["position_accessor"],p["positions"],3),(p["weights_accessor"],p["weights"],4)]:
        a=d["accessors"][aid];v=d["bufferViews"][a["bufferView"]]
        if a["componentType"]!=5126 or "sparse" in a or v.get("byteStride",4*k)!=4*k:
            raise ValueError("Unexpected patch accessor")
        off=start+v.get("byteOffset",0)+a.get("byteOffset",0)
        if len(rows)!=len(p["vertex_indices"]):raise ValueError("Invalid patch rows")
        for i,row in zip(p["vertex_indices"],rows):
            if not 0<=i<a["count"] or len(row)!=k:raise ValueError("Invalid patch row")
            struct.pack_into("<"+"f"*k,raw,off+i*k*4,*row)
    verify(raw,target,117606508)
    return raw
def rebind(raw,patch):
    verify(raw,BILATERAL,117606508)
    d,start=parse(raw);b=bytearray(raw[start:])
    for i,key in [(640,"joints"),(641,"weights"),(1278,"inverseBind")]:
        v=d["bufferViews"][d["accessors"][i]["bufferView"]]
        a=patch[key].tobytes()
        if len(a)!=v["byteLength"]:raise ValueError("Invalid rebind buffer")
        off=v["byteOffset"];b[off:off+len(a)]=a
    for node in d["nodes"]:
        for side in ["posX","negX"]:
            for k,delta in zip(["hip","knee","ankle"],patch["delta"]):
                if node["name"]==side+"_"+k:
                    node["translation"]=(np.array(node["translation"])+delta).tolist()
    j=json.dumps(d,separators=(",",":")).encode();j+=b" "*((-len(j))%4)
    res=struct.pack("<4sIIII",b"glTF",2,28+len(j)+len(b),len(j),0x4e4f534a)+j+struct.pack("<II",len(b),0x004e4942)+b
    verify(res,FMC23,117606564)
    return res
def main():
    p=argparse.ArgumentParser()
    p.add_argument("integrated_zip",type=Path);p.add_argument("bilateral_zip",type=Path)
    p.add_argument("rebind_zip",type=Path);p.add_argument("output",type=Path)
    a=p.parse_args()
    if a.output.exists():raise FileExistsError(a.output)
    with zipfile.ZipFile(a.integrated_zip) as z:
        raw=z.read("fmc01-integrated-morph-diagnostic.glb")
    verify(raw,INTEGRATED,117606508)
    with zipfile.ZipFile(a.bilateral_zip) as z:
        raw=shoulder(raw,json.loads(z.read("previous-patch.json")),INTEGRATED,PRIOR)
        raw=shoulder(raw,json.loads(z.read("patch.json")),PRIOR,BILATERAL)
    import io
    with zipfile.ZipFile(a.rebind_zip) as z, np.load(io.BytesIO(z.read("rebind-patch.npz")),allow_pickle=False) as patch:
        raw=rebind(raw,patch)
    with a.output.open("xb") as f:f.write(raw)
    print(json.dumps({"sha256":FMC23,"bytes":len(raw)}))
if __name__=="__main__":main()
