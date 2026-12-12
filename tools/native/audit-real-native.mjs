// Private local runner, never upload asset or raw frames. Node executes exact same
// trusted CI bundle and compares to embedded QuickJS output.
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {runInThisContext} from 'node:vm';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [exe,bundle,asset]=process.argv.slice(2);
if(!exe||!bundle||!asset)throw Error('usage: node audit-real-native.mjs executable fmc-mobile.js private.glb');
const bytes=await readFile(asset);assert.equal(bytes.length,36344340);assert.equal(createHash('sha256').update(bytes).digest('hex'),'9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16');
const source=await readFile(bundle,'utf8');runInThisContext(source,{filename:bundle});
const dir=await mkdtemp(join(tmpdir(),'fmc-private-'));
try{
 // Use exact same verified byte copy for native and Node, not a mutable original path.
 const path=join(dir,'asset.glb'),out=join(dir,'frames.bin');await writeFile(path,bytes,{mode:0o600});
 const r=spawnSync(exe,[bundle,path,out],{stdio:'inherit',timeout:180000});
 if(r.error||r.status!==0)throw Error('native real audit failed: '+(r.error?.message??r.status));
 const native=await readFile(out),input=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
 const a=globalThis.fmcCreateVerifiedRealSession(input),b=globalThis.fmcCreateVerifiedRealSession(input);
 assert.equal(a.width,851);let offset=0,max=0,frames=0;
 function compare(p){assert.equal(p.length,851);for(const v of p){assert.ok(offset+4<=native.length);const x=native.readFloatLE(offset);offset+=4;assert.ok(Number.isFinite(x)&&Number.isFinite(v));const e=Math.abs(x-v);max=Math.max(max,e);assert.ok(e<=1e-6*Math.max(1,Math.abs(v)),'frame '+frames+' component '+(offset/4%851));}frames++;}
 const step=dt=>compare(a.step(dt)),cmd=(op,v=0)=>assert.equal(a.command(op,v),true);
 step(0);cmd(1);for(let i=0;i<60;i++)step(1/60);cmd(2,.8);for(let i=0;i<100;i++)step(1/60);cmd(3);for(let i=0;i<120;i++)step(1/60);cmd(8);
 for(let op=10;op<=13;op++){cmd(op);for(let i=0;i<1000;i++)step(.02);cmd(14);for(let i=0;i<1000;i++)step(.02);}
 cmd(5);step(0);step(1);cmd(6);step(.1);cmd(7);step(0);compare(b.step(0));
 assert.equal(offset,native.length);assert.equal(frames,8286);
 console.log(JSON.stringify({frames,components:frames*851,maxAbsError:max,tolerance:'1e-6 relative to max(1,abs(reference))',bundleSHA256:createHash('sha256').update(source).digest('hex')}));
}finally{await rm(dir,{recursive:true,force:true});}
