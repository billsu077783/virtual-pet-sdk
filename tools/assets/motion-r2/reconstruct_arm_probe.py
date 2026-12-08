"""Topology candidate only: rebuild closed arm/palm volumes and restore the torso patches.
Preserves source animation, face/leg geometry. New material uses transferred source vertex colors.
"""
from glb import *
from model import Model
from scipy.sparse import coo_matrix,diags
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator
import sys,copy
SRC='0aee0162f4d5e11ddd3b5b50182abc44f86c1a2327f32e9569a4ab8f4206c133'
sm=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
def unit(x):return x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1e-12)
def normals(p,f):
 n=np.zeros_like(p,float);a=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
 for k in range(3):np.add.at(n,f[:,k],a)
 return unit(n)
def fix_winding(p,f,center):
 # Closed component orientation (signed volume).
 q=p-center;vol=np.einsum('ij,ij->i',q[f[:,0]],np.cross(q[f[:,1]],q[f[:,2]])).sum()
 return f if vol>0 else f[:,::-1]
def ringmesh(rings,begin,end):
 # Rings have no UV seams, cap using single vertices at each end.
 p=np.concatenate([np.asarray(begin)[None],np.concatenate(rings),np.asarray(end)[None]],axis=0);n=len(rings[0]);m=len(rings);f=[]
 for i in range(n):f.append([0,1+(i+1)%n,1+i])
 for k in range(m-1):
  a=1+k*n;b=a+n
  for i in range(n):j=(i+1)%n;f.extend([[a+i,a+j,b+j],[a+i,b+j,b+i]])
 for i in range(n):f.append([len(p)-1,1+(m-1)*n+i,1+(m-1)*n+(i+1)%n])
 f=np.array(f,np.int64);return p,fix_winding(p,f,p.mean(0))
def ellipsoid(center,axes,radii,n=48,m=24):
 angle=np.arange(n)*2*np.pi/n;R=[]
 for t in np.arange(1,m)*np.pi/m:R.append(center+np.cos(t)*radii[0]*axes[0]+np.sin(t)*(np.cos(angle)[:,None]*radii[1]*axes[1]+np.sin(angle)[:,None]*radii[2]*axes[2]))
 return ringmesh(R,center+radii[0]*axes[0],center-radii[0]*axes[0])
def ray_r(origin,direction,tris):
 a=tris[:,0];e1=tris[:,1]-a;e2=tris[:,2]-a;h=np.cross(direction,e2);det=np.einsum('ij,ij->i',e1,h);valid=abs(det)>1e-12;inv=np.divide(1,det,out=np.zeros_like(det),where=valid);s=origin-a;u=np.einsum('ij,ij->i',s,h)*inv;q=np.cross(s,e1);v=q@direction*inv;t=np.einsum('ij,ij->i',e2,q)*inv;mask=valid&(u>=-1e-7)&(v>=-1e-7)&(u+v<=1+1e-7)&(t>0)
 return float(t[mask].min()) if mask.any() else np.nan
def main(src,out):
 raw=src.read_bytes();assert sha(raw)==SRC;m=Model(src);j,b=m.j,m.b;k=copy.deepcopy(j);buf=bytearray(b);pr=j['meshes'][0]['primitives'][0];a=pr['attributes'];_,p,f,_,ji,w,c=m.parts[0];N=len(p);D=np.zeros((N,31));np.add.at(D,(np.arange(N)[:,None],ji),w);u,first,iv=np.unique(p,axis=0,return_index=True,return_inverse=True);ff=iv[f];e=np.sort(np.concatenate([ff[:,[0,1]],ff[:,[1,2]],ff[:,[2,0]]]),1);eid=np.unique(e,axis=0,return_inverse=True)[1];ef=np.tile(np.arange(len(f)),3);order=np.argsort(eid,kind='stable');eid,ef=eid[order],ef[order];same=eid[1:]==eid[:-1];adj=np.c_[ef[:-1][same],ef[1:][same]];parts=[];mask=np.zeros(len(f),bool);bodyD=D.copy();reports=[]
 for side,ids in [(1,[5,6,27,29]),(-1,[10,11,28,30])]:
  F=D[:,ids].sum(1);sel=(F[f].mean(1)>.20)&(side*p[f].mean(1)[:,0]>.10)&(p[f].mean(1)[:,1]>-.56)&(p[f].mean(1)[:,1]<-.22);loc=np.flatnonzero(sel);pairs=adj[np.all(sel[adj],axis=1)];g=coo_matrix((np.ones(len(pairs)),(pairs[:,0],pairs[:,1])),shape=(len(f),len(f))).tocsr();_,lab=connected_components(g,directed=False);sel&=lab==np.bincount(lab[loc]).argmax();assert not np.any(mask&sel);mask|=sel;af=f[sel];keys,inv=np.unique(iv[af],return_inverse=True);tri=inv.reshape(-1,3);P=u[keys];edges=np.sort(np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]),1);ee,counts=np.unique(edges,axis=0,return_counts=True);be=ee[counts==1];bd=np.unique(be);assert np.all(np.bincount(be.ravel(),minlength=len(keys))[bd]==2);inter=np.setdiff1d(np.arange(len(keys)),bd);le=np.linalg.norm(P[ee[:,1]]-P[ee[:,0]],axis=1);v=1/np.maximum(le,.003);G=coo_matrix((np.r_[v,v],(np.r_[ee[:,0],ee[:,1]],np.r_[ee[:,1],ee[:,0]])),shape=(len(P),len(P))).tocsr();L=diags(np.asarray(G.sum(1)).ravel())-G;cap=P.copy();cap[inter]=spsolve(L[inter][:,inter],-L[inter][:,bd]@P[bd]);parts.append((side,ids,sel,af,keys,tri,bd,inter,L,cap))
 # Existing body surface and skin remain intact except residual arm-family weight near the cut.
 bodyf=f[~mask];used=np.unique(bodyf);on=np.zeros(N,bool);on[used]=True
 for side,ids,*_ in parts:
  F=bodyD[:,ids].sum(1);ix=np.flatnonzero(on&(F>1e-8)&(p[:,1]>-.575)&(p[:,1]<-.205)&(side*p[:,0]>.10)&(p[:,2]>.30));bodyD[np.ix_(ix,ids)]=0;s=bodyD[ix].sum(1);bodyD[ix]/=np.maximum(s,1e-12)[:,None];bodyD[ix[s<1e-8],2]=1
 # Exact seam ownership: pick an actually retained body vertex, never an unused UV duplicate.
 rep=np.full(len(u),N,dtype=np.int64);np.minimum.at(rep,iv[used],used)
 for side,ids,sel,af,keys,tri,bd,inter,L,cap in parts:
  for key in keys[bd]:
   ix=used[iv[used]==key];assert len(ix)>0;v=bodyD[rep[key]].copy();v[ids]=0
   if v.sum()<1e-8:v[2]=1
   v/=v.sum();bodyD[ix]=v
 changed=np.any(bodyD!=D,axis=1);assert not np.any(changed&(p[:,1]<-.575));newJ=ji.copy();newW=w.copy();order=np.argsort(-bodyD[changed],axis=1,kind='stable')[:,:4];newJ[changed]=order;newW[changed]=np.take_along_axis(bodyD[changed],order,1);kp=k['meshes'][0]['primitives'][0];kp['indices']=add(k,buf,bodyf.ravel(),'SCALAR',5125,34963);kp['attributes']['JOINTS_0']=add(k,buf,newJ,'VEC4',5123,34962);kp['attributes']['WEIGHTS_0']=add(k,buf,newW,'VEC4',5126,34962)
 # New closed shapes use the original skin contract, original base color sampled in 3D.
 mat=len(k['materials']);k['materials'].append({'name':'Arm R4 transferred jade and ivory vertex colors (diagnostic)','pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.72},'doubleSided':True});newparts=[]
 def append(name,P,F,C,W):
  assert np.all(np.isfinite(P)) and np.max(abs(W.sum(1)-1))<1e-6 and np.all(W>=-1e-9);areas=np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1);assert areas.min()>1e-10,(name,areas.min());J=np.argsort(-W,axis=1,kind='stable')[:,:4];WW=np.take_along_axis(W,J,1);assert np.max(abs(WW.sum(1)-1))<1e-6
  attrs={'POSITION':add(k,buf,P,'VEC3',5126,34962,True),'NORMAL':add(k,buf,normals(P,F),'VEC3',5126,34962),'COLOR_0':add(k,buf,np.clip(C/255,0,1)**2.2,'VEC3',5126,34962),'JOINTS_0':add(k,buf,J,'VEC4',5123,34962),'WEIGHTS_0':add(k,buf,WW,'VEC4',5126,34962)};pr={'attributes':attrs,'indices':add(k,buf,F.ravel(),'SCALAR',5125,34963),'material':mat,'mode':4};idx=len(k['meshes']);k['meshes'].append({'name':name,'primitives':[pr]});ni=len(k['nodes']);k['nodes'].append({'name':name,'mesh':idx,'skin':0});k['scenes'][k.get('scene',0)]['nodes'].append(ni);newparts.append({'name':name,'verts':len(P),'faces':len(F),'minDoubleArea':float(areas.min())})
 for side,ids,sel,af,keys,tri,bd,inter,L,cap in parts:
  nm='posX' if side==1 else 'negX';capD=np.zeros((len(cap),31));sp=sm((-.43-cap[:,1])/.17);capD[:,1]=sp;capD[:,2]=1-sp;capD[bd]=bodyD[rep[keys[bd]]];# harmonic skin inside to smooth boundary, at most 4 active influences.
  capD[inter]=np.maximum(0,spsolve(L[inter][:,inter],-L[inter][:,bd]@capD[bd]));top=np.argsort(-capD[inter],axis=1,kind='stable')[:,:4];wt=np.take_along_axis(capD[inter],top,1);wt/=wt.sum(1)[:,None];capD[inter]=0;capD[inter[:,None],top]=wt
  # Boundary color sampled exactly; interior interpolate nearby torso colors with harmonic transition.
  pool=np.flatnonzero(on&(side*p[:,0]>.13)&(p[:,1]>-.56)&(p[:,1]<-.22)&(p[:,2]>.28)&(D[:,ids].sum(1)<.20));tree=cKDTree(p[pool]);dist,ix=tree.query(cap,k=6);ww=1/np.maximum(dist,.003)**2;capC=(c[pool[ix]]*ww[:,:,None]).sum(1)/ww.sum(1)[:,None];capC[bd]=c[first[keys[bd]]];harm=spsolve(L[inter][:,inter],-L[inter][:,bd]@capC[bd]);capC[inter]=.30*capC[inter]+.70*harm
  append(nm+'_torso_repair',cap,tri,capC,capD)
  # Smooth overlapping upper/lower arm volumes, fully rigid per bone, to eliminate ring collapse under high twists.
  def mir(v):return np.array(v)*[side,1,1]
  green=np.unique(af);green=green[(c[green,1]>c[green,0]*1.13)&(c[green,2]>c[green,0]*1.05)];tree=cKDTree(p[green]);
  def shade(P):
   dist,ix=tree.query(P,k=5);ww=1/np.maximum(dist,.004)**2;C=(c[green[ix]]*ww[:,:,None]).sum(1)/ww.sum(1)[:,None];return .80*C+.20*np.median(c[green],axis=0)
  h=mir([.20,-.31,.40]);e=mir([.30,-.43,.51]);w0=mir([.273,-.443,.605]);armVerts=0
  for name,A,B,jid,radx,rady,extra in [('upper',h,e,ids[0],.064,.072,.042),('forearm',e,w0,ids[1],.069,.077,.038)]:
   T=unit(B-A);U=unit(mir([1,0,0])-T*np.dot(mir([1,0,0]),T));V=unit(np.cross(T,U));P,F=ellipsoid((A+B)*.5,[T,U,V],[np.linalg.norm(B-A)*.5+extra,radx,rady],40,22);W=np.zeros((len(P),31));W[:,jid]=1;append(nm+'_'+name,P,F,shade(P),W);armVerts+=len(P)
  # Spherical elbow and wrist continuity, overlap the rigid capsules instead of blending opposing rotations.
  for name,C,jid,radii in [('elbow_joint',e,ids[1],[.063,.063,.063]),('wrist_joint',w0,ids[2],[.052,.052,.052])]:
   P,F=ellipsoid(C,np.eye(3),radii,32,18);W=np.zeros((len(P),31));W[:,jid]=1;append(nm+'_'+name,P,F,shade(P),W);armVerts+=len(P)
  # Separate articulated palm: broad flat pad on actual palm normal, distal row curls about the new paw joint.
  pn=unit(mir([-.48,0,.88]));pd=unit(mir([-.65,-.63,-.3545]));pd=unit(pd-pn*np.dot(pd,pn));pa=unit(np.cross(pd,pn));pc=mir([.266,-.451,.622]);palmP,palmF=ellipsoid(pc,[pd,pa,pn],[.073,.056,.038]);dist,ix=tree.query(palmP,k=5);ww=1/np.maximum(dist,.004)**2;palmC=(c[green[ix]]*ww[:,:,None]).sum(1)/ww.sum(1)[:,None];pad=sm(((palmP-pc)@pn/.038-.35)/.55)*.25;palmC=palmC*(1-pad[:,None])+np.array([163,202,183])*pad[:,None];curl=sm(((palmP-mir([.247,-.447,.632]))@pd+.012)/.055);palmD=np.zeros((len(palmP),31));palmD[:,ids[2]]=1-curl;palmD[:,ids[3]]=curl;append(nm+'_palm',palmP,palmF,palmC,palmD)
  # Three tapered, rounded ivory claws, embedded in palm distal row, curl with the paw.
  for z in [-1,0,1]:
   root=pc+pd*(.048-.007*abs(z))+pa*(.031*z)+pn*.013;tip=root+pd*(.033-.004*abs(z))+pn*.020;T=unit(tip-root);A=unit(pa-T*np.dot(pa,T));B=unit(np.cross(T,A));rings=[];ts=np.linspace(0,1,13)[1:-1];an=np.arange(20)*2*np.pi/20
   for t in ts:
    cen=root+(tip-root)*t+pn*.006*np.sin(np.pi*t);r=.016*np.sin(np.pi*t)**.62*(1-.62*t);rings.append(cen+r*(np.cos(an)[:,None]*A+np.sin(an)[:,None]*B))
   cp,cf=ringmesh(rings,root,tip);cc=np.tile([218,205,177],(len(cp),1));cw=np.zeros((len(cp),31));cw[:,ids[3]]=1;append(nm+'_claw_'+str(z+1),cp,cf,cc,cw)
  reports.append({'side':nm,'removedFaces':int(sel.sum()),'boundaryVertices':len(bd),'capVertices':len(cap),'armVerts':armVerts,'palmVerts':len(palmP)})
 k['asset']['generator']='Virtual Pet Motion R4 closed arm topology diagnostic';k['extras']['armR4']={'status':'topology_experiment_not_frozen','sourceHash':SRC,'localBodyWeightVertices':int(changed.sum()),'parts':reports};res=pack(k,bytes(buf));q,bb=parse(res);assert q['animations']==j['animations'] and bb[:len(b)]==b and q['meshes'][1:len(j['meshes'])]==j['meshes'][1:];out.write_bytes(res);print(json.dumps({'hash':sha(res),'bytes':len(res),'triangles':sum(q['accessors'][x['indices']]['count']//3 for m in q['meshes'] for x in m['primitives']),'joints':len(q['skins'][0]['joints']),'clips':len(q['animations']),'localBodyWeightVertices':int(changed.sum()),'parts':reports,'newParts':newparts},indent=2))
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
