import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleFmc84} from '../tools/assets/fmc84-gait-variants.mjs';
const restAnkles={posX:[.26,-.8664486,.34415166],negX:[-.26,-.8664486,.34415166]};
const sample=(mode,time)=>sampleFmc84({mode,time,restAnkles});
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
for(const [mode,frames] of [['reverse',[16,16,16,16]],['pace',[20,16,12,10]]]){
 test(`${mode}: support world position and heading invariant`,()=>{
  let start=0;
  for(const n of frames){
   const r=sample(mode,(start+.01)/25);
   for(let i=0;i<2*n;i++){
    const a=sample(mode,(start+.01+(n-.02)*i/(2*n))/25);
    assert.equal(a.support,r.support);
    for(let j=0;j<3;j++)close(a.feet[a.support].world[j],r.feet[r.support].world[j]);
    close(a.feet[a.support].yaw,r.feet[r.support].yaw);
    assert.deepEqual(a.physicalRequests,{});assert.equal(a.admitted,false);
   }
   start+=n;
  }
 });
 test(`${mode}: C1 root and continuous foot phase boundaries`,()=>{
  let start=0;const h=1e-7;
  for(const n of frames.slice(0,-1)){
   start+=n;const t=start/25,a=sample(mode,t-h),c=sample(mode,t),b=sample(mode,t+h);
   for(let j=0;j<3;j++)close((c.root[j]-a.root[j])/h,(b.root[j]-c.root[j])/h,1e-5);
   close((c.rootYaw-a.rootYaw)/h,(b.rootYaw-c.rootYaw)/h,1e-5);
   for(const s of ['posX','negX']){
    for(let j=0;j<3;j++)close(a.feet[s].world[j],b.feet[s].world[j],1e-6);
    close(a.feet[s].yaw,b.feet[s].yaw,1e-6);
   }
  }
  const end=sample(mode,frames.reduce((a,b)=>a+b)/25);
  close(end.rootYaw,mode==='reverse'?-Math.PI/6:0);
  for(const s of ['posX','negX'])close(end.feet[s].yaw,end.rootYaw);
  if(mode==='pace')close(end.root[2],.36);
 });
}
test('invalid mode, time and anchors fail closed',()=>{
 for(const t of [-1,NaN,Infinity,2.57])assert.throws(()=>sample('reverse',t));
 assert.throws(()=>sample('run',0));assert.throws(()=>sampleFmc84({mode:'pace',time:0,restAnkles:{}}));
});
