import test from 'node:test';import assert from 'node:assert/strict';
import {sampleUpperTransition as sample} from '../tools/assets/fmc102-upper-transition.mjs';
test('convex bounded adjacent pose weights, no neutral between gesture peaks',()=>{
 for(let f=0;f<=80;f+=.5){
  const a=sample({time:f/25});assert.deepEqual(a.support,['posX','negX']);assert.equal(a.admitted,false);
  assert.ok(Object.values(a.weights).every(x=>x>=0&&x<=1));
  assert.ok(Math.abs(Object.values(a.weights).reduce((x,y)=>x+y,0)-1)<1e-12);
  if(f>=16&&f<=64)assert.equal(a.weights.idle,0);
  assert.equal(a.grip,a.weights.grab*.25);
 }
});
test('exact pose peaks and end neutral',()=>{
 for(const [f,k] of [[0,'idle'],[16,'wave'],[32,'raise'],[48,'hug'],[64,'grab'],[80,'idle']])assert.equal(sample({time:f/25}).weights[k],1);
});
test('invalid times fail closed',()=>{for(const time of [-1,NaN,Infinity,3.21])assert.throws(()=>sample({time}));});
