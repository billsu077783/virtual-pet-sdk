import test from 'node:test';
import assert from 'node:assert/strict';
import {createMobileProbeSession} from '../tools/native/fmc161-mobile-session.mjs';
test('synthetic native projection retains actual clock, motion, tail and breath',()=>{
 const a=createMobileProbeSession(),b=createMobileProbeSession();
 assert.equal(a.width,18);assert.deepEqual(JSON.parse(a.layoutJSON),{version:1,nodes:['ProbeJoint'],morphs:[{name:'ProbeMesh',count:1}]});
 assert.equal(a.command(1),true);const first=a.step(.25);assert.equal(a.command(2,.8),true);
 const second=a.step(.24);assert.ok(second instanceof Float32Array);assert.equal(second.length,18);
 assert.ok(second.slice(1,13).some((x,i)=>x!==first[i+1]));assert.ok(second[17]>=0&&second[17]<=1);
 a.command(3);const third=a.step(.3);assert.notEqual(third[13],second[13]);assert.equal(b.step(0)[0],0);
 a.command(5);assert.equal(a.step(1)[0],third[0]);a.command(7);assert.equal(a.step(0)[0],0);
});
