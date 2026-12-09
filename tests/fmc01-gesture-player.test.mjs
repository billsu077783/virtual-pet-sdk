import test from 'node:test';
import assert from 'node:assert/strict';
import {createGesturePlayer,TRANSITION_SECONDS} from '../apps/pet-lab/src/fmc01-gesture-player.mjs';
import {resolvePose} from '../packages/pet-core/src/fmc01-contract.mjs';
import {GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
const c=(side='posX',amplitude=30,faceOverlay=false)=>({side,amplitude,faceOverlay,assetSha256:GESTURE_ASSET_SHA});
const v={'R26H_posX_shoulder.x':15,'R26H_negX_elbow.y':20,'extra.posX_paw':-.4,'extra.negX_paw':.3,'face.jaw':.5,'extra.breath':.2,'head.yaw':20};
function close(a,b,tol=1e-11){
 for(const [k,q] of Object.entries(a.rotations)){
 const r=b.rotations[k];
 assert.ok(Math.min(Math.hypot(...q.map((x,i)=>x-r[i])),Math.hypot(...q.map((x,i)=>x+r[i])))<tol,k);}
 for(const [k,w] of Object.entries(a.morphs))for(let i=0;i<w.length;i++)assert.ok(Math.abs(w[i]-b.morphs[k][i])<tol,k);
 assert.deepEqual(a.translation,b.translation);
 assert.ok(Math.hypot(...a.tongue.map((x,i)=>x-b.tongue[i]))<tol);
}
test('start, change side, repeated interruption and stop have no instantaneous pose jump',()=>{
 const p=createGesturePlayer(),original=JSON.stringify(v),base=resolvePose(v,'integrated',{psd:false});
 p.start(c(),v);close(base,p.pose(v));p.advance(.8,v);
 let before=p.pose(v);p.change(c('negX',45,true),v);close(before,p.pose(v));
 assert.ok(p.owns('R26H_posX_shoulder.x')&&p.owns('R26H_negX_shoulder.x'));
 p.advance(.12,v);before=p.pose(v);p.change(c('posX',15),v);close(before,p.pose(v));
 p.advance(.07,v);before=p.pose(v);p.stop(v);close(before,p.pose(v));
 p.advance(TRANSITION_SECONDS,v);close(base,p.pose(v));assert.equal(p.state().active,false);
 assert.equal(JSON.stringify(v),original);
});
test('paused transition holds pose, resume releases outgoing arm; unrelated controls remain live',()=>{
 const p=createGesturePlayer();p.seek(c(),.5);const before=p.pose(v);
 p.change(c('negX'),v);p.advance(1,v);close(before,p.pose(v));
 p.resume();p.advance(.25,v);assert.equal(p.owns('R26H_posX_shoulder.x'),false);
 const changed={...v,'head.yaw':-15,'face.jaw':.7,'root.y':.2};
 const b=resolvePose(changed,'integrated',{psd:false}),actual=p.pose(changed);
 assert.deepEqual(actual.rotations.head_probe,b.rotations.head_probe);
 assert.deepEqual(actual.rotations.jaw_probe,b.rotations.jaw_probe);
 assert.deepEqual(actual.translation,b.translation);assert.deepEqual(actual.tongue,b.tongue);
});
test('elapsed time gives same phase and pose across different frame rates and completion',()=>{
 for(const side of ['posX','negX'])for(const amp of [15,30,45]){
 const a=createGesturePlayer(),b=createGesturePlayer();a.start(c(side,amp,true),v);b.start(c(side,amp,true),v);
 for(let i=0;i<48;i++)a.advance(1/60,v);
 for(let i=0;i<24;i++)b.advance(1/30,v);
 close(a.pose(v),b.pose(v));
 a.advance(3,v);b.advance(3,v);assert.equal(a.state().active,false);close(a.pose(v),b.pose(v));
 }
});
test('invalid config and time rejected, explicit seek and clear deterministic',()=>{
 const p=createGesturePlayer();assert.throws(()=>p.start({...c(),assetSha256:'x'},v));assert.throws(()=>p.seek(c(),NaN));assert.throws(()=>p.advance(-1,v));
 p.seek(c(),.5);assert.equal(p.state().playing,false);p.clear();assert.equal(p.state().active,false);close(p.pose(v),resolvePose(v,'integrated',{psd:false}));
});
test('rapid retarget stress keeps finite unit rotations and exact interruption continuity',()=>{
 const p=createGesturePlayer();p.start(c(),v);
 for(let i=0;i<240;i++){
 p.advance(.013+(i%5)*.004,v);
 const before=p.pose(v);
 p.change(c(i%2?'posX':'negX',[15,30,45][i%3],!!(i%2)),v);
 close(before,p.pose(v));
 for(const q of Object.values(p.pose(v).rotations))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-10);
 }
 p.stop(v);p.advance(.25,v);assert.equal(p.state().active,false);
});
