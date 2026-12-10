import test from 'node:test';
import assert from 'node:assert/strict';
import {FMC50_SEAT_ASSET_SHA,CHIBI_SEAT_RIG,sampleSharedSeatPath} from '../tools/assets/fmc-chibi-pose-probe.mjs';
const sample=(a,b,t,options={})=>sampleSharedSeatPath({assetSha256:FMC50_SEAT_ASSET_SHA,from:a,to:b,phase:t,pelvisOffset:[0,0,0],...options});
test('dual-seat diagnostic shares rig and is reversible for supplied identical offsets',()=>{
 for(const a of ['stand','crouch','straight'])for(const b of ['stand','crouch','straight'])
 for(const t of [0,.125,.25,.5,.75,.875,1]){
  const x=sample(a,b,t),y=sample(b,a,1-t);
  assert.equal(x.rig,CHIBI_SEAT_RIG);assert.equal(x.admitted,false);
  for(const [k,q] of Object.entries(x.pose.rotations)){
   assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
   assert.ok(Math.abs(Math.abs(q.reduce((s,z,i)=>s+z*y.pose.rotations[k][i],0))-1)<1e-9);
  }
 }
});
test('shared path requires exact asset and explicit ground offset, keeps straight knees at standing',()=>{
 const x=sample('stand','straight',1),y=sample('stand','stand',0);
 for(const s of ['posX','negX'])assert.deepEqual(x.pose.rotations[s+'_knee'],y.pose.rotations[s+'_knee']);
 assert.throws(()=>sample('stand','crouch',0,{assetSha256:'wrong'}));
 assert.throws(()=>sample('stand','crouch',0,{pelvisOffset:undefined}));
 assert.throws(()=>sample('stand','crouch',NaN));
 assert.throws(()=>sample('stand','crouch',1,{crouchPitch:5}));
 const z=sample('stand','crouch',1,{crouchPitch:14,pelvisOffset:[0,-.0965852555168385,0]});
 assert.equal(z.pose.pelvisOffset[1],-.0965852555168385);
});
