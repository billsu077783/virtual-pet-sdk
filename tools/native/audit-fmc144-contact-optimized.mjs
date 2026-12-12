// Private local benchmark. No model/derived geometry upload.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createPortableContactGeometry} from '../../packages/pet-core/src/fmc/fmc161-contact-geometry.mjs';
import {createGlbPoseSampler} from '../../packages/pet-core/src/fmc/fmc161-glb-sampler.mjs';
const bytes=await readFile(process.argv[2]);assert.equal(createHash('sha256').update(bytes).digest('hex'),'9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16');
const s=createGlbPoseSampler(bytes),full=createPortableContactGeometry(bytes),opt=createPortableContactGeometry(bytes,{optimized:true});
let max=0,tests=0;function compare(a,b){for(const k of ['referenceMinimum','candidateMinimum'])max=Math.max(max,Math.abs(a[k]-b[k]));for(const k of ['reference','candidate']){assert.equal(a[k].length,b[k].length);for(let i=0;i<a[k].length;i++)max=Math.max(max,Math.abs(a[k][i]-b[k][i]));}assert.ok(max<1e-6);tests++;}
for(const time of [4.5,8,11.5]){
 const p=s.sample('FMC70_regional_contact',time,false);let stats=[];
 for(const scale of [.975,.99,.98,1,.975]){const q=structuredClone(p);for(const i of [29,30,31,32,33])q.morphs.dragon_mesh[i]*=scale;let t=performance.now();const a=full(p,q),f=performance.now()-t;t=performance.now();const b=opt(p,q),o=performance.now()-t;compare(a,b);stats.push({scale,full:+f.toFixed(2),opt:+o.toFixed(2),...opt.stats()});}
 console.log(time,JSON.stringify(stats));
 const q=structuredClone(p);q.translations.FMC67_DiagnosticRoot[1]+=.01;compare(full(p,q),opt(p,q));assert.ok(opt.stats().fullFallback);
}
console.log({tests,max});
