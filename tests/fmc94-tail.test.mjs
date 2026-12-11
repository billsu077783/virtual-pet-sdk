import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleTailProbe as sample} from '../tools/assets/fmc94-tail.mjs';
const at=f=>sample({time:f/25});
test('four normalized bounded tail rotations and no physical side effects',()=>{
 for(let f=0;f<=80;f+=.5){
  const r=at(f);assert.equal(Object.keys(r.q).length,4);
  for(const q of Object.values(r.q))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);
  assert.ok(r.angles.every(a=>Math.abs(a)<=18));assert.deepEqual(r.physicalRequests,{});assert.equal(r.admitted,false);
 }
});
test('six pose pulses and delayed wave return to neutral',()=>{
 for(const f of [0,8,16,24,32,40,48,80])assert.ok(at(f).angles.every(a=>a===0));
 assert.deepEqual(at(4).angles,[-12,-15,-12,-8]);assert.deepEqual(at(44).angles,[5,12,16,18]);
 for(let i=0;i<4;i++){assert.equal(at(48+2*i).angles[i],0);assert.notEqual(at(49+2*i).angles[i],0);assert.equal(at(74+2*i).angles[i],0);}
});
test('invalid time fails closed',()=>{for(const time of [-1,Infinity,NaN,3.21])assert.throws(()=>sample({time}));});
