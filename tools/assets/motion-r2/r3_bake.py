from glb import *
import sys
src=Path(sys.argv[1]);data=json.loads(Path(sys.argv[2]).read_text());out=Path(sys.argv[3]);raw=src.read_bytes();assert sha(raw)=='b0540a29a63c1f2849e179048853a3d829736ae6c920b92a7a43361575466424';j,b=parse(raw);buf=bytearray(b);nodes={n['name']:i for i,n in enumerate(j['nodes'])};old=list(j['animations']);assert len(old)==76
for clip in data['clips']:
 rr=clip['frames'];t=np.array([r['t']*clip['duration'] for r in rr],dtype='<f4');assert np.all(np.diff(t)>0);ti=add(j,buf,t,'SCALAR',bounds=True);a={'name':'R3 '+clip['mode'],'samplers':[],'channels':[]}
 def track(n,k,v,typ):
  i=len(a['samplers']);a['samplers'].append({'input':ti,'output':add(j,buf,np.array(v),typ),'interpolation':'LINEAR'});a['channels'].append({'sampler':i,'target':{'node':nodes[n],'path':k}})
 for name in rr[0]['rotations']:
  assert all(name in r['rotations'] for r in rr);track(name,'rotation',[r['rotations'][name] for r in rr],'VEC4')
 track('pelvis_probe','translation',[r['translation'] for r in rr],'VEC3');j['animations'].append(a)
j['asset']['generator']='Virtual Pet Motion R3 diagnostic';j['extras']['motionR3']={'sourceHash':'808bd0aa677b62c493427d1fc0acc382995366d24074e4fd29d734e87438038a','status':'jump_candidate_upper_experiment','newModes':[c['mode'] for c in data['clips']]};res=pack(j,bytes(buf));q,bb=parse(res);assert q['animations'][:len(old)]==old and bb[:len(b)]==b;out.write_bytes(res);print(json.dumps({'hash':sha(res),'bytes':len(res),'joints':len(j['skins'][0]['joints']),'clips':len(j['animations']),'newClips':len(data['clips']),'newFrames':sum(len(c['frames']) for c in data['clips'])},indent=2))
