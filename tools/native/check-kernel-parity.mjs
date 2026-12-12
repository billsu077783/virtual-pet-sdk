import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {runKernelScenario} from './fmc161-kernel-scenario.mjs';
const actual=JSON.parse(await readFile(process.argv[2],'utf8')),expected=runKernelScenario();
let numbers=0;
function compare(a,b,path='root'){
 if(typeof b==='number'){assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=1e-6*Math.max(1,Math.abs(b)),path+': '+a+' vs '+b);numbers++;return;}
 if(b===null||typeof b!=='object'){assert.equal(a,b,path);return;}
 assert.ok(a!==null&&typeof a==='object',path);
 assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),path);
 for(const k of Object.keys(b))compare(a[k],b[k],path+'.'+k);
}
compare(actual,expected);
assert.equal(expected.frames.length,8);
console.log('FMC161 native VM parity:',expected.frames.length,'frames,',numbers,'numeric channels (1e-6 tolerance)');
