import test from 'node:test';import assert from 'node:assert/strict';
import {sampleContinuousLeap as sample} from '../tools/assets/fmc103-continuous-leap.mjs';
const restAnkles={posX:[.26,-.866,.344],negX:[-.26,-.866,.344]};
const at=f=>sample({time:f/25,restAnkles});
test('four running flight windows and one full leap, followed by grounded recovery',()=>{
 for(let f=0;f<=118;f+=.5){
  const a=at(f),expected=[35,45,55,65].some(s=>f>s&&f<s+3)||(f>72&&f<86);
  assert.equal(a.flight,expected);assert.equal(a.admitted,false);
  if(a.flight){assert.equal(a.landingMorphWeight,0);for(const s of Object.keys(restAnkles))assert.ok(a.feet[s].world[1]>restAnkles[s][1]);}
  if(f<=86||f>=96)assert.equal(a.landingMorphWeight,0);
 }
});
test('stationary world anchors during support and exact start/stop',()=>{
 for(let f=0;f<118;f+=.5){
  const a=at(f),b=at(f+.5);
  for(const s of a.support.filter(x=>b.support.includes(x)))for(let j=0;j<3;j++)assert.ok(Math.abs(a.feet[s].world[j]-b.feet[s].world[j])<1e-12);
 }
 assert.ok(Math.abs(at(118).root[2]-1.12)<1e-12);
 for(const s of Object.keys(restAnkles))assert.ok(Math.abs(at(118).feet[s].world[2]-restAnkles[s][2]-1.12)<1e-12);
});
test('root position and velocity remain continuous, including nonzero takeoff and landing speed',()=>{
 const h=1e-5;
 for(const f of [16,28,35,38,45,48,55,58,65,68,72,86,96,106]){
  const a=at(f-h),b=at(f),c=at(f+h);
  for(let i=0;i<3;i++)assert.ok(Math.abs((b.root[i]-a.root[i])/h-(c.root[i]-b.root[i])/h)<1e-5);
  for(const s of Object.keys(restAnkles))for(let i=0;i<3;i++)assert.ok(Math.abs(a.feet[s].world[i]-c.feet[s].world[i])<1e-5);
 }
 for(const f of [72,86])assert.ok((at(f+h).root[2]-at(f-h).root[2])/(2*h/25)>.3);
});
test('finite boundaries and invalid requests',()=>{
 for(const f of [0,118]){
  const a=at(f);assert.ok(Object.values(a.arm).every(x=>Object.values(x).every(v=>v===0)));assert.ok(a.tailYaw.every(x=>x===0));
 }
 for(const time of [-1,NaN,Infinity,4.73])assert.throws(()=>sample({time,restAnkles}));
 assert.throws(()=>sample({time:0,restAnkles:{}}));
});
