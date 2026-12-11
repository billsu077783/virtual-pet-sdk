import assert from 'node:assert/strict';
import {createTailMotionInput,validateMotionInput} from '../packages/pet-core/src/fmc/fmc146-motion-input.mjs';
import {createTailInertia} from '../packages/pet-core/src/fmc/fmc145-tail-inertia.mjs';
const input=createTailMotionInput();let hits=[];
const observe=(time,velocity,extra={})=>input.observe({time,velocity,allowed:true,paused:false,advanced:true,...extra},s=>{hits.push(s);return true;});
assert.equal(observe(0,0),false);assert.equal(observe(.05,.4),true);assert.equal(hits[0],1);assert.equal(observe(.1,.8),false);assert.equal(observe(.15,.8),false);assert.equal(observe(.2,.4),true);assert.ok(Math.abs(hits[1]+1)<1e-12);
assert.equal(observe(.2,1,{advanced:false}),false);assert.equal(observe(.25,0,{allowed:false}),false);assert.equal(observe(.3,1),false);assert.equal(observe(.35,0,{paused:true}),false);assert.equal(observe(.4,0),false);assert.equal(observe(.6,1),false);assert.equal(observe(.65,undefined),false);assert.equal(observe(.7,-1),false);
for(const bad of [null,{}, {lateralVelocity:NaN},{lateralVelocity:1.01},{lateralVelocity:0,x:0},[]])assert.throws(()=>validateMotionInput(bad));assert.equal(validateMotionInput(),undefined);assert.equal(validateMotionInput({lateralVelocity:0}),0);
let frames=0;
for(const rate of [30,60,120])for(const direction of [-1,1])for(const slope of [0,.4,1,3,6,12]){
 const d=createTailMotionInput(),tail=createTailInertia();let accepted=0,attempted=0;const base={bones:Object.fromEntries(['tail_base','tail_mid','tail_bend','tail_tip'].map(n=>[n,[0,0,0,1]])),morphs:{body:[.3]}};
 const old=structuredClone(base);for(let i=0;i<=rate*3;i++){
  const time=i/rate,velocity=direction*Math.min(1,Math.max(0,(time-.2)*slope));const pose=tail.apply(base,time,true);
  d.observe({time,velocity,allowed:true,paused:false,advanced:i!==0},s=>{attempted++;const ok=tail.request(s,time);if(ok)accepted++;return ok;});
  assert.deepEqual(base,old);assert.equal(pose.morphs,base.morphs);for(const q of Object.values(pose.bones))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);frames++;
 }
 assert.equal(accepted,slope>=3?1:0);assert.equal(attempted,accepted);
}
// Busy event consumes the high edge, no deferred replay while signal stays high.
const busy=createTailMotionInput();let attempts=0;for(let i=0;i<10;i++)busy.observe({time:i*.02,velocity:i*.08,allowed:true,paused:false,advanced:true},()=>{attempts++;return false;});assert.equal(attempts,1);
console.log('FMC146',frames,'motion input frames, hysteresis, gap/pause/contact, invalid input and busy-edge checks passed');
