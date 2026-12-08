from model import *
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator
# sampled smooth centerline, with radius-limited elbow and minimal twist.
S=np.linspace(0,1,15); ANG=np.arange(32)*2*np.pi/32
unit=lambda x:x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1e-12)
rad=PchipInterpolator([0,.10,.24,.40,.50,.60,.76,.90,1],[.010,.052,.064,.059,.051,.052,.061,.054,.021])(S)
def crossframe(t,u):
 v=unit(np.cross(t,u));u=unit(np.cross(v,t));return np.stack([u,v,t],axis=1)
def sweep(m,mat,side):
 h,e,w=[mat[m.names[side+'_'+n]] for n in ['shoulder','elbow','wrist']];a,b,c=[x[:3,3] for x in [h,e,w]];v=unit(b-a);q=unit(c-b);sgn=1 if side=='posX' else -1
 # quadratic corner with tangent-continuous entry and exit; clamp radius when elbow folds
 cut=min(.089,np.linalg.norm(b-a)*.65,np.linalg.norm(c-b)*.91);base=mat[m.names['chest_probe']];rest=(base@np.array([sgn*.2,.11,.05,1]))[:3];a0=rest-v*.045;b0=b-v*cut;b1=b+q*cut;c1=c+q*.034
 # Vectorized quadratic elbow; parallel transport is rotation about its fixed plane normal.
 A=S<=.28;B=(S>.28)&(S<=.78);D=S>.78
 centers=np.zeros((len(S),3));tang=np.zeros_like(centers)
 t=S[A,None]/.28;centers[A]=a0+(b0-a0)*t;tang[A]=v
 t=(S[B,None]-.28)/.50;centers[B]=(1-t)**2*b0+2*t*(1-t)*b+t*t*b1;tang[B]=unit((1-t)*(b-b0)+t*(b1-b))
 t=(S[D,None]-.78)/.22;centers[D]=b1+(c1-b1)*t;tang[D]=q
 angle=np.arccos(np.clip(v@q,-1,1));rr=rad.copy()
 t=(S[B,None]-.28)/.50; dv=2*((1-t)*(b-b0)+t*(b1-b)); d2=2*(b1-2*b+b0); curv=np.linalg.norm(np.cross(dv,d2),axis=1)/np.maximum(np.linalg.norm(dv,axis=1)**3,1e-12); rr[B]=np.minimum(rr[B],.72/np.maximum(curv,1e-9))
 for i in range(1,len(rr)):rr[i]=min(rr[i],rr[i-1]+.024)
 for i in range(len(rr)-2,-1,-1):rr[i]=min(rr[i],rr[i+1]+.024)
 start=h[:3,:3]@np.array([sgn,0,0]);start=unit(start-v*(start@v));ax=np.cross(v,q);sn=np.linalg.norm(ax)
 if sn>1e-10:
  ax=ax/sn;theta=np.arctan2(np.cross(np.broadcast_to(v,tang.shape),tang)@ax,tang@v);U=Rotation.from_rotvec(theta[:,None]*ax).apply(np.broadcast_to(start,tang.shape).copy())
 else:U=np.broadcast_to(start,tang.shape).copy()
 V=unit(np.cross(tang,U));U=unit(np.cross(V,tang));frames=np.stack([U,V,tang],axis=2)
 return centers,frames,rr

def mesh(centers,frames,radii):
 p=np.concatenate([x+r*(np.cos(ANG)[:,None]*F[:,0]+np.sin(ANG)[:,None]*F[:,1]) for x,F,r in zip(centers,frames,radii)]);n=len(ANG);f=[]
 for k in range(len(S)-1):
  for i in range(n):
   a=k*n+i;b=k*n+(i+1)%n;f.extend([[a,b,b+n],[a,b+n,a+n]])
 for i in range(1,n-1):f.extend([[0,i+1,i],[(len(S)-1)*n,(len(S)-1)*n+i,(len(S)-1)*n+i+1]])
 f=np.array(f);v=p-p.mean(0)
 if np.einsum('ij,ij->i',v[f[:,0]],np.cross(v[f[:,1]],v[f[:,2]])).sum()<0:f=f[:,::-1]
 return p,f
