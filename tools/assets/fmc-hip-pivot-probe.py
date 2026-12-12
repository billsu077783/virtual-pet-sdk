"""Private hip-pivot diagnostic export for the exact FMC23 rebind asset.

Relocate the bilateral hip pivots only. Countertranslate the direct knee
children so their bind-world positions and all descendants are unchanged.
Update only the hip inverse bind matrices. This does not fix posed contact,
retarget animations, or certify the new rig.
"""
import hashlib
import json
import struct
import sys
from pathlib import Path

SOURCE_SHA = "e9b2031e26965039a8105f580de81b7db3f0c873df8ed903e81dddb492d1e4cd"

def build(source, target, dy, dz):
    import math
    if not all(math.isfinite(x) and abs(x) <= .15 for x in (dy, dz)):
        raise ValueError("Hip diagnostic shift must be finite and within .15 model units")
    if source.resolve() == target.resolve():
        raise ValueError("Do not overwrite the source")
    raw = source.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SOURCE_SHA:
        raise ValueError("Unverified FMC23 source")
    magic, version, size, n, tag = struct.unpack_from("<4sIIII", raw)
    if (magic, version, size, tag) != (b"glTF", 2, len(raw), 0x4e4f534a):
        raise ValueError("Invalid GLB")
    count, bin_tag = struct.unpack_from("<II", raw, 20+n)
    if bin_tag != 0x004e4942 or count+28+n != len(raw):
        raise ValueError("Invalid binary chunk")
    doc = json.loads(raw[20:20+n])
    binary = bytearray(raw[28+n:])
    nodes = doc["nodes"]
    names = {node["name"]: i for i, node in enumerate(nodes)}
    skin = doc["skins"][0]
    acc = doc["accessors"][skin["inverseBindMatrices"]]
    view = doc["bufferViews"][acc["bufferView"]]
    if acc["type"] != "MAT4" or acc["componentType"] != 5126 or view.get("byteStride",64) != 64 or acc.get("sparse"):
        raise ValueError("Unsupported inverse bind accessor")
    offset = view.get("byteOffset",0)+acc.get("byteOffset",0)
    delta = [0,dy,dz]
    for side in ("posX","negX"):
        h = names[side+"_hip"]
        k = names[side+"_knee"]
        if nodes[h].get("children") != [k] or h not in nodes[names["pelvis_probe"]]["children"]:
            raise ValueError("Unexpected hip hierarchy")
        for i in (names["pelvis_probe"],h,k):
            node=nodes[i]
            if "matrix" in node or node.get("rotation",[0,0,0,1]) != [0,0,0,1] or node.get("scale",[1,1,1]) != [1,1,1]:
                raise ValueError("Unexpected bind transform")
        nodes[h]["translation"] = [a+b for a,b in zip(nodes[h]["translation"],delta)]
        nodes[k]["translation"] = [a-b for a,b in zip(nodes[k]["translation"],delta)]
        pos = offset + skin["joints"].index(h)*64
        matrix = list(struct.unpack_from("<16f",binary,pos))
        # Column-major pure translation inverse bind: preserve H_new * IBM_new.
        if matrix[:12] != [1,0,0,0,0,1,0,0,0,0,1,0] or matrix[15] != 1:
            raise ValueError("Unexpected hip inverse bind")
        for a in range(3):
            matrix[12+a] -= delta[a]
        struct.pack_into("<16f",binary,pos,*matrix)
    header=json.dumps(doc,separators=(",",":")).encode()
    header += b" "*((-len(header))%4)
    result = struct.pack("<4sIIII",b"glTF",2,28+len(header)+len(binary),len(header),0x4e4f534a)+header+struct.pack("<II",len(binary),0x004e4942)+binary
    target.write_bytes(result)
    return hashlib.sha256(result).hexdigest()

if __name__=="__main__":
    if len(sys.argv)!=5:
        raise SystemExit("Usage: python fmc-hip-pivot-probe.py SOURCE.glb OUTPUT.glb DY DZ")
    print(build(Path(sys.argv[1]),Path(sys.argv[2]),float(sys.argv[3]),float(sys.argv[4])))
