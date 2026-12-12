import test from 'node:test';
import assert from 'node:assert/strict';
import {ASSET_SHA,TARGETS,bindArmCorrective,sampleArmCorrective} from '../tools/assets/fmc106-arm-corrective.mjs';
const names=Array.from({length:34},(_,i)=>'existing'+i).concat(TARGETS);
test('exact reviewed asset binding',()=>{
 assert.deepEqual(bindArmCorrective({assetSha:ASSET_SHA,targetNames:names}).indices,[34,35]);
 assert.throws(()=>bindArmCorrective({assetSha:'bad',targetNames:names}));
 assert.throws(()=>bindArmCorrective({assetSha:ASSET_SHA,targetNames:[...names].reverse()}));
});
test('exclusive bounded weights and exact neutral',()=>{
 for(let f=0;f<=100;f+=.5){
  const a=sampleArmCorrective({time:f/25});assert.equal(a.admitted,false);
  assert.ok(a.weights.every(v=>v>=0&&v<=1));
  assert.ok(a.weights.filter(v=>v!==0).length<=1);
 }
 for(const t of [0,2,4])assert.deepEqual(sampleArmCorrective({time:t}).weights,[0,0]);
 assert.deepEqual(sampleArmCorrective({time:1}).weights,[1,0]);
 assert.deepEqual(sampleArmCorrective({time:3}).weights,[0,1]);
});
test('invalid time fails closed',()=>{for(const time of [-1,NaN,Infinity,4.01])assert.throws(()=>sampleArmCorrective({time}));});
