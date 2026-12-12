import test from 'node:test';
import assert from 'node:assert/strict';
import {runKernelScenario,clonePoseRecord} from '../tools/native/fmc161-kernel-scenario.mjs';
test('shared production computation on synthetic authored-pose provider',()=>{
 const a=runKernelScenario(),b=runKernelScenario();assert.deepEqual(a,b);
 assert.equal(a.frames.length,8);const [emotion,tail,blend,walk,contact,paused,resumed,reset]=a.frames;
 assert.equal(emotion.emotion,'clingy');assert.ok(tail.pose.transforms.find(x=>x.name==='tail_tip').matrix.some((v,i)=>v!==emotion.pose.transforms.find(x=>x.name==='tail_tip').matrix[i]));
 assert.ok(blend.time<walk.time);assert.equal(contact.ownership.contact,true);assert.equal(paused.time,contact.time);assert.ok(resumed.time>paused.time);assert.equal(reset.time,0);
 const original={a:[{b:undefined},1]};const copy=clonePoseRecord(original);assert.deepEqual(copy,original);assert.notEqual(copy.a,original.a);
});
