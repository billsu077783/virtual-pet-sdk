import test from 'node:test';
import assert from 'node:assert/strict';
import {applyRestHoldOverlay,sampleRestHoldEnvelope} from '../tools/assets/fmc-rest-hold-overlay.mjs';
const names=Array.from({length:29},(_,i)=>'key'+i);names[25]='FMC_breath';names.splice(26,3,'FMC_crouchSupport','FMC_straightRound','FMC65_supine_F2');
const pose={rotations:{},translation:[0,0,0],morphs:{dragon_mesh:[...Array(28).fill(0),1],'lid_overlay_+1':[0,0,0,0],'lid_overlay_-1':[0,0,0,0],tongue:[0,0,0,0]}};
test('hold overlay preserves F2 corrective and all unrelated channels; returns exactly to baseline',()=>{
 const saved=JSON.stringify(pose);
 for(const phase of [0,1])assert.deepEqual(applyRestHoldOverlay({pose,bodyMorphNames:names,phase}).pose,pose);
 const a=applyRestHoldOverlay({pose,bodyMorphNames:names,phase:.5});
 assert.equal(a.pose.morphs.dragon_mesh[25],.3);assert.equal(a.pose.morphs.dragon_mesh[28],1);
 assert.deepEqual(a.pose.morphs['lid_overlay_+1'],[0,0,0,1]);
 assert.deepEqual(a.pose.morphs['lid_overlay_-1'],[0,0,0,1]);assert.equal(a.admitted,false);
 assert.equal(JSON.stringify(pose),saved);
});
test('hold rejects mismatched morph layout and active eyelid or breath ownership',()=>{
 assert.throws(()=>sampleRestHoldEnvelope({phase:-1}));
 assert.throws(()=>sampleRestHoldEnvelope({phase:.5,breathAmplitude:.4}));
 assert.throws(()=>applyRestHoldOverlay({pose,bodyMorphNames:[],phase:.5}));
 const occupied={...pose,morphs:{...pose.morphs,'lid_overlay_+1':[1,0,0,0]}};
 assert.throws(()=>applyRestHoldOverlay({pose:occupied,bodyMorphNames:names,phase:.5}));
 const body=[...pose.morphs.dragon_mesh];body[25]=.1;
 assert.throws(()=>applyRestHoldOverlay({pose:{...pose,morphs:{...pose.morphs,dragon_mesh:body}},bodyMorphNames:names,phase:.5}));
});
