import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleMovingJump} from '../tools/assets/fmc88-moving-jump.mjs';
const restAnkles={posX:[.26,-.866,.344],negX:[-.26,-.866,.344]};
const s=(mode,f)=>sampleMovingJump({mode,time:f/25,restAnkles});
const close=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
for(const [mode,frames,dist] of [['walk',[0,16,28,42,54,66,80],.48],['run',[0,12,22,36,46,56,68],.58]]){
 test(`${mode}: contact gates and support locks`,()=>{
  for(let f=0;f<=frames[6];f+=.5){
   const r=s(mode,f),jump=f>frames[2]&&f<frames[3],shortFlight=mode==='run'&&f>19&&f<22;
   assert.equal(r.flight,jump||shortFlight);
   if(r.flight)for(const side of Object.keys(restAnkles))assert.ok(r.feet[side].world[1]>restAnkles[side][1]);
   assert.equal(!!r.physicalRequests.landing,f>frames[3]&&f<frames[4]);
   assert.equal(r.admitted,false);
   if(f<frames[6]){
    const n=s(mode,f+.5);
    for(const side of r.support.filter(x=>n.support.includes(x)))for(let j=0;j<3;j++)close(r.feet[side].world[j],n.feet[side].world[j]);
   }
  }
 });
 test(`${mode}: C1 root and continuous feet at phase boundaries`,()=>{
  const h=1e-5;
  for(const f of [...frames.slice(1,-1),...(mode==='run'?[19]:[])]){
   const a=s(mode,f-h),b=s(mode,f),c=s(mode,f+h);
   for(let j=0;j<3;j++)close((b.root[j]-a.root[j])/h,(c.root[j]-b.root[j])/h,1e-5);
   for(const side of Object.keys(restAnkles))for(let j=0;j<3;j++)close(a.feet[side].world[j],c.feet[side].world[j],1e-6);
  }
  close(s(mode,0).root[2],0);close(s(mode,frames[6]).root[2],dist);
  for(const side of Object.keys(restAnkles))close(s(mode,frames[6]).feet[side].world[2],restAnkles[side][2]+dist);
  for(const f of [frames[2],frames[3]])assert.ok((s(mode,f+h).root[2]-s(mode,f-h).root[2])/(2*h/25)>.1);
 });
}
test('invalid inputs fail closed',()=>{
 for(const f of [-1,Infinity,NaN,81])assert.throws(()=>s('walk',f));
 assert.throws(()=>s('idle',0));assert.throws(()=>sampleMovingJump({mode:'run',time:0,restAnkles:{}}));
});
