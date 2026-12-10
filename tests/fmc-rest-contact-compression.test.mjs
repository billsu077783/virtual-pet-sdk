import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTACT_STATES,CONTACT_KEYS,CONTACT_PROFILES,sampleCompressionField,sampleRestContactEnvelope,advanceContactLoad,applyRestContactOverlay} from '../tools/assets/fmc-rest-contact-compression.mjs';
test('bounded contact field is monotone and fades to zero without flattening triangles by construction',()=>{
 for(const p of Object.values(CONTACT_PROFILES)){
  let prev=-Infinity;
  for(let i=0;i<=100;i++){
   const height=p.band*i/100,r=sampleCompressionField({height,...p,radial:[3,4]});
   assert.ok(r.heightGradient>0);assert.ok(Math.hypot(...r.lateral)<=.018+1e-12);
   assert.ok(height+r.normalCorrection>prev);prev=height+r.normalCorrection;
  }
  assert.equal(sampleCompressionField({height:p.band,...p}).normalCorrection,0);
 }
 assert.throws(()=>sampleCompressionField({height:0,depth:.1,band:.1,bulge:.1}));
});
test('contact envelope preserves holds and unloads before loading another posture',()=>{
 const states=['stand','crouch','straight',...CONTACT_STATES];
 for(const from of states)for(const to of states)for(const phase of [0,.125,.5,.875,1]){
  const a=sampleRestContactEnvelope({from,to,phase});
  const b=sampleRestContactEnvelope({from:to,to:from,phase:1-phase});
  assert.deepEqual(a,b);assert.ok(a.reduce((x,y)=>x+y,0)<=1);
  if(phase===0)assert.deepEqual(a,CONTACT_STATES.map(k=>Number(k===from)));
  if(phase===1)assert.deepEqual(a,CONTACT_STATES.map(k=>Number(k===to)));
 }
 assert.deepEqual(sampleRestContactEnvelope({from:'stand',to:'supine',phase:.25,hold:true}),[1,0,0]);
});
test('critical damping has frame-step consistency and bounded unloading',()=>{
 const start={amount:0,velocity:0,target:1,omega:12};
 const a=advanceContactLoad({...start,dt:.2});
 let b={amount:0,velocity:0};for(let i=0;i<20;i++)b=advanceContactLoad({...b,target:1,dt:.01,omega:12});
 assert.ok(Math.abs(a.amount-b.amount)<1e-12);assert.ok(Math.abs(a.velocity-b.velocity)<1e-12);
 let c={amount:1,velocity:0};
 for(let i=0;i<100;i++){const n=advanceContactLoad({...c,target:0,dt:.01});assert.ok(n.amount>=0&&n.amount<=c.amount);c=n;}
 assert.ok(c.amount<.001);
 assert.throws(()=>advanceContactLoad({...start,dt:-1}));
});
test('overlay preserves preexisting expression and pose correction ownership',()=>{
 const names=Array.from({length:32},(_,i)=>'key'+i);names[25]='FMC_breath';names.splice(26,6,'FMC_crouchSupport','FMC_straightRound','FMC65_supine_F2',...CONTACT_KEYS);
 const body=Array(32).fill(0);body[25]=.3;body[28]=1;
 const pose={translation:[0,0,0],morphs:{dragon_mesh:body,'lid_overlay_+1':[0,0,0,1]}};
 const saved=JSON.stringify(pose),a=applyRestContactOverlay({pose,bodyMorphNames:names,weights:[1,0,0]});
 assert.deepEqual(a.pose.morphs.dragon_mesh.slice(0,29),body.slice(0,29));assert.deepEqual(a.pose.morphs.dragon_mesh.slice(29),[1,0,0]);assert.equal(a.admitted,false);assert.equal(JSON.stringify(pose),saved);
 assert.throws(()=>applyRestContactOverlay({pose:a.pose,bodyMorphNames:names,weights:[0,0,0]}));
 assert.throws(()=>applyRestContactOverlay({pose,bodyMorphNames:names,weights:[1,1,0]}));
});
