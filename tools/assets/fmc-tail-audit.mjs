import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolvePose,INTEGRATED_BODY_KEYS,INTEGRATED_TONGUE_KEYS} from '../../packages/pet-core/src/fmc01-contract.mjs';
import {TAIL_ASSET,TAIL_CHANNELS,TAIL_MOTIONS,sampleTailPose,sampleTailMotion,composeTailPose} from '../../packages/pet-core/src/fmc01-tail.mjs';
import {createEvaluator,compareSurfaces} from './fmc01-range-evaluator.mjs';
import {buildTailRegions,compareTailRegions} from './fmc-tail-region-audit.mjs';
const [source,destination,mode='axes']=process.argv.slice(2);
if(!source||!destination||!['axes','motions','all'].includes(mode))throw Error('Usage: node tools/assets/fmc-tail-audit.mjs INPUT.glb OUTPUT.json [axes|motions|all]');
const raw=await readFile(source),sha256=createHash('sha256').update(raw).digest('hex'),asset={sha256,bytes:raw.length};
if(sha256!==TAIL_ASSET.sha256||raw.length!==TAIL_ASSET.bytes)throw Error('Unverified bilateral GLB');
if(raw.toString('ascii',0,4)!=='glTF'||raw.readUInt32LE(4)!==2||raw.readUInt32LE(8)!==raw.length||raw.toString('ascii',16,20)!=='JSON')throw Error('Invalid GLB header');
const n=raw.readUInt32LE(12),at=20+n;if(at+8>raw.length||raw.readUInt32LE(at+4)!==0x004e4942||at+8+raw.readUInt32LE(at)!==raw.length)throw Error('Invalid binary chunk');
const doc=JSON.parse(raw.toString('utf8',20,at)),bin=raw.subarray(at+8),evaluator=createEvaluator(doc,bin);
const names={dragon_mesh:INTEGRATED_BODY_KEYS,'lid_overlay_+1':['blink25','blink50','blink75','blink100'],'lid_overlay_-1':['blink25','blink50','blink75','blink100'],tongue:INTEGRATED_TONGUE_KEYS};
const basePose=resolvePose({},'integrated',{psd:false}),baseline=evaluator.evaluate(basePose,names),regions=buildTailRegions(evaluator.primitives,doc.nodes);
const report={schemaVersion:1,asset,mode,complete:false,scope:'discrete GLB CPU skinning; fixed region masks; no collisions, weld seam, normal or visual certification',thresholds:{dominantWeight:.85,edgeRatio:[.5,2]},samples:[]};
async function sample(label,tail){
 const current=evaluator.evaluate(composeTailPose(basePose,tail.rotations,{asset}),names);
 const metrics=compareSurfaces(evaluator.primitives,baseline,current);
 report.samples.push({label,controls:tail.controls,totalExtreme:metrics.totalExtreme,totalNewDegenerate:metrics.totalNewDegenerate,jointDisplacements:metrics.jointDisplacements,regions:compareTailRegions(regions,baseline,current)});
}
if(mode!=='motions')for(const channel of TAIL_CHANNELS){
 for(const angle of [-90,-67.5,-45,-22.5,0,22.5,45,67.5,90])await sample({channel,angle},sampleTailPose({asset,angles:{[channel]:angle}}));
 await writeFile(destination,JSON.stringify(report,null,2)+'\n');console.log(channel,'complete');
}
if(mode!=='axes')for(const id of TAIL_MOTIONS){
 for(const intensity of [.5,.75,1])for(const side of ['posX','negX'])for(let i=0;i<=16;i++)await sample({id,intensity,side,phase:i/16},sampleTailMotion({asset,id,intensity,side,phase:i/16}));
 await writeFile(destination,JSON.stringify(report,null,2)+'\n');console.log(id,'complete');
}
report.complete=true;await writeFile(destination,JSON.stringify(report,null,2)+'\n');
