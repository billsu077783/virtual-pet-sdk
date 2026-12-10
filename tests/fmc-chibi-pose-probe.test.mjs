import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTRACT} from '../packages/pet-core/src/fmc01-contract.mjs';
import {CHIBI_PROBE_SHA,sampleChibiSeatProbe,sampleChibiPawProbe} from '../tools/assets/fmc-chibi-pose-probe.mjs';
test('private seat probes keep separate direction targets and do not scale bones',()=>{
 const a=sampleChibiSeatProbe({type:'crouch',assetSha256:CHIBI_PROBE_SHA}),b=sampleChibiSeatProbe({type:'straight',assetSha256:CHIBI_PROBE_SHA});
 assert.deepEqual(a.targets,{thighPitch:15,shinPitch:-90,solePitch:0,pelvisPitch:10,spread:.1});
 assert.equal(b.targets.solePitch,-90);assert.equal(b.targets.shinPitch,-10);
 for(const x of [a,b])for(const q of Object.values(x.pose.rotations))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
 assert.deepEqual(a.pose.pelvisOffset,[0,0,0]);
 assert.throws(()=>sampleChibiSeatProbe({type:'crouch',thighPitch:45,assetSha256:CHIBI_PROBE_SHA}));
 assert.throws(()=>sampleChibiSeatProbe({type:'straight',assetSha256:'wrong'}));
});
test('paw-led greeting owns active arm only, returns to idle and mirrors across sides',()=>{
 for(const t of [0,.125,.25,.5,.75,.875,1]){
  const a=sampleChibiPawProbe({side:'posX',phase:t,assetSha256:CHIBI_PROBE_SHA}),b=sampleChibiPawProbe({side:'negX',phase:t,assetSha256:CHIBI_PROBE_SHA});
  assert.equal(Object.keys(a.rotations).length,3);
  for(const [key,q] of Object.entries(a.rotations)){
   assert.ok(key.startsWith('R26H_posX_'));assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
   const other=b.rotations[key.replace('posX','negX')];assert.ok(Math.hypot(...q.map((v,i)=>v-other[i]*(i===1||i===2?-1:1)))<1e-9);
   if(t===0||t===1)assert.ok(Math.hypot(...q.map((v,i)=>v-CONTRACT.idle[key][i]))<1e-9);
  }
 }
 assert.throws(()=>sampleChibiPawProbe({side:'posX',phase:NaN,assetSha256:CHIBI_PROBE_SHA}));
});
