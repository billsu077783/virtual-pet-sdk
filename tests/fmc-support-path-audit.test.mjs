import test from 'node:test';
import assert from 'node:assert/strict';
import {auditSupportPath} from '../tools/assets/fmc-support-path-audit.mjs';
import {sampleSeatedContact} from '../apps/pet-lab/src/fmc01-support.mjs';
import {GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
const supportNames=['posX_ankle','negX_ankle'];
test('dense seated solver audit forward and reverse without certifying mesh',()=>{
 for(const intensity of [0,.5,.75,1])for(const reverse of [false,true]){
  const r=auditSupportPath(t=>sampleSeatedContact({amount:reverse?1-t:t,intensity,assetSha256:GESTURE_ASSET_SHA}),{steps:1024,supportNames});
  assert.equal(r.samples,1025);assert.ok(r.pass);assert.equal(r.unsupportedSamples,0);
  assert.ok(r.maxJointStepDegrees<1);assert.ok(r.maxTargetStep<.001);
 }
});
test('audit rejects missing data and detects planted target drift and support loss',()=>{
 const sample=t=>({pose:{pelvisOffset:[0,0,0],rotations:{joint:[0,0,0,1]}},targets:{foot:[t,0,0]},support:[true],error:0});
 assert.equal(auditSupportPath(sample,{steps:4,supportNames:['foot']}).pass,false);
 assert.equal(auditSupportPath(t=>({...sample(t),support:[false]}),{steps:4,supportNames:['foot']}).unsupportedSamples,5);
 assert.throws(()=>auditSupportPath(()=>({...sample(0),targets:{}}),{steps:4,supportNames:['foot']}));
 assert.throws(()=>auditSupportPath(()=>({...sample(0),pose:{pelvisOffset:[0,0,0],rotations:{joint:[0,0,0,0]}}}),{steps:4,supportNames:['foot']}));
});
