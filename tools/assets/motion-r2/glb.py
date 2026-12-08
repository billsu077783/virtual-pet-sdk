import json,struct,hashlib
from pathlib import Path
import numpy as np

def parse(raw):
 assert raw[:4]==b'glTF' and struct.unpack_from('<I',raw,4)[0]==2 and struct.unpack_from('<I',raw,8)[0]==len(raw)
 n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);return j,raw[28+n:]
def pack(j,b):
 j['buffers'][0]['byteLength']=len(b);x=json.dumps(j,separators=(',',':'),ensure_ascii=True).encode();x+=b' '*(-len(x)%4);b+=b'\0'*(-len(b)%4);return struct.pack('<4sII I4s',b'glTF',2,28+len(x)+len(b),len(x),b'JSON')+x+struct.pack('<I4s',len(b),b'BIN\0')+b
def get(j,b,i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];dt=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1',5122:'<i2',5120:'i1'}[a['componentType']]);n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];return np.ndarray((a['count'],n),dt,buffer=b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',dt.itemsize*n),dt.itemsize)).copy()
def add(j,b,a,typ,component=5126,target=None,bounds=False):
 a=np.ascontiguousarray(a,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[component]);b.extend(b'\0'*(-len(b)%4));off=len(b);b.extend(a.tobytes());v={'buffer':0,'byteOffset':off,'byteLength':a.nbytes}
 if target:v['target']=target
 i=len(j['bufferViews']);j['bufferViews'].append(v);ac={'bufferView':i,'componentType':component,'count':len(a),'type':typ}
 if bounds:ac.update(min=a.min(0).reshape(-1).tolist(),max=a.max(0).reshape(-1).tolist())
 i=len(j['accessors']);j['accessors'].append(ac);return i

def sha(raw):return hashlib.sha256(raw).hexdigest()
