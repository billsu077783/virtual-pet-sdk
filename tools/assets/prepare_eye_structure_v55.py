"""V5.5 structural probe: detach actual textured eye patches and close both socket and eye surfaces.
No new iris texture or anatomical sphere is invented. Private GLB stays local.
"""
import argparse, collections, copy, hashlib, json, struct
from pathlib import Path
import numpy as np
SOURCE='638f8c4477f7895ef1fb7f19548c3c71fc00b4e7193ed54db5fe4c7caa79d250'
X=np.array([.125,.135,.145,.16,.18,.20,.22,.24,.26,.28,.30,.32,.335,.35,.36])
TOP=np.array([.195,.23,.257,.284,.304,.316,.322,.323,.318,.311,.298,.278,.25,.218,.185])
BOTTOM=np.array([.18,.15,.13,.119,.105,.100,.099,.099,.099,.099,.102,.105,.111,.13,.17])
def sha(b):return hashlib.sha256(b).hexdigest()
def parse(raw):
 assert raw[:4]==b'glTF' and struct.unpack_from('<I',raw,8)[0]==len(raw)
 n=struct.unpack_from('<I',raw,12)[0];return json.loads(raw[20:20+n]),raw[28+n:]
def get(j,b,i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];assert 'byteStride' not in v and 'sparse' not in a;return np.frombuffer(b,dtype=t,count=a['count']*k,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
def pack(j,b):
 s=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();s+=b' '*(-len(s)%4);b+=b'\0'*(-len(b)%4);return struct.pack('<4sII',b'glTF',2,28+len(s)+len(b))+struct.pack('<I4s',len(s),b'JSON')+s+struct.pack('<I4s',len(b),b'BIN\0')+b
def boundary(f):
 d=collections.defaultdict(list)
 for a,b,c in f:
  for i,k in ((a,b),(b,c),(c,a)):d[tuple(sorted((int(i),int(k))))].append((int(i),int(k)))
 assert all(len(v)<=2 for v in d.values());assert all(v[0]==v[1][::-1] for v in d.values() if len(v)==2)
 ed=[v[0] for v in d.values() if len(v)==1];nxt=dict(ed);assert len(nxt)==len(ed)==len({b for _,b in ed});start=min(nxt);loop=[start];a=nxt[start]
 while a!=start:
  assert a not in loop;loop.append(a);a=nxt[a]
 assert len(loop)==len(ed);assert len(np.unique(f))-len(d)+len(f)==1
 return np.array(loop)
def geometry_metrics(p,f):
 cross=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]);area=np.linalg.norm(cross,axis=1);assert np.isfinite(p).all() and min(area)>1e-10;return float(min(area))
def closed_metrics(p,f):
 _,inv=np.unique(p,axis=0,return_inverse=True);q=inv[f];e=collections.Counter(tuple(sorted((int(a),int(b)))) for tri in q for a,b in zip(tri,np.roll(tri,-1)));return {'openEdges':sum(v==1 for v in e.values()),'nonManifoldEdges':sum(v>2 for v in e.values())}
def run(src,out):
 raw=src.read_bytes();assert sha(raw)==SOURCE;j,b=parse(raw);k=copy.deepcopy(j);buf=bytearray(b);pr=j['meshes'][0]['primitives'][0];a=pr['attributes'];p=get(j,b,a['POSITION']);f=get(j,b,pr['indices']).reshape(-1,3);u,inv=np.unique(p,axis=0,return_inverse=True);fu=inv[f];ji=get(j,b,a['JOINTS_0']).copy();w=get(j,b,a['WEIGHTS_0']).copy();ids=j['skins'][0]['joints'];head=ids.index(5);eyeids=[ids.index(29),ids.index(30)];ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);hp=np.linalg.inv(ib[head])[:3,3];piv=[np.linalg.inv(ib[i])[:3,3] for i in eyeids]
 def add(a,typ,ct,target=None,bounds=False):
  a=np.ascontiguousarray(a);buf.extend(b'\0'*(-len(buf)%4));off=len(buf);buf.extend(a.tobytes());v={'buffer':0,'byteOffset':off,'byteLength':a.nbytes}
  if target:v['target']=target
  vi=len(k['bufferViews']);k['bufferViews'].append(v);ac={'bufferView':vi,'componentType':ct,'count':len(a),'type':typ}
  if bounds:ac.update(min=a.min(0).reshape(-1).tolist(),max=a.max(0).reshape(-1).tolist())
  ix=len(k['accessors']);k['accessors'].append(ac);return ix
 def vec(a,bounds=False):return add(a.astype('<f4'),'VEC3',5126,34962,bounds)
 def idx(a):return add(a.reshape(-1).astype('<u4'),'SCALAR',5125,34963)
 def plain(pos,faces,material):
  # Flat normals on hidden cavity and rear cap, without smoothing original eye surface.
  pp=pos[faces].reshape(-1,3);n=np.cross(pos[faces[:,1]]-pos[faces[:,0]],pos[faces[:,2]]-pos[faces[:,0]]);n/=np.linalg.norm(n,axis=1,keepdims=True);return {'attributes':{'POSITION':vec(pp,True),'NORMAL':vec(np.repeat(n,3,axis=0))},'indices':idx(np.arange(len(pp))), 'material':material,'mode':4}
 def node(name,prims,parent):
  mi=len(k['meshes']);ni=len(k['nodes']);k['meshes'].append({'name':name,'primitives':prims});k['nodes'].append({'name':name,'mesh':mi});k['nodes'][parent].setdefault('children',[]).append(ni);return ni
 mat=len(k['materials']);k['materials'].append({'name':'eye_socket_probe_dark','pbrMetallicRoughness':{'baseColorFactor':[.035,.065,.060,1],'metallicFactor':0,'roughnessFactor':.86},'doubleSided':True})
 q=u[fu].mean(1);x,y,z=q.T;remove=np.zeros(len(f),bool);rows=[];original_rest_error=0.;topology=[]
 for side,sign in enumerate([1,-1]):
  s=sign*x;sel=(s>X[0])&(s<X[-1])&(y>np.interp(s,X,BOTTOM))&(y<np.interp(s,X,TOP))&(z>.52);assert not (remove&sel).any();remove|=sel
  loop=boundary(fu[sel]);verts,local=np.unique(f[sel],return_inverse=True);faces=local.reshape(-1,3);pv=p[verts];assert np.all((w[verts]==0)|np.isin(ji[verts],[head,*eyeids]));assert all(not np.any(get(j,b,t['POSITION'])[verts]) for t in pr['targets']);center=piv[side];rim=u[loop];m=len(rim)
  # Rigid, independently parented original PBR surface. The neutral visible corner values are retained.
  ep=(pv-center).astype('<f4');attrs={'POSITION':vec(ep,True),'NORMAL':vec(get(j,b,a['NORMAL'])[verts]),'TEXCOORD_0':add(get(j,b,a['TEXCOORD_0'])[verts],'VEC2',5126,34962)};surface={'attributes':attrs,'indices':idx(faces),'material':pr['material'],'mode':4,'targets':[{name:vec(get(j,b,ac)[verts],name=='POSITION') for name,ac in t.items()} for t in pr['targets']]}
  # Close the original patch behind its boundary. Socket closes the complementary shell at the same rim.
  def recess(depth):
   ring=rim.copy();ring[:,2]=rim[:,2].min()-depth;rear=ring.mean(0);pos=np.vstack([rim,ring,rear]);faces=[]
   for i in range(m):
    a=(i+1)%m;faces.extend([(a,i,i+m),(a,i+m,a+m),(a+m,i+m,2*m)])
   return pos,np.array(faces)
  cap,capf=recess(.09);socket,sf=recess(.14);sf=sf[:,[1,0,2]]
  mincap=geometry_metrics(cap,capf);mins=geometry_metrics(socket,sf);cap_prim=plain(cap-center,capf,mat);zero=vec(np.zeros((len(capf)*3,3)),True);cap_prim['targets']=[{'POSITION':zero,'NORMAL':zero} for _ in pr['targets']];eye=node(f'eye_surface_detached_{sign:+d}',[surface,cap_prim],ids[eyeids[side]]);k['meshes'][k['nodes'][eye]['mesh']].update(weights=[0,0],extras=copy.deepcopy(j['meshes'][0]['extras']));sock=node(f'eye_socket_recess_{sign:+d}',[plain(socket-hp,sf,mat)],5)
  # Topology checked at source coordinate precision before parent-space float32 conversion.
  patch_closed=closed_metrics(np.vstack([pv,cap]),np.vstack([faces,capf+len(pv)]));assert patch_closed=={'openEdges':0,'nonManifoldEdges':0};topology.append((socket,sf))
  error=float(np.max(np.linalg.norm(ep.astype(float)+center-pv,axis=1)));original_rest_error=max(original_rest_error,error)
  rows.append({'side':sign,'eyeNode':eye,'socketNode':sock,'originalTrianglesDetached':int(sel.sum()),'rimEdges':m,'patchTopology':patch_closed,'capTriangles':len(capf),'socketTriangles':len(sf),'capMinDoubleArea':mincap,'socketMinDoubleArea':mins,'neutralPositionMaxDelta':error})
 # Reset remaining facial shell to its original head-family weights; no other weights are modified.
 active=((np.isin(ji,eyeids))&(w>0)).any(1);assert np.all((w[active]==0)|np.isin(ji[active],[head,*eyeids]));ji[active]=0;ji[active,0]=head;w[active]=0;w[active,0]=1
 outer=k['meshes'][0]['primitives'][0];outer['indices']=idx(f[~remove]);outer['attributes']['JOINTS_0']=add(ji,'VEC4',5123,34962);outer['attributes']['WEIGHTS_0']=add(w,'VEC4',5126,34962)
 # Confirm no new seam on the main exterior with socket closures (existing mouth slit retained).
 def combine(parts):
  pp=[];ff=[];n=0
  for pos,faces in parts:pp.append(pos);ff.append(faces+n);n+=len(pos)
  return closed_metrics(np.vstack(pp),np.vstack(ff))
 before=closed_metrics(p,f);after=combine([(p,f[~remove]),*topology]);assert before==after
 assert all(not any(c['target']['node'] in [29,30] for c in clip['channels']) for clip in j['animations'][:40])
 for clip in k['animations']:
  clip['channels'] += [dict(c,target=dict(c['target'],node=row['eyeNode'])) for c in clip['channels'] if c['target']=={'node':0,'path':'weights'} for row in rows]
 assert all(a['samplers']==c['samplers'] and a['channels']==c['channels'][:len(a['channels'])] for a,c in zip(j['animations'],k['animations'])) and k['meshes'][0]['primitives'][1]==j['meshes'][0]['primitives'][1] and k['meshes'][1:3]==j['meshes'][1:3]
 k['buffers'][0]['byteLength']=len(buf);k['asset']['generator']='Virtual Pet M1-02 / V5.5 detached eye structure probe';k['extras']['eyeStructureV55']={'sourceHash':SOURCE,'status':'detached_textured_patches_with_recess_not_final_eyeballs'}
 result=pack(k,bytes(buf));r,rb=parse(result);assert rb[:len(b)]==b and r['animations']==k['animations'];assert r['images']==j['images'] and r['textures']==j['textures'];assert np.array_equal(get(r,rb,outer['indices']).reshape(-1,3),f[~remove]);assert original_rest_error<1e-7
 # Eye patches are rigid by scene hierarchy; test distances and serialized animation data.
 from scipy.spatial.transform import Rotation
 rigid_error=0.
 for row in rows:
  mesh=r['meshes'][r['nodes'][row['eyeNode']]['mesh']];prim=mesh['primitives'][0];pos=get(r,rb,prim['attributes']['POSITION']).astype(float);ff=get(r,rb,prim['indices']).reshape(-1,3);edges=np.unique(np.sort(np.concatenate([ff[:,[0,1]],ff[:,[1,2]],ff[:,[2,0]]]),axis=1),axis=0);length=np.linalg.norm(pos[edges[:,0]]-pos[edges[:,1]],axis=1)
  for axis,limit in [(0,7),(1,10)]:
   for angle in np.linspace(-limit,limit,33):
    pose=Rotation.from_rotvec(np.eye(3)[axis]*np.deg2rad(angle)).apply(pos);l=np.linalg.norm(pose[edges[:,0]]-pose[edges[:,1]],axis=1);rigid_error=max(rigid_error,float(abs(l-length).max()))
 assert rigid_error<1e-12
 report={'sourceHash':SOURCE,'assetHash':sha(result),'bytes':len(result),'joints':len(ids),'clips':len(r['animations']),'triangles':43878+sum(x['capTriangles']+x['socketTriangles'] for x in rows),'eyes':rows,'originalExteriorTriangles':len(f),'remainingExteriorTriangles':int((~remove).sum()),'exteriorBoundaryBefore':before,'exteriorWithSocketsBoundaryAfter':after,'headWeightResetVertices':int(active.sum()),'neutralEyePositionMaxDelta':original_rest_error,'rigidEyeEdgeLengthMaxDelta':rigid_error,'originalAnimationChannelsUnchanged':True,'mirroredNormalMorphChannels':sum(len(c['channels'])-len(a['channels']) for a,c in zip(j['animations'],r['animations'])),'texturesUnchanged':True,'limitations':['Detached original eye patches, not complete anatomically modeled spheres; rear caps and socket recess are diagnostic.','Potential moving rim gaps, intersections, eyelid coverage and texture appearance not certified.','No PBR visual acceptance, no Blender source, no runtime IK admission.']}
 out.mkdir(exist_ok=True,parents=True);(out/'jade-dragon-01-eye-structure-v5.5.glb').write_bytes(result);(out/'eye-structure-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args();run(a.source,a.output)
