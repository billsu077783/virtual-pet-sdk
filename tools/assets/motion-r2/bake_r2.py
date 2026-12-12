"""Bake standard R2 probes from the same runtime solver, retaining all prior tracks."""
from glb import *
import sys

def run(src,frames,out):
 raw=src.read_bytes();assert sha(raw)=='7f0736c732c6b918e68d63002de49dc761e98d547d02635b756b249aadfd75d8';j,b=parse(raw);buf=bytearray(b);data=json.loads(frames.read_text());nodes={n['name']:i for i,n in enumerate(j['nodes'])};old=list(j['animations'])
 for clip in data['clips']:
  rr=clip['frames'];t=np.array([r['t']*clip['duration'] for r in rr],dtype='<f4');assert np.all(np.diff(t)>0);ti=add(j,buf,t,'SCALAR',bounds=True);a={'name':'R2 '+clip['mode'],'samplers':[],'channels':[]}
  def track(n,k,v,typ):
   i=len(a['samplers']);a['samplers'].append({'input':ti,'output':add(j,buf,np.array(v),typ),'interpolation':'LINEAR'});a['channels'].append({'sampler':i,'target':{'node':nodes[n],'path':k}})
  for name in rr[0]['rotations']:
   assert all(name in r['rotations'] for r in rr);track(name,'rotation',[r['rotations'][name] for r in rr],'VEC4')
  track('pelvis_probe','translation',[r['translation'] for r in rr],'VEC3');j['animations'].append(a)
 j['asset']['generator']='Virtual Pet M1-02 / Motion R2 integrated candidate';j['extras']['motionR2'].update(status='visual_review_candidate',bakedStyle='natural',bakedModes=[c['mode'] for c in data['clips']]);res=pack(j,bytes(buf));q,bb=parse(res);assert q['animations'][:len(old)]==old and bb[:len(b)]==b;out.parent.mkdir(exist_ok=True,parents=True);out.write_bytes(res);print(json.dumps({'assetHash':sha(res),'bytes':len(res),'joints':len(j['skins'][0]['joints']),'clips':len(j['animations']),'newClips':len(data['clips']),'newFrames':sum(len(c['frames']) for c in data['clips'])},indent=2))
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
