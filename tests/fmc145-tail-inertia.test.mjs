import assert from 'node:assert/strict';
import {TAIL_BONES,tailInertiaEligible,tailImpulseEnvelope,createTailInertia} from '../packages/pet-core/src/fmc/fmc145-tail-inertia.mjs';
const base={bones:{...Object.fromEntries(TAIL_BONES.map(n=>[n,[0,0,0,1]])),head:[0,0,0,1]},morphs:{body:[.7]},translations:{root:[0,0,0]}};
const old=structuredClone(base);let count=0;
for(const strength of [-1,-.5,.1,.5,1])for(const rate of [30,60,120]){
 const t=createTailInertia();assert.equal(t.request(strength,0),false);assert.equal(t.apply(base,0,true),base);assert.equal(t.request(strength,0),true);assert.equal(t.request(strength,0),false);
 for(let i=0;i<=rate*2;i++){
  const time=i/rate,out=t.apply(base,time,true);assert.deepEqual(base,old);assert.equal(out.morphs,base.morphs);assert.equal(out.translations,base.translations);assert.equal(out.bones.head,base.bones.head);
  for(let j=0;j<4;j++){const q=out.bones[TAIL_BONES[j]];assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);assert.ok(Math.abs(q[1])<=Math.sin((j+1)*Math.PI/360)+1e-12);}
  assert.deepEqual(t.apply(base,time,true),out);count++;
 }
 assert.equal(t.apply(base,2,true),base);assert.equal(t.request(strength,2,true),false);assert.equal(t.request(strength,2),true);assert.equal(t.apply(base,2.24,false),base);assert.equal(t.apply(base,2.3,true),base);
}
assert.equal(tailImpulseEnvelope(0),0);assert.equal(tailImpulseEnvelope(.24),1);assert.equal(tailImpulseEnvelope(1.44),0);
assert.equal(tailInertiaEligible({name:'FMC119_Idle_D'},false),true);assert.equal(tailInertiaEligible({name:'R2 walk'},false),true);
for(const name of ['R2 run','R3 jump','Tail wag 1','FMC70_regional_contact'])assert.equal(tailInertiaEligible({name},false),false);
assert.equal(tailInertiaEligible({name:'R2 walk',transitioning:true},false),false);assert.equal(tailInertiaEligible({name:'FMC119_Idle_D',posture:'sit'},false),false);assert.equal(tailInertiaEligible({name:'R2 walk'},true),false);
const a=createTailInertia();assert.throws(()=>a.request(1.1,0));assert.throws(()=>a.request(NaN,0));a.apply(base,0,true);a.request(1,0);a.reset();assert.equal(a.apply(base,.24,true),base);
console.log('FMC145',count,'bounded response frames, no accumulation, protection and reset passed');
