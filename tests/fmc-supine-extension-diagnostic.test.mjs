import test from 'node:test';
import assert from 'node:assert/strict';
import {FMC50_SEAT_ASSET_SHA} from '../tools/assets/fmc-chibi-pose-probe.mjs';
import {FMC59_SEAT_STAGE_SHA} from '../tools/assets/fmc-seat-rest-stage.mjs';
import {sampleRestDesignProbe} from '../tools/assets/fmc-rest-design-probe.mjs';
import {SUPINE_EXTENSION_VARIANTS,sampleSupineExtensionDiagnostic} from '../tools/assets/fmc-supine-extension-diagnostic.mjs';
test('extension variants preserve unrelated joints and morph layout, expose corrective dependency and no automatic root offset',()=>{
 const changed=new Set(['spine_probe','chest_probe','neck_probe','head_probe','tail_base','tail_mid','tail_bend','tail_tip']);
 for(const assetSha256 of [FMC50_SEAT_ASSET_SHA,FMC59_SEAT_STAGE_SHA]){
  const base=sampleRestDesignProbe({assetSha256,profile:'supineRelax'});
  for(const variant of SUPINE_EXTENSION_VARIANTS){
   const a=sampleSupineExtensionDiagnostic({assetSha256,variant});
   assert.equal(a.admitted,false);
   assert.deepEqual(a.pose.translation,[0,0,0]);
   assert.deepEqual(a.pose.morphs,base.pose.morphs);
   assert.equal(a.requiresPrivateCorrective,'FMC65_supine_'+variant);
   assert.ok(Math.abs(Math.hypot(...a.pose.rootRotation)-1)<1e-10);
   for(const [k,q] of Object.entries(a.pose.rotations)){
    assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
    if(!changed.has(k))assert.deepEqual(q,base.pose.rotations[k]);
   }
   assert.ok(a.correctedEndpointEvidence.supportRelativePenetration>0);
  }
 }
 assert.throws(()=>sampleSupineExtensionDiagnostic({assetSha256:'bad',variant:'F2'}));
 assert.throws(()=>sampleSupineExtensionDiagnostic({assetSha256:FMC50_SEAT_ASSET_SHA,variant:'bad'}));
});
