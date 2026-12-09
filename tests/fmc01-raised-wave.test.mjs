import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleGesture,GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
import {CONTRACT,resolvePose} from '../packages/pet-core/src/fmc01-contract.mjs';
import {createGesturePlayer} from '../apps/pet-lab/src/fmc01-gesture-player.mjs';
const fixture={"posX":{"2":[0.041235054030353616,0.40145749201868436,0.0929436624975129,0.9102159238459467],"5":[-0.043386356416647405,-0.3993017197004229,-0.19634234184306995,-0.8944973144290327],"8":[0.003631617256979732,0.4118609851115188,0.06464086800143039,0.908943836814514],"17":[-0.054445095614744685,-0.39451254480336845,-0.23006243094176268,-0.8879565650556553]},"negX":{"2":[0.03814227909311971,-0.4001336772724917,-0.08970359884757803,0.9112581803263929],"5":[-0.03719530486873569,0.3979294149686648,0.1899629085933492,-0.8967623895755066],"8":[-0.002529005836168982,-0.4110880822098221,-0.058198059215505735,0.9097324764446303],"17":[-0.04932262311639222,0.39263937557520645,0.22472159970171868,-0.8904503367534492]}};
const dist=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])));
const config=(side,kind='raised')=>({side,kind,amplitude:30,assetSha256:GESTURE_ASSET_SHA,faceOverlay:false});
test('raised wave agrees with independent intermediate measured wrist quaternions',()=>{
 for(const side of ['posX','negX'])for(const [frame,q] of Object.entries(fixture[side]))assert.ok(dist(sampleGesture({...config(side),phase:Number(frame)/20}).rotations['R26H_'+side+'_wrist'],q)<1e-12);
});
test('raised wave fixed amplitude and exact Idle return with exclusive arm ownership',()=>{
 for(const side of ['posX','negX'])for(let i=0;i<=300;i++){
 const phase=i/300,x=sampleGesture({...config(side),phase}),y=sampleGesture({...config(side),phase,amplitude:45});
 assert.deepEqual(x,y);assert.equal(Object.keys(x.rotations).length,3);
 for(const [k,q] of Object.entries(x.rotations)){assert.ok(k.includes(side));assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);if(i===0||i===300)assert.ok(dist(q,CONTRACT.idle[k])<1e-12);}
 }
 assert.throws(()=>sampleGesture({...config('posX','unknown'),phase:.2}));
});
test('switching raised and forward waves retains current displayed pose then restarts phase',()=>{
 const p=createGesturePlayer(),v={'face.jaw':.4,'head.yaw':12};
 p.start(config('posX','forward'),v);p.advance(.9,v);const a=p.pose(v);
 p.change(config('posX'),v);assert.equal(p.state().phase,0);
 const b=p.pose(v);for(const k of Object.keys(a.rotations))assert.ok(dist(a.rotations[k],b.rotations[k])<1e-12);
 assert.deepEqual(b.morphs,a.morphs);p.advance(1.05,v);
 const c=p.pose(v);assert.ok(dist(c.rotations.R26H_posX_elbow,CONTRACT.idle.R26H_posX_elbow)>.1);
 p.stop(v);p.advance(.25,v);assert.equal(p.state().active,false);
 assert.deepEqual(p.pose(v),resolvePose(v,'integrated',{psd:false}));
});
