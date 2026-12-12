import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleUpperIntent as intent,sampleUpperSequence as seq} from '../tools/assets/fmc98-upper-intents.mjs';
test('three upper intents preserve double support and bounded arm weight',()=>{
 for(const kind of ['waveNeg','raise','hug'])for(const strength of [0,.5,1])for(let i=0;i<=100;i++){
  const r=intent({kind,time:i/50,strength});
  assert.equal(r.kind,kind);assert.deepEqual(r.support,['posX','negX']);assert.equal(r.admitted,false);
  assert.equal(r.arm.weight,({waveNeg:.45,raise:.40,hug:.35}[kind])*strength);
  assert.equal(r.arm.side,kind==='waveNeg'?'negX':'both');
  for(const k of ['root','pelvis','spine','chest','headWorld'])assert.ok(r[k].every(Number.isFinite));
  if(strength===0||i===0||i===100){
   for(const k of ['root','pelvis','spine','chest','headWorld'])assert.ok(r[k].every(x=>x===0));
   assert.equal(r.tail.active,false);
  }
 }
});
test('sequence switches intents at neutral boundaries',()=>{
 for(let f=0;f<=150;f+=.5){const r=seq({time:f/25});assert.equal(r.kind,f<50?'waveNeg':f<100?'raise':'hug');}
 for(const time of [0,2,4,6]){const r=seq({time});for(const k of ['root','pelvis','spine','chest','headWorld'])assert.ok(r[k].every(x=>x===0));assert.equal(r.tail.active,false);}
});
test('invalid inputs rejected',()=>{
 for(const time of [-1,NaN,Infinity,6.01])assert.throws(()=>seq({time}));
 for(const x of [{kind:'both',time:0},{kind:'hug',time:2.01},{kind:'raise',time:0,strength:2}])assert.throws(()=>intent(x));
});
