"""Restore exact R2 visual geometry, append only five R3 jump clips. No retopology."""
import struct,json,hashlib,copy,sys
from pathlib import Path
R2='808bd0aa677b62c493427d1fc0acc382995366d24074e4fd29d734e87438038a'
R3='0aee0162f4d5e11ddd3b5b50182abc44f86c1a2327f32e9569a4ab8f4206c133'
def read(path,expected):
 raw=Path(path).read_bytes();assert hashlib.sha256(raw).hexdigest()==expected
 assert raw[:4]==b'glTF' and struct.unpack_from('<I',raw,8)[0]==len(raw)
 n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);b=raw[28+n:];assert len(b)==j['buffers'][0]['byteLength'];return j,b
def pack(j,b):
 j['buffers'][0]['byteLength']=len(b);x=json.dumps(j,separators=(',',':'),ensure_ascii=True).encode();x+=b' '*(-len(x)%4);b+=b'\0'*(-len(b)%4);return struct.pack('<4sIII4s',b'glTF',2,28+len(x)+len(b),len(x),b'JSON')+x+struct.pack('<I4s',len(b),b'BIN\0')+b
def run(r2,r3,out):
 a,ab=read(r2,R2);c,cb=read(r3,R3);j=copy.deepcopy(a);b=bytearray(ab);am={};vm={}
 assert len(a['animations'])==76 and c['animations'][:76]==a['animations']
 def accessor(i):
  if i in am:return am[i]
  x=copy.deepcopy(c['accessors'][i]);assert 'sparse' not in x;v=x['bufferView']
  if v not in vm:
   bv=copy.deepcopy(c['bufferViews'][v]);assert bv['buffer']==0;start=bv.get('byteOffset',0);size=bv['byteLength'];b.extend(b'\0'*(-len(b)%4));bv['byteOffset']=len(b);b.extend(cb[start:start+size]);vm[v]=len(j['bufferViews']);j['bufferViews'].append(bv)
  x['bufferView']=vm[v];am[i]=len(j['accessors']);j['accessors'].append(x);return am[i]
 clips=c['animations'][76:81];assert [x['name'] for x in clips]==['R3 jump','R3 jump-forward','R3 hop','R3 walk-jump','R3 run-jump']
 for clip in clips:
  q=copy.deepcopy(clip)
  for ch in q['channels']:
   n=ch['target']['node'];assert n<len(a['nodes']) and a['nodes'][n]['name']==c['nodes'][n]['name'] and ch['target']['path'] in ('rotation','translation')
  for s in q['samplers']:
   for k in ['input','output']:s[k]=accessor(s[k])
  j['animations'].append(q)
 j['asset']['generator']='Virtual Pet Motion R2 visual restoration + five jump clips';j.setdefault('extras',{})['visualRestoration']={'sourceSHA':R2,'jumpSourceSHA':R3,'status':'visual_rollback_candidate_upper_rework_pending'}
 raw=pack(j,bytes(b));out=Path(out);out.write_bytes(raw);digest=hashlib.sha256(raw).hexdigest();v,vb=read(out,digest)
 for k in ['nodes','meshes','skins','materials','textures','images','samplers','scenes']:
  assert v.get(k)==a.get(k),k
 assert v['accessors'][:len(a['accessors'])]==a['accessors'] and v['bufferViews'][:len(a['bufferViews'])]==a['bufferViews'] and vb[:len(ab)]==ab and v['animations'][:76]==a['animations']
 for old,new in zip(clips,v['animations'][76:]):
  assert old['channels']==new['channels']
  for s,t in zip(old['samplers'],new['samplers']):
   for k in ['input','output']:
    x,y=c['accessors'][s[k]],v['accessors'][t[k]];assert {k:v for k,v in x.items() if k!='bufferView'}=={k:v for k,v in y.items() if k!='bufferView'};u,w=c['bufferViews'][x['bufferView']],v['bufferViews'][y['bufferView']];assert cb[u.get('byteOffset',0):u.get('byteOffset',0)+u['byteLength']]==vb[w.get('byteOffset',0):w.get('byteOffset',0)+w['byteLength']]
 report={'hash':digest,'bytes':len(raw),'joints':len(v['skins'][0]['joints']),'clips':len(v['animations']),'triangles':sum(v['accessors'][p['indices']]['count']//3 for m in v['meshes'] for p in m['primitives']),'unchangedR2VisualAndSkin':True,'originalClipsPreserved':76,'copiedJumpClips':5,'newAccessors':len(am),'newBufferViews':len(vm),'R6Rejected':True};print(json.dumps(report,indent=2));return report
if __name__=='__main__':run(*sys.argv[1:])
