"""V6.1 local art pass: curved lid rim, skin color transfer, sclera gradient, tapered teeth and grooved tongue.
Retains V6.0 rig and animation data; no private assets in source control.
"""
from prepare_eye_structure_v55 import *
from prepare_eye_spheres_v56 import RADII
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from PIL import Image
import io
SRC='fc58ca8a888f5044335fb6765e7f64ca5d2ac9633b38683eb6857d3861cbf4d5'
NU,NV=48,10
ROWS=np.array([0,.17,.32,.47,.61,.74,.84,.91,.96,.986,1.])
LEVELS=[0,.25,.5,.75,1.]
def lin(c):return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def srgb(c):return np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,0)**(1/2.4)-.055)
def lid(r,upper,t):
 sign=1 if upper else -1;lon=2*np.pi*(np.arange(NU+1)%NU)/NU-np.pi
 # A shallow smiling arc in front, taper to the original rear cap; ensure overlap at full closure.
 front=np.maximum(np.cos(lon),0);seam=np.deg2rad(-12+18*front**1.6)
 opened=np.deg2rad(57 if upper else 51)+np.deg2rad(3)*np.cos(lon)
 closed=seam-np.deg2rad(2.8) if upper else -(seam+np.deg2rad(3.2))
 progress=np.interp(t,LEVELS,[0,.34,.60,.82,1]);edge=(1-progress)*opened+progress*closed
 # Denser tessellation near the free rim. Smoothly round the upper rim without reducing clearance.
 lat=sign*(np.pi/2+(edge[None,:]-np.pi/2)*ROWS[:,None]);rad=r+(.0050 if upper else .0036)+(.0007 if upper else .0003)*np.exp(-((ROWS[:,None]-.92)/.065)**2)
 p=np.stack([np.sin(lon)[None,:]*np.cos(lat),np.sin(lat),np.cos(lon)[None,:]*np.cos(lat)],-1)*rad[:,:,None];p[0,:,:]=[0,sign*rad[0,0],0];p=p.reshape(-1,3)
 return p

def normals(p,f):
 # Weld normals across UV seam and exact pole duplicates. Preserve topology and smooth shading.
 u,inv=np.unique(p,axis=0,return_inverse=True);tri=inv[f];cr=np.cross(u[tri[:,1]]-u[tri[:,0]],u[tri[:,2]]-u[tri[:,0]]);n=np.zeros_like(u)
 for i in range(3):np.add.at(n,tri[:,i],cr)
 n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-15);return n[inv]

def run(src,out):
 raw=src.read_bytes();assert sha(raw)==SRC;j,b=parse(raw);k=copy.deepcopy(j);buf=bytearray(b)
 def view(data,target=None):
  buf.extend(b'\0'*(-len(buf)%4));off=len(buf);buf.extend(data);v={'buffer':0,'byteOffset':off,'byteLength':len(data)}
  if target:v['target']=target
  i=len(k['bufferViews']);k['bufferViews'].append(v);return i
 def vec(a,bounds=False):
  a=np.ascontiguousarray(a,dtype='<f4');v=view(a.tobytes(),34962);ac={'bufferView':v,'componentType':5126,'count':len(a),'type':'VEC3'}
  if bounds:ac.update(min=a.min(0).tolist(),max=a.max(0).tolist())
  i=len(k['accessors']);k['accessors'].append(ac);return i
 def uv_accessor(a):
  a=np.ascontiguousarray(a,dtype="<f4");v=view(a.tobytes(),34962);i=len(k["accessors"]);k["accessors"].append({"bufferView":v,"componentType":5126,"count":len(a),"type":"VEC2"});return i
 def image(i):
  v=j['bufferViews'][j['images'][i]['bufferView']];return np.asarray(Image.open(io.BytesIO(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB'))/255.
 ids=j['skins'][0]['joints'];names={n['name']:i for i,n in enumerate(j['nodes'])};ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);hp=np.linalg.inv(ib[ids.index(names['head_probe'])])[:3,3];centers=[np.linalg.inv(ib[ids.index(names[n])])[:3,3] for n in ('posX_eye_probe','negX_eye_probe')]
 p0=j['meshes'][0]['primitives'][0]['attributes'];p=get(j,b,p0['POSITION']);uv=get(j,b,p0['TEXCOORD_0']);tex=image(0);rgb=tex[np.clip((uv[:,1]*tex.shape[0]).astype(int),0,tex.shape[0]-1),np.clip((uv[:,0]*tex.shape[1]).astype(int),0,tex.shape[1]-1)]
 # High-frequency detail extracted from a verified jade-scale patch of the original 2K texture.
 patch=tex[int(.508*tex.shape[0]):int(.54*tex.shape[0]),int(.273*tex.shape[1]):int(.328*tex.shape[1])].mean(2);detail=patch-gaussian_filter(patch,5);detail=np.clip(detail,-.045,.045);dimg=Image.fromarray(detail.astype(np.float32)).resize((256,128),Image.Resampling.BILINEAR);detail=np.asarray(dimg);detail=np.concatenate([detail,detail[:,::-1]],axis=1);
 report=[]
 for side,(r,c) in enumerate(zip(RADII,centers)):
  sign=1 if side==0 else -1;s=sign*p[:,0];top=np.interp(s,X,TOP);bottom=np.interp(s,X,BOTTOM);roi=(s>.10)&(s<.40)&(p[:,2]>.49)&(p[:,2]<.80)
  # Sample adjacent jade skin and cream cheek, excluding white eye, iris and eyebrows.
  masks=[roi&(p[:,1]>top+.012)&(p[:,1]<top+.09)&(rgb[:,1]>rgb[:,0]*1.10)&(rgb[:,2]>rgb[:,0]*1.03),roi&(p[:,1]<bottom-.010)&(p[:,1]>bottom-.06)&(rgb[:,0]>.5)]
  trees=[cKDTree(p[m,:2]) for m in masks];pal=[rgb[m] for m in masks];assert min(map(len,pal))>10
  def sample(i,xy):
   d,ix=trees[i].query(xy,k=min(8,len(pal[i])));w=1/(d+.006)**2;return (pal[i][ix]*w[:,:,None]).sum(1)/w.sum(1)[:,None]
  lon=2*np.pi*(np.arange(NU+1)%NU)/NU-np.pi;front=np.maximum(np.cos(lon),0)
  for pi,upper in enumerate([True,False]):
   pr=k['meshes'][1+side]['primitives'][pi];f=get(j,b,pr['indices']).reshape(-1,3);shapes=[lid(r,upper,t) for t in LEVELS];ns=[normals(a,f) for a in shapes];a=shapes[0];n=ns[0]
   pr['attributes']['POSITION']=vec(a+c-hp,True);pr['attributes']['NORMAL']=vec(n);pr['targets']=[{'POSITION':vec(q-a,True),'NORMAL':vec(nn-n)} for q,nn in zip(shapes[1:],ns[1:])]
   # Use projected full-closure x and samples just beyond original aperture; skin-like variations from actual source.
   x=shapes[-1][:,0]+c[0];sx=sign*x;boundary_y=np.interp(sx,X,TOP if upper else BOTTOM);tt=np.repeat(ROWS,NU+1);sample_y=boundary_y+(1 if upper else -1)*(.019+.032*(1-tt));col=sample(pi,np.c_[x,sample_y]);med=np.median(pal[pi],axis=0);col=.78*col+.22*med
   # Dark teal eyelid rim only on the moving free edge, with tapered corners. Lower lid soft pink tint.
   visibility=np.tile(np.clip(front*1.7,0,1)**.55,NV+1)
   edge=np.clip((tt-.96)/.04,0,1)**1.2*visibility*(.84 if upper else .27)
   shade=np.array([.20,.33,.30]) if upper else np.array([.68,.43,.40]);col=col*(1-edge[:,None])+shade*edge[:,None]
   # Bake source-color gradient and subtle source-derived scale texture into the lid UV domain.
   grid=col.reshape(NV+1,NU+1,3);W,H=512,128;u=np.linspace(0,1,W);v=np.linspace(0,1,H);g=np.empty((NV+1,W,3))
   for row in range(NV+1):
    for ch in range(3):g[row,:,ch]=np.interp(u,np.linspace(0,1,NU+1),grid[row,:,ch])
   color=np.empty((H,W,3))
   for ix in range(W):
    for ch in range(3):color[:,ix,ch]=np.interp(v,ROWS,g[:,ix,ch])
   fade=(np.clip(v/.12,0,1)*np.clip((1-v)/.08,0,1))[:,None];d=(detail[:,::-1] if side else detail)*fade*(.65 if upper else .12);color=np.clip(color+d[...,None],0,1)
   data=io.BytesIO();Image.fromarray(np.rint(color*255).astype(np.uint8)).save(data,format='PNG',compress_level=9);im=len(k['images']);k['images'].append({'bufferView':view(data.getvalue()),'mimeType':'image/png','name':f'lid_skin_{sign:+d}_{pi}'});tx=len(k['textures']);k['textures'].append({'source':im});material=len(k['materials']);k['materials'].append({'name':f'lid_skin_{sign:+d}_{pi}','pbrMetallicRoughness':{'baseColorTexture':{'index':tx},'metallicFactor':0,'roughnessFactor':.82},'doubleSided':False});pr['material']=material;pr['attributes'].pop('COLOR_0');pr['attributes']['TEXCOORD_0']=uv_accessor(np.c_[np.tile(np.linspace(0,1,NU+1),NV+1),tt]);areas=[];clearance=[]
   for aa,bb in zip(shapes,shapes[1:]):
    for t in np.linspace(0,1,33):
     v=aa*(1-t)+bb*t;areas.append(geometry_metrics(v,f));clearance.append(float(np.linalg.norm(v,axis=1).min()-r))
   report.append({'side':sign,'upper':upper,'minArea':min(areas),'minVertexClearance':min(clearance)})
   assert min(clearance)>0
  # Match collar to adjacent palette, preserving outer boundary but removing the pink stretched-UV trace.
  pr=k['meshes'][4+2*side]['primitives'][0];a=get(j,b,pr['attributes']['POSITION'])+hp;old=srgb(get(j,b,pr['attributes']['COLOR_0']));s=sign*a[:,0];top=np.interp(s,X,TOP);bot=np.interp(s,X,BOTTOM);t=np.clip((a[:,1]-bot)/np.maximum(top-bot,.01),0,1);t=t*t*(3-2*t);lo=sample(1,np.c_[a[:,0],bot-.025]);hi=sample(0,np.c_[a[:,0],top+.025]);target=lo*(1-t[:,None])+hi*t[:,None];inner=np.tile([False,False,True,False,True,True],len(a)//6);w=np.where(inner,.88,.48)[:,None];pr['attributes']['COLOR_0']=vec(lin(old*(1-w)+target*w))
  # Repaint only cream sclera; keep all source iris texels whose colors differ from the source fill.
  mat=k['materials'][4+side]['pbrMetallicRoughness'];tx=mat['baseColorTexture']['index'];im=k['textures'][tx]['source'];a=image(im);h,w=a.shape[:2];yy,xx=np.mgrid[0:h,0:w];lat=(.5-(yy+.5)/h)*np.pi;long=((xx+.5)/w-.5)*2*np.pi;dist=np.linalg.norm(a-np.array([245,229,214])/255,axis=-1);mask=np.clip(1-dist/.045,0,1)**2
  shadow=.045*np.clip(np.sin(lat),0,1)+.018*(1-np.maximum(np.cos(long),0));warm=np.clip(np.abs(np.sin(long))-.35,0,1)*.026
  target=np.stack([.96-shadow*.5,.927-shadow-warm*.55,.88-shadow-warm],-1);new=np.clip(a*(1-mask[...,None])+target*mask[...,None],0,1);bio=io.BytesIO();Image.fromarray(np.rint(new*255).astype(np.uint8)).save(bio,format='PNG',compress_level=9);k['images'][im]={'bufferView':view(bio.getvalue()),'mimeType':'image/png','name':f'sclera_refined_{sign:+d}'};mat['roughnessFactor']=.32
 # Tooth silhouette: rounded taper toward tips, never enlarge original envelope. Tongue: shallow dorsal groove.
 oral=[]
 for mi in range(7,12):
  pr=k['meshes'][mi]['primitives'][0];p=get(j,b,pr['attributes']['POSITION']).astype(float);f=get(j,b,pr['indices']).reshape(-1,3);center=(p.min(0)+p.max(0))/2;d=p-center;rr=np.maximum((p.max(0)-p.min(0))/2,1e-10);v=d/rr
  if mi<11:
   tip=(-v[:,1] if mi<9 else v[:,1]);t=np.clip((tip+1)/2,0,1);factor=1-.38*t**1.4;d[:,[0,2]]*=factor[:,None];d[:,1]*=.96
  else:
   groove=.18*np.exp(-(v[:,0]/.25)**2)*np.maximum(v[:,1],0)**2*np.maximum(0,1-v[:,2]**2);d[:,1]-=groove*rr[1];d[:,2]*=.96
  q=center+d;area=geometry_metrics(q,f);assert closed_metrics(q,f)=={'openEdges':0,'nonManifoldEdges':0};pr['attributes']['POSITION']=vec(q,True);pr['attributes']['NORMAL']=vec(normals(q,f));oral.append({'mesh':k['meshes'][mi]['name'],'minArea':area,'maxDisplacement':float(np.linalg.norm(q-p,axis=1).max())})
 k['materials'][6]['pbrMetallicRoughness'].update(baseColorFactor=[.86,.80,.67,1],roughnessFactor=.37);k['materials'][7]['pbrMetallicRoughness'].update(baseColorFactor=[.61,.20,.23,1],roughnessFactor=.58)
 k['buffers'][0]['byteLength']=len(buf);k['asset']['generator']='Virtual Pet M1-02 / V6.1 art refinement candidate';k['extras']['faceV61']={'sourceHash':SRC,'status':'art_candidate_visual_pending'};raw2=pack(k,bytes(buf));q,rb=parse(raw2);assert rb[:len(b)]==b and q['animations']==j['animations'] and q['skins']==j['skins'] and q['nodes']==j['nodes'] and q['meshes'][0]==j['meshes'][0] and q['images'][:3]==j['images'][:3]
 out.mkdir(exist_ok=True,parents=True);(out/'jade-dragon-01-face-v6.1.glb').write_bytes(raw2);stats={'sourceHash':SRC,'assetHash':sha(raw2),'bytes':len(raw2),'joints':len(ids),'clips':len(q['animations']),'triangles':sum(q['accessors'][pr['indices']]['count']//3 for m in q['meshes'] for pr in m['primitives']),'lids':report,'oral':oral,'originalRigAndAnimationsIdentical':True};(out/'art-report.json').write_text(json.dumps(stats,indent=2));print(json.dumps(stats,indent=2))
if __name__=='__main__':run(*map(Path,__import__('sys').argv[1:]))
