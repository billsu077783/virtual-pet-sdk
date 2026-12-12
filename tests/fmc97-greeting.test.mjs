import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleGreeting as sample} from '../tools/assets/fmc97-greeting.mjs';
test('intent and contact ownership, bounded and finite',()=>{
 for(const side of ['posX','negX'])for(const strength of [0,.5,1])for(let i=0;i<=100;i++){
  const r=sample({time:i/50,side,strength});
  assert.deepEqual(r.support,['posX','negX']);assert.equal(r.arm.side,side);assert.equal(r.arm.kind,'wave');assert.equal(r.arm.weight,.45*strength);
  assert.equal(r.admitted,false);
  for(const k of ['root','pelvis','spine','chest','headWorld'])assert.ok(r[k].every(Number.isFinite));
  if(strength===0||i===0||i===100){for(const k of ['root','pelvis','spine','chest','headWorld'])assert.ok(r[k].every(v=>v===0));assert.equal(r.tail.active,false);}
 }
});
test('body signs mirror with the intent',()=>{
 for(let i=0;i<=100;i++){const time=i/50,a=sample({time}),b=sample({time,side:'negX'});
 for(const [k,j] of [['root',0],['pelvis',2],['spine',2],['chest',1],['headWorld',1],['headWorld',2]])assert.ok(Math.abs(a[k][j]+b[k][j])<1e-12);
 assert.ok(a.tail.angles.every((v,j)=>Math.abs(v+b.tail.angles[j])<1e-12));}
});
test('invalid inputs fail closed',()=>{
 for(const x of [{time:-1},{time:NaN},{time:2.01},{time:0,side:'both'},{time:0,strength:2}])assert.throws(()=>sample(x));
});
