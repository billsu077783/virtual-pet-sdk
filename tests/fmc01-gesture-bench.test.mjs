import test from 'node:test';
import assert from 'node:assert/strict';
import {benchAsset,BILATERAL_ASSET,composeGesture,gestureOwns} from '../apps/pet-lab/src/fmc01-gesture-bench.mjs';
import {CONTRACT,INTEGRATED_ASSET,resolvePose} from '../packages/pet-core/src/fmc01-contract.mjs';
test('exact third candidate gate does not expand core admission',()=>{
 assert.equal(benchAsset(BILATERAL_ASSET.bytes,BILATERAL_ASSET.sha256).gesture,true);
 for(const a of [CONTRACT.asset,INTEGRATED_ASSET])assert.equal(benchAsset(a.bytes,a.sha256).gesture,false);
 assert.equal(benchAsset(BILATERAL_ASSET.bytes+1,BILATERAL_ASSET.sha256),null);
 assert.equal(benchAsset(BILATERAL_ASSET.bytes,'x'),null);
});
test('active arm overlay preserves manual values and independent controls',()=>{
 const values={'face.jaw':.5,'head.yaw':22,'extra.breath':.7,'extra.negX_paw':.4,'R26H_posX_shoulder.x':12,'R26H_negX_shoulder.x':23};
 const original=JSON.stringify(values),base=resolvePose(values,'integrated');
 for(const side of ['posX','negX'])for(const phase of [0,.2,.5,.7,1]){
 const p=composeGesture(values,side,phase,30,BILATERAL_ASSET.sha256,false);
 for(const [name,q] of Object.entries(base.rotations))if(!name.startsWith('R26H_'+side+'_'))assert.deepEqual(p.rotations[name],q);
 assert.deepEqual(p.translation,base.translation);assert.deepEqual(p.tongue,base.tongue);
 assert.equal(p.morphs.dragon_mesh[0],base.morphs.dragon_mesh[0]);assert.equal(p.morphs.dragon_mesh[1],base.morphs.dragon_mesh[1]);
 assert.equal(gestureOwns('R26H_'+side+'_shoulder.x',side),true);assert.equal(gestureOwns('face.jaw',side),false);
 }
 assert.equal(JSON.stringify(values),original);
 const p=composeGesture(values,'posX',.5,30,BILATERAL_ASSET.sha256,true);
 assert.ok(p.morphs.dragon_mesh.every(Number.isFinite));
 assert.throws(()=>composeGesture(values,'posX',.5,30,INTEGRATED_ASSET.sha256));
});
