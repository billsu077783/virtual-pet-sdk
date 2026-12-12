import test from 'node:test';import assert from 'node:assert/strict';
import {sampleCoordinatedJump as sample} from '../tools/assets/fmc101-coordinated-jump.mjs';
import {sampleMovingJump as base} from '../tools/assets/fmc88-moving-jump.mjs';
const restAnkles={posX:[.26,-.866,.344],negX:[-.26,-.866,.344]};
test('preserves all locomotion targets and contact gates',()=>{
 for(const [mode,n] of [['walk',80],['run',68]])for(let f=0;f<=n;f+=.5){
  const args={mode,time:f/25,restAnkles},a=sample(args),b=base(args);
  for(const k of ['root','rootYaw','feet','support','flight','physicalRequests'])assert.deepEqual(a[k],b[k]);
  assert.equal(a.landingMorphWeight,b.physicalRequests.landing?.weight??0);
  if(!b.support.length)assert.equal(a.landingMorphWeight,0);
  assert.equal(a.admitted,false);
 }
});
test('phase bounded, no residual overlay at endpoints',()=>{
 for(const [mode,n,land] of [['walk',80,42],['run',68,36]])for(let f=0;f<=n;f+=.5){
  const a=sample({mode,time:f/25,restAnkles});
  assert.ok(Math.abs(a.armOverlay.shoulderX)<=8&&Math.abs(a.armOverlay.elbowX)<=6&&Math.abs(a.armOverlay.wristX)<=2);
  if(f<=land)assert.equal(a.tailActive,false);
  if(f===0||f===n){assert.ok(Object.values(a.armOverlay).every(x=>x===0));assert.ok(a.tailYaw.every(x=>x===0));}
 }
});
test('invalid mode, time and anchors fail closed',()=>{
 for(const args of [{mode:'idle',time:0,restAnkles},{mode:'walk',time:-1,restAnkles},{mode:'run',time:3,restAnkles},{mode:'walk',time:0,restAnkles:{}}])assert.throws(()=>sample(args));
});
