from glb import *
from scipy.spatial.transform import Rotation
from numba import njit
import io
from PIL import Image
@njit(cache=True)
def lbs(p,mat,ji,w):
 out=np.zeros_like(p)
 for i in range(len(p)):
  for k in range(4):
   if w[i,k]==0:continue
   m=mat[ji[i,k]];x,y,z=p[i]
   for a in range(3):out[i,a]+=w[i,k]*(m[a,0]*x+m[a,1]*y+m[a,2]*z+m[a,3])
 return out

def slerp(a,b,t):
 d=np.dot(a,b)
 if d<0:b=-b;d=-d
 if d>.9995:
  r=a+t*(b-a);return r/np.linalg.norm(r)
 z=np.arccos(np.clip(d,-1,1));return (np.sin((1-t)*z)*a+np.sin(t*z)*b)/np.sin(z)

class Model:
 def __init__(self,path):
  self.raw=Path(path).read_bytes();self.j,self.b=parse(self.raw);j,b=self.j,self.b;self.nodes=j['nodes'];self.names={n['name']:i for i,n in enumerate(self.nodes)};self.parent={i:k for k,n in enumerate(self.nodes) for i in n.get('children',[])};self.joints=j['skins'][0]['joints'];self.ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float);self.basepos=[np.array(n.get('translation',[0,0,0]),float) for n in self.nodes];self.baserot=[np.array(n.get('rotation',[0,0,0,1]),float) for n in self.nodes];self.baseweights={i:np.array(j['meshes'][n['mesh']].get('weights',[]),float) for i,n in enumerate(self.nodes) if 'mesh' in n};self.parts=[];self.tracks=[];self.images=[]
  for im in j['images']:
   v=j['bufferViews'][im['bufferView']];self.images.append(np.asarray(Image.open(io.BytesIO(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB')))
  for i,n in enumerate(self.nodes):
   if 'mesh' not in n:continue
   for pr in j['meshes'][n['mesh']]['primitives']:
    a=pr['attributes'];p=get(j,b,a['POSITION']).astype(float);f=get(j,b,pr['indices']).reshape(-1,3);targets=np.array([get(j,b,t['POSITION']) for t in pr.get('targets',[])],float);ji=get(j,b,a['JOINTS_0']).astype(np.int64) if 'JOINTS_0' in a else None;w=get(j,b,a['WEIGHTS_0']).astype(float) if ji is not None else None
    mat=j['materials'][pr['material']]['pbrMetallicRoughness'];color=np.tile(np.array(mat.get('baseColorFactor',[1,1,1,1])[:3],float),(len(p),1));
    if 'COLOR_0' in a:color*=get(j,b,a['COLOR_0'])[:,:3]
    if 'baseColorTexture' in mat:
     im=self.images[j['textures'][mat['baseColorTexture']['index']]['source']];uv=get(j,b,a['TEXCOORD_0']);rgb=im[np.clip((uv[:,1]*im.shape[0]).astype(int),0,im.shape[0]-1),np.clip((uv[:,0]*im.shape[1]).astype(int),0,im.shape[1]-1)]/255.;color*=rgb
    else:color=np.clip(color,0,1)**(1/2.2)
    self.parts.append((i,p,f,targets,ji,w,np.clip(color*255,0,255)))
  for a in j['animations']:
   tracks=[]
   for ch in a['channels']:
    t=ch['target'];s=a['samplers'][ch['sampler']];times=get(j,b,s['input']).ravel();values=get(j,b,s['output']).reshape(len(times),-1);assert s.get('interpolation','LINEAR')=='LINEAR';tracks.append((t['node'],t['path'],times,values))
   self.tracks.append(tracks)
 def anim(self,i,t):
  out={}
  for n,key,ts,vs in self.tracks[i]:
   k=np.clip(np.searchsorted(ts,t,side='right')-1,0,len(ts)-1);v=vs[k];
   if k<len(ts)-1:
    f=np.clip((t-ts[k])/(ts[k+1]-ts[k]),0,1);v=slerp(vs[k],vs[k+1],f) if key=='rotation' else (1-f)*vs[k]+f*vs[k+1]
   out[n,key]=v
  return out
 def frame(self,r):
  return {(self.names[n],'rotation'):np.array(v) for n,v in r['rotations'].items()}|{(self.names['pelvis_probe'],'translation'):np.array(r['translation'])}
 def pose(self,over=None):
  if over is None:over={}
  mats={}
  def calc(i):
   if i in mats:return mats[i]
   q=over.get((i,'rotation'),self.baserot[i]);pos=over.get((i,'translation'),self.basepos[i]);m=np.eye(4);m[:3,:3]=Rotation.from_quat(q).as_matrix()*np.array(over.get((i,'scale'),self.nodes[i].get('scale',[1,1,1])));m[:3,3]=pos
   if i in self.parent:m=calc(self.parent[i])@m
   mats[i]=m;return m
  for i in range(len(self.nodes)):calc(i)
  skin=np.stack([mats[i] for i in self.joints])@self.ib;result=[]
  for i,p,f,targets,ji,w,c in self.parts:
   if len(targets):p=p+np.einsum('i,ijk->jk',over.get((i,'weights'),self.baseweights[i]),targets)
   if ji is not None:p=lbs(p,skin,ji,w)
   else:p=p@mats[i][:3,:3].T+mats[i][:3,3]
   result.append((p,f,c))
  return result,mats
