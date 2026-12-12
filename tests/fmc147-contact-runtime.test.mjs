import assert from 'node:assert/strict';
import {createContactElastic,contactElasticRegion} from '../packages/pet-core/src/fmc/fmc147-contact-runtime.mjs';
const root='FMC67_DiagnosticRoot';function pose(i){const w=Array(49).fill(0);w[29+i]=1;if(i===0){w[28]=1;w[32]=1;}if(i===1)w[33]=1;return {bones:{head:[0,0,0,1]},morphs:{dragon_mesh:w},translations:{[root]:[0,0,0]}};}
const a=Array.from({length:100},(_,i)=>i*.0002);let reject=false,calls=0;
const c=createContactElastic((x,y)=>{calls++;return {reference:a,candidate:a.map(v=>v-.002),referenceMinimum:-.01,candidateMinimum:reject?-.1:-.012};});
assert.equal(c.request(0,false),false);let count=0;
for(const [i,region] of ['supine','side','prone'].entries())for(const hz of [30,60,120]){
 c.reset();const b=pose(i),old=structuredClone(b);assert.equal(c.apply(b,0,region),b);assert.equal(c.request(0,true),false);assert.equal(c.request(0,false),true);assert.equal(c.request(0,false),false);
 for(let k=0;k<=hz*2;k++){const f=c.apply(b,k/hz,region);assert.deepEqual(b,old);assert.equal(f.bones,b.bones);assert.ok(f.morphs.dragon_mesh[29+i]>=.975-1e-12);count++;}
 assert.equal(c.apply(b,2,region),b);
 c.request(2,false);reject=true;assert.equal(c.apply(b,2.32,region),b);assert.equal(c.state().applied,false);reject=false;assert.equal(c.apply(b,2.4,undefined),b);assert.equal(c.state().active,false);
}
assert.equal(contactElasticRegion({posture:'supine',phase:'hold'},true),'supine');assert.equal(contactElasticRegion({posture:'sideLie',phase:'hold'},true),'side');assert.equal(contactElasticRegion({posture:'prone',phase:'hold',queuedPosture:'sit'},true),undefined);assert.equal(contactElasticRegion({posture:'supine',phase:'exit'},true),undefined);assert.equal(contactElasticRegion({posture:'sit',phase:'hold'},true),undefined);
const unavailable=createContactElastic();unavailable.apply(pose(0),0,'supine');assert.equal(unavailable.request(0,false),false);
console.log(JSON.stringify({count,calls}));
