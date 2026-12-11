import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePawTarget as sample} from '../tools/assets/fmc99-paw-target.mjs';
test('bilateral mirrored offsets, bounded and finite, double support',()=>{
 for(const kind of ['raise','hug'])for(const strength of [0,.5,1])for(let f=0;f<=100;f++){
  const r=sample({kind,time:f/50,strength});
  const p=r.wristOffsets.posX,n=r.wristOffsets.negX;
  assert.ok(p.every(Number.isFinite)&&n.every(Number.isFinite));
  assert.ok(Math.abs(p[0]+n[0])<1e-12&&p[1]===n[1]&&p[2]===n[2]);
  assert.ok(Math.abs(p[0])<=.145*.45&&Math.abs(p[1])<=.27*.45&&Math.abs(p[2])<=.055*.45);
  assert.deepEqual(r.support,['posX','negX']);assert.equal(r.admitted,false);
  if(strength===0||f===0||f===100)assert.ok([...p,...n].every(v=>v===0));
 }
});
test('raise targets up and hug targets inward',()=>{
 const a=sample({kind:'raise',time:1}),b=sample({kind:'hug',time:1});
 assert.ok(a.wristOffsets.posX[1]>0&&b.wristOffsets.posX[0]<0);
});
test('reject invalid input',()=>{for(const x of [{kind:'waveNeg',time:0},{kind:'raise',time:-1},{kind:'hug',time:NaN},{kind:'raise',time:0,strength:2}])assert.throws(()=>sample(x));});
