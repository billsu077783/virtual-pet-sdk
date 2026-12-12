// Private regression of a CI-built mobile JS bundle, not GPU/visual acceptance.
import {readFile} from 'node:fs/promises';
import {runInThisContext} from 'node:vm';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {FMC162_MOTIONS,FMC162_EMOTIONS,resolveFmc162Command} from '../../packages/pet-core/src/fmc/fmc162-command-contract.mjs';
const [bundle,asset]=process.argv.slice(2),b=await readFile(asset);
assert.equal(b.length,36344340);
assert.equal(createHash('sha256').update(b).digest('hex'),'9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16');
const source=await readFile(bundle,'utf8');runInThisContext(source);
const input=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),a=globalThis.fmcCreateVerifiedRealSession(input),base=globalThis.fmcCreateVerifiedRealSession(input);
const rows=[];let frames=0;const commands=new Set();
function send(s,name,value=0){const op=resolveFmc162Command(name,value,'fmc144');assert.notEqual(op,null,name);assert.equal(s.command(op,value),true,name);commands.add(name);}
function step(s,dt){const p=s.step(dt);assert.equal(p.length,851);assert.ok(p.every(Number.isFinite));frames++;return p;}
function compare(p,q,first=1,last=851){let d=0;for(let i=first;i<last;i++)d=Math.max(d,Math.abs(p[i]-q[i]));return d;}
function reset(s){send(s,'runtime.reset');step(s,0);}
function measure(name,value,steps=120,first=1,last=851){
 reset(a);reset(base);send(a,name,value);let max=0;
 for(let i=0;i<steps;i++){const p=step(a,1/60),q=step(base,1/60);max=Math.max(max,compare(p,q,first,last));}
 if(name==='motion.idle'||name==='emotion.neutral')assert.equal(max,0,name);else assert.ok(max>1e-6,name+' has no response');
 rows.push({name,value,maxDifference:max});
}
for(const n of Object.keys(FMC162_MOTIONS))measure('motion.'+n,0);
for(const n of FMC162_EMOTIONS)measure('emotion.'+n,.8,120,785);
measure('physics.tailImpulse',.8);measure('expression.yawn',0,300);
for(const name of ['sit','supine','sideLie','prone']){
 reset(a);send(a,'posture.'+name);for(let j=0;j<1000;j++)step(a,.02);
 send(a,'posture.exit');for(let j=0;j<1000;j++)step(a,.02);
 rows.push({name:'posture.'+name,exit:true});
}
reset(a);send(a,'runtime.pause');const p=step(a,0),q=step(a,1);assert.deepEqual(p,q);send(a,'runtime.resume');assert.ok(step(a,.1)[0]>q[0]);
const bad=[a.command(999),a.command(101,2),a.command(2,2),a.command(101,NaN)];assert.ok(bad.every(x=>x===false));step(a,.02);
assert.equal(commands.size,41);assert.equal(frames,16355);
console.log(JSON.stringify({commands:commands.size,rows,frames,components:frames*851,bad,bundleSHA256:createHash('sha256').update(source).digest('hex')}));
