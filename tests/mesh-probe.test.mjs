import test from 'node:test';
import assert from 'node:assert/strict';
import {packGlb,parseGlb,reduceGlb,MASTER_HASH,sha256} from '../apps/pet-lab/src/mesh-probe-core.mjs';
function fixture(){
 const n=16,p=[],norm=[],uv=[],idx=[];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){p.push(x/(n-1),y/(n-1),0);norm.push(0,0,1);uv.push(x/(n-1),y/(n-1));}
 for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){const a=y*n+x;idx.push(a,a+1,a+n,a+1,a+n+1,a+n);}
 const arrays=[new Uint32Array(idx),new Float32Array(p),new Float32Array(uv),new Float32Array(norm),new Uint8Array([137,80,78,71])];
 const json={asset:{version:'2.0'},buffers:[{}],bufferViews:arrays.map((_,i)=>({buffer:0, ...(i<4?{target:i===0?34963:34962}:{})})),accessors:[{bufferView:1,componentType:5126,count:p.length/3,type:'VEC3'},{bufferView:2,componentType:5126,count:uv.length/2,type:'VEC2'},{bufferView:3,componentType:5126,count:norm.length/3,type:'VEC3'},{bufferView:0,componentType:5125,count:idx.length,type:'SCALAR'}],meshes:[{primitives:[{attributes:{POSITION:0,TEXCOORD_0:1,NORMAL:2},indices:3,mode:4}]}],images:[{bufferView:4,mimeType:'image/png'}],nodes:[{mesh:0}],scenes:[{nodes:[0]}],scene:0};
 return packGlb(json,arrays.map(a=>new Uint8Array(a.buffer)));
}
test('strict GLB parser rejects truncation',()=>{const b=fixture();assert.throws(()=>parseGlb(b.slice(0,-4)),/长度/);assert.equal(parseGlb(b).json.meshes.length,1);});
test('frozen input gate rejects any other GLB',async()=>{const b=fixture();assert.notEqual(await sha256(b),MASTER_HASH);await assert.rejects(reduceGlb(b,60),/SHA-256/);});
test('actual meshoptimizer WASM reduces synthetic plane, compacts vertices, preserves texture bytes, source immutable',async()=>{const b=fixture(),before=await sha256(b),src=parseGlb(b);const r=await reduceGlb(b,60,{verifyMaster:false});const out=parseGlb(r.buffer);assert.equal(await sha256(b),before);assert.ok(r.report.triangles<450);assert.ok(r.report.vertices<256);assert.equal(out.json.accessors[3].count,r.report.triangles*3);assert.deepEqual(out.getView(4),src.getView(4));assert.equal(r.report.outputHash,await sha256(r.buffer));assert.equal(r.report.status,'visual_probe_only');assert.equal(r.report.topology.triangles,r.report.triangles);assert.equal(r.report.topology.zeroAreaTriangles,0);});
