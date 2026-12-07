"""V4 limb/tail skin and baked planted-foot IK probe; not production rig.
Usage: python prepare_body_v4.py <frozen-v3.glb> <private-output-dir>
Requires NumPy/SciPy and prepare_body_v3.py/prepare_head_probe.py beside this file.
"""
import sys,json,hashlib
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
from prepare_body_v3 import parse,pack,read,accessor,edges,PIVOTS
HASH='c11ee6f483b267aa356d87212844b93b3fb78dc93a8afc471557c2a87cc96a88'
def sha(b):return hashlib.sha256(b).hexdigest()
def gate(x,a,b):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);d=np.clip(a@b,-1,1);s=np.linalg.norm(v)
    if s<1e-10:
        if d>0:return np.eye(3)
        v=np.cross(a,np.eye(3)[np.argmin(abs(a))]);return Rotation.from_rotvec(np.pi*v/np.linalg.norm(v)).as_matrix()
    return Rotation.from_rotvec(v/s*np.arctan2(s,d)).as_matrix()
def main(src,out):
    raw=src.read_bytes();assert sha(raw)==HASH
    j,b=parse(raw);p=read(j,b,0).astype(float);f=read(j,b,3).reshape(-1,3);attrs=j['meshes'][0]['primitives'][0]['attributes'];N=len(p)
    old=np.zeros((N,5));np.put_along_axis(old,accessor(j,b,attrs['JOINTS_0'],'<u2',4),accessor(j,b,attrs['WEIGHTS_0'],'<f4',4),axis=1)
    names=[j['nodes'][i]['name'] for i in j['skins'][0]['joints']];piv=list(PIVOTS.copy());parents=[-1,0,1,2,3];W=[old[:,i].copy() for i in range(5)];x,y,z=p.T
    def chain(parent,names2,points,mask,t,knots):
        idx=[];mass=W[parent]*mask;W[parent]-=mass
        for k,(name,pos) in enumerate(zip(names2,points)):
            idx.append(len(names));names.append(name);piv.append(np.array(pos));parents.append(parent if k==0 else idx[-2]);W.append(mass*np.interp(t,knots,np.eye(len(points))[k]))
        return idx
    arms=[];legs=[]
    for sign,label in [(1,'posX'),(-1,'negX')]:
        sx=x*sign
        mask=gate(sx,.16,.29)*gate(z,.30,.50)*gate(y,-.55,-.51)*(1-gate(y,-.29,-.18))
        arms.append(chain(2,[label+'_shoulder',label+'_elbow'],[[sign*.20,-.31,.40],[sign*.30,-.43,.51]],mask,gate(z,.43,.59),[0,1]))
        mask=gate(sx,.09,.18)*gate(-y,.55,.72)*gate(z,.02,.17)
        legs.append(chain(0,[label+'_hip',label+'_knee',label+'_ankle'],[[sign*.24,-.59,.28],[sign*.26,-.74,.39],[sign*.26,-.88,.32]],mask,gate(-y,.58,.86),[0,.5,1]))
    mask=gate(-z,-.02,.27)*(1-gate(y,-.14,-.07));tail=chain(0,['tail_base','tail_mid','tail_bend','tail_tip'],[[0,-.70,.04],[0,-.73,-.26],[-.015,-.61,-.49],[-.025,-.37,-.62]],mask,gate(-z,-.02,.69),[0,.34,.68,1])
    piv=np.array(piv);W=np.stack(W,axis=1);assert W.min()>-1e-8 and np.allclose(W.sum(1),1,atol=2e-7)
    assert (W>1e-9).sum(1).max()<=4
    ids=np.argsort(-W,axis=1,kind='stable')[:,:4].astype('<u2');ws=np.take_along_axis(W,ids,axis=1).astype('<f4');ws[:,0]=1-ws[:,1:].sum(1);dense=np.zeros_like(W);np.put_along_axis(dense,ids,ws,axis=1);assert ws.min()>=0
    rootmap=list(range(5))+[0]*(len(names)-5)
    for k in range(5,len(names)):rootmap[k]=rootmap[parents[k]]
    agg=np.zeros_like(old)
    for k,r in enumerate(rootmap):agg[:,r]+=dense[:,k]
    assert np.max(abs(agg-old))<2e-7
    _,inv=np.unique(p,axis=0,return_inverse=True);assert np.array_equal(dense,dense[np.unique(inv,return_index=True)[1][inv]])
    M=len(names);nodeids=j['skins'][0]['joints'][:];outj=json.loads(json.dumps(j));binary=bytearray(b)
    def add(a,typ,ct,target=None,bounds=False):
        binary.extend(b'\0'*(-len(binary)%4));off=len(binary);data=a.tobytes();binary.extend(data);v={'buffer':0,'byteOffset':off,'byteLength':len(data)}
        if target:v['target']=target
        vi=len(outj['bufferViews']);outj['bufferViews'].append(v);ac={'bufferView':vi,'componentType':ct,'count':len(a),'type':typ}
        if bounds:ac.update(min=[float(a.min())],max=[float(a.max())])
        ai=len(outj['accessors']);outj['accessors'].append(ac);return ai
    for k in range(5,M):
        ni=len(outj['nodes']);nodeids.append(ni);outj['nodes'].append({'name':names[k],'translation':(piv[k]-piv[parents[k]]).tolist()});outj['nodes'][nodeids[parents[k]]].setdefault('children',[]).append(ni)
    oa=outj['meshes'][0]['primitives'][0]['attributes'];oa['JOINTS_0']=add(ids,'VEC4',5123,34962);oa['WEIGHTS_0']=add(ws,'VEC4',5126,34962)
    ibm=np.repeat(np.eye(4)[None],M,axis=0).astype('<f4');ibm[:,:3,3]=-piv;outj['skins'][0].update(joints=nodeids,inverseBindMatrices=add(ibm.transpose(0,2,1).copy(),'MAT4',5126),name='full_body_diagnostic_v4')
    def fk(rot,offset):
        R=[];T=[];cent=[]
        for k in range(M):
            par=parents[k];c=piv[k]+offset if par<0 else R[par]@piv[k]+T[par];r=rot[k] if par<0 else R[par]@rot[k];R.append(r);T.append(c-r@piv[k]);cent.append(c)
        return np.array(R),np.array(T),np.array(cent)
    def deform(rot,offset,w=dense):
        R,T,_=fk(rot,offset);return sum(w[:,k,None]*(p@R[k].T+T[k]) for k in range(w.shape[1]))
    def ik(rot,offset,leg,target):
        h,k,a=leg;R,T,C=fk(rot,offset);hip=C[h];u=piv[k]-piv[h];v=piv[a]-piv[k];L=np.linalg.norm(u);K=np.linalg.norm(v);d=target-hip;D=np.linalg.norm(d);assert abs(L-K)<D<L+K
        axis=d/D;pole=np.array([0.,0.,1.]);pole-=axis*(pole@axis);pole/=np.linalg.norm(pole);a1=(L*L-K*K+D*D)/(2*D);knee=hip+axis*a1+pole*np.sqrt(max(0,L*L-a1*a1));rh=align(u,knee-hip);rk=align(v,target-knee);rot[h]=R[parents[h]].T@rh;rot[k]=rh.T@rk;rot[a]=rk.T
    s,e=edges(f).T;length=np.linalg.norm(p[s]-p[e],axis=1);ok=length>1e-10;s,e,length=s[ok],e[ok],length[ok]
    def metric(q):
        ratio=np.linalg.norm(q[s]-q[e],axis=1)/length;ar=np.linalg.norm(np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]),axis=1)
        return {'edgesOver20':int((abs(ratio-1)>.2).sum()),'maxRatio':float(ratio.max()),'minRatio':float(ratio.min()),'zeroArea':int((ar==0).sum())}
    # Re-evaluate all original clips at their three original keys and 6 in-between samples.
    regression=[]
    for clip in j['animations']:
        err=0
        for t in np.linspace(0,1,9):
            rr=np.repeat(np.eye(3)[None],M,axis=0)
            for ch in clip['channels']:
                a=clip['samplers'][ch['sampler']]['output'];q=accessor(j,b,a,'<f4',4)[1];r=Rotation.from_quat(q).as_rotvec();rr[nodeids.index(ch['target']['node'])]=Rotation.from_rotvec(r*t).as_matrix()
            q4=deform(rr,np.zeros(3));q3=deform(rr,np.zeros(3),old);err=max(err,float(np.max(np.linalg.norm(q4-q3,axis=1))))
        regression.append({'clip':clip['name'],'maxVertexDelta':err});assert err<2e-7
    report={'sourceHash':HASH,'joints':names,'jointPivots':piv.tolist(),'weightedVertices':(dense>0).sum(0).tolist(),'maxInfluences':int((ws>0).sum(1).max()),'parentWeightMaxError':float(np.max(abs(agg-old))),'v3Regression':regression,'newClips':[]}
    def clip(name,fn,iklegs=False):
        frames=np.linspace(0,2,17);rots=[];offsets=[];stats=[];ikerr=0;soleerr=0;footcounts=[]
        for t in frames:
            a=np.sin(np.pi*t/2)**2;rot=np.repeat(np.eye(3)[None],M,axis=0);offset=np.zeros(3);fn(rot,offset,a)
            if iklegs and a>1e-10:
                for leg in legs:ik(rot,offset,leg,piv[leg[-1]])
            if iklegs:
                R,T,C=fk(rot,offset);q=deform(rot,offset)
                for leg in legs:
                    ank=leg[-1];mask=(dense[:,ank]>.999999)&(y<-.88);footcounts.append(int(mask.sum()));ikerr=max(ikerr,float(np.linalg.norm(C[ank]-piv[ank])));soleerr=max(soleerr,float(np.linalg.norm((q-p)[mask],axis=1).max()))
            q=deform(rot,offset);stats.append(metric(q));rots.append(Rotation.from_matrix(rot).as_quat());offsets.append(piv[0]+offset)
        rots=np.array(rots);times=add(frames.astype('<f4'),'SCALAR',5126,bounds=True);sam=[];ch=[]
        for k in range(M):
            if np.max(abs(rots[:,k,:3]))<1e-10:continue
            for t in range(1,len(frames)):
                if rots[t,k]@rots[t-1,k]<0:rots[t,k]*=-1
            sam.append({'input':times,'output':add(rots[:,k].astype('<f4'),'VEC4',5126),'interpolation':'LINEAR'});ch.append({'sampler':len(sam)-1,'target':{'node':nodeids[k],'path':'rotation'}})
        if np.max(abs(np.array(offsets)-piv[0]))>0:
            sam.append({'input':times,'output':add(np.array(offsets,dtype='<f4'),'VEC3',5126),'interpolation':'LINEAR'});ch.append({'sampler':len(sam)-1,'target':{'node':nodeids[0],'path':'translation'}})
        outj['animations'].append({'name':name,'samplers':sam,'channels':ch});r={'name':name,'maxEdgesOver20':max(m['edgesOver20'] for m in stats),'maxRatio':max(m['maxRatio'] for m in stats),'minRatio':min(m['minRatio'] for m in stats),'zeroAreaMax':max(m['zeroArea'] for m in stats)};assert r['zeroAreaMax']==0
        if iklegs:r.update(ankleTargetMaxError=ikerr,fullyWeightedSoleMaxDrift=soleerr,soleVertexCounts=footcounts[:2]);assert ikerr<1e-7
        report['newClips'].append(r)
    def turn(rot,k,axis,deg):rot[k]=Rotation.from_rotvec(np.eye(3)[axis]*np.deg2rad(deg)).as_matrix()
    for arm in arms:
        sign=1 if arm==arms[0] else -1
        def wave(r,o,a):turn(r,arm[0],2,sign*20*a);turn(r,arm[1],0,-15*a)
        clip(names[arm[0]]+' wave',wave)
    for leg in legs:
        def lift(r,o,a):turn(r,leg[0],0,-12*a);turn(r,leg[1],0,20*a);turn(r,leg[2],0,-8*a)
        clip(names[leg[0]]+' lift',lift)
    for sign in [-1,1]:
        def wag(r,o,a):
            for k,d in zip(tail,[8,12,16,20]):turn(r,k,1,sign*d*a)
        clip('Tail wag '+str(sign),wag)
    def curl(r,o,a):
        for k,d in zip(tail,[5,10,15,20]):turn(r,k,0,d*a)
    clip('Tail curl',curl)
    def crouch(r,o,a):o[1]=-.035*a
    clip('Planted crouch IK (baked)',crouch,True)
    def combo(r,o,a):
        o[1]=-.025*a
        for k,d in zip(range(1,5),[3,6,9,42]):turn(r,k,1,d*a)
        for k,d in zip(tail,[5,8,12,15]):turn(r,k,1,-d*a)
        turn(r,arms[0][0],2,15*a)
    clip('Compound head tail arm + planted IK (baked)',combo,True)
    binary.extend(b'\0'*(-len(binary)%4));outj['buffers'][0]['byteLength']=len(binary);outj['asset']['generator']='Virtual Pet M1-02 / V4 limb-tail diagnostic';outj['extras']['bodyV4']={'sourceHash':HASH,'status':'diagnostic_not_production_rig'};result=pack(outj,bytes(binary));rj,rb=parse(result)
    assert rb[:len(b)]==b and rj['animations'][:16]==j['animations'] and rj['materials']==j['materials'];assert np.array_equal(accessor(rj,rb,oa['WEIGHTS_0'],'<f4',4),ws);assert np.array_equal(accessor(rj,rb,oa['JOINTS_0'],'<u2',4),ids)
    report['asset']={'name':'jade-dragon-01-body-probe-v4.glb','sha256':sha(result),'bytes':len(result),'joints':M,'clips':len(rj['animations']),'triangles':len(f),'vertices':N,'originalBinaryPrefixUnchanged':True};report['limitations']=['Coordinate region masks are provisional, not anatomically segmented or retopologized.','IK is baked two-link ankle target solution for crouch and compound test only, not runtime IK, stepping or arbitrary-pose contact. Fully weighted sole subset only; interpolation between sampled keys and self-intersections not validated.','No independent eye, ear or mane, corrective morph, Blender source, or rendered visual acceptance.']
    out.mkdir(parents=True,exist_ok=True)
    with (out/report['asset']['name']).open('xb') as h:h.write(result)
    with (out/'body-probe-v4-report.json').open('x') as h:json.dump(report,h,indent=2)
    print(json.dumps(report,indent=2))
if __name__=='__main__':main(Path(sys.argv[1]),Path(sys.argv[2]))
