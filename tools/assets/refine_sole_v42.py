"""V4.2 diagnostic: preserve pelvis family mass, strengthen ankle binding at low sole.
Usage: python refine_sole_v42.py <frozen-v41.glb> <new-v42.glb> [blend_start_y] [rigid_y]
"""
import hashlib,json,sys
from pathlib import Path
import numpy as np
from verify_body_v4 import load
from prepare_body_v3 import pack,parse
SOURCE='c7766915c3bc41d0719ff7f58dec375965d6e7b780e3565ce002ac9a949f4081'
def sha(raw):return hashlib.sha256(raw).hexdigest()
def smooth(v,a,b):
 t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def run(src,dst,start=-.875,rigid=-.925):
 raw=src.read_bytes();assert sha(raw)==SOURCE
 j,b,p,f,nodes,w,parents,local,ibm=load(src);names=[j['nodes'][i]['name'] for i in nodes]
 x,y,z=p.T;g=smooth(-y,-start,-rigid)*smooth(z,.10,.18)*smooth(abs(x),.06,.11)
 active=(g>0);assert np.all(w[active,1:7]==0), 'Unexpected non-pelvis weights'
 a=w.copy()
 for side,sign in [('posX',1),('negX',-1)]:
  ix=(sign*x>0)&active;k=names.index(side+'_ankle');a[ix]*=1-g[ix,None];a[ix,k]+=g[ix]*w[ix].sum(1)
 # Prune only modified vertices; restore unit mass within the pelvis family.
 attr=j['meshes'][0]['primitives'][0]['attributes'];from prepare_body_v3 import accessor
 joints=accessor(j,b,attr['JOINTS_0'],'<u2',4).copy();weights=accessor(j,b,attr['WEIGHTS_0'],'<f4',4).copy()
 ji=np.argsort(-a[active],axis=1,kind='stable')[:,:4];ww=np.take_along_axis(a[active],ji,axis=1);ww=(ww/ww.sum(1,keepdims=True)).astype('<f4');ww[:,0]=1-ww[:,1:].sum(1)
 joints[active]=ji;weights[active]=ww;assert weights.min()>=0
 dense=np.zeros_like(w);np.put_along_axis(dense,joints,weights,axis=1);_,idx,inv=np.unique(p,axis=0,return_index=True,return_inverse=True);assert np.array_equal(dense,dense[idx][inv])
 roots=list(range(5))+[0]*(len(nodes)-5)
 for k in range(5,len(nodes)):roots[k]=roots[parents[k]]
 err=max(float(abs(dense[:,np.array(roots)==r].sum(1)-w[:,np.array(roots)==r].sum(1)).max()) for r in range(5));assert err<2e-7
 out=json.loads(json.dumps(j));bin=bytearray(b)
 def add(arr,ct):
  bin.extend(b'\0'*(-len(bin)%4));i=len(out['bufferViews']);out['bufferViews'].append(dict(buffer=0,byteOffset=len(bin),byteLength=arr.nbytes,target=34962));bin.extend(arr.tobytes());k=len(out['accessors']);out['accessors'].append(dict(bufferView=i,componentType=ct,count=len(arr),type='VEC4'));return k
 a=out['meshes'][0]['primitives'][0]['attributes'];a['JOINTS_0']=add(joints,5123);a['WEIGHTS_0']=add(weights,5126);out['buffers'][0]['byteLength']=len(bin);out['asset']['generator']='Virtual Pet M1-02 / V4.2 low sole binding probe';out['extras']['soleV42']={'sourceHash':SOURCE,'blendStartY':start,'rigidY':rigid,'status':'diagnostic_visual_pending'}
 result=pack(out,bytes(bin));rj,rb=parse(result);assert rb[:len(b)]==b and rj['animations']==j['animations'] and rj['materials']==j['materials']
 with dst.open('xb') as f:f.write(result)
 print(json.dumps({'sha256':sha(result),'bytes':len(result),'changedVertices':int(np.any(dense!=w,axis=1).sum()),'affectedRegionVertices':int(active.sum()),'rigidSoleCounts':[int(((dense[:,names.index(s+'_ankle')]>.999999)&(y<-.88)).sum()) for s in ['posX','negX']],'parentFamilyMaxError':err,'blendStartY':start,'rigidY':rigid}))
if __name__=='__main__':run(Path(sys.argv[1]),Path(sys.argv[2]),*[float(x) for x in sys.argv[3:]])
