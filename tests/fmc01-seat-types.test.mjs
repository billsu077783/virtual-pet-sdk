import test from 'node:test';
import assert from 'node:assert/strict';
import {GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
import {sampleSeatEndpoint,sampleSeatedContact} from '../apps/pet-lab/src/fmc01-support.mjs';
const sample=(type,pelvisOffset)=>sampleSeatEndpoint({type,pelvisOffset,assetSha256:GESTURE_ASSET_SHA});
test('crouch raises thigh, drops shin and points sole down; straight extends both forward and points sole forward',()=>{
 for(const side of ['posX','negX']){
  const a=sample('crouch').directions[side],b=sample('straight').directions[side];
  assert.ok(a.thigh[1]>.2&&a.thigh[2]>.9);assert.ok(a.shin[1]<-.999);assert.ok(a.sole[1]<-.999);
  assert.ok(Math.abs(b.thigh[1])<.2&&Math.abs(b.shin[1])<.2&&b.thigh[2]>.9&&b.shin[2]>.9);assert.ok(b.sole[2]>.999);
 }
});
test('endpoint remains finite and normalized; caller ground translation does not alter limb direction',()=>{
 for(const type of ['crouch','straight']){
  const a=sample(type),b=sample(type,[0,-.1,0]);
  for(const q of Object.values(b.pose.rotations))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
  for(const side of ['posX','negX'])for(const k of ['thigh','shin','sole'])assert.ok(Math.hypot(...a.directions[side][k].map((v,i)=>v-b.directions[side][k][i]))<1e-9);
  assert.deepEqual(b.pose.pelvisOffset,[0,-.1,0]);
 }
 assert.throws(()=>sample('invalid'));assert.throws(()=>sample('crouch',[0,NaN,0]));
 assert.throws(()=>sampleSeatEndpoint({type:'straight',assetSha256:'wrong'}));
 assert.ok(sampleSeatedContact({amount:1,assetSha256:GESTURE_ASSET_SHA}).error<1e-9);
});
