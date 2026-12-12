#!/usr/bin/env python3
"""Fail-closed Blender readiness audit. Does not download or install software."""
import argparse
import hashlib
import json
import lzma
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

SMOKE = r"""
import bpy
from mathutils.bvhtree import BVHTree
from pathlib import Path
import sys
out = Path(sys.argv[sys.argv.index("--") + 1])
a = BVHTree.FromPolygons([(0,0,0),(1,0,0),(0,1,0)], [(0,1,2)], all_triangles=True)
b = BVHTree.FromPolygons([(.2,.2,-1),(.2,.2,1),(.8,.2,0)], [(0,1,2)], all_triangles=True)
c = BVHTree.FromPolygons([(3,0,0),(4,0,0),(3,1,0)], [(0,1,2)], all_triangles=True)
assert a.overlap(b) and not a.overlap(c), "BVH smoke failed"
scene = bpy.context.scene
assert scene.camera is not None, "Factory camera missing"
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 1
scene.render.resolution_x = 32
scene.render.resolution_y = 32
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = str(out)
bpy.ops.render.render(write_still=True)
assert out.read_bytes()[:8] == bytes([137,80,78,71,13,10,26,10]), "PNG smoke failed"
print("FMC_BLENDER_SMOKE_OK", bpy.app.version_string)
"""

def archive_check(path, expected=None):
    path=Path(path)
    h=hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda:f.read(1024*1024),b""):
            h.update(chunk)
    digest=h.hexdigest()
    if expected is not None and digest.lower()!=expected.lower():
        raise ValueError("Archive SHA-256 mismatch")
    with lzma.open(path,"rb") as f:
        while f.read(1024*1024):
            pass
    return {"bytes":path.stat().st_size,"sha256":digest,"expected_sha_verified":expected is not None,"xz_stream_read":True}

def blender_env():
    """Keep Blender's bundled Python/libraries isolated from host overrides."""
    blocked = {"LD_PRELOAD", "LD_LIBRARY_PATH", "PYTHONHOME", "PYTHONPATH", "PYTHONMALLOC"}
    return {k: v for k, v in os.environ.items() if k not in blocked}

def verify(binary, version, timeout=120):
    path=Path(binary).expanduser().resolve()
    if not path.is_file() or not os.access(path,os.X_OK):
        raise FileNotFoundError(f"Missing/non-executable Blender binary: {path}")
    r=subprocess.run([str(path),"--version"],capture_output=True,text=True,timeout=20,check=True,env=blender_env())
    line=r.stdout.splitlines()[0] if r.stdout.splitlines() else ""
    if line.split()[:2]!=["Blender",version]:
        raise ValueError(f"Unexpected Blender version: {line}")
    with tempfile.TemporaryDirectory(prefix="fmc-blender-") as tmp:
        root=Path(tmp);script=root/"smoke.py";png=root/"smoke.png";script.write_text(SMOKE)
        r=subprocess.run([str(path),"--factory-startup","-b","-t","2","--python-exit-code","1","--python",str(script),"--",str(png)],capture_output=True,text=True,timeout=timeout,env=blender_env())
        if r.returncode or "FMC_BLENDER_SMOKE_OK" not in r.stdout or not png.is_file() or png.read_bytes()[:8]!=b"\x89PNG\r\n\x1a\n":
            raise RuntimeError("Blender smoke failed: "+(r.stdout+r.stderr)[-4000:])
        return {"binary":str(path),"version":line,"bvh_smoke":True,"cycles_cpu_png":True}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--binary",default=shutil.which("blender"))
    p.add_argument("--version",default="4.5.17")
    p.add_argument("--archive",type=Path)
    p.add_argument("--sha256")
    p.add_argument("--archive-only",action="store_true")
    a=p.parse_args()
    report={"ready":False}
    try:
        if a.sha256 and not a.archive:
            raise ValueError("--sha256 requires --archive")
        if a.archive:
            report["archive"]=archive_check(a.archive,a.sha256)
        if a.archive_only:
            if not a.archive:raise ValueError("--archive-only requires --archive")
        else:
            if not a.binary:raise FileNotFoundError("Blender executable not on PATH; pass --binary")
            report.update(verify(a.binary,a.version));report["ready"]=True
    except (OSError,EOFError,lzma.LZMAError,ValueError,RuntimeError,subprocess.SubprocessError) as exc:
        report["error"]=str(exc);print(json.dumps(report,indent=2));return 1
    print(json.dumps(report,indent=2));return 0

if __name__=="__main__":
    raise SystemExit(main())
