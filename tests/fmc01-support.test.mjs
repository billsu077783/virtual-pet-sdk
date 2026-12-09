import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTRACT} from '../packages/pet-core/src/fmc01-contract.mjs';
import {GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
import {sampleBowPose,sampleRegional,REGIONAL_SCENES} from '../apps/pet-lab/src/fmc01-support.mjs';
const qdist=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])));
test('bow agrees with independent actual-model IK and keeps all four targets reachable',()=>{
 for(let i=0;i<=256;i++){const a=i/256,p=sampleBowPose({amount:a,assetSha256:GESTURE_ASSET_SHA});assert.ok(p.error<1e-9);for(const q of Object.values(p.pose.rotations))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);assert.ok(Math.hypot(...p.targets.posX_ankle.map((v,j)=>v-[.26,-.88,.32][j]))<1e-12);}
 const p=sampleBowPose({amount:1,assetSha256:GESTURE_ASSET_SHA});
 const ref={posX_hip:[-.22852304410633945,.10206122664879046,.18072404435859418,.9511569503073555],posX_knee:[.11678400494982409,.15779581640433843,-.3155916328086767,.9283662519794229],R26H_posX_shoulder:[-.17095038764676587,-.31410072187393445,-.023033989928691715,.9335877766925073],R26H_posX_elbow:[-.43190450435780214,-.29869007506295053,-.012133567163456344,.8509380204939841],R26H_negX_wrist:[-.04203285321518435,-.24524122140278026,.16774739557203958,.9539134100400628]};
 for(const [k,q] of Object.entries(ref))assert.ok(qdist(p.pose.rotations[k],q)<1e-10,k);
 assert.throws(()=>sampleBowPose({amount:1.1,assetSha256:GESTURE_ASSET_SHA}));assert.throws(()=>sampleBowPose({amount:.5,assetSha256:'bad'}));
});
test('head neck and tail regional motion has independent joint ownership',()=>{
 for(const id of Object.keys(REGIONAL_SCENES))for(const intensity of [.5,.75,1])for(const side of ['posX','negX','both'])for(let i=0;i<=32;i++){
 const x=sampleRegional({id,phase:i/32,intensity,side,assetSha256:GESTURE_ASSET_SHA});
 for(const [k,q] of Object.entries(x.pose.rotations)){assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);if(k.startsWith('R26H_'))assert.ok(qdist(q,CONTRACT.idle[k])<1e-10);if(id.startsWith('head')&&k.startsWith('tail_'))assert.ok(qdist(q,[0,0,0,1])<1e-10);if(id.startsWith('tail')&&(k==='head_probe'||k==='neck_probe'))assert.ok(qdist(q,[0,0,0,1])<1e-10);}
 }
});
