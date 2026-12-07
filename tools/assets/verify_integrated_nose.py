"""Check integrated 56 clips against diagnostic V6.2; only intended nose deltas in six upgraded expressions."""
from verify_face_v60 import *
def run(base,src,out):
 j,names,anim,pose=load(src);old,_,a0,p0=load(base);k,b=parse(src.read_bytes());pr=k['meshes'][0]['primitives'][0];support=np.any(np.stack([np.any(get(k,b,t['POSITION'])!=0,axis=1) for t in pr['targets'][2:]]),axis=0);dmax=0.;outside=0.;zero=0;minimum=float('inf');count=0
 for i,c in enumerate(j['animations']):
  duration=max(float(get(k,b,s['input']).max()) for s in c['samplers']);num=3 if i<45 else 17
  for t in np.linspace(0,duration,num):
   ps=pose(anim(i,t));count+=1
   if i<51:
    prior=p0(a0(i,t));dmax=max(dmax,max(float(abs(a[0]-v[0]).max()) for a,v in zip(ps,prior))) if i<45 else dmax
    outside=max(outside,float(abs(ps[0][0][~support]-prior[0][0][~support]).max()),max(float(abs(a[0]-v[0]).max()) for a,v in zip(ps[1:],prior[1:])))
   for p,f,*_ in ps:
    a=np.linalg.norm(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),axis=1);minimum=min(minimum,float(a.min()));zero+=int((a<=1e-12).sum());assert np.isfinite(p).all()
 assert dmax==0 and outside==0 and zero==0
 frames=[('Neutral',pose({}))]+[(j['animations'][i]['name'],pose(anim(i,max(float(get(k,b,s['input']).max()) for s in j['animations'][i]['samplers'])*t))) for i,t in [(48,.25),(51,.5),(52,.25),(53,.44),(54,.6),(55,.57)]]
 canvas=Image.new('RGB',(S*len(frames),S*3+24),'white');draw=ImageDraw.Draw(canvas)
 for i,(name,_) in enumerate(frames):draw.text((i*S+5,4),name,fill='black')
 for row,view in enumerate([0,-35,35]):
  for i,(_,p) in enumerate(frames):
   im,_=render(p,view);canvas.paste(Image.fromarray(im),(i*S,row*S+24))
 canvas.save(out/'integrated-nose-projection.png');r={'samples':count,'unchanged45ClipsSamples':135,'upgradedSixSamples':102,'newFiveSamples':85,'unchangedClipMaxDelta':dmax,'outsideNoseSupportMaxDelta':outside,'zeroArea':zero,'minimumDoubleArea':minimum,'limits':'CPU discrete pose geometry and base-color/depth projection, not actual PBR or collision proof'};(out/'integrated-regression.json').write_text(json.dumps(r,indent=2));print(json.dumps(r,indent=2))
if __name__=='__main__':run(*map(Path,__import__('sys').argv[1:]))
