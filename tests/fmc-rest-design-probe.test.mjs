import test from 'node:test';
import assert from 'node:assert/strict';
import {FMC50_SEAT_ASSET_SHA} from '../tools/assets/fmc-chibi-pose-probe.mjs';
import {FMC59_SEAT_STAGE_SHA} from '../tools/assets/fmc-seat-rest-stage.mjs';
import {REST_DESIGN_PROFILES,sampleRestDesignProbe} from '../tools/assets/fmc-rest-design-probe.mjs';
test('rest design probes distinguish display grounding from independent support and never admit poses',()=>{
 for(const profile of REST_DESIGN_PROFILES){
  const a=sampleRestDesignProbe({profile,assetSha256:FMC50_SEAT_ASSET_SHA,groundY:0});
  const b=sampleRestDesignProbe({profile,assetSha256:FMC59_SEAT_STAGE_SHA,groundY:0,displayGround:true});
  assert.equal(a.admitted,false);assert.equal(b.admitted,false);
  assert.equal(a.pose.morphs.dragon_mesh.length,26);assert.equal(b.pose.morphs.dragon_mesh.length,28);
  assert.deepEqual(b.pose.morphs.dragon_mesh.slice(-2),[0,0]);
  assert.deepEqual(a.pose.rotations,b.pose.rotations);
  assert.ok(Math.abs(b.pose.translation[1]-a.pose.translation[1]-a.measured.supportRelativePenetration)<1e-12);
  assert.ok(Math.abs(Math.hypot(...a.pose.rootRotation)-1)<1e-10);
  for(const q of Object.values(a.pose.rotations))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
 }
 assert.throws(()=>sampleRestDesignProbe({profile:'pronePaw',assetSha256:'wrong'}));
 assert.throws(()=>sampleRestDesignProbe({profile:'wrong',assetSha256:FMC59_SEAT_STAGE_SHA}));
});
