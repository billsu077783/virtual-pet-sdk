import test from 'node:test';
import assert from 'node:assert/strict';
import {createGlbPoseSampler} from '../packages/pet-core/src/fmc/fmc161-glb-sampler.mjs';
function makeSamplerFixture(){
 const bytes=[],views=[],accessors=[];
 const add=(v,type)=>{
  const width={SCALAR:1,VEC3:3,VEC4:4}[type],buf=new ArrayBuffer(v.length*4),d=new DataView(buf);
  v.forEach((x,k)=>d.setFloat32(k*4,x,true));
  const offset=bytes.length;bytes.push(...new Uint8Array(buf));
  views.push({buffer:0,byteOffset:offset,byteLength:buf.byteLength});
  accessors.push({bufferView:views.length-1,componentType:5126,count:v.length/width,type,...(type==='SCALAR'&&v.length===2?{min:[Math.min(...v)],max:[Math.max(...v)]}:{})});
  return accessors.length-1;
 };
 const time=add([0,2],'SCALAR'),translation=add([0,0,0,2,4,6],'VEC3'),rotation=add([0,0,0,1,0,0,1,0],'VEC4'),scale=add([1,1,1,2,3,4],'VEC3');
 const cubic=add([0,0,2,0,1,0],'SCALAR'); // [in,value,out] per key, interval 2
 const j={asset:{version:'2.0'},buffers:[{byteLength:bytes.length}],bufferViews:views,accessors,nodes:[{name:'joint',translation:[7,0,0]},{name:'face',mesh:0,weights:[.25]}],meshes:[{primitives:[{attributes:{},targets:[{}]}]}],animations:[
 {name:'move',samplers:[{input:time,output:translation},{input:time,output:rotation},{input:time,output:scale,interpolation:'STEP'},{input:time,output:cubic,interpolation:'CUBICSPLINE'}],channels:[{sampler:0,target:{node:0,path:'translation'}},{sampler:1,target:{node:0,path:'rotation'}},{sampler:2,target:{node:0,path:'scale'}},{sampler:3,target:{node:1,path:'weights'}}]},
 {name:'reset',samplers:[{input:time,output:scale}],channels:[{sampler:0,target:{node:0,path:'scale'}}]}]};
 const pack=(json=j)=>{const raw=Array.from(JSON.stringify(json),x=>x.charCodeAt(0));while(raw.length%4)raw.push(32);const out=new Uint8Array(28+raw.length+bytes.length),d=new DataView(out.buffer);[0x46546c67,2,out.length,raw.length,0x4e4f534a].forEach((v,i)=>d.setUint32(i*4,v,true));out.set(raw,20);d.setUint32(20+raw.length,bytes.length,true);d.setUint32(24+raw.length,0x004e4942,true);out.set(bytes,28+raw.length);return out;};
 return {json:j,pack};
}
function exercise(create,fixture,assert){
 const {json,pack}=fixture(),s=create(pack());
 const near=(a,b)=>Math.abs(a-b)<1e-6,throws=fn=>{try{fn();return false}catch{return true}};
 let p=s.sample('move',1,false);
 assert(p.translations.joint.every((x,k)=>near(x,[1,2,3][k])),'linear translation');
 assert(near(p.bones.joint[2],Math.SQRT1_2)&&near(p.bones.joint[3],Math.SQRT1_2),'rotation slerp');
 assert(p.scales.joint.every(x=>x===1),'step');
 assert(near(p.morphs.face[0],1),'cubic hermite tangent scale');
 assert(s.sample('move',2,false).scales.joint[2]===4,'step endpoint');
 assert(s.sample('move',3,true).translations.joint[0]===1,'loop');
 p.morphs.face[0]=999;assert(near(s.sample('move',1).morphs.face[0],1),'snapshot independence');
 p=s.sample('reset',1);assert(p.translations.joint[0]===7&&p.morphs.face[0]===.25&&p.bones.joint[3]===1,'reset unkeyed channels');
 assert(throws(()=>s.sample('move',-1)),'invalid time');
 const bad=JSON.parse(JSON.stringify(json));bad.animations[0].channels.push(bad.animations[0].channels[0]);assert(throws(()=>create(pack(bad))),'duplicate channel');
 const sparse=JSON.parse(JSON.stringify(json));sparse.accessors[0].sparse={};assert(throws(()=>create(pack(sparse))),'reject unsupported sparse');
 const oob=JSON.parse(JSON.stringify(json));oob.bufferViews[0].byteLength=1;assert(throws(()=>create(pack(oob))),'bounds');
 s.dispose();s.dispose();assert(throws(()=>s.sample('move',0)),'disposed');
}
test('portable GLB sample and rejection',()=>exercise(createGlbPoseSampler,makeSamplerFixture,assert.ok));

test('identity matrix mesh with weights animation; reject arbitrary or animated TRS matrix',()=>{
 const {json,pack}=makeSamplerFixture();
 const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 json.nodes[1].matrix=identity.slice();
 const sampler=createGlbPoseSampler(pack());
 assert.equal(sampler.sample('move',1,false).morphs.face[0],1);
 assert.deepEqual(sampler.sample('move',1,false).translations.face,[0,0,0]);
 sampler.dispose();
 json.nodes[1].matrix[12]=1;assert.throws(()=>createGlbPoseSampler(pack()));
 json.nodes[1].matrix=identity.slice();json.nodes[1].translation=[0,0,0];assert.throws(()=>createGlbPoseSampler(pack()));delete json.nodes[1].translation;
 delete json.nodes[0].translation;json.nodes[0].matrix=identity.slice();assert.throws(()=>createGlbPoseSampler(pack()));
});
