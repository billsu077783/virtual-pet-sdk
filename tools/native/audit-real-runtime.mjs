// Private local test; reads the frozen GLB, does not write any asset or frame data.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createVerifiedRealSession} from './fmc161-real-session.mjs';
const bytes=await readFile(process.argv[2]);
assert.equal(createHash('sha256').update(bytes).digest('hex'),'9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16');
const input=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const a=createVerifiedRealSession(input),b=createVerifiedRealSession(input);
const layout=JSON.parse(a.layoutJSON);assert.equal(a.width,851);assert.equal(layout.nodes.length,49);assert.equal(layout.morphs.reduce((n,m)=>n+m.count,0),66);assert.equal(layout.morphs.reduce((n,m)=>n+m.primitives,0),14);
let frames=0;function step(dt){const p=a.step(dt);assert.equal(p.length,851);assert.ok(p.every(Number.isFinite));frames++;return p;}
const first=step(0);assert.ok(a.command(1));for(let i=0;i<60;i++)step(1/60);
assert.ok(a.command(2,.8));for(let i=0;i<100;i++)step(1/60);
assert.ok(a.command(3));for(let i=0;i<120;i++)step(1/60);
assert.ok(a.command(8));for(let op=10;op<=13;op++){assert.ok(a.command(op));for(let i=0;i<1000;i++)step(.02);assert.ok(a.command(14));for(let i=0;i<1000;i++)step(.02);}
assert.ok(a.command(5));const paused=step(0);assert.deepEqual(step(1),paused);assert.ok(a.command(6));assert.ok(step(.1)[0]>paused[0]);assert.ok(a.command(7));assert.deepEqual(step(0),first);assert.deepEqual(b.step(0),first);
console.log(JSON.stringify({frames,channels:a.width,layout:'49 nodes / 66 morphs / 14 primitives',scope:'actual GLB CPU shared runtime, not GPU or contact elasticity'}));
