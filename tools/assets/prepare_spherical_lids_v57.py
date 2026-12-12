"""V5.7 sphere-conforming eyelid diagnostic. Retains original clip channels and body.
Only a private, SHA-pinned V5.6 is accepted; output is a separate candidate.
"""
from prepare_eye_structure_v55 import *
from prepare_eye_spheres_v56 import sphere, RADII
SOURCE57='806fd9327317dd270b94389beeabef20af40d3e5030a37462214b61a1db4cce7'
NU,NV=48,10
LEVELS=[0,.25,.5,.75,1.]

def lid(r,upper,amount):
    # Pole-to-lip cap, with nonzero area at rest. A little overlap at closure.
    sign=1 if upper else -1
    lon=2*np.pi*(np.arange(NU+1)%NU)/NU-np.pi
    # Small arch on the free edge follows the eye rather than a straight plane.
    opened= np.deg2rad(57 if upper else 51)+np.deg2rad(3)*np.cos(lon)
    closed=(np.deg2rad(-10)+np.deg2rad(7)*np.cos(lon)) if upper else (np.deg2rad(6)-np.deg2rad(7)*np.cos(lon))
    progress=np.interp(amount,LEVELS,[0,.34,.60,.82,1]);edge=(1-progress)*opened+progress*closed
    rad=r+(.005 if upper else .0038)
    lat=sign*(np.pi/2+(edge[None,:]-np.pi/2)*np.linspace(0,1,NV+1)[:,None])
    p=np.stack([np.sin(lon)[None,:]*np.cos(lat),np.sin(lat),np.cos(lon)[None,:]*np.cos(lat)],-1)*rad
    p[0,:,:]=[0,sign*rad,0]
    p=p.reshape(-1,3);f=[]
    for i in range(NV):
        for a in range(NU):
            v=i*(NU+1)+a;w=v+NU+1
            if i:f.append([v,w,v+1])
            f.append([v+1,w,w+1])
    f=np.array(f);normal=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]);
    if np.sum(normal*p[f].mean(1))<0:f=f[:,[0,2,1]]
    assert np.all(np.sum(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])*p[f].mean(1),1)>0)
    return p,f,p/rad

def run(src,out):
    raw=src.read_bytes();assert sha(raw)==SOURCE57;j,b=parse(raw);k=copy.deepcopy(j);buf=bytearray(b)
    def add(a,typ,ct,target=None,bounds=False):
        a=np.ascontiguousarray(a);buf.extend(b'\0'*(-len(buf)%4));off=len(buf);buf.extend(a.tobytes());v={'buffer':0,'byteOffset':off,'byteLength':a.nbytes}
        if target:v['target']=target
        vi=len(k['bufferViews']);k['bufferViews'].append(v);ac={'bufferView':vi,'componentType':ct,'count':len(a),'type':typ}
        if bounds:ac.update(min=a.min(0).reshape(-1).tolist(),max=a.max(0).reshape(-1).tolist())
        ix=len(k['accessors']);k['accessors'].append(ac);return ix
    def vec(a,bounds=False):return add(a.astype('<f4'),'VEC3',5126,34962,bounds)
    def idx(a):return add(a.reshape(-1).astype('<u4'),'SCALAR',5125,34963)
    ids=j['skins'][0]['joints'];ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);hp=np.linalg.inv(ib[ids.index(5)])[:3,3];centers=[np.linalg.inv(ib[ids.index(n)])[:3,3] for n in (29,30)]
    report=[]
    for side,(r,c,mi,si) in enumerate(zip(RADII,centers,[1,2],[3,5])):
        # 48 x 24 sphere preserves identical spherical UV mapping, saving 1760 faces each.
        p,f,uv=sphere(r,nu=48,nv=24);s=k['meshes'][si]['primitives'][0];s['attributes']={'POSITION':vec(p,True),'NORMAL':vec(p/r),'TEXCOORD_0':add(uv,'VEC2',5126,34962)};s['indices']=idx(f)
        for i,upper in enumerate((True,False)):
            old=j['meshes'][mi]['primitives'][i];oldcol=get(j,b,old['attributes']['COLOR_0']);oldp=get(j,b,old['attributes']['POSITION'])+hp
            shapes=[lid(r,upper,a) for a in LEVELS];p,f,n=shapes[0]
            # Use median of actual prior lid skin colors, not invented iris/face texture.
            # Sample the old lid color palette along each longitude, interpolate smoothly across the cap.
            palette=np.median(oldcol.reshape(31,17,3)[:,:12,:],axis=1)
            lon=2*np.pi*(np.arange(NU+1)%NU)/NU-np.pi;sample=np.clip((np.sin(lon)+1)*15,0,30)
            if side:sample=30-sample
            color=np.stack([np.interp(sample,np.arange(31),palette[:,i]) for i in range(3)],1)
            color=np.tile(color,(NV+1,1));edge=np.median(oldcol.reshape(31,17,3)[:,-1,:],axis=0)
            t=np.repeat(np.linspace(0,1,NV+1),NU+1);blend=np.clip((t-.87)/.13,0,1)**2*.85;col=color*(1-blend[:,None])+edge*blend[:,None]
            q=k['meshes'][mi]['primitives'][i];q['attributes']={'POSITION':vec(p+c-hp,True),'NORMAL':vec(n),'COLOR_0':vec(col)};q['indices']=idx(f);q['targets']=[{'POSITION':vec(x-p,True),'NORMAL':vec(nn-n)} for x,_,nn in shapes[1:]]
            minarea=1.;minradius=1.;maxradius=0.
            for (a,_,_),(bb,_,_) in zip(shapes,shapes[1:]):
                for t0 in np.linspace(0,1,17):
                    v=a*(1-t0)+bb*t0;minarea=min(minarea,geometry_metrics(v,f));rr=np.linalg.norm(v,axis=1);minradius=min(minradius,float(rr.min()));maxradius=max(maxradius,float(rr.max()))
            assert minradius>r
            report.append(dict(side=side,upper=upper,triangles=len(f),minSampledDoubleArea=minarea,minSampledVertexClearance=minradius-r,maxRadius=maxradius))
    k['buffers'][0]['byteLength']=len(buf);k['asset']['generator']='Virtual Pet M1-02 / V5.7 spherical lid diagnostic';k['extras']['sphericalLidsV57']={'sourceHash':SOURCE57,'status':'diagnostic','levels':LEVELS};result=pack(k,bytes(buf));q,rb=parse(result);assert rb[:len(b)]==b and q['animations']==j['animations'] and q['meshes'][0]==j['meshes'][0] and q['meshes'][4]==j['meshes'][4] and q['meshes'][6]==j['meshes'][6] and q['images']==j['images'];
    # Serialized sphere topology and target sample geometry, independent of authoring array.
    for mi in (3,5):
        prim=q['meshes'][mi]['primitives'][0];assert closed_metrics(get(q,rb,prim['attributes']['POSITION']),get(q,rb,prim['indices']).reshape(-1,3))=={'openEdges':0,'nonManifoldEdges':0}
    for mi in (1,2):
        for pr in q['meshes'][mi]['primitives']:
            p=get(q,rb,pr['attributes']['POSITION']);f=get(q,rb,pr['indices']).reshape(-1,3);sh=[p]+[p+get(q,rb,t['POSITION']) for t in pr['targets']]
            for a,bb in zip(sh,sh[1:]):
                for t in np.linspace(0,1,17):geometry_metrics(a*(1-t)+bb*t,f)
    tris=sum(q['accessors'][pr['indices']]['count']//3 for m in q['meshes'] for pr in m['primitives']);out.mkdir(exist_ok=True,parents=True);(out/'jade-dragon-01-spherical-lids-v5.7.glb').write_bytes(result)
    stats=dict(sourceHash=SOURCE57,assetHash=sha(result),bytes=len(result),joints=len(ids),clips=len(q['animations']),triangles=tris,oldTriangles=51754,originalAnimationsIdentical=True,originalBodyAndSocketIdentical=True,originalImagesIdentical=True,lids=report,limitations=['Vertex clearance is not full triangle collision certification.','Open caps may alter silhouette; real PBR and visual acceptance pending.','Original iris and collar appearance issues remain; no Blender source.']);(out/'spherical-lids-report.json').write_text(json.dumps(stats,indent=2));print(json.dumps(stats,indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args();run(a.source,a.output)
