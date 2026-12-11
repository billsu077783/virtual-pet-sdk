// Exact GLB channel sampling and binding smoke test. No geometry/renderer certification.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createFmcRuntime,EXPRESSIONS} from "../../packages/pet-core/src/fmc/index.mjs";
import {createFmcBinding,RIG_LAYOUT,OWNED_BONES} from "../../packages/pet-core/src/fmc/index.mjs";
const bytes=await readFile(process.argv[2]),binding=await createFmcBinding(bytes);
const jsonLen=bytes.readUInt32LE(12),j=JSON.parse(bytes.toString("utf8",20,20+jsonLen)),bin=28+jsonLen;
const cache=new Map();
function accessor(i){
 if(cache.has(i))return cache.get(i);
 const a=j.accessors[i],v=j.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3,VEC4:4}[a.type];
 assert.equal(a.componentType,5126);assert.ok(n&&!a.sparse);
 const offset=bin+(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??4*n;
 const out=Array.from({length:a.count*n},(_,i)=>bytes.readFloatLE(offset+Math.floor(i/n)*stride+4*(i%n)));
 cache.set(i,out);return out;
}
const norm=q=>{const n=Math.hypot(...q);assert.ok(n>0);return q.map(x=>x/n);};
function slerp(a,b,t){
 a=norm(a);b=norm(b);let d=a.reduce((s,x,i)=>s+x*b[i],0);
 if(d<0){b=b.map(x=>-x);d=-d;}
 if(d>.9995)return norm(a.map((x,i)=>x+(b[i]-x)*t));
 const theta=Math.acos(Math.max(-1,Math.min(1,d))),s=Math.sin(theta);
 return a.map((x,i)=>(Math.sin((1-t)*theta)*x+Math.sin(t*theta)*b[i])/s);
}
function channelValue(anim,ch,t){
 const s=anim.samplers[ch.sampler];assert.equal(s.interpolation??"LINEAR","LINEAR");
 const x=accessor(s.input),y=accessor(s.output),n=y.length/x.length;
 assert.ok(Number.isInteger(n)&&n>0);
 let l=0,h=x.length-1;
 if(t<=x[0])return y.slice(0,n);
 if(t>=x[h])return y.slice(h*n,(h+1)*n);
 while(h-l>1){const m=(l+h)>>1;if(x[m]<=t)l=m;else h=m;}
 const a=y.slice(l*n,(l+1)*n),b=y.slice(h*n,(h+1)*n),u=(t-x[l])/(x[h]-x[l]);
 return ch.target.path==="rotation"?slerp(a,b,u):a.map((v,i)=>v+(b[i]-v)*u);
}
const faceIndices=new Set([0,1,2,3,4,7,8,9,10,11,12,13,14,15,16,17,18,19,20,42,43,44,45,46,47,48]);
function basePose(anim,t){
 const p={bones:{},morphs:{},translations:{}};
 for(const node of j.nodes){
  p.bones[node.name]=node.rotation??[0,0,0,1];
  p.translations[node.name]=node.translation??[0,0,0];
  if(RIG_LAYOUT[node.name])p.morphs[node.name]=node.weights??j.meshes[node.mesh].weights??RIG_LAYOUT[node.name].map(()=>0);
 }
 for(const ch of anim.channels){
  const name=j.nodes[ch.target.node].name,v=channelValue(anim,ch,t);
  if(ch.target.path==="rotation")p.bones[name]=v;
  else if(ch.target.path==="translation")p.translations[name]=v;
  else if(ch.target.path==="weights"&&RIG_LAYOUT[name])p.morphs[name]=v;
 }
 return p;
}
import {authoredSupport,CONTACT_INDICES} from "../../packages/pet-core/src/fmc/fmc136-support.mjs";
const clip=j.animations.find(a=>a.name==="FMC70_regional_contact");
const times=accessor(clip.samplers[clip.channels.find(c=>c.target.node===0&&c.target.path==="weights").sampler].input);
const points=times.flatMap((v,i)=>i===times.length-1?[v]:[v,(v+times[i+1])/2]);
let samples=0,checks=0,active=0;const geometrySamples=[];
for(const t of points){
 const base=basePose(clip,t),orig=structuredClone(base);
 for(const scale of [0,.25,.5,.75,1]){
  const {motion,physics}=authoredSupport({pose:base,ownership:{face:true,head:true,gaze:true,ear:true,breath:true}},scale);
  const runtime=createFmcRuntime({binding,body:{sample:()=>motion},physics:{sample:()=>physics},controllerOptions:{autoBlink:false}});
  const out=runtime.sample().pose;
  assert.deepEqual(base,orig);assert.deepEqual(out.bones,base.bones);assert.deepEqual(out.translations,base.translations);
  for(let i=0;i<49;i++){const expect=CONTACT_INDICES.includes(i)?base.morphs.dragon_mesh[i]*scale:base.morphs.dragon_mesh[i];assert.equal(out.morphs.dragon_mesh[i],expect);checks++;}
  if(scale===1)assert.deepEqual(out,base);
  assert.deepEqual(runtime.sample().pose,out);
  if(physics.pressure!==undefined)active++;
  samples++;
 }
}
for(const t of [5,8.75,12.5]){
 const base=basePose(clip,t);
 for(const scale of [0,.25,.5,.75,1]){
  const {motion,physics}=authoredSupport({pose:base,ownership:{face:true,head:true,gaze:true,ear:true,breath:true}},scale);
  const runtime=createFmcRuntime({binding,body:{sample:()=>motion},physics:{sample:()=>physics}});
  geometrySamples.push({t,scale,weights:runtime.sample().pose.morphs.dragon_mesh});
 }
}
if(process.argv[3]){const {writeFile}=await import("node:fs/promises");await writeFile(process.argv[3],JSON.stringify(geometrySamples));}
console.log(JSON.stringify({keyframes:times.length,points:points.length,samples,checks,active,scope:"actual serialized track replay"}));
