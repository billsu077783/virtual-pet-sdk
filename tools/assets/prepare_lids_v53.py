"""Provisional surface-fitted eyelid overlay; preserve integrated eye shell, not independent eyeballs."""
import sys,json,hashlib,io
from pathlib import Path
import numpy as np
from PIL import Image
from prepare_jaw_v52 import get,parse,pack
SOURCE='02bc6a09ae89118f52928a8a2cd775eca8775f189687e6bcae02b10c9655ad8e'
X=np.array([.125,.135,.145,.16,.18,.20,.22,.24,.26,.28,.30,.32,.335,.35,.36])
TOP=np.array([.195,.23,.257,.284,.304,.316,.322,.323,.318,.311,.298,.278,.25,.218,.185])
BOTTOM=np.array([.18,.15,.13,.119,.105,.100,.099,.099,.099,.099,.102,.105,.111,.13,.17])
LEVELS=[.25,.5,.75,1.]
def sha(b):return hashlib.sha256(b).hexdigest()
def surface(p,f,uv,tex):
 t=p[f];mask=(t[:,:,2].max(1)>.5)&(t[:,:,1].max(1)>.045)&(t[:,:,1].min(1)<.40)&(abs(t[:,:,0]).min(1)<.39);t=t[mask];uv=uv[f[mask]]
 a=t[:,0];u=t[:,1]-a;v=t[:,2]-a;den=u[:,0]*v[:,1]-u[:,1]*v[:,0];ok=abs(den)>1e-12;a,u,v,den=a[ok],u[ok],v[ok],den[ok];uv=uv[ok]
 def lookup(x,y,color=False):
  dx=x-a[:,0];dy=y-a[:,1];b=(dx*v[:,1]-dy*v[:,0])/den;c=(u[:,0]*dy-u[:,1]*dx)/den;mask=(b>=-1e-7)&(c>=-1e-7)&(b+c<=1+1e-7);assert mask.any(),(x,y);ix=np.flatnonzero(mask);z=a[:,2]+b*u[:,2]+c*v[:,2];k=ix[np.argmax(z[ix])]
  if not color:return float(z[k])
  t=uv[k,0]+b[k]*(uv[k,1]-uv[k,0])+c[k]*(uv[k,2]-uv[k,0]);Y,X=np.clip(t[::-1]*np.array(tex.shape[:2]),0,np.array(tex.shape[:2])-1).astype(int);return tex[Y,X]/255.
 return lookup
def normal(p,f):
 a=np.zeros_like(p);v=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
 for k in range(3):np.add.at(a,f[:,k],v)
 return a/np.maximum(np.linalg.norm(a,axis=1,keepdims=True),1e-12)
def geometry(depth,sign,upper,amount):
 xs=np.linspace(X[0],X[-1],31);t=np.linspace(0,1,17);x=np.repeat(xs,len(t));row=np.tile(t,len(xs));top=np.interp(x,X,TOP);bottom=np.interp(x,X,BOTTOM);meet=bottom+.23*(top-bottom)
 # Both lids follow the real forward eye surface at every authored key. Rest tucked beneath skin.
 end=top+(meet-top)*amount if upper else bottom+(meet-bottom)*amount
 start=top+.003 if upper else bottom-.003
 y=start+(end-start)*row
 z=np.array([depth(sign*a,b) for a,b in zip(x,y)])+(-.018 if amount==0 else .0065)
 p=np.stack([sign*x,y,z],1);f=[]
 for i in range(len(xs)-1):
  for k in range(len(t)-1):
   a=i*len(t)+k;b=a+len(t);f.extend([[a,b,a+1],[a+1,b,b+1]])
 f=np.array(f,int)
 if (sign>0)==upper:f=f[:,[0,2,1]]
 # Vertex color: jade upper lid, light lower lid; darker thin free edge.
 base=np.array([np.median([depth(sign*a,b+dy,True) for dy in ([.012,.018,.024] if upper else [-.012,-.018,-.024])],axis=0) for a,b in zip(x,top if upper else bottom)])
 neutral=np.array([.48,.69,.65]) if upper else np.array([.87,.78,.72]);base=base*.75+neutral*.25;edge=np.array([.36,.30,.28]);blend=np.clip((row-.92)/.08,0,1)**2
 color=base*(1-blend[:,None])+edge[None,:]*blend[:,None]
 return p,f,color

def run(src,out):
 raw=src.read_bytes();assert sha(raw)==SOURCE;j,b=parse(raw);jj=json.loads(json.dumps(j));binary=bytearray(b);outer=j['meshes'][0]['primitives'][0];p=get(j,b,outer['attributes']['POSITION']).astype(float);f=get(j,b,outer['indices']).reshape(-1,3);uv=get(j,b,outer['attributes']['TEXCOORD_0']);im=j['bufferViews'][j['images'][0]['bufferView']];tex=np.asarray(Image.open(io.BytesIO(b[im.get('byteOffset',0):im.get('byteOffset',0)+im['byteLength']])).convert('RGB'));depth=surface(p,f,uv,tex);ids=j['skins'][0]['joints'];head=next(i for i in ids if j['nodes'][i]['name']=='head_probe');ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);hp=np.linalg.inv(ib[ids.index(head)])[:3,3]
 def add(a,typ,ct,target=None,bounds=False):
  binary.extend(b'\0'*(-len(binary)%4));off=len(binary);binary.extend(a.tobytes());v={'buffer':0,'byteOffset':off,'byteLength':a.nbytes}
  if target:v['target']=target
  vi=len(jj['bufferViews']);jj['bufferViews'].append(v);ac={'bufferView':vi,'componentType':ct,'count':len(a),'type':typ}
  if bounds:ac.update(min=a.min(0).reshape(-1).tolist(),max=a.max(0).reshape(-1).tolist())
  k=len(jj['accessors']);jj['accessors'].append(ac);return k
 def vec(a,bounds=False):return add(a.astype('<f4'),'VEC3',5126,34962,bounds)
 material=len(jj['materials']);jj['materials'].append({'name':'lid_probe_vertex_color','pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.85},'doubleSided':False})
 eyelids=[];data=[];metrics=[]
 for sign in [1,-1]:
  prims=[]
  for upper in [True,False]:
   pts,tri,col=geometry(depth,sign,upper,0);n=normal(pts,tri);targets=[];shapes=[pts]
   # Color constants authored as sRGB, convert to linear vertex colors for glTF.
   linear=np.where(col<=.04045,col/12.92,((col+.055)/1.055)**2.4)
   for a in LEVELS:
    q,_,_=geometry(depth,sign,upper,a);shapes.append(q);targets.append({'POSITION':vec(q-pts,True),'NORMAL':vec(normal(q,tri)-n)})
   ar=[]
   for A,B in zip(shapes,shapes[1:]):
    for u in np.linspace(0,1,9):
     q=A+(B-A)*u;ar.append(float(np.linalg.norm(np.cross(q[tri[:,1]]-q[tri[:,0]],q[tri[:,2]]-q[tri[:,0]]),axis=1).min()))
   assert min(ar)>0
   prims.append({'attributes':{'POSITION':vec(pts-hp,True),'NORMAL':vec(n),'COLOR_0':vec(linear)},'indices':add(tri.reshape(-1).astype('<u2'),'SCALAR',5123,34963),'material':material,'targets':targets});data.append({'side':sign,'upper':upper,'shapes':np.array(shapes),'tri':tri,'color':col});metrics.append({'side':sign,'upper':upper,'vertices':len(pts),'triangles':len(tri),'minSampledDoubleArea':min(ar)})
  mesh=len(jj['meshes']);node=len(jj['nodes']);jj['meshes'].append({'name':f'lid_overlay_{sign:+d}','primitives':prims,'weights':[0]*4,'extras':{'targetNames':['blink25','blink50','blink75','blink100']}});jj['nodes'].append({'name':f'lid_overlay_{sign:+d}','mesh':mesh});jj['nodes'][head]['children'].append(node);eyelids.append(node)
 def weights(v):
  q=np.zeros(4);t=np.clip(v,0,1)*4;k=min(3,int(t));a=t-k
  if k>0:q[k-1]=1-a
  q[k]+=a
  return q
 def clip(name,values,side=None,old=None):
  c=json.loads(json.dumps(old)) if old else {'samplers':[],'channels':[]};c['name']=name;times=np.array([0,.5,.7,.9,1.1,1.3,2],'<f4');vs=np.array(values);extra=[]
  for i in range(len(vs)-1):
   for t in LEVELS[:-1]:
    if (vs[i]-t)*(vs[i+1]-t)<0:extra.append(times[i]+(times[i+1]-times[i])*(t-vs[i])/(vs[i+1]-vs[i]))
  ts=np.sort(np.r_[times,extra]);w=np.array([weights(v) for v in np.interp(ts,times,vs)],'<f4');ti=add(ts.astype('<f4'),'SCALAR',5126,bounds=True);wi=add(w.reshape(-1),'SCALAR',5126)
  for i,node in enumerate(eyelids):
   if side is not None and side!=i:continue
   k=len(c['samplers']);c['samplers'].append({'input':ti,'output':wi,'interpolation':'LINEAR'});c['channels'].append({'sampler':k,'target':{'node':node,'path':'weights'}})
  jj['animations'].append(c)
 clip('Both eyes blink (overlay probe)',[0,0,1,1,0,0,0]);clip('Eye +X wink (overlay probe)',[0,0,1,1,0,0,0],0);clip('Eye -X wink (overlay probe)',[0,0,1,1,0,0,0],1);clip('Sleepy half lids (overlay probe)',[0,0,.5,.5,.5,0,0]);clip('Head yaw +60 and blink (overlay probe)',[0,0,1,1,0,0,0],old=next(c for c in j['animations'] if c['name']=='Yaw +60 deg'))
 jj['buffers'][0]['byteLength']=len(binary);jj['asset']['generator']='Virtual Pet M1-02 / V5.3 eyelid overlay diagnostic';jj['extras']['lidV53']={'sourceHash':SOURCE,'status':'diagnostic_not_independent_eyeballs','levels':LEVELS}
 result=pack(jj,bytes(binary));rj,rb=parse(result);assert rb[:len(b)]==b and rj['meshes'][0]==j['meshes'][0] and rj['animations'][:35]==j['animations'] and rj['skins']==j['skins'];out.mkdir(parents=True,exist_ok=True);dst=out/'jade-dragon-01-lid-overlay-v5.3.glb'
 with dst.open('xb') as h:h.write(result)
 report={'sourceHash':SOURCE,'assetHash':sha(result),'bytes':len(result),'clips':len(jj['animations']),'joints':len(ids),'originalMeshUnchanged':True,'sourceClipsUnchanged':35,'lidNodes':eyelids,'lidPrimitives':metrics,'addedTriangles':sum(r['triangles'] for r in metrics),'limits':['Fitted overlay remains above original eye geometry when closed; not independent eyeball or anatomically sculpted eyelids.','No full surface intersection/collision or PBR test.','Four piecewise target levels per lid mesh; not runtime IK allowlisted.']}
 (out/'lid-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2));np.savez(out/'lid-render-data.npz',**{f'{k}_{i}':v for i,r in enumerate(data) for k,v in r.items()})
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
