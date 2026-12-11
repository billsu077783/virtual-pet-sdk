import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleRunTransition} from '../tools/assets/fmc86-run-refinement.mjs';
const restAnkles={posX:[.26,-.866,.344],negX:[-.26,-.866,.344]};
const s=f=>sampleRunTransition({time:f/25,restAnkles});
const close=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
test('four finite flight windows, no flight during walking or stop',()=>{
 for(let i=0;i<=184;i++){
  const f=i/2,r=s(f),expected=[35,45,55,65].some(k=>f>k&&f<k+3);
  assert.equal(r.flight,expected);
  if(expected)for(const side of Object.keys(restAnkles))assert.ok(r.feet[side].world[1]>restAnkles[side][1]);
  assert.equal(r.admitted,false);assert.deepEqual(r.physicalRequests,{});
 }
});
test('support anchors fixed until release',()=>{
 for(let i=0;i<184;i++){
  const a=s(i/2),b=s((i+1)/2);
  for(const side of a.support.filter(x=>b.support.includes(x)))for(let j=0;j<3;j++)close(a.feet[side].world[j],b.feet[side].world[j]);
 }
});
test('exact neutral start and stop, position and velocity continuous at boundaries',()=>{
 for(const side of Object.keys(restAnkles)){
  for(let j=0;j<3;j++)close(s(0).feet[side].world[j],restAnkles[side][j]);
  close(s(92).feet[side].world[2],restAnkles[side][2]+.68);
 }
 close(s(0).root[2],0);close(s(92).root[2],.68);
 const h=1e-5;
 for(const f of [16,28,35,38,45,48,55,58,65,68,80]){
  const a=s(f-h),b=s(f),c=s(f+h);
  for(let j=0;j<3;j++)close((b.root[j]-a.root[j])/h,(c.root[j]-b.root[j])/h,1e-5);
  for(const side of Object.keys(restAnkles))for(let j=0;j<3;j++)close(a.feet[side].world[j],c.feet[side].world[j],1e-6);
 }
});
test('invalid inputs rejected',()=>{
 for(const time of [-1,NaN,Infinity,3.69])assert.throws(()=>sampleRunTransition({time,restAnkles}));
 assert.throws(()=>sampleRunTransition({time:0,restAnkles:{}}));
});

test('aerial targets and run-only body coordination are bounded',()=>{
 for(let f=0;f<=92;f+=.5){
  const a=s(f),d=a.bodyDegrees;
  assert.ok(d.spinePitch>=0&&d.spinePitch<=6);
  close(d.shoulderPosX,-d.shoulderNegX);
  if(f<=28||f>=68)close(d.spinePitch,0);
  if(a.flight)assert.ok(a.root[1]>0);
 }
 assert.ok(s(36.5).root[1]>.055);
});
