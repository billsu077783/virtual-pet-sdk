import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleFourStepTargets as sample} from '../tools/assets/fmc82-continuous-walk.mjs';
const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
test('four-step support stationary and swing bounded',()=>{
 for(let i=0;i<=128;i++){
  const t=i/32,p=Math.min(3,Math.floor(t)),r=sample({time:t});
  close(r.footOffsets[r.support][2],p*.12);
  close(r.footOffsets[r.support][1],0);
  assert.ok(r.footOffsets[r.swing][1]>=0&&r.footOffsets[r.swing][1]<=.055);
  assert.deepEqual(r.physicalRequests,{});assert.equal(r.admitted,false);
 }
});
test('exact endpoints and continuous root forward velocity',()=>{
 const f=t=>sample({time:t}).root[2],h=1e-6;
 close(f(0),0);close(f(4),.36);
 for(const t of [1,2,3])close((f(t)-f(t-h))/h,(f(t+h)-f(t))/h,1e-5);
 close((f(h)-f(0))/h,0,1e-5);close((f(4)-f(4-h))/h,0,1e-5);
 for(const v of Object.values(sample({time:4}).footOffsets))close(v[2],.36);
});
test('rejects out of range and nonfinite time',()=>{
 for(const time of [-1,NaN,Infinity,4.01])assert.throws(()=>sample({time}));
});
