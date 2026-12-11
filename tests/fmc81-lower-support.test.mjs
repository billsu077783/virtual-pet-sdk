import test from 'node:test';
import assert from 'node:assert/strict';
import {solveFixedLengthKnee,sampleTwoStepTargets} from '../tools/assets/fmc81-lower-support.mjs';
const len=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
test('preserves both segment lengths and neutral bend plane',()=>{
 const hip=[.24,-.62478186,.335],knee=[.26,-.72086203,.44339235],ankle=[.26,-.8664486,.34415166];
 for(const target of [ankle,[.278,-.854,.394],[.242,-.82,.31]]){
 const r=solveFixedLengthKnee({hip,knee,ankle,target});
 assert.ok(Math.abs(len(hip,r.knee)-len(hip,knee))<1e-12);
 assert.ok(Math.abs(len(r.knee,target)-len(knee,ankle))<1e-12);
 assert.equal(r.admitted,false);
 }
});
test('support is stationary in world, swing bounded, exact endpoint displacement',()=>{
 for(let i=0;i<=64;i++){
 const r=sampleTwoStepTargets({time:i/32});
 assert.equal(r.footOffsets[r.support][2],i<32?0:.1);
 assert.equal(r.footOffsets[r.support][1],0);
 assert.ok(r.footOffsets[r.swing][1]<=.045);
 assert.ok(Math.abs(r.root[0])<=.018);assert.deepEqual(r.physicalRequests,{});
 }
 assert.deepEqual(sampleTwoStepTargets({time:2}).footOffsets,{posX:[0,0,.1],negX:[0,0,.1]});
});
test('unreachable targets and invalid times rejected',()=>{
 assert.throws(()=>solveFixedLengthKnee({hip:[0,0,0],knee:[1,1,0],ankle:[2,0,0],target:[9,0,0]}));
 for(const time of [-1,NaN,2.1])assert.throws(()=>sampleTwoStepTargets({time}));
});
