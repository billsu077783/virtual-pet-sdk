import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {FMC_ASSET_PROFILES,isFmcAssetSHA256,verifyFmcAsset} from '../packages/pet-core/src/fmc/fmc143-asset-profile.mjs';
for(const p of Object.values(FMC_ASSET_PROFILES)){assert.ok(Object.isFrozen(p));assert.equal(isFmcAssetSHA256(p.sha256),true);}
assert.equal(isFmcAssetSHA256('bad'),false);
await assert.rejects(verifyFmcAsset(new Uint8Array(4)),/size/);
await assert.rejects(verifyFmcAsset(new Uint8Array(4),'toString'),/unknown/);
await assert.rejects(verifyFmcAsset(new Uint8Array(FMC_ASSET_PROFILES.fmc140.bytes),'fmc140'),/SHA/);
for(const [profile,path] of [['fmc128',process.env.FMC_GLB],['fmc140',process.env.FMC_COMPACT_GLB]])if(path){
 const b=await readFile(path);assert.equal(await verifyFmcAsset(b,profile),FMC_ASSET_PROFILES[profile].sha256);
 await assert.rejects(verifyFmcAsset(b,profile==='fmc128'?'fmc140':'fmc128'),/size/);
 if(profile==='fmc140')await assert.rejects(verifyFmcAsset(b),/size/);
 b[b.length-1]^=1;await assert.rejects(verifyFmcAsset(b,profile),/SHA/);
 console.log('exact private profile, wrong-profile and tamper rejection passed:',profile);
}
