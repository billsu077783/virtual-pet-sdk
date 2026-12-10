import test from 'node:test';
import assert from 'node:assert/strict';
import {ROLL_CLEARANCE_ASSET,ROLL_CLEARANCE_BASIS,sampleRollClearance} from '../tools/assets/fmc75-roll-clearance.mjs';
const at=t=>sampleRollClearance({assetSha256:ROLL_CLEARANCE_ASSET,basis:ROLL_CLEARANCE_BASIS,sourceTime:t});
test('clearance pulse is bounded and leaves all other poses exactly unchanged',()=>{
 for(const t of [0,4.5,10.5,12,19.5,27])assert.equal(at(t).angleDegrees,0);
 assert.equal(at(11.25).angleDegrees,8);
 for(let i=0;i<=432;i++){const v=at(i/16);assert.ok(v.angleDegrees>=0&&v.angleDegrees<=8);assert.equal(v.admitted,false);}
});
test('basis and asset mismatches fail closed',()=>{
 for(const x of [{assetSha256:'wrong'},{basis:'gltf-local'},{sourceTime:NaN},{sourceTime:28}])assert.throws(()=>sampleRollClearance({assetSha256:ROLL_CLEARANCE_ASSET,basis:ROLL_CLEARANCE_BASIS,sourceTime:11.25,...x}));
});
