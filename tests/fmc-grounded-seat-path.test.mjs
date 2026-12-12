import test from 'node:test';
import assert from 'node:assert/strict';
import {FMC50_SEAT_ASSET_SHA} from '../tools/assets/fmc-chibi-pose-probe.mjs';
import {sampleGroundedSeatPathProbe} from '../tools/assets/fmc-grounded-seat-path.mjs';
const anchors={stand:[0,0,0],crouch:[0,-.087893133,-.141],straight:[0,-.051871047,-.335]};
const sample=(from,to,phase,extra={})=>sampleGroundedSeatPathProbe({assetSha256:FMC50_SEAT_ASSET_SHA,from,to,phase,...extra});
const close=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<1e-9);
test('grounded path shares exact endpoint anchors, and reverse retraces root and rotations',()=>{
 for(const a of Object.keys(anchors))for(const b of Object.keys(anchors)){
  close(sample(a,b,0).rootOffset,anchors[a]);close(sample(a,b,1).rootOffset,anchors[b]);
  for(let i=0;i<=64;i++){
   const t=i/64,x=sample(a,b,t),y=sample(b,a,1-t);
   close(x.rootOffset,y.rootOffset);close(x.pose.translation,x.rootOffset);
   assert.deepEqual(x.pose.pelvisOffset,[0,0,0]);assert.equal(x.admitted,false);
   for(const [k,q] of Object.entries(x.pose.rotations)){
    assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
    assert.ok(Math.abs(Math.abs(q.reduce((s,z,j)=>s+z*y.pose.rotations[k][j],0))-1)<1e-9);
   }
  }
 }
});
test('root compensation is monotone in forward direction, smooth at stationary endpoint, and uses standing origin',()=>{
 for(const [a,b] of [['stand','crouch'],['crouch','straight'],['stand','straight']]){
  let prev=sample(a,b,0).rootOffset[2];
  for(let i=1;i<=128;i++){const z=sample(a,b,i/128).rootOffset[2];assert.ok(z<=prev+1e-12);prev=z;}
  const h=1e-6;
  assert.ok(Math.hypot(...sample(a,b,h).rootOffset.map((v,i)=>v-anchors[a][i]))/h<1e-3);
  assert.ok(Math.hypot(...sample(a,b,1-h).rootOffset.map((v,i)=>v-anchors[b][i]))/h<1e-3);
 }
 const x=sample('stand','crouch',1,{origin:[2,3,4]});close(x.pose.translation,[2,3-.087893133,4-.141]);
 assert.throws(()=>sample('stand','crouch',.5,{assetSha256:'wrong'}));
 assert.throws(()=>sample('stand','crouch',NaN));
 assert.throws(()=>sample('stand','lie',.5));
 assert.throws(()=>sample('stand','straight',.5,{origin:[0,NaN,0]}));
});
