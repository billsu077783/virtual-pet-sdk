import test from 'node:test';
import assert from 'node:assert/strict';
import {resolvePose} from '../packages/pet-core/src/fmc01-contract.mjs';
import {TAIL_ASSET,TAIL_JOINTS,TAIL_CHANNELS,TAIL_MOTIONS,sampleTailPose,sampleTailSweep,sampleTailMotion,composeTailPose,createTailPlayer} from '../packages/pet-core/src/fmc01-tail.mjs';
const asset=TAIL_ASSET;
const qdistance=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])));
const qangle=(a,b)=>4*Math.asin(Math.min(1,qdistance(a,b)/2))*180/Math.PI;
const neutral=sampleTailPose({asset}).rotations;
test('all twelve isolated axes cover both raw probe limits and return to neutral',()=>{
 assert.equal(TAIL_CHANNELS.length,12);
 for(const channel of TAIL_CHANNELS){
  const joint=channel.slice(0,-2);
  let prior;
  for(let i=0;i<=256;i++){
   const r=sampleTailSweep({asset,channel,phase:i/256});
   if(i===64)assert.equal(r.controls[channel],90);
   if(i===192)assert.equal(r.controls[channel],-90);
   if(i%128===0)assert.equal(r.controls[channel],0);
   for(const n of TAIL_JOINTS){
    assert.ok(Math.abs(Math.hypot(...r.rotations[n])-1)<1e-9);
    if(n!==joint)assert.ok(qdistance(r.rotations[n],neutral[n])<1e-10);
    if(prior)assert.ok(qangle(r.rotations[n],prior[n])<2.2);
   }
   prior=r.rotations;
  }
 }
});
test('six coordinated diagnostic motions are finite, continuous and neutral at endpoints',()=>{
 for(const id of TAIL_MOTIONS)for(const intensity of [0,.5,1])for(const side of ['posX','negX']){
  let prior;
  for(let i=0;i<=128;i++){
   const r=sampleTailMotion({asset,id,intensity,side,phase:i/128});
   for(const n of TAIL_JOINTS){
    assert.ok(Math.abs(Math.hypot(...r.rotations[n])-1)<1e-9);
    if(i===0||i===128||intensity===0)assert.ok(qdistance(r.rotations[n],neutral[n])<1e-10);
    if(prior)assert.ok(qangle(r.rotations[n],prior[n])<10);
    if(id==='tip-flick'&&n!=='tail_tip')assert.ok(qdistance(r.rotations[n],neutral[n])<1e-10);
   }
   prior=r.rotations;
  }
 }
});
test('tail composition preserves all non-tail channels, including pelvis and facial morphs',()=>{
 const base={...resolvePose({'head.yaw':21,'tail_base.y':12,'face.jaw':.4,'extra.breath':.7,'extra.posX_paw':.4},'integrated'),pelvisOffset:[0,.1,.3]};
 const before=JSON.stringify(base);
 const rotations=sampleTailPose({asset,angles:{'tail_base.x':65,'tail_mid.y':-70,'tail_bend.z':45,'tail_tip.x':90}}).rotations;
 for(const mode of ['replace','offset'])for(const weight of [0,.25,.5,.75,1]){
  const p=composeTailPose(base,rotations,{asset,mode,weight});
  for(const [n,q] of Object.entries(base.rotations))if(!TAIL_JOINTS.includes(n))assert.deepEqual(p.rotations[n],q);
  for(const key of ['translation','rootYaw','morphs','tongue','pelvisOffset'])assert.deepEqual(p[key],base[key]);
  if(weight===0)assert.equal(p,base);
  if(weight===1&&mode==='replace')for(const n of TAIL_JOINTS)assert.ok(qdistance(p.rotations[n],rotations[n])<1e-10);
 }
 assert.equal(JSON.stringify(base),before);
});
test('tail offset player can interrupt, pause, resume, fade out and reproduce frame steps',()=>{
 const a=createTailPlayer({asset}),b=createTailPlayer({asset});
 const angles={'tail_base.x':90,'tail_mid.y':-70,'tail_bend.z':60,'tail_tip.y':80};
 a.set(angles);b.set(angles);
 a.advance(.125);for(let i=0;i<15;i++)b.advance(1/120);
 for(const n of TAIL_JOINTS)assert.ok(qdistance(a.frame()[n],b.frame()[n])<1e-10);
 const old=a.frame();a.set({'tail_tip.x':-90});
 for(const n of TAIL_JOINTS)assert.ok(qdistance(a.frame()[n],old[n])<1e-10);
 a.pause();const frozen=a.frame();a.advance(4);assert.deepEqual(a.frame(),frozen);a.resume();a.advance(.25);
 const before=a.frame();a.stop();assert.deepEqual(a.frame(),before);a.advance(.25);
 const base=resolvePose({'tail_base.x':19},'integrated');assert.equal(a.apply(base),base);assert.equal(a.state().active,false);
 b.clear();assert.equal(b.apply(base),base);
});
test('invalid or mismatched asset and excess angle requests fail closed',()=>{
 for(const bad of [{...asset,bytes:1},{...asset,sha256:'bad'},undefined])assert.throws(()=>sampleTailPose({asset:bad}));
 for(const angles of [{'tail_base.x':91},{'tail_tip.y':NaN},{'head.yaw':10},null])assert.throws(()=>sampleTailPose({asset,angles}));
 assert.throws(()=>sampleTailSweep({asset,channel:'tail_tip.x',phase:1.1}));
 assert.throws(()=>sampleTailMotion({asset,id:'fake',phase:.5}));
 assert.throws(()=>createTailPlayer({asset,transitionSeconds:0}));
});
