import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleGesture,GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
import {CONTRACT,resolvePose} from '../packages/pet-core/src/fmc01-contract.mjs';
import {createGesturePlayer} from '../apps/pet-lab/src/fmc01-gesture-player.mjs';
const config=(side,kind='shoulder')=>({side,kind,amplitude:30,assetSha256:GESTURE_ASSET_SHA,faceOverlay:false});
const dist=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])));
test('shoulder-led measured path leaves elbow and wrist exactly at Idle',()=>{
 const reference=[-.15561661038492128,-.17875293051795102,.1529334754885359,.959396796158164];
 for(const side of ['posX','negX']){
  const key='R26H_'+side+'_',r=side==='posX'?reference:reference.map((x,i)=>i===1||i===2?-x:x);
  assert.ok(dist(sampleGesture({...config(side),phase:.2}).rotations[key+'shoulder'],r)<1e-12);
  for(let i=0;i<=300;i++){
   const s=sampleGesture({...config(side),phase:i/300});
   assert.equal(Object.keys(s.rotations).length,3);
   assert.deepEqual(s.rotations[key+'elbow'],CONTRACT.idle[key+'elbow']);assert.deepEqual(s.rotations[key+'wrist'],CONTRACT.idle[key+'wrist']);
   assert.ok(Math.abs(Math.hypot(...s.rotations[key+'shoulder'])-1)<1e-12);
   if(i===0||i===300)assert.ok(dist(s.rotations[key+'shoulder'],CONTRACT.idle[key+'shoulder'])<1e-12);
   if(i===150)assert.ok(dist(s.rotations[key+'shoulder'],CONTRACT.idle[key+'shoulder'])>.4);
  }
 }
});
test('shoulder and elbow-led gestures switch without immediate pose jump',()=>{
 const p=createGesturePlayer(),v={'head.roll':8,'face.jaw':.4};
 p.seek(config('posX','raised'),.35);const before=p.pose(v);p.change(config('posX'),v);assert.equal(p.state().phase,0);
 const after=p.pose(v);for(const k of Object.keys(before.rotations))assert.ok(dist(before.rotations[k],after.rotations[k])<1e-12);
 p.resume();p.advance(1.5,v);const s=p.pose(v);assert.ok(dist(s.rotations.R26H_posX_elbow,CONTRACT.idle.R26H_posX_elbow)<1e-12);assert.deepEqual(s.rotations.head_probe,resolvePose(v,'integrated',{psd:false}).rotations.head_probe);
 p.stop(v);p.advance(.25,v);assert.deepEqual(p.pose(v),resolvePose(v,'integrated',{psd:false}));
});
