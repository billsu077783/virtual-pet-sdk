import test from 'node:test';
import assert from 'node:assert/strict';
import {createVerifiedRealSession} from '../tools/native/fmc161-real-session.mjs';
test('native real-session candidate rejects unadmitted layouts',()=>{
 assert.throws(()=>createVerifiedRealSession(new ArrayBuffer(1)),/size mismatch/);
 assert.throws(()=>createVerifiedRealSession(new ArrayBuffer(36344340)),/invalid GLB/);
});
