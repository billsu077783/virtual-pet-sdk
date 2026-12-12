"""Private Jade Dragon 01 M1-02 head anchor and deformation diagnostic.
Usage: python prepare_head_probe.py <clean-v1.glb> <private-output-dir>
Requires NumPy. Outputs static diagnostic GLBs, NOT a rig or production retopology.
"""
import hashlib, json, struct, sys
from pathlib import Path
import numpy as np

CLEAN='8c346f86084de9fbd60ec9a480dbd82d303f6d015447457b28af781a6c1ceae2'
PIVOT=np.array([0.,-.15,.345]); ANCHOR=np.array([0.,.82,.30])
def sha(b): return hashlib.sha256(b).hexdigest()
def parse(b):
    assert struct.unpack_from('<4sII',b)==(b'glTF',2,len(b))
    l,t=struct.unpack_from('<I4s',b,12); assert t==b'JSON'
    j=json.loads(b[20:20+l]); n,t=struct.unpack_from('<I4s',b,20+l)
    assert t==b'BIN\0' and 28+l+n==len(b)
    return j,b[28+l:]
def pack(j,bin):
    raw=json.dumps(j,separators=(',',':'),allow_nan=False).encode(); raw+=b' '*(-len(raw)%4)
    return struct.pack('<4sII',b'glTF',2,28+len(raw)+len(bin))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(bin),b'BIN\0')+bin
def read(j,b,i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; cols={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
    return np.frombuffer(b,dtype={5126:'<f4',5125:'<u4'}[a['componentType']],count=a['count']*cols,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,cols)
def smooth(x,a,b):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t),6*t*(1-t)/(b-a)
def run(source,outdir):
    raw=source.read_bytes(); assert sha(raw)==CLEAN,'Wrong clean source hash'
    j,b=parse(raw); p=read(j,b,0).astype(float); n=read(j,b,2).astype(float); f=read(j,b,3).reshape(-1,3)
    # Vertical ray, barycentric intersection in XZ plane, top surface of crest.
    tri=p[f]; a=tri[:,0]; d=tri[:,1]-a; e=tri[:,2]-a; det=d[:,0]*e[:,2]-d[:,2]*e[:,0]; ii=np.flatnonzero(abs(det)>1e-12)
    dx=ANCHOR[0]-a[ii,0]; dz=ANCHOR[2]-a[ii,2]
    u=(dx*e[ii,2]-dz*e[ii,0])/det[ii]; v=(d[ii,0]*dz-d[ii,2]*dx)/det[ii]; ok=(u>=0)&(v>=0)&(u+v<=1)
    surface=float(max(a[ii[ok],1]+u[ok]*d[ii[ok],1]+v[ok]*e[ii[ok],1])); assert ANCHOR[1]>surface
    # Root-space static anchor placeholder; move under actual animated head in M3.
    ja=json.loads(json.dumps(j)); ja['nodes'][0]['name']='dragon_mesh'; ja['nodes'] += [{'name':'head_rest_proxy','translation':PIVOT.tolist(),'children':[2],'extras':{'status':'static_placeholder_not_animated_head'}},{'name':'head_anchor','translation':(ANCHOR-PIVOT).tolist(),'extras':{'slot':'head','status':'candidate_pending_fit_validation'}}]; ja['scenes'][0]['nodes']=[0,1]
    ja['extras']['headAnchorProbe']={'sourceHash':CLEAN,'axes':'+Y up, +Z forward','anchorStatus':'provisional','headPivot':PIVOT.tolist(),'anchorRootPosition':ANCHOR.tolist(),'surfaceY':surface,'verticalClearance':float(ANCHOR[1]-surface)}
    anchor=pack(ja,b); jj,bb=parse(anchor); assert bb==b and jj['materials']==j['materials'] and jj['meshes']==j['meshes']
    outdir.mkdir(parents=True,exist_ok=True)
    def save(name,data):
        path=outdir/name
        with path.open('xb') as file:file.write(data)
        return {'file':name,'sha256':sha(data),'bytes':len(data)}
    report={'sourceHash':CLEAN,'triangles':len(f),'vertices':len(p),'anchor':{**ja['extras']['headAnchorProbe'],**save('jade-dragon-01-head-anchor-v1.glb',anchor),'binaryUnchanged':True},'poseTests':[],'limitations':'Head proxy is not a rig. Poses are static analytical deformation probes; no self-intersection or visual fit guarantee. No topology, UV or material edits.'}
    # Two overlapping neck weight ramps. Rear ramp keeps the tail outside the blend.
    front,df=smooth(p[:,1],-.24,-.08); rear,dr=smooth(p[:,1],-.14,-.07); gate,dg=smooth(p[:,2],0,.18)
    w=rear+gate*(front-rear); grad=np.column_stack((np.zeros(len(p)),dr+gate*(df-dr),dg*(front-rear)))
    edges=np.unique(np.sort(np.concatenate((f[:,[0,1]],f[:,[1,2]],f[:,[2,0]])),axis=1),axis=0); start,end=edges.T
    old=np.linalg.norm(p[start]-p[end],axis=1); active=((w[start]>1e-8)&(w[start]<1-1e-8))|((w[end]>1e-8)&(w[end]<1-1e-8)); active|=abs(w[start]-w[end])>1e-8
    valid=old>1e-10; region=valid&active
    for name,axis,deg in [('yaw','y',15),('tilt','z',10)]:
        t=np.deg2rad(deg); c,s=np.cos(t),np.sin(t); R=np.array([[c,0,s],[0,1,0],[-s,0,c]]) if axis=='y' else np.array([[c,-s,0],[s,c,0],[0,0,1]])
        delta=(p-PIVOT)@(R-np.eye(3)).T; q=p+w[:,None]*delta
        J=np.eye(3)[None]+w[:,None,None]*(R-np.eye(3))[None]+delta[:,:,None]*grad[:,None,:]; detJ=np.linalg.det(J)
        nn=np.linalg.solve(J.transpose(0,2,1),n[:,:,None])[:,:,0]; nn/=np.linalg.norm(nn,axis=1)[:,None]; nn[w==0]=n[w==0]
        ratio=np.linalg.norm(q[start]-q[end],axis=1)[region]/old[region]; logerr=np.abs(ratio-1)
        out=json.loads(json.dumps(j)); bin=bytearray(b)
        for i,arr in [(0,q),(2,nn)]:
            ac=out['accessors'][i]; bv=out['bufferViews'][ac['bufferView']]; offset=bv.get('byteOffset',0)+ac.get('byteOffset',0); data=arr.astype('<f4').tobytes(); bin[offset:offset+len(data)]=data
            if i==0:ac.update(min=arr.astype('<f4').min(0).tolist(),max=arr.astype('<f4').max(0).tolist())
        out['extras']['headDeformationProbe']={'sourceHash':CLEAN,'axis':axis,'degrees':deg,'pivot':PIVOT.tolist(),'status':'diagnostic_static_pose_not_rig'}
        result=pack(out,bytes(bin)); outj,outb=parse(result); assert outj['materials']==j['materials'] and np.array_equal(read(outj,outb,1),read(j,b,1)) and np.array_equal(read(outj,outb,3),read(j,b,3))
        for im in j['images']:
            bv=j['bufferViews'][im['bufferView']];o=bv.get('byteOffset',0);assert outb[o:o+bv['byteLength']]==b[o:o+bv['byteLength']]
        report['poseTests'].append({'pose':name,'degrees':deg,**save('jade-dragon-01-head-'+name+'-probe.glb',result),'transitionEdges':int(region.sum()),'transitionVertices':int(((w>0)&(w<1)).sum()),'edgeLengthRatioMin':float(ratio.min()),'edgeLengthRatioMax':float(ratio.max()),'absoluteRelativeLengthChangeP95':float(np.percentile(logerr,95)),'edgesOver20PercentChange':int((logerr>.2).sum()),'minJacobianDeterminant':float(detJ.min()),'nonpositiveJacobianVertices':int((detJ<=0).sum()),'tailVerticesMoved':int(((p[:,2]<-.25)&(np.linalg.norm(q-p,axis=1)>1e-9)&(p[:,1]<-.14)).sum())})
    with (outdir/'jade-dragon-01-head-probe-report.json').open('x') as file:json.dump(report,file,indent=2)
    print(json.dumps(report,indent=2))
if __name__=='__main__':run(Path(sys.argv[1]),Path(sys.argv[2]))
