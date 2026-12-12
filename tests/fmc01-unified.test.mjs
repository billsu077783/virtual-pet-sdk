import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTRACT} from '../packages/pet-core/src/fmc01-contract.mjs';
import {GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
import {createR3Solver} from '../apps/pet-lab/src/motion-r3.ts';
import {UNIFIED_SCENES,sampleArmPose,sampleUnifiedScene,sampleSeatPose} from '../apps/pet-lab/src/fmc01-unified.mjs';
const pivot=[0,-.7,.32],legs=[1,-1].map(s=>({hip:[s*.24,-.59,.28],knee:[s*.26,-.74,.39],ankle:[s*.26,-.88,.32]}));
const geometry={legs,pivot},solve=createR3Solver(legs,pivot,true,true),sha=GESTURE_ASSET_SHA;
const qdist=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])));
test('independent arm primitives preserve other local joints and exact source gate',()=>{
 const cfg={direction:'front',side:'posX',shoulder:1,elbow:0,wrist:0,assetSha256:sha},p=sampleArmPose(cfg);
 assert.equal(Object.keys(p).length,3);assert.ok(qdist(p.R26H_posX_shoulder,CONTRACT.idle.R26H_posX_shoulder)>.1);
 assert.deepEqual(p.R26H_posX_elbow,CONTRACT.idle.R26H_posX_elbow);assert.deepEqual(p.R26H_posX_wrist,CONTRACT.idle.R26H_posX_wrist);
 const e=sampleArmPose({...cfg,shoulder:0,elbow:1});assert.deepEqual(e.R26H_posX_shoulder,CONTRACT.idle.R26H_posX_shoulder);assert.ok(qdist(e.R26H_posX_elbow,CONTRACT.idle.R26H_posX_elbow)>.2);
 assert.throws(()=>sampleArmPose({...cfg,elbow:1.1}));assert.throws(()=>sampleArmPose({...cfg,assetSha256:'bad'}));
});
test('all unified scene modes, sides, intensities and styles yield finite normalized poses',()=>{
 let count=0;
 for(const id of Object.keys(UNIFIED_SCENES))for(const intensity of [.5,.75,1])for(const side of ['posX','negX','both'])for(const style of ['gentle','natural','lively'])for(let i=0;i<=32;i++){
 const x=sampleUnifiedScene({id,phase:i/32,intensity,side,style,assetSha256:sha},solve,geometry);count++;
 for(const q of Object.values(x.pose.rotations))assert.ok(q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-8);
 for(const weights of Object.values(x.pose.morphs))assert.ok(weights.every(Number.isFinite));
 assert.ok(x.pose.pelvisOffset.every(Number.isFinite));
 if(x.body)assert.ok(x.body.solutions.every(q=>!q.clamped&&q.error<1e-7));
 }assert.equal(count,Object.keys(UNIFIED_SCENES).length*3*3*3*33);
});
test('full body recipes preserve face-only controls and return arms to Idle endpoints',()=>{
 for(const id of Object.keys(UNIFIED_SCENES)){
 for(const phase of [0,1]){const x=sampleUnifiedScene({id,phase,side:'both',assetSha256:sha},solve,geometry);for(const k of Object.keys(CONTRACT.idle))if(k.startsWith('R26H_'))assert.ok(qdist(x.pose.rotations[k],CONTRACT.idle[k])<1e-8,id);}
 }
 const x=sampleUnifiedScene({id:'near-clasp',phase:.5,assetSha256:sha},solve,geometry);assert.ok(qdist(x.pose.rotations.R26H_posX_shoulder,[-.2682273511,-.5130911241,-.0690082867,.8124219611])<1e-8);
 assert.throws(()=>sampleUnifiedScene({id:'bad',phase:.5,assetSha256:sha},solve,geometry));assert.throws(()=>sampleUnifiedScene({id:'reach-front',phase:NaN,assetSha256:sha},solve,geometry));
});

test('seated candidate keeps both ankle targets at bind and zero phase endpoints',()=>{for(let i=0;i<=64;i++){const x=sampleSeatPose(solve,geometry,i/64);assert.deepEqual(x.support,[true,true]);assert.deepEqual(x.targets,legs.map(l=>l.ankle));assert.ok(x.solutions.every(s=>!s.clamped&&s.error<1e-7));if(i===0||i===64)assert.ok(Math.hypot(...x.offset)<1e-12);if(i===32)assert.ok(Math.abs(x.offset[1]+.059)<1e-12);}});
