// Verify actual APK-packaged or CI-built local script against exact private GLB.
// No derived pose arrays are written. Optional contact scan is diagnostic only.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {runInThisContext} from 'node:vm';
import assert from 'node:assert/strict';
const [bundle,asset,mode]=process.argv.slice(2);
const bytes=await readFile(asset);assert.equal(bytes.length,36344340);assert.equal(createHash('sha256').update(bytes).digest('hex'),'9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16');
const source=await readFile(bundle,'utf8');runInThisContext(source,{filename:bundle});
const input=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),create=globalThis.fmcCreateVerifiedRealSession;
const summary=ts=>{ts.sort((a,b)=>a-b);return {p50:ts[Math.floor(ts.length*.5)],p95:ts[Math.floor(ts.length*.95)],p99:ts[Math.floor(ts.length*.99)],max:ts.at(-1)};};
if(mode==='--contact'){
 const a=create(input,{contactDiagnostic:true});
 for(const op of [11,12,13]){
  assert.ok(a.command(7));assert.ok(a.command(op));let admitted=false,attempts=0;
  for(let i=0;i<1000;i++){a.step(.02);attempts++;if(a.command(16)){admitted=true;break;}}
  assert.ok(admitted,'contact not admitted '+op);
  let applied=0,maxPenetration=0,minCoverage=Infinity;const ts=[];
  for(let i=0;i<100;i++){const t=performance.now(),f=a.step(.02),state=a.getContactState();ts.push(performance.now()-t);assert.ok(f.every(Number.isFinite));if(state.applied){applied++;assert.ok(state.coverage>=.9);assert.ok(state.penetration<=.005);maxPenetration=Math.max(maxPenetration,state.penetration);minCoverage=Math.min(minCoverage,state.coverage);}}
  assert.ok(applied>0);assert.equal(a.getContactState().active,false);console.log(JSON.stringify({op,attempts,frames:100,applied,minCoverage,maxPenetration,...summary(ts)}));
 }
}else{
 const t=performance.now(),a=create(input),b=create(input);console.log('two instance init ms',performance.now()-t);
 const layout=JSON.parse(a.layoutJSON);assert.equal(a.width,851);assert.equal(layout.nodes.length,49);assert.equal(layout.morphs.reduce((n,m)=>n+m.count,0),66);assert.equal(layout.morphs.reduce((n,m)=>n+m.primitives,0),14);
 let frames=0;const ts=[];function step(dt){const t=performance.now(),p=a.step(dt);ts.push(performance.now()-t);assert.equal(p.length,851);assert.ok(p.every(Number.isFinite));frames++;return p;}
 const first=step(0);assert.ok(a.command(1));for(let i=0;i<60;i++)step(1/60);assert.ok(a.command(2,.8));for(let i=0;i<100;i++)step(1/60);assert.ok(a.command(3));for(let i=0;i<120;i++)step(1/60);assert.ok(a.command(8));
 for(let op=10;op<=13;op++){assert.ok(a.command(op));for(let i=0;i<1000;i++)step(.02);assert.ok(a.command(14));for(let i=0;i<1000;i++)step(.02);}
 assert.ok(a.command(5));const paused=step(0);assert.deepEqual(step(1),paused);assert.ok(a.command(6));assert.ok(step(.1)[0]>paused[0]);assert.ok(a.command(7));assert.deepEqual(step(0),first);assert.deepEqual(b.step(0),first);
 console.log(JSON.stringify({frames,components:frames*851,...summary(ts),rss:process.memoryUsage().rss,heap:process.memoryUsage().heapUsed,bundleSHA256:createHash('sha256').update(source).digest('hex')}));
}
