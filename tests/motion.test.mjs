import test from 'node:test';
import assert from 'node:assert/strict';
import { samplePose,blend,springStep } from '../packages/pet-core/src/motion.ts';
test('all poses finite and squash positive',()=>{for(const motion of ['idle','walk','jump','sleep'])for(let i=0;i<300;i++){const p=samplePose(motion,i/60);assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.squash>0);}});
test('jump lifts and returns to ground',()=>{assert.equal(samplePose('jump',0).lift,0);assert.ok(samplePose('jump',.45).lift>.5);assert.equal(samplePose('jump',.95).lift,0);});
test('blend is clamped and exact at endpoints',()=>{const a=samplePose('idle',0),b=samplePose('sleep',0);assert.deepEqual(blend(a,b,-1),a);for(const k of Object.keys(b))assert.ok(Math.abs(blend(a,b,2)[k]-b[k])<1e-12);});
test('spring converges to target',()=>{let v=0,s=0;for(let i=0;i<240;i++)[s,v]=springStep(s,v,1,1/60);assert.ok(Math.abs(s-1)<.001);assert.ok(Math.abs(v)<.001);});
