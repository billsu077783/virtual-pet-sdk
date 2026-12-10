import test from 'node:test';
import assert from 'node:assert/strict';
import {REST_TAIL_CHAIN,sampleRestWorldTail} from '../tools/assets/fmc-rest-world-tail.mjs';
const I=[0,0,0,1],rx=d=>[Math.sin(d*Math.PI/360),0,0,Math.cos(d*Math.PI/360)];
const same=(a,b)=>Math.abs(Math.abs(a.reduce((s,x,i)=>s+x*b[i],0))-1)<1e-10;
test('world orientation cancels parent rotation while preserving endpoint locals',()=>{
 const from={rootRotation:I,rotations:{}};
 const to={rootRotation:rx(90),rotations:{tail_base:rx(-90)}};
 const current={rootRotation:rx(45),rotations:{}};
 const m=sampleRestWorldTail({from,to,current,phase:.5});
 assert.ok(same(m.rotations.tail_base,rx(-45)));
 for(const key of REST_TAIL_CHAIN)assert.ok(same(m.world[key],I));
 for(const [phase,p] of [[0,from],[1,to]]){
  const a=sampleRestWorldTail({from,to,current:p,phase});
  for(const key of REST_TAIL_CHAIN)assert.ok(same(a.rotations[key],p.rotations[key]??I));
  assert.equal(a.admitted,false);
 }
});
test('pelvis participates; delayed tail still ends exactly and input remains unchanged',()=>{
 const from={rootRotation:I,rotations:{pelvis_probe:rx(20),tail_base:rx(-20),tail_mid:rx(15)}};
 const to={rootRotation:rx(90),rotations:{pelvis_probe:rx(-30),tail_base:rx(-10),tail_mid:rx(-10),tail_bend:rx(45)}};
 const current={rootRotation:rx(45),rotations:{pelvis_probe:rx(-5)}};
 const old=JSON.stringify([from,to,current]);
 const a=sampleRestWorldTail({from,to,current,phase:.5}),b=sampleRestWorldTail({from,to,current,phase:.5,curve:'late'});
 assert.ok(!same(a.world.tail_base,b.world.tail_base));
 for(const m of [a,b])for(const q of Object.values(m.rotations))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);
 for(const curve of ['same','late','early']){
  const m=sampleRestWorldTail({from,to,current:to,phase:1,curve});
  for(const key of REST_TAIL_CHAIN)assert.ok(same(m.rotations[key],to.rotations[key]??I));
 }
 assert.equal(JSON.stringify([from,to,current]),old);
});
test('invalid phase, curve and quaternion fail closed',()=>{
 const p={rootRotation:I,rotations:{}};
 for(const phase of [-1,1.1,NaN])assert.throws(()=>sampleRestWorldTail({from:p,to:p,current:p,phase}));
 assert.throws(()=>sampleRestWorldTail({from:p,to:p,current:p,phase:.5,curve:'unknown'}));
 assert.throws(()=>sampleRestWorldTail({from:{rootRotation:[0,0,0,0],rotations:{}},to:p,current:p,phase:.5}));
});
