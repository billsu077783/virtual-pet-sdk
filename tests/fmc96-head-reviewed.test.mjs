import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleReviewedHeadNeck as sample} from '../tools/assets/fmc96-head-reviewed.mjs';
import {sampleHeadNeckProbe as old} from '../tools/assets/fmc91-head-neck.mjs';
const at=f=>sample({time:f/25});
test('restrict only the three observed collision directions',()=>{
 const peaks=[-20,35,-60,60,-20,20,-5,5,-5,5,-5,5];
 for(let i=0;i<12;i++)assert.ok(Math.abs(at(i*8+4).angle-peaks[i])<1e-12);
 for(let f=0;f<=96;f+=.5){
  const r=at(f),o=old({time:f/25});
  assert.equal(r.admitted,false);assert.deepEqual(r.physicalRequests,{});
  assert.equal(r.bone,o.bone);assert.equal(r.axis,o.axis);
  const limited=r.bone==='head_probe'&&((r.axis==='x'&&o.angle<0)||r.axis==='z');
  assert.ok(Math.abs(r.angle-o.angle*(limited?20/35:1))<1e-12);
  for(const q of Object.values(r.q))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);
 }
});
test('all neutral boundaries and invalid inputs',()=>{
 for(let f=0;f<=96;f+=8)for(const q of Object.values(at(f).q))assert.deepEqual(q,[0,0,0,1]);
 for(const time of [-1,NaN,Infinity,4])assert.throws(()=>sample({time}));
});
