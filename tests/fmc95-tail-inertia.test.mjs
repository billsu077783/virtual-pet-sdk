import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleTailImpulse as impulse,sampleCombinedBody as body} from '../tools/assets/fmc95-tail-inertia.mjs';
const one=[{time:.4,strength:.8}];
test('no impulse or disabled means exact neutral, including before trigger',()=>{
 for(let i=0;i<=200;i++){const time=i/50;
  for(const r of [impulse({time,events:[]}),impulse({time,events:one,enabled:false})]){assert.deepEqual(r.angles,[0,0,0,0]);assert.equal(r.active,false);}
  if(time<=.4||time>=1.48)assert.equal(impulse({time,events:one}).active,false);
 }
});
test('bounded normalized rotations, delayed and signed response',()=>{
 for(let i=0;i<=200;i++){const time=i/100,r=impulse({time,events:one}),n=impulse({time,events:[{time:.4,strength:-.8}]});
  for(let k=0;k<4;k++){assert.ok(Math.abs(r.angles[k])<=[6,9,12,15][k]);assert.ok(Math.abs(r.angles[k]+n.angles[k])<1e-12);if(time<=.4+k*.04)assert.equal(r.angles[k],0);}
  for(const q of Object.values(r.q))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);
 }
 assert.ok(impulse({time:.5,events:one}).angles[0]>0);
 assert.ok(impulse({time:.8,events:one}).angles[0]<0);
});
test('overlapping impulses remain bounded, expire and do not activate after stop',()=>{
 const events=Array.from({length:16},()=>({time:.2,strength:1}));
 assert.ok(impulse({time:.3,events}).angles[0]<=6);
 assert.equal(impulse({time:2,events}).active,false);
});
test('two signed body sequences return exactly to neutral, support locked',()=>{
 for(let f=0;f<=96;f+=.5){const r=body({time:f/25});assert.deepEqual(r.support,['posX','negX']);assert.equal(r.admitted,false);}
 for(const f of [0,48,96]){const r=body({time:f/25});for(const k of ['root','pelvis','spine','chest','headWorld'])assert.ok(r[k].every(v=>v===0));assert.equal(r.tail.active,false);}
 assert.ok(body({time:22/25}).tail.active);assert.ok(body({time:70/25}).tail.active);
});
test('invalid input fails closed',()=>{
 for(const time of [-1,Infinity,NaN])assert.throws(()=>impulse({time,events:one}));
 assert.throws(()=>impulse({time:0,events:[{time:0,strength:2}]}));assert.throws(()=>body({time:4}));
});
