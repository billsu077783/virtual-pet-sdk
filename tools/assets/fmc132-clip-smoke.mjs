// Exact GLB channel sampling and binding smoke test. No geometry/renderer certification.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createFmcController,EXPRESSIONS} from "../../packages/pet-core/src/fmc/index.mjs";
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
let samples=0,active=0,protectedCount=0,weightChecks=0,boneChecks=0;
for(const [index,anim] of j.animations.entries()){
 const end=Math.max(...anim.samplers.map(s=>accessor(s.input).at(-1)));
 for(const f of [0,.5,1]){
  const base=basePose(anim,end*f),old=structuredClone(base);
  const c=createFmcController({autoBlink:false});c.setEmotion(EXPRESSIONS[(index+3)%EXPRESSIONS.length]);
  // Mode A: explicit preserve-all ownership, including all historical facial tracks.
  const pass=c.advance(.6,{contact:true,face:true,head:true,gaze:true,ear:true,breath:true});
  assert.deepEqual(binding.apply(base,pass),base);protectedCount++;
  // Mode B: deliberately request face overlay while preserving contact/body-owned channels.
  const contact=anim.name==="FMC70_regional_contact";
  const out=binding.apply(base,c.sample({contact,breath:true}));
  assert.deepEqual(base,old);assert.deepEqual(out.translations,base.translations);
  for(const [name,q] of Object.entries(base.bones)){
   if(!OWNED_BONES.includes(name)||(contact&&["head_probe","neck_probe","posX_ear","negX_ear"].includes(name))){assert.deepEqual(out.bones[name],q);boneChecks++;}
  }
  for(let i=0;i<49;i++)if(!faceIndices.has(i)){assert.equal(out.morphs.dragon_mesh[i],base.morphs.dragon_mesh[i]);weightChecks++;}
  assert.deepEqual(binding.apply(base,c.sample({contact,breath:true})),out);
  samples++;active++;
 }
}
console.log(JSON.stringify({clips:j.animations.length,samples,active,protectedCount,weightChecks,boneChecks},null,2));
