import {writeFileSync} from 'node:fs';
import {EXPRESSIONS,sampleExpression} from '../packages/pet-core/src/fmc01-expression.mjs';
import {resolvePose} from '../packages/pet-core/src/fmc01-contract.mjs';
import {GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
const rows=[];
for(const id of Object.keys(EXPRESSIONS))for(let i=0;i<=4;i++){
 const time=i*.25,controls=sampleExpression({id,time}),pose=resolvePose(controls,'integrated',{psd:false});
 rows.push({id,phase:i/4,duration:1,controls,rotations:{...pose.rotations,neck_probe:[0,0,0,1]},pelvisOffset:[0,0,0],support:[true,true]});
}
writeFileSync(process.argv[2],JSON.stringify({assetSha256:GESTURE_ASSET_SHA,expressions:EXPRESSIONS,rows},null,2));
