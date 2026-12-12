import test from 'node:test';
import assert from 'node:assert/strict';
import {FMC59_SEAT_STAGE_SHA as sha,sampleSeatStagePath} from '../tools/assets/fmc-seat-rest-stage.mjs';
import {REST_COUPLING_PROFILES,sampleRestCouplingDiagnostic} from '../tools/assets/fmc-rest-coupling-diagnostic.mjs';
const rad=x=>x*Math.PI/360;
test('rest coupling profiles use torso grounding, original rig, zero seat morphs and explicit non-admission',()=>{
 const prior=sampleSeatStagePath({assetSha256:sha,from:'stand',to:'crouch',phase:1});
 for(const [profile,p] of Object.entries(REST_COUPLING_PROFILES)){
  const a=sampleRestCouplingDiagnostic({assetSha256:sha,profile,groundY:-.95});
  assert.equal(a.admitted,false);assert.equal(a.measured,p);
  assert.ok(Math.abs(a.pose.translation[1]+p.supportMin+.95)<1e-12);
  assert.deepEqual(a.pose.morphs.dragon_mesh.slice(-2),[0,0]);
  assert.equal(a.pose.morphs.dragon_mesh.length,28);
  assert.deepEqual(Object.keys(a.pose.rotations).sort(),Object.keys(prior.pose.rotations).sort());
  for(const q of [a.pose.rootRotation,...Object.values(a.pose.rotations)])assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
  assert.ok(p.blocker.length>0);
 }
 assert.deepEqual(sampleSeatStagePath({assetSha256:sha,from:'stand',to:'crouch',phase:1}),prior);
});
test('side limb adjustment is unilateral and the high-amplitude tail diagnostic stays non-admitted',()=>{
 const a=sampleRestCouplingDiagnostic({assetSha256:sha,profile:'sideClearance',groundY:0});
 assert.deepEqual(a.pose.rotations.negX_hip,[0,0,Math.sin(rad(60)),Math.cos(rad(60))]);
 assert.deepEqual(a.pose.rotations.posX_hip,[0,0,0,1]);
 const b=sampleRestCouplingDiagnostic({assetSha256:sha,profile:'supineClearance',groundY:0});
 assert.deepEqual(b.pose.rotations.tail_base,[Math.sin(rad(110)),0,0,Math.cos(rad(110))]);
 assert.equal(b.admitted,false);
 assert.throws(()=>sampleRestCouplingDiagnostic({assetSha256:'wrong',profile:'proneClearance',groundY:0}));
 assert.throws(()=>sampleRestCouplingDiagnostic({assetSha256:sha,profile:'unknown',groundY:0}));
 assert.throws(()=>sampleRestCouplingDiagnostic({assetSha256:sha,profile:'proneClearance',groundY:NaN}));
});
