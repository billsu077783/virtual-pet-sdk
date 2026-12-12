import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleHeadNeckProbe as sample} from '../tools/assets/fmc91-head-neck.mjs';
const at=f=>sample({time:f/25});
test('one independent bone axis; normalized rotations and bounded amplitude',()=>{
 for(let f=0;f<=96;f+=.5){
  const r=at(f),other=r.bone==='head_probe'?'neck_probe':'head_probe';
  assert.deepEqual(r.q[other],[0,0,0,1]);
  assert.ok(Math.abs(Math.hypot(...r.q[r.bone])-1)<1e-12);
  assert.ok(Math.abs(r.angle)<=(r.bone==='neck_probe'?5:r.axis==='y'?60:35));
  assert.deepEqual(r.physicalRequests,{});assert.equal(r.admitted,false);
 }
});
test('neutral at every phase boundary and exact signed peaks',()=>{
 const peaks=[-35,35,-60,60,-35,35,-5,5,-5,5,-5,5];
 for(let i=0;i<=12;i++)for(const q of Object.values(at(i*8).q))assert.deepEqual(q,[0,0,0,1]);
 for(let i=0;i<12;i++)assert.equal(at(i*8+4).angle,peaks[i]);
});
test('invalid times rejected',()=>{
 for(const time of [-1,NaN,Infinity,96/25+.01])assert.throws(()=>sample({time}));
});
