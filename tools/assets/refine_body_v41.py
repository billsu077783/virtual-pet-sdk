"""V4.1 seam-consistent adjacency smoothing experiment. Frozen V4 input only."""
import json,sys,hashlib
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from verify_body_v4 import load,sample
from prepare_body_v3 import edges,pack,parse
HASH='615f9cada57781e4184c261eb4867677cca313343fb2e3737f11e9d2a8cc15a6'
def sha(b):return hashlib.sha256(b).hexdigest()
def run(src,out):
 raw=src.read_bytes();assert sha(raw)==HASH
 data=load(src);j,b,p,f,nodes,w,parents,local,ibm=data
 root=list(range(5))+[0]*(len(nodes)-5)
 for k in range(5,len(nodes)):root[k]=root[parents[k]]
 families=[np.flatnonzero(np.array(root)==r) for r in range(5)]
 u,idx,inv=np.unique(p,axis=0,return_index=True,return_inverse=True);orig=w[idx];assert np.array_equal(w,orig[inv])
 a,c=edges(inv[f]).T;l=np.linalg.norm(u[a]-u[c],axis=1);ok=l>0;a,c,l=a[ok],c[ok],l[ok]
 v=1/np.maximum(l,.004);adj=coo_matrix((np.r_[v,v],(np.r_[a,c],np.r_[c,a])),shape=(len(u),len(u))).tocsr();deg=np.asarray(adj.sum(1)).ravel();assert (deg>0).all()
 mass=np.stack([orig[:,fam].sum(1) for fam in families],axis=1)
 fixed=(orig.max(1)>.999999)&(orig.argmax(1)>=5)
 s,e=edges(f).T;length=np.linalg.norm(p[s]-p[e],axis=1);ok=length>1e-10;s,e,length=s[ok],e[ok],length[ok]
 transforms=[]
 for clip in j['animations'][16:]:
  mats=[m@ibm for _,m in sample(data,clip,np.array([.5,1.]))];transforms.append((clip['name'],mats))
 def evaluate(dense):
  rows=[]
  for name,mats in transforms:
   counts=[];mx=[];mn=[]
   for m in mats:
    q=sum(dense[:,k,None]*(p@m[k,:3,:3].T+m[k,:3,3]) for k in range(len(nodes)));r=np.linalg.norm(q[s]-q[e],axis=1)/length;counts.append(int((abs(r-1)>.2).sum()));mx.append(float(r.max()));mn.append(float(r.min()))
   rows.append(dict(name=name,count=max(counts),maxRatio=max(mx),minRatio=min(mn)))
  return rows
 def quantize(x):
  keep=np.zeros_like(x,dtype=bool)
  for r,fam in enumerate(families):keep[np.arange(len(u)),fam[x[:,fam].argmax(1)]]=mass[:,r]>0
  for _ in range(4):
   room=keep.sum(1)<4;score=np.where(keep,-1,x);k=score.argmax(1);rr=np.flatnonzero(room&(score.max(1)>0));keep[rr,k[rr]]=True
  y=x*keep
  for r,fam in enumerate(families):
   den=y[:,fam].sum(1);y[:,fam]*=np.divide(mass[:,r],den,out=np.zeros_like(den),where=den>0)[:,None]
  ji=np.argsort(-y,axis=1,kind='stable')[:,:4].astype('<u2');ww=np.take_along_axis(y,ji,axis=1).astype('<f4');ww[:,0]=1-ww[:,1:].sum(1);assert ww.min()>=0
  dense=np.zeros_like(y);np.put_along_axis(dense,ji,ww,axis=1);return ji[inv],ww[inv],dense[inv]
 baseline=evaluate(w);results=[];best=None
 cache={0:orig.copy()};x=orig.copy()
 for step in range(1,41):
  z=.5*x+.5*(adj@x)/deg[:,None]
  for r,fam in enumerate(families):
   den=z[:,fam].sum(1);z[:,fam]*=np.divide(mass[:,r],den,out=np.zeros_like(den),where=den>0)[:,None]
  z[fixed]=orig[fixed];x=z
  if step in [2,5,10,20,40]:cache[step]=x.copy()
 for steps in [0,2,5,10,20,40]:
  for mix in ([0] if steps==0 else [.25,.5,1.]):
   x=cache[20].copy();x[:,families[0]]=(1-mix)*orig[:,families[0]]+mix*cache[steps][:,families[0]]
   ji,ww,d=quantize(x);rows=evaluate(d);count=sum(r['count'] for r in rows)
   penalty=sum(max(0,r['maxRatio']/old['maxRatio']-1)*1000+max(0,1-r['minRatio']/old['minRatio'])*400 for r,old in zip(rows,baseline))
   score=count+penalty;results.append(dict(steps=steps,mix=mix,score=score,count=count,rows=rows));print(steps,mix,round(score),count,[(r['count'],round(r['maxRatio'],2),round(r['minRatio'],2)) for r in rows],flush=True)
   if best is None or score<best[0]:best=(score,steps,mix,ji,ww,d)
 _,steps,mix,ji,ww,d=best
 print('selected',steps,mix,flush=True)
 agg=np.stack([d[:,fam].sum(1) for fam in families],axis=1);assert np.max(abs(agg-mass[inv]))<2e-7;assert np.array_equal(d[fixed[inv]],w[fixed[inv]])
 jj=json.loads(json.dumps(j));binary=bytearray(b)
 def add(arr,ct):
  binary.extend(b'\0'*(-len(binary)%4));v=len(jj['bufferViews']);jj['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=arr.nbytes,target=34962));binary.extend(arr.tobytes());k=len(jj['accessors']);jj['accessors'].append(dict(bufferView=v,componentType=ct,count=len(arr),type='VEC4'));return k
 attr=jj['meshes'][0]['primitives'][0]['attributes'];attr['JOINTS_0']=add(ji,5123);attr['WEIGHTS_0']=add(ww,5126);jj['buffers'][0]['byteLength']=len(binary);jj['asset']['generator']='Virtual Pet M1-02 / V4.1 graph weight refinement';jj['extras']['bodyV41']={'sourceHash':HASH,'steps':steps,'mix':mix,'status':'visual_pending'}
 raw2=pack(jj,bytes(binary));out.mkdir(exist_ok=True,parents=True);dst=out/'jade-dragon-01-body-probe-v4.1.glb'
 with dst.open('xb') as h:h.write(raw2)
 rj,rb=parse(raw2);assert rb[:len(b)]==b and rj['animations']==j['animations'] and rj['materials']==j['materials'];report=dict(sourceHash=HASH,assetHash=sha(raw2),bytes=len(raw2),fixedCoreVertices=int(fixed[inv].sum()),selectedSteps=steps,selectedMix=mix,baseline=baseline,experiments=results,familyWeightError=float(np.max(abs(agg-mass[inv]))))
 with (out/'weight-search.json').open('x') as h:json.dump(report,h,indent=2)
 print('asset',report['assetHash'],flush=True)
if __name__=='__main__':run(*(Path(x) for x in sys.argv[1:]))
