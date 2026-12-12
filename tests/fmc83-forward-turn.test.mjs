import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleForwardTurn} from '../tools/assets/fmc83-forward-turn.mjs';
const restAnkles={posX:[.26,-.8664486,.34415166],negX:[-.26,-.8664486,.34415166]};
const sample=time=>sampleForwardTurn({time,restAnkles});
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
test('support position and yaw remain fixed in every phase',()=>{
 for(let p=0;p<4;p++){
  const r=sample((p+.01)*.64);
  for(let i=0;i<=30;i++){
   const x=sample((p+.01+.98*i/30)*.64);
   for(let j=0;j<3;j++)close(x.feet[x.support].world[j],r.feet[r.support].world[j]);
   close(x.feet[x.support].yaw,r.feet[r.support].yaw);
   assert.deepEqual(x.physicalRequests,{});assert.equal(x.admitted,false);
  }
 }
});
test('continuous feet and yaw at phase switches, exact final heading',()=>{
 const h=1e-7;
 for(const t of [.64,1.28,1.92]){
  const a=sample(t-h),b=sample(t+h);
  for(const side of ['posX','negX']){
   for(let j=0;j<3;j++)close(a.feet[side].world[j],b.feet[side].world[j],1e-6);
   close(a.feet[side].yaw,b.feet[side].yaw,1e-6);
  }
  const c=sample(t);
  close((c.rootYaw-a.rootYaw)/h,(b.rootYaw-c.rootYaw)/h,1e-5);
 }
 const end=sample(2.56);
 close(end.rootYaw,Math.PI/6);
 for(const s of ['posX','negX'])close(end.feet[s].yaw,end.rootYaw);
});
test('reject invalid inputs',()=>{
 for(const t of [-1,NaN,Infinity,2.57])assert.throws(()=>sample(t));
 assert.throws(()=>sampleForwardTurn({time:0,restAnkles:{}}));
});
