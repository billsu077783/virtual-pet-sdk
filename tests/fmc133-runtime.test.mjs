import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createFmcRuntime,createFmcBinding,resolveFmcOwnership,RIG_LAYOUT,OWNED_BONES,FMC128_SHA256} from "../packages/pet-core/src/fmc/index.mjs";
const flags=["face","head","gaze","ear","breath"];
for(let mask=0;mask<32;mask++)for(const contact of [false,true]){
 const body=Object.fromEntries(flags.map((k,i)=>[k,!!(mask&(1<<i))]));
 assert.deepEqual(resolveFmcOwnership(body,{contact}),{contact,...body});
}
for(const bad of [{contact:true},{face:1},{foo:false}])assert.throws(()=>resolveFmcOwnership(bad,{contact:false}));
assert.throws(()=>resolveFmcOwnership({},{}));
assert.throws(()=>resolveFmcOwnership({}, {contact:true,face:true}));
const base={bones:Object.fromEntries(OWNED_BONES.map(k=>[k,[0,0,0,1]])),morphs:Object.fromEntries(Object.entries(RIG_LAYOUT).map(([k,a])=>[k,a.map(()=>0)])),translations:{root:[0,0,0]}};
base.morphs.dragon_mesh[30]=.7;
const before=structuredClone(base);
const hasAsset=!!process.env.FMC_GLB;
const binding=hasAsset?await createFmcBinding(await readFile(process.env.FMC_GLB)):{assetSHA256:FMC128_SHA256,apply:(pose,frame)=>({pose,frame})};
let bodyCalls=0,physicsCalls=0,contact=false,bodyOwnership={};
let lastTime=-1;
const runtime=createFmcRuntime({binding,controllerOptions:{autoBlink:false},body:{sample(time){lastTime=time;bodyCalls++;return {pose:base,ownership:bodyOwnership};}},physics:{sample({time,motion}){assert.equal(time,lastTime);assert.equal(motion.pose,base);physicsCalls++;return {contact};}}});
runtime.setEmotion("clingy");let r=runtime.advance(.5);assert.equal(r.time,.5);assert.equal(bodyCalls,1);assert.equal(physicsCalls,1);assert.ok(r.expression.control.motion.head.some(x=>x!==0));
assert.deepEqual(base,before);
if(hasAsset){assert.equal(r.pose.morphs.dragon_mesh[30],.7);assert.deepEqual(r.pose.translations,base.translations);}
contact=true;r=runtime.advance(.1);assert.deepEqual(r.expression.control.motion.head,[0,0,0]);assert.equal(r.expression.control.motion.ear,0);assert.equal(r.expression.control.physiology.breath,0);
if(hasAsset)for(const k of ["head_probe","neck_probe","posX_ear","negX_ear"])assert.deepEqual(r.pose.bones[k],base.bones[k]);
bodyOwnership={face:true,head:true,gaze:true,ear:true,breath:true};r=runtime.sample();
if(hasAsset)assert.deepEqual(r.pose,base);
runtime.pause();const t=runtime.getClock().time;r=runtime.advance(10);assert.equal(r.time,t);assert.equal(lastTime,t);
runtime.resume();assert.equal(runtime.advance(.2).time,t+.2);
const checkpoint=runtime.getClock();assert.throws(()=>runtime.advance(-1));assert.deepEqual(runtime.getClock(),checkpoint);
bodyOwnership={contact:true};assert.throws(()=>runtime.advance(.2));assert.deepEqual(runtime.getClock(),checkpoint);
bodyOwnership={};contact=false;runtime.reset();assert.deepEqual(runtime.getClock(),{time:0,paused:false});assert.equal(runtime.sample().time,0);
assert.deepEqual(base,before);
console.log("FMC133: 64 ownership combinations, separation, clock, pause/reset and input rejection passed; exact binding:",hasAsset);
