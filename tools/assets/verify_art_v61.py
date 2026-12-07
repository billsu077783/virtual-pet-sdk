"""Verify 51 actual serialized animations and the new art mesh; create visual comparison."""
from verify_face_v60 import *
from prepare_eye_spheres_v56 import RADII
SRC='fc58ca8a888f5044335fb6765e7f64ca5d2ac9633b38683eb6857d3861cbf4d5'
DEST='ecaa5ef07535f189851ff8befd1b6daa29b08a2e1d2bc71a83a71d69883b55d4'
def run(base,src,out):
 a,ab=parse(base.read_bytes());b,bb=parse(src.read_bytes());assert sha(base.read_bytes())==SRC and sha(src.read_bytes())==DEST
 assert a['animations']==b['animations'] and a['skins']==b['skins'] and a['nodes']==b['nodes'] and a['meshes'][0]==b['meshes'][0] and bb[:len(ab)]==ab
 # Preserve the unchanged body/eye transforms, all weights, and material maps outside the face.
 for i in range(3):assert a['images'][i]==b['images'][i]
 j,names,anim,pose=load(src);_,n0,a0,p0=load(base);rest=pose({});old=p0({});assert len(rest)==len(old)
 # Per-primitive indices and vertex counts unchanged; no new degeneracies in actual serialized samples.
 for r,s in zip(rest,old):assert r[0].shape==s[0].shape and np.array_equal(r[1],s[1]);
 counts=[];maxbody=0.
 for i,clip in enumerate(j['animations']):
  duration=max(float(get(b,bb,c['input']).max()) for c in clip['samplers']);minimum=float('inf');zero=0
  for t in np.linspace(0,duration,9):
   q=pose(anim(i,t));prior=p0(a0(i,t));maxbody=max(maxbody,float(np.abs(q[0][0]-prior[0][0]).max()),float(np.abs(q[1][0]-prior[1][0]).max()))
   for p,f,*_ in q:
    assert np.isfinite(p).all();ar=np.linalg.norm(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),axis=1);minimum=min(minimum,float(ar.min()));zero+=int((ar<=1e-12).sum())
  counts.append({'name':clip['name'],'samples':9,'zeroArea':zero,'minDoubleArea':minimum})
 assert maxbody==0 and not sum(c['zeroArea'] for c in counts)
 # Independently sample exact serialized lid morph vertex clearance and face area over the 16 intervals.
 clearance=[];minarea=[]
 ids=b['skins'][0]['joints'];ib=get(b,bb,b['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);hp=np.linalg.inv(ib[ids.index(5)])[:3,3]
 for side,mi in enumerate([1,2]):
  c=np.linalg.inv(ib[ids.index(29+side)])[:3,3]
  for pr in b['meshes'][mi]['primitives']:
   p=get(b,bb,pr['attributes']['POSITION']).astype(float);f=get(b,bb,pr['indices']).reshape(-1,3);sh=[p]+[p+get(b,bb,t['POSITION']) for t in pr['targets']]
   for A,B in zip(sh,sh[1:]):
    for t in np.linspace(0,1,33):
     q=A*(1-t)+B*t;minarea.append(geometry_metrics(q,f));clearance.append(float(np.linalg.norm(q+hp-c,axis=1).min()-RADII[side]))
 assert min(clearance)>0
 report={'sourceHash':SRC,'assetHash':DEST,'clips':counts,'clipSamples':459,'zeroArea':sum(c['zeroArea'] for c in counts),'bodyAndMouthShellMaxComponentDelta':maxbody,'lidMorphSamples':len(clearance),'minimumSerializedLidDoubleArea':min(minarea),'minimumSerializedLidVertexClearance':min(clearance),'limits':'CPU geometry and depth/color projection; no continuous triangle collision or real PBR/GLTFLoader acceptance.'};out.mkdir(exist_ok=True,parents=True);(out/'art-regression.json').write_text(json.dumps(report,indent=2));print(json.dumps({k:v for k,v in report.items() if k!='clips'},indent=2))
 poses=[('Neutral',0,0,0,0,0),('Blink',0,1,1,0,0),('Wink',0,1,0,0,0),('Call',1,0,0,0,0)];canvas=Image.new('RGB',(S*4,S*6+40),'white');d=ImageDraw.Draw(canvas)
 for i,(label,*_) in enumerate(poses):d.text((i*S+5,4),label,fill='black')
 for row,view in enumerate([0,-35,35]):
  for variant,(fn,nn) in enumerate([(p0,n0),(pose,names)]):
   y=40+(row*2+variant)*S;d.text((5,y-12),f'V6.{variant} | view {view:+d}',fill='black') if row==0 and variant==0 else None
   for col,(_,jaw,left,right,yaw,pitch) in enumerate(poses):
    rgb,_=render(fn(manual(nn,jaw,left,right,yaw,pitch)),view);im=Image.fromarray(rgb);draw=ImageDraw.Draw(im);draw.rectangle((0,0,118,15),fill='white');draw.text((3,2),f'V6.{variant} | {view:+d} deg',fill='black');canvas.paste(im,(col*S,y))
 canvas.save(out/'before-after-art.png')
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
