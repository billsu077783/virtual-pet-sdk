"""Repair the single verified coincident opposed-face pair in Jade Dragon 40K.
Requires NumPy; no network or Blender. Only accepts the exact accepted input.
Run: python cleanup_40k.py <accepted-40k.glb> <new-clean.glb>
"""
import argparse
import copy
import hashlib
import json
import struct
from pathlib import Path

import numpy as np

SOURCE = 'a1fd949a38e2c3557619c53074eb8be338ecff0c750112345b38d535be7c4344'
EXPECTED = '8c346f86084de9fbd60ec9a480dbd82d303f6d015447457b28af781a6c1ceae2'
REMOVED = [13942, 14082]


def require(ok, message):
    if not ok:
        raise ValueError(message)


def parse(data):
    require(struct.unpack_from('<4sII', data) == (b'glTF', 2, len(data)), 'Invalid GLB header')
    size, tag = struct.unpack_from('<I4s', data, 12)
    require(tag == b'JSON', 'Invalid JSON chunk')
    doc = json.loads(data[20:20+size])
    length, tag = struct.unpack_from('<I4s', data, 20+size)
    require(tag == b'BIN\0' and 28+size+length == len(data), 'Invalid BIN chunk')
    binary = memoryview(data)[28+size:]
    def view(i):
        v = doc['bufferViews'][i]
        offset = v.get('byteOffset', 0)
        require(v['buffer'] == 0 and 0 <= offset <= offset+v['byteLength'] <= len(binary), 'Invalid view')
        return binary[offset:offset+v['byteLength']]
    def accessor(i):
        a = doc['accessors'][i]
        require('byteStride' not in doc['bufferViews'][a['bufferView']], 'Interleaved buffer unsupported')
        dtype = {5126:'<f4',5125:'<u4'}[a['componentType']]
        columns = {'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
        return np.frombuffer(view(a['bufferView']), dtype=dtype, count=a['count']*columns, offset=a.get('byteOffset',0)).reshape(-1,columns)
    return doc, view, accessor


def cleanup(data):
    require(hashlib.sha256(data).hexdigest() == SOURCE, 'Not the accepted 40K asset')
    j, v, a = parse(data)
    primitive = j['meshes'][0]['primitives'][0]
    at = primitive['attributes']
    pos, normal, uv = [a(at[key]) for key in ('POSITION','NORMAL','TEXCOORD_0')]
    f = a(primitive['indices']).reshape(-1,3)
    _, ids = np.unique(pos, axis=0, return_inverse=True)
    wf = ids[f]
    _, inv, counts = np.unique(np.sort(wf,axis=1),axis=0,return_inverse=True,return_counts=True)
    dup = np.flatnonzero(counts[inv]>1)
    require(dup.tolist() == REMOVED and np.array_equal(wf[dup[0]],wf[dup[1]][[1,0,2]]), 'Verified pair mismatch')
    used, remap = np.unique(np.delete(f,dup,axis=0),return_inverse=True)
    nf = remap.reshape(-1,3).astype('<u4')
    out = copy.deepcopy(j)
    views = [bytes(v(i)) for i in range(len(j['bufferViews']))]
    for ai, arr in [(at['POSITION'],pos[used]),(at['NORMAL'],normal[used]),(at['TEXCOORD_0'],uv[used]),(primitive['indices'],nf)]:
        ac = out['accessors'][ai]
        views[ac['bufferView']] = arr.tobytes()
        ac['byteOffset'] = 0
        ac['count'] = len(arr) if ai != primitive['indices'] else arr.size
        ac.pop('min',None)
        ac.pop('max',None)
        if ai == at['POSITION']:
            ac.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
    out['asset']['generator'] = 'Virtual Pet M1-02 / minimal opposed-face cleanup v1'
    out['extras']['topologyCleanup'] = {'sourceHash':SOURCE,'removedSourceFaceIndices':REMOVED,'method':'remove verified opposite-winding coincident triangle pair; compact unused vertices only','actualTriangles':len(nf),'status':'static_cleanup_candidate'}
    binary = bytearray()
    for i, raw in enumerate(views):
        out['bufferViews'][i].update(byteOffset=len(binary),byteLength=len(raw))
        binary.extend(raw)
        binary.extend(b'\0'*((-len(raw))%4))
    out['buffers'][0]['byteLength'] = len(binary)
    raw = json.dumps(out,separators=(',',':'),ensure_ascii=False).encode()
    raw += b' '*((-len(raw))%4)
    result = struct.pack('<4sII',b'glTF',2,28+len(raw)+len(binary))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(binary),b'BIN\0')+binary
    require(hashlib.sha256(result).hexdigest()==EXPECTED,'Unexpected output hash; do not publish')
    rj, rv, ra = parse(result)
    require(rj['materials']==j['materials'] and rj['nodes']==j['nodes'],'Material or transforms changed')
    require(all(bytes(rv(im['bufferView']))==bytes(v(im['bufferView'])) for im in j['images']),'Texture bytes changed')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    args = parser.parse_args()
    result = cleanup(args.source.read_bytes())
    with args.output.open('xb') as f:
        f.write(result)
    print(EXPECTED)
