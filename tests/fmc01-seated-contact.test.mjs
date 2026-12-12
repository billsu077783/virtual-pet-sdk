import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTRACT} from '../packages/pet-core/src/fmc01-contract.mjs';
import {GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
import {sampleSeatedContact} from '../apps/pet-lab/src/fmc01-support.mjs';
const sample=(amount,intensity=1)=>sampleSeatedContact({amount,intensity,assetSha256:GESTURE_ASSET_SHA});
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const qdist=(a,b)=>Math.min(distance(a,b),distance(a,b.map(x=>-x)));
test('stepping seat preserves stance targets across 1028 solver samples',()=>{
 for(const intensity of [0,.5,.75,1]){
  let previous;
  for(let i=0;i<=256;i++){
   const p=sample(i/256,intensity);
   assert.ok(p.error<1e-9);assert.ok(p.support.some(Boolean));
   for(const [j,s] of ['posX','negX'].entries())if(previous?.support[j]&&p.support[j])assert.ok(distance(p.targets[s+'_ankle'],previous.targets[s+'_ankle'])<1e-12);
   for(const [k,q] of Object.entries(p.pose.rotations)){assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);if(k.startsWith('R26H_'))assert.ok(qdist(q,CONTRACT.idle[k])<1e-12);}
   previous=p;
  }
 }
});
test('independent mesh solver endpoint parity and exact asset gate',()=>{
 const r=sample(1).pose.rotations,ref={posX_hip:[.07720987078399517,.04457841649615736,.046750591443124545,.9949199881578076],posX_knee:[-.6798584498868372,.08556783791938795,-.17113567583877579,.7079429452197923],posX_ankle:[.5646360402491934,-.10648619762606461,.09132248431271939,.813330827908181],negX_hip:[.07936692549827608,-.044726669036217755,-.04656056223151945,.9947524969853359],negX_knee:[-.6842417181284166,-.08593356706078953,.17186713412157897,.7034844571372678],negX_ankle:[.5679973007072344,.10713746170951609,-.09179816778113051,.8108475362728588]};
 for(const [k,q] of Object.entries(ref))assert.ok(qdist(q,r[k])<1e-10,k);
 assert.throws(()=>sample(1.1));assert.throws(()=>sampleSeatedContact({amount:.5,assetSha256:'bad'}));
});
