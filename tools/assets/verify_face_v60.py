"""Verify serialized clips and CPU render projected full-face geometry (not PBR)."""
from prepare_eye_structure_v55 import *
from scipy.spatial.transform import Rotation, Slerp
from PIL import Image,ImageDraw
from numba import njit
import io,sys
S=360
@njit(cache=True)
def raster(q,f,uv,tex,col,mode,kind,rgb,dep,lab):
 for tri in f:
  a,c,d=q[tri[0]],q[tri[1]],q[tri[2]];u=c-a;v=d-a;den=u[0]*v[1]-u[1]*v[0]
  if abs(den)<1e-10:continue
  for iy in range(max(0,int(np.floor(min(a[1],c[1],d[1])))),min(S-1,int(np.ceil(max(a[1],c[1],d[1]))))+1):
   for ix in range(max(0,int(np.floor(min(a[0],c[0],d[0])))),min(S-1,int(np.ceil(max(a[0],c[0],d[0]))))+1):
    dx=ix+.5-a[0];dy=iy+.5-a[1];r=(dx*v[1]-dy*v[0])/den;s=(u[0]*dy-u[1]*dx)/den;z=a[2]+r*u[2]+s*v[2]
    if r< -1e-7 or s< -1e-7 or r+s>1+1e-7 or z<=dep[iy,ix]:continue
    dep[iy,ix]=z;lab[iy,ix]=kind
    if mode==1:
     aa,cc,dd=uv[tri[0]],uv[tri[1]],uv[tri[2]];t=aa+r*(cc-aa)+s*(dd-aa);h,w=tex.shape[:2];rgb[iy,ix]=tex[min(h-1,max(0,int(t[1]*h))),min(w-1,max(0,int(t[0]*w)))]
    elif mode==2:
     for k in range(3):
      aa,cc,dd=col[tri[0],k],col[tri[1],k],col[tri[2],k];t=min(1.,max(0.,aa+r*(cc-aa)+s*(dd-aa)));t=12.92*t if t<=.0031308 else 1.055*t**(1/2.4)-.055;rgb[iy,ix,k]=round(t*255)
    else:rgb[iy,ix]=col[0]

def load(path):
 j,b=parse(path.read_bytes());nodes=j['nodes'];names={n['name']:i for i,n in enumerate(nodes)};parent={i:k for k,n in enumerate(nodes) for i in n.get('children',[])};ids=j['skins'][0]['joints'];ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float);tex=[]
 for i in j['images']:
  v=j['bufferViews'][i['bufferView']];tex.append(np.asarray(Image.open(io.BytesIO(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB')))
 prims=[]
 for ni,n in enumerate(nodes):
  if 'mesh' not in n:continue
  for pi,pr in enumerate(j['meshes'][n['mesh']]['primitives']):
   a=pr['attributes'];p=get(j,b,a['POSITION']).astype(float);f=get(j,b,pr['indices']).reshape(-1,3).astype(np.int64);targets=np.array([get(j,b,t['POSITION']) for t in pr.get('targets',[])],float);ji=get(j,b,a['JOINTS_0']) if 'JOINTS_0' in a else None;w=get(j,b,a['WEIGHTS_0']) if ji is not None else None;uv=np.zeros((1,2));im=np.zeros((1,1,3),np.uint8);mat=j['materials'][pr['material']]['pbrMetallicRoughness'];c=np.array(mat.get('baseColorFactor',[1,1,1,1])[:3]);col=np.array([np.rint(np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)*255)],np.float64);mode=0
   if 'TEXCOORD_0' in a and 'baseColorTexture' in mat:uv=get(j,b,a['TEXCOORD_0']).astype(float);im=tex[j['textures'][mat['baseColorTexture']['index']]['source']];mode=1
   elif 'COLOR_0' in a:col=get(j,b,a['COLOR_0']).astype(float);mode=2
   kind=1 if ni==0 and pi==0 else 2 if ni==0 else 3 if n['name'].startswith('eye_aperture') and pi==0 else 4 if n['name'].startswith('eye_aperture') else 5 if n['name']=='eye_sphere_+1' else 6 if n['name']=='eye_sphere_-1' else 7 if n['name']=='lid_overlay_+1' else 8 if n['name']=='lid_overlay_-1' else 9+ni-names.get('upper_tooth_L',ni)
   prims.append((ni,p,f,targets,ji,w,uv,im,col,mode,kind))
 def animation(ci,t):
  c=j['animations'][ci];values={}
  for ch in c['channels']:
   sm=c['samplers'][ch['sampler']];ts=get(j,b,sm['input']).ravel();a=ch['target'];q=get(j,b,sm['output']).astype(float).reshape(len(ts),-1);tt=np.clip(t,ts[0],ts[-1]);i=min(len(ts)-2,max(0,np.searchsorted(ts,tt,side='right')-1));u=(tt-ts[i])/(ts[i+1]-ts[i]);v=Slerp([0.,1.],Rotation.from_quat(q[i:i+2]))([u]).as_quat()[0] if a['path']=='rotation' else q[i]*(1-u)+q[i+1]*u;values[(a['node'],a['path'])]=v
  return values
 def pose(values):
  world={}
  def calc(i):
   if i in world:return world[i]
   n=nodes[i];m=np.eye(4);m[:3,:3]=Rotation.from_quat(values.get((i,'rotation'),n.get('rotation',[0,0,0,1]))).as_matrix()@np.diag(n.get('scale',[1,1,1]));m[:3,3]=values.get((i,'translation'),n.get('translation',[0,0,0]));world[i]=calc(parent[i])@m if i in parent else m;return world[i]
  mats=np.array([calc(i) for i in ids])@ib;res=[]
  for ni,p,f,targets,ji,w,uv,im,col,mode,kind in prims:
   q=p.copy();v=values.get((ni,'weights'))
   if v is not None:q+=np.einsum('i,ijk->jk',v,targets)
   if ji is not None:q=np.sum((np.einsum('nvij,nj->nvi',mats[ji,:,:],np.c_[q,np.ones(len(q))])[:,:,:3])*w[:,:,None],1)
   else:m=calc(ni);q=q@m[:3,:3].T+m[:3,3]
   res.append((q,f,uv,im,col,mode,kind))
  return res
 return j,names,animation,pose

def render(parts,view):
 R=Rotation.from_euler('y',view,degrees=True);rgb=np.full((S,S,3),236,np.uint8);dep=np.full((S,S),-np.inf);lab=np.zeros((S,S),np.uint8)
 for p,f,uv,im,col,mode,kind in parts:
  q=R.apply(p-np.array([0,.18,.62]));q[:,:2]*=S/.90;q[:,0]+=S/2;q[:,1]=S/2-q[:,1];raster(q,f,uv,im,col,mode,kind,rgb,dep,lab)
 return rgb,lab

def manual(names,jaw=0,left=0,right=0,yaw=0,pitch=0):
 def weight(v,n):
  q=np.zeros(n);i=min(n-1,int(v*n));a=v*n-i
  if i:q[i-1]=1-a
  q[i]=a;return q
 return {(names['dragon_mesh'],'weights'):weight(jaw,2),(names['jaw_probe'],'rotation'):Rotation.from_euler('x',10*jaw,degrees=True).as_quat(),(names['lid_overlay_+1'],'weights'):weight(left,4),(names['lid_overlay_-1'],'weights'):weight(right,4),**{(names[n],'rotation'):Rotation.from_euler('yx',[yaw,pitch],degrees=True).as_quat() for n in ('posX_eye_probe','negX_eye_probe')}}

def run(base,src,out):
 j,names,anim,pose=load(src);_,n0,a0,p0=load(base);out.mkdir(exist_ok=True,parents=True);rest=pose({});edge=np.unique(np.sort(np.concatenate([rest[0][1][:,[0,1]],rest[0][1][:,[1,2]],rest[0][1][:,[2,0]]]),1).reshape(-1,2),axis=0);l=np.linalg.norm(rest[0][0][edge[:,0]]-rest[0][0][edge[:,1]],axis=1);valid=l>1e-10;edge,l=edge[valid],l[valid];motion=[]
 for i in range(45,len(j['animations'])):
  count=0;minimum=1.;over=0;mx=1.;mn=1.
  for t in np.linspace(0,2,17):
   ps=pose(anim(i,t));q=ps[0][0];ratio=np.linalg.norm(q[edge[:,0]]-q[edge[:,1]],axis=1)/l;over=max(over,int((abs(ratio-1)>.2).sum()));mx=max(mx,float(ratio.max()));mn=min(mn,float(ratio.min()))
   for p,f,*_ in ps:
    area=np.linalg.norm(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),axis=1);count+=int((area<=1e-12).sum());minimum=min(minimum,float(area.min()));assert np.isfinite(p).all()
  motion.append(dict(name=j['animations'][i]['name'],samples=17,zeroArea=count,minDoubleArea=minimum,maxEdgesOver20=over,maxRatio=mx,minRatio=mn))
 # Compare refined static color/geometry, and peak expression samples (all three views).
 canvas=Image.new('RGB',(S*8,S*3+24),'white');d=ImageDraw.Draw(canvas);titles=['V5.8 neutral','V6.0 neutral']+[j['animations'][i]['name'] for i in range(45,51)];peak=[1.,1.1,1.,1.1,1.24,1.1];frames=[p0({}),rest]+[pose(anim(i,t)) for i,t in zip(range(45,51),peak)]
 for c,title in enumerate(titles):d.text((c*S+6,4),title,fill='black')
 for r,view in enumerate([0,-35,35]):
  for c,parts in enumerate(frames):img,_=render(parts,view);canvas.paste(Image.fromarray(img),(c*S,r*S+24))
 canvas.save(out/'expressions-projection.png');checks=[];poses=[('neutral',0,0,0,0,0),('open',1,0,0,0,0),('full closed',0,1,1,0,0),('wink plus',0,1,0,0,0),('wink minus',0,0,1,0,0),('closed gaze',0,1,1,10,-7),('closed gaze reverse',0,1,1,-10,7),('jaw and blink',1,1,1,0,0)];gallery=Image.new('RGB',(S*len(poses),S*3+24),'white');draw=ImageDraw.Draw(gallery)
 for c,(label,jaw,left,right,yaw,pitch) in enumerate(poses):
  draw.text((c*S+6,4),label,fill='black');parts=pose(manual(names,jaw,left,right,yaw,pitch))
  for r,view in enumerate([0,-35,35]):
   img,lab=render(parts,view);gallery.paste(Image.fromarray(img),(c*S,r*S+24));row=dict(pose=label,view=view,eyes=[int((lab==i).sum()) for i in (5,6)],teeth=[int((lab==i).sum()) for i in range(9,13)],tongue=int((lab==13).sum()),socket=int((lab==4).sum()));checks.append(row)
 gallery.save(out/'combined-coverage.png');report={'expressions':motion,'projectionChecks':checks,'limits':'CPU full-scene position morph + LBS + depth/base-color; no normals/PBR, triangle collision or actual GLTFLoader playback.'};(out/'verification.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
