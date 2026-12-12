// Deterministic, non-private pose metadata for offline real-mesh replay.
import {writeFileSync} from 'node:fs';
import {createR3Solver} from '../apps/pet-lab/src/motion-r3.ts';
import {sampleUnifiedScene,UNIFIED_SCENES} from '../apps/pet-lab/src/fmc01-unified.mjs';
import {GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
export const pivot=[0,-.7,.32],legs=[1,-1].map(s=>({hip:[s*.24,-.59,.28],knee:[s*.26,-.74,.39],ankle:[s*.26,-.88,.32]}));
const geometry={legs,pivot},solve=createR3Solver(legs,pivot,true,true),rows=[];
for(const id of Object.keys(UNIFIED_SCENES))for(const phase of Array.from({length:17},(_,i)=>i/16)){
 const side=['reach-front','reach-side','reach-high','near-clasp','belly-laugh','sit-breathe','sit-contact'].includes(id)?'both':'posX';
 const x=sampleUnifiedScene({id,phase,side,assetSha256:GESTURE_ASSET_SHA},solve,geometry);
 rows.push({id,phase,side,controls:x.controls,rotations:x.pose.rotations,pelvisOffset:x.pose.pelvisOffset,support:x.support??x.body?.support??[true,true],duration:x.duration});
}
writeFileSync(process.argv[2],JSON.stringify({assetSha256:GESTURE_ASSET_SHA,rows},null,2));
