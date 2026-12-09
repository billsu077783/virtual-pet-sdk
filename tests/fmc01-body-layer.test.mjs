import test from 'node:test';
import assert from 'node:assert/strict';
import {BODY_JOINTS,BODY_MODES,BODY_STYLES,bodyGeometry,bodyOwns,composeBody} from '../apps/pet-lab/src/fmc01-body-layer.mjs';
import {resolvePose} from '../packages/pet-core/src/fmc01-contract.mjs';
import {createR3Solver} from '../apps/pet-lab/src/motion-r3.ts';
// Exact translation fixture extracted from the pinned bilateral GLB; identity bind rotations and unit scales.
const translations={"pelvis_probe":[0,-0.7,0.32],"spine_probe":[0,0.04999999999999993,0.03999999999999998],"chest_probe":[0,0.23000000000000004,-0.010000000000000009],"neck_probe":[0,0.18,-0.0050000000000000044],"posX_hip":[0.24,0.10999999999999999,-0.03999999999999998],"posX_knee":[0.020000000000000018,-0.15000000000000002,0.10999999999999999],"posX_ankle":[0,-0.14,-0.07],"negX_hip":[-0.24,0.10999999999999999,-0.03999999999999998],"negX_knee":[-0.020000000000000018,-0.15000000000000002,0.10999999999999999],"negX_ankle":[0,-0.14,-0.07],"tail_base":[0,0,-0.28],"tail_mid":[0,-0.030000000000000027,-0.3],"tail_bend":[-0.015,0.12,-0.22999999999999998],"tail_tip":[-0.010000000000000002,0.24,-0.13]};
const parents={"spine_probe":"pelvis_probe","chest_probe":"spine_probe","neck_probe":"chest_probe","posX_hip":"pelvis_probe","posX_knee":"posX_hip","posX_ankle":"posX_knee","negX_hip":"pelvis_probe","negX_knee":"negX_hip","negX_ankle":"negX_knee","tail_base":"pelvis_probe","tail_mid":"tail_base","tail_bend":"tail_mid","tail_tip":"tail_bend"};
const nodes=Object.fromEntries(Object.entries(translations).map(([n,translation])=>[n,{translation,rotation:[0,0,0,1],scale:[1,1,1],parent:parents[n]??''}]));
const manual={'face.jaw':.5,'head.yaw':20,'extra.posX_paw':.4,'root.x':.2,'R26H_posX_shoulder.x':12,'posX_hip.x':10};
test('body geometry binds the real candidate joint fixture and rejects wrong hierarchy or axes',()=>{
 const g=bodyGeometry(nodes);assert.deepEqual(g.pivot,translations.pelvis_probe);assert.equal(g.legs.length,2);
 assert.throws(()=>bodyGeometry({...nodes,posX_knee:{...nodes.posX_knee,parent:'chest_probe'}}));
 assert.throws(()=>bodyGeometry({...nodes,posX_ankle:{...nodes.posX_ankle,scale:[1,2,1]}}));
});
test('layer preserves independent arm, face, root and morphs; restores manual leg',()=>{
 const p=resolvePose(manual,'integrated'),q=[0,0,0,1],s={offset:[.1,.2,.3],rotations:Object.fromEntries(BODY_JOINTS.map(n=>[n,q]))};
 s.rotations.posX_shoulder=[1,0,0,0];
 const r=composeBody(p,s);assert.deepEqual(r.pelvisOffset,s.offset);
 assert.deepEqual(r.rotations.R26H_posX_shoulder,p.rotations.R26H_posX_shoulder);
 assert.deepEqual(r.rotations.head_probe,p.rotations.head_probe);assert.deepEqual(r.morphs,p.morphs);assert.deepEqual(r.translation,p.translation);assert.deepEqual(r.tongue,p.tongue);
 assert.deepEqual(composeBody(p).rotations.posX_hip,p.rotations.posX_hip);assert.deepEqual(composeBody(p).pelvisOffset,[0,0,0]);
 assert.ok(bodyOwns('posX_hip.x'));assert.equal(bodyOwns('face.jaw'),false);
 assert.throws(()=>composeBody(p,{...s,offset:[0,NaN,0]}));
});
test('reuse R3 actual solver across all 12 modes and 3 styles without arm or face overwrite',()=>{
 const g=bodyGeometry(nodes),solve=createR3Solver(g.legs,g.pivot),base=resolvePose(manual,'integrated');
 for(const mode of BODY_MODES)for(const style of BODY_STYLES)for(let i=0;i<=32;i++){
 const s=solve(mode,i/32,style),p=composeBody(base,s);
 assert.deepEqual(p.pelvisOffset,s.offset);assert.deepEqual(p.rotations.R26H_posX_shoulder,base.rotations.R26H_posX_shoulder);
 assert.deepEqual(p.morphs,base.morphs);assert.ok(s.solutions.every(x=>Number.isFinite(x.error)));
 }
});
