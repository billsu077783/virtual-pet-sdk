import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {FMC_ASSET_PROFILES,verifyFmcAsset} from '../packages/pet-core/src/fmc/fmc143-asset-profile.mjs';
import {createFmcActionCatalog} from '../packages/pet-core/src/fmc/fmc140-action-catalog.mjs';
import {POSTURES,createPosturePlan} from '../packages/pet-core/src/fmc/fmc141-posture.mjs';
const path=process.env.FMC_REPRESENTATIVE_GLB;
assert.equal(FMC_ASSET_PROFILES.fmc144.bytes,36344340);
assert.ok(Object.isFrozen(FMC_ASSET_PROFILES.fmc144));
await assert.rejects(verifyFmcAsset(new Uint8Array(36344340),'fmc144'),/SHA/);
if(path){
 const b=await readFile(path);assert.equal(await verifyFmcAsset(b,'fmc144'),FMC_ASSET_PROFILES.fmc144.sha256);
 await assert.rejects(verifyFmcAsset(b),/size/);await assert.rejects(verifyFmcAsset(b,'fmc140'),/size/);
 const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12))),clips=j.animations.map(a=>({name:a.name,duration:Math.max(...a.samplers.map(s=>j.accessors[s.input].max[0]))}));
 assert.equal(clips.length,40);assert.equal(new Set(clips.map(c=>c.name)).size,40);
 const catalog=createFmcActionCatalog(clips.map(c=>c.name));assert.equal(catalog.actions.filter(a=>a.available).length,16);assert.throws(()=>catalog.resolve('run'),/FMC114/);
 for(const id of POSTURES){const plan=createPosturePlan(id,clips);assert.equal(plan.at(plan.duration).phase,'done');}
 for(const name of ['FMC119_Idle_D','R26H Idle hold','R26H Idle to wave','R2 walk'])assert.ok(clips.some(c=>c.name===name));
 for(const name of ['Yaw -15 deg','Face happy','Both eyes blink (overlay probe)','R26H PoseProbe open'])assert.ok(!clips.some(c=>c.name===name));
 b[b.length-1]^=1;await assert.rejects(verifyFmcAsset(b,'fmc144'),/SHA/);
 console.log('40 clips, 16 semantic aliases, 4 posture routes, crossfade dependencies and exact profile passed');
}
