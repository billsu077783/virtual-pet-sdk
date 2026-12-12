import test from 'node:test';
import assert from 'node:assert/strict';
import {createPortableContactGeometry} from '../packages/pet-core/src/fmc/fmc161-contact-geometry.mjs';
function fixture(optimized=false){
 const bin=[],views=[],accessors=[];
 const addView=a=>{while(bin.length%4)bin.push(0);const off=bin.length;bin.push(...new Uint8Array(a.buffer,a.byteOffset,a.byteLength));views.push({buffer:0,byteOffset:off,byteLength:a.byteLength});return views.length-1};
 const add=(a,type,shape,count)=>{accessors.push({bufferView:addView(a),componentType:type,type:shape,count});return accessors.length-1};
 const pos=add(new Float32Array(120),5126,'VEC3',40),joints=add(new Uint16Array(160),5123,'VEC4',40),weights=add(Float32Array.from({length:160},(_,i)=>i%4===0?1:0),5126,'VEC4',40);
 const ibm=add(new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),5126,'MAT4',1);
 const rigid=add(new Float32Array([0,0,0]),5126,'VEC3',1);
 const indices=addView(new Uint8Array([0,1])),values=addView(new Float32Array([0,.02,0,0,-.01,0]));
 const sparse=accessors.length;accessors.push({componentType:5126,type:'VEC3',count:40,sparse:{count:2,indices:{bufferView:indices,componentType:5121},values:{bufferView:values}}});
 const zero=accessors.length;accessors.push({componentType:5126,type:'VEC3',count:40});
 while(bin.length%4)bin.push(0);
 const j={asset:{version:'2.0'},buffers:[{byteLength:bin.length}],bufferViews:views,accessors,nodes:[{name:'root',children:[1,2,3]},{name:'pelvis_probe'},{name:'dragon_mesh',mesh:0,skin:0},{name:'rigid',mesh:1}],skins:[{joints:[1],inverseBindMatrices:ibm}],meshes:[{primitives:[{attributes:{POSITION:pos,JOINTS_0:joints,WEIGHTS_0:weights},targets:optimized?Array.from({length:49},(_,i)=>({POSITION:i===29?sparse:zero})):[{POSITION:sparse},{POSITION:zero}]}]},{primitives:[{attributes:{POSITION:rigid}}]}]};
 const raw=Array.from(JSON.stringify(j),c=>c.charCodeAt(0));while(raw.length%4)raw.push(32);
 const out=new Uint8Array(28+raw.length+bin.length),d=new DataView(out.buffer);[0x46546c67,2,out.length,raw.length,0x4e4f534a].forEach((v,i)=>d.setUint32(i*4,v,true));out.set(raw,20);d.setUint32(20+raw.length,bin.length,true);d.setUint32(24+raw.length,0x004e4942,true);out.set(bin,28+raw.length);
 return out;
}
function check(create,fixture,assert){
 const measure=create(fixture()),names=['root','pelvis_probe','dragon_mesh','rigid'];
 const p={bones:Object.fromEntries(names.map(n=>[n,[0,0,0,1]])),translations:{root:[0,3,0],pelvis_probe:[0,2,0],dragon_mesh:[0,0,0],rigid:[0,-1,0]},scales:Object.fromEntries(names.map(n=>[n,[1,1,1]])),morphs:{dragon_mesh:[0,1]}};
 const q={...p,morphs:{dragon_mesh:[1,1]}},r=measure(p,q),near=(a,b)=>Math.abs(a-b)<1e-6;
 assert(measure.stats().vertexCount===41,'all vertices');assert(measure.stats().selectedCount===40,'torso selected');
 assert(r.reference.length===40&&r.reference.every(v=>v===5),'world skin transforms');
 assert(near(r.candidate[0],5.02)&&near(r.candidate[1],4.99)&&r.candidate.slice(2).every(v=>v===5),'sparse and implicit zero morph');
 assert(r.referenceMinimum===2&&r.candidateMinimum===2,'rigid mesh whole rig minimum');
 assert(measure(p,p).candidate.every(v=>v===5),'no mutation or residual');
}
test('portable sparse morph, skin and global support heights',()=>check(createPortableContactGeometry,fixture,assert.ok));

test('exact contact deltas, cache snapshot and fallback',()=>{
 const bytes=fixture(true),full=createPortableContactGeometry(bytes),fast=createPortableContactGeometry(bytes,{optimized:true});
 const names=['root','pelvis_probe','dragon_mesh','rigid'],p={bones:Object.fromEntries(names.map(n=>[n,[0,0,0,1]])),translations:{root:[0,3,0],pelvis_probe:[0,2,0],dragon_mesh:[0,0,0],rigid:[0,-1,0]},scales:Object.fromEntries(names.map(n=>[n,[1,1,1]])),morphs:{dragon_mesh:Array(49).fill(0)}};
 const q=structuredClone(p);q.morphs.dragon_mesh[29]=.975;
 function compare(a,b){for(const k of ['referenceMinimum','candidateMinimum'])assert.ok(Math.abs(a[k]-b[k])<1e-12);for(const k of ['reference','candidate']){assert.equal(a[k].length,b[k].length);assert.ok(a[k].every((v,i)=>Math.abs(v-b[k][i])<1e-12));}}
 compare(full(p,q),fast(p,q));assert.equal(fast.stats().referenceReads,41);assert.equal(fast.stats().candidateReads,2);
 q.morphs.dragon_mesh[29]=.5;compare(full(p,q),fast(p,q));assert.equal(fast.stats().cacheHit,true);assert.equal(fast.stats().referenceReads,0);
 compare(full(p,p),fast(p,p));assert.equal(fast.stats().candidateReads,0);
 p.translations.root[1]+=1;q.translations.root[1]+=1;compare(full(p,q),fast(p,q));assert.equal(fast.stats().cacheHit,false);
 q.translations.root[1]+=1;compare(full(p,q),fast(p,q));assert.equal(fast.stats().fullFallback,true);
 q.translations.root[1]=p.translations.root[1];q.morphs.dragon_mesh[0]=.5;compare(full(p,q),fast(p,q));assert.equal(fast.stats().fullFallback,true);
});
