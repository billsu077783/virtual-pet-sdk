import test from 'node:test';
import assert from 'node:assert/strict';
import {createDiagnosticSession,runPersistentReference} from '../tools/native/fmc161-persistent-session.mjs';
test('persistent typed frames are deterministic and instance-local',()=>{
 const a=runPersistentReference(),b=runPersistentReference();assert.deepEqual(a,b);
 assert.equal(a.frames.length,8);assert.equal(a.frames[4][0],a.frames[5][0]);assert.ok(a.frames[6][0]>a.frames[5][0]);
 assert.equal(a.frames[7][0],0);assert.equal(a.isolated[0],0);assert.notDeepEqual(a.frames[0],a.isolated);
 const p=createDiagnosticSession(),q=createDiagnosticSession(),v=p.step(.1);assert.ok(v instanceof Float32Array);assert.equal(v.length,p.width);
 v.fill(99);assert.equal(q.step(0)[0],0);assert.ok(Math.abs(p.step(0)[0]-.1)<1e-6);
 assert.throws(()=>p.step(-1));assert.ok(Math.abs(p.step(0)[0]-.1)<1e-6);
});
