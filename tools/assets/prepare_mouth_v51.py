"""V5.1 experimental lip slit, cavity patch, jaw-open morph. Not a final facial rig."""
import sys,json,hashlib
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix,diags
from scipy.sparse.csgraph import dijkstra,connected_components
from scipy.sparse.linalg import spsolve
from scipy.spatial.transform import Rotation
from verify_body_v4 import load
from prepare_body_v3 import pack,parse,accessor,edges
HASH='6b8371cbe0f9d9b52f3bb64e08a5429b19d192f32237d4ff0b75fc9cee2f6c8c'
def sha(b):return hashlib.sha256(b).hexdigest()
def normals(p,f,n):
 v=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]);a=np.zeros((n,3))
 for k in range(3):np.add.at(a,f[:,k],v)
 d=np.linalg.norm(a,axis=1);return np.divide(a,d[:,None],out=np.zeros_like(a),where=d[:,None]>1e-15)
def run(src,out):
 raw=src.read_bytes();assert sha(raw)==HASH
 j,b,p,f,nodes,w,parents,local,ibm=load(src);n=len(p);f=f.astype(int);u,idx,inv=np.unique(p,axis=0,return_index=True,return_inverse=True);wf=inv[f];x,y,z=u.T
 xp=[-.13,-.10,-.065,-.03,0,.03,.065,.10,.13];yp=[.063,.045,.033,.038,.047,.038,.033,.045,.063];line=lambda x:np.interp(x,xp,yp)
 r=(abs(x)<.145)&(abs(y-line(x))<.024)&(z>.745);a,c=edges(wf).T;keep=r[a]&r[c];a,c=a[keep],c[keep];cost=np.linalg.norm(u[a]-u[c],axis=1)*(1+12*(abs(y[a]-line(x[a]))+abs(y[c]-line(x[c])))/.025);g=coo_matrix((np.r_[cost,cost],(np.r_[a,c],np.r_[c,a])),shape=(len(u),len(u))).tocsr();s=np.argmin(np.linalg.norm(u-[-.125,.063,.77],axis=1));e=np.argmin(np.linalg.norm(u-[.12,.06,.763],axis=1));d,prev=dijkstra(g,indices=s,return_predecessors=True);assert np.isfinite(d[e]);path=[e]
 while path[-1]!=s:path.append(int(prev[path[-1]]))
 path=np.array(path[::-1]);assert len(path)==20 and np.all(np.diff(u[path,0])>0)
 head=next(i for i,k in enumerate(nodes) if j['nodes'][k]['name']=='head_probe');assert np.all(w[idx[path],head]==1)
 # Split each interior path vertex into lower and upper incident face fans. Endpoints stay joined.
 nu=len(u);dup_ids={int(v):nu+i for i,v in enumerate(path[1:-1])};sf=wf.copy();rf=f.copy();duplicate={};lower_faces=[]
 for a0,v,a1 in zip(path[:-2],path[1:-1],path[2:]):
  incident=np.flatnonzero(np.any(wf==v,axis=1));neighbor={};lower=set()
  for fi in incident:
   tri=wf[fi];k=int(np.where(tri==v)[0][0]);prev_v=tri[(k-1)%3];next_v=tri[(k+1)%3]
   if next_v==a0 or prev_v==a1:lower.add(int(fi))
   for m in [prev_v,next_v]:
    if m not in (a0,a1):neighbor.setdefault(int(m),[]).append(int(fi))
  adj={int(i):set() for i in incident}
  for pair in neighbor.values():
   assert len(pair)==2
   i,k=pair;adj[i].add(k);adj[k].add(i)
  assert len(lower)==2;stack=list(lower)
  while stack:
   for q in adj[stack.pop()]:
    if q not in lower:lower.add(q);stack.append(q)
  assert 0<len(lower)<len(incident)
  for fi in lower:
   k=int(np.where(wf[fi]==v)[0][0]);orig=int(f[fi,k]);sf[fi,k]=dup_ids[int(v)];rf[fi,k]=duplicate.setdefault(orig,n+len(duplicate))
  lower_faces.append(len(lower))
 # Solve smooth jaw field on cut exterior; protect eyes, nose, neck and outside cheeks.
 up=np.vstack([u,u[path[1:-1]]]);a,c=edges(sf).T;length=np.linalg.norm(up[a]-up[c],axis=1);assert np.all(length>0);v=1/np.maximum(length,.002);adj=coo_matrix((np.r_[v,v],(np.r_[a,c],np.r_[c,a])),shape=(len(up),len(up))).tocsr();deg=np.asarray(adj.sum(1)).ravel();lap=diags(deg)-adj
 X,Y,Z=up.T;roi=(abs(X)<.25)&(Y>-.085)&(Y<.095)&(Z>.60);fixed=~roi;weight=np.zeros(len(up));fixed[path]=True;bottom=np.array([dup_ids[int(v)] for v in path[1:-1]]);fixed[bottom]=True;weight[bottom]=np.sin(np.pi*(X[bottom]-X[s])/(X[e]-X[s]))**.65
 # Lower muzzle core moves with jaw, transition toward the cheeks/neck.
 core=roi&(abs(X)<.12)&(Y<.020)&(Y>-.055)&(Z>.68);fixed[core]=True;weight[core]=.75;free=~fixed;weight[free]=spsolve(lap[free][:,free],-lap[free][:,fixed]@weight[fixed]);assert weight.min()>-1e-8 and weight.max()<=1+1e-8
 # +X rotation around a provisional jaw hinge, 10 degrees. Original model units.
 pivot=np.array([0,.025,.49]);R=Rotation.from_rotvec([np.deg2rad(10),0,0]).as_matrix();delta=weight[:,None]*((up-pivot)@(R-np.eye(3)).T)
 order=np.array(sorted(duplicate,key=duplicate.get),int);orig=np.r_[np.arange(n),order];semantic=np.r_[inv,[dup_ids[int(inv[v])] for v in order]];P=p[orig];D=delta[semantic];assert np.array_equal(sf,semantic[rf]);assert np.max(abs(D[(P[:,1]>=.095)|(P[:,2]<=.60)]))==0
 # Cavity boundary: upper/lower lip share endpoints only, the two fans meet at inner wall.
 top=path.tolist();lower=[s,*bottom.tolist(),e];cup=len(up);clow=cup+1;up2=np.vstack([up,[0,.057,.697],[0,-.019,.697]]);cavdelta=np.vstack([delta,[0,0,0],[0,-.018,-.004]])
 cf=[]
 for i in range(len(path)-1):cf.extend([[top[i+1],top[i],cup],[lower[i],lower[i+1],clow]])
 cf.extend([[s,clow,cup],[e,cup,clow]]);cf=np.array(cf,int)
 full=np.vstack([sf,cf]);ee=np.sort(np.concatenate([full[:,[0,1]],full[:,[1,2]],full[:,[2,0]]]),axis=1);ue,count=np.unique(ee,axis=0,return_counts=True);assert np.all(count==2),'topological hole';assert len(np.unique(np.sort(full,axis=1),axis=0))==len(full)
 directed=np.concatenate([full[:,[0,1]],full[:,[1,2]],full[:,[2,0]]]);_,iv=np.unique(np.sort(directed,axis=1),axis=0,return_inverse=True);assert np.all(np.bincount(iv,weights=np.where(directed[:,0]<directed[:,1],1,-1))==0),'winding inconsistent'
 # Separate material primitive with same skin and morph weight. Use flat normals for inner walls.
 cavids=cf.reshape(-1);CP=up2[cavids];CD=cavdelta[cavids];CF=np.arange(len(CP)).reshape(-1,3);CN=normals(CP,CF,len(CP));CN2=normals(CP+CD,CF,len(CP));assert np.all(np.linalg.norm(CN,axis=1)>.99)
 # Preserve original render normals at rest, add delta of geometric normals at maximum opening.
 oldattrs=j['meshes'][0]['primitives'][0]['attributes'];N=accessor(j,b,oldattrs['NORMAL'],'<f4',3)[orig];n0=normals(up,sf,len(up));n1=normals(up+delta,sf,len(up));ND=n1[semantic]-n0[semantic]
 jj=json.loads(json.dumps(j));bin=bytearray(b)
 def add(arr,typ,ct,target=None,bounds=False):
  bin.extend(b'\0'*(-len(bin)%4));off=len(bin);bin.extend(arr.tobytes());bv={'buffer':0,'byteOffset':off,'byteLength':arr.nbytes}
  if target:bv['target']=target
  i=len(jj['bufferViews']);jj['bufferViews'].append(bv);a={'bufferView':i,'componentType':ct,'count':len(arr),'type':typ}
  if bounds:a.update(min=np.min(arr,axis=0).reshape(-1).tolist(),max=np.max(arr,axis=0).reshape(-1).tolist())
  k=len(jj['accessors']);jj['accessors'].append(a);return k
 def pos(a):return add(a.astype('<f4'),'VEC3',5126,34962,True)
 def normal(a):return add(a.astype('<f4'),'VEC3',5126,34962)
 def index(a):return add(a.reshape(-1).astype('<u4'),'SCALAR',5125,34963)
 prim=jj['meshes'][0]['primitives'][0];attrs={}
 for name,k in oldattrs.items():
  ac=j['accessors'][k];cols={'VEC2':2,'VEC3':3,'VEC4':4}[ac['type']];ct=ac['componentType'];v=accessor(j,b,k,{5126:'<f4',5123:'<u2'}[ct],cols)[orig];attrs[name]=add(v,ac['type'],ct,34962,name=='POSITION')
 prim.update(attributes=attrs,indices=index(rf),targets=[{'POSITION':pos(D),'NORMAL':normal(ND)}]);cw=np.zeros((len(CP),4),'<f4');cw[:,0]=1;cj=np.zeros((len(CP),4),'<u2');cj[:,0]=head
 m=len(jj['materials']);jj['materials'].append({'name':'mouth_cavity_probe','pbrMetallicRoughness':{'baseColorFactor':[.18,.024,.035,1],'metallicFactor':0,'roughnessFactor':.88},'doubleSided':False})
 jj['meshes'][0]['primitives'].append({'attributes':{'POSITION':pos(CP),'NORMAL':normal(CN),'JOINTS_0':add(cj,'VEC4',5123,34962),'WEIGHTS_0':add(cw,'VEC4',5126,34962)},'indices':index(CF),'material':m,'targets':[{'POSITION':pos(CD),'NORMAL':normal(CN2-CN)}]});jj['meshes'][0]['weights']=[0];jj['meshes'][0].setdefault('extras',{})['targetNames']=['jawOpen_probe'];times=add(np.array([0,.4,.8,1.2,1.6,2],'<f4'),'SCALAR',5126,bounds=True)
 for name,values in [('Jaw open small (probe)',[0,.35,.35,.35,.1,0]),('Jaw open full (probe)',[0,.7,1,1,.4,0]),('Call mouth pulse (probe)',[0,1,.1,.8,.15,0])]:
  v=add(np.array(values,'<f4'),'SCALAR',5126);jj['animations'].append({'name':name,'samplers':[{'input':times,'output':v,'interpolation':'LINEAR'}],'channels':[{'sampler':0,'target':{'node':0,'path':'weights'}}]})
 jj['buffers'][0]['byteLength']=len(bin);jj['asset']['generator']='Virtual Pet M1-02 / V5.1 mouth slit morph diagnostic';jj['extras']['mouthProbe']={'sourceHash':HASH,'status':'diagnostic_visual_pending','jawHinge':pivot.tolist(),'angle':10,'limitations':'No teeth/tongue or final jaw bone; cavity overlap/self-intersection not exhaustively tested.'}
 result=pack(jj,bytes(bin));rj,rb=parse(result);assert rb[:len(b)]==b and rj['animations'][:len(j['animations'])]==j['animations']
 # Evaluate only exterior original edge strain, separate cavity area; no falsely compare new interior triangles against original.
 sa,se=edges(rf).T;L=np.linalg.norm(P[sa]-P[se],axis=1);ok=L>1e-10;sa,se,L=sa[ok],se[ok],L[ok];metrics=[]
 for t in np.linspace(0,1,21):
  Q=P+t*D;rr=np.linalg.norm(Q[sa]-Q[se],axis=1)/L;ar=np.linalg.norm(np.cross(Q[rf[:,1]]-Q[rf[:,0]],Q[rf[:,2]]-Q[rf[:,0]]),axis=1);cq=CP+t*CD;ca=np.linalg.norm(np.cross(cq[CF[:,1]]-cq[CF[:,0]],cq[CF[:,2]]-cq[CF[:,0]]),axis=1);metrics.append({'weight':float(t),'edgesOver20':int((abs(rr-1)>.2).sum()),'maxRatio':float(rr.max()),'minRatio':float(rr.min()),'zeroExterior':int((ar==0).sum()),'zeroCavity':int((ca==0).sum())})
 gaps=np.linalg.norm(delta[bottom]-delta[path[1:-1]],axis=1);report={'sourceHash':HASH,'assetHash':sha(result),'bytes':len(result),'pathVertices':len(path),'pathEdges':len(path)-1,'pathMaxVerticalError':float(abs(y[path]-line(x[path])).max()),'seamCoordinates':u[path].tolist(),'splitRenderVertices':len(order),'exteriorTriangles':len(f),'cavityTriangles':len(cf),'totalTriangles':len(f)+len(cf),'semanticBoundaryEdges':int((count==1).sum()),'semanticNonmanifoldEdges':int((count>2).sum()),'maxGap':float(gaps.max()),'movedExteriorVertices':int((np.linalg.norm(D,axis=1)>1e-10).sum()),'protectedEyeUpperRegionDelta':float(np.linalg.norm(D[P[:,1]>=.095],axis=1).max()),'oldAnimationChannelsUnchanged':len(j['animations']),'restExteriorPositionUVNormalWeightsExact':True,'metrics':metrics,'limitations':['Slit follows sampled texture line, not sculpted lip topology. Coincident lip positions at rest intentional; semantic edge check not geometric self-intersection proof.','Morph-only jaw motion, no final jaw bone/teeth/tongue. No eye motion. No PBR or runtime IK validation.','New cavity material; original textures unchanged.']}
 out.mkdir(parents=True,exist_ok=True);dst=out/'jade-dragon-01-mouth-probe-v5.1.glb'
 with dst.open('xb') as h:h.write(result)
 (out/'mouth-probe-report.json').write_text(json.dumps(report,indent=2));print(json.dumps({k:v for k,v in report.items() if k not in ['seamCoordinates','metrics']},indent=2));print(metrics[-1])
 np.savez(out/'render-data.npz',P=P,D=D,F=rf,orig=orig,CP=CP,CD=CD,CF=CF)
if __name__=='__main__':run(Path(sys.argv[1]),Path(sys.argv[2]))
