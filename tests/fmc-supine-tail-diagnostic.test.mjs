import test from 'node:test';
import assert from 'node:assert/strict';
import {FMC50_SEAT_ASSET_SHA} from '../tools/assets/fmc-chibi-pose-probe.mjs';
import {FMC59_SEAT_STAGE_SHA} from '../tools/assets/fmc-seat-rest-stage.mjs';
import {sampleRestDesignProbe} from '../tools/assets/fmc-rest-design-probe.mjs';
import {SUPINE_TAIL_VARIANTS,sampleSupineTailDiagnostic} from '../tools/assets/fmc-supine-tail-diagnostic.mjs';
test('FMC65 changes only supine B tail and makes missing correction explicit',()=>{
 for(const assetSha256 of [FMC50_SEAT_ASSET_SHA,FMC59_SEAT_STAGE_SHA]){
  const base=sampleRestDesignProbe({assetSha256,profile:'supineRelax'});
  for(const variant of SUPINE_TAIL_VARIANTS){
   const a=sampleSupineTailDiagnostic({assetSha256,variant});
   assert.equal(a.admitted,false);assert.equal(a.requiresPrivateCorrective,'FMC65_supine_'+variant);
   assert.deepEqual(a.pose.translation,base.pose.translation);
   assert.deepEqual(a.pose.rootRotation,base.pose.rootRotation);
   assert.deepEqual(a.pose.morphs,base.pose.morphs);
   for(const [k,q] of Object.entries(a.pose.rotations)){
    assert.ok(Math.abs(Math.hypot(...q)-1)<1e-10);
    if(!k.startsWith('tail_'))assert.deepEqual(q,base.pose.rotations[k]);
   }
  }
 }
 assert.throws(()=>sampleSupineTailDiagnostic({assetSha256:'wrong',variant:'C2'}));
 assert.throws(()=>sampleSupineTailDiagnostic({assetSha256:FMC59_SEAT_STAGE_SHA,variant:'unknown'}));
});
