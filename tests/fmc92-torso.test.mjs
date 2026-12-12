import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleTorsoProbe as sample} from '../tools/assets/fmc92-torso.mjs';
const at=f=>sample({time:f/25}),I=[0,0,0,1];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,`${a} vs ${b}`);
test('single-axis ownership and normalized quaternion targets',()=>{
 for(let f=0;f<=144;f+=.5){
  const r=at(f);
  for(const q of Object.values(r.q))close(Math.hypot(...q),1);
  if(r.bone!=='combined')for(const [k,q] of Object.entries(r.q))if(k!==r.bone)assert.deepEqual(q,I);
  assert.equal(r.admitted,false);assert.deepEqual(r.physicalRequests,{});
 }
});
test('neutral boundaries and exact signed peaks',()=>{
 const peaks=[-10,10,-5,5,-5,5,-10,10,-10,10,-10,10,-15,15,-10,10,-10,10];
 for(let i=0;i<=18;i++)for(const q of Object.values(at(i*8).q))assert.deepEqual(q,I);
 for(let i=0;i<18;i++)assert.equal(at(i*8+4).angle,peaks[i]);
});
test('same-axis joint angles sum to zero when compensated',()=>{
 for(let f=96;f<=144;f+=.5){
  const r=at(f),idx='xyz'.indexOf(r.axis);
  close(Object.values(r.q).reduce((sum,q)=>sum+2*Math.atan2(q[idx],q[3]),0),0);
 }
});
test('invalid time rejected',()=>{
 for(const time of [-1,NaN,Infinity,144/25+.01])assert.throws(()=>sample({time}));
});
