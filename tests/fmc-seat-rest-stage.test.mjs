import test from 'node:test';
import assert from 'node:assert/strict';
import {FMC59_SEAT_STAGE_SHA as sha,sampleSeatStagePath,sampleRestingStageProbe} from '../tools/assets/fmc-seat-rest-stage.mjs';
test('shared seat stage preserves the 26 original morph channels and reversible endpoints',()=>{
 const states=['stand','crouch','straight'];
 for(const from of states)for(const to of states)for(const phase of [0,.125,.5,.875,1]){
  const a=sampleSeatStagePath({assetSha256:sha,from,to,phase});
  const b=sampleSeatStagePath({assetSha256:sha,from:to,to:from,phase:1-phase});
  assert.equal(a.pose.morphs.dragon_mesh.length,28);
  assert.deepEqual(a.pose.morphs.dragon_mesh.slice(0,26),Array(26).fill(0));
  assert.ok(a.seatCorrectiveWeights.every((v,i)=>Math.abs(v-b.seatCorrectiveWeights[i])<1e-10&&v>=0&&v<=1));
  assert.ok(a.seatCorrectiveWeights.reduce((s,x)=>s+x,0)<=1+1e-10);
  if(phase===1)assert.deepEqual(a.seatCorrectiveWeights,[Number(to==='crouch'),Number(to==='straight')]);
 }
 assert.throws(()=>sampleSeatStagePath({assetSha256:'wrong',from:'stand',to:'crouch',phase:1}));
});
test('resting probes use torso-derived grounding and keep seat morphs off',()=>{
 for(const kind of ['prone','supine','side']){
  const a=sampleRestingStageProbe({assetSha256:sha,kind,groundY:-.95});
  assert.ok(Math.abs(a.supportMin+a.pose.translation[1]+.95)<1e-10);
  assert.ok(Math.abs(Math.hypot(...a.pose.rootRotation)-1)<1e-10);
  assert.deepEqual(a.pose.morphs.dragon_mesh.slice(-2),[0,0]);
  assert.equal(a.admitted,false);
 }
 assert.throws(()=>sampleRestingStageProbe({assetSha256:sha,kind:'supine',groundY:NaN}));
 assert.throws(()=>sampleRestingStageProbe({assetSha256:'wrong',kind:'side',groundY:0}));
});
