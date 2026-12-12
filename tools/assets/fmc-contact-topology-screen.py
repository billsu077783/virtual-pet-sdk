"""FMC42: collision-driven local diagonal screening (diagnostic only).
Input is a private real-mesh fixture, no model or runtime changes.
Run with Blender -b --python-exit-code 1 --python this.py -- input.npz output.json

2026-12-10 actual FMC39 fixture replay with Blender 4.5.17 LTS 2f5ec98689b8:
741 geometry/UV-screened candidate patches using fmc-shared-topology-flip.py;
100 intersect observed contact face IDs, 21 disjoint flips selected.
Regional BVH stand/crouch/straight-seat totals 0/284/192 -> 0/259/179.
Raw/welded open-edge sets and edge incidence counts unchanged; zero degenerate
triangles at all three endpoints. Extreme edge ratios outside [.5,2]:
0/355/1297 -> 0/356/1298. Combining FMC41 selected static delta with these
flips: 0/271/192 -> 0/260/189; extreme 0/350/1294 -> 0/352/1295.
Local dual-quaternion blend 25/50/75/100% separately rejected: straight-seat
collision 262/237/236/317 vs 192 and floor penetration worsened.
No actual new GLB, PBR render, continuous motion or full model acceptance.
Not admitted; official model/runtime unchanged, P0-4/5 frozen, no merge.
"""
import json,sys
from pathlib import Path
import numpy as np
from mathutils.bvhtree import BVHTree

def tree(vertices, triangles):
    return BVHTree.FromPolygons(vertices.tolist(), triangles.tolist(), all_triangles=True, epsilon=0)

def screen(tri,weld,poses,face_ids,replacement,gain,regions):
    # Each patch must be entirely inside one region; do not cross a region boundary.
    sets=[set(r.tolist()) for r in regions]
    eligible=[k for k,p in enumerate(face_ids) if sum(all(int(x) in s for x in p) for s in sets)==1]
    before=np.zeros((len(face_ids),len(poses)),int)
    after=before.copy()
    for i,v in enumerate(poses):
        for rr,ss in zip(regions,sets):
            global_tree=tree(v,tri[rr])
            for k in eligible:
                ids=face_ids[k]
                if not all(int(x) in ss for x in ids):continue
                skip=set(ids.tolist())
                for patch,counts in [(tri[ids],before),(replacement[k],after)]:
                    # same welded adjacency exclusion as historical BVH audit
                    for a,b in tree(v,patch).overlap(global_tree):
                        f=int(rr[b])
                        if f not in skip and not set(weld[patch[a]]).intersection(weld[tri[f]]):
                            counts[k,i]+=1
    delta=before-after
    picked=[]; used=set()
    for k in sorted(eligible,key=lambda k:(-int(delta[k,1:].sum()),k)):
        if (delta[k]<0).any() or delta[k,1:].sum()<=0 or (gain[k]<-.05).any():continue
        w=set(weld[replacement[k].ravel()].tolist())
        if w&used:continue
        picked.append(k);used|=w
    return picked,before,after,eligible

def audit(tri,weld,poses,regions):
    results=[]
    for v in poses:
        counts=[]
        for rr in regions:
            t=tri[rr]
            overlaps=tree(v,t).overlap(tree(v,t))
            counts.append(sum(a<b and not set(weld[t[a]]).intersection(weld[t[b]]) for a,b in overlaps))
        results.append(counts)
    return results

def main():
    p=Path(sys.argv[sys.argv.index("--")+1]);out=Path(sys.argv[sys.argv.index("--")+2])
    with np.load(p,allow_pickle=False) as f:
        tri,weld,poses,ids,new,gain=[f[k] for k in ["tri","weld","posed","face_ids","replacement","gain"]]
        regions=[f["posX"],f["negX"]]
    chosen,before,after,eligible=screen(tri,weld,poses,ids,new,gain,regions)
    base=audit(tri,weld,poses,regions)
    trials=[]
    for n in sorted(set([0,1,3,5,len(chosen)])):
        if n>len(chosen):continue
        t=tri.copy()
        for k in chosen[:n]:t[ids[k]]=new[k]
        counts=audit(t,weld,poses,regions)
        area=np.linalg.norm(np.cross(poses[:,t[:,1]]-poses[:,t[:,0]],poses[:,t[:,2]]-poses[:,t[:,0]]),axis=-1)
        trials.append(dict(flips=n,overlap=counts,degenerate=(area<1e-12).sum(1).tolist()))
    out.write_text(json.dumps(dict(eligible=len(eligible),picked=chosen,local_before=before[chosen].tolist(),local_after=after[chosen].tolist(),baseline=base,trials=trials),indent=2))
if __name__=="__main__":main()
