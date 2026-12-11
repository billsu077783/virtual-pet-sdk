import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleCoordinatedGait as sample} from '../tools/assets/fmc100-coordinated-gait.mjs';
import {sampleRunTransition as base} from '../tools/assets/fmc86-run-refinement.mjs';
const restAnkles={posX:[.26,-.866,.344],negX:[-.26,-.866,.344]};
const at=f=>sample({time:f/25,restAnkles});
test('root, foot targets and contact schedule are unchanged',()=>{
 for(let f=0;f<=92;f+=.5){
  const a=at(f),b=base({time:f/25,restAnkles});
  for(const k of ['root','feet','support','flight','physicalRequests'])assert.deepEqual(a[k],b[k]);
  assert.equal(a.admitted,false);
 }
});
test('bilateral counter-phase shoulder elbow wrist are bounded',()=>{
 for(let f=0;f<=92;f+=.5){
  const {armDegrees:a,bodyDegrees:d}=at(f);
  for(const [k,limit] of [['shoulderX',12],['elbowX',5],['wristX',3]]){
   assert.ok(Math.abs(a.posX[k])<=limit&&Math.abs(a.posX[k]+a.negX[k])<1e-12);
  }
  assert.ok(a.posX.shoulderX*a.posX.elbowX<=0);
  assert.ok(Math.abs(d.tailBendYaw)<=2&&Math.abs(d.tailTipYaw)<=1);
 }
});
test('all phase boundaries restore arm overlay; invalid time fails closed',()=>{
 for(const f of [0,16,28,38,48,58,68,80,92])for(const arm of Object.values(at(f).armDegrees))assert.ok(Object.values(arm).every(v=>v===0));
 for(const time of [-1,NaN,Infinity,4])assert.throws(()=>sample({time,restAnkles}));
});
