"""Local-only V6.0 candidate: refine V5.8 colors/geometry, bake shared facial presets."""
from prepare_eye_structure_v55 import *
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation
from PIL import Image
import io, sys
SRC='5a3441aee1f172d3ac37ff624b9e4065e411555af33e1c14ce85b2bc7fa2ab43'
def linear(c):return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def weights(t,n):
 q=np.zeros(n);v=np.clip(t,0,1)*n;i=min(n-1,int(v));a=v-i
 if i:q[i-1]=1-a
 q[i]+=a;return q

def run(src,preset,out):
 raw=src.read_bytes();assert sha(raw)==SRC;j,b=parse(raw);k=copy.deepcopy(j);buf=bytearray(b);cfg=json.loads(preset.read_text());nodes={n['name']:i for i,n in enumerate(j['nodes'])};ids=j['skins'][0]['joints'];ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);hp=np.linalg.inv(ib[ids.index(nodes['head_probe'])])[:3,3]
 def add(a,typ,ct,target=None,bounds=False):
  a=np.ascontiguousarray(a);buf.extend(b'\0'*(-len(buf)%4));off=len(buf);buf.extend(a.tobytes());v={'buffer':0,'byteOffset':off,'byteLength':a.nbytes}
  if target:v['target']=target
  vi=len(k['bufferViews']);k['bufferViews'].append(v);ac={'bufferView':vi,'componentType':ct,'count':len(a),'type':typ}
  if bounds:ac.update(min=a.min(0).reshape(-1).tolist(),max=a.max(0).reshape(-1).tolist())
  ix=len(k['accessors']);k['accessors'].append(ac);return ix
 def vec(a,bounds=False):return add(a.astype('<f4'),'VEC3',5126,34962,bounds)
 def teximage(i):
  im=j['bufferViews'][j['images'][i]['bufferView']];return np.asarray(Image.open(io.BytesIO(b[im.get('byteOffset',0):im.get('byteOffset',0)+im['byteLength']])).convert('RGB'))/255.
 tex=teximage(0);outer=j['meshes'][0]['primitives'][0];a=outer['attributes'];p=get(j,b,a['POSITION']);uv=get(j,b,a['TEXCOORD_0']);rgb=tex[np.clip((uv[:,1]*tex.shape[0]).astype(int),0,tex.shape[0]-1),np.clip((uv[:,0]*tex.shape[1]).astype(int),0,tex.shape[1]-1)];
 # Neighbouring actual skin samples, not iris or sclera: use outside the eye outline.
 def palette(sign,upper):
  s=sign*p[:,0];top=np.interp(s,X,TOP);bottom=np.interp(s,X,BOTTOM);mask=(s>.105)&(s<.39)&(p[:,2]>.49)&(p[:,2]<.77)
  mask &= ((p[:,1]>top+.017)&(p[:,1]<top+.075)) if upper else ((p[:,1]<bottom-.012)&(p[:,1]>bottom-.065))
  mask &= ((rgb[:,1]>rgb[:,0]*1.08)&(rgb[:,2]>rgb[:,0]*1.01)) if upper else (rgb[:,0]>.52)
  assert mask.sum()>10
  return cKDTree(p[mask,0,None]),rgb[mask]
 def sample(tree,colors,x):
  d,i=tree.query(x[:,None],k=min(16,len(colors)));w=1/(d+.004)**2;return (colors[i]*w[:,:,None]).sum(1)/w.sum(1)[:,None]
 mat=len(k['materials']);k['materials'].append({'name':'refined_skin_edge','pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.83},'doubleSided':True})
 color_stats=[]
 for side,sign in enumerate([1,-1]):
  mi=1+side;ci=4+2*side;upper=palette(sign,True);lower=palette(sign,False)
  pr=k['meshes'][ci]['primitives'][0];pos=get(j,b,pr['attributes']['POSITION'])+hp;tri=get(j,b,pr['indices']).reshape(-1,3);oldUV=get(j,b,pr['attributes']['TEXCOORD_0']);oldRGB=tex[np.clip((oldUV[:,1]*tex.shape[0]).astype(int),0,tex.shape[0]-1),np.clip((oldUV[:,0]*tex.shape[1]).astype(int),0,tex.shape[1]-1)]
  # Each ring quad consists of two triangles: outer/inner pattern follows V5.6 exporter.
  isInner=np.tile([False,False,True,False,True,True],len(pos)//6);assert len(isInner)==len(pos)
  s=sign*pos[:,0];top=np.interp(s,X,TOP);bottom=np.interp(s,X,BOTTOM);f=np.clip((pos[:,1]-bottom)/np.maximum(top-bottom,.01),0,1);f=f*f*(3-2*f)
  target=sample(*lower,pos[:,0])*(1-f[:,None])+sample(*upper,pos[:,0])*f[:,None]
  mix=np.where(isInner,.95,.15)[:,None];colors=(1-mix)*oldRGB+mix*target;pr['attributes'].pop('TEXCOORD_0');pr['attributes']['COLOR_0']=vec(linear(colors));pr['material']=mat
  for pi in (0,1):
   pr=k['meshes'][mi]['primitives'][pi];p0=get(j,b,pr['attributes']['POSITION'])+hp;old=get(j,b,pr['attributes']['COLOR_0']);pal=upper if pi==0 else lower;q=sample(*pal,p0[:,0]);q=.30*q+.70*np.median(pal[1],axis=0);t=np.repeat(np.linspace(0,1,11),49);assert len(t)==len(q)
   # Skin palette with subtle edge tint and thinner seam than V5.7.
   tint=np.array([.40,.34,.31]);blend=np.clip((t-.94)/.06,0,1)**2*.58;new=linear(q)*(1-blend[:,None])+linear(tint)*blend[:,None];new=.88*new+.12*old;pr['attributes']['COLOR_0']=vec(new);color_stats.append({'side':sign,'upper':pi==0,'meanLinearDelta':float(np.abs(new-old).mean())})
 # Refine tongue and enamel colors/roughness; geometry stays on original verified attachments.
 k['materials'][6]['pbrMetallicRoughness'].update(baseColorFactor=[.82,.75,.62,1],roughnessFactor=.48);k['materials'][7]['pbrMetallicRoughness'].update(baseColorFactor=[.56,.16,.20,1],roughnessFactor=.72)
 # Shared normalized expression definitions. Insert breakpoints at jaw/lid morph knots.
 def addclip(name,frames):
  f=np.array(frames,float);t=f[:,0];v=f[:,1:];assert v.shape[1]==9 and np.all(np.diff(t)>0) and t[0]==0 and t[-1]==1
  extra=[]
  for i in range(len(t)-1):
   for col,knots in ((0,[.5]),(1,[.25,.5,.75]),(2,[.25,.5,.75])):
    for knot in knots:
     if (v[i,col]-knot)*(v[i+1,col]-knot)<0:extra.append(t[i]+(knot-v[i,col])/(v[i+1,col]-v[i,col])*(t[i+1]-t[i]))
  ts=np.unique(np.r_[np.linspace(0,1,121),t,extra]);ts=np.unique(ts.astype('<f4')).astype(float);a=np.stack([np.interp(ts,t,v[:,i]) for i in range(9)],1);ti=add((ts*2).astype('<f4'),'SCALAR',5126,bounds=True);c={'name':'Face '+name,'samplers':[],'channels':[]}
  def track(node,path,data,typ):
   ix=add(data.astype('<f4'),typ,5126);i=len(c['samplers']);c['samplers'].append({'input':ti,'output':ix,'interpolation':'LINEAR'});c['channels'].append({'sampler':i,'target':{'node':node,'path':path}})
  def rotation(name,axis,deg):
   rv=np.zeros((len(ts),3));rv[:,axis]=np.deg2rad(deg);track(nodes[name],'rotation',Rotation.from_rotvec(rv).as_quat(),'VEC4')
  track(nodes['dragon_mesh'],'weights',np.array([weights(x,2) for x in a[:,0]]).ravel(),'SCALAR');rotation('jaw_probe',0,10*a[:,0]);
  for col,name in ((1,'lid_overlay_+1'),(2,'lid_overlay_-1')):track(nodes[name],'weights',np.array([weights(x,4) for x in a[:,col]]).ravel(),'SCALAR')
  qr=Rotation.from_euler('yx',np.c_[10*a[:,3],-7*a[:,4]],degrees=True).as_quat()
  for name in ('posX_eye_probe','negX_eye_probe'):track(nodes[name],'rotation',qr,'VEC4')
  for col,name,sign in ((5,'posX_ear',1),(6,'negX_ear',-1)):rotation(name,2,sign*np.where(a[:,col]>=0,8,12)*a[:,col])
  for name,limit in (('posX_mane',8),('negX_mane',8),('rear_mane',10)):rotation(name,1,limit*a[:,7])
  z=.004*a[:,8]*a[:,0];track(nodes['tongue'],'translation',np.c_[np.zeros(len(ts)),.35*z,z],'VEC3')
  k['animations'].append(c)
 for name,f in cfg['expressions'].items():addclip(name,f)
 k['buffers'][0]['byteLength']=len(buf);k['asset']['generator']='Virtual Pet M1-02 V6.0 face candidate';k['extras']['faceV60']={'sourceHash':SRC,'presetNames':list(cfg['expressions']),'status':'diagnostic_visual_pending'};res=pack(k,bytes(buf));q,rb=parse(res);assert rb[:len(b)]==b and q['animations'][:45]==j['animations'] and q['meshes'][0]==j['meshes'][0] and q['skins']==j['skins'] and q['images']==j['images'];assert all(q['meshes'][i]==j['meshes'][i] for i in [3,5,7,8,9,10,11]);
 report={'sourceHash':SRC,'assetHash':sha(res),'bytes':len(res),'joints':len(ids),'clips':len(q['animations']),'triangles':sum(q['accessors'][pr['indices']]['count']//3 for m in q['meshes'] for pr in m['primitives']),'colorRefinement':color_stats,'old45AnimationsUnchanged':True,'expressionClips':[{'name':c['name'],'channels':len(c['channels']),'samples':q['accessors'][c['samplers'][0]['input']]['count']} for c in q['animations'][45:]]}
 out.mkdir(exist_ok=True,parents=True);(out/'jade-dragon-01-face-v6.0.glb').write_bytes(res);(out/'face-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
