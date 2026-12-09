import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {CONTRACT,INTEGRATED_BODY_KEYS,INTEGRATED_TONGUE_KEYS,matchProfile,isChannelAvailable,resolvePose} from '../../packages/pet-core/src/fmc01-contract.mjs';
import {createEvaluator,compareSurfaces,probeValues} from './fmc01-range-evaluator.mjs';
const [source,destination,...channels]=process.argv.slice(2);
if(!source||!destination)throw Error('Usage: node tools/assets/fmc01-range-audit.mjs INPUT.glb OUTPUT.json [channel IDs...]');
const raw=await readFile(source),sha=createHash('sha256').update(raw).digest('hex'),profile=matchProfile(raw.length,sha);if(!profile)throw Error('Unverified GLB');
if(raw.toString('ascii',0,4)!=='glTF'||raw.readUInt32LE(4)!==2||raw.readUInt32LE(8)!==raw.length||raw.toString('ascii',16,20)!=='JSON')throw Error('Invalid GLB header');
const n=raw.readUInt32LE(12),at=20+n;if(raw.readUInt32LE(at+4)!==0x004e4942||at+8+raw.readUInt32LE(at)!==raw.length)throw Error('Invalid binary chunk');
const doc=JSON.parse(raw.toString('utf8',20,at)),bin=raw.subarray(at+8);
const evaluator=createEvaluator(doc,bin),names={dragon_mesh:profile==='integrated'?INTEGRATED_BODY_KEYS:INTEGRATED_BODY_KEYS.slice(0,5),'lid_overlay_+1':['blink25','blink50','blink75','blink100'],'lid_overlay_-1':['blink25','blink50','blink75','blink100'],...(profile==='integrated'?{tongue:INTEGRATED_TONGUE_KEYS}:{})};
const selected=CONTRACT.controls.filter(c=>isChannelAvailable(c,profile)&&(!channels.length||channels.includes(c.id)));
if(channels.some(n=>!selected.some(c=>c.id===n)))throw Error('Unknown/unavailable channel');
const baseline=evaluator.evaluate(resolvePose({},profile),names);
const report={schemaVersion:1,assetSha256:sha,profile,scope:'discrete CPU position morph + glTF linear blend skinning; referenced triangles, unique edges per primitive, not welded; no collision/visual/safety certification',thresholds:{edgeRatio:[.5,2],baselineEdgeEpsilon:1e-12,crossProductSquaredEpsilon:1e-24},channels:[]};
for(const c of selected){const samples=[];for(const value of probeValues(c)){const pose=resolvePose({[c.id]:value},profile,{psd:false}),metrics=compareSurfaces(evaluator.primitives,baseline,evaluator.evaluate(pose,names));samples.push({value,...metrics});}
report.channels.push({id:c.id,group:c.group,unit:c.unit,probeRange:c.probeRange,safeRange:null,status:'numeric-diagnostic-only',samples});console.log(c.id,samples.length,Math.max(...samples.map(s=>s.totalExtreme)),Math.max(...samples.map(s=>s.totalNewDegenerate)));await writeFile(destination,JSON.stringify(report,null,2)+'\n');}
