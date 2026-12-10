import test from 'node:test';
import assert from 'node:assert/strict';
import {ARM_ASSET_SHA,GESTURES,sampleUpperGesture} from '../tools/assets/fmc77-upper-gestures.mjs';
const at=(kind,time)=>sampleUpperGesture({assetSha256:ARM_ASSET_SHA,kind,time});
test('seven gestures have neutral endpoints and finite normalized samples, no implicit physics',()=>{
 const neutral=at('wave',0);
 for(const kind of GESTURES){
  assert.deepEqual(at(kind,0),neutral);assert.deepEqual(at(kind,2),neutral);
  for(let i=0;i<=32;i++){
   const r=at(kind,i/16);assert.equal(r.admitted,false);assert.deepEqual(r.physicalRequests,{});
   assert.equal(Object.keys(r.rotations).length,6);
   for(const q of Object.values(r.rotations))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);
   for(const v of Object.values(r.paw))assert.ok(v>=-1&&v<=1);
  }
 }
});
test('wave alternates the wrist, grab opens and curls, unilateral poses preserve opposite arm',()=>{
 const a=at('wave',4/7),b=at('wave',6/7);
 assert.notDeepEqual(a.rotations.R26H_posX_wrist,b.rotations.R26H_posX_wrist);
 assert.equal(at('grab',.5).paw.posX,-.8);assert.equal(at('grab',1).paw.posX,1);
 for(const k of ['wave','rake','chop','tap'])for(const j of ['shoulder','elbow','wrist'])assert.deepEqual(at(k,1).rotations['R26H_negX_'+j],at(k,0).rotations['R26H_negX_'+j]);
});
test('invalid asset, time and gesture fail closed',()=>{
 for(const p of [{assetSha256:'wrong'},{time:-1},{time:NaN},{kind:'unknown'}])assert.throws(()=>sampleUpperGesture({assetSha256:ARM_ASSET_SHA,kind:'wave',time:1,...p}));
});
