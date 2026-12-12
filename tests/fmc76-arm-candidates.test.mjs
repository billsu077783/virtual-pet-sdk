import test from 'node:test';
import assert from 'node:assert/strict';
import {ARM_ASSET_SHA,ARM_CANDIDATES,sampleArmCandidate} from '../tools/assets/fmc76-arm-candidates.mjs';
const at=(kind,phase,side='posX')=>sampleArmCandidate({assetSha256:ARM_ASSET_SHA,kind,phase,side});
test('all candidates preserve normalized local rotations and have no implicit physics',()=>{
 for(const kind of ARM_CANDIDATES)for(const t of [0,.125,.5,.875,1]){
  const r=at(kind,t);assert.equal(r.admitted,false);assert.deepEqual(r.physicalRequests,{});
  assert.equal(Object.keys(r.rotations).length,kind.startsWith('wave')?3:6);
  for(const q of Object.values(r.rotations))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);
 }
});
test('wave mirror and bilateral symmetry preserve quaternion handedness',()=>{
 for(const kind of ARM_CANDIDATES)for(const t of [0,.5,1]){
  const a=at(kind,t).rotations,b=at(kind,t,'negX').rotations;
  for(const k of ['shoulder','elbow','wrist']){
   const q=a['R26H_posX_'+k];assert.deepEqual(b['R26H_negX_'+k],[q[0],-q[1],-q[2],q[3]]);
  }
 }
});
test('wrong asset, phase, side or unknown candidate fail closed',()=>{
 for(const patch of [{assetSha256:'wrong'},{phase:-1},{phase:NaN},{side:'unknown'},{kind:'unknown'}])assert.throws(()=>sampleArmCandidate({assetSha256:ARM_ASSET_SHA,kind:'wave',phase:.5,...patch}));
});
