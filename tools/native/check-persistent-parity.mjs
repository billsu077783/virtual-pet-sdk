import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runPersistentReference} from './fmc161-persistent-session.mjs';
const a=JSON.parse(await readFile(process.argv[2],'utf8')),b=runPersistentReference();
assert.deepEqual(a.layout,b.layout);
assert.equal(a.frames.length,8);
let count=0;
function compare(x,y){assert.equal(x.length,y.length);for(let k=0;k<y.length;k++){assert.ok(Number.isFinite(x[k])&&Math.abs(x[k]-y[k])<=1e-6*Math.max(1,Math.abs(y[k])),'channel '+k);count++;}}
for(let k=0;k<b.frames.length;k++)compare(a.frames[k],b.frames[k]);compare(a.isolated,b.isolated);
console.log('FMC161 persistent C parity:',count,'float32 values, 8 frames + independent instance, width',b.isolated.length);
