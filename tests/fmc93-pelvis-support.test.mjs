import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePelvisSupport as sample} from '../tools/assets/fmc93-pelvis-support.mjs';
const pelvis=[0,-.7,.32];
const leg=s=>({hip:[s*.24,-.624781864406592,.335],knee:[s*.26,-.7208620334429004,.44339234953451464],ankle:[s*.26,-.8664485959546171,.34415166115742766]});
const legs={posX:leg(1),negX:leg(-1)},at=f=>sample({time:f/25,pelvis,legs});
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
test('193 samples preserve both leg lengths and ankle anchors',()=>{
 for(let f=0;f<=96;f+=.5){
  const r=at(f);assert.deepEqual(r.support,['posX','negX']);
  assert.deepEqual(r.physicalRequests,{});assert.equal(r.admitted,false);
  for(const s of r.support){
   const t=r.targets[s],l=legs[s];
   assert.deepEqual(t.ankle,l.ankle);
   assert.ok(Math.abs(dist(t.hip,t.knee)-dist(l.hip,l.knee))<1e-12);
   assert.ok(Math.abs(dist(t.knee,t.ankle)-dist(l.knee,l.ankle))<1e-12);
  }
 }
});
test('all neutral boundaries restore rest geometry',()=>{
 for(let f=0;f<=96;f+=8){
  const r=at(f);assert.ok(r.offset.every(x=>x===0));assert.ok(r.angles.every(x=>x===0));
  for(const s of r.support)for(const k of ['hip','knee','ankle'])assert.ok(dist(r.targets[s][k],legs[s][k])<1e-12);
 }
});
test('invalid or unreachable input fails closed',()=>{
 for(const time of [-1,NaN,Infinity,4])assert.throws(()=>sample({time,pelvis,legs}));
 assert.throws(()=>sample({time:0,pelvis,legs:{}}));
 assert.throws(()=>sample({time:0,pelvis,legs:{...legs,posX:{hip:[0,0,0],knee:[1,0,0],ankle:[2,0,0]}}}));
});
