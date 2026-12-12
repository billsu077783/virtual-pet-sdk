import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {admitPetAsset} from '../packages/pet-core/src/character/pet-contract.mjs';
// Two different small valid GLBs: intentionally NOT artistic pets or proof of GPU skinning.
// The existing portable sampler parses their actual named animation tracks.
const hash=b=>createHash('sha256').update(b).digest('hex');
const enc=x=>new TextEncoder().encode(JSON.stringify(x));
function fixture(kind){
 const cat=kind==='quadruped',names=cat?['CatRoot','CatHead','CatForeL','CatForeR','CatHindL','CatHindR','CatTail','CatFace']:['BirdRoot','BirdHead','BirdWingL','BirdWingR','BirdFace'];
 const face=names.at(-1),targets=cat?['CatSmile','CatBlink']:['BirdHappy','BirdBlink','BirdBeak'];
 // Buffer layout: 3 POSITION vec3 (36B), morph delta (36B), times 8B, rotations 32B.
 const bin=new Uint8Array(112),view=new DataView(bin.buffer);
 [0,0,0,1,0,0,0,1,0].forEach((x,i)=>view.setFloat32(i*4,x,true));
 view.setFloat32(76,1,true);view.setFloat32(92,1,true);view.setFloat32(108,1,true);
 const j={asset:{version:'2.0'},buffers:[{byteLength:bin.length}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:36},{buffer:0,byteOffset:72,byteLength:8},{buffer:0,byteOffset:80,byteLength:32}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]},{bufferView:1,componentType:5126,count:3,type:'VEC3'},{bufferView:2,componentType:5126,count:2,type:'SCALAR',min:[0],max:[1]},{bufferView:3,componentType:5126,count:2,type:'VEC4'}],nodes:names.map(name=>({name})),meshes:[{extras:{targetNames:targets},primitives:[{attributes:{POSITION:0},targets:targets.map(()=>({POSITION:1}))}]}],scenes:[{nodes:[0]}],scene:0,animations:['rest_'+kind,'move_'+kind].map(name=>({name,samplers:[{input:2,output:3}],channels:[{sampler:0,target:{node:1,path:'rotation'}}]}))};
 j.nodes[0].children=names.slice(1).map((_,i)=>i+1);j.nodes.at(-1).mesh=0;
 const raw=enc(j),size=(raw.length+3)&~3,glb=new Uint8Array(28+size+bin.length),d=new DataView(glb.buffer);
 for(const [o,x] of [[0,0x46546c67],[4,2],[8,glb.length],[12,size],[16,0x4e4f534a],[20+size,bin.length],[24+size,0x004e4942]])d.setUint32(o,x,true);
 glb.fill(32,20,20+size);glb.set(raw,20);glb.set(bin,28+size);
 const manifest={schemaVersion:1,id:kind,revision:'1',archetype:kind,asset:{bytes:glb.length,sha256:hash(glb)},rig:{roles:{root:names[0],head:names[1],...(cat?{tail:'CatTail'}:{wingLeft:'BirdWingL'})}},motions:{idle:{clip:'rest_'+kind,loop:true},walk:{clip:'move_'+kind,loop:true}},channels:{smile:{node:face,target:targets[0],min:0,max:1}},emotions:{neutral:{smile:0},happy:{smile:.8}},physics:cat?{tail:{roles:['tail'],maxDegrees:30}}:{},sockets:{head:names[1]}};
 return {glb,manifest};
}
async function admit(x){const m=enc(x.manifest);return admitPetAsset(m,x.glb,{trustedManifestSHA256:hash(m)});}
test('one contract admits differing actual GLB layouts without FMC144 constants',async()=>{
 const a=await admit(fixture('quadruped')),b=await admit(fixture('winged'));
 assert.equal(a.layout.width,131);assert.equal(b.layout.width,84);
 assert.equal(a.channels.smile.index,0);assert.equal(b.channels.smile.index,0);
 assert.ok(a.declaredCommands.includes('physics.tailImpulse'));assert.ok(!b.declaredCommands.includes('physics.tailImpulse'));
 assert.ok(a.declaredCommands.includes('emotion.happy')&&b.declaredCommands.includes('emotion.happy'));
 assert.equal(a.runtimeIntegrated,false);assert.ok(Object.isFrozen(a.manifest.motions));
});
test('reject untrusted manifest, modified GLB, missing clip and mapping errors',async()=>{
 const a=fixture('quadruped'),m=enc(a.manifest);
 await assert.rejects(admitPetAsset(m,a.glb,{trustedManifestSHA256:'0'.repeat(64)}),/manifest SHA mismatch/);
 a.glb[a.glb.length-1]^=1;await assert.rejects(admit(a),/GLB SHA mismatch/);
 const b=fixture('winged');b.manifest.motions.walk.clip='missing';await assert.rejects(admit(b),/motion clip/);
 const c=fixture('winged');c.manifest.channels.smile.target='missing';await assert.rejects(admit(c),/channel mapping/);
 const e=fixture('winged');e.manifest.physics.tail={roles:['tail'],maxDegrees:30};await assert.rejects(admit(e),/tail mapping/);
});
