import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleShoulderPose,sampleGesture,GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
import {CONTRACT} from '../packages/pet-core/src/fmc01-contract.mjs';
import {createGesturePlayer} from '../apps/pet-lab/src/fmc01-gesture-player.mjs';
const measured={"front":[-0.29252735936852203,-0.49555897254355,0.028612228583224875,0.8173312603393815],"side":[-0.03831576851552814,0.06615673669136747,0.21641667524742358,0.9733031443226026],"twist":[-0.38386759227417383,0.025326949398382103,-0.17717687097041643,0.9058766878714415]};
const diff=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])));
const cfg=(side,kind)=>({side,kind,amplitude:30,assetSha256:GESTURE_ASSET_SHA,faceOverlay:false});
test('measured directional shoulder primitives keep elbow and wrist fixed and prohibit extrapolation',()=>{
 for(const side of ['posX','negX'])for(const direction of ['raise','front','side','twist']){
 const key='R26H_'+side+'_';
 for(let i=0;i<=100;i++){
  const r=sampleShoulderPose({side,direction,amount:i/100,assetSha256:GESTURE_ASSET_SHA});
  assert.equal(Object.keys(r).length,3);assert.deepEqual(r[key+'elbow'],CONTRACT.idle[key+'elbow']);assert.deepEqual(r[key+'wrist'],CONTRACT.idle[key+'wrist']);assert.ok(Math.abs(Math.hypot(...r[key+'shoulder'])-1)<1e-12);
  if(i===0)assert.ok(diff(r[key+'shoulder'],CONTRACT.idle[key+'shoulder'])<1e-12);
  if(i===100&&direction!=='raise')assert.ok(diff(r[key+'shoulder'],measured[direction].map((x,j)=>side==='negX'&&(j===1||j===2)?-x:x))<1e-12);
 }
 }
 const valid={side:'posX',direction:'front',amount:.5,assetSha256:GESTURE_ASSET_SHA};
 for(const v of [{amount:1.1},{amount:-.1},{amount:NaN},{side:'bad'},{direction:'back'},{assetSha256:'wrong'}])assert.throws(()=>sampleShoulderPose({...valid,...v}));
});
test('diagnostic time axis reaches primitives, returns to Idle, and switches continuously',()=>{
 for(const side of ['posX','negX'])for(const direction of ['front','side','twist']){
 const c=cfg(side,'shoulder-'+direction),p=createGesturePlayer();
 const mid=sampleGesture({...c,phase:.5}),r=sampleShoulderPose({side,direction,amount:1,assetSha256:GESTURE_ASSET_SHA});
 assert.deepEqual(mid.rotations,r);
 for(const phase of [0,1])for(const [k,q] of Object.entries(sampleGesture({...c,phase}).rotations))assert.ok(diff(q,CONTRACT.idle[k])<1e-12);
 p.seek(c,.5);const a=p.pose({});p.change(cfg(side,'shoulder'),{});const b=p.pose({});
 for(const [k,q] of Object.entries(a.rotations))assert.ok(diff(q,b.rotations[k])<1e-12);
 p.resume();p.advance(.9,{});assert.ok(p.state().active);
 p.stop({});p.advance(.25,{});assert.equal(p.state().active,false);
 }
});
