import test from 'node:test';
import assert from 'node:assert/strict';
import {planRestPathInterruption as plan,sampleRestPathInterruption as sample} from '../packages/pet-core/src/physical-rest-path.mjs';
test('interruption brakes without discontinuity then returns to requested endpoint',()=>{
 const p=plan({start:0,end:1.5,position:.75,rate:1,target:0});
 assert.deepEqual(sample(p,0),{position:.75,rate:1});
 assert.deepEqual(sample(p,p.brakeDuration),{position:p.stop,rate:0});
 assert.deepEqual(sample(p,p.duration),{position:0,rate:0});
 for(let i=0;i<=100;i++){const s=sample(p,p.duration*i/100);assert.ok(s.position>=0&&s.position<=1.5);assert.ok(Math.abs(s.rate)<=1+1e-12);}
});
test('both directions, short remaining distance, stationary release',()=>{
 for(const rate of [-1,0,1]){
  const p=plan({start:0,end:1.5,position:rate<0?.01:1.49,rate,target:rate<0?1.5:0});
  assert.ok(p.stop>=0&&p.stop<=1.5);
  assert.deepEqual(sample(p,p.duration),{position:p.target,rate:0});
 }
});
test('invalid or outward boundary rates fail closed',()=>{
 for(const r of [{position:1.5,rate:1},{position:0,rate:-1},{position:.5,rate:1.1},{position:NaN,rate:0}]){
  assert.throws(()=>plan({start:0,end:1.5,target:0,...r}));
 }
});
